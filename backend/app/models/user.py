# Monkey Quest - identity models: users and player profiles (VIRTUAL IDENTITY)
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

from datetime import datetime

from sqlalchemy import Boolean, CheckConstraint, DateTime, ForeignKey, Integer, String, false, func, true
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class User(Base):
    """The account itself: who you are and how you prove it (login credentials)."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    email: Mapped[str | None] = mapped_column(String(255), unique=True, index=True, nullable=True)
    # Only a bcrypt hash is stored - never the plain-text password.
    password_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    google_id: Mapped[str | None] = mapped_column(String(255), unique=True, index=True, nullable=True)
    auth_provider: Mapped[str] = mapped_column(String(20), default="local", server_default="local")
    is_guest: Mapped[bool] = mapped_column(Boolean, default=False)
    # Account recovery: a chosen security question + bcrypt hash of the (normalised) answer.
    security_question: Mapped[str | None] = mapped_column(String(120), nullable=True)
    security_answer_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    # Increasing this number invalidates every JWT issued before (used for logout).
    token_version: Mapped[int] = mapped_column(Integer, default=0)
    mfa_enabled: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    profile: Mapped["PlayerProfile"] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    auth_codes: Mapped[list["AuthCode"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )

    @property
    def has_password(self) -> bool:
        return bool(self.password_hash)


class AuthCode(Base):
    """One-time codes for email MFA login and password reset (OTP + reset link token)."""

    __tablename__ = "auth_codes"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    purpose: Mapped[str] = mapped_column(String(20), index=True)  # "login_mfa" | "password_reset"
    code_hash: Mapped[str] = mapped_column(String(64))
    link_token_hash: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    challenge_token: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    used: Mapped[bool] = mapped_column(Boolean, default=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    user: Mapped[User] = relationship(back_populates="auth_codes")


class PlayerProfile(Base):
    """The player's in-game identity: name, look, currency and lifetime stats."""

    __tablename__ = "player_profiles"
    __table_args__ = (
        CheckConstraint("bananas >= 0", name="ck_profile_bananas_positive"),
        CheckConstraint("xp >= 0", name="ck_profile_xp_positive"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True)
    display_name: Mapped[str] = mapped_column(String(30))
    avatar: Mapped[str] = mapped_column(String(10), default="🐒")
    monkey_color: Mapped[str] = mapped_column(String(7), default="#8b5a2b")
    equipped_accessory: Mapped[str | None] = mapped_column(String(40), nullable=True)

    bananas: Mapped[int] = mapped_column(Integer, default=0)          # spendable
    total_bananas: Mapped[int] = mapped_column(Integer, default=0)    # lifetime earned
    xp: Mapped[int] = mapped_column(Integer, default=0)
    games_played: Mapped[int] = mapped_column(Integer, default=0)
    correct_answers: Mapped[int] = mapped_column(Integer, default=0)
    total_answers: Mapped[int] = mapped_column(Integer, default=0)
    best_streak: Mapped[int] = mapped_column(Integer, default=0)

    sound_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    sfx_volume: Mapped[int] = mapped_column(Integer, default=70, server_default="70")
    music_enabled: Mapped[bool] = mapped_column(Boolean, default=True, server_default=true())
    music_volume: Mapped[int] = mapped_column(Integer, default=40, server_default="40")
    theme: Mapped[str] = mapped_column(String(20), default="jungle", server_default="jungle")
    show_event_log: Mapped[bool] = mapped_column(Boolean, default=False)
    onboarded: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())

    # Privacy choices (privacy by default would be False; we default to visible for a game,
    # but every player can switch these off in the Privacy centre)
    show_on_leaderboard: Mapped[bool] = mapped_column(Boolean, default=True, server_default=true())
    public_profile: Mapped[bool] = mapped_column(Boolean, default=True, server_default=true())

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    user: Mapped[User] = relationship(back_populates="profile")
