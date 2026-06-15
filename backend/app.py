from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
import uvicorn
import random

import os
import io
from PIL import Image

import torch
import requests
from model.model import CardClassifier

# --- Auth System Imports ---
from database import engine, Base
from routes import auth_router

# Get absolute path to model file
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
model_path = os.path.join(BASE_DIR, "model", "card_model.pt")

model = CardClassifier(model_path=model_path)

app = FastAPI(title="PokéPrice API")

# --- Create all database tables on startup ---
@app.on_event("startup")
def on_startup():
    Base.metadata.create_all(bind=engine)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Include Auth Router ---
app.include_router(auth_router)

# Schemas
class ScanResponse(BaseModel):
    card_name: str
    variant: str
    confidence: float
    price_usd: float
    currency: str = "USD"

# Pricing Service
def get_price(card_name):
    try:
        response = requests.get(f"https://api.pokemontcg.io/v2/cards?q=name:\"{card_name}\"")
        if response.status_code == 200:
            data = response.json().get('data', [])
            if data and 'tcgplayer' in data[0] and 'prices' in data[0]['tcgplayer']:
                prices = data[0]['tcgplayer']['prices']
                if 'holofoil' in prices:
                    return prices['holofoil'].get('market', 0.0)
                elif 'normal' in prices:
                    return prices['normal'].get('market', 0.0)
    except Exception as e:
        print(f"Pricing API Error: {e}")
    return 0.0

@app.get("/")
def home():
    return {"message": "PokéPrice Inference API is Running"}

@app.post("/scan", response_model=ScanResponse)
async def scan_card(file: UploadFile = File(...)):
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")
    
    contents = await file.read()
    
    try:
        card_name, confidence = model.predict(contents)
        
        # Debug logging
        print(f"Prediction: {card_name} ({confidence:.4f})")
        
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

    # Parse clean name from folder structure (e.g. "base1-4_Charizard" -> "Charizard")
    clean_name = card_name.split('_')[-1] if '_' in card_name else card_name
    
    price = get_price(clean_name)
    
    return ScanResponse(
        card_name=clean_name,
        variant="Unlimited",
        confidence=confidence,
        price_usd=round(price, 2)
    )

if __name__ == "__main__":
    uvicorn.run("app:app", host="0.0.0.0", port=8000, reload=True)