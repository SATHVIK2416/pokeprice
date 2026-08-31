"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration loaded from environment variables."""

    # ── Database ────────────────────────────────────────────────
    DATABASE_URL: str

    # ── Clerk Auth ──────────────────────────────────────────────
    CLERK_SECRET_KEY: str = ""
    CLERK_PUBLISHABLE_KEY: str = ""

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

    FRONTEND_URL: str = "http://localhost:19006"
    """Base URL of the frontend."""

    APP_ENV: str = "development"
    APP_DEBUG: bool = False
    APP_TITLE: str = "PokéPrice API"
    APP_VERSION: str = "2.0.0"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    def resolve_model_path(self) -> Path:
        """Resolve the model path relative to the backend directory."""
        path = Path(self.MODEL_PATH)
        if path.is_absolute():
            return path.resolve()
        base = Path(__file__).resolve().parent
        return (base / path).resolve()


@lru_cache()
def get_settings() -> Settings:
    """Return a cached singleton Settings instance."""
    return Settings()

