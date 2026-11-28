# Monkey Quest - notification helpers (in-game alerts + actionable social items)
from sqlalchemy import delete, func, select, update
from sqlalchemy.orm import Session

from app.models import Challenge, Friendship, Notification, User


def push_notification(
    db: Session,
    user_id: int,
    kind: str,
    title: str,
    message: str,
    icon: str = "🔔",
    link: str | None = None,
) -> Notification:
    item = Notification(
        user_id=user_id,
        kind=kind,
        title=title[:120],
        message=message,
        icon=icon[:16],
        link=link,
    )
    db.add(item)
    return item


def build_notifications_payload(db: Session, user: User) -> dict:
    if user.is_guest:
        return {
            "friend_requests": 0,
            "challenges": 0,
            "unread_alerts": 0,
            "total": 0,
            "items": [],
        }

    incoming_requests = db.scalars(
        select(Friendship)
        .where(Friendship.addressee_id == user.id, Friendship.status == "pending")
        .order_by(Friendship.created_at.desc())
    ).all()

    pending_challenges = db.scalars(
        select(Challenge)
        .where(
            Challenge.opponent_id == user.id,
            Challenge.status == "pending",
            Challenge.opponent_session_id.is_(None),
        )
        .order_by(Challenge.created_at.desc())
    ).all()

    alerts = db.scalars(
        select(Notification)
        .where(Notification.user_id == user.id)
        .order_by(Notification.created_at.desc(), Notification.id.desc())
        .limit(25)
    ).all()

    unread_alerts = db.scalar(
        select(func.count(Notification.id)).where(
            Notification.user_id == user.id, Notification.is_read.is_(False)
        )
    ) or 0

    items = []
    for f in incoming_requests:
        other = f.requester
        items.append({
            "id": f"friend-req-{f.id}",
            "kind": "friend_request",
            "request_id": f.id,
            "title": "New friend request",
            "message": f"{other.profile.display_name} (@{other.username}) wants to be friends.",
            "icon": other.profile.avatar,
            "link": "/friends",
            "is_read": False,
            "actionable": True,
            "created_at": f.created_at,
        })

    for c in pending_challenges:
        other = c.challenger
        score_hint = f" (scored {c.challenger_score})" if c.challenger_score is not None else ""
        items.append({
            "id": f"challenge-{c.id}",
            "kind": "challenge",
            "challenge_id": c.id,
            "title": "Friend challenge!",
            "message": f"{other.profile.display_name}{score_hint} challenged you to {len(c.question_ids)} questions.",
            "icon": "⚔️",
            "link": "/friends",
            "is_read": False,
            "actionable": True,
            "created_at": c.created_at,
        })

    for n in alerts:
        items.append({
            "id": f"alert-{n.id}",
            "notification_id": n.id,
            "kind": n.kind,
            "title": n.title,
            "message": n.message,
            "icon": n.icon,
            "link": n.link,
            "is_read": n.is_read,
            "actionable": False,
            "created_at": n.created_at,
        })

    req_count = len(incoming_requests)
    ch_count = len(pending_challenges)
    return {
        "friend_requests": req_count,
        "challenges": ch_count,
        "unread_alerts": unread_alerts,
        "total": req_count + ch_count + unread_alerts,
        "items": items,
    }


def mark_read(db: Session, user: User, notification_id: int) -> bool:
    item = db.scalar(
        select(Notification).where(Notification.id == notification_id, Notification.user_id == user.id)
    )
    if item is None:
        return False
    item.is_read = True
    db.commit()
    return True


def mark_all_read(db: Session, user: User) -> None:
    db.execute(
        update(Notification)
        .where(Notification.user_id == user.id, Notification.is_read.is_(False))
        .values(is_read=True)
    )
    db.commit()


def delete_notification(db: Session, user: User, notification_id: int) -> bool:
    result = db.execute(
        delete(Notification).where(Notification.id == notification_id, Notification.user_id == user.id)
    )
    db.commit()
    return bool(result.rowcount)


def clear_notifications(db: Session, user: User) -> None:
    db.execute(delete(Notification).where(Notification.user_id == user.id))
    db.commit()
