import torch
import torch.nn as nn
from torchvision import transforms, models
from PIL import Image
import io
import os

class CardClassifier(nn.Module):
    def __init__(self, num_classes=None, model_path=None):
        super(CardClassifier, self).__init__()
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        
        # Load ResNet18 backbone
        self.backbone = models.resnet18(pretrained=False)
        self.num_classes = num_classes
        self.classes = []
        
        if model_path and os.path.exists(model_path):
            self._load_weights(model_path)
        else:
            # Fallback/Mock initialization if no model found
            print("Warning: Model file not found. Initializing specific mock/empty model.")
            # Initialize with arbitrary classes for demo if needed
            self.classes = ["Charizard", "Pikachu", "Blastoise", "Mewtwo", "Rayquaza"]
            num_ftrs = self.backbone.fc.in_features
            self.backbone.fc = nn.Linear(num_ftrs, len(self.classes))
        
        self.to(self.device)
        self.eval()

        self.transform = transforms.Compose([
            transforms.Resize((224, 224)),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
        ])

    def _load_weights(self, path):
        try:
            checkpoint = torch.load(path, map_location=self.device)
            self.classes = checkpoint.get('classes', [])
            self.num_classes = len(self.classes)
            
            # Recreate head with correct number of classes
            num_ftrs = self.backbone.fc.in_features
            self.backbone.fc = nn.Linear(num_ftrs, self.num_classes)
            
            self.backbone.load_state_dict(checkpoint['model_state_dict'])
            print(f"Model loaded successfully from {path}")
        except Exception as e:
            print(f"Error loading weights: {e}")

    def predict(self, image_bytes):
        try:
            image = Image.open(io.BytesIO(image_bytes)).convert('RGB')
            tensor = self.transform(image).unsqueeze(0).to(self.device)
            
            with torch.no_grad():
                outputs = self.backbone(tensor)
                probabilities = torch.nn.functional.softmax(outputs, dim=1)
                confidence, predicted_idx = torch.max(probabilities, 1)
                
                predicted_class = self.classes[predicted_idx.item()] if self.classes else "Unknown"
                return predicted_class, confidence.item()
        except Exception as e:
            print(f"Inference Error: {e}")
            raise e
