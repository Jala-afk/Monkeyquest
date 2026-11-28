# Tests for Google OAuth sign-in and the notification panel API
from app.services import google_auth
from tests.conftest import register
from tests.test_friends import make_friends, play


def test_google_login_creates_and_reuses_account(client, monkeypatch):
    monkeypatch.setattr(
        google_auth,
        "verify_google_credential",
        lambda token: {"sub": "g-123", "email": "ada@example.com", "name": "Ada Lovelace"},
    )
    r = client.post("/api/auth/google", json={"credential": "fake-google-id-token"})
    assert r.status_code == 200
    body = r.json()
    assert body["access_token"]
    assert body["user"]["email"] == "ada@example.com"
    assert body["user"]["auth_provider"] == "google"
    assert body["user"]["profile"]["display_name"] == "Ada Lovelace"

    # Signing in again with the same Google sub reuses the same user
    r2 = client.post("/api/auth/google", json={"credential": "fake-google-id-token"})
    assert r2.status_code == 200
    assert r2.json()["user"]["id"] == body["user"]["id"]

    # Google-only users can delete their account without a password
    headers = {"Authorization": f"Bearer {r2.json()['access_token']}"}
    assert client.post("/api/auth/change-password", headers=headers,
                       json={"current_password": "x", "new_password": "Password1"}).status_code == 400
    assert client.post("/api/privacy/delete-account", headers=headers, json={"confirm": "DELETE"}).status_code == 204


def test_google_login_upgrades_guest_keeping_progress(client, monkeypatch):
    guest_res = client.post("/api/auth/guest").json()
    guest_headers = {"Authorization": f"Bearer {guest_res['access_token']}"}
    guest_id = guest_res["user"]["id"]

    monkeypatch.setattr(
        google_auth,
        "verify_google_credential",
        lambda token: {"sub": "g-999", "email": "guest_upgraded@example.com", "name": "Monkey Hero"},
    )
    r = client.post("/api/auth/google", headers=guest_headers, json={"credential": "fake-google-id-token"})
    assert r.status_code == 200
    body = r.json()
    assert body["user"]["id"] == guest_id
    assert body["user"]["is_guest"] is False
    assert body["user"]["email"] == "guest_upgraded@example.com"


def test_notifications_panel_items_and_read_actions(client, auth, db_session):
    bob = register(client, "bob")

    # Bob sends friend request to jothy -> jothy sees actionable friend_request item
    assert client.post("/api/friends/requests", headers=bob, json={"username": "jothy"}).status_code == 201
    feed = client.get("/api/notifications", headers=auth).json()
    assert feed["friend_requests"] == 1
    assert any(item["kind"] == "friend_request" and item["actionable"] for item in feed["items"])

    # Jothy accepts -> Bob receives a friend_accepted notification alert
    req_id = feed["items"][0]["request_id"]
    assert client.post(f"/api/friends/requests/{req_id}/accept", headers=auth).status_code == 200
    bob_feed = client.get("/api/notifications", headers=bob).json()
    assert bob_feed["unread_alerts"] == 1
    alert_id = bob_feed["items"][0]["notification_id"]

    # Mark single notification read
    assert client.post(f"/api/notifications/{alert_id}/read", headers=bob).status_code == 200
    assert client.get("/api/notifications", headers=bob).json()["unread_alerts"] == 0

    # Challenge completion notifies the waiting friend
    ch = client.post("/api/challenges", headers=auth, json={"username": "bob"}).json()
    play(client, auth, db_session, ch["session_id"], correct=True)
    bob_feed = client.get("/api/notifications", headers=bob).json()
    assert bob_feed["challenges"] == 1
    assert any(item["kind"] == "challenge" for item in bob_feed["items"])

    # Clear notifications
    assert client.delete("/api/notifications", headers=bob).status_code == 200
    bob_after = client.get("/api/notifications", headers=bob).json()
    assert bob_after["unread_alerts"] == 0
