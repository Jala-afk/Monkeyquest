# Monkey Quest - authentication routes (VIRTUAL IDENTITY)
#   POST /api/auth/register            create an account (with a security question)
#   POST /api/auth/login               prove identity with username/email + password -> JWT
#   POST /api/auth/guest               temporary guest identity (no password)
#   POST /api/auth/upgrade             turn a guest into a full account, keeping progress
#   POST /api/auth/logout              revoke all tokens for this user
#   GET  /api/auth/me                  who am I?
#   GET  /api/auth/security-questions  list of allowed security questions
#   POST /api/auth/forgot-password     step 1 of reset: get the account's security question
#   POST /api/auth/reset-password      step 2 of reset: answer + new password -> JWT
#   POST /api/auth/change-password     change password while logged in
#   PUT  /api/auth/security-question   set / change the security question
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

import hashlib
import re
import secrets
import smtplib
from datetime import timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db, utcnow
from app.models import AuthCode, PlayerProfile, User
from app.schemas import (
    SECURITY_QUESTIONS, ChangePasswordRequest, EmailResetPasswordRequest,
    ForgotPasswordRequest, GoogleAuthRequest, LoginOtpResendRequest, LoginOtpVerifyRequest,
    LoginRequest, LoginResponse, MfaToggleRequest, RegisterRequest, ResetPasswordRequest,
    SecurityQuestionUpdate, TokenResponse, UserOut,
)
from app.security import (
    create_access_token, get_current_user, get_optional_user, hash_answer, hash_password,
    login_limiter, reset_limiter, verify_answer, verify_password,
)
from app.services import email_service, google_auth
from app.services.google_auth import GoogleAuthError

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _token_response(user: User) -> TokenResponse:
    return TokenResponse(access_token=create_access_token(user), user=UserOut.model_validate(user))


def _is_expired(expires_at) -> bool:
    exp = expires_at if expires_at.tzinfo is not None else expires_at.replace(tzinfo=timezone.utc)
    return exp < utcnow()


def _issue_login_mfa(db: Session, user: User) -> LoginResponse:
    db.execute(
        update(AuthCode)
        .where(AuthCode.user_id == user.id, AuthCode.purpose == "login_mfa", AuthCode.used.is_(False))
        .values(used=True)
    )
    otp = email_service.generate_otp()
    mfa_token = email_service.generate_token()
    db.add(AuthCode(
        user_id=user.id,
        purpose="login_mfa",
        code_hash=email_service.hash_code(otp),
        challenge_token=mfa_token,
        expires_at=utcnow() + timedelta(minutes=10),
    ))
    db.commit()

    try:
        sent = email_service.send_login_otp_email(user.email, user.username, otp)
    except (smtplib.SMTPException, OSError) as err:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Could not send verification email") from err

    return LoginResponse(
        mfa_required=True,
        mfa_token=mfa_token,
        masked_email=email_service.mask_email(user.email),
        email_sent=sent,
        dev_otp=None if sent else otp,
    )


def _ensure_unique(db: Session, username: str, email: str, exclude_id: int | None = None):
    clash = db.scalar(select(User).where(
        or_(func.lower(User.username) == username.lower(), func.lower(User.email) == email.lower()),
        User.id != (exclude_id or 0),
    ))
    if clash:
        field = "Username" if clash.username.lower() == username.lower() else "Email"
        raise HTTPException(status.HTTP_409_CONFLICT, f"{field} is already taken")


def _find_registered(db: Session, login: str) -> User | None:
    user = db.scalar(select(User).where(or_(
        func.lower(User.username) == login.lower(),
        func.lower(User.email) == login.lower(),
    )))
    return None if user is None or user.is_guest else user


def _unique_username(db: Session, name: str, email: str) -> str:
    base = re.sub(r"[^A-Za-z0-9_]", "", (name or email.split("@")[0]).replace(" ", "_"))
    if len(base) < 3 or base.lower().startswith("guest"):
        base = f"monkey_{base}"
    base = base[:16]
    candidate = base
    suffix = 1
    while db.scalar(select(User.id).where(func.lower(User.username) == candidate.lower())):
        tail = f"_{suffix}"
        candidate = f"{base[:20 - len(tail)]}{tail}"
        suffix += 1
    return candidate


@router.get("/config")
def auth_config():
    return {"google_client_id": settings.google_client_id or None}


@router.post("/google", response_model=TokenResponse)
def google_sign_in(
    body: GoogleAuthRequest,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    try:
        info = google_auth.verify_google_credential(body.credential)
    except GoogleAuthError as err:
        raise HTTPException(err.status_code, err.message) from err

    user = db.scalar(select(User).where(User.google_id == info["sub"]))
    if user is None:
        user = db.scalar(select(User).where(func.lower(User.email) == info["email"].lower()))

    if user is not None:
        user.google_id = info["sub"]
        if not user.email:
            user.email = info["email"]
        user.last_login_at = utcnow()
        db.commit()
        return _token_response(user)

    if current_user is not None and current_user.is_guest:
        username = _unique_username(db, info["name"], info["email"])
        current_user.username = username
        current_user.email = info["email"]
        current_user.google_id = info["sub"]
        current_user.auth_provider = "google"
        current_user.is_guest = False
        current_user.profile.display_name = (info["name"] or username)[:30]
        current_user.token_version += 1
        current_user.last_login_at = utcnow()
        db.commit()
        return _token_response(current_user)

    username = _unique_username(db, info["name"], info["email"])
    display_name = (info["name"] or username)[:30]
    user = User(
        username=username,
        email=info["email"],
        google_id=info["sub"],
        auth_provider="google",
        last_login_at=utcnow(),
    )
    user.profile = PlayerProfile(display_name=display_name)
    db.add(user)
    db.commit()
    return _token_response(user)


@router.post("/register", response_model=TokenResponse, status_code=201)
def register(body: RegisterRequest, db: Session = Depends(get_db)):
    _ensure_unique(db, body.username, body.email)
    user = User(username=body.username, email=body.email.lower(),
                password_hash=hash_password(body.password), last_login_at=utcnow(),
                security_question=body.security_question,
                security_answer_hash=hash_answer(body.security_answer))
    user.profile = PlayerProfile(display_name=body.username)
    db.add(user)
    db.commit()
    return _token_response(user)


@router.post("/login", response_model=LoginResponse)
def login(body: LoginRequest, db: Session = Depends(get_db)):
    if login_limiter.is_blocked(body.login):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS,
                            "Too many failed attempts. Try again in a few minutes.")
    user = _find_registered(db, body.login)
    if user is None or not verify_password(body.password, user.password_hash):
        login_limiter.record_failure(body.login)
        # Same message for "no such user" and "wrong password" so attackers learn nothing.
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect username or password")
    login_limiter.reset(body.login)

    if user.mfa_enabled and user.email:
        return _issue_login_mfa(db, user)

    user.last_login_at = utcnow()
    db.commit()
    return LoginResponse(
        mfa_required=False,
        access_token=create_access_token(user),
        user=UserOut.model_validate(user),
    )


@router.post("/login/verify-otp", response_model=TokenResponse)
def verify_login_otp(body: LoginOtpVerifyRequest, db: Session = Depends(get_db)):
    row = db.scalar(
        select(AuthCode).where(
            AuthCode.challenge_token == body.mfa_token,
            AuthCode.purpose == "login_mfa",
            AuthCode.used.is_(False),
        )
    )
    if row is None or _is_expired(row.expires_at):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Verification code expired. Please log in again.")
    if row.attempts >= 5:
        row.used = True
        db.commit()
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many wrong codes. Please log in again.")
    if not email_service.verify_code(body.otp, row.code_hash):
        row.attempts += 1
        if row.attempts >= 5:
            row.used = True
        db.commit()
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid verification code")

    row.used = True
    user = row.user
    user.last_login_at = utcnow()
    db.commit()
    return _token_response(user)


@router.post("/login/resend-otp", response_model=LoginResponse)
def resend_login_otp(body: LoginOtpResendRequest, db: Session = Depends(get_db)):
    row = db.scalar(
        select(AuthCode).where(
            AuthCode.challenge_token == body.mfa_token,
            AuthCode.purpose == "login_mfa",
            AuthCode.used.is_(False),
        )
    )
    if row is None or _is_expired(row.expires_at):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Login session expired. Please log in again.")
    return _issue_login_mfa(db, row.user)


@router.patch("/mfa", response_model=UserOut)
def toggle_mfa(body: MfaToggleRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.is_guest:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Create an account first")
    if not user.email:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "An email address is required for MFA")
    if not user.password_hash:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Google accounts use Google verification")
    user.mfa_enabled = body.enabled
    db.commit()
    db.refresh(user)
    return user


@router.post("/guest", response_model=TokenResponse, status_code=201)
def guest(db: Session = Depends(get_db)):
    username = f"guest_{secrets.token_hex(4)}"
    user = User(username=username, is_guest=True, last_login_at=utcnow())
    user.profile = PlayerProfile(display_name="Guest Monkey", avatar="🐵")
    db.add(user)
    db.commit()
    return _token_response(user)


@router.post("/upgrade", response_model=TokenResponse)
def upgrade_guest(body: RegisterRequest, user: User = Depends(get_current_user),
                  db: Session = Depends(get_db)):
    if not user.is_guest:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Account is already registered")
    _ensure_unique(db, body.username, body.email, exclude_id=user.id)
    user.username = body.username
    user.email = body.email.lower()
    user.password_hash = hash_password(body.password)
    user.security_question = body.security_question
    user.security_answer_hash = hash_answer(body.security_answer)
    user.is_guest = False
    user.profile.display_name = body.username
    user.token_version += 1   # old guest token stops working
    db.commit()
    return _token_response(user)


@router.post("/logout")
def logout(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user.token_version += 1
    db.commit()
    return {"message": "Logged out"}


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user


# ---------------------------------------------------------------- password recovery

@router.get("/security-questions")
def security_questions():
    return SECURITY_QUESTIONS


@router.post("/forgot-password")
def forgot_password(body: ForgotPasswordRequest, db: Session = Depends(get_db)):
    """Returns the security question for an account.

    For unknown accounts (or accounts without a question) we still return a question,
    chosen from the login name, so attackers cannot tell which usernames exist.
    """
    user = _find_registered(db, body.login)
    if user and user.security_question:
        return {"question": user.security_question}
    digest = hashlib.sha256(body.login.lower().encode()).digest()
    return {"question": SECURITY_QUESTIONS[digest[0] % len(SECURITY_QUESTIONS)]}


@router.post("/reset-password", response_model=TokenResponse)
def reset_password(body: ResetPasswordRequest, db: Session = Depends(get_db)):
    if reset_limiter.is_blocked(body.login):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS,
                            "Too many attempts. Please wait 15 minutes and try again.")
    user = _find_registered(db, body.login)
    if user is None or not verify_answer(body.answer, user.security_answer_hash):
        reset_limiter.record_failure(body.login)
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "That answer is not correct")
    reset_limiter.reset(body.login)
    login_limiter.reset(body.login)
    user.password_hash = hash_password(body.new_password)
    user.token_version += 1   # log out every other device
    user.last_login_at = utcnow()
    db.commit()
    return _token_response(user)


@router.post("/forgot-password/email")
def forgot_password_email(body: ForgotPasswordRequest, db: Session = Depends(get_db)):
    """Send both a 6-digit Reset OTP and a Reset Link to the user's email."""
    user = _find_registered(db, body.login)
    response = {"message": "If an account with that email exists, a reset OTP and reset link have been sent."}
    if user is None or not user.email or not user.password_hash:
        return response

    db.execute(
        update(AuthCode)
        .where(AuthCode.user_id == user.id, AuthCode.purpose == "password_reset", AuthCode.used.is_(False))
        .values(used=True)
    )
    otp = email_service.generate_otp()
    reset_token = email_service.generate_token()
    db.add(AuthCode(
        user_id=user.id,
        purpose="password_reset",
        code_hash=email_service.hash_code(otp),
        link_token_hash=email_service.hash_code(reset_token),
        challenge_token=email_service.generate_token(),
        expires_at=utcnow() + timedelta(minutes=15),
    ))
    db.commit()

    reset_link = f"{settings.frontend_origin.rstrip('/')}/forgot-password?token={reset_token}"
    try:
        sent = email_service.send_password_reset_email(user.email, user.username, otp, reset_link)
    except (smtplib.SMTPException, OSError) as err:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Could not send password reset email") from err

    response["email_sent"] = sent
    response["masked_email"] = email_service.mask_email(user.email)
    if not sent:
        response["dev_otp"] = otp
        response["dev_reset_link"] = reset_link
    return response


@router.post("/reset-password/email", response_model=TokenResponse)
def reset_password_email(body: EmailResetPasswordRequest, db: Session = Depends(get_db)):
    """Reset password using either a Reset Link token or (email/username + 6-digit Reset OTP)."""
    row: AuthCode | None = None
    if body.token:
        token_hash = email_service.hash_code(body.token)
        row = db.scalar(
            select(AuthCode).where(
                AuthCode.link_token_hash == token_hash,
                AuthCode.purpose == "password_reset",
                AuthCode.used.is_(False),
            )
        )
        if row is None or _is_expired(row.expires_at):
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Reset link is invalid or has expired")
        user = row.user
    elif body.login and body.otp:
        if reset_limiter.is_blocked(body.login):
            raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS,
                                "Too many attempts. Please wait 15 minutes and try again.")
        user = _find_registered(db, body.login)
        if user is not None:
            row = db.scalar(
                select(AuthCode)
                .where(
                    AuthCode.user_id == user.id,
                    AuthCode.purpose == "password_reset",
                    AuthCode.used.is_(False),
                )
                .order_by(AuthCode.id.desc())
            )
        if row is None or _is_expired(row.expires_at) or row.attempts >= 5:
            reset_limiter.record_failure(body.login)
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Reset OTP is invalid or has expired")
        if not email_service.verify_code(body.otp, row.code_hash):
            row.attempts += 1
            if row.attempts >= 5:
                row.used = True
            db.commit()
            reset_limiter.record_failure(body.login)
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid reset OTP")
        reset_limiter.reset(body.login)
        login_limiter.reset(body.login)
    else:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "Provide a reset link token or your email/username with the 6-digit OTP",
        )

    row.used = True
    user.password_hash = hash_password(body.new_password)
    user.token_version += 1
    user.last_login_at = utcnow()
    db.commit()
    return _token_response(user)


@router.post("/change-password", response_model=TokenResponse)
def change_password(body: ChangePasswordRequest, user: User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    if user.is_guest:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Guests do not have a password")
    if not user.password_hash:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Google accounts do not use a password")
    if not verify_password(body.current_password, user.password_hash):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Current password is incorrect")
    if body.current_password == body.new_password:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "New password must be different")
    user.password_hash = hash_password(body.new_password)
    user.token_version += 1   # other devices are logged out; this one gets a fresh token
    db.commit()
    return _token_response(user)


@router.put("/security-question", response_model=UserOut)
def set_security_question(body: SecurityQuestionUpdate, user: User = Depends(get_current_user),
                          db: Session = Depends(get_db)):
    if user.is_guest:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Create an account first")
    if not user.password_hash:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Google accounts do not use a password")
    if not verify_password(body.password, user.password_hash):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Password is incorrect")
    user.security_question = body.security_question
    user.security_answer_hash = hash_answer(body.security_answer)
    db.commit()
    return user
