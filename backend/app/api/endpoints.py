from fastapi import APIRouter, UploadFile, File, HTTPException
from app.services.model_service import model_service
from app.services.price_service import price_service
from app.models.schemas import ScanResponse

router = APIRouter()

@router.post("/scan", response_model=ScanResponse)
async def scan_card(file: UploadFile = File(...)):
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")
    
    try:
        # Read image content
        contents = await file.read()
        
        # Run inference
        card_name, confidence = model_service.predict(contents)
        
        # Get market price
        price = price_service.get_price(card_name)
        
        # Construct response
        # In a real scenario, we might upload the image to S3 here and return the URL
        image_url = None 
        
        return ScanResponse(
            card_name=card_name,
            variant="Unlimited", # Placeholder for variant detection
            confidence=confidence,
            image_url=image_url,
            price_usd=price,
            currency="USD"
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/health")
async def health_check():
    return {"status": "ok"}
