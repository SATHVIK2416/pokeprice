#!/usr/bin/env python3
"""
train_convnext.py — Train a ConvNeXt V2 Tiny classifier on the synthetic
Pokémon card dataset.

Architecture:
    ConvNeXt V2 Tiny (28M params) from the `timm` library.
    - Input: 384×384 RGB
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
from pathlib import Path
from typing import Optional

import numpy as np
import timm
import torch
import torch.nn as nn
import torch.nn.functional as F
from torch.cuda.amp import GradScaler, autocast
from torch.optim import AdamW
from torch.optim.lr_scheduler import CosineAnnealingLR, LinearLR, SequentialLR
from torch.utils.data import DataLoader, Dataset, random_split
from torch.utils.tensorboard import SummaryWriter
from torchvision import transforms
from PIL import Image
from tqdm import tqdm

# ──────────────────────────────────────────────────────────────────────
# Configuration defaults
# ──────────────────────────────────────────────────────────────────────

DATA_DIR = Path(__file__).resolve().parent / "data_synthetic"
OUTPUT_DIR = Path(__file__).resolve().parent / "checkpoints"
LOG_DIR = Path(__file__).resolve().parent / "runs"

MODEL_NAME = "convnextv2_tiny"
IMAGE_SIZE = 384             # ConvNeXt V2 Tiny native size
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

class CardDataset(Dataset):
    """
    PyTorch Dataset for Pokémon card images organised as:
        data_synthetic/
            {class_name}/
                image_001.jpg
                image_002.jpg
                …
    """

    def __init__(self, root: Path, transform: Optional[transforms.Compose] = None):
        self.root = root
        self.transform = transform

        self.samples: list[tuple[Path, int]] = []
        self.classes: list[str] = []
        self.class_to_idx: dict[str, int] = {}

        self._discover()

    def _discover(self) -> None:
        """Walk the directory and build the class index."""
        class_dirs = sorted(
            d for d in self.root.iterdir() if d.is_dir() and not d.name.startswith(".")
        )
        if not class_dirs:
            raise RuntimeError(f"No class directories found in {self.root}")

        self.classes = [d.name for d in class_dirs]
        self.class_to_idx = {name: idx for idx, name in enumerate(self.classes)}

        for class_dir in class_dirs:
            class_idx = self.class_to_idx[class_dir.name]
            for img_path in sorted(class_dir.iterdir()):
                if img_path.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}:
                    self.samples.append((img_path, class_idx))

        logger.info("Dataset: %d classes, %d samples from %s",
                     len(self.classes), len(self.samples), self.root)

    def __len__(self) -> int:
        return len(self.samples)

    def __getitem__(self, idx: int) -> tuple[torch.Tensor, int]:
        img_path, label = self.samples[idx]
        image = Image.open(img_path).convert("RGB")

        if self.transform:
            image = self.transform(image)

        return image, label

    def get_class_weights(self) -> torch.Tensor:
        """Compute inverse-frequency class weights for imbalanced datasets."""
        counts = np.zeros(len(self.classes), dtype=np.int64)
        for _, label in self.samples:
            counts[label] += 1
        # Inverse frequency, capped
        weights = 1.0 / (counts + 1)
        weights = weights / weights.sum() * len(self.classes)
        return torch.tensor(weights, dtype=torch.float32)


# ──────────────────────────────────────────────────────────────────────
# Transforms
# ──────────────────────────────────────────────────────────────────────

def build_train_transform(image_size: int) -> transforms.Compose:
    """Training augmentations (on top of already-augmented synthetic data)."""
    return transforms.Compose(
        [
            transforms.RandomResizedCrop(image_size, scale=(0.8, 1.0)),
            transforms.RandomHorizontalFlip(p=0.5),
            transforms.ColorJitter(brightness=0.1, contrast=0.1, saturation=0.1, hue=0.02),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
        ]
    )


def build_val_transform(image_size: int) -> transforms.Compose:
    """Validation transforms — no augmentation, just resize + normalise."""
    return transforms.Compose(
        [
            transforms.Resize((image_size, image_size)),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
        ]
    )


# ──────────────────────────────────────────────────────────────────────
# Model builder
# ──────────────────────────────────────────────────────────────────────

def build_model(num_classes: int, pretrained: bool = True) -> nn.Module:
    """
    Build ConvNeXt V2 Tiny with a custom classification head.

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
    logger.info("Checkpoint saved → %s", path)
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
    logger.info("Final model saved → %s", path)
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
                        help="Path to synthetic dataset directory.")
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
    parser.add_argument("--seed", type=int, default=SEED,
                        help=f"Random seed (default: {SEED}).")
    args = parser.parse_args()

    # ── Reproducibility ────────────────────────────────────────────
    torch.manual_seed(args.seed)
    np.random.seed(args.seed)
    torch.backends.cudnn.benchmark = True  # optimise for fixed input size

    # ── Device ─────────────────────────────────────────────────────
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    logger.info("Using device: %s", device)
    if device.type == "cuda":
        logger.info("GPU: %s | VRAM: %.1f GB",
                     torch.cuda.get_device_name(0),
                     torch.cuda.get_device_properties(0).total_mem / 1e9)

    # ── Dataset & splits ──────────────────────────────────────────
    full_dataset = CardDataset(args.data_dir, transform=None)
    num_classes = len(full_dataset.classes)
    logger.info("Total classes: %d", num_classes)

    val_size = max(1, int(len(full_dataset) * args.val_split))
    train_size = len(full_dataset) - val_size

    generator = torch.Generator().manual_seed(args.seed)
    train_ds, val_ds = random_split(full_dataset, [train_size, val_size], generator=generator)

    # Reassign transforms (cannot pickle transforms in dataset split)
    train_ds.dataset.transform = build_train_transform(IMAGE_SIZE)   # type: ignore[union-attr]
    val_ds.dataset.transform = build_val_transform(IMAGE_SIZE)       # type: ignore[union-attr]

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
        ckpt = torch.load(args.resume, map_location=device)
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
            model, optimizer, scaler, epoch, full_dataset.classes,
            args.output_dir, "checkpoint_latest.pt",
        )

        # Save best
        if val_acc > best_acc:
            best_acc = val_acc
            save_checkpoint(
                model, optimizer, scaler, epoch, full_dataset.classes,
                args.output_dir, "checkpoint_best.pt",
            )
            logger.info("★ New best model! Accuracy: %.2f%%", best_acc)

    total_time = time.time() - total_start
    logger.info("Training complete in %.1f minutes. Best accuracy: %.2f%%",
                 total_time / 60, best_acc)

    # ── Final evaluation: Top-5 accuracy ──────────────────────────
    logger.info("Computing final Top-K accuracy on validation set …")
    topk = compute_topk_accuracy(model, val_loader, device, k=(1, 5))
    for k, acc in sorted(topk.items()):
        logger.info("  Top-%d accuracy: %.2f%%", k, acc)
        writer.add_scalar("val/top{}_accuracy".format(k), acc, args.epochs)

    # ── Save production model ─────────────────────────────────────
    save_final_model(model, full_dataset.classes, args.output_dir)

    writer.close()
    logger.info("All done. Checkpoints → %s | Logs → %s", args.output_dir, args.log_dir)


if __name__ == "__main__":
    main()
