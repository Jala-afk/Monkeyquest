# Monkey Quest - email & OTP generation/delivery service (VIRTUAL IDENTITY)
# Generates cryptographically random 6-digit OTPs and reset tokens in Python and sends them via SMTP
# (with a safe dev fallback when SMTP is not configured in .env).
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

import hashlib
import logging
import secrets
import smtplib
from email.message import EmailMessage

from app.config import settings

logger = logging.getLogger("monkey_quest.email")


def generate_otp(length: int = 6) -> str:
    """Generate a cryptographically random numeric OTP code."""
    return f"{secrets.randbelow(10 ** length):0{length}d}"


def generate_token() -> str:
    """Generate a URL-safe random token for reset links or MFA challenges."""
    return secrets.token_urlsafe(32)


def hash_code(value: str) -> str:
    """Hash an OTP or token with SHA-256 + server secret before storing in the database."""
    payload = f"{settings.jwt_secret}:{value.strip()}".encode("utf-8")
    return hashlib.sha256(payload).hexdigest()


def verify_code(value: str, expected_hash: str | None) -> bool:
    if not expected_hash or not value:
        return False
    return secrets.compare_digest(hash_code(value), expected_hash)


def mask_email(email: str | None) -> str:
    if not email or "@" not in email:
        return "your email"
    local, domain = email.split("@", 1)
    if len(local) <= 2:
        masked = local[0] + "*" * max(1, len(local) - 1)
    else:
        masked = local[0] + "*" * (len(local) - 2) + local[-1]
    return f"{masked}@{domain}"


def smtp_configured() -> bool:
    return bool(settings.smtp_host and settings.smtp_user and settings.smtp_password)


def send_email(to_email: str, subject: str, text_body: str, html_body: str | None = None) -> bool:
    """Send an email via SMTP when configured; otherwise log it for local development."""
    if not smtp_configured():
        logger.warning("SMTP not configured. Email to %s | %s\n%s", to_email, subject, text_body)
        return False

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = settings.smtp_from or settings.smtp_user
    msg["To"] = to_email
    msg.set_content(text_body)
    if html_body:
        msg.add_alternative(html_body, subtype="html")

    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as server:
        if settings.smtp_use_tls:
            server.starttls()
        server.login(settings.smtp_user, settings.smtp_password)
        server.send_message(msg)
    return True


def send_login_otp_email(to_email: str, username: str, otp: str) -> bool:
    subject = "Monkey Quest - Your Login Verification Code"
    text_body = (
        f"Hi {username},\n\n"
        f"Your Monkey Quest login verification code (OTP) is: {otp}\n\n"
        f"This code expires in 10 minutes. If you did not try to log in, you can ignore this email.\n"
    )
    html_body = (
        f"<p>Hi <b>{username}</b>,</p>"
        f"<p>Your Monkey Quest login verification code (OTP) is:</p>"
        f"<p style='font-size:28px;font-weight:bold;letter-spacing:6px;color:#eab308'>{otp}</p>"
        f"<p>This code expires in 10 minutes.</p>"
    )
    return send_email(to_email, subject, text_body, html_body)


def send_password_reset_email(to_email: str, username: str, otp: str, reset_link: str) -> bool:
    subject = "Monkey Quest - Password Reset Code & Link"
    text_body = (
        f"Hi {username},\n\n"
        f"We received a request to reset your Monkey Quest password.\n\n"
        f"Option 1 - Enter this 6-digit Reset OTP:\n{otp}\n\n"
        f"Option 2 - Click this Reset Link:\n{reset_link}\n\n"
        f"Both expire in 15 minutes. If you did not request this, you can ignore this email.\n"
    )
    html_body = (
        f"<p>Hi <b>{username}</b>,</p>"
        f"<p>We received a request to reset your Monkey Quest password.</p>"
        f"<p><b>Option 1 — Enter this 6-digit Reset OTP:</b></p>"
        f"<p style='font-size:28px;font-weight:bold;letter-spacing:6px;color:#eab308'>{otp}</p>"
        f"<p><b>Option 2 — Click this Reset Link:</b><br>"
        f"<a href='{reset_link}'>{reset_link}</a></p>"
        f"<p>Both expire in 15 minutes.</p>"
    )
    return send_email(to_email, subject, text_body, html_body)
