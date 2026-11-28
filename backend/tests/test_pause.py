# Tests for the server-side pause: the clock stops, the question is hidden, pauses are limited
from datetime import timedelta

from app.database import as_utc, utcnow
from app.models import GameSession


def start_banana(client, auth):
    sid = client.post("/api/game/start", json={"mode": "banana"}, headers=auth).json()["session_id"]
    client.get(f"/api/game/{sid}/question", headers=auth)
    return sid


def test_pause_hides_question_and_blocks_answers(client, auth):
    sid = start_banana(client, auth)
    r = client.post(f"/api/game/{sid}/pause", headers=auth, json={"action": "pause"})
    assert r.status_code == 200 and r.json()["paused"] is True and r.json()["pauses_left"] == 1
    q = client.get(f"/api/game/{sid}/question", headers=auth).json()
    assert q["question"] is None and q["paused"] is True
    assert client.post(f"/api/game/{sid}/answer", headers=auth, json={"number": 7}).status_code == 409
    assert client.post(f"/api/game/{sid}/lifeline", headers=auth, json={"type": "hint"}).status_code == 409
    client.post(f"/api/game/{sid}/pause", headers=auth, json={"action": "resume"})
    assert client.get(f"/api/game/{sid}/question", headers=auth).json()["question"]["kind"] == "banana"


def test_pause_time_is_not_counted(client, auth, db_session):
    sid = start_banana(client, auth)
    client.post(f"/api/game/{sid}/pause", headers=auth, json={"action": "pause"})
    with db_session() as db:  # pretend the pause lasted 10 minutes
        s = db.get(GameSession, sid)
        s.paused_at = as_utc(s.paused_at) - timedelta(minutes=10)
        s.current_started_at = as_utc(s.current_started_at) - timedelta(minutes=10)
        db.commit()
    client.post(f"/api/game/{sid}/pause", headers=auth, json={"action": "resume"})
    r = client.post(f"/api/game/{sid}/answer", headers=auth, json={"number": 7}).json()
    assert r["timed_out"] is False and r["correct"] is True


def test_only_two_pauses(client, auth):
    sid = start_banana(client, auth)
    for _ in range(2):
        assert client.post(f"/api/game/{sid}/pause", headers=auth, json={"action": "pause"}).status_code == 200
        client.post(f"/api/game/{sid}/pause", headers=auth, json={"action": "resume"})
    assert client.post(f"/api/game/{sid}/pause", headers=auth, json={"action": "pause"}).status_code == 400


def test_onboarding_flag(client, auth):
    assert client.get("/api/auth/me", headers=auth).json()["profile"]["onboarded"] is False
    r = client.patch("/api/profile/me", headers=auth, json={"onboarded": True})
    assert r.json()["onboarded"] is True
