# Monkey Quest - privacy helpers: data export, account deletion, data retention
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

import logging
from datetime import timedelta

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.database import utcnow
from app.models import (
    GameSession, LeaderboardScore, Level, PlayerAchievement, PlayerAnswer, PlayerProgress,
    PlayerReward, User, World,
)

logger = logging.getLogger("monkeyquest.privacy")

GUEST_RETENTION_DAYS = 30


def _iso(value):
    return value.isoformat() if value else None


def export_user_data(db: Session, user: User) -> dict:
    """Everything we store about a player, in a portable JSON format (right of access)."""
    p = user.profile
    progress = db.execute(
        select(PlayerProgress, Level.name, World.name)
        .join(Level, Level.id == PlayerProgress.level_id)
        .join(World, World.id == Level.world_id)
        .where(PlayerProgress.user_id == user.id)
    ).all()
    sessions = db.scalars(select(GameSession).where(GameSession.user_id == user.id)
                          .order_by(GameSession.id)).all()
    answer_count = db.scalar(
        select(func.count(PlayerAnswer.id)).join(GameSession, GameSession.id == PlayerAnswer.session_id)
        .where(GameSession.user_id == user.id)
    ) or 0
    achievements = db.scalars(select(PlayerAchievement).where(PlayerAchievement.user_id == user.id)).all()
    rewards = db.scalars(select(PlayerReward).where(PlayerReward.user_id == user.id)).all()
    scores = db.scalars(select(LeaderboardScore).where(LeaderboardScore.user_id == user.id)).all()

    return {
        "export_info": {
            "generated_at": _iso(utcnow()),
            "service": "Monkey Quest",
            "note": "Your password and security answer are stored only as one-way bcrypt hashes "
                    "and are therefore not included.",
        },
        "account": {
            "username": user.username,
            "email": user.email,
            "is_guest": user.is_guest,
            "created_at": _iso(user.created_at),
            "last_login_at": _iso(user.last_login_at),
            "security_question": user.security_question,
        },
        "profile": {
            "display_name": p.display_name, "avatar": p.avatar, "monkey_color": p.monkey_color,
            "equipped_accessory": p.equipped_accessory, "bananas": p.bananas,
            "total_bananas": p.total_bananas, "xp": p.xp, "games_played": p.games_played,
            "correct_answers": p.correct_answers, "total_answers": p.total_answers,
            "best_streak": p.best_streak,
            "settings": {
                "sound_enabled": p.sound_enabled, "sfx_volume": p.sfx_volume,
                "music_enabled": p.music_enabled, "music_volume": p.music_volume, "theme": p.theme,
                "show_event_log": p.show_event_log,
                "show_on_leaderboard": p.show_on_leaderboard, "public_profile": p.public_profile,
            },
        },
        "level_progress": [
            {"world": world_name, "level": level_name, "completed": pr.completed, "stars": pr.stars,
             "best_score": pr.best_score, "attempts": pr.attempts}
            for pr, level_name, world_name in progress
        ],
        "games": [
            {"id": s.id, "mode": s.mode, "status": s.status, "score": s.score,
             "correct": s.correct_count, "answered": s.answered_count,
             "bananas_earned": s.bananas_earned, "started_at": _iso(s.started_at), "ended_at": _iso(s.ended_at)}
            for s in sessions
        ],
        "answers_recorded": answer_count,
        "achievements": [{"code": a.achievement.code, "name": a.achievement.name,
                          "unlocked_at": _iso(a.unlocked_at)} for a in achievements],
        "shop_items": [{"code": r.reward.code, "name": r.reward.name,
                        "acquired_at": _iso(r.acquired_at)} for r in rewards],
        "leaderboard_scores": [{"mode": s.mode, "score": s.score, "at": _iso(s.created_at)} for s in scores],
        "friends": _friends(db, user),
    }


def _friends(db: Session, user: User) -> list[dict]:
    from app.models import Friendship  # local import keeps the top of the file short
    rows = db.scalars(select(Friendship).where(
        (Friendship.requester_id == user.id) | (Friendship.addressee_id == user.id))).all()
    out = []
    for f in rows:
        other = f.addressee if f.requester_id == user.id else f.requester
        out.append({"username": other.username, "status": f.status,
                    "requested_by_me": f.requester_id == user.id, "since": _iso(f.created_at)})
    return out


def delete_user(db: Session, user: User) -> None:
    """Right to erasure. Related rows are removed by ON DELETE CASCADE foreign keys."""
    db.delete(user)
    db.commit()


def remove_inactive_guests(db: Session) -> int:
    """Data minimisation: guest accounts unused for 30 days are deleted automatically."""
    cutoff = utcnow() - timedelta(days=GUEST_RETENTION_DAYS)
    result = db.execute(delete(User).where(User.is_guest.is_(True), User.last_login_at < cutoff))
    db.commit()
    return result.rowcount or 0
