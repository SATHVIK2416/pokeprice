"""
model.py — Standalone ConvNeXt V2 classification module.
"""

import hashlib
import io
import logging
import os
import re
import secrets
from pathlib import Path
from typing import Optional, Tuple

import timm
import torch
import torch.nn as nn
from PIL import Image
from torchvision import transforms

logger = logging.getLogger(__name__)


class CardClassifier(nn.Module):
    """
    Standalone PyTorch nn.Module wrapper for ConvNeXt V2 Pokémon card classification.
    """

    MEAN = (0.485, 0.456, 0.406)
    STD = (0.229, 0.224, 0.225)
    MAX_INPUT_BYTES = 10 * 1024 * 1024
    MAX_INPUT_PIXELS = 25_000_000

    def __init__(
        self,
        num_classes: Optional[int] = None,
        model_path: Optional[str] = None,
    ):
        super().__init__()
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.num_classes = num_classes
        self.classes: list[str] = []

        if num_classes:
            self.backbone = timm.create_model(
                "convnextv2_tiny", pretrained=False, num_classes=num_classes
            )
        else:
            self.backbone = timm.create_model("convnextv2_tiny", pretrained=False)

        if model_path and os.path.exists(model_path):
            self._load_weights(model_path)
        else:
            raise FileNotFoundError(f"Model file not found at {model_path}")

        self.to(self.device)
        self.eval()

        self.transform = transforms.Compose(
            [
                transforms.Resize((224, 224)),
                transforms.ToTensor(),
                transforms.Normalize(mean=self.MEAN, std=self.STD),
            ]
        )

    def _load_weights(self, path: str) -> None:
        """Load checkpoint weights and configure classification head."""
        checkpoint_path = Path(path)
        sidecar = checkpoint_path.with_suffix(checkpoint_path.suffix + ".sha256")
        expected = None
        if sidecar.exists():
            try:
                parts = sidecar.read_text(encoding="utf-8").split()
            except OSError as exc:
                raise ValueError("Checkpoint checksum could not be read") from exc
            if not parts or not re.fullmatch(r"[0-9a-fA-F]{64}", parts[0]):
                raise ValueError("Checkpoint checksum is not a SHA-256 digest")
            expected = parts[0]
        digest = hashlib.sha256()
        with checkpoint_path.open("rb") as checkpoint_file:
            for chunk in iter(lambda: checkpoint_file.read(1024 * 1024), b""):
                digest.update(chunk)
        if expected is not None and not secrets.compare_digest(digest.hexdigest(), expected.lower()):
            raise ValueError(f"Checkpoint checksum mismatch for {path}")

        try:
            checkpoint = torch.load(path, map_location=self.device, weights_only=True)
        except Exception as exc:
            raise RuntimeError("Checkpoint could not be loaded safely") from exc
        if not isinstance(checkpoint, dict):
            raise ValueError("Checkpoint must be a dictionary")
        self.classes = checkpoint.get("classes", [])
        if (
            not isinstance(self.classes, list)
            or not self.classes
            or len(self.classes) > 20000
            or not all(
                isinstance(value, str)
                and 0 < len(value) <= 255
                and not any(ord(char) < 32 or ord(char) == 127 for char in value)
                for value in self.classes
            )
        ):
            raise ValueError("Checkpoint contains an invalid class list")
        self.num_classes = len(self.classes)
        state_dict = checkpoint.get("model_state_dict")
        if not isinstance(state_dict, dict) or not state_dict:
            raise ValueError("Checkpoint does not contain model weights")

        if self.num_classes > 0:
            model_name = checkpoint.get("model_name", "convnextv2_tiny")
            if model_name not in {"convnextv2_atto", "convnextv2_tiny", "convnextv2_base", "convnextv2_large"}:
                raise ValueError("Checkpoint contains an unsupported model name")
            self.backbone = timm.create_model(
                model_name,
                pretrained=False,
                num_classes=self.num_classes,
            )

        self.backbone.load_state_dict(state_dict)
        logger.info("Model loaded successfully from %s with %d classes", path, self.num_classes)

    def predict(self, image_bytes: bytes) -> Tuple[str, float]:
        """
        Classify raw image bytes and return predicted class name and confidence.
        """
        try:
            if not isinstance(image_bytes, (bytes, bytearray)) or not image_bytes:
                raise ValueError("Image data is empty")
            if len(image_bytes) > self.MAX_INPUT_BYTES:
                raise ValueError("Image data is too large")
            with Image.open(io.BytesIO(image_bytes)) as probe:
                width, height = probe.size
                if width <= 0 or height <= 0 or width * height > self.MAX_INPUT_PIXELS:
                    raise ValueError("Image dimensions exceed the safety limit")
                probe.verify()
            image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
            tensor = self.transform(image).unsqueeze(0).to(self.device)

            with torch.no_grad():
                outputs = self.backbone(tensor)
                probabilities = torch.nn.functional.softmax(outputs, dim=1)
                confidence, predicted_idx = torch.max(probabilities, 1)

                predicted_class = (
                    self.classes[predicted_idx.item()]
                    if self.classes
                    else "Unknown"
                )
                return predicted_class, confidence.item()
        except Exception as exc:
            logger.error("Inference failed: %s", type(exc).__name__)
            raise

