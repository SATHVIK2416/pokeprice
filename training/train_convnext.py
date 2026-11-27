#!/usr/bin/env python3
"""
train_convnext.py — Train a ConvNeXt V2 Atto classifier on the synthetic
Pokémon card dataset.

Architecture:
    ConvNeXt V2 Atto (3.7M params) from the `timm` library.
    - Input: 224×224 RGB
    - Head: Linear classifier with num_classes outputs
    - Loss: CrossEntropy with Label Smoothing (0.1)

Training configuration:
    - Optimizer: AdamW
    - LR Schedule: Cosine Annealing with linear warmup
    - Mixed Precision: AMP (FP16) via torch.cuda.amp
    - Batch size: configurable (default 32, tune for 12 GB VRAM)

Usage:
    python train_convnext.py
    python train_convnext.py --batch-size 64 --epochs 50 --lr 3e-4

Requirements:
    pip install torch torchvision timm tensorboard tqdm pillow
"""

import argparse
import logging
import os
import sys
import time
import random
from pathlib import Path
from typing import Optional

import cv2
import albumentations as A
import numpy as np
import timm
import torch
import torch.nn as nn
import torch.nn.functional as F
from torch.cuda.amp import GradScaler, autocast
from torch.optim import AdamW
from torch.optim.lr_scheduler import CosineAnnealingLR, LinearLR, SequentialLR
from torch.utils.data import DataLoader, Dataset
from torch.utils.tensorboard import SummaryWriter
from torchvision import transforms
from PIL import Image
from tqdm import tqdm

# ──────────────────────────────────────────────────────────────────────
# Configuration defaults
# ──────────────────────────────────────────────────────────────────────

DATA_DIR = Path(__file__).resolve().parent / "data"
DEFAULT_BACKGROUNDS_DIR = Path(__file__).resolve().parent / "backgrounds"
OUTPUT_DIR = Path(__file__).resolve().parent / "checkpoints"
LOG_DIR = Path(__file__).resolve().parent / "runs"

MODEL_NAME = "convnextv2_atto"
IMAGE_SIZE = 224             # ConvNeXt V2 Atto native size
BATCH_SIZE = 32
NUM_EPOCHS = 40
LEARNING_RATE = 3e-4
WEIGHT_DECAY = 0.05          # ConvNeXt paper default
LABEL_SMOOTHING = 0.1
WARMUP_EPOCHS = 3
NUM_WORKERS = 4
VAL_SPLIT = 0.1              # 10% validation
SEED = 42

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)],
)
logger = logging.getLogger(__name__)


# ──────────────────────────────────────────────────────────────────────
# Dataset
# ──────────────────────────────────────────────────────────────────────

# Pokémon card aspect ratio (standard: 2.5" × 3.5" = 5:7)
CARD_ASPECT_RATIO = 5.0 / 7.0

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
        noise = np.random.randint(0, 20, bg.shape, dtype=np.uint8)
        bg = np.clip(bg.astype(np.int16) + noise - 10, 0, 255).astype(np.uint8)
        backgrounds.append(bg)
    logger.info("Generated %d fallback solid-colour backgrounds.", len(backgrounds))
    return backgrounds


def build_card_transform(target_size: int) -> A.Compose:
    return A.Compose(
        [
            A.Perspective(
                scale=(0.02, 0.08),
                keep_size=False,
                border_mode=cv2.BORDER_CONSTANT,
                fill=0,
                fit_output=True,
                p=0.9,
            ),
            A.Rotate(
                limit=(-8, 8),
                border_mode=cv2.BORDER_CONSTANT,
                fill=0,
                p=0.8,
            ),
            A.Affine(
                scale=(0.85, 1.1),
                rotate=(-5, 5),
                shear=(-3, 3),
                border_mode=cv2.BORDER_CONSTANT,
                fill=0,
                p=0.7,
            ),
            A.RandomSizedCrop(
                min_max_height=(int(target_size * 0.75), target_size),
                size=(target_size, target_size),
                w2h_ratio=CARD_ASPECT_RATIO,
                p=1.0,
            ),
        ],
    )


def build_photometric_transform() -> A.Compose:
    return A.Compose(
        [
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
            A.RandomSunFlare(
                flare_roi=(0, 0, 1, 0.5),
                angle_range=(0, 1),
                num_flare_circles_range=(1, 3),
                src_radius=200,
                src_color=(255, 255, 255),
                p=0.3,
            ),
            A.RandomShadow(
                shadow_roi=(0, 0.3, 1, 0.7),
                num_shadows_limit=(1, 2),
                shadow_dimension=5,
                p=0.4,
            ),
            A.OneOf(
                [
                    A.MotionBlur(blur_limit=(3, 9), p=0.6),
                    A.GaussianBlur(blur_limit=(3, 7), p=0.4),
                ],
                p=0.35,
            ),
            A.GaussNoise(std_range=(0.1, 0.3), p=0.5),
            A.ISONoise(color_shift=(0.01, 0.05), intensity=(0.05, 0.25), p=0.4),
            A.ImageCompression(quality_range=(50, 95), p=0.5),
            A.Resize(384, 384, p=1.0),
        ],
    )


def composite_card_on_background(
    card_rgba: np.ndarray,
    background: np.ndarray,
    target_size: int,
) -> np.ndarray:
    bg_h, bg_w = background.shape[:2]

    if bg_h < target_size or bg_w < target_size:
        scale = max(target_size / bg_h, target_size / bg_w)
        new_h, new_w = int(bg_h * scale), int(bg_w * scale)
        background = cv2.resize(background, (new_w, new_h))
        bg_h, bg_w = new_h, new_w

    y_start = random.randint(0, bg_h - target_size)
    x_start = random.randint(0, bg_w - target_size)
    bg_crop = background[y_start : y_start + target_size, x_start : x_start + target_size].copy()

    card_h, card_w = card_rgba.shape[:2]
    card_scale = target_size / max(card_h, card_w) * random.uniform(0.65, 0.90)
    new_card_h = int(card_h * card_scale)
    new_card_w = int(card_w * card_scale)
    card_resized = cv2.resize(card_rgba, (new_card_w, new_card_h))

    y_offset = random.randint(0, target_size - new_card_h)
    x_offset = random.randint(0, target_size - new_card_w)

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


class CardDataset(Dataset):
    """
    Online-augmented PyTorch Dataset for Pokémon card images.
    Loads clean scans on-the-fly and applies realistic visual transforms.
    """

    def __init__(
        self,
        samples: list[tuple[Path, str]],
        classes: list[str],
        class_to_idx: dict[str, int],
        backgrounds: list[np.ndarray],
        target_size: int,
        is_train: bool = True,
    ):
        self.samples = samples
        self.classes = classes
        self.class_to_idx = class_to_idx
        self.backgrounds = backgrounds
        self.target_size = target_size
        self.is_train = is_train

        # Build Albumentations pipelines
        self.spatial_transform = build_card_transform(target_size)
        self.photo_transform = build_photometric_transform()

        self.pytorch_transform = transforms.Compose(
            [
                transforms.ToTensor(),
                transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
            ]
        )

    def __len__(self) -> int:
        return len(self.samples)

    def __getitem__(self, idx: int) -> tuple[torch.Tensor, int]:
        img_path, label = self.samples[idx]

        # Load clean card scan (handling Unicode names via numpy)
        try:
            card = cv2.imdecode(np.fromfile(str(img_path), dtype=np.uint8), cv2.IMREAD_UNCHANGED)
        except Exception:
            card = None

        if card is None:
            logger.warning("Failed to load image: %s", img_path)
            card = np.zeros((700, 500, 3), dtype=np.uint8)

        # Convert to BGR/RGBA to RGB/RGBA
        if card.shape[2] == 3:
            card = cv2.cvtColor(card, cv2.COLOR_BGR2RGBA)
        elif card.shape[2] == 4:
            card = cv2.cvtColor(card, cv2.COLOR_BGRA2RGBA)

        if self.is_train:
            # Step 1: Spatial perspective warp
            warped = self.spatial_transform(image=card)["image"]

            # Step 2: Crop a random background & overlay warped card
            bg = random.choice(self.backgrounds)
            composited = composite_card_on_background(warped, bg, self.target_size)

            # Step 3: Environmental / photometric effects
            final = self.photo_transform(image=composited)["image"]
        else:
            # Validation: deterministic overlay with proper background crop
            bg = self.backgrounds[idx % len(self.backgrounds)]
            h, w = card.shape[:2]
            
            # Simple centering with fixed scale
            card_scale = self.target_size / max(h, w) * 0.8
            new_h, new_w = int(h * card_scale), int(w * card_scale)
            card_resized = cv2.resize(card, (new_w, new_h))
            
            # Crop background to square (preserving aspect ratio) instead of stretching
            bg_h, bg_w = bg.shape[:2]
            if bg_h < self.target_size or bg_w < self.target_size:
                scale = max(self.target_size / bg_h, self.target_size / bg_w)
                bg = cv2.resize(bg, (int(bg_w * scale), int(bg_h * scale)))
                bg_h, bg_w = bg.shape[:2]
            y_start = (bg_h - self.target_size) // 2
            x_start = (bg_w - self.target_size) // 2
            bg_crop = bg[y_start : y_start + self.target_size, x_start : x_start + self.target_size].copy()
            y_offset = (self.target_size - new_h) // 2
            x_offset = (self.target_size - new_w) // 2

            if card_resized.shape[2] == 4:
                alpha = card_resized[:, :, 3:4] / 255.0
                rgb = card_resized[:, :, :3]
            else:
                alpha = np.ones((new_h, new_w, 1), dtype=np.float32)
                rgb = card_resized

            roi = bg_crop[y_offset : y_offset + new_h, x_offset : x_offset + new_w]
            blended = (rgb.astype(np.float32) * alpha + roi.astype(np.float32) * (1 - alpha)).astype(np.uint8)
            bg_crop[y_offset : y_offset + new_h, x_offset : x_offset + new_w] = blended
            final = bg_crop

        # Convert to tensor & normalize
        final_pil = Image.fromarray(final)
        tensor = self.pytorch_transform(final_pil)

        return tensor, self.class_to_idx[label]


# ──────────────────────────────────────────────────────────────────────
# Model builder
# ──────────────────────────────────────────────────────────────────────

def build_model(num_classes: int, pretrained: bool = True) -> nn.Module:
    """
    Build ConvNeXt V2 Atto with a custom classification head.

    Args:
        num_classes: Number of Pokémon card classes.
        pretrained: Load ImageNet-1K pretrained weights.

    Returns:
        nn.Module ready for training.
    """
    model = timm.create_model(
        MODEL_NAME,
        pretrained=pretrained,
        num_classes=num_classes,
    )
    logger.info(
        "Model: %s | Params: %.1fM | Classes: %d | Pretrained: %s",
        MODEL_NAME,
        sum(p.numel() for p in model.parameters()) / 1e6,
        num_classes,
        pretrained,
    )
    return model


# ──────────────────────────────────────────────────────────────────────
# Training & validation loops
# ──────────────────────────────────────────────────────────────────────

def train_one_epoch(
    model: nn.Module,
    loader: DataLoader,
    criterion: nn.Module,
    optimizer: torch.optim.Optimizer,
    scaler: GradScaler,
    device: torch.device,
    epoch: int,
    writer: SummaryWriter,
) -> float:
    """Run one training epoch. Returns average loss."""
    model.train()
    running_loss = 0.0

    pbar = tqdm(loader, desc=f"Epoch {epoch:3d} [train]", unit="batch", leave=False)
    for batch_idx, (images, labels) in enumerate(pbar):
        images = images.to(device, non_blocking=True)
        labels = labels.to(device, non_blocking=True)

        optimizer.zero_grad(set_to_none=True)

        with autocast():
            outputs = model(images)
            loss = criterion(outputs, labels)

        scaler.scale(loss).backward()
        scaler.step(optimizer)
        scaler.update()

        running_loss += loss.item()
        global_step = epoch * len(loader) + batch_idx
        writer.add_scalar("train/loss_step", loss.item(), global_step)

        pbar.set_postfix(loss=f"{loss.item():.4f}")

    avg_loss = running_loss / len(loader)
    writer.add_scalar("train/loss_epoch", avg_loss, epoch)
    return avg_loss


@torch.no_grad()
def validate(
    model: nn.Module,
    loader: DataLoader,
    criterion: nn.Module,
    device: torch.device,
    epoch: int,
    writer: SummaryWriter,
) -> tuple[float, float]:
    """Run validation. Returns (average_loss, accuracy)."""
    model.eval()
    running_loss = 0.0
    correct = 0
    total = 0

    pbar = tqdm(loader, desc=f"Epoch {epoch:3d} [val  ]", unit="batch", leave=False)
    for images, labels in pbar:
        images = images.to(device, non_blocking=True)
        labels = labels.to(device, non_blocking=True)

        with autocast():
            outputs = model(images)
            loss = criterion(outputs, labels)

        running_loss += loss.item()
        _, predicted = outputs.max(1)
        total += labels.size(0)
        correct += predicted.eq(labels).sum().item()

        pbar.set_postfix(acc=f"{100.0 * correct / total:.2f}%")

    avg_loss = running_loss / len(loader)
    accuracy = 100.0 * correct / total
    writer.add_scalar("val/loss", avg_loss, epoch)
    writer.add_scalar("val/accuracy", accuracy, epoch)
    return avg_loss, accuracy


# ──────────────────────────────────────────────────────────────────────
# Top-K accuracy (for logging beyond top-1)
# ──────────────────────────────────────────────────────────────────────

@torch.no_grad()
def compute_topk_accuracy(
    model: nn.Module,
    loader: DataLoader,
    device: torch.device,
    k: tuple[int, ...] = (1, 5),
) -> dict[int, float]:
    """Compute Top-K accuracy on the validation set."""
    model.eval()
    correct = {kk: 0 for kk in k}
    total = 0

    for images, labels in tqdm(loader, desc="Top-K eval", unit="batch", leave=False):
        images = images.to(device, non_blocking=True)
        labels = labels.to(device, non_blocking=True)

        with autocast():
            outputs = model(images)

        for kk in k:
            _, topk_idx = outputs.topk(kk, dim=1, largest=True, sorted=True)
            correct[kk] += sum(
                1 for i, lbl in enumerate(labels) if lbl in topk_idx[i]
            )

        total += labels.size(0)

    return {kk: 100.0 * correct[kk] / total for kk in k}


# ──────────────────────────────────────────────────────────────────────
# Checkpointing
# ──────────────────────────────────────────────────────────────────────

def save_checkpoint(
    model: nn.Module,
    optimizer: torch.optim.Optimizer,
    scaler: GradScaler,
    epoch: int,
    classes: list[str],
    checkpoint_dir: Path,
    filename: str = "checkpoint_latest.pt",
) -> Path:
    """Save a training checkpoint."""
    checkpoint_dir.mkdir(parents=True, exist_ok=True)
    path = checkpoint_dir / filename
    torch.save(
        {
            "epoch": epoch,
            "model_state_dict": model.state_dict(),
            "optimizer_state_dict": optimizer.state_dict(),
            "scaler_state_dict": scaler.state_dict(),
            "classes": classes,
            "model_name": MODEL_NAME,
            "image_size": IMAGE_SIZE,
        },
        path,
    )
    logger.info("Checkpoint saved -> %s", path)
    return path


def save_final_model(
    model: nn.Module,
    classes: list[str],
    checkpoint_dir: Path,
    filename: str = "card_model_final.pt",
) -> Path:
    """Save the final production-ready model."""
    checkpoint_dir.mkdir(parents=True, exist_ok=True)
    path = checkpoint_dir / filename
    torch.save(
        {
            "model_state_dict": model.state_dict(),
            "classes": classes,
            "model_name": MODEL_NAME,
            "image_size": IMAGE_SIZE,
        },
        path,
    )
    logger.info("Final model saved -> %s", path)
    return path


# ──────────────────────────────────────────────────────────────────────
# Main
# ──────────────────────────────────────────────────────────────────────

def main():
    parser = argparse.ArgumentParser(
        description="Train ConvNeXt V2 Tiny on Pokémon card dataset",
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument("--data-dir", type=Path, default=DATA_DIR,
                        help="Path to clean dataset directory.")
    parser.add_argument("--backgrounds-dir", type=Path, default=DEFAULT_BACKGROUNDS_DIR,
                        help="Path to background images directory.")
    parser.add_argument("--output-dir", type=Path, default=OUTPUT_DIR,
                        help="Directory to save checkpoints and final model.")
    parser.add_argument("--log-dir", type=Path, default=LOG_DIR,
                        help="TensorBoard log directory.")
    parser.add_argument("--batch-size", type=int, default=BATCH_SIZE,
                        help=f"Batch size (default: {BATCH_SIZE}).")
    parser.add_argument("--epochs", type=int, default=NUM_EPOCHS,
                        help=f"Number of epochs (default: {NUM_EPOCHS}).")
    parser.add_argument("--lr", type=float, default=LEARNING_RATE,
                        help=f"Peak learning rate (default: {LEARNING_RATE}).")
    parser.add_argument("--weight-decay", type=float, default=WEIGHT_DECAY,
                        help=f"Weight decay (default: {WEIGHT_DECAY}).")
    parser.add_argument("--label-smoothing", type=float, default=LABEL_SMOOTHING,
                        help=f"Label smoothing (default: {LABEL_SMOOTHING}).")
    parser.add_argument("--warmup-epochs", type=int, default=WARMUP_EPOCHS,
                        help=f"Linear warmup epochs (default: {WARMUP_EPOCHS}).")
    parser.add_argument("--workers", type=int, default=NUM_WORKERS,
                        help=f"DataLoader workers (default: {NUM_WORKERS}).")
    parser.add_argument("--val-split", type=float, default=VAL_SPLIT,
                        help=f"Validation split fraction (default: {VAL_SPLIT}).")
    parser.add_argument("--no-pretrained", action="store_true",
                        help="Train from scratch (no ImageNet pretraining).")
    parser.add_argument("--resume", type=Path, default=None,
                        help="Resume from a checkpoint file.")
    parser.add_argument("--limit-classes", type=int, default=None,
                        help="Limit to first N classes (for quick testing).")
    parser.add_argument("--seed", type=int, default=SEED,
                        help=f"Random seed (default: {SEED}).")
    args = parser.parse_args()

    # ── Reproducibility ────────────────────────────────────────────
    torch.manual_seed(args.seed)
    np.random.seed(args.seed)
    random.seed(args.seed)
    torch.backends.cudnn.benchmark = True  # optimise for fixed input size

    # ── Device ─────────────────────────────────────────────────────
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    logger.info("Using device: %s", device)
    if device.type == "cuda":
        logger.info("GPU: %s | VRAM: %.1f GB",
                     torch.cuda.get_device_name(0),
                     torch.cuda.get_device_properties(0).total_mem / 1e9)

    # ── Discover clean card scans and classes ─────────────────────
    logger.info("Discovering clean card scans from %s ...", args.data_dir)
    exts = {".png", ".jpg", ".jpeg", ".webp"}
    set_dirs = sorted(
        d for d in args.data_dir.iterdir() if d.is_dir() and not d.name.startswith(".")
    )
    
    card_samples = []
    for set_dir in set_dirs:
        set_id = set_dir.name.split("_")[0]
        for img_path in sorted(set_dir.iterdir()):
            if img_path.suffix.lower() in exts and not img_path.name.startswith("."):
                card_stem = img_path.stem
                class_label = f"{set_id}-{card_stem}"
                card_samples.append((img_path, class_label))
                
    # Sort and build class mapping
    classes = sorted(list(set(label for _, label in card_samples)))
    class_to_idx = {name: idx for idx, name in enumerate(classes)}
    num_classes = len(classes)
    logger.info("Discovered %d card classes with %d total images.", num_classes, len(card_samples))

    # ── Limit classes for quick testing ─────────────────────────────
    if args.limit_classes and args.limit_classes < num_classes:
        limited_classes = set(classes[: args.limit_classes])
        card_samples = [(p, l) for p, l in card_samples if l in limited_classes]
        classes = sorted(list(limited_classes))
        class_to_idx = {name: idx for idx, name in enumerate(classes)}
        num_classes = len(classes)
        logger.info("Limited to %d classes with %d total images.", num_classes, len(card_samples))

    # ── Split dataset ─────────────────────────────────────────────
    # Shuffle card list deterministically
    random.shuffle(card_samples)
    val_size = max(1, int(len(card_samples) * args.val_split))
    val_samples = card_samples[:val_size]
    train_samples = card_samples[val_size:]
    
    # ── Load backgrounds ──────────────────────────────────────────
    backgrounds = load_backgrounds(args.backgrounds_dir)

    # ── Create datasets ───────────────────────────────────────────
    train_ds = CardDataset(
        samples=train_samples,
        classes=classes,
        class_to_idx=class_to_idx,
        backgrounds=backgrounds,
        target_size=IMAGE_SIZE,
        is_train=True
    )
    val_ds = CardDataset(
        samples=val_samples,
        classes=classes,
        class_to_idx=class_to_idx,
        backgrounds=backgrounds,
        target_size=IMAGE_SIZE,
        is_train=False
    )

    train_loader = DataLoader(
        train_ds,
        batch_size=args.batch_size,
        shuffle=True,
        num_workers=args.workers,
        pin_memory=(device.type == "cuda"),
        drop_last=True,
    )
    val_loader = DataLoader(
        val_ds,
        batch_size=args.batch_size,
        shuffle=False,
        num_workers=args.workers,
        pin_memory=(device.type == "cuda"),
    )

    logger.info("Train batches: %d | Val batches: %d", len(train_loader), len(val_loader))

    # ── Model ─────────────────────────────────────────────────────
    model = build_model(num_classes, pretrained=not args.no_pretrained)
    model = model.to(device)

    # ── Loss ──────────────────────────────────────────────────────
    criterion = nn.CrossEntropyLoss(label_smoothing=args.label_smoothing)

    # ── Optimizer ─────────────────────────────────────────────────
    optimizer = AdamW(
        model.parameters(),
        lr=args.lr,
        weight_decay=args.weight_decay,
    )

    # ── LR Schedule: warmup → cosine decay ────────────────────────
    warmup_steps = args.warmup_epochs * len(train_loader)
    decay_steps = (args.epochs - args.warmup_epochs) * len(train_loader)
    scheduler_warmup = LinearLR(
        optimizer, start_factor=0.1, end_factor=1.0, total_iters=warmup_steps
    )
    scheduler_cosine = CosineAnnealingLR(optimizer, T_max=decay_steps)
    scheduler = SequentialLR(
        optimizer,
        schedulers=[scheduler_warmup, scheduler_cosine],
        milestones=[warmup_steps],
    )

    # ── Mixed precision ───────────────────────────────────────────
    scaler = GradScaler()

    # ── Resume if requested ───────────────────────────────────────
    start_epoch = 0
    if args.resume:
        logger.info("Resuming from checkpoint: %s", args.resume)
        try:
            ckpt = torch.load(args.resume, map_location=device, weights_only=True)
        except Exception as exc:
            raise RuntimeError("Resume checkpoint could not be loaded safely") from exc
        if not isinstance(ckpt, dict):
            raise ValueError("Resume checkpoint must be a dictionary")
        model.load_state_dict(ckpt["model_state_dict"])
        optimizer.load_state_dict(ckpt["optimizer_state_dict"])
        scaler.load_state_dict(ckpt["scaler_state_dict"])
        start_epoch = ckpt["epoch"] + 1
        logger.info("Resumed at epoch %d", start_epoch)

    # ── TensorBoard ───────────────────────────────────────────────
    writer = SummaryWriter(log_dir=args.log_dir)

    # ── Training loop ─────────────────────────────────────────────
    best_acc = 0.0
    total_start = time.time()

    for epoch in range(start_epoch, args.epochs):
        epoch_start = time.time()

        # Train
        train_loss = train_one_epoch(
            model, train_loader, criterion, optimizer, scaler, device, epoch, writer
        )

        # Validate
        val_loss, val_acc = validate(
            model, val_loader, criterion, device, epoch, writer
        )

        # Step LR (per-batch schedule)
        current_lr = optimizer.param_groups[0]["lr"]

        epoch_time = time.time() - epoch_start
        logger.info(
            "Epoch %3d/%d | Train Loss: %.4f | Val Loss: %.4f | Val Acc: %.2f%% | LR: %.2e | Time: %.1fs",
            epoch + 1, args.epochs, train_loss, val_loss, val_acc, current_lr, epoch_time,
        )

        # Save checkpoint
        save_checkpoint(
            model, optimizer, scaler, epoch, classes,
            args.output_dir, "checkpoint_latest.pt",
        )

        # Save best
        if val_acc > best_acc:
            best_acc = val_acc
            save_checkpoint(
                model, optimizer, scaler, epoch, classes,
                args.output_dir, "checkpoint_best.pt",
            )
            logger.info("* New best model! Accuracy: %.2f%%", best_acc)

    total_time = time.time() - total_start
    logger.info("Training complete in %.1f minutes. Best accuracy: %.2f%%",
                 total_time / 60, best_acc)

    # ── Final evaluation: Top-5 accuracy ──────────────────────────
    logger.info("Computing final Top-K accuracy on validation set...")
    topk = compute_topk_accuracy(model, val_loader, device, k=(1, 5))
    for k, acc in sorted(topk.items()):
        logger.info("  Top-%d accuracy: %.2f%%", k, acc)
        writer.add_scalar("val/top{}_accuracy".format(k), acc, args.epochs)

    # ── Save production model ─────────────────────────────────────
    save_final_model(model, classes, args.output_dir)

    writer.close()
    logger.info("All done. Checkpoints -> %s | Logs -> %s", args.output_dir, args.log_dir)


if __name__ == "__main__":
    main()
