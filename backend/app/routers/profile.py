# Monkey Quest - player profile, dashboard and public profiles
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db, utcnow
from app.models import (
    Achievement, DailyChallenge, GameSession, PlayerAchievement, PlayerProfile, User,
)
from app.schemas import ProfileOut, ProfileUpdate, UserOut
from app.security import get_current_user
from app.services.achievements import player_metrics
from app.services.progression import next_level_to_play, world_map

router = APIRouter(prefix="/api", tags=["profile"])


def xp_rank(db: Session, user: User) -> int | None:
    if user.is_guest or not user.profile.show_on_leaderboard:
        return None
    higher = db.scalar(
        select(func.count(PlayerProfile.id)).join(User, User.id == PlayerProfile.user_id)
        .where(User.is_guest.is_(False), PlayerProfile.show_on_leaderboard.is_(True),
               PlayerProfile.xp > user.profile.xp)
    )
    return (higher or 0) + 1


def _recent_achievements(db: Session, user: User, limit: int = 3) -> list[dict]:
    rows = db.scalars(
        select(PlayerAchievement).where(PlayerAchievement.user_id == user.id)
        .order_by(PlayerAchievement.unlocked_at.desc(), PlayerAchievement.id.desc()).limit(limit)
    ).all()
    return [{"code": r.achievement.code, "name": r.achievement.name, "icon": r.achievement.icon,
             "unlocked_at": r.unlocked_at} for r in rows]


def can_view_profile(db: Session, viewer: User, owner: User) -> bool:
    """Private profiles are visible only to their owner and their friends."""
    from app.services.friends import are_friends  # local import avoids a circular import
    return owner.profile.public_profile or viewer.id == owner.id or are_friends(db, viewer, owner)


@router.get("/profile/me")
def my_profile(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    total = db.scalar(select(func.count(Achievement.id))) or 0
    owned = db.scalar(select(func.count(PlayerAchievement.id))
                      .where(PlayerAchievement.user_id == user.id)) or 0
    return {
        "user": UserOut.model_validate(user),
        "rank": xp_rank(db, user),
        "stats": player_metrics(db, user),
        "achievements": {"unlocked": owned, "total": total},
        "recent_achievements": _recent_achievements(db, user, 5),
    }


@router.patch("/profile/me", response_model=ProfileOut)
def update_profile(body: ProfileUpdate, user: User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(user.profile, field, value)
    db.commit()
    return user.profile


@router.get("/dashboard")
def dashboard(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    today = utcnow().date()
    challenge = db.scalar(select(DailyChallenge).where(DailyChallenge.challenge_date == today))
    daily_done = False
    if challenge:
        daily_done = bool(db.scalar(select(func.count(GameSession.id)).where(
            GameSession.user_id == user.id, GameSession.daily_challenge_id == challenge.id,
            GameSession.passed.is_(True))))
    worlds = world_map(db, user)
    return {
        "user": UserOut.model_validate(user),
        "rank": xp_rank(db, user),
        "continue_level": next_level_to_play(db, user),
        "daily": {"date": today.isoformat(), "completed": daily_done, "bonus_bananas": 15},
        "recent_achievements": _recent_achievements(db, user),
        "worlds_unlocked": sum(1 for w in worlds if w["unlocked"]),
        "worlds_total": len(worlds),
        "stars": sum(w["stars"] for w in worlds),
        "max_stars": sum(w["max_stars"] for w in worlds),
    }


@router.get("/players/{username}")
def public_profile(username: str, me: User = Depends(get_current_user),
                   db: Session = Depends(get_db)):
    """Lets players compare themselves with others. Private data (email) is never returned."""
    user = db.scalar(select(User).where(func.lower(User.username) == username.lower()))
    if user is None or user.is_guest:
        raise HTTPException(404, "Player not found")
    if not can_view_profile(db, me, user):
        raise HTTPException(403, f"{user.profile.display_name} keeps their profile private")
    p = user.profile
    return {
        "username": user.username,
        "display_name": p.display_name,
        "avatar": p.avatar,
        "monkey_color": p.monkey_color,
        "equipped_accessory": p.equipped_accessory,
        "level": 1 + p.xp // 300,
        "xp": p.xp,
        "total_bananas": p.total_bananas,
        "best_streak": p.best_streak,
        "games_played": p.games_played,
        "accuracy": round(100 * p.correct_answers / p.total_answers) if p.total_answers else 0,
        "rank": xp_rank(db, user),
        "recent_achievements": _recent_achievements(db, user, 5),
    }
