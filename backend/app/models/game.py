# Monkey Quest - gameplay models: sessions, Banana puzzles, answers, progress, daily challenges
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

from datetime import date, datetime

from sqlalchemy import (
    JSON, Boolean, Date, DateTime, ForeignKey, Index, Integer, String, Text,
    UniqueConstraint, func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class DailyChallenge(Base):
    __tablename__ = "daily_challenges"

    id: Mapped[int] = mapped_column(primary_key=True)
    challenge_date: Mapped[date] = mapped_column(Date, unique=True)
    question_ids: Mapped[list] = mapped_column(JSON)
    bonus_bananas: Mapped[int] = mapped_column(Integer, default=15)


class GameSession(Base):
    """One play-through. All scoring state lives here on the server, never in the browser."""

    __tablename__ = "game_sessions"
    __table_args__ = (Index("ix_sessions_user_status", "user_id", "status"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    mode: Mapped[str] = mapped_column(String(20))  # adventure|time_attack|survival|daily|banana|challenge
    level_id: Mapped[int | None] = mapped_column(ForeignKey("levels.id"), nullable=True)
    daily_challenge_id: Mapped[int | None] = mapped_column(ForeignKey("daily_challenges.id"), nullable=True)
    challenge_id: Mapped[int | None] = mapped_column(
        ForeignKey("challenges.id", ondelete="SET NULL"), nullable=True, index=True)
    status: Mapped[str] = mapped_column(String(15), default="active")  # active | completed | failed

    # Queue of items to play, e.g. [{"kind": "question", "id": 4}, {"kind": "banana"}]
    queue: Mapped[list] = mapped_column(JSON)
    current_index: Mapped[int] = mapped_column(Integer, default=0)
    current_started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    current_puzzle_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    current_state: Mapped[dict] = mapped_column(JSON, default=dict)  # e.g. removed options, hint shown

    time_limit: Mapped[int] = mapped_column(Integer, default=20)   # per question (0 = none)
    paused_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    pauses_left: Mapped[int] = mapped_column(Integer, default=2, server_default="2")
    ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    score: Mapped[int] = mapped_column(Integer, default=0)
    correct_count: Mapped[int] = mapped_column(Integer, default=0)
    answered_count: Mapped[int] = mapped_column(Integer, default=0)
    lives: Mapped[int] = mapped_column(Integer, default=3)
    max_lives: Mapped[int] = mapped_column(Integer, default=3)
    streak: Mapped[int] = mapped_column(Integer, default=0)
    best_streak: Mapped[int] = mapped_column(Integer, default=0)
    bananas_earned: Mapped[int] = mapped_column(Integer, default=0)
    xp_earned: Mapped[int] = mapped_column(Integer, default=0)
    hints_left: Mapped[int] = mapped_column(Integer, default=1)
    fifty_left: Mapped[int] = mapped_column(Integer, default=1)
    skip_left: Mapped[int] = mapped_column(Integer, default=1)

    passed: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    stars: Mapped[int] = mapped_column(Integer, default=0)
    result_data: Mapped[dict] = mapped_column(JSON, default=dict)  # unlocked achievements etc.

    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    level = relationship("Level")


class BananaPuzzle(Base):
    """A puzzle fetched from the external Banana API. The solution stays on the server."""

    __tablename__ = "banana_puzzles"

    id: Mapped[int] = mapped_column(primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("game_sessions.id", ondelete="CASCADE"), index=True)
    image_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    fallback_text: Mapped[str | None] = mapped_column(String(100), nullable=True)
    solution: Mapped[int] = mapped_column(Integer)
    source: Mapped[str] = mapped_column(String(20))  # banana_api | fallback
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class PlayerAnswer(Base):
    __tablename__ = "player_answers"

    id: Mapped[int] = mapped_column(primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("game_sessions.id", ondelete="CASCADE"), index=True)
    question_id: Mapped[int | None] = mapped_column(ForeignKey("questions.id"), nullable=True)
    puzzle_id: Mapped[int | None] = mapped_column(ForeignKey("banana_puzzles.id"), nullable=True)
    selected_option_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    numeric_answer: Mapped[int | None] = mapped_column(Integer, nullable=True)
    is_correct: Mapped[bool] = mapped_column(Boolean, default=False)
    skipped: Mapped[bool] = mapped_column(Boolean, default=False)
    timed_out: Mapped[bool] = mapped_column(Boolean, default=False)
    time_taken_ms: Mapped[int] = mapped_column(Integer, default=0)
    points: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class PlayerProgress(Base):
    __tablename__ = "player_progress"
    __table_args__ = (UniqueConstraint("user_id", "level_id", name="uq_progress_user_level"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    level_id: Mapped[int] = mapped_column(ForeignKey("levels.id", ondelete="CASCADE"))
    best_score: Mapped[int] = mapped_column(Integer, default=0)
    stars: Mapped[int] = mapped_column(Integer, default=0)
    completed: Mapped[bool] = mapped_column(Boolean, default=False)
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
