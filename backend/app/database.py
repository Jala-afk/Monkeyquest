# Monkey Quest - database connection (FastAPI <-> PostgreSQL via SQLAlchemy ORM)
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

from datetime import datetime, timezone

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import settings

# The engine manages a pool of connections to PostgreSQL.
engine = create_engine(settings.database_url, pool_pre_ping=True)

# Each HTTP request gets its own session (a "unit of work").
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


class Base(DeclarativeBase):
    """Every database model (table) inherits from this class."""


def get_db():
    """FastAPI dependency: opens a DB session per request and always closes it."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def utcnow() -> datetime:
    """Timezone-aware 'now' in UTC, used for all timestamps."""
    return datetime.now(timezone.utc)


def as_utc(value: datetime | None) -> datetime | None:
    """Some databases return naive datetimes; treat them as UTC."""
    if value is None:
        return None
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
