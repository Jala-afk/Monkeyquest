# Monkey Quest - quiz engine: starts games, serves questions, checks answers, ends games
#
# Security: the browser only ever receives question text and option ids. Correct answers,
# Banana solutions, timers and scores are all kept and calculated here on the server, so a
# player cannot manipulate their score by editing JavaScript or replaying requests.
#
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

import random
from datetime import date, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.database import as_utc, utcnow
from app.events import GameEvent, publish
from app.models import (
    BananaPuzzle, DailyChallenge, GameSession, Level, PlayerAnswer, Question, User, World,
)
from app.services import banana_api, scoring
from app.services.progression import is_level_unlocked

TIMER_GRACE_SECONDS = 1.5  # allows for network delay

# Rules for each game mode. lives = 0 means unlimited lives.
MODE_RULES = {
    "adventure":   {"lives": 3, "hints": 1, "fifty": 1, "skip": 1},
    "time_attack": {"lives": 0, "hints": 0, "fifty": 1, "skip": 2, "time_limit": 0, "duration": 90},
    "survival":    {"lives": 3, "hints": 1, "fifty": 1, "skip": 1, "time_limit": 15},
    "daily":       {"lives": 3, "hints": 1, "fifty": 1, "skip": 0, "time_limit": 20, "count": 8},
    "banana":      {"lives": 3, "hints": 2, "fifty": 0, "skip": 1, "time_limit": 30, "count": 8},
    "challenge":   {"lives": 0, "hints": 1, "fifty": 1, "skip": 0, "time_limit": 20},
}


class GameError(Exception):
    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


# ---------------------------------------------------------------- starting a game

def _question_ids(db: Session, world_id: int | None = None, max_difficulty: int = 5) -> list[int]:
    stmt = select(Question.id).where(Question.difficulty <= max_difficulty)
    if world_id is not None:
        stmt = stmt.where(Question.world_id == world_id)
    return list(db.scalars(stmt))


def get_or_create_daily(db: Session, today: date | None = None) -> DailyChallenge:
    today = today or utcnow().date()
    challenge = db.scalar(select(DailyChallenge).where(DailyChallenge.challenge_date == today))
    if challenge:
        return challenge
    ids = sorted(_question_ids(db))
    rng = random.Random(today.toordinal())   # same questions for every player that day
    picked = rng.sample(ids, min(MODE_RULES["daily"]["count"] - 1, len(ids)))
    challenge = DailyChallenge(challenge_date=today, question_ids=picked, bonus_bananas=15)
    db.add(challenge)
    db.flush()
    return challenge


def _q(qid: int) -> dict:
    return {"kind": "question", "id": qid}


BANANA_ITEM = {"kind": "banana"}


def start_session(db: Session, user: User, mode: str, level_id: int | None = None,
                  challenge=None) -> GameSession:
    rules = MODE_RULES[mode]

    # Only one active game per player: abandon any unfinished ones (no rewards).
    for old in db.scalars(select(GameSession).where(
            GameSession.user_id == user.id, GameSession.status == "active")):
        if old.mode == "challenge":
            finish_session(db, old, "failed")   # a friend is waiting for this score
        else:
            old.status = "abandoned"
            old.ended_at = utcnow()

    session = GameSession(
        user_id=user.id, mode=mode, status="active",
        lives=rules["lives"], max_lives=rules["lives"],
        hints_left=rules["hints"], fifty_left=rules["fifty"], skip_left=rules["skip"],
        time_limit=rules.get("time_limit", 20), current_state={}, result_data={},
    )

    if mode == "adventure":
        if level_id is None:
            raise GameError(400, "Adventure mode needs a level_id")
        level = db.get(Level, level_id)
        if level is None:
            raise GameError(404, "Level not found")
        if not is_level_unlocked(db, user, level_id):
            raise GameError(403, "This level is still locked")
        ids = _question_ids(db, world_id=level.world_id)
        picked = random.sample(ids, min(level.question_count - 1, len(ids)))
        session.level_id = level.id
        session.time_limit = level.time_limit
        session.queue = [_q(i) for i in picked] + [BANANA_ITEM]   # Banana bonus round last

    elif mode == "time_attack":
        ids = _question_ids(db, max_difficulty=3)
        random.shuffle(ids)
        session.queue = [_q(i) for i in ids]
        session.ends_at = utcnow() + timedelta(seconds=rules["duration"])

    elif mode == "survival":
        rows = db.execute(select(Question.id, Question.difficulty)).all()
        random.shuffle(rows)
        rows.sort(key=lambda r: r.difficulty)          # gets harder as you survive
        queue = []
        for n, row in enumerate(rows, start=1):
            queue.append(_q(row.id))
            if n % 5 == 0:
                queue.append(BANANA_ITEM)              # Banana puzzle every 5 questions
        session.queue = queue

    elif mode == "daily":
        daily = get_or_create_daily(db)
        session.daily_challenge_id = daily.id
        session.queue = [_q(i) for i in daily.question_ids] + [BANANA_ITEM]

    elif mode == "banana":
        session.queue = [BANANA_ITEM for _ in range(rules["count"])]

    elif mode == "challenge":
        if challenge is None:
            raise GameError(400, "Challenges are started from the Friends page")
        session.challenge_id = challenge.id
        session.queue = [_q(i) for i in challenge.question_ids]   # same questions for both friends

    if not session.queue:
        raise GameError(500, "No questions in the database - run the seed script")

    db.add(session)
    db.flush()
    if challenge is not None:
        if challenge.challenger_id == user.id:
            challenge.challenger_session_id = session.id
        else:
            challenge.opponent_session_id = session.id
    db.commit()
    return session


# ---------------------------------------------------------------- helpers

def get_session_for_user(db: Session, session_id: int, user: User) -> GameSession:
    session = db.get(GameSession, session_id)
    if session is None or session.user_id != user.id:
        raise GameError(404, "Game not found")
    return session


def _current_item(session: GameSession) -> dict | None:
    if session.current_index >= len(session.queue):
        return None
    return session.queue[session.current_index]


def _clock(session: GameSession):
    """While a game is paused, time stands still at the moment it was paused."""
    return as_utc(session.paused_at) or utcnow()


def _elapsed_seconds(session: GameSession) -> float:
    started = as_utc(session.current_started_at)
    return (_clock(session) - started).total_seconds() if started else 0.0


def _time_attack_over(session: GameSession) -> bool:
    ends = as_utc(session.ends_at)
    return ends is not None and _clock(session) >= ends


def _shuffled_options(session: GameSession, question: Question) -> list:
    options = list(question.options)
    if question.qtype == "true_false":
        return sorted(options, key=lambda o: o.text != "True")          # always True, False
    random.Random(session.id * 100_003 + question.id).shuffle(options)   # stable per game
    return options


def _load_question(db: Session, question_id: int) -> Question:
    return db.scalar(
        select(Question).options(selectinload(Question.options), selectinload(Question.category))
        .where(Question.id == question_id)
    )


def _status_block(session: GameSession) -> dict:
    ends = as_utc(session.ends_at)
    return {
        "session_id": session.id,
        "mode": session.mode,
        "index": session.current_index,
        "total": len(session.queue),
        "score": session.score,
        "lives": session.lives,
        "max_lives": session.max_lives,
        "streak": session.streak,
        "bananas_earned": session.bananas_earned,
        "time_attack_seconds_left": max(0.0, (ends - _clock(session)).total_seconds()) if ends else None,
        "paused": session.paused_at is not None,
        "pauses_left": session.pauses_left if session.mode != "challenge" else 0,
        "lifelines": {
            "hint": session.hints_left,
            "fifty": session.fifty_left,
            "skip": session.skip_left,
        },
    }


# ---------------------------------------------------------------- serving a question

def current_question(db: Session, session: GameSession) -> dict:
    if session.status != "active":
        return {"finished": True, "summary": build_summary(db, session)}
    if session.mode == "time_attack" and _time_attack_over(session):
        finish_session(db, session, "completed")
        db.commit()
        return {"finished": True, "time_up": True, "summary": build_summary(db, session)}

    item = _current_item(session)
    if item is None:
        finish_session(db, session, "completed")
        db.commit()
        return {"finished": True, "summary": build_summary(db, session)}

    # First request for this item starts its timer. Re-fetching does NOT reset the timer.
    if session.current_started_at is None:
        session.current_started_at = utcnow()
        if item["kind"] == "banana":
            data = banana_api.fetch_puzzle()
            puzzle = BananaPuzzle(session_id=session.id, solution=data.solution, source=data.source,
                                  image_url=data.image_url, fallback_text=data.fallback_text)
            db.add(puzzle)
            db.flush()
            session.current_puzzle_id = puzzle.id
        publish(GameEvent.QUESTION_STARTED, db=db, session=session, item=item)
        db.commit()

    if session.paused_at is not None:
        # the question stays hidden while paused, so pausing cannot be used to look up answers
        return {"finished": False, **_status_block(session), "time_limit": session.time_limit,
                "time_remaining": max(0.0, session.time_limit - _elapsed_seconds(session))
                if session.time_limit else None, "question": None}

    elapsed = _elapsed_seconds(session)
    payload = {
        "finished": False,
        **_status_block(session),
        "time_limit": session.time_limit,
        "time_remaining": max(0.0, session.time_limit - elapsed) if session.time_limit else None,
        "hint_text": session.current_state.get("hint"),
    }

    if item["kind"] == "question":
        q = _load_question(db, item["id"])
        removed = set(session.current_state.get("removed", []))
        payload["question"] = {
            "kind": "question",
            "id": q.id,
            "qtype": q.qtype,
            "text": q.text,
            "image_emoji": q.image_emoji,
            "difficulty": q.difficulty,
            "category": {"name": q.category.name, "emoji": q.category.emoji},
            # is_correct is deliberately NOT included
            "options": [{"id": o.id, "text": o.text}
                        for o in _shuffled_options(session, q) if o.id not in removed],
        }
    else:
        puzzle = db.get(BananaPuzzle, session.current_puzzle_id)
        payload["question"] = {
            "kind": "banana",
            "id": puzzle.id,
            "source": puzzle.source,
            "image_url": puzzle.image_url,
            "fallback_text": puzzle.fallback_text,
            "text": "How many bananas are hidden? Find the missing number!",
        }
    return payload


# ---------------------------------------------------------------- answering

def _advance(session: GameSession) -> None:
    session.current_index += 1
    session.current_started_at = None
    session.current_puzzle_id = None
    session.current_state = {}


def _check_end(db: Session, session: GameSession) -> None:
    if session.max_lives > 0 and session.lives <= 0:
        finish_session(db, session, "failed")
    elif session.current_index >= len(session.queue):
        finish_session(db, session, "completed")


def submit_answer(db: Session, session: GameSession, option_id: int | None,
                  number: int | None) -> dict:
    if session.status != "active":
        raise GameError(409, "This game has already finished")
    if session.mode == "time_attack" and _time_attack_over(session):
        finish_session(db, session, "completed")
        db.commit()
        return {"finished": True, "time_up": True, "summary": build_summary(db, session)}
    if session.current_started_at is None:
        raise GameError(409, "Fetch the question before answering")
    if session.paused_at is not None:
        raise GameError(409, "The game is paused")

    item = _current_item(session)
    elapsed = _elapsed_seconds(session)
    timed_out = session.time_limit > 0 and elapsed > session.time_limit + TIMER_GRACE_SECONDS
    seconds_left = max(0.0, session.time_limit - elapsed)
    is_banana = item["kind"] == "banana"

    answer = PlayerAnswer(session_id=session.id, time_taken_ms=int(elapsed * 1000), timed_out=timed_out)

    if is_banana:
        puzzle = db.get(BananaPuzzle, session.current_puzzle_id)
        is_correct = (not timed_out) and number is not None and number == puzzle.solution
        difficulty = 3
        answer.puzzle_id = puzzle.id
        answer.numeric_answer = number
        correct_answer = {"number": puzzle.solution}
        explanation = f"The missing number was {puzzle.solution}."
    else:
        q = _load_question(db, item["id"])
        valid_ids = {o.id for o in q.options}
        if option_id is not None and option_id not in valid_ids:
            raise GameError(400, "That option does not belong to this question")
        correct = next(o for o in q.options if o.is_correct)
        is_correct = (not timed_out) and option_id == correct.id
        difficulty = q.difficulty
        answer.question_id = q.id
        answer.selected_option_id = option_id
        correct_answer = {"option_id": correct.id, "text": correct.text}
        explanation = q.explanation

    points = bananas = 0
    session.answered_count += 1
    if is_correct:
        session.streak += 1
        session.best_streak = max(session.best_streak, session.streak)
        session.correct_count += 1
        points = scoring.points_for_correct(difficulty, seconds_left, session.time_limit,
                                            session.streak, is_banana)
        bananas = scoring.bananas_for_correct(session.streak, is_banana)
        session.score += points
        session.bananas_earned += bananas
        session.xp_earned += scoring.xp_for_points(points)
    else:
        session.streak = 0
        if session.max_lives > 0:
            session.lives -= 1

    answer.is_correct = is_correct
    answer.points = points
    db.add(answer)

    publish(GameEvent.ANSWER_SUBMITTED, db=db, session=session, is_correct=is_correct)

    _advance(session)
    _check_end(db, session)
    db.commit()

    finished = session.status != "active"
    return {
        "correct": is_correct,
        "timed_out": timed_out,
        "correct_answer": correct_answer,
        "explanation": explanation,
        "points": points,
        "bananas": bananas,
        "streak_bonus": scoring.streak_bonus(session.streak) if is_correct else 0,
        **_status_block(session),
        "finished": finished,
        "summary": build_summary(db, session) if finished else None,
    }


# ---------------------------------------------------------------- lifelines

def use_lifeline(db: Session, session: GameSession, kind: str) -> dict:
    if session.status != "active" or session.current_started_at is None:
        raise GameError(409, "No question is active")
    if session.paused_at is not None:
        raise GameError(409, "The game is paused")
    item = _current_item(session)
    state = dict(session.current_state or {})
    result: dict = {"type": kind}

    if kind == "hint":
        if session.hints_left <= 0:
            raise GameError(400, "No hints left")
        if state.get("hint"):
            raise GameError(400, "Hint already shown")
        if item["kind"] == "banana":
            solution = db.get(BananaPuzzle, session.current_puzzle_id).solution
            parity = "even" if solution % 2 == 0 else "odd"
            size = "5 or more" if solution >= 5 else "less than 5"
            state["hint"] = f"The missing number is {parity} and {size}."
        else:
            state["hint"] = _load_question(db, item["id"]).hint
        session.hints_left -= 1
        result["hint_text"] = state["hint"]

    elif kind == "fifty":
        if session.fifty_left <= 0:
            raise GameError(400, "No 50:50 left")
        if item["kind"] != "question":
            raise GameError(400, "50:50 only works on multiple-choice questions")
        q = _load_question(db, item["id"])
        if q.qtype != "multiple_choice" or state.get("removed"):
            raise GameError(400, "50:50 cannot be used on this question")
        wrong = [o.id for o in q.options if not o.is_correct]
        state["removed"] = random.sample(wrong, min(2, len(wrong)))
        session.fifty_left -= 1
        result["removed_option_ids"] = state["removed"]

    elif kind == "skip":
        if session.skip_left <= 0:
            raise GameError(400, "No skips left")
        session.skip_left -= 1
        db.add(PlayerAnswer(
            session_id=session.id,
            question_id=item.get("id") if item["kind"] == "question" else None,
            puzzle_id=session.current_puzzle_id, skipped=True,
            time_taken_ms=int(_elapsed_seconds(session) * 1000),
        ))
        _advance(session)
        state = {}
        _check_end(db, session)
        result["skipped"] = True

    if kind != "skip":
        session.current_state = state   # reassign so SQLAlchemy notices the JSON change

    publish(GameEvent.LIFELINE_USED, db=db, session=session, kind=kind)
    db.commit()
    result.update(_status_block(session))
    result["finished"] = session.status != "active"
    result["summary"] = build_summary(db, session) if result["finished"] else None
    return result


def pause_session(db: Session, session: GameSession, action: str) -> dict:
    """Pause stops the clock on the server. Each game allows 2 pauses (none in friend challenges)."""
    if session.status != "active":
        raise GameError(409, "This game has already finished")
    if action == "pause":
        if session.paused_at is not None:
            raise GameError(409, "Already paused")
        if session.mode == "challenge":
            raise GameError(400, "Friend challenges cannot be paused - it would not be fair")
        if session.pauses_left <= 0:
            raise GameError(400, "No pauses left in this game")
        session.paused_at = utcnow()
        session.pauses_left -= 1
        publish(GameEvent.GAME_PAUSED, db=db, session=session)
    else:
        paused = as_utc(session.paused_at)
        if paused is None:
            raise GameError(409, "The game is not paused")
        pause_length = utcnow() - paused
        # shift every timer forward by the length of the pause
        if session.current_started_at is not None:
            session.current_started_at = as_utc(session.current_started_at) + pause_length
        if session.ends_at is not None:
            session.ends_at = as_utc(session.ends_at) + pause_length
        session.paused_at = None
        publish(GameEvent.GAME_RESUMED, db=db, session=session)
    db.commit()
    return _status_block(session)


def quit_session(db: Session, session: GameSession) -> dict:
    session.paused_at = None
    if session.status == "active" and session.mode == "challenge":
        finish_session(db, session, "failed")   # keep the score so the friend gets a result
        db.commit()
    elif session.status == "active":
        session.status = "abandoned"
        session.ended_at = utcnow()
        db.commit()
    return {"status": session.status}


# ---------------------------------------------------------------- finishing

def finish_session(db: Session, session: GameSession, status: str) -> None:
    """Ends the game, applies completion bonuses, credits the profile and fires events."""
    if session.status != "active":
        return
    session.status = status
    session.ended_at = utcnow()
    user = db.get(User, session.user_id)
    profile = user.profile

    total = len(session.queue)
    ratio = session.correct_count / total if total else 0
    bonus: dict[str, int] = {}

    if session.mode == "adventure":
        level = db.get(Level, session.level_id)
        session.passed = status == "completed" and ratio * 100 >= level.pass_percent
        session.stars = scoring.stars_for(ratio, session.passed)
        if session.passed:
            bonus["level_complete"] = 5 + 5 * session.stars
    elif session.mode in ("daily", "banana"):
        session.passed = status == "completed" and ratio >= 0.6
        session.stars = scoring.stars_for(ratio, session.passed)
        if session.mode == "daily" and session.passed:
            already = db.scalar(select(func.count(GameSession.id)).where(
                GameSession.user_id == user.id,
                GameSession.daily_challenge_id == session.daily_challenge_id,
                GameSession.passed.is_(True),
                GameSession.id != session.id,
            ))
            if not already:
                bonus["daily_bonus"] = db.get(DailyChallenge, session.daily_challenge_id).bonus_bananas
    else:  # time_attack / survival are score-chasing modes with no pass mark
        session.passed = None
        session.stars = 0

    session.bananas_earned += sum(bonus.values())
    if session.passed:
        session.xp_earned += 50

    profile.bananas += session.bananas_earned
    profile.total_bananas += session.bananas_earned
    profile.xp += session.xp_earned
    profile.games_played += 1
    profile.best_streak = max(profile.best_streak, session.best_streak)

    result = {"bonus": bonus, "achievements": []}
    publish(GameEvent.REWARD_COLLECTED, db=db, session=session, user=user,
            bananas=session.bananas_earned, xp=session.xp_earned)
    # Progress, leaderboard and achievement handlers all react to this one event.
    publish(GameEvent.GAME_FINISHED, db=db, session=session, user=user, result=result)
    session.result_data = result
    db.flush()


# ---------------------------------------------------------------- summary

def build_summary(db: Session, session: GameSession) -> dict:
    answers = db.scalars(
        select(PlayerAnswer).where(PlayerAnswer.session_id == session.id).order_by(PlayerAnswer.id)
    ).all()
    question_texts = {}
    qids = [a.question_id for a in answers if a.question_id]
    if qids:
        question_texts = dict(db.execute(select(Question.id, Question.text).where(Question.id.in_(qids))).all())

    level_info = None
    if session.level_id:
        level = db.get(Level, session.level_id)
        world = db.get(World, level.world_id)
        next_level = db.scalar(select(Level).where(Level.world_id == world.id, Level.number == level.number + 1))
        if next_level is None:
            next_world = db.scalar(select(World).where(World.sort_order > world.sort_order)
                                   .order_by(World.sort_order))
            if next_world:
                next_level = db.scalar(select(Level).where(Level.world_id == next_world.id, Level.number == 1))
        level_info = {
            "level_id": level.id, "level_name": level.name, "level_number": level.number,
            "world_name": world.name, "world_emoji": world.emoji,
            "pass_percent": level.pass_percent,
            "next_level_id": next_level.id if next_level else None,
        }

    challenge_info = None
    if session.challenge_id:
        from app.models import Challenge  # local imports avoid a circular import
        from app.services.friends import challenge_view
        c = db.get(Challenge, session.challenge_id)
        if c:
            challenge_info = challenge_view(c, db.get(User, session.user_id))

    return {
        "session_id": session.id,
        "mode": session.mode,
        "status": session.status,
        "challenge": challenge_info,
        "score": session.score,
        "correct_count": session.correct_count,
        "answered_count": session.answered_count,
        "total": len(session.queue),
        "best_streak": session.best_streak,
        "bananas_earned": session.bananas_earned,
        "xp_earned": session.xp_earned,
        "passed": session.passed,
        "stars": session.stars,
        "level": level_info,
        "bonus": (session.result_data or {}).get("bonus", {}),
        "achievements": (session.result_data or {}).get("achievements", []),
        "answers": [
            {
                "kind": "banana" if a.puzzle_id and not a.question_id else "question",
                "text": question_texts.get(a.question_id, "Banana puzzle"),
                "correct": a.is_correct,
                "skipped": a.skipped,
                "timed_out": a.timed_out,
                "points": a.points,
                "time_ms": a.time_taken_ms,
            }
            for a in answers
        ],
    }
