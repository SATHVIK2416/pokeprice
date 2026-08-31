"""
model.py — Standalone ConvNeXt V2 classification module.
"""

import io
import logging
import os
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
        try:
            checkpoint = torch.load(path, map_location=self.device, weights_only=False)
            self.classes = checkpoint.get("classes", [])
            self.num_classes = len(self.classes)

            # If checkpoint has classes, recreate backbone with correct output dimension
            if self.num_classes > 0:
                self.backbone = timm.create_model(
                    checkpoint.get("model_name", "convnextv2_tiny"),
                    pretrained=False,
                    num_classes=self.num_classes,
                )

            self.backbone.load_state_dict(checkpoint["model_state_dict"])
            logger.info("Model loaded successfully from %s with %d classes", path, self.num_classes)
        except Exception as exc:
            logger.error("Error loading model weights from %s: %s", path, exc)
            raise

    def predict(self, image_bytes: bytes) -> Tuple[str, float]:
        """
        Classify raw image bytes and return predicted class name and confidence.
        """
        try:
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
            logger.error("Inference Error: %s", exc)
            raise

