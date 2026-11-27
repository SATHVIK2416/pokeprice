"""
classifier.py — ConvNeXt V2 inference service.

Loads the trained PyTorch model and provides classification for flattened
card images. Returns top-K predictions with confidence scores.

Model format: torch.save checkpoint containing:
    - model_state_dict
    - classes (list[str])
    - model_name (str)
    - image_size (int)
"""

import hashlib
import logging
import os
import re
import secrets
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Optional, Union

import numpy as np
import torch
import torch.nn.functional as F
from PIL import Image
from torchvision import transforms

logger = logging.getLogger(__name__)


@dataclass(slots=True)
class Prediction:
    """Single class prediction."""

    class_name: str
    confidence: float
    rank: int

    def __repr__(self) -> str:
        return f"Prediction({self.class_name!r}, {self.confidence:.4f}, rank={self.rank})"


class ClassificationResult:
    """Top-K classification output."""

    def __init__(self, predictions: list[Prediction]):
        self.predictions: list[Prediction] = sorted(
            predictions, key=lambda p: p.confidence, reverse=True
        )
        self.top: Optional[Prediction] = self.predictions[0] if self.predictions else None

    @property
    def top_class(self) -> Optional[str]:
        return self.top.class_name if self.top else None

    @property
    def top_confidence(self) -> float:
        return self.top.confidence if self.top else 0.0

    def to_dict(self, k: int = 5) -> list[dict[str, Any]]:
        return [
            {
                "rank": p.rank,
                "class": p.class_name,
                "confidence": round(p.confidence, 4),
            }
            for p in self.predictions[:k]
        ]


class CardClassifier:
    """
    ConvNeXt V2 Atto inference wrapper for Pokémon card classification.

    Usage:
        classifier = CardClassifier(model_path="model/card_model_final.pt")
        result = classifier.classify(pil_image, top_k=5)
    """

    # Default normalization (ImageNet stats, same as training)
    MEAN = (0.485, 0.456, 0.406)
    STD = (0.229, 0.224, 0.225)
    ALLOWED_MODEL_NAMES = frozenset(
        {"convnextv2_atto", "convnextv2_tiny", "convnextv2_base", "convnextv2_large"}
    )
    MAX_CLASSES = 20000
    MAX_INPUT_PIXELS = 25_000_000

    def __init__(
        self,
        model_path: Union[str, Path],
        device: Optional[str] = None,
        half_precision: bool = True,
    ):
        """
        Args:
            model_path: Path to the .pt checkpoint file.
            device: 'cuda', 'cpu', or None (auto-detect).
            half_precision: Use FP16 on CUDA for faster inference.
        """
        self.model_path = Path(model_path)
        self.device = device or ("cuda" if torch.cuda.is_available() else "cpu")
        self.half_precision = half_precision and self.device == "cuda"

        self.model: Optional[torch.nn.Module] = None
        self.classes: list[str] = []
        self.image_size: int = 224
        self.model_name: str = "convnextv2_atto"
        self.transform: Optional[transforms.Compose] = None

        self._load_model()

    def _load_model(self) -> None:
        """Load model weights and build the inference pipeline."""
        if not self.model_path.exists():
            raise FileNotFoundError(f"Model file not found: {self.model_path}")

        # Restrict checkpoint to owner-only perms where possible (defense in depth).
        try:
            if os.name != "nt":
                mode = self.model_path.stat().st_mode & 0o777
                if mode & 0o077:
                    logger.warning(
                        "Model checkpoint %s has group/other permissions %o; "
                        "consider chmod 600.",
                        self.model_path, mode,
                    )
        except OSError:
            pass

        self._verify_checkpoint_signature()

        logger.info("Loading model from %s on %s …", self.model_path, self.device)

        # Lazy import timm — only needed when model is actually loaded
        try:
            import timm
        except ImportError:
            raise ImportError(
                "timm is required for model inference. Install with: pip install timm"
            )

        checkpoint = self._safe_torch_load(self.model_path)

        if not isinstance(checkpoint, dict):
            raise ValueError("Checkpoint must be a dictionary")

        classes = checkpoint.get("classes")
        image_size = checkpoint.get("image_size", 384)
        model_name = checkpoint.get("model_name", "convnextv2_tiny")
        state_dict = checkpoint.get("model_state_dict")

        if (
            not isinstance(classes, list)
            or not 1 <= len(classes) <= self.MAX_CLASSES
            or not all(
                isinstance(value, str)
                and 0 < len(value) <= 255
                and not any(ord(char) < 32 or ord(char) == 127 for char in value)
                for value in classes
            )
        ):
            raise ValueError("Checkpoint contains an invalid class list")
        if isinstance(image_size, bool) or not isinstance(image_size, int) or not 32 <= image_size <= 2048:
            raise ValueError("Checkpoint contains an invalid image size")
        if not isinstance(model_name, str) or model_name not in self.ALLOWED_MODEL_NAMES:
            raise ValueError("Checkpoint contains an unsupported model name")
        if not isinstance(state_dict, dict) or not state_dict:
            raise ValueError("Checkpoint does not contain model weights")

        self.classes = list(classes)
        self.image_size = image_size
        self.model_name = model_name

        num_classes = len(self.classes)
        logger.info(
            "Model: %s | Image size: %d | Classes: %d",
            self.model_name,
            self.image_size,
            num_classes,
        )

        # Build model
        self.model = timm.create_model(
            self.model_name,
            pretrained=False,
            num_classes=num_classes,
        )
        self.model.load_state_dict(state_dict)
        self.model.to(self.device)
        self.model.eval()

        if self.half_precision:
            self.model = self.model.half()
            logger.info("FP16 mode enabled.")

        # Build transform
        self.transform = transforms.Compose(
            [
                transforms.Resize((self.image_size, self.image_size)),
                transforms.ToTensor(),
                transforms.Normalize(mean=self.MEAN, std=self.STD),
            ]
        )

        logger.info("Model loaded. %d classes, ready for inference.", num_classes)

    def _verify_checkpoint_signature(self) -> None:
        """Verify the trusted SHA-256 digest for the checkpoint."""
        from config import get_settings

        settings = get_settings()
        expected = settings.MODEL_SHA256.strip()
        production = settings.is_production()

        sidecar = self.model_path.with_suffix(self.model_path.suffix + ".sha256")
        if not expected:
            if sidecar.exists():
                try:
                    parts = sidecar.read_text(encoding="utf-8").split()
                except OSError as exc:
                    raise ValueError("Checkpoint checksum could not be read") from exc
                if not parts:
                    raise ValueError("Checkpoint checksum is empty")
                expected = parts[0]
            elif production:
                raise ValueError("A trusted production checkpoint checksum is required")
            else:
                logger.warning(
                    "No trusted checksum configured for %s", self.model_path
                )
                return

        if not re.fullmatch(r"[0-9a-fA-F]{64}", expected):
            raise ValueError("Checkpoint checksum is not a SHA-256 digest")

        digest = hashlib.sha256()
        with self.model_path.open("rb") as checkpoint_file:
            for chunk in iter(lambda: checkpoint_file.read(1024 * 1024), b""):
                digest.update(chunk)
        if not secrets.compare_digest(digest.hexdigest(), expected.lower()):
            raise ValueError("Checkpoint checksum mismatch")
        logger.info("Checkpoint SHA256 verified.")

    @staticmethod
    def _safe_torch_load(path: Path) -> dict:
        """Load a checkpoint with the restricted unpickler."""
        try:
            checkpoint = torch.load(path, map_location="cpu", weights_only=True)
        except Exception as exc:
            logger.error("Safe checkpoint load failed: %s", type(exc).__name__)
            raise RuntimeError("Checkpoint could not be loaded safely") from exc
        if not isinstance(checkpoint, dict):
            raise ValueError("Checkpoint must be a dictionary")
        return checkpoint

    @torch.no_grad()
    def classify(
        self,
        image: Union[Image.Image, np.ndarray],
        top_k: int = 5,
    ) -> ClassificationResult:
        """
        Classify a card image.

        Args:
            image: PIL Image or numpy array (H×W×C, RGB).
            top_k: Number of top predictions to return.

        Returns:
            ClassificationResult with top-K predictions.
        """
        if self.model is None or self.transform is None:
            raise RuntimeError("Model is not loaded.")
        if isinstance(top_k, bool) or not isinstance(top_k, int) or not 1 <= top_k <= 100:
            raise ValueError("top_k must be between 1 and 100")

        # Convert numpy array to PIL if needed
        if isinstance(image, np.ndarray):
            if image.size == 0 or len(image.shape) < 2:
                raise ValueError("Image array is empty or has invalid dimensions")
            image = Image.fromarray(image)

        if not isinstance(image, Image.Image):
            raise TypeError(f"Expected PIL Image or numpy array, got {type(image)}")
        if image.width <= 0 or image.height <= 0 or image.width * image.height > self.MAX_INPUT_PIXELS:
            raise ValueError("Image dimensions exceed the safety limit")

        # Preprocess
        tensor = self.transform(image).unsqueeze(0).to(self.device)

        if self.half_precision:
            tensor = tensor.half()

        # Inference
        outputs = self.model(tensor)
        probs = F.softmax(outputs, dim=1)

        k = min(top_k, len(self.classes))
        topk_probs, topk_indices = torch.topk(probs, k, dim=1)

        predictions = []
        for i in range(topk_indices.size(1)):
            idx = topk_indices[0, i].item()
            prob = topk_probs[0, i].item()
            predictions.append(
                Prediction(
                    class_name=self.classes[idx],
                    confidence=prob,
                    rank=i + 1,
                )
            )

        return ClassificationResult(predictions)

    @property
    def is_loaded(self) -> bool:
        return self.model is not None and len(self.classes) > 0

