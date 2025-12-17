from typing import List
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "PokéPrice API"
    API_V1_STR: str = "/api/v1"
    
    # CORS Configuration - Allow all origins for development
    BACKEND_CORS_ORIGINS: List[str] = ["*"]
    
    # Model Configuration
    MODEL_PATH: str = "model.pth"
    CONFIDENCE_THRESHOLD: float = 0.5
    
    class Config:
        case_sensitive = True

settings = Settings()
