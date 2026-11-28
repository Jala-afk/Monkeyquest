# Tests for virtual identity: registration, login, JWT protection, logout, guests
from tests.conftest import SECURITY_Q, register

Q = {"security_question": SECURITY_Q, "security_answer": "rice"}


def test_register_returns_token_and_profile(client):
    r = client.post("/api/auth/register",
                    json={"username": "monkey1", "email": "m1@example.com", "password": "Banana123", **Q})
    assert r.status_code == 201
    body = r.json()
    assert body["access_token"]
    assert body["user"]["username"] == "monkey1"
    assert body["user"]["profile"]["level"] == 1
    assert "password" not in r.text and "password_hash" not in r.text


def test_weak_password_rejected(client):
    r = client.post("/api/auth/register",
                    json={"username": "weak", "email": "w@example.com", "password": "password", **Q})
    assert r.status_code == 422


def test_duplicate_username_rejected(client):
    register(client, "dup")
    r = client.post("/api/auth/register",
                    json={"username": "DUP", "email": "other@example.com", "password": "Banana123", **Q})
    assert r.status_code == 409


def test_login_with_username_and_email(client):
    register(client, "loginme")
    assert client.post("/api/auth/login", json={"login": "loginme", "password": "Banana123"}).status_code == 200
    assert client.post("/api/auth/login",
                       json={"login": "loginme@example.com", "password": "Banana123"}).status_code == 200


def test_wrong_password_and_rate_limit(client):
    register(client, "target")
    for _ in range(5):
        r = client.post("/api/auth/login", json={"login": "target", "password": "Wrong1234"})
        assert r.status_code == 401
    r = client.post("/api/auth/login", json={"login": "target", "password": "Banana123"})
    assert r.status_code == 429


def test_protected_route_requires_token(client):
    assert client.get("/api/profile/me").status_code == 401
    assert client.get("/api/profile/me", headers={"Authorization": "Bearer nonsense"}).status_code == 401


def test_logout_revokes_token(client, auth):
    assert client.get("/api/auth/me", headers=auth).status_code == 200
    assert client.post("/api/auth/logout", headers=auth).status_code == 200
    assert client.get("/api/auth/me", headers=auth).status_code == 401


def test_guest_can_upgrade_and_keep_progress(client):
    r = client.post("/api/auth/guest")
    assert r.status_code == 201
    guest_headers = {"Authorization": f"Bearer {r.json()['access_token']}"}
    assert r.json()["user"]["is_guest"] is True
    r = client.post("/api/auth/upgrade", headers=guest_headers,
                    json={"username": "realmonkey", "email": "real@example.com", "password": "Banana123", **Q})
    assert r.status_code == 200
    assert r.json()["user"]["is_guest"] is False
    # old guest token is revoked, new one works
    assert client.get("/api/auth/me", headers=guest_headers).status_code == 401
    new_headers = {"Authorization": f"Bearer {r.json()['access_token']}"}
    assert client.get("/api/auth/me", headers=new_headers).json()["username"] == "realmonkey"
