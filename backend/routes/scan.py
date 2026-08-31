"""Card scanning route — the core /scan endpoint."""

import json
import logging
from typing import Any, Optional

import cv2
import numpy as np
from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile, status
from sqlalchemy.orm import Session

from database import get_db
from middleware.auth import get_current_user, get_optional_user
from middleware.rate_limiter import rate_limit_scan
from models.card import ScanLog
from models.user import User
from schemas.card import (
    CardInfo,
    HealthResponse,
    ModelInfoResponse,
    OCRInfo,
    PredictionItem,
    PriceInfo,
    ScanResponse,
)
from services.pipeline import ScanPipeline, ScanResult

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/scan", tags=["Scanning"])

MAX_UPLOAD_BYTES: int = 10 * 1024 * 1024
"""Hard cap on uploaded scan images (guards against memory DoS)."""

_IMAGE_MAGIC_PREFIXES: tuple[bytes, ...] = (
    b"\xff\xd8\xff",        # JPEG
    b"\x89PNG\r\n\x1a\n",  # PNG
    b"BM",                  # BMP
    b"GIF87a", b"GIF89a",   # GIF
    b"II*\x00", b"MM\x00*", # TIFF
)

# ──────────────────────────────────────────────────────────────────────
# Global pipeline instance (initialised lazily)
# ──────────────────────────────────────────────────────────────────────

_pipeline: Optional[ScanPipeline] = None


def get_pipeline() -> ScanPipeline:
    """Dependency: return the singleton ScanPipeline instance."""
    global _pipeline
    if _pipeline is None:
        from config import get_settings

        settings = get_settings()
        _pipeline = ScanPipeline(
            model_path=str(settings.resolve_model_path()),
            use_gpu=settings.USE_GPU,
            localizer_output_size=(
                settings.LOCALIZER_OUTPUT_WIDTH,
                settings.LOCALIZER_OUTPUT_HEIGHT,
            ),
            top_k=settings.TOP_K_DEFAULT,
        )
    return _pipeline


# ──────────────────────────────────────────────────────────────────────
# GET /scan/health
# ──────────────────────────────────────────────────────────────────────

@router.get("/health", response_model=HealthResponse)
def health_check():
    """Check if the model and OCR are loaded and ready."""
    try:
        pipeline = get_pipeline()
        return HealthResponse(
            status="ok",
            model_loaded=pipeline.classifier.is_loaded,
            model_classes=len(pipeline.classifier.classes),
            device=pipeline.classifier.device,
            ocr_available=pipeline.ocr._reader is not None,
        )
    except Exception as exc:
        logger.debug("Health check degraded: %s", exc)
        return HealthResponse(
            status="degraded",
            model_loaded=False,
            model_classes=0,
            device="unknown",
            ocr_available=False,
        )


# ──────────────────────────────────────────────────────────────────────
# GET /scan/model-info
# ──────────────────────────────────────────────────────────────────────

@router.get("/model-info", response_model=ModelInfoResponse)
def model_info(current_user: User = Depends(get_current_user)):
    """Return information about the loaded classification model."""
    pipeline = get_pipeline()
    classifier = pipeline.classifier

    sample_classes = classifier.classes[:10] if classifier.classes else []

    return ModelInfoResponse(
        model_name=classifier.model_name,
        num_classes=len(classifier.classes),
        image_size=classifier.image_size,
        device=classifier.device,
        fp16_enabled=classifier.half_precision,
        sample_classes=sample_classes,
    )


# ──────────────────────────────────────────────────────────────────────
# POST /scan
# ──────────────────────────────────────────────────────────────────────

@router.post("", response_model=ScanResponse, dependencies=[Depends(rate_limit_scan)])
async def scan_card(
    request: Request,
    file: UploadFile = File(..., description="Card photo (JPEG/PNG)"),
    top_k: int = Query(default=5, ge=1, le=20, description="Top-K predictions"),
    include_price: bool = Query(default=True, description="Fetch market price"),
    include_ocr: bool = Query(default=True, description="Run OCR verification"),
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """
    Scan a Pokémon card photo and return classification results.

    **Pipeline:**
    1. Card localization & perspective correction (OpenCV)
    2. Classification with ConvNeXt V2 (top-K predictions)
    3. OCR verification by reading card name & number (EasyOCR)
    4. Market price lookup (Pokémon TCG API / TCGdex)

    Returns the resolved card identity, confidence, OCR data, and price.
    """
    # ── Enforce upload size cap before reading the body ────────
    content_length = request.headers.get("content-length")
    if content_length:
        try:
            if int(content_length) > MAX_UPLOAD_BYTES:
                raise HTTPException(
                    status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                    detail=f"File too large. Max size is {MAX_UPLOAD_BYTES // (1024 * 1024)} MB.",
                )
        except ValueError:
            pass

    # ── Validate file type ──────────────────────────────────────
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File must be an image (JPEG or PNG)",
        )

    # ── Read image bytes ────────────────────────────────────────
    try:
        contents = await file.read(MAX_UPLOAD_BYTES + 1)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Failed to read uploaded file",
        )

    if len(contents) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty",
        )

    if len(contents) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File too large. Max size is {MAX_UPLOAD_BYTES // (1024 * 1024)} MB.",
        )

    # ── Verify magic bytes (declared Content-Type is spoofable) ─
    if not contents.startswith(_IMAGE_MAGIC_PREFIXES):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File content is not a valid image.",
        )

    # ── Decode image ────────────────────────────────────────────
    np_arr = np.frombuffer(contents, np.uint8)
    image = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
    if image is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not decode image. Ensure it is a valid JPEG or PNG.",
        )

    # ── Run pipeline ────────────────────────────────────────────
    pipeline = get_pipeline()
    result: ScanResult = pipeline.scan(image, db=db if include_price else None)

    # ── Log scan to database ────────────────────────────────────
    _log_scan(db, result, current_user)

    # ── Build response ──────────────────────────────────────────
    class_label = result.final_card_name
    card_name = class_label
    set_name: Optional[str] = None
    card_number: Optional[str] = None

    if class_label and "_" in class_label:
        prefix, name_part = class_label.split("_", 1)
        card_name = name_part.replace("-", " ").replace("_", " ").strip()
        if "-" in prefix:
            # Split from right in case set_id contains a hyphen
            set_id, num_part = prefix.rsplit("-", 1)
            set_name = set_id
            card_number = num_part

    return ScanResponse(
        success=result.success,
        card=CardInfo(
            name=card_name,
            confidence=round(result.final_confidence, 4),
            set_name=set_name,
            card_number=card_number,
        ),
        predictions=[
            PredictionItem(
                rank=p["rank"],
                class_name=p["class"],
                confidence=p["confidence"],
                ocr_boost=p.get("ocr_boost"),
            )
            for p in result.resolved_predictions[:top_k]
        ],
        ocr=OCRInfo(
            name=result.ocr_card_name,
            card_number=result.ocr_card_number,
        ),
        price=PriceInfo(
            market_usd=round(result.price_usd, 2) if result.price_usd is not None else None,
            currency=result.price_currency,
        ),
        total_time_ms=round(result.total_time_ms, 1),
        localization_confidence=round(result.localizer_confidence, 4),
        error=result.error if not result.success else None,
    )


# ──────────────────────────────────────────────────────────────────────
# Helpers
# ──────────────────────────────────────────────────────────────────────

def _log_scan(
    db: Optional[Session],
    result: ScanResult,
    user: Optional[User],
) -> None:
    """Persist scan results to the scan_logs table for analytics."""
    if db is None:
        return
    try:
        log_entry = ScanLog(
            user_id=user.id if user else None,
            success=1 if result.success else 0,
            final_card_name=result.final_card_name,
            final_confidence=result.final_confidence,
            price_usd=result.price_usd,
            top_predictions_json=json.dumps(result.top_predictions),
            ocr_output_json=json.dumps(
                {
                    "success": result.ocr_success,
                    "name": result.ocr_card_name,
                    "number": result.ocr_card_number,
                }
            ),
            total_time_ms=result.total_time_ms,
            localizer_confidence=result.localizer_confidence,
            error_message=result.error,
        )
        db.add(log_entry)
        db.commit()
    except Exception as exc:
        logger.warning("Failed to log scan (non-fatal): %s", exc)
        db.rollback()

