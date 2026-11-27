"""Rate limiter dependencies for scan and auth endpoints.

In-memory sliding-window per IP. Suitable for single-process deployments.
For multi-worker / horizontal-scale, set REDIS_URL and swap to a
Redis-backed limiter (e.g. slowapi with RedisStorage) — see README note.
"""

import ipaddress
import threading
import time
from collections import defaultdict, deque
from typing import Optional

from fastapi import HTTPException, Request, status

from config import get_settings


class _SlidingWindowLimiter:
    """Track request timestamps per key; reject when the window is full."""

    def __init__(self, max_requests: int, window_seconds: int):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._buckets: dict[str, deque[float]] = defaultdict(deque)
        self._last_cleanup: float = time.time()
        self._lock = threading.Lock()

    def _prune(self, key: str, now: float) -> None:
        cutoff = now - self.window_seconds
        bucket = self._buckets.get(key)
        if bucket is not None:
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if not bucket:
                self._buckets.pop(key, None)

    def _cleanup_all(self, now: float) -> None:
        """Periodically remove all stale keys to prevent unbounded memory growth."""
        cutoff = now - self.window_seconds
        stale_keys = [
            k for k, timestamps in self._buckets.items()
            if not timestamps or timestamps[-1] <= cutoff
        ]
        for k in stale_keys:
            self._buckets.pop(k, None)

    def allow(self, key: str, max_requests: Optional[int] = None) -> bool:
        with self._lock:
            now = time.time()
            # Clean all buckets periodically every 5 minutes
            if now - self._last_cleanup > 300:
                self._cleanup_all(now)
                self._last_cleanup = now

            self._prune(key, now)
            bucket = self._buckets.get(key)
            count = len(bucket) if bucket is not None else 0
            limit = max_requests if max_requests is not None else self.max_requests
            if count >= limit:
                return False
            self._buckets[key].append(now)
            return True


# ── Pre-configured limiters ────────────────────────────────────────────

_scan_limiter = _SlidingWindowLimiter(max_requests=30, window_seconds=60)
_auth_limiter = _SlidingWindowLimiter(max_requests=60, window_seconds=60)
_health_limiter = _SlidingWindowLimiter(max_requests=120, window_seconds=60)


# ── Helpers ────────────────────────────────────────────────────────────

def _trusted_proxies() -> set[str]:
    try:
        return get_settings().trusted_proxy_set()
    except Exception:
        return set()


def _normalize_ip(value: str) -> Optional[str]:
    candidate = value.strip()
    if candidate.startswith("[") and "]" in candidate:
        candidate = candidate[1 : candidate.index("]")]
    elif candidate.count(":") == 1 and "." in candidate:
        candidate = candidate.rsplit(":", 1)[0]
    try:
        return ipaddress.ip_address(candidate).compressed
    except ValueError:
        return None


def _client_ip(request: Request) -> str:
    """Extract the untrusted client address from the right side of a proxy chain."""
    peer = request.client.host if request.client else None
    peer_ip = _normalize_ip(peer) if peer else None
    trusted = {
        normalized
        for value in _trusted_proxies()
        for normalized in [_normalize_ip(value)]
        if normalized is not None
    }
    if not peer or peer_ip not in trusted:
        return peer_ip or "unknown"

    forwarded = request.headers.get("X-Forwarded-For", "")
    chain = [_normalize_ip(value) for value in forwarded.split(",")[:32]]
    chain = [value for value in chain if value is not None]
    chain.append(peer_ip)
    for candidate in reversed(chain):
        if candidate not in trusted:
            return candidate
    return peer_ip


def _rate_limit(
    request: Request,
    limiter: _SlidingWindowLimiter,
    label: str,
    max_requests: Optional[int] = None,
) -> None:
    ip = _client_ip(request)
    if not limiter.allow(ip, max_requests=max_requests):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many {label} attempts. Please try again later.",
            headers={"Retry-After": "60"},
        )


# ── FastAPI dependencies (callable, so they work with Depends) ─────────

def rate_limit_scan(request: Request) -> None:
    """Rate limiter dependency for the /scan endpoint."""
    settings = get_settings()
    limit = settings.SCAN_RATE_LIMIT_PER_MINUTE
    if limit == 0:
        if settings.APP_ENV.lower() in ("production", "prod"):
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Rate limiting misconfigured",
            )
        return  # unlimited (dev only)
    _rate_limit(request, _scan_limiter, "scan", max_requests=limit)


def rate_limit_auth(request: Request) -> None:
    """Rate limiter for auth-probing endpoints (/auth/me, /scan/model-info)."""
    _rate_limit(request, _auth_limiter, "auth", max_requests=60)


def rate_limit_health(request: Request) -> None:
    """Light limiter for health endpoints to prevent fingerprint scraping."""
    _rate_limit(request, _health_limiter, "health", max_requests=120)

