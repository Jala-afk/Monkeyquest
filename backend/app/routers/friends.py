# Monkey Quest - friends & challenges routes
#   GET    /api/friends                         my friends + pending requests
#   GET    /api/friends/search?q=               find players by name
#   POST   /api/friends/requests                send a friend request {username}
#   POST   /api/friends/requests/{id}/accept    accept a request
#   DELETE /api/friends/requests/{id}           decline / cancel a request
#   DELETE /api/friends/{username}              remove a friend
#   GET    /api/challenges                      my challenges
#   POST   /api/challenges                      challenge a friend {username} -> starts my game
#   POST   /api/challenges/{id}/accept          play a challenge I received
#   POST   /api/challenges/{id}/decline         decline it
#   GET    /api/notifications                   counts for the badge in the top bar
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Challenge, Friendship, PlayerProfile, User
from app.security import get_current_user
from app.services import friends as svc
from app.services import notifications as notif_svc
from app.services import quiz_engine
from app.services.quiz_engine import GameError

router = APIRouter(prefix="/api", tags=["friends"])


class UsernameBody(BaseModel):
    username: str = Field(min_length=3, max_length=20)


def _run(fn, *args):
    try:
        return fn(*args)
    except GameError as error:
        raise HTTPException(error.status_code, error.message)


def _card(u: User) -> dict:
    p = u.profile
    return {
        "username": u.username, "display_name": p.display_name, "avatar": p.avatar,
        "monkey_color": p.monkey_color, "equipped_accessory": p.equipped_accessory,
        "level": 1 + p.xp // 300, "xp": p.xp, "best_streak": p.best_streak,
        "total_bananas": p.total_bananas,
    }


@router.get("/friends")
def my_friends(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.is_guest:
        return {"friends": [], "incoming": [], "outgoing": [], "guest": True}
    rows = db.scalars(select(Friendship).where(
        or_(Friendship.requester_id == user.id, Friendship.addressee_id == user.id))).all()
    friends, incoming, outgoing = [], [], []
    for f in rows:
        other = f.addressee if f.requester_id == user.id else f.requester
        if f.status == "accepted":
            friends.append({**_card(other), "since": f.accepted_at})
        elif f.addressee_id == user.id:
            incoming.append({"request_id": f.id, **_card(other)})
        else:
            outgoing.append({"request_id": f.id, **_card(other)})
    friends.sort(key=lambda c: -c["xp"])
    return {"friends": friends, "incoming": incoming, "outgoing": outgoing, "guest": False}


@router.get("/friends/search")
def search(q: str = Query(min_length=2, max_length=20), user: User = Depends(get_current_user),
           db: Session = Depends(get_db)):
    pattern = f"{q.lower()}%"
    found = db.scalars(
        select(User).join(PlayerProfile, PlayerProfile.user_id == User.id)
        .where(User.is_guest.is_(False), User.id != user.id,
               or_(func.lower(User.username).like(pattern), func.lower(PlayerProfile.display_name).like(pattern)))
        .order_by(User.username).limit(10)
    ).all()
    return [{**_card(u), "relationship": svc.relationship_status(db, user, u)} for u in found]


@router.post("/friends/requests", status_code=201)
def send_request(body: UsernameBody, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return {"status": _run(svc.send_request, db, user, body.username)}


@router.post("/friends/requests/{request_id}/accept")
def accept_request(request_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _run(svc.respond_to_request, db, user, request_id, True)
    return {"status": "accepted"}


@router.delete("/friends/requests/{request_id}")
def decline_request(request_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _run(svc.respond_to_request, db, user, request_id, False)
    return {"status": "removed"}


@router.delete("/friends/{username}")
def remove(username: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _run(svc.remove_friend, db, user, username)
    return {"status": "removed"}


# ---------------------------------------------------------------- challenges

@router.get("/challenges")
def my_challenges(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(Challenge).where(or_(Challenge.challenger_id == user.id, Challenge.opponent_id == user.id))
        .order_by(Challenge.id.desc()).limit(30)
    ).all()
    views = [svc.challenge_view(c, user) for c in rows]
    return {
        "to_play": [v for v in views if v["status"] == "pending" and v["can_play"]],
        "waiting": [v for v in views if v["status"] == "pending" and not v["can_play"]],
        "finished": [v for v in views if v["status"] != "pending"][:10],
    }


@router.post("/challenges", status_code=201)
def create_challenge(body: UsernameBody, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    challenge = _run(svc.create_challenge, db, user, body.username)
    session = _run(quiz_engine.start_session, db, user, "challenge", None, challenge)
    return {"challenge_id": challenge.id, "session_id": session.id}


@router.post("/challenges/{challenge_id}/accept")
def accept_challenge(challenge_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = _run(svc.get_challenge_for, db, user, challenge_id)
    if c.opponent_id != user.id or c.status != "pending" or c.opponent_session_id is not None:
        raise HTTPException(409, "This challenge cannot be played")
    session = _run(quiz_engine.start_session, db, user, "challenge", None, c)
    return {"session_id": session.id}


@router.post("/challenges/{challenge_id}/decline")
def decline_challenge(challenge_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    c = _run(svc.get_challenge_for, db, user, challenge_id)
    if c.opponent_id != user.id or c.status != "pending" or c.opponent_session_id is not None:
        raise HTTPException(409, "This challenge cannot be declined")
    c.status = "declined"
    db.commit()
    return {"status": "declined"}


@router.get("/notifications")
def notifications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return notif_svc.build_notifications_payload(db, user)


@router.post("/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    if not notif_svc.mark_read(db, user, notification_id):
        raise HTTPException(404, "Notification not found")
    return {"status": "ok"}


@router.post("/notifications/read-all")
def mark_all_notifications_read(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    notif_svc.mark_all_read(db, user)
    return {"status": "ok"}


@router.delete("/notifications/{notification_id}")
def delete_notification(
    notification_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    if not notif_svc.delete_notification(db, user, notification_id):
        raise HTTPException(404, "Notification not found")
    return {"status": "deleted"}


@router.delete("/notifications")
def clear_notifications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    notif_svc.clear_notifications(db, user)
    return {"status": "cleared"}
