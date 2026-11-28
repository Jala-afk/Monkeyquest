# Monkey Quest - Google Identity token verification helper
import httpx

from app.config import settings

TOKENINFO_URL = "https://oauth2.googleapis.com/tokeninfo"


class GoogleAuthError(Exception):
    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


def verify_google_credential(credential: str) -> dict:
    """Verify a Google Identity Services ID token and return {sub, email, name}."""
    if not settings.google_client_id:
        raise GoogleAuthError(503, "Google login is not configured on the server")

    try:
        res = httpx.get(TOKENINFO_URL, params={"id_token": credential}, timeout=6.0)
    except httpx.HTTPError as err:
        raise GoogleAuthError(502, "Could not reach Google to verify your login") from err

    if res.status_code != 200:
        raise GoogleAuthError(401, "Invalid Google sign-in token")

    data = res.json()
    if data.get("aud") != settings.google_client_id:
        raise GoogleAuthError(401, "Google token does not match this application")

    email_verified = data.get("email_verified")
    if email_verified not in (True, "true", "True"):
        raise GoogleAuthError(401, "Google account email is not verified")

    sub = data.get("sub")
    email = data.get("email")
    if not sub or not email:
        raise GoogleAuthError(401, "Incomplete Google account information")

    return {
        "sub": str(sub),
        "email": str(email).strip().lower(),
        "name": str(data.get("name") or email.split("@")[0]).strip(),
    }
