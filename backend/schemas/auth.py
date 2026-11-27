"""Pydantic schemas for authentication and user profiles."""

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


class UserResponse(BaseModel):
    id: int
    clerk_id: str
    email: Optional[str] = Field(default=None, max_length=254)
    username: Optional[str] = None
    display_name: Optional[str] = None
    avatar_url: Optional[str] = None
    created_at: datetime
    last_login: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)

    @field_validator("email", mode="before")
    @classmethod
    def _clean_email(cls, value):
        if value is None:
            return None
        text = str(value).strip()
        return text[:254] or None


class MessageResponse(BaseModel):
    message: str

