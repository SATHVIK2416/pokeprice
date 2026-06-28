"""Password hashing (bcrypt) and JWT token creation/verification."""
from datetime import datetime, timedelta, timezone
from typing import Optional
import secrets
import string
import uuid
import hmac
import hashlib

import bcrypt
import jwt
from config import get_settings

settings = get_settings()

# --- Password Hashing (bcrypt) ---

def hash_password(password: str) -> str:
    """Hash a plaintext password using bcrypt."""
    pwd_bytes = password.encode('utf-8')
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(pwd_bytes, salt)
    return hashed.decode('utf-8')


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plaintext password against a bcrypt hash."""
    pwd_bytes = plain_password.encode('utf-8')
    hashed_bytes = hashed_password.encode('utf-8')
    return bcrypt.checkpw(pwd_bytes, hashed_bytes)


# --- JWT Token Management ---

def create_access_token(user_id: int, username: str) -> tuple[str, str, datetime]:
    """
    Create a JWT access token.
    Returns: (token_string, jti, expiry_datetime)
    """
    jti = str(uuid.uuid4())
    expires = datetime.now(timezone.utc) + timedelta(minutes=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES)
    payload = {
        "sub": str(user_id),
        "username": username,
        "type": "access",
        "jti": jti,
        "iat": datetime.now(timezone.utc),
        "exp": expires,
    }
    token = jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    return token, jti, expires


def create_refresh_token(user_id: int) -> tuple[str, str, datetime]:
    """
    Create a JWT refresh token (longer-lived).
    Returns: (token_string, jti, expiry_datetime)
    """
    jti = str(uuid.uuid4())
    expires = datetime.now(timezone.utc) + timedelta(days=settings.JWT_REFRESH_TOKEN_EXPIRE_DAYS)
    payload = {
        "sub": str(user_id),
        "type": "refresh",
        "jti": jti,
        "iat": datetime.now(timezone.utc),
        "exp": expires,
    }
    token = jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    return token, jti, expires


def decode_token(token: str) -> dict:
    """
    Decode and verify a JWT token. Raises jwt.ExpiredSignatureError or jwt.InvalidTokenError.
    """
    return jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])


# ── Password Reset Tokens ──────────────────────────────────────────────

def generate_reset_token() -> str:
    """Generate a cryptographically secure 6-character uppercase alphanumeric reset token."""
    alphabet = string.ascii_uppercase + string.digits
    return "".join(secrets.choice(alphabet) for _ in range(6))


def hash_reset_token(token: str) -> str:
    """Hash a reset token with HMAC-SHA256 using the JWT_SECRET_KEY as salt."""
    key = settings.JWT_SECRET_KEY.encode('utf-8')
    message = token.encode('utf-8')
    hashed = hmac.new(key, message, hashlib.sha256).hexdigest()
    return hashed


def verify_reset_token(plain_token: str, hashed_token: str) -> bool:
    """Verify a plaintext reset token against a stored HMAC-SHA256 hash."""
    return hmac.compare_digest(hash_reset_token(plain_token), hashed_token)


def get_reset_token_expiry() -> datetime:
    """Return the expiry datetime for a newly generated reset token."""
    return datetime.now(timezone.utc) + timedelta(
        minutes=settings.PASSWORD_RESET_TOKEN_EXPIRE_MINUTES
    )