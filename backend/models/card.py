"""ORM models for Pokémon cards and pricing data."""

from datetime import datetime, timezone

from sqlalchemy import (
    Column,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from database import Base


class Card(Base):
    """
    Pokémon TCG card metadata.

    Stores the canonical card identity — name, set, and card number.
    Each card can have multiple price entries over time (time-series).
    """

    __tablename__ = "cards"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    name = Column(String(255), nullable=False, index=True)
    set_name = Column(String(255), nullable=False)
    card_number = Column(String(50), nullable=False)
    image_url = Column(Text, nullable=True)

    # TCGdex / Pokémon TCG API identifiers for direct lookups
    tcgdex_id = Column(String(100), nullable=True, unique=True)
    pokemontcg_id = Column(String(100), nullable=True)

    created_at = Column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at = Column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    # Relationships
    prices = relationship(
        "Price",
        back_populates="card",
        cascade="all, delete-orphan",
        order_by="desc(Price.last_updated)",
    )

    __table_args__ = (
        UniqueConstraint("name", "set_name", "card_number", name="uq_card_identity"),
    )

    def __repr__(self) -> str:
        return f"<Card {self.name} ({self.set_name} #{self.card_number})>"


class Price(Base):
    """
    Price snapshot for a card at a point in time.

    Each row represents one price observation. Old entries are retained
    for historical tracking; the latest entry for each card is used for
    the current displayed price.
    """

    __tablename__ = "prices"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    card_id = Column(
        Integer, ForeignKey("cards.id", ondelete="CASCADE"), nullable=False, index=True
    )

    market_price = Column(Float, nullable=True)
    low_price = Column(Float, nullable=True)
    high_price = Column(Float, nullable=True)
    currency = Column(String(10), default="USD")

    # Which API provided this price
    source = Column(String(50), default="unknown")

    last_updated = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    created_at = Column(
        DateTime(timezone=True), server_default=func.now()
    )

    # Relationships
    card = relationship("Card", back_populates="prices")

    __table_args__ = (
        Index("ix_prices_card_id_last_updated", "card_id", "last_updated"),
    )

    def __repr__(self) -> str:
        return f"<Price card_id={self.card_id} market=${self.market_price} @ {self.last_updated}>"


class ScanLog(Base):
    """
    Audit log of all scan requests for analytics and debugging.

    Stores the raw predictions, OCR output, and final resolved card
    for each user scan. Useful for monitoring model drift and
    identifying problem cases.
    """

    __tablename__ = "scan_logs"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)

    # Pipeline results
    success = Column(Integer, default=0)  # 1 = success, 0 = failure
    final_card_name = Column(String(255), nullable=True, index=True)
    final_confidence = Column(Float, nullable=True)
    price_usd = Column(Float, nullable=True)

    # Raw output (JSON strings for portability)
    top_predictions_json = Column(Text, nullable=True)
    ocr_output_json = Column(Text, nullable=True)

    # Performance
    total_time_ms = Column(Float, nullable=True)
    localizer_confidence = Column(Float, nullable=True)

    error_message = Column(Text, nullable=True)

    created_at = Column(
        DateTime(timezone=True), server_default=func.now(), index=True
    )

    __table_args__ = (
        Index("ix_scan_logs_user_created", "user_id", "created_at"),
    )

    def __repr__(self) -> str:
        return f"<ScanLog id={self.id} card={self.final_card_name} success={self.success}>"
