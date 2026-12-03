# Tests for Email MFA login OTP, MFA ON/OFF toggle, and Forgot Password (OTP + Reset Link)
from urllib.parse import parse_qs, urlparse

from app.services import email_service
from tests.conftest import register


def test_mfa_toggle_and_login_otp_flow(client, auth, monkeypatch):
    sent = []

    def fake_send_otp(to_email, username, otp):
        sent.append((to_email, username, otp))
        return True

    monkeypatch.setattr(email_service, "send_login_otp_email", fake_send_otp)

    # Turn MFA ON in Settings
    r = client.patch("/api/auth/mfa", headers=auth, json={"enabled": True})
    assert r.status_code == 200
    assert r.json()["mfa_enabled"] is True

    # Password login now requires OTP instead of issuing an access_token directly
    login_res = client.post("/api/auth/login", json={"login": "jothy@example.com", "password": "Banana123"})
    assert login_res.status_code == 200
    body = login_res.json()
    assert body["mfa_required"] is True
    assert body["access_token"] is None
    assert body["mfa_token"]
    assert len(sent) == 1
    first_otp = sent[0][2]
    assert len(first_otp) == 6 and first_otp.isdigit()

    # Wrong OTP is rejected
    bad = client.post("/api/auth/login/verify-otp", json={"mfa_token": body["mfa_token"], "otp": "000000" if first_otp != "000000" else "111111"})
    assert bad.status_code == 400

    # Resend OTP issues a fresh code
    resend_res = client.post("/api/auth/login/resend-otp", json={"mfa_token": body["mfa_token"]})
    assert resend_res.status_code == 200
    new_mfa_token = resend_res.json()["mfa_token"]
    assert len(sent) == 2
    second_otp = sent[1][2]

    # Verify with the latest OTP completes login and returns JWT
    ok = client.post("/api/auth/login/verify-otp", json={"mfa_token": new_mfa_token, "otp": second_otp})
    assert ok.status_code == 200
    token = ok.json()["access_token"]
    assert token

    # Turn MFA OFF again -> next login succeeds without OTP
    off = client.patch("/api/auth/mfa", headers={"Authorization": f"Bearer {token}"}, json={"enabled": False})
    assert off.status_code == 200
    assert off.json()["mfa_enabled"] is False

    direct = client.post("/api/auth/login", json={"login": "jothy@example.com", "password": "Banana123"})
    assert direct.status_code == 200
    assert direct.json()["mfa_required"] is False
    assert direct.json()["access_token"]


def test_forgot_password_email_otp_and_reset_link(client, monkeypatch):
    old_headers = register(client, "resetuser")
    sent = []

    def fake_send_reset(to_email, username, otp, reset_link):
        sent.append((to_email, username, otp, reset_link))
        return True

    monkeypatch.setattr(email_service, "send_password_reset_email", fake_send_reset)

    # Request reset OTP + link
    r1 = client.post("/api/auth/forgot-password/email", json={"login": "resetuser@example.com"})
    assert r1.status_code == 200
    assert len(sent) == 1
    _, _, otp, _ = sent[0]
    assert len(otp) == 6 and otp.isdigit()

    # Reset using the 6-digit OTP
    reset1 = client.post(
        "/api/auth/reset-password/email",
        json={"login": "resetuser@example.com", "otp": otp, "new_password": "NewMonkey123"},
    )
    assert reset1.status_code == 200
    assert reset1.json()["access_token"]
    assert client.get("/api/auth/me", headers=old_headers).status_code == 401

    # Request again and reset using the Reset Link token
    r2 = client.post("/api/auth/forgot-password/email", json={"login": "resetuser@example.com"})
    assert r2.status_code == 200
    assert len(sent) == 2
    reset_link = sent[1][3]
    link_token = parse_qs(urlparse(reset_link).query)["token"][0]

    reset2 = client.post(
        "/api/auth/reset-password/email",
        json={"token": link_token, "new_password": "FinalMonkey99"},
    )
    assert reset2.status_code == 200
    assert reset2.json()["access_token"]

    # New password logs in cleanly
    login_ok = client.post("/api/auth/login", json={"login": "resetuser@example.com", "password": "FinalMonkey99"})
    assert login_ok.status_code == 200
    assert login_ok.json()["access_token"]
