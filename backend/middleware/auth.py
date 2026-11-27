"""FastAPI dependency for JWT authentication using Clerk on protected routes."""

import logging
import re
from functools import lru_cache
from typing import Optional
from urllib.parse import urlsplit

from clerk_backend_api import Clerk
from clerk_backend_api.security.types import AuthenticateRequestOptions
from email_validator import EmailNotValidError, validate_email
from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from config import get_settings
from database import get_db
from models.user import User

logger = logging.getLogger(__name__)


@lru_cache()
def get_clerk_client() -> Clerk:
    """Return a cached Clerk API client instance (restart to rotate secret)."""
    settings = get_settings()
    if not settings.CLERK_SECRET_KEY:
        raise RuntimeError(
            "CLERK_SECRET_KEY is not configured. Set it in .env before starting."
        )
    return Clerk(bearer_auth=settings.CLERK_SECRET_KEY)


def _auth_options() -> AuthenticateRequestOptions:
    """Build strict token-validation options for every supported client type."""
    settings = get_settings()
    options: dict = {"accepts_token": ["session_token"]}
    if settings.CLERK_AUDIENCE.strip():
        options["audience"] = settings.CLERK_AUDIENCE.strip()
    authorized_parties = settings.authorized_parties()
    if authorized_parties:
        options["authorized_parties"] = authorized_parties
    try:
        return AuthenticateRequestOptions(**options)
    except TypeError as exc:
        raise RuntimeError("Installed Clerk SDK cannot enforce token policy") from exc


def _clerk_email(clerk_user) -> Optional[str]:
    addresses = getattr(clerk_user, "email_addresses", None) or []
    primary_id = getattr(clerk_user, "primary_email_address_id", None)
    ordered = sorted(
        addresses,
        key=lambda address: getattr(address, "id", None) != primary_id,
    )
    for address in ordered:
        value = getattr(address, "email_address", None)
        if not isinstance(value, str):
            continue
        try:
            return validate_email(value.strip(), check_deliverability=False).normalized
        except EmailNotValidError:
            continue
    return None


def _safe_metadata_text(value, max_length: int) -> Optional[str]:
    if not isinstance(value, str):
        return None
    cleaned = re.sub(r"[\x00-\x1f\x7f]", "", value).strip()
    return cleaned[:max_length] or None


def _safe_avatar_url(value) -> Optional[str]:
    if not isinstance(value, str) or len(value) > 2048:
        return None
    parsed = urlsplit(value.strip())
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        return None
    if parsed.username or parsed.password:
        return None
    if parsed.scheme != "https":
        try:
            if get_settings().is_production():
                return None
        except Exception:
            return None
    return value.strip()


def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
) -> User:
    """
    FastAPI dependency: extracts + validates Clerk JWT, returns the User ORM object.

    Sync (runs in FastAPI's threadpool) so blocking Clerk + SQLAlchemy calls
    stay off the event loop.

    Use as: current_user: User = Depends(get_current_user)
    """
    try:
        clerk = get_clerk_client()
    except Exception as exc:
        logger.error("Clerk client initialization failed: %s", type(exc).__name__)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication service temporarily unavailable",
        )
    try:
        request_state = clerk.authenticate_request(
            request,
            _auth_options(),
        )
    except Exception as exc:
        logger.error("Clerk token validation error: %s", type(exc).__name__)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not request_state.is_signed_in:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = request_state.payload or {}
    clerk_id = payload.get("sub")
    if not isinstance(clerk_id, str) or not clerk_id or len(clerk_id) > 255:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = db.query(User).filter(User.clerk_id == clerk_id).first()

    if user is None:
        # Lazily create user if they don't exist in our DB yet (sync Clerk call).
        try:
            clerk_user = clerk.users.get(user_id=clerk_id)
            email = _clerk_email(clerk_user)
            display_name = _safe_metadata_text(
                getattr(clerk_user, "first_name", None)
                or getattr(clerk_user, "username", None),
                100,
            )
            avatar_url = _safe_avatar_url(getattr(clerk_user, "image_url", None))
            username = _safe_metadata_text(getattr(clerk_user, "username", None), 100)
        except HTTPException:
            raise
        except Exception as exc:
            logger.warning("Failed to fetch user metadata from Clerk API: %s", type(exc).__name__)
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Authentication service temporarily unavailable",
            )

        from datetime import datetime, timezone

        from sqlalchemy.exc import IntegrityError

        user = User(
            clerk_id=clerk_id,
            email=email,
            username=username,
            display_name=display_name,
            avatar_url=avatar_url,
            is_active=True,
            last_login=datetime.now(timezone.utc),
        )
        db.add(user)
        try:
            db.commit()
        except IntegrityError:
            # Concurrent first-login race — another request won; reload.
            db.rollback()
            user = db.query(User).filter(User.clerk_id == clerk_id).first()
            if user is None:
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="Authentication service temporarily unavailable",
                )
        else:
            db.refresh(user)
    else:
        # Update last_login opportunistically (non-fatal).
        try:
            from datetime import datetime, timezone
            user.last_login = datetime.now(timezone.utc)
            db.commit()
            db.refresh(user)
        except Exception:
            db.rollback()

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated",
        )

    return user


def get_optional_user(
    request: Request,
    db: Session = Depends(get_db),
) -> Optional[User]:
    """Return the user for an explicitly supplied valid token, or None for guests."""
    if not request.headers.get("Authorization"):
        return None
    return get_current_user(request, db)

