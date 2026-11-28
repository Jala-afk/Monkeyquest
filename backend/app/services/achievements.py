# Monkey Quest - achievement checking
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.events import GameEvent, publish
from app.models import (
    Achievement, Challenge, Friendship, GameSession, PlayerAchievement, PlayerAnswer, PlayerProgress,
    User,
)


def player_metrics(db: Session, user: User) -> dict[str, int]:
    """Every statistic an achievement can be based on."""
    profile = user.profile

    def session_max(column, mode):
        return db.scalar(select(func.coalesce(func.max(column), 0)).where(
            GameSession.user_id == user.id, GameSession.mode == mode)) or 0

    return {
        "games_played": profile.games_played,
        "total_bananas": profile.total_bananas,
        "best_streak": profile.best_streak,
        "xp": profile.xp,
        "levels_completed": db.scalar(select(func.count(PlayerProgress.id)).where(
            PlayerProgress.user_id == user.id, PlayerProgress.completed.is_(True))) or 0,
        "three_star_levels": db.scalar(select(func.count(PlayerProgress.id)).where(
            PlayerProgress.user_id == user.id, PlayerProgress.stars == 3)) or 0,
        "banana_puzzles_solved": db.scalar(
            select(func.count(PlayerAnswer.id))
            .join(GameSession, GameSession.id == PlayerAnswer.session_id)
            .where(GameSession.user_id == user.id, PlayerAnswer.puzzle_id.is_not(None),
                   PlayerAnswer.is_correct.is_(True))) or 0,
        "daily_completed": db.scalar(select(func.count(GameSession.id)).where(
            GameSession.user_id == user.id, GameSession.mode == "daily",
            GameSession.passed.is_(True))) or 0,
        "time_attack_score": session_max(GameSession.score, "time_attack"),
        "survival_correct": session_max(GameSession.correct_count, "survival"),
        "friends": db.scalar(select(func.count(Friendship.id)).where(
            Friendship.status == "accepted",
            (Friendship.requester_id == user.id) | (Friendship.addressee_id == user.id))) or 0,
        "challenges_won": db.scalar(select(func.count(Challenge.id)).where(
            Challenge.winner_id == user.id)) or 0,
    }


def check_achievements(db: Session, user: User) -> list[Achievement]:
    """Unlocks every achievement whose threshold is now reached. Returns the new ones."""
    owned = set(db.scalars(select(PlayerAchievement.achievement_id)
                           .where(PlayerAchievement.user_id == user.id)))
    metrics = player_metrics(db, user)
    unlocked = []
    for achievement in db.scalars(select(Achievement).order_by(Achievement.id)):
        if achievement.id in owned:
            continue
        if metrics.get(achievement.metric, 0) >= achievement.threshold:
            db.add(PlayerAchievement(user_id=user.id, achievement_id=achievement.id))
            user.profile.bananas += achievement.reward_bananas
            user.profile.total_bananas += achievement.reward_bananas
            unlocked.append(achievement)
            publish(GameEvent.ACHIEVEMENT_UNLOCKED, db=db, user=user, achievement=achievement)
    db.flush()
    return unlocked
