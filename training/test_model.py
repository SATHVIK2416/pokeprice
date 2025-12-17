import torch
from torchvision import transforms, models
import torch.nn as nn
from PIL import Image
import os
import random

MODEL_PATH = '../backend/model/card_model.pt'
DATA_DIR = 'data'

def test_model():
    if not os.path.exists(MODEL_PATH):
        print(f"Model not found at {MODEL_PATH}")
        return

    # Load Model structure (Same as in app.py/model.py)
    device = torch.device("cpu") # Test on CPU
    checkpoint = torch.load(MODEL_PATH, map_location=device)
    classes = checkpoint['classes']
    num_classes = len(classes)
    
    model = models.resnet18(pretrained=False)
    num_ftrs = model.fc.in_features
    model.fc = nn.Linear(num_ftrs, num_classes)
    model.load_state_dict(checkpoint['model_state_dict'])
    model.eval()
    
    print(f"Model loaded. Classes: {len(classes)}")
    
    # Pick a random image
    class_name = random.choice(classes)
    class_dir = os.path.join(DATA_DIR, class_name)
    images = [f for f in os.listdir(class_dir) if f.endswith('.png')]
    if not images:
        print("No images found to test.")
        return
        
    img_name = random.choice(images)
    img_path = os.path.join(class_dir, img_name)
    print(f"Testing on image: {img_path}")
    
    # Transform
    transform = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
    ])
    
    image = Image.open(img_path).convert('RGB')
    tensor = transform(image).unsqueeze(0)
    
    # Predict
    with torch.no_grad():
        outputs = model(tensor)
        probabilities = torch.nn.functional.softmax(outputs, dim=1)
        confidence, predicted_idx = torch.max(probabilities, 1)
        predicted_class = classes[predicted_idx.item()]
        
    print(f"True Class: {class_name}")
    print(f"Predicted:  {predicted_class}")
    print(f"Confidence: {confidence.item():.4f}")
    
    if predicted_class == class_name:
        print("SUCCESS: Prediction matches!")
    else:
        print("FAILURE: Prediction mismatch.")

if __name__ == '__main__':
    test_model()
