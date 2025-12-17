import torch
from torchvision import transforms, models
import torch.nn as nn
from PIL import Image
import os
import io

# Paths
MODEL_PATH = '../backend/model/card_model.pt'
USER_IMAGE_PATH = r'C:/Users/Sathvik S Rao/.gemini/antigravity/brain/1dc59cd5-8a73-4382-8614-ae2e45f81cf4/uploaded_image_0_1765983307726.jpg'

def debug_image():
    if not os.path.exists(MODEL_PATH):
        print("Model not found!")
        return
        
    if not os.path.exists(USER_IMAGE_PATH):
        print(f"User image not found at: {USER_IMAGE_PATH}")
        return

    # Load Model
    device = torch.device("cpu")
    checkpoint = torch.load(MODEL_PATH, map_location=device)
    classes = checkpoint['classes']
    num_classes = len(classes)
    
    model = models.resnet18(pretrained=False)
    num_ftrs = model.fc.in_features
    model.fc = nn.Linear(num_ftrs, num_classes)
    model.load_state_dict(checkpoint['model_state_dict'])
    model.eval()
    
    print(f"Model loaded. Classes: {len(classes)}")

    # Load & Transform Image
    transform = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
    ])
    
    try:
        image = Image.open(USER_IMAGE_PATH).convert('RGB')
        
        # Center crop (simulate what the phone might capture if focused)
        # width, height = image.size
        # new_dim = min(width, height)
        # left = (width - new_dim)/2
        # top = (height - new_dim)/2
        # right = (width + new_dim)/2
        # bottom = (height + new_dim)/2
        # image = image.crop((left, top, right, bottom))
        
        tensor = transform(image).unsqueeze(0)
        
        # Predict
        with torch.no_grad():
            outputs = model(tensor)
            probabilities = torch.nn.functional.softmax(outputs, dim=1)
            
            # Get Top 5
            top_prob, top_idx = torch.topk(probabilities, 5)
            
            print("\n--- PREDICTION RESULTS ---")
            for i in range(5):
                idx = top_idx[0][i].item()
                prob = top_prob[0][i].item()
                cls = classes[idx]
                print(f"Rank {i+1}: {cls:<30} Confidence: {prob*100:.2f}%")
                
    except Exception as e:
        print(f"Error processing image: {e}")

if __name__ == '__main__':
    debug_image()
