"""FastAPI dependency for JWT authentication using Clerk on protected routes."""

import logging
from functools import lru_cache
from typing import Optional

from clerk_backend_api import Clerk
from clerk_backend_api.security.types import AuthenticateRequestOptions
from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from config import get_settings
from database import get_db
from models.user import User

logger = logging.getLogger(__name__)


@lru_cache()
def get_clerk_client() -> Clerk:
    """Return a cached Clerk API client instance."""
    return Clerk(bearer_auth=get_settings().CLERK_SECRET_KEY)


async def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
) -> User:
    """
    FastAPI dependency: extracts + validates Clerk JWT, returns the User ORM object.

    Use as: current_user: User = Depends(get_current_user)
    """
    clerk = get_clerk_client()
    try:
        request_state = clerk.authenticate_request(
            request,
            AuthenticateRequestOptions(),
        )
    except Exception as e:
        # Log the real error server-side; never leak internals to the client.
        logger.error("Clerk token validation error: %s", e)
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

    clerk_id = request_state.payload.get("sub")
    if not clerk_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token missing subject (clerk_id)",
        )

    # Fetch user from DB
    user = db.query(User).filter(User.clerk_id == clerk_id).first()

    if user is None:
        # Lazily create user if they don't exist in our DB yet
        # Fetching basic info from Clerk to populate the local DB record
        try:
            clerk_user = clerk.users.get(user_id=clerk_id)
            email = (
                clerk_user.email_addresses[0].email_address
                if clerk_user.email_addresses
                else None
            )
            display_name = (
                clerk_user.first_name
                if clerk_user.first_name
                else clerk_user.username
            )
            avatar_url = clerk_user.image_url
            username = clerk_user.username
        except Exception as exc:
            # Fallback if Clerk API call fails
            logger.debug("Failed to fetch user metadata from Clerk API: %s", exc)
            email, display_name, avatar_url, username = None, None, None, None

        user = User(
            clerk_id=clerk_id,
            email=email,
            username=username,
            display_name=display_name,
            avatar_url=avatar_url,
            is_active=True,
        )
        db.add(user)
        db.commit()
        db.refresh(user)

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated",
        )

    return user


async def get_optional_user(
    request: Request,
    db: Session = Depends(get_db),
) -> Optional[User]:
    """Return the user if a valid token is provided, None otherwise."""
    # Check if the auth header is present to avoid unnecessary verification attempts
    auth_header = request.headers.get("Authorization")
    if not auth_header:
        return None

    try:
        return await get_current_user(request, db)
    except HTTPException:
        return None

