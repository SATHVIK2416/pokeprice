#!/usr/bin/env python3
"""
generate_synthetic_dataset.py — Convert clean card scans into realistic
"real-world" training images via heavy augmentation.

Pipeline (per card):
    1. Load clean digital scan.
    2. Apply random perspective warp (simulating tilted camera angle).
    3. Composite onto a randomly selected background (wood, playmat, carpet, etc.).
    4. Apply environmental effects: lighting glare, shadows, motion blur, ISO noise.
    5. Save as a new training sample with the same class label.

For each card class, generates N_VARIANTS augmented samples (default: 25).

Output structure:
    training/data_synthetic/
        {class_label}/
            {card_id}_v{00..N}.jpg

Usage:
    python generate_synthetic_dataset.py
    python generate_synthetic_dataset.py --variants 30 --resolution 384 --workers 4

Requirements:
    pip install albumentations opencv-python-headless pillow numpy tqdm
    (also requires the background images — see --backgrounds-dir)
"""

import argparse
import logging
import os
import random
import sys
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path
from typing import Optional

import albumentations as A
import cv2
import numpy as np
from PIL import Image
from tqdm import tqdm

# ──────────────────────────────────────────────────────────────────────
# Configuration
# ──────────────────────────────────────────────────────────────────────

DATA_DIR = Path(__file__).resolve().parent / "data"
OUTPUT_DIR = Path(__file__).resolve().parent / "data_synthetic"
DEFAULT_BACKGROUNDS_DIR = Path(__file__).resolve().parent / "backgrounds"
N_VARIANTS_DEFAULT = 25
TARGET_SIZE_DEFAULT = 384  # ConvNeXt V2 Tiny input resolution

# Pokémon card aspect ratio (standard: 2.5" × 3.5" = 5:7)
CARD_ASPECT_RATIO = 5.0 / 7.0

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)],
)
logger = logging.getLogger(__name__)


# ──────────────────────────────────────────────────────────────────────
# Background loading
# ──────────────────────────────────────────────────────────────────────

def load_backgrounds(backgrounds_dir: Path) -> list[np.ndarray]:
    """Load all background images from a directory into memory."""
    if not backgrounds_dir.exists():
        logger.warning(
            "Backgrounds directory not found: %s. Using solid-color fallbacks.",
            backgrounds_dir,
        )
        return _generate_fallback_backgrounds()

    exts = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}
    bg_files = sorted(
        p for p in backgrounds_dir.iterdir() if p.suffix.lower() in exts
    )

    if not bg_files:
        logger.warning("No background images found. Using solid-color fallbacks.")
        return _generate_fallback_backgrounds()

    backgrounds = []
    for fp in tqdm(bg_files, desc="Loading backgrounds", unit="img"):
        try:
            img = cv2.imdecode(np.fromfile(str(fp), dtype=np.uint8), cv2.IMREAD_UNCHANGED)
        except Exception:
            img = None
        if img is not None:
            img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
            backgrounds.append(img)

    logger.info("Loaded %d background images.", len(backgrounds))
    return backgrounds


def _generate_fallback_backgrounds() -> list[np.ndarray]:
    """Generate synthetic solid-color and gradient backgrounds."""
    backgrounds = []
    # Wood tones, playmat colours, carpet shades
    colours = [
        (139, 90, 43),   # saddle brown (wood)
        (160, 82, 45),   # sienna
        (205, 133, 63),  # peru
        (210, 180, 140), # tan (playmat)
        (70, 130, 180),  # steel blue (playmat)
        (60, 60, 60),    # dark grey (playmat)
        (34, 139, 34),   # forest green (playmat)
        (128, 0, 0),     # maroon
        (47, 79, 79),    # dark slate grey (carpet)
        (112, 128, 144), # slate grey
    ]
    for col in colours:
        bg = np.full((1024, 768, 3), col, dtype=np.uint8)
        # Add subtle noise for texture
        noise = np.random.randint(0, 20, bg.shape, dtype=np.uint8)
        bg = np.clip(bg.astype(np.int16) + noise - 10, 0, 255).astype(np.uint8)
        backgrounds.append(bg)
    logger.info("Generated %d fallback solid-colour backgrounds.", len(backgrounds))
    return backgrounds


# ──────────────────────────────────────────────────────────────────────
# Albumentations augmentation pipeline
# ──────────────────────────────────────────────────────────────────────

def build_card_transform(target_size: int) -> A.Compose:
    """
    Build the spatial augmentation pipeline for a single card image.

    This warps the card as if photographed from an angle, then adds
    photometric / environmental effects.
    """
    return A.Compose(
        [
            # ── Perspective warp (simulate tilted camera) ──────────
            A.Perspective(
                scale=(0.02, 0.08),   # subtle to moderate perspective shift
                keep_size=False,
                border_mode=cv2.BORDER_CONSTANT,
                fill=0,
                fit_output=True,
                p=0.9,
            ),
            # ── Slight rotation ────────────────────────────────────
            A.Rotate(
                limit=(-8, 8),
                border_mode=cv2.BORDER_CONSTANT,
                fill=0,
                p=0.8,
            ),
            # ── Scale jitter ───────────────────────────────────────
            A.Affine(
                scale=(0.85, 1.1),
                rotate=(-5, 5),
                shear=(-3, 3),
                border_mode=cv2.BORDER_CONSTANT,
                fill=0,
                p=0.7,
            ),
            # ── Crop / pad to fixed size ───────────────────────────
            A.RandomSizedCrop(
                min_max_height=(int(target_size * 0.75), target_size),
                size=(target_size, target_size),
                w2h_ratio=CARD_ASPECT_RATIO,
                p=1.0,
            ),
        ],
    )


def build_photometric_transform() -> A.Compose:
    """
    Build the photometric / environmental effect pipeline.

    These simulate real-world camera conditions: lighting changes,
    sensor noise, motion blur, and compression artifacts.
    """
    return A.Compose(
        [
            # ── Lighting & colour ──────────────────────────────────
            A.RandomBrightnessContrast(
                brightness_limit=0.25,
                contrast_limit=0.25,
                p=0.8,
            ),
            A.RandomGamma(gamma_limit=(80, 120), p=0.5),
            A.ColorJitter(
                brightness=0.15,
                contrast=0.15,
                saturation=0.15,
                hue=0.05,
                p=0.6,
            ),
            # ── Simulate glare / uneven lighting ──────────────────
            A.RandomSunFlare(
                flare_roi=(0, 0, 1, 0.5),
                angle_range=(0, 1),
                num_flare_circles_range=(1, 3),
                src_radius=200,
                src_color=(255, 255, 255),
                p=0.3,
            ),
            # ── Shadows / vignette ─────────────────────────────────
            A.RandomShadow(
                shadow_roi=(0, 0.3, 1, 0.7),
                num_shadows_limit=(1, 2),
                shadow_dimension=5,
                p=0.4,
            ),
            # ── Blur (motion / defocus) ────────────────────────────
            A.OneOf(
                [
                    A.MotionBlur(blur_limit=(3, 9), p=0.6),
                    A.GaussianBlur(blur_limit=(3, 7), p=0.4),
                ],
                p=0.35,
            ),
            # ── Sensor noise ───────────────────────────────────────
            A.GaussNoise(std_range=(0.1, 0.3), p=0.5),
            A.ISONoise(color_shift=(0.01, 0.05), intensity=(0.05, 0.25), p=0.4),
            # ── JPEG compression artifacts ─────────────────────────
            A.ImageCompression(quality_range=(50, 95), p=0.5),
            # ── Final resize to model input size ───────────────────
            A.Resize(TARGET_SIZE_DEFAULT, TARGET_SIZE_DEFAULT, p=1.0),
        ],
    )


# ──────────────────────────────────────────────────────────────────────
# Compositing (card on background)
# ──────────────────────────────────────────────────────────────────────

def composite_card_on_background(
    card_rgba: np.ndarray,
    background: np.ndarray,
    target_size: int,
) -> np.ndarray:
    """
    Place the warped card onto a random background with realistic blending.

    Args:
        card_rgba: RGBA card image (may have alpha from perspective warp padding).
        background: RGB background image.
        target_size: Final square output size.

    Returns:
        RGB image (target_size × target_size).
    """
    bg_h, bg_w = background.shape[:2]

    # Resize background to be larger than target for random placement
    if bg_h < target_size or bg_w < target_size:
        scale = max(target_size / bg_h, target_size / bg_w)
        new_h, new_w = int(bg_h * scale), int(bg_w * scale)
        background = cv2.resize(background, (new_w, new_h))
        bg_h, bg_w = new_h, new_w

    # Random crop background to target_size
    y_start = random.randint(0, bg_h - target_size)
    x_start = random.randint(0, bg_w - target_size)
    bg_crop = background[y_start : y_start + target_size, x_start : x_start + target_size].copy()

    # Resize card to fit within the cropped region
    card_h, card_w = card_rgba.shape[:2]
    card_scale = target_size / max(card_h, card_w) * random.uniform(0.65, 0.90)
    new_card_h = int(card_h * card_scale)
    new_card_w = int(card_w * card_scale)
    card_resized = cv2.resize(card_rgba, (new_card_w, new_card_h))

    # Random position for the card
    y_offset = random.randint(0, target_size - new_card_h)
    x_offset = random.randint(0, target_size - new_card_w)

    # Alpha blending
    if card_resized.shape[2] == 4:
        alpha = card_resized[:, :, 3:4] / 255.0
        rgb = card_resized[:, :, :3]
    else:
        alpha = np.ones((new_card_h, new_card_w, 1), dtype=np.float32)
        rgb = card_resized

    roi = bg_crop[y_offset : y_offset + new_card_h, x_offset : x_offset + new_card_w]
    blended = (rgb.astype(np.float32) * alpha + roi.astype(np.float32) * (1 - alpha)).astype(np.uint8)
    bg_crop[y_offset : y_offset + new_card_h, x_offset : x_offset + new_card_w] = blended

    return bg_crop


# ──────────────────────────────────────────────────────────────────────
# Per-card augmentation worker
# ──────────────────────────────────────────────────────────────────────

def _process_single_card(args: tuple) -> tuple[str, int]:
    """
    Generate N_VARIANTS synthetic training images for a single card.

    Args:
        args: (card_path, class_label, backgrounds, target_size, n_variants, output_dir)

    Returns:
        (class_label, num_generated)
    """
    card_path, class_label, backgrounds, target_size, n_variants, output_dir = args

    # Load card image
    try:
        card = cv2.imdecode(np.fromfile(str(card_path), dtype=np.uint8), cv2.IMREAD_UNCHANGED)
    except Exception:
        card = None
    if card is None:
        logger.warning("Cannot read %s — skipping", card_path)
        return (class_label, 0)

    if card.shape[2] == 3:
        # Add alpha channel if missing
        card = cv2.cvtColor(card, cv2.COLOR_RGB2RGBA)

    # Prepare transforms
    spatial_transform = build_card_transform(target_size)
    photo_transform = build_photometric_transform()

    # Output directory for this class
    class_dir = Path(output_dir) / class_label
    class_dir.mkdir(parents=True, exist_ok=True)

    card_stem = card_path.stem

    for variant_idx in range(n_variants):
        # Step 1: Spatial warp
        warped = spatial_transform(image=card)["image"]

        # Step 2: Composite on background
        bg = random.choice(backgrounds)
        composited = composite_card_on_background(warped, bg, target_size)

        # Step 3: Photometric / environmental effects
        final = photo_transform(image=composited)["image"]

        # Step 4: Save
        out_path = class_dir / f"{card_stem}_v{variant_idx:03d}.jpg"
        try:
            _, buf = cv2.imencode(".jpg", cv2.cvtColor(final, cv2.COLOR_RGB2BGR))
            buf.tofile(str(out_path))
        except Exception as exc:
            logger.error("Failed to write %s: %s", out_path, exc)

    return (class_label, n_variants)


# ──────────────────────────────────────────────────────────────────────
# Main
# ──────────────────────────────────────────────────────────────────────

def discover_card_images(data_dir: Path) -> dict[str, list[Path]]:
    """
    Walk the data directory and group card images by class label.

    Class label = parent directory name (e.g., "base1-4_Charizard").
    """
    class_map: dict[str, list[Path]] = {}
    exts = {".png", ".jpg", ".jpeg", ".webp"}

    for dirpath in sorted(data_dir.iterdir()):
        if not dirpath.is_dir():
            continue
        class_label = dirpath.name
        images = sorted(
            p for p in dirpath.iterdir()
            if p.suffix.lower() in exts and not p.name.startswith(".")
        )
        if images:
            class_map[class_label] = images

    logger.info("Found %d classes with %d total source images.",
                len(class_map), sum(len(v) for v in class_map.values()))
    return class_map


def main():
    parser = argparse.ArgumentParser(
        description="Generate synthetic training data from clean card scans",
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument(
        "--data-dir",
        type=Path,
        default=DATA_DIR,
        help="Directory containing clean card scans (class subdirectories).",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=OUTPUT_DIR,
        help="Directory for synthetic training output.",
    )
    parser.add_argument(
        "--backgrounds-dir",
        type=Path,
        default=DEFAULT_BACKGROUNDS_DIR,
        help="Directory containing background images (JPG/PNG).",
    )
    parser.add_argument(
        "--variants",
        type=int,
        default=N_VARIANTS_DEFAULT,
        help=f"Number of synthetic variants per card (default: {N_VARIANTS_DEFAULT}).",
    )
    parser.add_argument(
        "--resolution",
        type=int,
        default=TARGET_SIZE_DEFAULT,
        help=f"Target image resolution in pixels (default: {TARGET_SIZE_DEFAULT}).",
    )
    parser.add_argument(
        "--workers",
        type=int,
        default=os.cpu_count() or 4,
        help="Number of parallel worker processes.",
    )
    parser.add_argument(
        "--limit-classes",
        type=int,
        default=None,
        help="Limit to first N classes (for testing).",
    )
    args = parser.parse_args()

    # ── Load backgrounds ──────────────────────────────────────────
    backgrounds = load_backgrounds(args.backgrounds_dir)

    # ── Discover source images ────────────────────────────────────
    class_map = discover_card_images(args.data_dir)
    if args.limit_classes:
        class_map = dict(list(class_map.items())[: args.limit_classes])

    if not class_map:
        logger.error("No card images found in %s", args.data_dir)
        sys.exit(1)

    # ── Prepare worker tasks ──────────────────────────────────────
    tasks = []
    for class_label, card_paths in class_map.items():
        for card_path in card_paths:
            tasks.append((
                card_path,
                class_label,
                backgrounds,
                args.resolution,
                args.variants,
                str(args.output_dir),
            ))

    total_expected = len(tasks) * args.variants
    logger.info(
        "Starting generation: %d source images x %d variants = %d total samples",
        len(tasks),
        args.variants,
        total_expected,
    )

    # ── Process in parallel ───────────────────────────────────────
    generated = 0
    with ProcessPoolExecutor(max_workers=args.workers) as executor:
        futures = {executor.submit(_process_single_card, t): t for t in tasks}
        with tqdm(total=total_expected, desc="Generating variants", unit="img") as pbar:
            for future in as_completed(futures):
                class_label, count = future.result()
                generated += count
                pbar.update(count)

    logger.info("Done. Generated %d synthetic images in %s", generated, args.output_dir)

    # ── Print class stats ─────────────────────────────────────────
    class_counts = {}
    for class_dir in sorted(args.output_dir.iterdir()):
        if class_dir.is_dir():
            class_counts[class_dir.name] = len(list(class_dir.iterdir()))
    logger.info("Class distribution sample (first 10):")
    for i, (cls, cnt) in enumerate(sorted(class_counts.items())[:10]):
        logger.info("  %s -> %d images", cls, cnt)
    if len(class_counts) > 10:
        logger.info("  ... and %d more classes", len(class_counts) - 10)


if __name__ == "__main__":
    main()
