# Monkey Quest - password hashing, JWT tokens and route protection (VIRTUAL IDENTITY)
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.
# Libraries: bcrypt (password hashing), PyJWT (JSON Web Tokens).

import time
from collections import defaultdict, deque
from datetime import timedelta

import bcrypt
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db, utcnow
from app.models import User

bearer_scheme = HTTPBearer(auto_error=False)


# ---------- Passwords ----------

def hash_password(password: str) -> str:
    """bcrypt adds a random salt and is deliberately slow, which defeats rainbow tables."""
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str | None) -> bool:
    if not password_hash:
        return False
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except ValueError:
        return False


def normalise_answer(answer: str) -> str:
    """'  Colombo ' and 'colombo' should count as the same security answer."""
    return " ".join(answer.lower().split())


def hash_answer(answer: str) -> str:
    return hash_password(normalise_answer(answer))


def verify_answer(answer: str, answer_hash: str | None) -> bool:
    return verify_password(normalise_answer(answer), answer_hash)


# ---------- JWT ----------

def create_access_token(user: User) -> str:
    now = utcnow()
    payload = {
        "sub": str(user.id),
        "username": user.username,
        "guest": user.is_guest,
        "ver": user.token_version,  # lets us revoke tokens on logout
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=settings.access_token_expire_minutes)).timestamp()),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def _unauthorized(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Dependency that protects a route: the request must carry a valid JWT."""
    if credentials is None:
        raise _unauthorized("Not logged in")
    try:
        payload = jwt.decode(
            credentials.credentials, settings.jwt_secret, algorithms=[settings.jwt_algorithm]
        )
    except jwt.ExpiredSignatureError:
        raise _unauthorized("Session expired, please log in again")
    except jwt.InvalidTokenError:
        raise _unauthorized("Invalid token")

    user = db.get(User, int(payload.get("sub", 0)))
    if user is None or user.token_version != payload.get("ver"):
        raise _unauthorized("Token no longer valid")
    return user


def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User | None:
    """Returns the logged-in user if a valid JWT is attached, otherwise None."""
    if credentials is None:
        return None
    try:
        payload = jwt.decode(
            credentials.credentials, settings.jwt_secret, algorithms=[settings.jwt_algorithm]
        )
        user = db.get(User, int(payload.get("sub", 0)))
        if user is None or user.token_version != payload.get("ver"):
            return None
        return user
    except (jwt.InvalidTokenError, ValueError, TypeError):
        return None


# ---------- Simple brute-force protection for login ----------

class LoginRateLimiter:
    """Blocks a login name after too many failed attempts in a short window (in memory)."""

    def __init__(self, max_attempts: int = 5, window_seconds: int = 300):
        self.max_attempts = max_attempts
        self.window = window_seconds
        self._failures: dict[str, deque] = defaultdict(deque)

    def _prune(self, key: str) -> deque:
        q = self._failures[key]
        cutoff = time.monotonic() - self.window
        while q and q[0] < cutoff:
            q.popleft()
        return q

    def is_blocked(self, key: str) -> bool:
        return len(self._prune(key.lower())) >= self.max_attempts

    def record_failure(self, key: str) -> None:
        self._prune(key.lower()).append(time.monotonic())

    def reset(self, key: str) -> None:
        self._failures.pop(key.lower(), None)


login_limiter = LoginRateLimiter()
reset_limiter = LoginRateLimiter(max_attempts=5, window_seconds=900)  # 5 tries per 15 minutes
