from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
import uvicorn
import random

import os
import io
from PIL import Image

# Import our model
# Note: we wrap in try-except in case torch/dependencies are missing in dev environment
try:
    from model.model import CardClassifier
    # Get absolute path to model file
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
    model_path = os.path.join(BASE_DIR, "model", "card_model.pt")
    
    model = CardClassifier(model_path=model_path)
    MODEL_AVAILABLE = True
except ImportError:
    MODEL_AVAILABLE = False
    print("Warning: Torch/Model dependencies missing. Running in Mock Mode.")

app = FastAPI(title="PokéPrice API")

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Schemas
class ScanResponse(BaseModel):
    card_name: str
    variant: str
    confidence: float
    price_usd: float
    currency: str = "USD"

# Mock Pricing Service
def get_mock_price(card_name):
    prices = {
        "Charizard": 350.0,
        "Pikachu": 50.0,
        "Blastoise": 420.0,
        "Mewtwo": 45.0,
    }
    return prices.get(card_name, random.uniform(10.0, 100.0))

@app.get("/")
def home():
    return {"message": "PokéPrice Inference API is Running"}

@app.post("/scan", response_model=ScanResponse)
async def scan_card(file: UploadFile = File(...)):
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")
    
    contents = await file.read()
    
    if MODEL_AVAILABLE: # Running real inference
        try:
            card_name, confidence = model.predict(contents)
            
            # Debug logging
            print(f"Prediction: {card_name} ({confidence:.4f})")
            
            # Get Top 3 for debugging context
            # Get Top 3 for debugging context (Safe Mode)
            try:
                with torch.no_grad():
                    img_tensor = model.transform(Image.open(io.BytesIO(contents)).convert('RGB')).unsqueeze(0).to(model.device)
                    outputs = model.backbone(img_tensor)
                    probs = torch.nn.functional.softmax(outputs, dim=1)
                    top3_prob, top3_idx = torch.topk(probs, 3)
                    
                    print("Top 3 Predictions:")
                    for i in range(3):
                        idx = top3_idx[0][i].item()
                        prob = top3_prob[0][i].item()
                        cls = model.classes[idx]
                        print(f"  {i+1}: {cls} ({prob:.4f})")
            except Exception as debug_err:
                print(f"Debug logging failed (non-fatal): {debug_err}")
                
        except Exception as e:
            print(f"Prediction Error: {e}")
            raise HTTPException(status_code=500, detail=str(e))
    else:
        # Mock Inference
        mock_classes = ["Charizard", "Pikachu", "Blastoise", "Mewtwo"]
        card_name = random.choice(mock_classes)
        confidence = random.uniform(0.85, 0.99)
    
    # Parse clean name from folder structure (e.g. "base1-4_Charizard" -> "Charizard")
    clean_name = card_name.split('_')[-1] if '_' in card_name else card_name
    
    price = get_mock_price(clean_name)
    
    return ScanResponse(
        card_name=clean_name,
        variant="Unlimited",
        confidence=confidence,
        price_usd=round(price, 2)
    )

if __name__ == "__main__":
    uvicorn.run("app:app", host="0.0.0.0", port=8000, reload=True)
