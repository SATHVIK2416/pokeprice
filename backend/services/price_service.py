"""
price_service.py — Fetch card market prices from external APIs.

Sources (tried in order):
    1. Pokémon TCG API (pokemontcg.io) — free, rate-limited
    2. TCGdex API (tcgdex.net) — free, includes TCGPlayer prices
    3. Fallback: cached database lookup

Results are cached in the database to reduce API calls.
"""

import json
import logging
import math
import re
import threading
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Optional
from urllib.parse import urlsplit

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
    MAX_RESPONSE_BYTES: int = 2 * 1024 * 1024
    MAX_PRICE: float = 1_000_000_000.0

    def __init__(self, cache_ttl_seconds: Optional[int] = None):
        if cache_ttl_seconds is not None:
            self.cache_ttl_seconds = cache_ttl_seconds
        else:
            try:
                self.cache_ttl_seconds = get_settings().PRICE_CACHE_TTL_MINUTES * 60
            except Exception:
                self.cache_ttl_seconds = 6 * 3600

        self._last_request_time: float = 0.0
        self._request_lock = threading.Lock()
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
        card_name = self._sanitize_card_name(card_name)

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

    @staticmethod
    def _coerce_price(value: Any) -> Optional[float]:
        if isinstance(value, bool) or value is None:
            return None
        try:
            price = float(value)
        except (TypeError, ValueError):
            return None
        if not math.isfinite(price) or price < 0 or price > PriceService.MAX_PRICE:
            return None
        return price

    @staticmethod
    def _sanitize_card_name(card_name: str) -> str:
        """Strip query-breaking chars and cap length for API + DB safety."""
        if not card_name:
            return ""
        cleaned = re.sub(r"[\x00-\x1f\x7f]", "", str(card_name))
        cleaned = cleaned.replace('"', "").replace("\\", "")
        return re.sub(r"\s+", " ", cleaned).strip()[:128]

    def _get_json(self, url: str, params: Optional[dict[str, Any]] = None) -> Any:
        try:
            parsed = urlsplit(url)
            if (
                parsed.scheme != "https"
                or parsed.hostname not in {"api.pokemontcg.io", "api.tcgdex.net"}
                or parsed.username
                or parsed.password
                or parsed.port not in (None, 443)
            ):
                return None
        except (TypeError, ValueError):
            return None
        with self._request_lock:
            self._rate_limit()
            try:
                with self._session.get(
                    url,
                    params=params,
                    timeout=(5, 15),
                    allow_redirects=False,
                    stream=True,
                ) as response:
                    if 300 <= response.status_code < 400:
                        return None
                    response.raise_for_status()
                    content_length = response.headers.get("Content-Length")
                    if content_length:
                        try:
                            if int(content_length) > self.MAX_RESPONSE_BYTES:
                                return None
                        except (TypeError, ValueError):
                            return None
                    body = bytearray()
                    for chunk in response.iter_content(chunk_size=64 * 1024):
                        if not chunk:
                            continue
                        body.extend(chunk)
                        if len(body) > self.MAX_RESPONSE_BYTES:
                            return None
                    return json.loads(body)
            except (requests.RequestException, ValueError, TypeError) as exc:
                logger.warning("Price API request failed: %s", type(exc).__name__)
                return None

    def _fetch_from_pokemontcg(self, card_name: str) -> PriceInfo:
        """Query the Pokémon TCG API for card prices."""
        card_name = self._sanitize_card_name(card_name)
        if not card_name:
            return PriceInfo(card_name=card_name)
        data = self._get_json(
            f"{self.POKEMON_TCG_API}/cards",
            params={"q": f'name:"{card_name}"', "pageSize": 5},
        )
        if not isinstance(data, dict):
            return PriceInfo(card_name=card_name)

        entries = data.get("data", [])
        if not isinstance(entries, list):
            return PriceInfo(card_name=card_name)

        for card_data in entries[:5]:
            if not isinstance(card_data, dict):
                continue
            tcgplayer = card_data.get("tcgplayer", {})
            prices = tcgplayer.get("prices", {}) if isinstance(tcgplayer, dict) else {}
            if not isinstance(prices, dict):
                continue
            for foil_type in ("holofoil", "reverseHolofoil", "normal", "1stEditionHolofoil"):
                price_data = prices.get(foil_type)
                if not isinstance(price_data, dict):
                    continue
                market = self._coerce_price(price_data.get("market"))
                if market is not None:
                    return PriceInfo(
                        card_name=card_name,
                        market_price=market,
                        low_price=self._coerce_price(price_data.get("low")),
                        high_price=self._coerce_price(price_data.get("high")),
                        source="pokemontcg",
                        fetched_at=datetime.now(timezone.utc),
                    )

        return PriceInfo(card_name=card_name)

    def _fetch_from_tcgdex(self, card_id: str) -> PriceInfo:
        """Query TCGdex for card prices (includes TCGPlayer data)."""
        if not isinstance(card_id, str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,99}", card_id):
            return PriceInfo(card_name="", source="invalid")
        data = self._get_json(f"{self.TCGDEX_API}/cards/{card_id}")
        if not isinstance(data, dict):
            return PriceInfo(card_name=card_id)

        name = self._sanitize_card_name(str(data.get("name", "Unknown"))) or "Unknown"
        sources = data.get("sources", {})
        tcgplayer = sources.get("tcgplayer", {}) if isinstance(sources, dict) else {}
        prices = tcgplayer.get("prices", {}) if isinstance(tcgplayer, dict) else {}
        if not isinstance(prices, dict):
            return PriceInfo(card_name=name)

        for foil_type in ("holofoil", "reverseHolofoil", "normal", "firstEdition"):
            price_data = prices.get(foil_type, {})
            if not isinstance(price_data, dict):
                continue
            market = self._coerce_price(price_data.get("market"))
            if market is not None:
                return PriceInfo(
                    card_name=name,
                    market_price=market,
                    low_price=self._coerce_price(price_data.get("low")),
                    high_price=self._coerce_price(price_data.get("high")),
                    source="tcgdex",
                    fetched_at=datetime.now(timezone.utc),
                )

        return PriceInfo(card_name=name)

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
            from models.card import Card, Price

            card_name = self._sanitize_card_name(card_name)
            entry = (
                db.query(Price)
                .join(Card, Price.card_id == Card.id)
                .filter(Card.name == card_name)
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

            market_price = self._coerce_price(entry.market_price)
            if market_price is None:
                return None
            return PriceInfo(
                card_name=card_name,
                market_price=market_price,
                low_price=self._coerce_price(entry.low_price),
                high_price=self._coerce_price(entry.high_price),
                currency=(entry.currency or "USD")[:10],
                source="cache",
                fetched_at=entry.last_updated,
            )

        except Exception as exc:
            logger.debug("Cache lookup failed for %s: %s", card_name, type(exc).__name__)
            return None

    def _update_cache(self, db: Optional[Session], price: PriceInfo) -> None:
        """Persist fetched price to the database."""
        if db is None or price.market_price is None:
            return
        card_name = self._sanitize_card_name(price.card_name)
        market_price = self._coerce_price(price.market_price)
        if not card_name or market_price is None:
            return

        try:
            from models.card import Card, Price

            card = db.query(Card).filter(Card.name == card_name).first()
            if card is None:
                # Create card entry if it doesn't exist yet
                card = Card(
                    name=card_name,
                    set_name="Unknown",
                    card_number="Unknown",
                )
                db.add(card)
                db.flush()

            new_price = Price(
                card_id=card.id,
                market_price=market_price,
                low_price=self._coerce_price(price.low_price),
                high_price=self._coerce_price(price.high_price),
                currency=(price.currency or "USD")[:10],
                source=(price.source or "unknown")[:50],
                last_updated=datetime.now(timezone.utc),
            )
            db.add(new_price)
            db.commit()

        except Exception as exc:
            logger.debug("Failed to update price cache for %s: %s", card_name, type(exc).__name__)
            if db:
                db.rollback()

