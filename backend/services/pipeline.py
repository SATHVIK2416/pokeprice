"""
pipeline.py — Orchestrates the full 4-step card scanning pipeline.

Pipeline:
    1. Card Localization & Warp   (OpenCV)
    2. Classification             (ConvNeXt V2)
    3. OCR Verification           (EasyOCR)
    4. Price Lookup               (Pokémon TCG API / TCGdex)

This module ties the individual services together into a single
coherent scan operation, handling error propagation and graceful
degradation at each step.
"""

import logging
import time
from dataclasses import dataclass, field
from typing import Any, Optional

import numpy as np
from sqlalchemy.orm import Session

from .card_localizer import CardLocalizer, LocalizationResult
from .classifier import CardClassifier, ClassificationResult
from .ocr_verifier import OCRResult, OCRVerifier
from .price_service import PriceInfo, PriceService

logger = logging.getLogger(__name__)


@dataclass(slots=True)
class ScanResult:
    """Complete output from a single card scan."""

    # ── Pipeline metadata ──────────────────────────────────────
    success: bool = False
    total_time_ms: float = 0.0
    error: Optional[str] = None

    # ── Step 1: Localization ───────────────────────────────────
    localizer_success: bool = False
    localizer_confidence: float = 0.0

    # ── Step 2: Classification (raw model output) ──────────────
    top_predictions: list[dict[str, Any]] = field(default_factory=list)

    # ── Step 3: OCR verification ───────────────────────────────
    ocr_success: bool = False
    ocr_card_name: Optional[str] = None
    ocr_card_number: Optional[str] = None

    # ── Step 4: Resolved predictions (post-OCR boost) ──────────
    resolved_predictions: list[dict[str, Any]] = field(default_factory=list)
    final_card_name: Optional[str] = None
    final_confidence: float = 0.0

    # ── Price ──────────────────────────────────────────────────
    price_usd: Optional[float] = None
    price_currency: str = "USD"
    price_source: str = "unknown"

    def to_response(self) -> dict[str, Any]:
        """Convert to the API response dictionary format."""
        return {
            "success": self.success,
            "total_time_ms": round(self.total_time_ms, 1),
            "card": {
                "name": self.final_card_name,
                "confidence": round(self.final_confidence, 4),
            },
            "predictions": self.resolved_predictions[:5],
            "ocr": {
                "name": self.ocr_card_name,
                "card_number": self.ocr_card_number,
            },
            "price": {
                "market_usd": self.price_usd,
                "currency": self.price_currency,
            },
            "localization_confidence": round(self.localizer_confidence, 4),
        }


class ScanPipeline:
    """
    Production scan pipeline: localize → classify → verify → price.

    Usage:
        pipeline = ScanPipeline(
            model_path="model/card_model_final.pt",
            use_gpu=True,
        )
        result = pipeline.scan(image_array)
    """

    def __init__(
        self,
        model_path: str,
        use_gpu: bool = True,
        localizer_output_size: tuple[int, int] = (500, 700),
        top_k: int = 5,
    ):
        """
        Args:
            model_path: Path to the trained ConvNeXt checkpoint.
            use_gpu: Enable GPU for both model inference and OCR.
            localizer_output_size: (width, height) for the flattened card.
            top_k: Number of top predictions to return.
        """
        logger.info("Initializing ScanPipeline …")

        self.top_k: int = top_k

        # Step 1: Localizer
        self.localizer = CardLocalizer(
            output_width=localizer_output_size[0],
            output_height=localizer_output_size[1],
        )

        # Step 2: Classifier
        self.classifier = CardClassifier(
            model_path=model_path,
            device=None if use_gpu else "cpu",
            half_precision=use_gpu,
        )

        # Step 3: OCR
        try:
            from config import get_settings

            ocr_use_gpu = get_settings().OCR_GPU
        except Exception:
            ocr_use_gpu = use_gpu
        self.ocr = OCRVerifier(use_gpu=ocr_use_gpu)

        # Step 4: Price
        self.price_service = PriceService()

        logger.info("ScanPipeline ready.")

    def scan(
        self,
        image: np.ndarray,
        db: Optional[Session] = None,
        include_ocr: bool = True,
        top_k: Optional[int] = None,
        include_price: bool = True,
    ) -> ScanResult:
        """
        Run the full scan pipeline on an input image.

        Args:
            image: Raw photo as numpy array (BGR or RGB).
            db: SQLAlchemy session for price caching (optional).
            include_ocr: Whether to run OCR verification (honors OCR_ENABLED).
            top_k: Number of top predictions to return (defaults to pipeline top_k).
            include_price: Whether to perform the external price lookup.

        Returns:
            ScanResult with all pipeline outputs.
        """
        t_start = time.perf_counter()
        result = ScanResult()
        effective_top_k = top_k or self.top_k
        try:
            from config import get_settings
            ocr_enabled = get_settings().OCR_ENABLED and include_ocr
        except Exception:
            ocr_enabled = include_ocr

        # ──────────────────────────────────────────────────────────
        # Step 1: Card Localization & Warp
        # ──────────────────────────────────────────────────────────
        logger.debug("Step 1: Localizing card …")
        loc: LocalizationResult = self.localizer.localize(image)
        result.localizer_success = loc.success
        result.localizer_confidence = loc.confidence

        if not loc.success or loc.warped_card is None:
            result.error = "Card localization failed. Please retake the photo."
            result.total_time_ms = (time.perf_counter() - t_start) * 1000
            logger.warning("Card localization failed: %s", loc.error)
            return result

        warped = loc.warped_card

        # ──────────────────────────────────────────────────────────
        # Step 2: Classification
        # ──────────────────────────────────────────────────────────
        logger.debug("Step 2: Classifying card …")
        try:
            cls_result: ClassificationResult = self.classifier.classify(warped, top_k=effective_top_k)
            result.top_predictions = cls_result.to_dict(k=effective_top_k)
        except Exception as exc:
            logger.error("Classification failed: %s", type(exc).__name__)
            result.error = "Classification failed. Please try again."
            result.total_time_ms = (time.perf_counter() - t_start) * 1000
            return result

        # ──────────────────────────────────────────────────────────
        # Step 3: OCR Verification (skippable via include_ocr)
        # ──────────────────────────────────────────────────────────
        logger.debug("Step 3: Running OCR verification …")
        if ocr_enabled:
            ocr_result: OCRResult = self.ocr.extract(warped)
            result.ocr_success = ocr_result.success
            result.ocr_card_name = ocr_result.card_name
            result.ocr_card_number = ocr_result.card_number

            # Cross-reference OCR with model predictions
            if ocr_result.success:
                result.resolved_predictions = self.ocr.cross_reference(
                    result.top_predictions, ocr_result
                )
            else:
                result.resolved_predictions = result.top_predictions
        else:
            result.resolved_predictions = result.top_predictions

        # ──────────────────────────────────────────────────────────
        # Step 4: Resolve final card identity
        # ──────────────────────────────────────────────────────────
        if result.resolved_predictions:
            best = result.resolved_predictions[0]
            result.final_card_name = best["class"]
            result.final_confidence = best["confidence"]
            result.success = True
        else:
            result.error = "No predictions returned by classifier"
            result.total_time_ms = (time.perf_counter() - t_start) * 1000
            return result

        # ──────────────────────────────────────────────────────────
        # Step 5: Price Lookup
        # ──────────────────────────────────────────────────────────
        if include_price:
            logger.debug("Step 5: Looking up price for %s …", result.final_card_name)
            clean_name = self._extract_clean_name(result.final_card_name or "")
            try:
                price_info: PriceInfo = self.price_service.get_price(clean_name, db=db)
                result.price_usd = price_info.market_price
                result.price_currency = price_info.currency
                result.price_source = price_info.source
            except Exception as exc:
                logger.warning("Price lookup failed (non-fatal): %s", type(exc).__name__)
                result.price_usd = None

        result.total_time_ms = (time.perf_counter() - t_start) * 1000
        logger.info(
            "Scan complete: %s (%.1f%% confidence) in %.0f ms",
            result.final_card_name,
            result.final_confidence * 100,
            result.total_time_ms,
        )
        return result

    @staticmethod
    def _extract_clean_name(class_label: str) -> str:
        """
        Extract a human-readable card name from the class label.

        Class labels come from directory names like:
            "base1-4_Charizard"
            "swsh1-25_Pikachu V"

        Returns just the card name portion.
        """
        if not class_label:
            return ""
        # Split on the underscore after the set prefix
        parts = class_label.replace(" ", "_").split("_")
        if len(parts) > 1:
            # Drop the set prefix (e.g. "base1-4")
            name_parts = parts[1:]
            return " ".join(name_parts).replace("-", " ").strip()
        return class_label.replace("_", " ").replace("-", " ").strip()

