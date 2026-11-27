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


@dataclass(slots=True)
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
    DEFAULT_OUTPUT_WIDTH: int = 500
    DEFAULT_OUTPUT_HEIGHT: int = 700
    MAX_INPUT_PIXELS: int = 25_000_000

    # Canny thresholds
    CANNY_LOW: int = 50
    CANNY_HIGH: int = 150

    # Minimum contour area as fraction of image area
    MIN_AREA_FRACTION: float = 0.05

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
        if image is None or not isinstance(image, np.ndarray) or image.size == 0 or len(image.shape) < 2:
            return LocalizationResult(success=False, error="Empty image")

        img_h, img_w = image.shape[:2]
        if img_h == 0 or img_w == 0:
            return LocalizationResult(success=False, error="Empty image")
        if img_h * img_w > self.MAX_INPUT_PIXELS:
            return LocalizationResult(success=False, error="Image is too large")

        min_area = img_w * img_h * self.MIN_AREA_FRACTION

        # ── Step 1: Preprocess ───────────────────────────────────
        if len(image.shape) == 3 and image.shape[2] == 4:
            gray = cv2.cvtColor(image, cv2.COLOR_BGRA2GRAY)
        elif len(image.shape) == 3 and image.shape[2] >= 3:
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        elif len(image.shape) == 3 and image.shape[2] == 1:
            gray = image[:, :, 0].copy()
        else:
            gray = image.copy()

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
            for eps_factor in (0.02, 0.03, 0.04, 0.05):
                approx = cv2.approxPolyDP(contour, eps_factor * peri, True)

                if len(approx) == 4 and cv2.isContourConvex(approx):
                    if area > best_area:
                        best_area = area
                        best_corners = approx.reshape(4, 2)
                    break  # Found quad for this contour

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
                [0.0, 0.0],
                [float(self.output_width - 1), 0.0],
                [float(self.output_width - 1), float(self.output_height - 1)],
                [0.0, float(self.output_height - 1)],
            ],
            dtype=np.float32,
        )

        matrix = cv2.getPerspectiveTransform(ordered.astype(np.float32), dst_pts)
        warped = cv2.warpPerspective(image, matrix, (self.output_width, self.output_height))

        # Convert to standard 3-channel RGB format
        if len(warped.shape) == 2:
            warped = cv2.cvtColor(warped, cv2.COLOR_GRAY2RGB)
        elif len(warped.shape) == 3 and warped.shape[2] == 1:
            warped = cv2.cvtColor(warped, cv2.COLOR_GRAY2RGB)
        elif len(warped.shape) == 3 and warped.shape[2] == 4:
            warped = cv2.cvtColor(warped, cv2.COLOR_BGRA2RGB)
        elif len(warped.shape) == 3 and warped.shape[2] == 3:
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
        # Sort cyclically around centroid to guarantee 4 unique vertices in order
        center = corners.mean(axis=0)
        angles = np.arctan2(corners[:, 1] - center[1], corners[:, 0] - center[0])
        order = np.argsort(angles)
        sorted_corners = corners[order]

        # Anchor starting at the top-left vertex (minimum sum of x + y)
        sums = sorted_corners.sum(axis=1)
        tl_idx = int(np.argmin(sums))
        ordered = np.roll(sorted_corners, -tl_idx, axis=0)

        return ordered.astype(np.float32)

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
        width_top = float(np.linalg.norm(corners[1] - corners[0]))
        width_bottom = float(np.linalg.norm(corners[2] - corners[3]))
        height_left = float(np.linalg.norm(corners[3] - corners[0]))
        height_right = float(np.linalg.norm(corners[2] - corners[1]))

        avg_w = (width_top + width_bottom) / 2.0
        avg_h = (height_left + height_right) / 2.0

        if avg_h > 0:
            aspect = avg_w / avg_h
            expected = 5.0 / 7.0  # Pokémon card aspect ratio (0.714)
            ratio_diff = abs(aspect - expected) / expected
            if ratio_diff > 0.5:
                score -= 0.2
            elif ratio_diff > 0.3:
                score -= 0.1

        # Penalty for very small card
        img_area = float(img_w * img_h)
        if img_area > 0 and (area / img_area) < 0.10:
            score -= 0.1

        return max(0.0, min(1.0, score))

