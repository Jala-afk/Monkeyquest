# Monkey Quest - game content models: worlds, levels, categories, questions, answer options
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

from datetime import datetime

from sqlalchemy import (
    Boolean, CheckConstraint, DateTime, ForeignKey, Index, Integer, String, Text,
    UniqueConstraint, func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class World(Base):
    __tablename__ = "worlds"

    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(30), unique=True)
    name: Mapped[str] = mapped_column(String(50))
    description: Mapped[str] = mapped_column(Text)
    emoji: Mapped[str] = mapped_column(String(10))
    theme_color: Mapped[str] = mapped_column(String(7))
    sort_order: Mapped[int] = mapped_column(Integer, unique=True)
    difficulty: Mapped[int] = mapped_column(Integer)

    levels: Mapped[list["Level"]] = relationship(
        back_populates="world", order_by="Level.number", cascade="all, delete-orphan"
    )


class Level(Base):
    __tablename__ = "levels"
    __table_args__ = (UniqueConstraint("world_id", "number", name="uq_level_world_number"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    world_id: Mapped[int] = mapped_column(ForeignKey("worlds.id", ondelete="CASCADE"), index=True)
    number: Mapped[int] = mapped_column(Integer)
    name: Mapped[str] = mapped_column(String(50))
    question_count: Mapped[int] = mapped_column(Integer, default=6)   # includes the Banana bonus
    pass_percent: Mapped[int] = mapped_column(Integer, default=60)
    time_limit: Mapped[int] = mapped_column(Integer, default=20)      # seconds per question

    world: Mapped[World] = relationship(back_populates="levels")


class Category(Base):
    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(40), unique=True)
    emoji: Mapped[str] = mapped_column(String(10))


class Question(Base):
    __tablename__ = "questions"
    __table_args__ = (
        CheckConstraint("difficulty BETWEEN 1 AND 5", name="ck_question_difficulty"),
        CheckConstraint("qtype IN ('multiple_choice', 'true_false')", name="ck_question_type"),
        Index("ix_questions_world_difficulty", "world_id", "difficulty"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    world_id: Mapped[int] = mapped_column(ForeignKey("worlds.id", ondelete="CASCADE"))
    category_id: Mapped[int] = mapped_column(ForeignKey("categories.id"), index=True)
    qtype: Mapped[str] = mapped_column(String(20))
    text: Mapped[str] = mapped_column(Text)
    image_emoji: Mapped[str | None] = mapped_column(String(30), nullable=True)  # picture clue
    difficulty: Mapped[int] = mapped_column(Integer, default=1)
    hint: Mapped[str] = mapped_column(Text)
    explanation: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    category: Mapped[Category] = relationship()
    options: Mapped[list["AnswerOption"]] = relationship(
        back_populates="question", order_by="AnswerOption.id", cascade="all, delete-orphan"
    )


class AnswerOption(Base):
    __tablename__ = "answer_options"

    id: Mapped[int] = mapped_column(primary_key=True)
    question_id: Mapped[int] = mapped_column(ForeignKey("questions.id", ondelete="CASCADE"), index=True)
    text: Mapped[str] = mapped_column(String(200))
    # Never sent to the browser - answers are validated on the server only.
    is_correct: Mapped[bool] = mapped_column(Boolean, default=False)

    question: Mapped[Question] = relationship(back_populates="options")
