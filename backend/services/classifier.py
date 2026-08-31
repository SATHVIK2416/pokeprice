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

import logging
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

        logger.info("Loading model from %s on %s …", self.model_path, self.device)

        # Lazy import timm — only needed when model is actually loaded
        try:
            import timm
        except ImportError:
            raise ImportError(
                "timm is required for model inference. Install with: pip install timm"
            )

        checkpoint = torch.load(
            self.model_path, map_location=self.device, weights_only=False
        )

        # Extract metadata
        self.classes = checkpoint.get("classes", [])
        self.image_size = checkpoint.get("image_size", 384)
        self.model_name = checkpoint.get("model_name", "convnextv2_tiny")

        if not self.classes:
            raise ValueError("Checkpoint does not contain 'classes' list")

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
        self.model.load_state_dict(checkpoint["model_state_dict"])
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

        # Convert numpy array to PIL if needed
        if isinstance(image, np.ndarray):
            if image.size == 0 or len(image.shape) < 2:
                raise ValueError("Image array is empty or has invalid dimensions")
            image = Image.fromarray(image)

        if not isinstance(image, Image.Image):
            raise TypeError(f"Expected PIL Image or numpy array, got {type(image)}")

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

