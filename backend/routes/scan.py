"""Card scanning route — the core /scan endpoint."""

import concurrent.futures
import io
import json
import logging
import threading
import time
from typing import Any, Optional

import cv2
import numpy as np
from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile, status
from PIL import Image, UnidentifiedImageError
from sqlalchemy.orm import Session

from database import get_db
from middleware.auth import get_current_user, get_optional_user
from middleware.rate_limiter import rate_limit_auth, rate_limit_health, rate_limit_scan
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

_ALLOWED_IMAGE_FORMATS: frozenset[str] = frozenset({"JPEG", "PNG", "WEBP"})
_ALLOWED_CONTENT_TYPES: frozenset[str] = frozenset(
    {"image/jpeg", "image/jpg", "image/png", "image/webp"}
)

_IMAGE_MAGIC_PREFIXES: tuple[bytes, ...] = (
    b"\xff\xd8\xff",        # JPEG
    b"\x89PNG\r\n\x1a\n",  # PNG
    b"BM",                  # BMP
    b"GIF87a", b"GIF89a",   # GIF
    b"II*\x00", b"MM\x00*", # TIFF
    b"RIFF",                # WEBP (RIFF....WEBP, checked below)
)

# ──────────────────────────────────────────────────────────────────────
# Global pipeline instance (initialised lazily, thread-safe)
# ──────────────────────────────────────────────────────────────────────

_pipeline: Optional[ScanPipeline] = None
_pipeline_lock = threading.Lock()
_pipeline_retry_after: float = 0.0
_scan_semaphore: Optional[threading.Semaphore] = None
_scan_executor: Optional[concurrent.futures.ThreadPoolExecutor] = None


def _is_webp(contents: bytes) -> bool:
    """WEBP files start with RIFF....WEBP."""
    return (
        len(contents) >= 12
        and contents[:4] == b"RIFF"
        and contents[8:12] == b"WEBP"
    )


def _has_valid_magic(contents: bytes) -> bool:
    if contents.startswith(_IMAGE_MAGIC_PREFIXES):
        # RIFF also prefixes WAV/AVI — require WEBP marker.
        if contents[:4] == b"RIFF":
            return _is_webp(contents)
        return True
    return False


def _content_type_allowed(content_type: Optional[str]) -> bool:
    if not content_type:
        return False
    return content_type.split(";", 1)[0].strip().lower() in _ALLOWED_CONTENT_TYPES


def _validate_image_header(contents: bytes, max_pixels: int) -> tuple[int, int]:
    try:
        with Image.open(io.BytesIO(contents)) as probe:
            image_format = probe.format
            width, height = probe.size
            if image_format not in _ALLOWED_IMAGE_FORMATS:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Only JPEG, PNG, and WEBP images are accepted",
                )
            if not isinstance(width, int) or not isinstance(height, int) or width <= 0 or height <= 0:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Image dimensions are invalid",
                )
            if width * height > max_pixels:
                raise HTTPException(
                    status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                    detail="Image resolution too large. Please upload a smaller photo.",
                )
            probe.verify()
            return width, height
    except HTTPException:
        raise
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError, Image.DecompressionBombError):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not read image. Ensure it is a valid JPEG, PNG, or WEBP.",
        )


def _get_scan_resources() -> tuple[concurrent.futures.ThreadPoolExecutor, threading.Semaphore]:
    """Return a process-wide bounded executor and its admission gate."""
    global _scan_executor, _scan_semaphore
    if _scan_executor is not None and _scan_semaphore is not None:
        return _scan_executor, _scan_semaphore
    with _pipeline_lock:
        if _scan_executor is None or _scan_semaphore is None:
            from config import get_settings

            limit = max(1, get_settings().MAX_CONCURRENT_SCANS)
            _scan_executor = concurrent.futures.ThreadPoolExecutor(
                max_workers=limit,
                thread_name_prefix="pokeprice-scan",
            )
            _scan_semaphore = threading.Semaphore(limit)
        return _scan_executor, _scan_semaphore


def shutdown_scan_resources() -> None:
    """Stop accepting queued scans during application shutdown."""
    global _scan_executor, _scan_semaphore
    with _pipeline_lock:
        executor = _scan_executor
        _scan_executor = None
        _scan_semaphore = None
    if executor is not None:
        executor.shutdown(wait=False, cancel_futures=True)


def get_pipeline() -> ScanPipeline:
    """Dependency: return the singleton ScanPipeline instance (double-checked lock)."""
    global _pipeline, _pipeline_retry_after
    if _pipeline is not None:
        return _pipeline
    if time.monotonic() < _pipeline_retry_after:
        raise RuntimeError("Model initialization is temporarily unavailable")
    with _pipeline_lock:
        if _pipeline is not None:
            return _pipeline
        if time.monotonic() < _pipeline_retry_after:
            raise RuntimeError("Model initialization is temporarily unavailable")
        from config import get_settings

        settings = get_settings()
        try:
            _pipeline = ScanPipeline(
                model_path=str(settings.resolve_model_path()),
                use_gpu=settings.USE_GPU,
                localizer_output_size=(
                    settings.LOCALIZER_OUTPUT_WIDTH,
                    settings.LOCALIZER_OUTPUT_HEIGHT,
                ),
                top_k=settings.TOP_K_DEFAULT,
            )
        except Exception:
            _pipeline_retry_after = time.monotonic() + 30.0
            raise
        return _pipeline


def _run_scan_task(
    image: np.ndarray,
    include_ocr: bool,
    top_k: int,
    include_price: bool,
    semaphore: threading.Semaphore,
) -> ScanResult:
    from database import SessionLocal

    session = None
    try:
        if include_price:
            session = SessionLocal()
        return get_pipeline().scan(
            image,
            db=session,
            include_ocr=include_ocr,
            top_k=top_k,
            include_price=include_price,
        )
    finally:
        if session is not None:
            session.close()
        semaphore.release()


def _submit_scan_task(
    image: np.ndarray,
    include_ocr: bool,
    top_k: int,
    include_price: bool,
) -> concurrent.futures.Future:
    executor, semaphore = _get_scan_resources()
    if not semaphore.acquire(blocking=False):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Server is busy. Please try again shortly.",
        )
    try:
        future = executor.submit(
            _run_scan_task,
            image,
            include_ocr,
            top_k,
            include_price,
            semaphore,
        )
    except Exception:
        semaphore.release()
        raise

    def _release_if_cancelled(done: concurrent.futures.Future) -> None:
        if done.cancelled():
            semaphore.release()

    future.add_done_callback(_release_if_cancelled)
    return future


# ──────────────────────────────────────────────────────────────────────
# GET /scan/health
# ──────────────────────────────────────────────────────────────────────

@router.get("/health", response_model=HealthResponse, dependencies=[Depends(rate_limit_health)])
def health_check():
    """Lightweight liveness check that never loads the model or exposes details."""
    return HealthResponse(
        status="ok",
        model_loaded=False,
        model_classes=0,
        device="unknown",
        ocr_available=False,
    )


# ──────────────────────────────────────────────────────────────────────
# GET /scan/model-info
# ──────────────────────────────────────────────────────────────────────

@router.get("/model-info", response_model=ModelInfoResponse, dependencies=[Depends(rate_limit_auth)])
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
def scan_card(
    request: Request,
    file: UploadFile = File(..., description="Card photo (JPEG/PNG/WEBP)"),
    top_k: int = Query(default=5, ge=1, le=20, description="Top-K predictions"),
    include_price: bool = Query(default=True, description="Fetch market price"),
    include_ocr: bool = Query(default=True, description="Run OCR verification"),
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """
    Scan a Pokémon card photo and return classification results.

    Sync endpoint (runs in FastAPI's threadpool) so blocking OpenCV /
    Torch / EasyOCR / requests work stays off the event loop.

    **Pipeline:**
    1. Card localization & perspective correction (OpenCV)
    2. Classification with ConvNeXt V2 (top-K predictions)
    3. OCR verification by reading card name & number (EasyOCR)
    4. Market price lookup (Pokémon TCG API / TCGdex)

    Returns the resolved card identity, confidence, OCR data, and price.
    """
    from config import get_settings

    settings = get_settings()
    content_length = request.headers.get("content-length")
    if content_length:
        try:
            declared_length = int(content_length)
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid Content-Length header",
            )
        if declared_length < 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid Content-Length header",
            )
        if declared_length > settings.MAX_REQUEST_BODY_BYTES:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                detail="Request body too large",
            )

    if not _content_type_allowed(file.content_type):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File must be a JPEG, PNG, or WEBP image",
        )

    try:
        file.file.seek(0)
        contents = file.file.read(MAX_UPLOAD_BYTES + 1)
        if isinstance(contents, str):
            contents = contents.encode()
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
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=f"File too large. Max size is {MAX_UPLOAD_BYTES // (1024 * 1024)} MB.",
        )

    if not _has_valid_magic(contents):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File content is not a valid image.",
        )

    _validate_image_header(contents, settings.MAX_IMAGE_PIXELS)

    np_arr = np.frombuffer(contents, np.uint8)
    image = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
    if image is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not decode image. Ensure it is a valid JPEG, PNG, or WEBP.",
        )

    height, width = image.shape[:2]
    if height <= 0 or width <= 0 or height * width > settings.MAX_IMAGE_PIXELS:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="Image resolution too large. Please upload a smaller photo.",
        )

    future = _submit_scan_task(image, include_ocr, top_k, include_price)
    try:
        result: ScanResult = future.result(timeout=settings.SCAN_TIMEOUT_SECONDS)
    except concurrent.futures.TimeoutError:
        future.cancel()
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Scan timed out. Please try again.",
        )
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Scan pipeline error: %s", type(exc).__name__)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Scan failed. Please try again.",
        )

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

def _bounded_text(value: Any, max_length: int) -> Optional[str]:
    if value is None:
        return None
    return str(value)[:max_length]


def _bounded_json(value: Any, max_length: int) -> Optional[str]:
    try:
        encoded = json.dumps(value, ensure_ascii=True, separators=(",", ":"), default=str)
    except (TypeError, ValueError):
        return None
    return encoded[:max_length]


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
            final_card_name=_bounded_text(result.final_card_name, 255),
            final_confidence=result.final_confidence,
            price_usd=result.price_usd,
            top_predictions_json=_bounded_json(result.top_predictions, 16384),
            ocr_output_json=_bounded_json(
                {
                    "success": result.ocr_success,
                    "name": result.ocr_card_name,
                    "number": result.ocr_card_number,
                },
                8192,
            ),
            total_time_ms=result.total_time_ms,
            localizer_confidence=result.localizer_confidence,
            error_message=_bounded_text(result.error, 2000),
        )
        db.add(log_entry)
        db.commit()
    except Exception as exc:
        logger.warning("Failed to log scan (non-fatal): %s", type(exc).__name__)
        db.rollback()

