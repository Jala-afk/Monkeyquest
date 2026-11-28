# Monkey Quest - friends and friend challenges
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

import random

from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session

from app.database import utcnow
from app.models import Challenge, Friendship, Question, User
from app.services.notifications import push_notification
from app.services.quiz_engine import GameError

CHALLENGE_QUESTIONS = 8


def _pair(a: int, b: int):
    return or_(
        and_(Friendship.requester_id == a, Friendship.addressee_id == b),
        and_(Friendship.requester_id == b, Friendship.addressee_id == a),
    )


def friendship_between(db: Session, a: User, b: User) -> Friendship | None:
    return db.scalar(select(Friendship).where(_pair(a.id, b.id)))


def are_friends(db: Session, a: User, b: User) -> bool:
    f = friendship_between(db, a, b)
    return bool(f and f.status == "accepted")


def friend_ids(db: Session, user: User) -> list[int]:
    rows = db.execute(select(Friendship.requester_id, Friendship.addressee_id).where(
        Friendship.status == "accepted",
        or_(Friendship.requester_id == user.id, Friendship.addressee_id == user.id),
    )).all()
    return [b if a == user.id else a for a, b in rows]


def relationship_status(db: Session, me: User, other: User) -> str | None:
    """'friend', 'outgoing' (I asked), 'incoming' (they asked) or None."""
    f = friendship_between(db, me, other)
    if f is None:
        return None
    if f.status == "accepted":
        return "friend"
    return "outgoing" if f.requester_id == me.id else "incoming"


def ensure_registered(user: User) -> None:
    if user.is_guest:
        raise GameError(403, "Create an account to add friends and send challenges")


def find_player(db: Session, username: str) -> User:
    other = db.scalar(select(User).where(func.lower(User.username) == username.lower()))
    if other is None or other.is_guest:
        raise GameError(404, "Player not found")
    return other


def send_request(db: Session, me: User, username: str) -> str:
    ensure_registered(me)
    other = find_player(db, username)
    if other.id == me.id:
        raise GameError(400, "You cannot add yourself")
    existing = friendship_between(db, me, other)
    if existing:
        if existing.status == "accepted":
            raise GameError(409, "You are already friends")
        if existing.requester_id == me.id:
            raise GameError(409, "Friend request already sent")
        # they already asked me -> accepting is the friendly thing to do
        existing.status = "accepted"
        existing.accepted_at = utcnow()
        push_notification(
            db,
            other.id,
            "friend_accepted",
            "Friend request accepted",
            f"{me.profile.display_name} (@{me.username}) is now your friend!",
            icon="🤝",
            link="/friends",
        )
        db.commit()
        return "accepted"
    db.add(Friendship(requester_id=me.id, addressee_id=other.id, status="pending"))
    db.commit()
    return "pending"


def respond_to_request(db: Session, me: User, request_id: int, accept: bool) -> None:
    f = db.get(Friendship, request_id)
    if f is None or f.status != "pending" or me.id not in (f.requester_id, f.addressee_id):
        raise GameError(404, "Friend request not found")
    if accept:
        if f.addressee_id != me.id:
            raise GameError(403, "Only the invited player can accept")
        f.status = "accepted"
        f.accepted_at = utcnow()
        push_notification(
            db,
            f.requester_id,
            "friend_accepted",
            "Friend request accepted",
            f"{me.profile.display_name} (@{me.username}) accepted your friend request!",
            icon="🤝",
            link="/friends",
        )
    else:
        db.delete(f)   # decline (addressee) or cancel (requester)
    db.commit()


def remove_friend(db: Session, me: User, username: str) -> None:
    other = find_player(db, username)
    f = friendship_between(db, me, other)
    if f is None or f.status != "accepted":
        raise GameError(404, "You are not friends")
    db.delete(f)
    db.commit()


# ---------------------------------------------------------------- challenges

def create_challenge(db: Session, me: User, username: str) -> Challenge:
    ensure_registered(me)
    other = find_player(db, username)
    if not are_friends(db, me, other):
        raise GameError(403, "You can only challenge friends")
    ids = list(db.scalars(select(Question.id).where(Question.difficulty <= 4)))
    challenge = Challenge(challenger_id=me.id, opponent_id=other.id, status="pending",
                          question_ids=random.sample(ids, min(CHALLENGE_QUESTIONS, len(ids))))
    db.add(challenge)
    db.flush()
    return challenge


def get_challenge_for(db: Session, me: User, challenge_id: int) -> Challenge:
    c = db.get(Challenge, challenge_id)
    if c is None or me.id not in (c.challenger_id, c.opponent_id):
        raise GameError(404, "Challenge not found")
    return c


def record_challenge_score(db: Session, session) -> None:
    """Called when a challenge game finishes. Decides the winner once both have played."""
    c = db.get(Challenge, session.challenge_id)
    if c is None:
        return
    if session.id == c.challenger_session_id:
        c.challenger_score = session.score
    elif session.id == c.opponent_session_id:
        c.opponent_score = session.score
    if c.challenger_score is not None and c.opponent_score is not None:
        c.status = "completed"
        c.completed_at = utcnow()
        if c.challenger_score > c.opponent_score:
            c.winner_id = c.challenger_id
        elif c.opponent_score > c.challenger_score:
            c.winner_id = c.opponent_id
        else:
            c.winner_id = None   # draw
    db.flush()


def challenge_view(c: Challenge, me: User) -> dict:
    mine_is_challenger = c.challenger_id == me.id
    other = c.opponent if mine_is_challenger else c.challenger
    my_score = c.challenger_score if mine_is_challenger else c.opponent_score
    their_score = c.opponent_score if mine_is_challenger else c.challenger_score
    if c.status == "completed":
        result = "draw" if c.winner_id is None else ("won" if c.winner_id == me.id else "lost")
    else:
        result = None
    return {
        "id": c.id,
        "status": c.status,
        "i_am_challenger": mine_is_challenger,
        "opponent": {"username": other.username, "display_name": other.profile.display_name,
                     "avatar": other.profile.avatar},
        "my_score": my_score,
        "their_score": their_score,
        "result": result,
        "can_play": (not mine_is_challenger and c.status == "pending" and c.opponent_session_id is None)
                    or (mine_is_challenger and c.challenger_session_id is None),
        "questions": len(c.question_ids),
        "created_at": c.created_at,
    }
