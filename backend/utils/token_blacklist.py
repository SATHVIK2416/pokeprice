"""In-database token blacklist for logout / token revocation."""
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from models.user import TokenBlacklist


def blacklist_token(db: Session, jti: str, user_id: int, expires_at: datetime) -> None:
    """Add a token's JTI to the blacklist (called on logout)."""
    entry = TokenBlacklist(jti=jti, user_id=user_id, expires_at=expires_at)
    db.add(entry)
    db.commit()


def is_token_blacklisted(db: Session, jti: str) -> bool:
    """Check if a token JTI is in the blacklist."""
    return db.query(TokenBlacklist).filter(TokenBlacklist.jti == jti).first() is not None


def cleanup_expired_tokens(db: Session) -> int:
    """Remove expired tokens from the blacklist (call periodically)."""
    now = datetime.now(timezone.utc)
    deleted = db.query(TokenBlacklist).filter(TokenBlacklist.expires_at < now).delete()
    db.commit()
    return deleted
