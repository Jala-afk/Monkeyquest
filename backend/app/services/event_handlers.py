# Monkey Quest - event handlers (EVENT-DRIVEN PROGRAMMING)
#
# Each function below subscribes to an event published by the quiz engine.
# Adding a new feature (e.g. e-mail on achievement) means adding a handler here,
# without changing the quiz engine at all.
#
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

import logging

from sqlalchemy import select

from app.events import GameEvent, publish, subscribe
from app.models import LeaderboardScore, PlayerProgress, User
from app.services.achievements import check_achievements
from app.services.notifications import push_notification

logger = logging.getLogger("monkeyquest.handlers")


@subscribe(GameEvent.ANSWER_SUBMITTED)
def update_answer_stats(db, session, is_correct, **_):
    user = db.get(User, session.user_id)
    user.profile.total_answers += 1
    if is_correct:
        user.profile.correct_answers += 1


@subscribe(GameEvent.GAME_FINISHED)
def update_level_progress(db, session, user, result, **_):
    if session.mode != "adventure" or session.level_id is None:
        return
    progress = db.scalar(select(PlayerProgress).where(
        PlayerProgress.user_id == user.id, PlayerProgress.level_id == session.level_id))
    if progress is None:
        progress = PlayerProgress(user_id=user.id, level_id=session.level_id,
                                  best_score=0, stars=0, completed=False, attempts=0)
        db.add(progress)
    progress.attempts += 1
    progress.best_score = max(progress.best_score, session.score)
    progress.stars = max(progress.stars, session.stars)
    if session.passed:
        first_time = not progress.completed
        progress.completed = True
        publish(GameEvent.LEVEL_COMPLETED, db=db, session=session, user=user, first_time=first_time)
    db.flush()


@subscribe(GameEvent.GAME_FINISHED)
def record_leaderboard_score(db, session, user, **_):
    if session.score > 0:
        db.add(LeaderboardScore(user_id=user.id, session_id=session.id,
                                mode=session.mode, score=session.score))
        db.flush()


@subscribe(GameEvent.GAME_FINISHED)
def update_friend_challenge(db, session, user, **_):
    if not session.challenge_id:
        return
    from app.models import Challenge  # local imports avoid a circular import
    from app.services.friends import record_challenge_score
    record_challenge_score(db, session)
    challenge = db.get(Challenge, session.challenge_id)
    # The friend who played first may have just won: give them their achievement too.
    if challenge and challenge.status == "completed":
        other_id = challenge.challenger_id if challenge.opponent_id == user.id else challenge.opponent_id
        other = db.get(User, other_id)
        if other:
            check_achievements(db, other)
            outcome = (
                "It's a draw"
                if challenge.winner_id is None
                else ("You won!" if challenge.winner_id == other.id else "You lost")
            )
            push_notification(
                db,
                other.id,
                "challenge_result",
                "Challenge finished",
                f"{outcome} against {user.profile.display_name} ({challenge.challenger_score} vs {challenge.opponent_score}).",
                icon="🏆" if challenge.winner_id == other.id else "⚔️",
                link="/friends",
            )


@subscribe(GameEvent.GAME_FINISHED)
def unlock_achievements(db, session, user, result, **_):
    for achievement in check_achievements(db, user):
        result["achievements"].append({
            "code": achievement.code, "name": achievement.name,
            "icon": achievement.icon, "reward_bananas": achievement.reward_bananas,
        })
        push_notification(
            db,
            user.id,
            "achievement",
            f"Achievement: {achievement.name}",
            f"Unlocked! +{achievement.reward_bananas} 🍌 reward.",
            icon=achievement.icon,
            link="/achievements",
        )


@subscribe(GameEvent.LEVEL_COMPLETED)
def log_level_completed(session, user, first_time, **_):
    logger.info("%s completed level %s (first time: %s)", user.username, session.level_id, first_time)


@subscribe(GameEvent.ACHIEVEMENT_UNLOCKED)
def log_achievement(user, achievement, **_):
    logger.info("%s unlocked achievement %s", user.username, achievement.code)
