from pydantic import BaseModel
from typing import Optional

class ScanResponse(BaseModel):
    card_name: str
    variant: str
    confidence: float
    image_url: Optional[str] = None
    price_usd: float
    currency: str = "USD"
    
class ErrorResponse(BaseModel):
    detail: str
