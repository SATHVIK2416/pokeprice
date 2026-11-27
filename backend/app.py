"""
PokéPrice API — Production-Grade Pokémon Card Classification Backend

Pipeline:
    1. Card Localization & Warp   (OpenCV contour detection)
    2. Classification             (ConvNeXt V2 Tiny / Atto, top-5 predictions)
    3. OCR Verification           (EasyOCR card name / number)
    4. Price Lookup               (Pokémon TCG API / TCGdex)

Endpoints:
    POST /scan              Scan a card photo → classification + price
    GET  /scan/health       Check model & OCR status
    GET  /scan/model-info   Get loaded model metadata
    GET  /auth/me           Get current user profile (Requires Clerk Auth token)
"""

import logging
import sys
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from config import get_settings
from database import Base, engine
from middleware.body_limit import RequestBodyLimitMiddleware

# ── Import route modules (triggers router registration) ──────────────
from routes import auth_router, scan_router
from routes.scan import shutdown_scan_resources

# ── Import all ORM models so Base.metadata.create_all finds them ─────
import models.card  # noqa: F401 — registers Card, Price, ScanLog
import models.user  # noqa: F401

# ──────────────────────────────────────────────────────────────────────
# Logging
# ──────────────────────────────────────────────────────────────────────

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)],
)
logger = logging.getLogger("pokeprice")


# ──────────────────────────────────────────────────────────────────────
# Application lifecycle
# ──────────────────────────────────────────────────────────────────────

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup / shutdown events for the FastAPI application."""
    # ── Startup ──────────────────────────────────────────────────
    logger.info("Starting PokéPrice API v%s …", settings.APP_VERSION)

    try:
        settings.require_production_config()
    except ValueError as exc:
        logger.error("Configuration error: %s", type(exc).__name__)
        raise

    # Create all DB tables (dev/single-worker; use Alembic for multi-worker prod)
    try:
        Base.metadata.create_all(bind=engine)
    except Exception as exc:
        logger.error("Database initialization failed: %s", type(exc).__name__)
        raise RuntimeError(
            "DATABASE_URL is unreachable. Check PostgreSQL/SQLite path."
        ) from exc
    logger.info("Database tables verified.")

    # Model path resolution
    logger.info("Model will be loaded on first scan request.")
    logger.info("Model path: %s", settings.resolve_model_path())

    try:
        yield  # ── Application runs here ─────────────────────────────
    finally:
        shutdown_scan_resources()
        logger.info("Shutting down PokéPrice API.")


# ──────────────────────────────────────────────────────────────────────
# FastAPI app
# ──────────────────────────────────────────────────────────────────────

_is_prod: bool = settings.APP_ENV.lower() in ("production", "prod")

app = FastAPI(
    title=settings.APP_TITLE,
    version=settings.APP_VERSION,
    description=__doc__,
    lifespan=lifespan,
    # OpenAPI/docs are an attack-surface map — disable outside development.
    docs_url=None if _is_prod else "/docs",
    redoc_url=None if _is_prod else "/redoc",
    openapi_url=None if _is_prod else "/openapi.json",
)


# ── Security headers ─────────────────────────────────────────────────
@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
    # JSON API: no inline resources, but set a tight CSP for docs/error pages.
    response.headers.setdefault(
        "Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'"
    )
    if _is_prod:
        response.headers.setdefault(
            "Strict-Transport-Security", "max-age=31536000; includeSubDomains"
        )
    if request.url.path.startswith(("/auth", "/scan")):
        response.headers.setdefault("Cache-Control", "no-store")
    vary = response.headers.get("Vary", "")
    vary_values = {value.strip() for value in vary.split(",") if value.strip()}
    vary_values.update({"Authorization"})
    response.headers["Vary"] = ", ".join(sorted(vary_values))
    response.headers.setdefault("X-DNS-Prefetch-Control", "off")
    response.headers.setdefault("Cross-Origin-Resource-Policy", "cross-origin")
    return response


# ── Request limits ───────────────────────────────────────────────────
app.add_middleware(RequestBodyLimitMiddleware, max_bytes=settings.MAX_REQUEST_BODY_BYTES)

# ── CORS ─────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

# ── Routers ──────────────────────────────────────────────────────────
app.include_router(auth_router)
app.include_router(scan_router)


# ──────────────────────────────────────────────────────────────────────
# Root
# ──────────────────────────────────────────────────────────────────────

@app.get("/")
def root() -> dict[str, Any]:
    """Root endpoint indicating service health and version."""
    if _is_prod:
        return {"name": settings.APP_TITLE, "status": "running"}
    return {
        "name": settings.APP_TITLE,
        "version": settings.APP_VERSION,
        "status": "running",
        "docs": "/docs",
    }