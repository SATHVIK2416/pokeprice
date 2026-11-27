"""
ocr_verifier.py — EasyOCR-based text extraction for card verification.

Reads the card number (bottom corner) and card name (top region) from a
flattened card image, then cross-references against model predictions.

This is the "tiebreaker" step in the classification pipeline:
    - If the model is unsure between two similar cards, OCR on the set
      number resolves the ambiguity.
"""

import logging
import re
import threading
from dataclasses import dataclass, field
from typing import Any, Optional, Pattern

import numpy as np

logger = logging.getLogger(__name__)

# Lazy import — EasyOCR is heavy (~200 MB model download on first use)
_easyocr_reader = None
_easyocr_lock = threading.Lock()

# Character allowlist for OCR — restricts recognition to alphanumeric
# characters and basic punctuation found on trading cards. This reduces
# the search space, speeds up inference, and prevents hallucination of
# obscure symbols from card artwork.
OCR_ALLOWLIST: str = (
    "0123456789"
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    "abcdefghijklmnopqrstuvwxyz"
    " /-.,#&'\"!?()"
)


def _get_reader(use_gpu: bool = True):
    """Lazy-load the EasyOCR reader (thread-safe singleton)."""
    global _easyocr_reader
    if _easyocr_reader is not None:
        return _easyocr_reader
    with _easyocr_lock:
        if _easyocr_reader is not None:
            return _easyocr_reader
        try:
            import torch  # only needed for GPU detection
            gpu_available = torch.cuda.is_available()
        except ImportError:
            gpu_available = False

        # Explicit gpu=False on CPU-only hosts avoids CUDA init attempts.
        actual_gpu = bool(use_gpu and gpu_available)
        from config import get_settings

        settings = get_settings()
        if settings.is_production() and (
            settings.OCR_ALLOW_RUNTIME_DOWNLOADS or not settings.OCR_MODEL_DIR
        ):
            raise RuntimeError("Production OCR model configuration is unsafe")
        reader_options: dict[str, Any] = {
            "gpu": actual_gpu,
            "verbose": False,
            "download_enabled": not settings.is_production() and settings.OCR_ALLOW_RUNTIME_DOWNLOADS,
        }
        if settings.OCR_MODEL_DIR:
            reader_options["model_storage_directory"] = settings.OCR_MODEL_DIR
        try:
            import easyocr
            _easyocr_reader = easyocr.Reader(["en"], **reader_options)
            logger.info(
                "EasyOCR reader initialised (English, gpu=%s).", actual_gpu
            )
        except Exception as exc:
            logger.error("Failed to initialise EasyOCR: %s", type(exc).__name__)
            raise
    return _easyocr_reader


@dataclass(slots=True)
class OCRResult:
    """Parsed OCR output from a card image."""

    success: bool
    card_name: Optional[str] = None          # extracted from top region
    card_number: Optional[str] = None        # e.g. "4/102"
    set_number: Optional[str] = None         # e.g. "102" from "4/102"
    card_number_in_set: Optional[str] = None # e.g. "4" from "4/102"
    raw_text_lines: list[str] = field(default_factory=list)
    error: Optional[str] = None

    def __repr__(self) -> str:
        if not self.success:
            return f"OCRResult(error={self.error!r})"
        return f"OCRResult(name={self.card_name!r}, number={self.card_number!r})"


class OCRVerifier:
    """
    Extract card name and number from a flattened card image using EasyOCR.

    The card is divided into three horizontal bands:
        - Top 22%:   Card name / Pokémon name
        - Middle 60%: Artwork (ignored)
        - Bottom 18%: Set number and card number (e.g. "4/102")

    The extracted text is cleaned and normalised before returning.
    """

    # Card number pattern: matches "4/102", "004/102", "XY-123", "BW45", etc.
    CARD_NUMBER_PATTERN: Pattern = re.compile(
        r"(?:NO\.?\s*)?(\d{1,4})\s*/\s*(\d{1,4})",
        re.IGNORECASE,
    )
    # Alternate: promo-style numbering "SM45", "BW-P 123", "SWSH020", etc.
    PROMO_NUMBER_PATTERN: Pattern = re.compile(
        r"(?:NO\.?\s*)?([A-Z]{1,5}(?:-[A-Z]{1,3})?[- ]?\d{1,4})",
        re.IGNORECASE,
    )

    def __init__(self, use_gpu: bool = True):
        self.use_gpu = use_gpu
        self._reader = None

    @property
    def reader(self):
        if self._reader is None:
            self._reader = _get_reader(self.use_gpu)
        return self._reader

    def extract(self, image: np.ndarray) -> OCRResult:
        """
        Extract card name and number from a flattened card image.

        Args:
            image: RGB numpy array (H×W×3) of the flattened card.

        Returns:
            OCRResult with extracted fields.
        """
        if image is None or not isinstance(image, np.ndarray) or image.size == 0 or len(image.shape) < 2:
            return OCRResult(success=False, error="Empty image")

        h, w = image.shape[:2]
        if h == 0 or w == 0:
            return OCRResult(success=False, error="Empty image")

        # ── Define regions of interest ─────────────────────────────
        top_h = int(h * 0.22)
        bottom_h = int(h * 0.82)
        if len(image.shape) == 3:
            top_region = image[0:top_h, :, :]
            bottom_region = image[bottom_h:h, :, :]
        else:
            top_region = image[0:top_h, :]
            bottom_region = image[bottom_h:h, :]

        try:
            reader = self.reader
        except Exception:
            return OCRResult(success=False, error="EasyOCR initialization failed")

        # ── Run OCR on both regions ────────────────────────────────
        try:
            top_results = reader.readtext(
                top_region, detail=0, paragraph=False, allowlist=OCR_ALLOWLIST
            )
        except Exception:
            top_results = []

        try:
            bottom_results = reader.readtext(
                bottom_region, detail=0, paragraph=False, allowlist=OCR_ALLOWLIST
            )
        except Exception:
            bottom_results = []

        raw_lines = [str(t) for t in top_results + bottom_results]
        logger.debug("OCR produced %d text lines", len(raw_lines))

        # ── Parse card name from top region ────────────────────────
        card_name = None
        if top_results:
            # Take the longest non-numeric line as the card name
            candidates = [
                str(t).strip() for t in top_results
                if str(t).strip() and not str(t).strip().isdigit()
            ]
            if candidates:
                card_name = max(candidates, key=len)
                # Clean up common OCR artifacts
                card_name = self._clean_name(card_name)

        # ── Parse card number from bottom region ───────────────────
        card_number = None
        set_number = None
        card_number_in_set = None

        for text_item in bottom_results:
            text = str(text_item).strip()

            # Try "4/102" style
            match = self.CARD_NUMBER_PATTERN.search(text)
            if match:
                card_number_in_set = match.group(1)
                set_number = match.group(2)
                card_number = f"{card_number_in_set}/{set_number}"
                break

            # Try promo "SM45" style
            match = self.PROMO_NUMBER_PATTERN.search(text)
            if match:
                card_number = match.group(1)
                break

        success = bool(card_name or card_number)
        return OCRResult(
            success=success,
            card_name=card_name,
            card_number=card_number,
            set_number=set_number,
            card_number_in_set=card_number_in_set,
            raw_text_lines=raw_lines,
        )

    def _clean_name(self, name: str) -> str:
        """Clean up common OCR artifacts from card names."""
        # Remove stray punctuation at boundaries
        name = re.sub(r"^[^a-zA-Z0-9]+", "", name)
        name = re.sub(r"[^a-zA-Z0-9]+$", "", name)
        # Collapse multiple spaces
        name = re.sub(r"\s+", " ", name)
        return name.strip()

    def cross_reference(
        self,
        predictions: list[dict[str, Any]],    # from ClassificationResult.to_dict()
        ocr_result: OCRResult,
    ) -> list[dict[str, Any]]:
        """
        Boost prediction confidences based on OCR evidence.

        For each prediction, if the OCR-extracted card name or number
        appears in the predicted class label, apply a confidence bonus.

        Args:
            predictions: List of {"rank", "class", "confidence"} dicts.
            ocr_result: Parsed OCR output.

        Returns:
            Rescored predictions (same format, adjusted confidences).
        """
        if not ocr_result.success or not predictions:
            return predictions

        rescored: list[dict[str, Any]] = []
        ocr_name = (ocr_result.card_name or "").lower().replace(" ", "")
        ocr_number = (ocr_result.card_number or "").lower().replace("/", "-").replace(" ", "")

        for pred in predictions:
            cls = pred["class"].lower().replace(" ", "").replace("_", "-")
            bonus = 0.0

            # Bonus for name match
            if ocr_name and ocr_name in cls:
                bonus += 0.15

            # Bonus for card number match
            if ocr_number and ocr_number in cls:
                bonus += 0.20
            elif ocr_result.card_number_in_set and f"-{ocr_result.card_number_in_set.lower()}-" in f"-{cls}-":
                bonus += 0.20
            elif "/" in (ocr_result.card_number or ""):
                num_part = (ocr_result.card_number or "").split("/")[0].strip().lower()
                if num_part and f"-{num_part}-" in f"-{cls}-":
                    bonus += 0.20

            # Apply bonus (capped at 1.0)
            new_conf = min(float(pred["confidence"]) + bonus, 1.0)
            rescored.append(
                {
                    "rank": pred["rank"],
                    "class": pred["class"],
                    "confidence": round(new_conf, 4),
                    "ocr_boost": round(bonus, 4),
                }
            )

        # Re-rank by adjusted confidence
        rescored.sort(key=lambda p: p["confidence"], reverse=True)
        for i, p in enumerate(rescored):
            p["rank"] = i + 1

        return rescored

