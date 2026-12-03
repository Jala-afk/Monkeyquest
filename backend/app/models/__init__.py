# Importing every model here lets Alembic and SQLAlchemy discover all tables.
from app.models.content import AnswerOption, Category, Level, Question, World
from app.models.game import BananaPuzzle, DailyChallenge, GameSession, PlayerAnswer, PlayerProgress
from app.models.social import (
    Achievement, Challenge, Friendship, LeaderboardScore, Notification, PlayerAchievement, PlayerReward, Reward,
)
from app.models.user import AuthCode, PlayerProfile, User

__all__ = [
    "User", "PlayerProfile", "AuthCode",
    "World", "Level", "Category", "Question", "AnswerOption",
    "DailyChallenge", "GameSession", "BananaPuzzle", "PlayerAnswer", "PlayerProgress",
    "LeaderboardScore", "Achievement", "PlayerAchievement", "Reward", "PlayerReward",
    "Friendship", "Challenge", "Notification",
]
