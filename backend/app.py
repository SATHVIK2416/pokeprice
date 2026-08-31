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
from fastapi.responses import JSONResponse

from config import get_settings
from database import Base, engine

# ── Import route modules (triggers router registration) ──────────────
from routes import auth_router, scan_router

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

    # Create all DB tables
    Base.metadata.create_all(bind=engine)
    logger.info("Database tables verified.")

    # Model path resolution
    logger.info("Model will be loaded on first scan request.")
    logger.info("Model path: %s", settings.resolve_model_path())

    yield  # ── Application runs here ─────────────────────────────

    # ── Shutdown ─────────────────────────────────────────────────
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
    if _is_prod:
        response.headers.setdefault(
            "Strict-Transport-Security", "max-age=31536000; includeSubDomains"
        )
    return response


# ── CORS ─────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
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