# Monkey Quest - leaderboard, achievements and the banana shop
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.events import GameEvent, publish
from app.models import (
    Achievement, LeaderboardScore, PlayerAchievement, PlayerProfile, PlayerReward, Reward, User,
)
from app.security import get_current_user
from app.services.achievements import player_metrics

router = APIRouter(prefix="/api", tags=["social"])

BoardMode = Literal["xp", "friends", "adventure", "time_attack", "survival", "daily", "banana"]


@router.get("/leaderboard")
def leaderboard(mode: BoardMode = "xp", user: User = Depends(get_current_user),
                db: Session = Depends(get_db)):
    """Top 20 registered players. 'xp' ranks overall progress; other modes rank best score."""
    if mode == "friends":
        # Friends always see each other, even when hidden from the public leaderboard.
        from app.services.friends import friend_ids  # local import avoids a circular import
        ids = friend_ids(db, user) + [user.id]
        rows = db.execute(
            select(User.id, User.username, PlayerProfile.display_name, PlayerProfile.avatar,
                   PlayerProfile.xp.label("value"))
            .join(PlayerProfile, PlayerProfile.user_id == User.id)
            .where(User.id.in_(ids))
            .order_by(PlayerProfile.xp.desc(), User.id)
        ).all()
    elif mode == "xp":
        rows = db.execute(
            select(User.id, User.username, PlayerProfile.display_name, PlayerProfile.avatar,
                   PlayerProfile.xp.label("value"))
            .join(PlayerProfile, PlayerProfile.user_id == User.id)
            .where(User.is_guest.is_(False), PlayerProfile.show_on_leaderboard.is_(True))
            .order_by(PlayerProfile.xp.desc(), User.id).limit(20)
        ).all()
    else:
        best = func.max(LeaderboardScore.score).label("value")
        rows = db.execute(
            select(User.id, User.username, PlayerProfile.display_name, PlayerProfile.avatar, best)
            .join(LeaderboardScore, LeaderboardScore.user_id == User.id)
            .join(PlayerProfile, PlayerProfile.user_id == User.id)
            .where(User.is_guest.is_(False), PlayerProfile.show_on_leaderboard.is_(True),
                   LeaderboardScore.mode == mode)
            .group_by(User.id, User.username, PlayerProfile.display_name, PlayerProfile.avatar)
            .order_by(best.desc(), User.id).limit(20)
        ).all()

    entries = [{"rank": i, "username": r.username, "display_name": r.display_name,
                "avatar": r.avatar, "value": r.value, "is_me": r.id == user.id}
               for i, r in enumerate(rows, start=1)]
    return {"mode": mode, "entries": entries, "me_hidden": not user.profile.show_on_leaderboard}


@router.get("/achievements")
def achievements(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    owned = {pa.achievement_id: pa.unlocked_at for pa in db.scalars(
        select(PlayerAchievement).where(PlayerAchievement.user_id == user.id))}
    metrics = player_metrics(db, user)
    return [{
        "code": a.code, "name": a.name, "description": a.description, "icon": a.icon,
        "reward_bananas": a.reward_bananas, "threshold": a.threshold,
        "progress": min(metrics.get(a.metric, 0), a.threshold),
        "unlocked": a.id in owned, "unlocked_at": owned.get(a.id),
    } for a in db.scalars(select(Achievement).order_by(Achievement.id))]


@router.get("/shop")
def shop(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    owned = set(db.scalars(select(PlayerReward.reward_id).where(PlayerReward.user_id == user.id)))
    return {
        "bananas": user.profile.bananas,
        "equipped": user.profile.equipped_accessory,
        "items": [{"code": r.code, "name": r.name, "emoji": r.emoji, "cost": r.cost,
                   "owned": r.id in owned}
                  for r in db.scalars(select(Reward).order_by(Reward.cost))],
    }


@router.post("/shop/{code}/buy")
def buy(code: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    reward = db.scalar(select(Reward).where(Reward.code == code))
    if reward is None:
        raise HTTPException(404, "Item not found")
    if db.scalar(select(PlayerReward).where(PlayerReward.user_id == user.id,
                                            PlayerReward.reward_id == reward.id)):
        raise HTTPException(409, "You already own this item")
    if user.profile.bananas < reward.cost:
        raise HTTPException(400, "Not enough bananas")
    user.profile.bananas -= reward.cost
    user.profile.equipped_accessory = reward.code
    db.add(PlayerReward(user_id=user.id, reward_id=reward.id))
    publish(GameEvent.REWARD_COLLECTED, db=db, session=None, user=user, bananas=-reward.cost, xp=0)
    db.commit()
    return {"bananas": user.profile.bananas, "equipped": reward.code}


class EquipRequest(BaseModel):
    code: str | None = None


@router.post("/shop/equip")
def equip(body: EquipRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if body.code is not None:
        reward = db.scalar(select(Reward).where(Reward.code == body.code))
        owned = reward and db.scalar(select(PlayerReward).where(
            PlayerReward.user_id == user.id, PlayerReward.reward_id == reward.id))
        if not owned:
            raise HTTPException(400, "You do not own this item")
    user.profile.equipped_accessory = body.code
    db.commit()
    return {"equipped": body.code}
