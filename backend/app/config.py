# Monkey Quest - application settings
# Loads configuration from environment variables / the .env file so secrets are never hard-coded.
# Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str
    jwt_secret: str
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 120
    frontend_origin: str = "http://localhost:5173"
    banana_api_url: str = "https://marcconrad.com/uob/banana/api.php"
    banana_api_timeout: float = 6.0
    google_client_id: str = ""
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = ""
    smtp_use_tls: bool = True

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")


settings = Settings()
