"""Authentication routes."""
from fastapi import APIRouter, Depends
from models.user import User
from schemas.auth import UserResponse
from middleware.auth import get_current_user

router = APIRouter(prefix="/auth", tags=["Authentication"])

# ─────────────────────────────────────────────
# GET /auth/me  — Get current user profile (Backend DB Profile)
# ─────────────────────────────────────────────
@router.get("/me", response_model=UserResponse)
def get_profile(current_user: User = Depends(get_current_user)):
    """Return the authenticated user's backend profile."""
    return UserResponse.model_validate(current_user)
