# Tests for the privacy centre: leaderboard visibility, private profiles, export, deletion
from datetime import timedelta

from app.database import utcnow
from app.models import User
from app.services.privacy import remove_inactive_guests
from tests.conftest import register
from tests.test_game import _first_level_id, play_level_perfectly


def test_hidden_player_not_on_leaderboard(client, auth, db_session):
    play_level_perfectly(client, auth, db_session, _first_level_id(client, auth))
    other = register(client, "spectator")
    names = [e["username"] for e in client.get("/api/leaderboard?mode=xp", headers=other).json()["entries"]]
    assert "jothy" in names
    r = client.patch("/api/profile/me", headers=auth, json={"show_on_leaderboard": False})
    assert r.status_code == 200 and r.json()["show_on_leaderboard"] is False
    names = [e["username"] for e in client.get("/api/leaderboard?mode=xp", headers=other).json()["entries"]]
    assert "jothy" not in names
    assert client.get("/api/leaderboard?mode=adventure", headers=auth).json()["me_hidden"] is True


def test_private_profile_hidden_from_others(client, auth):
    other = register(client, "nosy")
    assert client.get("/api/players/jothy", headers=other).status_code == 200
    client.patch("/api/profile/me", headers=auth, json={"public_profile": False})
    assert client.get("/api/players/jothy", headers=other).status_code == 403
    assert client.get("/api/players/jothy", headers=auth).status_code == 200  # owner can still see


def test_export_contains_my_data_but_no_secrets(client, auth, db_session):
    play_level_perfectly(client, auth, db_session, _first_level_id(client, auth))
    r = client.get("/api/privacy/export", headers=auth)
    assert r.status_code == 200
    assert "attachment" in r.headers["content-disposition"]
    data = r.json()
    assert data["account"]["username"] == "jothy"
    assert len(data["games"]) == 1 and data["level_progress"][0]["completed"] is True
    assert "hash" not in r.text.replace("one-way bcrypt hashes", "")


def test_delete_account_needs_confirmation_and_password(client, auth):
    assert client.post("/api/privacy/delete-account", headers=auth,
                       json={"confirm": "yes", "password": "Banana123"}).status_code == 400
    assert client.post("/api/privacy/delete-account", headers=auth,
                       json={"confirm": "DELETE", "password": "wrong"}).status_code == 400
    assert client.post("/api/privacy/delete-account", headers=auth,
                       json={"confirm": "DELETE", "password": "Banana123"}).status_code == 204
    assert client.get("/api/auth/me", headers=auth).status_code == 401
    assert client.post("/api/auth/login", json={"login": "jothy", "password": "Banana123"}).status_code == 401


def test_guest_can_delete_without_password(client):
    token = client.post("/api/auth/guest").json()["access_token"]
    h = {"Authorization": f"Bearer {token}"}
    assert client.post("/api/privacy/delete-account", headers=h, json={"confirm": "DELETE"}).status_code == 204


def test_inactive_guests_are_removed(client, db_session):
    client.post("/api/auth/guest")
    with db_session() as db:
        guest = db.query(User).filter_by(is_guest=True).one()
        guest.last_login_at = utcnow() - timedelta(days=45)
        db.commit()
        assert remove_inactive_guests(db) == 1
        assert db.query(User).filter_by(is_guest=True).count() == 0


def test_theme_and_audio_settings(client, auth):
    r = client.patch("/api/profile/me", headers=auth,
                     json={"theme": "ocean", "music_volume": 25, "sfx_volume": 90, "music_enabled": False})
    assert r.status_code == 200
    body = r.json()
    assert body["theme"] == "ocean" and body["music_volume"] == 25 and body["music_enabled"] is False
    assert client.patch("/api/profile/me", headers=auth, json={"theme": "rainbow"}).status_code == 422
    assert client.patch("/api/profile/me", headers=auth, json={"music_volume": 150}).status_code == 422
