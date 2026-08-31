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
from typing import Any, Optional

import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry
from sqlalchemy.orm import Session

from config import get_settings

logger = logging.getLogger(__name__)


@dataclass(slots=True)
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
        price = service.get_price("Charizard", card_tcgdex_id="base4-4")
    """

    POKEMON_TCG_API: str = "https://api.pokemontcg.io/v2"
    TCGDEX_API: str = "https://api.tcgdex.net/v2/en"

    # Default rate limiting: 250ms interval between requests
    MIN_INTERVAL: float = 0.25

    def __init__(self, cache_ttl_seconds: Optional[int] = None):
        if cache_ttl_seconds is not None:
            self.cache_ttl_seconds = cache_ttl_seconds
        else:
            try:
                self.cache_ttl_seconds = get_settings().PRICE_CACHE_TTL_MINUTES * 60
            except Exception:
                self.cache_ttl_seconds = 6 * 3600

        self._last_request_time: float = 0.0
        self._session = requests.Session()
        
        # Configure connection pool with retry strategy for transient errors
        retries = Retry(
            total=2,
            backoff_factor=0.3,
            status_forcelist=[500, 502, 503, 504],
            raise_on_status=False,
        )
        adapter = HTTPAdapter(max_retries=retries, pool_connections=10, pool_maxsize=10)
        self._session.mount("https://", adapter)
        self._session.mount("http://", adapter)

    # Class-level alias for backward compatibility
    CACHE_TTL_SECONDS = 6 * 3600

    def get_price(
        self,
        card_name: str,
        db: Optional[Session] = None,
        card_tcgdex_id: Optional[str] = None,
        card_id: Optional[str] = None,
    ) -> PriceInfo:
        """
        Get the current market price for a card.

        Checks database cache first, then falls back to external APIs.

        Args:
            card_name: Human-readable card name (e.g. "Charizard").
            db: SQLAlchemy session for cache lookup (optional).
            card_tcgdex_id: TCGdex card ID for direct API lookup (optional).
            card_id: Alias for card_tcgdex_id (optional).

        Returns:
            PriceInfo with market price data.
        """
        target_card_id = card_tcgdex_id or card_id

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
        if target_card_id:
            price = self._fetch_from_tcgdex(target_card_id)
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
            resp = self._session.get(url, params=params, timeout=15)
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
            resp = self._session.get(url, timeout=15)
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

            if entry is None or entry.last_updated is None:
                return None

            last_updated = entry.last_updated
            if last_updated.tzinfo is None:
                last_updated = last_updated.replace(tzinfo=timezone.utc)

            age = (datetime.now(timezone.utc) - last_updated).total_seconds()
            if age > self.cache_ttl_seconds:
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

