"""
price_service.py — Fetch card market prices from external APIs.

Sources (tried in order):
    1. Pokémon TCG API (pokemontcg.io) — free, rate-limited
    2. TCGdex API (tcgdex.net) — free, includes TCGPlayer prices
    3. Fallback: cached database lookup

Results are cached in the database to reduce API calls.
"""

import logging
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Optional

import requests
from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)


@dataclass
class PriceInfo:
    """Price data for a single card."""

    card_name: str
    market_price: Optional[float] = None
    low_price: Optional[float] = None
    high_price: Optional[float] = None
    currency: str = "USD"
    source: str = "unknown"
    fetched_at: Optional[datetime] = None


class PriceService:
    """
    Fetch card prices from external APIs with database caching.

    Usage:
        service = PriceService()
        price = service.get_price("Charizard", card_id="base4-4")
    """

    POKEMON_TCG_API = "https://api.pokemontcg.io/v2"
    TCGDEX_API = "https://api.tcgdex.net/v2/en"

    # Cache TTL: 6 hours
    CACHE_TTL_SECONDS = 6 * 3600

    # Rate limiting
    _last_request_time: float = 0.0
    MIN_INTERVAL = 0.25  # seconds between requests

    def get_price(
        self,
        card_name: str,
        db: Optional[Session] = None,
        card_tcgdex_id: Optional[str] = None,
    ) -> PriceInfo:
        """
        Get the current market price for a card.

        Checks database cache first, then falls back to external APIs.

        Args:
            card_name: Human-readable card name (e.g. "Charizard").
            db: SQLAlchemy session for cache lookup (optional).
            card_tcgdex_id: TCGdex card ID for direct API lookup (optional).

        Returns:
            PriceInfo with market price data.
        """
        # ── Check database cache ──────────────────────────────────
        if db is not None:
            cached = self._check_cache(db, card_name)
            if cached is not None:
                return cached

        # ── Try Pokémon TCG API ───────────────────────────────────
        price = self._fetch_from_pokemontcg(card_name)
        if price.market_price is not None:
            price.source = "pokemontcg"
            self._update_cache(db, price)
            return price

        # ── Try TCGdex API ────────────────────────────────────────
        if card_tcgdex_id:
            price = self._fetch_from_tcgdex(card_tcgdex_id)
            if price.market_price is not None:
                price.source = "tcgdex"
                self._update_cache(db, price)
                return price

        # ── No price found ────────────────────────────────────────
        return PriceInfo(
            card_name=card_name,
            source="none",
            fetched_at=datetime.now(timezone.utc),
        )

    # ── API methods ───────────────────────────────────────────────

    def _fetch_from_pokemontcg(self, card_name: str) -> PriceInfo:
        """Query the Pokémon TCG API for card prices."""
        self._rate_limit()
        try:
            # Search by name
            url = f"{self.POKEMON_TCG_API}/cards"
            params = {"q": f'name:"{card_name}"', "pageSize": 5}
            resp = requests.get(url, params=params, timeout=15)
            resp.raise_for_status()
            data = resp.json().get("data", [])

            if not data:
                return PriceInfo(card_name=card_name)

            # Find first entry with TCGPlayer prices
            for card_data in data:
                tcgplayer = card_data.get("tcgplayer", {})
                prices = tcgplayer.get("prices", {})

                # Prefer holofoil, then reverse holofoil, then normal
                for foil_type in ("holofoil", "reverseHolofoil", "normal", "1stEditionHolofoil"):
                    if foil_type in prices:
                        p = prices[foil_type]
                        return PriceInfo(
                            card_name=card_name,
                            market_price=p.get("market"),
                            low_price=p.get("low"),
                            high_price=p.get("high"),
                            source="pokemontcg",
                            fetched_at=datetime.now(timezone.utc),
                        )

            return PriceInfo(card_name=card_name)

        except requests.RequestException as exc:
            logger.warning("Pokémon TCG API error for %s: %s", card_name, exc)
            return PriceInfo(card_name=card_name)

    def _fetch_from_tcgdex(self, card_id: str) -> PriceInfo:
        """Query TCGdex for card prices (includes TCGPlayer data)."""
        self._rate_limit()
        try:
            url = f"{self.TCGDEX_API}/cards/{card_id}"
            resp = requests.get(url, timeout=15)
            resp.raise_for_status()
            card_data = resp.json()

            name = card_data.get("name", "Unknown")
            tcgplayer = card_data.get("sources", {}).get("tcgplayer", {})
            prices = tcgplayer.get("prices", {})

            # TCGdex price keys: holofoil, reverseHolofoil, normal, firstEdition
            for foil_type in ("holofoil", "reverseHolofoil", "normal", "firstEdition"):
                p = prices.get(foil_type, {})
                if p.get("market"):
                    return PriceInfo(
                        card_name=name,
                        market_price=p.get("market"),
                        low_price=p.get("low"),
                        high_price=p.get("high"),
                        source="tcgdex",
                        fetched_at=datetime.now(timezone.utc),
                    )

            return PriceInfo(card_name=name)

        except requests.RequestException as exc:
            logger.warning("TCGdex API error for %s: %s", card_id, exc)
            return PriceInfo(card_name=card_id)

    # ── Rate limiting ─────────────────────────────────────────────

    def _rate_limit(self) -> None:
        """Ensure minimum interval between API requests."""
        elapsed = time.monotonic() - self._last_request_time
        if elapsed < self.MIN_INTERVAL:
            time.sleep(self.MIN_INTERVAL - elapsed)
        self._last_request_time = time.monotonic()

    # ── Database cache ────────────────────────────────────────────

    def _check_cache(self, db: Session, card_name: str) -> Optional[PriceInfo]:
        """Check if we have a fresh cached price in the database."""
        try:
            from models.card import Price

            entry = (
                db.query(Price)
                .join(Price.card)
                .filter(Price.card.has(name=card_name))
                .order_by(Price.last_updated.desc())
                .first()
            )

            if entry is None:
                return None

            age = (datetime.now(timezone.utc) - entry.last_updated).total_seconds()
            if age > self.CACHE_TTL_SECONDS:
                return None  # stale

            return PriceInfo(
                card_name=card_name,
                market_price=entry.market_price,
                low_price=entry.low_price,
                high_price=entry.high_price,
                currency=entry.currency or "USD",
                source="cache",
                fetched_at=entry.last_updated,
            )

        except Exception as exc:
            logger.debug("Cache lookup failed for %s: %s", card_name, exc)
            return None

    def _update_cache(self, db: Optional[Session], price: PriceInfo) -> None:
        """Persist fetched price to the database."""
        if db is None or price.market_price is None:
            return

        try:
            from models.card import Card, Price

            card = db.query(Card).filter(Card.name == price.card_name).first()
            if card is None:
                # Create card entry if it doesn't exist yet
                card = Card(
                    name=price.card_name,
                    set_name="Unknown",
                    card_number="Unknown",
                )
                db.add(card)
                db.flush()

            new_price = Price(
                card_id=card.id,
                market_price=price.market_price,
                low_price=price.low_price,
                high_price=price.high_price,
                currency=price.currency,
                source=price.source,
                last_updated=datetime.now(timezone.utc),
            )
            db.add(new_price)
            db.commit()

        except Exception as exc:
            logger.debug("Failed to update price cache for %s: %s", price.card_name, exc)
            if db:
                db.rollback()
