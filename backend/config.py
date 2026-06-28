"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # ── Database ────────────────────────────────────────────────
    DATABASE_URL: str

    # ── JWT ─────────────────────────────────────────────────────
    JWT_SECRET_KEY: str
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    JWT_REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # ── Model ───────────────────────────────────────────────────
    MODEL_PATH: str = "model/card_model_final.pt"
    """Path to the trained ConvNeXt V2 checkpoint (relative to backend/)."""
    USE_GPU: bool = True
    """Enable GPU acceleration for model inference and OCR."""

    # ── Card Localizer ──────────────────────────────────────────
    LOCALIZER_OUTPUT_WIDTH: int = 500
    LOCALIZER_OUTPUT_HEIGHT: int = 700
    """Output dimensions for the flattened card (5:7 aspect ratio)."""

    # ── Classification ──────────────────────────────────────────
    TOP_K_DEFAULT: int = 5
    """Default number of top predictions to return."""

    # ── OCR ─────────────────────────────────────────────────────
    OCR_ENABLED: bool = True
    """Enable EasyOCR verification step."""
    OCR_GPU: bool = True
    """Use GPU for EasyOCR (requires CUDA)."""

    # ── Pricing ─────────────────────────────────────────────────
    PRICE_CACHE_TTL_MINUTES: int = 360
    """How long to cache prices before re-fetching (default 6 hours)."""
    PRICING_SOURCE_ORDER: str = "pokemontcg,tcgdex"
    """Comma-separated order of pricing API sources."""

    # ── Rate Limiting ───────────────────────────────────────────
    SCAN_RATE_LIMIT_PER_MINUTE: int = 30
    """Max scan requests per minute per IP (0 = unlimited)."""

    # ── Email ───────────────────────────────────────────────────
    RESEND_API_KEY: str = ""
    SMTP_HOST: str = "localhost"
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = "noreply@pokeprice.app"
    SMTP_USE_TLS: bool = True
    EMAIL_BACKEND: str = "console"
    """Email backend: 'resend' for Resend API, 'smtp' for real delivery, 'console' for development logging."""

    # ── Password Reset ──────────────────────────────────────────
    PASSWORD_RESET_TOKEN_EXPIRE_MINUTES: int = 60
    FRONTEND_URL: str = "http://localhost:19006"
    """Base URL of the frontend for constructing password reset links."""

    APP_ENV: str = "development"
    APP_DEBUG: bool = False
    APP_TITLE: str = "PokéPrice API"
    APP_VERSION: str = "2.0.0"

    # ── Auth Providers ──────────────────────────────────────────
    GOOGLE_CLIENT_ID: str = "1083875997478-5e5qtee5ri9lruit7f0f6mkp9ji7n2hg.apps.googleusercontent.com"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"

    def resolve_model_path(self) -> Path:
        """Resolve the model path relative to the backend directory."""
        base = Path(__file__).resolve().parent
        return (base / self.MODEL_PATH).resolve()


@lru_cache()
def get_settings() -> Settings:
    return Settings()
