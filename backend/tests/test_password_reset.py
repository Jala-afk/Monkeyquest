# Tests for account recovery (security question) and changing passwords
from tests.conftest import SECURITY_Q, register


def test_forgot_password_returns_question(client):
    register(client, "forgetful")
    r = client.post("/api/auth/forgot-password", json={"login": "forgetful"})
    assert r.status_code == 200 and r.json()["question"] == SECURITY_Q


def test_unknown_user_still_gets_a_question(client):
    # prevents attackers from discovering which usernames exist
    r = client.post("/api/auth/forgot-password", json={"login": "nobody_here"})
    assert r.status_code == 200 and r.json()["question"]


def test_reset_with_correct_answer_ignores_case_and_spaces(client):
    old = register(client, "resetme", answer="Rice and Curry")
    r = client.post("/api/auth/reset-password",
                    json={"login": "resetme", "answer": "  rice AND curry ", "new_password": "Mango456"})
    assert r.status_code == 200
    assert client.get("/api/auth/me", headers=old).status_code == 401  # old sessions logged out
    assert client.post("/api/auth/login", json={"login": "resetme", "password": "Banana123"}).status_code == 401
    assert client.post("/api/auth/login", json={"login": "resetme", "password": "Mango456"}).status_code == 200


def test_reset_with_wrong_answer_is_rate_limited(client):
    register(client, "victim")
    for _ in range(5):
        r = client.post("/api/auth/reset-password",
                        json={"login": "victim", "answer": "pizza", "new_password": "Hacked123"})
        assert r.status_code == 400
    r = client.post("/api/auth/reset-password",
                    json={"login": "victim", "answer": "Rice and Curry", "new_password": "Hacked123"})
    assert r.status_code == 429


def test_change_password(client, auth):
    bad = client.post("/api/auth/change-password", headers=auth,
                      json={"current_password": "wrong", "new_password": "Papaya789"})
    assert bad.status_code == 400
    r = client.post("/api/auth/change-password", headers=auth,
                    json={"current_password": "Banana123", "new_password": "Papaya789"})
    assert r.status_code == 200
    assert client.get("/api/auth/me", headers=auth).status_code == 401
    new = {"Authorization": f"Bearer {r.json()['access_token']}"}
    assert client.get("/api/auth/me", headers=new).status_code == 200


def test_update_security_question(client, auth):
    r = client.put("/api/auth/security-question", headers=auth,
                   json={"password": "Banana123", "security_question": "In which city were you born?",
                         "security_answer": "Jaffna"})
    assert r.status_code == 200 and r.json()["security_question"] == "In which city were you born?"
    ok = client.post("/api/auth/reset-password",
                     json={"login": "jothy", "answer": "jaffna", "new_password": "Banana456"})
    assert ok.status_code == 200
