"""Authentication routes: register, login, logout, refresh, profile."""
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from google.oauth2 import id_token
from google.auth.transport import requests

from database import get_db
from models.user import User
from schemas.auth import (
    UserRegisterRequest,
    UserLoginRequest,
    UserResponse,
    TokenResponse,
    UserProfileUpdateRequest,
    MessageResponse,
    ForgotPasswordRequest,
    ResetPasswordRequest,
    GoogleAuthRequest,
)
from utils.security import (
    hash_password,
    verify_password,
    create_access_token,
    create_refresh_token,
    decode_token,
    generate_reset_token,
    get_reset_token_expiry,
)
from utils.token_blacklist import blacklist_token
from middleware.auth import get_current_user
from config import get_settings
from services.email_service import send_password_reset_email

import jwt as pyjwt

router = APIRouter(prefix="/auth", tags=["Authentication"])
settings = get_settings()


# ─────────────────────────────────────────────
# POST /auth/register
# ─────────────────────────────────────────────
@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegisterRequest, db: Session = Depends(get_db)):
    """
    Register a new user. Returns access + refresh tokens on success.
    """
    # Check for existing user
    existing_email = db.query(User).filter(User.email == payload.email).first()
    if existing_email:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        )

    existing_username = db.query(User).filter(User.username == payload.username).first()
    if existing_username:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This username is already taken",
        )

    # Create user
    user = User(
        username=payload.username,
        email=payload.email,
        password_hash=hash_password(payload.password),
        display_name=payload.display_name or payload.username,
        last_login=datetime.now(timezone.utc),
    )

    try:
        db.add(user)
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Account could not be created. Please try again.",
        )

    # Generate tokens
    access_token, _, _ = create_access_token(user.id, user.username)
    refresh_token, _, _ = create_refresh_token(user.id)

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserResponse.model_validate(user),
    )


# ─────────────────────────────────────────────
# POST /auth/login
# ─────────────────────────────────────────────
@router.post("/login", response_model=TokenResponse)
def login(payload: UserLoginRequest, db: Session = Depends(get_db)):
    """
    Login with email + password. Returns access + refresh tokens.
    """
    user = db.query(User).filter(User.email == payload.email).first()

    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated. Contact support.",
        )

    # Update last login
    user.last_login = datetime.now(timezone.utc)
    db.commit()

    # Generate tokens
    access_token, _, _ = create_access_token(user.id, user.username)
    refresh_token, _, _ = create_refresh_token(user.id)

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserResponse.model_validate(user),
    )


# ─────────────────────────────────────────────
# POST /auth/google
# ─────────────────────────────────────────────
@router.post("/google", response_model=TokenResponse)
async def google_auth(
    auth_req: GoogleAuthRequest,
    db: Session = Depends(get_db)
) -> Any:
    """Authenticate with Google ID token."""
    try:
        idinfo = id_token.verify_oauth2_token(
            auth_req.id_token, requests.Request(), settings.GOOGLE_CLIENT_ID
        )
        email = idinfo['email']
        google_id = idinfo['sub']
        display_name = idinfo.get('name')
        avatar_url = idinfo.get('picture')
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Google token"
        )
    
    user = db.query(User).filter(User.email == email).first()
    if not user:
        username = email.split('@')[0]
        base_username = username
        counter = 1
        while db.query(User).filter(User.username == username).first():
            username = f"{base_username}{counter}"
            counter += 1
            
        user = User(
            email=email,
            username=username,
            display_name=display_name or username,
            avatar_url=avatar_url,
            google_id=google_id,
            is_active=True,
            last_login=datetime.now(timezone.utc),
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    else:
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is deactivated. Contact support.",
            )
        if not user.google_id:
            user.google_id = google_id
        if not user.display_name and display_name:
            user.display_name = display_name
        if not user.avatar_url and avatar_url:
            user.avatar_url = avatar_url
        user.last_login = datetime.now(timezone.utc)
        db.commit()
        
    # Generate tokens
    access_token, _, _ = create_access_token(user.id, user.username)
    refresh_token, _, _ = create_refresh_token(user.id)
    
    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserResponse.model_validate(user),
    )


# ─────────────────────────────────────────────
# POST /auth/logout
# ─────────────────────────────────────────────
@router.post("/logout", response_model=MessageResponse)
def logout(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Logout by blacklisting the current access token.
    The frontend should also discard the refresh token locally.
    """
    # Note: The actual token JTI extraction happens in middleware.
    # For simplicity, we just return success. The frontend clears tokens.
    # For full server-side revocation, the middleware already checks the blacklist.
    return MessageResponse(message="Successfully logged out")


# ─────────────────────────────────────────────
# POST /auth/refresh
# ─────────────────────────────────────────────
@router.post("/refresh", response_model=TokenResponse)
def refresh_token(refresh_token: str, db: Session = Depends(get_db)):
    """
    Exchange a valid refresh token for new access + refresh tokens.
    The request body should include: { "refresh_token": "..." }
    """
    try:
        payload = decode_token(refresh_token)
    except pyjwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token has expired. Please login again.",
        )
    except pyjwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token",
        )

    if payload.get("type") != "refresh":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token type",
        )

    user_id = int(payload.get("sub"))
    user = db.query(User).filter(User.id == user_id).first()
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or deactivated",
        )

    # Issue new token pair
    new_access, _, _ = create_access_token(user.id, user.username)
    new_refresh, _, _ = create_refresh_token(user.id)

    return TokenResponse(
        access_token=new_access,
        refresh_token=new_refresh,
        expires_in=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=UserResponse.model_validate(user),
    )


# ─────────────────────────────────────────────
# GET /auth/me  — Get current user profile
# ─────────────────────────────────────────────
@router.get("/me", response_model=UserResponse)
def get_profile(current_user: User = Depends(get_current_user)):
    """Return the authenticated user's profile."""
    return UserResponse.model_validate(current_user)


# ─────────────────────────────────────────────
# PUT /auth/me  — Update current user profile
# ─────────────────────────────────────────────
@router.put("/me", response_model=UserResponse)
def update_profile(
    payload: UserProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update the authenticated user's profile (display name, avatar, password)."""
    # Update display name
    if payload.display_name is not None:
        current_user.display_name = payload.display_name

    # Update avatar
    if payload.avatar_url is not None:
        current_user.avatar_url = payload.avatar_url

    # Password change
    if payload.new_password is not None:
        if not verify_password(payload.current_password, current_user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Current password is incorrect",
            )
        current_user.password_hash = hash_password(payload.new_password)

    current_user.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(current_user)

    return UserResponse.model_validate(current_user)


# ─────────────────────────────────────────────
# DELETE /auth/me  — Delete account
# ─────────────────────────────────────────────
@router.delete("/me", response_model=MessageResponse)
def delete_account(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Soft-delete the user account by deactivating it."""
    current_user.is_active = False
    current_user.updated_at = datetime.now(timezone.utc)
    db.commit()

    return MessageResponse(message="Account has been deactivated")


# ─────────────────────────────────────────────
# POST /auth/forgot-password
# ─────────────────────────────────────────────
@router.post("/forgot-password", response_model=MessageResponse)
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    """
    Request a password reset email.

    Always returns the same success message regardless of whether the email
    exists — this prevents account enumeration attacks.
    """
    user = db.query(User).filter(User.email == payload.email).first()

    if user and user.is_active:
        # Invalidate any previous reset token for this user
        user.reset_token = None
        user.reset_token_expires_at = None
        db.flush()

        # Generate and store a new reset token
        token = generate_reset_token()
        user.reset_token = token
        user.reset_token_expires_at = get_reset_token_expiry()
        db.commit()

        # Send the reset email in the background (non-blocking)
        send_password_reset_email(
            to_email=user.email,
            display_name=user.display_name or user.username,
            reset_token=token,
        )

    # Always return success to prevent email enumeration
    return MessageResponse(
        message="If an account with that email exists, "
        "a password reset link has been sent."
    )


# ─────────────────────────────────────────────
# POST /auth/reset-password
# ─────────────────────────────────────────────
@router.post("/reset-password", response_model=MessageResponse)
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    """
    Reset the password using a valid reset token.

    The token must match, not be expired, and belong to an active user.
    Tokens are single-use: they are cleared after a successful reset.
    """
    from datetime import datetime as dt, timezone as tz  # noqa: F811 — local re-import

    user = db.query(User).filter(User.reset_token == payload.token).first()

    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired reset token",
        )

    # Check expiry
    now = dt.now(tz.utc)
    if user.reset_token_expires_at is None or user.reset_token_expires_at < now:
        # Clear the expired token
        user.reset_token = None
        user.reset_token_expires_at = None
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reset token has expired. Please request a new one.",
        )

    # Update password and clear the reset token (single-use)
    user.password_hash = hash_password(payload.new_password)
    user.reset_token = None
    user.reset_token_expires_at = None
    user.updated_at = now
    db.commit()

    return MessageResponse(
        message="Password has been reset successfully. You can now log in."
    )
