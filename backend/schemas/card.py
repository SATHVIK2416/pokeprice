"""Pydantic schemas for card scanning request/response validation."""

from typing import Optional

from pydantic import BaseModel, Field


# ──────────────────────────────────────────────────────────────────────
# Request schemas
# ──────────────────────────────────────────────────────────────────────

class ScanRequest(BaseModel):
    """
    Information attached to a scan request (beyond the image file).

    The image itself is sent as multipart/form-data (UploadFile).
    """
    top_k: int = Field(default=5, ge=1, le=20, description="Number of top predictions to return")
    include_price: bool = Field(default=True, description="Whether to fetch market price")
    include_ocr: bool = Field(default=True, description="Whether to run OCR verification")


# ──────────────────────────────────────────────────────────────────────
# Prediction schemas
# ──────────────────────────────────────────────────────────────────────

class PredictionItem(BaseModel):
    """A single class prediction."""
    rank: int
    class_name: str
    confidence: float = Field(ge=0, le=1, allow_inf_nan=False)
    ocr_boost: Optional[float] = Field(
        default=None, ge=0, le=1, allow_inf_nan=False,
        description="Confidence boost from OCR cross-referencing",
    )


class OCRInfo(BaseModel):
    """OCR extraction results."""
    name: Optional[str] = None
    card_number: Optional[str] = None


class PriceInfo(BaseModel):
    """Card pricing information."""
    market_usd: Optional[float] = Field(
        default=None, ge=0, le=1_000_000_000, allow_inf_nan=False
    )
    currency: str = Field(default="USD", max_length=10)


class CardInfo(BaseModel):
    """Resolved card identity."""
    name: Optional[str] = None
    confidence: float = Field(default=0.0, ge=0, le=1, allow_inf_nan=False)
    set_name: Optional[str] = None
    card_number: Optional[str] = None


# ──────────────────────────────────────────────────────────────────────
# Response schemas
# ──────────────────────────────────────────────────────────────────────

class ScanResponse(BaseModel):
    """
    Response from the /scan endpoint.

    Contains the full pipeline output: predictions, OCR, price,
    and metadata about the scan itself.
    """
    success: bool
    card: CardInfo
    predictions: list[PredictionItem] = Field(default_factory=list)
    ocr: OCRInfo = Field(default_factory=OCRInfo)
    price: PriceInfo = Field(default_factory=PriceInfo)
    total_time_ms: float = Field(default=0.0, ge=0, allow_inf_nan=False)
    localization_confidence: float = Field(default=0.0, ge=0, le=1, allow_inf_nan=False)
    error: Optional[str] = Field(default=None, max_length=2000)


class HealthResponse(BaseModel):
    """Public liveness response with non-sensitive placeholder readiness fields."""

    status: str = "ok"
    model_loaded: bool = False
    model_classes: int = 0
    device: str = "unknown"
    ocr_available: bool = False


class ModelInfoResponse(BaseModel):
    """Information about the currently loaded model."""
    model_name: str
    num_classes: int
    image_size: int
    device: str
    fp16_enabled: bool
    sample_classes: list[str] = Field(default_factory=list, description="First 10 class names")
