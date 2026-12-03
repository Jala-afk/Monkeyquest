# Monkey Quest - Pydantic schemas: validate every JSON request and shape JSON responses
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, computed_field, field_validator

XP_PER_LEVEL = 300
ALLOWED_AVATARS = ["🐒", "🐵", "🦍", "🦧", "🐯", "🦜", "🐸", "🐼"]
Theme = Literal["jungle", "ocean", "volcano", "night", "candy"]

SECURITY_QUESTIONS = [
    "What was the name of your first pet?",
    "In which city were you born?",
    "What is your favourite food?",
    "What was the name of your first school?",
    "What is your favourite animal?",
    "What is the name of your favourite teacher?",
]


def check_password_strength(v: str) -> str:
    if not re.search(r"[A-Za-z]", v) or not re.search(r"\d", v):
        raise ValueError("Password must contain at least one letter and one number")
    return v


def check_security_question(v: str) -> str:
    if v not in SECURITY_QUESTIONS:
        raise ValueError("Please choose one of the listed security questions")
    return v


# ---------- Auth ----------

class RegisterRequest(BaseModel):
    username: str = Field(min_length=3, max_length=20)
    email: EmailStr
    password: str = Field(min_length=8, max_length=64)
    security_question: str
    security_answer: str = Field(min_length=2, max_length=60)

    @field_validator("username")
    @classmethod
    def username_chars(cls, v: str) -> str:
        if not re.fullmatch(r"[A-Za-z0-9_]+", v):
            raise ValueError("Username can only contain letters, numbers and underscores")
        if v.lower().startswith("guest"):
            raise ValueError("Usernames starting with 'guest' are reserved")
        return v

    _password = field_validator("password")(check_password_strength)
    _question = field_validator("security_question")(check_security_question)


class LoginRequest(BaseModel):
    login: str = Field(min_length=3, max_length=255, description="Username or email")
    password: str = Field(min_length=1, max_length=64)


class LoginOtpVerifyRequest(BaseModel):
    mfa_token: str = Field(min_length=10, max_length=128)
    otp: str = Field(min_length=4, max_length=12)


class LoginOtpResendRequest(BaseModel):
    mfa_token: str = Field(min_length=10, max_length=128)


class MfaToggleRequest(BaseModel):
    enabled: bool


class GoogleAuthRequest(BaseModel):
    credential: str = Field(min_length=10, max_length=4096)


class ForgotPasswordRequest(BaseModel):
    login: str = Field(min_length=3, max_length=255)


class EmailResetPasswordRequest(BaseModel):
    token: str | None = Field(default=None, max_length=128)
    login: str | None = Field(default=None, max_length=255)
    otp: str | None = Field(default=None, max_length=12)
    new_password: str = Field(min_length=8, max_length=64)

    _password = field_validator("new_password")(check_password_strength)


class ResetPasswordRequest(BaseModel):
    login: str = Field(min_length=3, max_length=255)
    answer: str = Field(min_length=1, max_length=60)
    new_password: str = Field(min_length=8, max_length=64)

    _password = field_validator("new_password")(check_password_strength)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=64)
    new_password: str = Field(min_length=8, max_length=64)

    _password = field_validator("new_password")(check_password_strength)


class SecurityQuestionUpdate(BaseModel):
    password: str = Field(min_length=1, max_length=64)
    security_question: str
    security_answer: str = Field(min_length=2, max_length=60)

    _question = field_validator("security_question")(check_security_question)


class ProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    display_name: str
    avatar: str
    monkey_color: str
    equipped_accessory: str | None
    bananas: int
    total_bananas: int
    xp: int
    games_played: int
    correct_answers: int
    total_answers: int
    best_streak: int
    sound_enabled: bool
    sfx_volume: int = 70
    music_enabled: bool = True
    music_volume: int = 40
    theme: str = "jungle"
    onboarded: bool = False
    show_event_log: bool
    show_on_leaderboard: bool = True
    public_profile: bool = True

    @computed_field
    @property
    def level(self) -> int:
        return 1 + self.xp // XP_PER_LEVEL

    @computed_field
    @property
    def xp_into_level(self) -> int:
        return self.xp % XP_PER_LEVEL

    @computed_field
    @property
    def xp_per_level(self) -> int:
        return XP_PER_LEVEL


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    email: str | None
    is_guest: bool
    auth_provider: str = "local"
    mfa_enabled: bool = False
    security_question: str | None = None
    profile: ProfileOut


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class LoginResponse(BaseModel):
    mfa_required: bool = False
    access_token: str | None = None
    token_type: str = "bearer"
    user: UserOut | None = None
    mfa_token: str | None = None
    masked_email: str | None = None
    email_sent: bool = True
    dev_otp: str | None = None


class ProfileUpdate(BaseModel):
    display_name: str | None = Field(default=None, min_length=2, max_length=30)
    avatar: str | None = None
    monkey_color: str | None = None
    sound_enabled: bool | None = None
    sfx_volume: int | None = Field(default=None, ge=0, le=100)
    music_enabled: bool | None = None
    music_volume: int | None = Field(default=None, ge=0, le=100)
    theme: Theme | None = None
    onboarded: bool | None = None
    show_event_log: bool | None = None
    show_on_leaderboard: bool | None = None
    public_profile: bool | None = None

    @field_validator("avatar")
    @classmethod
    def avatar_allowed(cls, v):
        if v is not None and v not in ALLOWED_AVATARS:
            raise ValueError("Unknown avatar")
        return v

    @field_validator("monkey_color")
    @classmethod
    def color_hex(cls, v):
        if v is not None and not re.fullmatch(r"#[0-9a-fA-F]{6}", v):
            raise ValueError("Colour must look like #a1b2c3")
        return v

    @field_validator("display_name")
    @classmethod
    def display_name_clean(cls, v):
        if v is not None:
            v = v.strip()
            if not re.fullmatch(r"[\w .'-]{2,30}", v):
                raise ValueError("Display name has invalid characters")
        return v


# ---------- Game ----------

GameMode = Literal["adventure", "time_attack", "survival", "daily", "banana"]


class StartGameRequest(BaseModel):
    mode: GameMode
    level_id: int | None = None


class AnswerRequest(BaseModel):
    option_id: int | None = None
    number: int | None = Field(default=None, ge=0, le=99)  # for Banana puzzles


class DeleteAccountRequest(BaseModel):
    confirm: str = Field(description='Must be the word "DELETE"')
    password: str | None = Field(default=None, max_length=64)


class PauseRequest(BaseModel):
    action: Literal["pause", "resume"]


class LifelineRequest(BaseModel):
    type: Literal["hint", "fifty", "skip"]
