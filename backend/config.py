"""Application configuration loaded from environment variables."""

import os
import re
from functools import lru_cache
from pathlib import Path
from urllib.parse import urlsplit

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration loaded from environment variables."""

    # ── Database ────────────────────────────────────────────────
    DATABASE_URL: str

    # ── Clerk Auth ──────────────────────────────────────────────
    CLERK_SECRET_KEY: str = ""
    CLERK_PUBLISHABLE_KEY: str = ""
    CLERK_AUDIENCE: str = ""
    CLERK_AUTHORIZED_PARTIES: str = ""

    # ── Model ───────────────────────────────────────────────────
    MODEL_PATH: str = "model/card_model_final.pt"
    """Path to the trained ConvNeXt V2 checkpoint (relative to backend/)."""
    MODEL_SHA256: str = ""
    """Optional trusted SHA-256 digest for the production checkpoint."""
    USE_GPU: bool = True
    """Enable GPU acceleration for model inference and OCR."""

    # ── Card Localizer ──────────────────────────────────────────
    LOCALIZER_OUTPUT_WIDTH: int = Field(default=500, ge=32, le=4096)
    LOCALIZER_OUTPUT_HEIGHT: int = Field(default=700, ge=32, le=4096)
    """Output dimensions for the flattened card (5:7 aspect ratio)."""

    # ── Classification ──────────────────────────────────────────
    TOP_K_DEFAULT: int = Field(default=5, ge=1, le=20)
    """Default number of top predictions to return."""

    # ── OCR ─────────────────────────────────────────────────────
    OCR_ENABLED: bool = True
    """Enable EasyOCR verification step."""
    OCR_GPU: bool = True
    """Use GPU for EasyOCR (requires CUDA)."""
    OCR_MODEL_DIR: str = ""
    """Directory containing pre-staged EasyOCR model files."""
    OCR_ALLOW_RUNTIME_DOWNLOADS: bool = True
    """Allow EasyOCR downloads outside production only."""

    # ── Pricing ─────────────────────────────────────────────────
    PRICE_CACHE_TTL_MINUTES: int = Field(default=360, ge=1, le=10080)
    """How long to cache prices before re-fetching (default 6 hours)."""
    PRICING_SOURCE_ORDER: str = "pokemontcg,tcgdex"
    """Comma-separated order of pricing API sources."""

    # ── Rate Limiting ───────────────────────────────────────────
    SCAN_RATE_LIMIT_PER_MINUTE: int = Field(default=30, ge=0, le=100000)
    """Max scan requests per minute per IP (0 = unlimited, dev only)."""
    TRUSTED_PROXIES: str = ""
    """Comma-separated reverse-proxy IPs allowed to set X-Forwarded-For."""

    # ── Upload / inference guards ───────────────────────────────
    MAX_IMAGE_PIXELS: int = Field(default=25_000_000, ge=100_000, le=100_000_000)
    """Reject decoded images above this pixel count (decompression-bomb guard)."""
    MAX_REQUEST_BODY_BYTES: int = Field(
        default=11 * 1024 * 1024, ge=10 * 1024 * 1024, le=64 * 1024 * 1024
    )
    """Maximum total multipart request size, including form overhead."""
    MAX_CONCURRENT_SCANS: int = Field(default=2, ge=1, le=32)
    """Max simultaneous pipeline inferences (event-loop protection)."""
    SCAN_TIMEOUT_SECONDS: float = Field(default=60.0, gt=0, le=300)
    """Wall-clock timeout for a single pipeline.scan call."""

    FRONTEND_URL: str = "http://localhost:19006"
    """Base URL of the frontend."""

    APP_ENV: str = "development"
    APP_DEBUG: bool = False
    APP_TITLE: str = "PokéPrice API"
    APP_VERSION: str = "2.0.0"

    model_config = SettingsConfigDict(
        env_file=str(Path(__file__).resolve().parent / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("APP_ENV")
    @classmethod
    def _normalize_app_env(cls, v: str) -> str:
        return v.strip().lower()

    @field_validator("FRONTEND_URL")
    @classmethod
    def _validate_frontend_url(cls, v: str) -> str:
        value = v.strip()
        if value == "*":
            raise ValueError("FRONTEND_URL must not be '*' when allow_credentials=True")
        parsed = urlsplit(value)
        if parsed.scheme not in ("http", "https") or not parsed.netloc:
            raise ValueError("FRONTEND_URL must be an absolute http(s) URL")
        if parsed.username or parsed.password:
            raise ValueError("FRONTEND_URL must not contain credentials")
        if parsed.query or parsed.fragment or parsed.path not in ("", "/"):
            raise ValueError("FRONTEND_URL must contain only an origin")
        return value.rstrip("/")

    @field_validator("CLERK_AUTHORIZED_PARTIES")
    @classmethod
    def _validate_authorized_parties(cls, v: str) -> str:
        for value in v.split(","):
            value = value.strip()
            if not value:
                continue
            parsed = urlsplit(value)
            if parsed.scheme not in ("http", "https") or not parsed.netloc:
                raise ValueError("CLERK_AUTHORIZED_PARTIES must contain absolute origins")
            if (
                parsed.username
                or parsed.password
                or parsed.query
                or parsed.fragment
                or parsed.path not in ("", "/")
            ):
                raise ValueError("CLERK_AUTHORIZED_PARTIES contains an invalid origin")
        return v.strip()

    @field_validator("MODEL_SHA256")
    @classmethod
    def _validate_model_sha256(cls, v: str) -> str:
        value = v.strip().lower()
        if value and not re.fullmatch(r"[0-9a-f]{64}", value):
            raise ValueError("MODEL_SHA256 must be a 64-character hexadecimal digest")
        return value

    @field_validator("OCR_MODEL_DIR")
    @classmethod
    def _validate_ocr_model_dir(cls, v: str) -> str:
        value = v.strip()
        if value and (not Path(value).is_absolute() or "\x00" in value):
            raise ValueError("OCR_MODEL_DIR must be an absolute path")
        return value

    @field_validator("SCAN_RATE_LIMIT_PER_MINUTE")
    @classmethod
    def _reject_unlimited_in_prod(cls, v: int, info) -> int:
        env = info.data.get("APP_ENV", os.environ.get("APP_ENV", "development"))
        if v == 0 and str(env).lower() in ("production", "prod"):
            raise ValueError("SCAN_RATE_LIMIT_PER_MINUTE=0 is not allowed in production")
        return v

    def trusted_proxy_set(self) -> set[str]:
        return {ip.strip() for ip in self.TRUSTED_PROXIES.split(",") if ip.strip()}

    def authorized_parties(self) -> list[str]:
        return [
            value.strip().rstrip("/")
            for value in self.CLERK_AUTHORIZED_PARTIES.split(",")
            if value.strip()
        ]

    def is_production(self) -> bool:
        return self.APP_ENV in ("production", "prod")

    def require_clerk_secret_in_prod(self) -> None:
        """Fail fast if production boots without a production Clerk secret."""
        if not self.is_production():
            return
        if not self.CLERK_SECRET_KEY or self.CLERK_SECRET_KEY.strip().startswith("sk_test_"):
            raise ValueError("A production Clerk secret is required")

    def require_production_config(self) -> None:
        """Reject configurations that silently disable production protections."""
        if not self.is_production():
            return
        self.require_clerk_secret_in_prod()
        if urlsplit(self.FRONTEND_URL).scheme != "https":
            raise ValueError("FRONTEND_URL must use HTTPS in production")
        if self.SCAN_RATE_LIMIT_PER_MINUTE == 0:
            raise ValueError("Rate limiting must be enabled in production")
        if self.OCR_ENABLED and (
            self.OCR_ALLOW_RUNTIME_DOWNLOADS or not self.OCR_MODEL_DIR
        ):
            raise ValueError("Production OCR requires pre-staged models and disabled downloads")

    def resolve_model_path(self) -> Path:
        """Resolve the model path relative to the backend directory."""
        if "\x00" in self.MODEL_PATH:
            raise ValueError("MODEL_PATH contains an invalid character")
        path = Path(self.MODEL_PATH)
        if path.is_absolute():
            return path.resolve()
        base = Path(__file__).resolve().parent
        return (base / path).resolve()


@lru_cache()
def get_settings() -> Settings:
    """Return a cached singleton Settings instance."""
    return Settings()

