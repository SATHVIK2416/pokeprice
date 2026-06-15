"""
card_localizer.py — OpenCV-based card detection and perspective correction.

Detects the four corners of a Pokémon card in a photo using contour analysis
and applies a perspective transform to produce a flat, upright card image.

Input:  raw photo (numpy array, BGR or RGB)
Output: flattened card crop (numpy array, RGB)
"""

import logging
from dataclasses import dataclass
from typing import Optional

import cv2
import numpy as np

logger = logging.getLogger(__name__)


@dataclass
class LocalizationResult:
    """Result of card localization attempt."""

    success: bool
    warped_card: Optional[np.ndarray] = None          # flattened card (RGB)
    corners: Optional[np.ndarray] = None               # 4×2 array of corner points
    confidence: float = 0.0                            # 0..1 quality score
    error: Optional[str] = None

    # Debug info
    contour_count: int = 0
    best_contour_area: float = 0.0


class CardLocalizer:
    """
    Detect and extract a Pokémon card from a photograph.

    Strategy:
        1. Convert to grayscale + apply Gaussian blur.
        2. Canny edge detection.
        3. Find contours → filter for large, roughly rectangular shapes.
        4. Approximate the largest qualifying contour to a quadrilateral.
        5. Apply a 4-point perspective transform to flatten the card.
        6. Return the flattened card at a standardised size.
    """

    # Output dimensions for the flattened card (aspect ratio 5:7)
    DEFAULT_OUTPUT_WIDTH = 500
    DEFAULT_OUTPUT_HEIGHT = 700

    # Canny thresholds
    CANNY_LOW = 50
    CANNY_HIGH = 150

    # Minimum contour area as fraction of image area
    MIN_AREA_FRACTION = 0.05

    def __init__(
        self,
        output_width: int = DEFAULT_OUTPUT_WIDTH,
        output_height: int = DEFAULT_OUTPUT_HEIGHT,
    ):
        self.output_width = output_width
        self.output_height = output_height

    def localize(self, image: np.ndarray) -> LocalizationResult:
        """
        Detect card corners and warp to a flat rectangle.

        Args:
            image: Input photo as a numpy array (BGR or RGB).

        Returns:
            LocalizationResult with the warped card or an error.
        """
        if image is None or image.size == 0:
            return LocalizationResult(success=False, error="Empty image")

        original = image.copy()
        img_h, img_w = original.shape[:2]
        min_area = img_w * img_h * self.MIN_AREA_FRACTION

        # ── Step 1: Preprocess ───────────────────────────────────
        gray = cv2.cvtColor(original, cv2.COLOR_BGR2GRAY)
        blurred = cv2.GaussianBlur(gray, (5, 5), 0)

        # ── Step 2: Edge detection ───────────────────────────────
        edges = cv2.Canny(blurred, self.CANNY_LOW, self.CANNY_HIGH)

        # Dilate edges slightly to close small gaps
        kernel = np.ones((3, 3), np.uint8)
        edges = cv2.dilate(edges, kernel, iterations=1)

        # ── Step 3: Find contours ────────────────────────────────
        contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

        if not contours:
            return LocalizationResult(
                success=False,
                error="No contours found in image",
                contour_count=0,
            )

        # Sort by area descending
        contours = sorted(contours, key=cv2.contourArea, reverse=True)

        # ── Step 4: Find best quadrilateral ──────────────────────
        best_corners = None
        best_area = 0.0

        for contour in contours:
            area = cv2.contourArea(contour)
            if area < min_area:
                continue

            peri = cv2.arcLength(contour, True)

            # Try polygon approximation at multiple epsilon values
            for eps_factor in [0.02, 0.03, 0.04, 0.05]:
                approx = cv2.approxPolyDP(contour, eps_factor * peri, True)

                if len(approx) == 4:
                    # Found a quadrilateral — is it convex?
                    if cv2.isContourConvex(approx):
                        if area > best_area:
                            best_area = area
                            best_corners = approx.reshape(4, 2)
                    break  # Found quad at this epsilon, move to next contour

        if best_corners is None:
            return LocalizationResult(
                success=False,
                error="No valid quadrilateral found",
                contour_count=len(contours),
                best_contour_area=best_area,
            )

        # ── Step 5: Order corners consistently ───────────────────
        ordered = self._order_corners(best_corners)

        # ── Step 6: Perspective transform ────────────────────────
        dst_pts = np.array(
            [
                [0, 0],
                [self.output_width - 1, 0],
                [self.output_width - 1, self.output_height - 1],
                [0, self.output_height - 1],
            ],
            dtype=np.float32,
        )

        matrix = cv2.getPerspectiveTransform(ordered.astype(np.float32), dst_pts)
        warped = cv2.warpPerspective(original, matrix, (self.output_width, self.output_height))

        # Convert to RGB if needed
        if len(warped.shape) == 3 and warped.shape[2] == 3:
            warped = cv2.cvtColor(warped, cv2.COLOR_BGR2RGB)

        # ── Step 7: Compute confidence ───────────────────────────
        confidence = self._compute_confidence(ordered, img_w, img_h, best_area)

        return LocalizationResult(
            success=True,
            warped_card=warped,
            corners=ordered,
            confidence=confidence,
            contour_count=len(contours),
            best_contour_area=best_area,
        )

    def _order_corners(self, corners: np.ndarray) -> np.ndarray:
        """
        Order four corner points as:
            [top-left, top-right, bottom-right, bottom-left]

        Args:
            corners: (4, 2) array of (x, y) points in any order.

        Returns:
            (4, 2) array of ordered points.
        """
        # Sum and diff for ordering
        s = corners.sum(axis=1)      # x + y
        d = np.diff(corners, axis=1)  # x - y

        tl = corners[np.argmin(s)]    # smallest sum  → top-left
        br = corners[np.argmax(s)]    # largest sum   → bottom-right
        tr = corners[np.argmin(d)]    # smallest diff → top-right
        bl = corners[np.argmax(d)]    # largest diff  → bottom-left

        return np.array([tl, tr, br, bl], dtype=np.float32)

    def _compute_confidence(
        self,
        corners: np.ndarray,
        img_w: int,
        img_h: int,
        area: float,
    ) -> float:
        """
        Heuristic confidence score for the detected card.

        Penalises:
            - Corners too close to image edges (possible cutoff).
            - Extreme aspect ratios (likely not a card).
            - Very small card area relative to image.
        """
        score = 1.0

        # Penalty for corners near edges
        margin = 0.02  # 2% margin
        for pt in corners:
            if pt[0] < img_w * margin or pt[0] > img_w * (1 - margin):
                score -= 0.1
            if pt[1] < img_h * margin or pt[1] > img_h * (1 - margin):
                score -= 0.1

        # Penalty for non-rectangular shapes (aspect ratio)
        width_top = np.linalg.norm(corners[1] - corners[0])
        width_bottom = np.linalg.norm(corners[2] - corners[3])
        height_left = np.linalg.norm(corners[3] - corners[0])
        height_right = np.linalg.norm(corners[2] - corners[1])

        avg_w = (width_top + width_bottom) / 2
        avg_h = (height_left + height_right) / 2

        if avg_h > 0:
            aspect = avg_w / avg_h
            expected = 5.0 / 7.0  # Pokémon card aspect ratio
            ratio_diff = abs(aspect - expected) / expected
            if ratio_diff > 0.5:
                score -= 0.2
            elif ratio_diff > 0.3:
                score -= 0.1

        # Penalty for very small card
        img_area = img_w * img_h
        if area / img_area < 0.10:
            score -= 0.1

        return max(0.0, min(1.0, score))
