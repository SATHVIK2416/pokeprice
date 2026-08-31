"""In-memory rate limiter dependencies for scan and auth endpoints.

Uses a sliding-window counter per client IP. Suitable for single-process
deployments. For multi-worker / horizontal-scale deployments, swap this
for a Redis-backed limiter (e.g. slowapi with RedisStorage).
"""

import os
import threading
import time
from collections import defaultdict, deque
from typing import Optional

from fastapi import HTTPException, Request, status

from config import get_settings

# Reverse-proxy IPs allowed to set X-Forwarded-For (e.g. "127.0.0.1,10.0.0.5").
# Set via the TRUSTED_PROXIES env var when deploying behind a proxy;
# otherwise the header is client-spoofable and is ignored.
TRUSTED_PROXIES = {
    ip.strip()
    for ip in os.environ.get("TRUSTED_PROXIES", "").split(",")
    if ip.strip()
}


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

_scan_limit = get_settings().SCAN_RATE_LIMIT_PER_MINUTE
_scan_limiter = _SlidingWindowLimiter(max_requests=_scan_limit or 10**9, window_seconds=60)


# ── Helpers ────────────────────────────────────────────────────────────

def _client_ip(request: Request) -> str:
    """Extract client IP, verifying X-Forwarded-For only against trusted proxies."""
    proxy = request.headers.get("X-Forwarded-For")
    if proxy and request.client and request.client.host in TRUSTED_PROXIES:
        return proxy.split(",")[0].strip()
    if request.client:
        return request.client.host
    return "unknown"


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
        )


# ── FastAPI dependencies (callable, so they work with Depends) ─────────

async def rate_limit_scan(request: Request) -> None:
    """Rate limiter dependency for the /scan endpoint."""
    limit = get_settings().SCAN_RATE_LIMIT_PER_MINUTE
    if limit == 0:  # unlimited (dev only)
        return
    _rate_limit(request, _scan_limiter, "scan", max_requests=limit)

