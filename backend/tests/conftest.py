# Monkey Quest - test setup
# Tests use a temporary in-memory SQLite database, so they never touch your real PostgreSQL data,
# and the Banana API is replaced by a fake so tests work offline.
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

import os

os.environ["DATABASE_URL"] = "sqlite://"
os.environ["JWT_SECRET"] = "test-secret-key-that-is-long-enough-for-hs256"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.seed.__main__ import seed  # noqa: E402
from app.security import login_limiter, reset_limiter  # noqa: E402
from app.services import banana_api  # noqa: E402


@pytest.fixture()
def db_session():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    TestingSession = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    with TestingSession() as s:
        seed(s)
    yield TestingSession
    engine.dispose()


@pytest.fixture()
def client(db_session, monkeypatch):
    def override_get_db():
        db = db_session()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    # Fake Banana API: always returns solution 7 with an image URL
    monkeypatch.setattr(banana_api, "fetch_puzzle", lambda: banana_api.PuzzleData(
        solution=7, source="banana_api", image_url="https://example.com/puzzle.png"))
    monkeypatch.setattr(banana_api, "check_status", lambda: "connected")
    login_limiter._failures.clear()
    reset_limiter._failures.clear()
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


SECURITY_Q = "What is your favourite food?"


def register(client, username="jothy", password="Banana123", answer="Rice and Curry"):
    r = client.post("/api/auth/register",
                    json={"username": username, "email": f"{username}@example.com", "password": password,
                          "security_question": SECURITY_Q, "security_answer": answer})
    assert r.status_code == 201, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture()
def auth(client):
    return register(client)
