"""
PokéPrice API — Production-Grade Pokémon Card Classification Backend

Pipeline:
    1. Card Localization & Warp   (OpenCV contour detection)
    2. Classification             (ConvNeXt V2 Tiny, top-5 predictions)
    3. OCR Verification           (EasyOCR card name / number)
    4. Price Lookup               (Pokémon TCG API / TCGdex)

Endpoints:
    POST /scan              Scan a card photo → classification + price
    GET  /scan/health       Check model & OCR status
    GET  /scan/model-info   Get loaded model metadata
    POST /auth/register     User registration
    POST /auth/login        User login
    POST /auth/logout       User logout
    POST /auth/refresh      Refresh access token
    GET  /auth/me           Get current user profile
"""

import logging
import sys
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import get_settings
from database import engine, Base

# ── Import route modules (triggers router registration) ──────────────
from routes import auth_router, scan_router

# ── Import all ORM models so Base.metadata.create_all finds them ─────
import models.user   # noqa: F401 — registers User, TokenBlacklist
import models.password_reset  # noqa: F401 — registers PasswordReset
import models.card   # noqa: F401 — registers Card, Price, ScanLog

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

    # Pre-load the pipeline (lazy, triggered on first /scan request)
    logger.info("Model will be loaded on first scan request.")
    logger.info("Model path: %s", settings.resolve_model_path())

    yield  # ── Application runs here ─────────────────────────────

    # ── Shutdown ─────────────────────────────────────────────────
    logger.info("Shutting down PokéPrice API.")


# ──────────────────────────────────────────────────────────────────────
# FastAPI app
# ──────────────────────────────────────────────────────────────────────

app = FastAPI(
    title=settings.APP_TITLE,
    version=settings.APP_VERSION,
    description=__doc__,
    lifespan=lifespan,
)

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
def root():
    return {
        "name": settings.APP_TITLE,
        "version": settings.APP_VERSION,
        "status": "running",
        "docs": "/docs",
    }