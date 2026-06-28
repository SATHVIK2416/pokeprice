"""Authentication routes: register, login, logout, refresh, profile."""
import logging
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from google.oauth2 import id_token
from google.auth.transport import requests

from database import get_db
from models.user import User
from models.password_reset import PasswordReset
from schemas.auth import (
    UserRegisterRequest,
    UserLoginRequest,
    UserResponse,
    TokenResponse,
    UserProfileUpdateRequest,
    MessageResponse,
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    ResetPasswordRequest,
    GoogleAuthRequest,
    RefreshTokenRequest,
)
from utils.security import (
    hash_password,
    verify_password,
    create_access_token,
    create_refresh_token,
    decode_token,
    generate_reset_token,
    hash_reset_token,
    verify_reset_token,
    get_reset_token_expiry,
)
from utils.token_blacklist import blacklist_token, is_token_blacklisted
from middleware.auth import get_current_user
from middleware.rate_limiter import (
    rate_limit_login,
    rate_limit_register,
    rate_limit_forgot_password,
    rate_limit_reset_password,
    rate_limit_refresh,
)
from config import get_settings
from services.email_service import send_password_reset_email

import jwt as pyjwt

router = APIRouter(prefix="/auth", tags=["Authentication"])
settings = get_settings()
security_scheme = HTTPBearer()


# ─────────────────────────────────────────────
# POST /auth/register
# ─────────────────────────────────────────────
@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: UserRegisterRequest,
    request: Request,
    db: Session = Depends(get_db),
    _rate: None = Depends(rate_limit_register),
):
    """
    Register a new user. Returns access + refresh tokens on success.
    """
    # Check for existing user — return generic error to prevent email enumeration
    existing_email = db.query(User).filter(User.email == payload.email).first()
    if existing_email:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Registration failed. Please check your information and try again.",
        )

    existing_username = db.query(User).filter(User.username == payload.username).first()
    if existing_username:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Registration failed. Please check your information and try again.",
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
            detail="Registration failed. Please check your information and try again.",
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
def login(
    payload: UserLoginRequest,
    request: Request,
    db: Session = Depends(get_db),
    _rate: None = Depends(rate_limit_login),
):
    """
    Login with email + password. Returns access + refresh tokens.
    """
    user = db.query(User).filter(User.email == payload.email).first()

    if not user or not user.password_hash or not verify_password(payload.password, user.password_hash):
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
    credentials: HTTPAuthorizationCredentials = Depends(security_scheme),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Logout by blacklisting the current access token's JTI.
    The frontend should also discard tokens locally.
    """
    token = credentials.credentials
    try:
        payload = decode_token(token)
        jti = payload.get("jti")
        exp = payload.get("exp")
        if jti and exp:
            expires_at = datetime.fromtimestamp(exp, tz=timezone.utc)
            blacklist_token(db, jti, current_user.id, expires_at)
    except pyjwt.InvalidTokenError:
        # Token already invalid — nothing to blacklist, still log out locally
        pass

    return MessageResponse(message="Successfully logged out")


# ─────────────────────────────────────────────
# POST /auth/refresh
# ─────────────────────────────────────────────
@router.post("/refresh", response_model=TokenResponse)
def refresh_token(
    payload: RefreshTokenRequest,
    request: Request,
    db: Session = Depends(get_db),
    _rate: None = Depends(rate_limit_refresh),
):
    """
    Exchange a valid refresh token for new access + refresh tokens.
    The old refresh token is revoked (blacklisted) as part of rotation.
    """
    refresh_token_str = payload.refresh_token

    # Decode the old refresh token
    try:
        old_payload = decode_token(refresh_token_str)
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

    if old_payload.get("type") != "refresh":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token type",
        )

    # Check if this refresh token has already been used (replay detection)
    old_jti = old_payload.get("jti")
    if old_jti and is_token_blacklisted(db, old_jti):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token has been revoked. Please login again.",
        )

    user_id = int(old_payload.get("sub"))
    user = db.query(User).filter(User.id == user_id).first()
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or deactivated",
        )

    # Blacklist the old refresh token (rotation)
    if old_jti:
        old_exp = old_payload.get("exp")
        if old_exp:
            expires_at = datetime.fromtimestamp(old_exp, tz=timezone.utc)
            blacklist_token(db, old_jti, user.id, expires_at)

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
        if not current_user.password_hash or not verify_password(payload.current_password, current_user.password_hash):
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
@router.post("/forgot-password", response_model=ForgotPasswordResponse)
def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
    _rate: None = Depends(rate_limit_forgot_password),
):
    """
    Request a password reset email.
    """
    logger = logging.getLogger("pokeprice.auth")
    user = db.query(User).filter(User.email == payload.email).first()

    if not user or not user.is_active:
        return ForgotPasswordResponse(
            success=True,
            email_registered=False,
            message="No account found with this email. Please check for typos or register a new account."
        )

    try:
        # Generate a new reset token and hash it for secure storage
        token = generate_reset_token()
        token_hash = hash_reset_token(token)
        expires_at = get_reset_token_expiry()

        reset_record = PasswordReset(
            user_id=user.id,
            token_hash=token_hash,
            expires_at=expires_at,
            attempts=0,
            max_attempts=5
        )
        db.add(reset_record)
        db.commit()

        # Send the plaintext token in the email (only time it's exposed)
        email_sent = send_password_reset_email(
            to_email=user.email,
            display_name=user.display_name or user.username,
            reset_token=token,
        )

        if not email_sent:
            return ForgotPasswordResponse(
                success=False,
                email_registered=True,
                message="Failed to send the reset email. Please try again later."
            )

    except Exception as exc:
        db.rollback()
        logger.error("Failed to process password reset for user %s: %s", user.id, exc)
        return ForgotPasswordResponse(
            success=False,
            email_registered=True,
            message="An error occurred while generating the reset token."
        )

    return ForgotPasswordResponse(
        success=True,
        email_registered=True,
        message="A reset code has been sent to your email."
    )


# ─────────────────────────────────────────────
# POST /auth/reset-password
# ─────────────────────────────────────────────
@router.post("/reset-password", response_model=MessageResponse)
def reset_password(
    payload: ResetPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
    _rate: None = Depends(rate_limit_reset_password),
):
    """
    Reset the password using a valid reset token.
    """
    # SQLite returns naive datetimes (assumed UTC). Make 'now' naive UTC for comparison.
    now = datetime.now(timezone.utc).replace(tzinfo=None)

    # Look up user by email first
    user = db.query(User).filter(User.email == payload.email).first()

    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid email or token.",
        )

    # Find the most recent un-used active token for the user
    reset_record = db.query(PasswordReset).filter(
        PasswordReset.user_id == user.id,
        PasswordReset.used_at == None
    ).order_by(PasswordReset.created_at.desc()).first()

    if not reset_record:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active password reset request found. Please request a new code.",
        )

    if reset_record.attempts >= reset_record.max_attempts:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Too many failed attempts. Please request a new code.",
        )

    # Check expiry
    if reset_record.expires_at < now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reset code has expired. Please request a new one.",
        )

    # Verify the plaintext token against the stored hash
    if not verify_reset_token(payload.token, reset_record.token_hash):
        reset_record.attempts += 1
        db.commit()
        attempts_left = reset_record.max_attempts - reset_record.attempts
        if attempts_left > 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid code. {attempts_left} attempts remaining.",
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Too many failed attempts. Please request a new code.",
            )

    # Update password and mark the reset token as used
    user.password_hash = hash_password(payload.new_password)
    user.updated_at = now
    
    reset_record.used_at = now
    
    db.commit()

    return MessageResponse(
        message="Password has been reset successfully. You can now log in."
    )
