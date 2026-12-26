"""Centralized environment-driven configuration for QuadCode."""

from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env file."""

    app_name: str = "QuadCode"
    environment: str = "development"
    debug: bool = True

    # SQLite locally, easily swappable to PostgreSQL via env var
    database_url: str = "sqlite:///./quadcode.db"

    # Security / JWT (always override SECRET_KEY in .env for production)
    secret_key: str = "dev-only-quadcode-secret-change-in-production"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 1440  # 24 hours

    # Code execution provider abstraction
    judge_provider: str = "auto"  # auto | mock | judge0 | onlinecompiler
    judge0_api_url: str = "https://judge0-ce.p.rapidapi.com"
    judge0_api_key: str = ""
    judge0_api_host: str = "judge0-ce.p.rapidapi.com"

    onlinecompiler_api_url: str = "https://api.onlinecompiler.io/api/run-code-sync/"
    onlinecompiler_api_key: str = ""

    # Gmail SMTP & Google OAuth verification settings
    smtp_host: str = "smtp.gmail.com"
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    frontend_url: str = "http://127.0.0.1:5173"
    google_client_id: str = ""

    # AI DSA Mentor settings (off by default)
    mentor_enabled: bool = False
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    mentor_daily_limit: int = 20
    mentor_timeout_seconds: float = 20.0

    # CORS origins for standalone dev if proxy isn't used
    cors_origins: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()
