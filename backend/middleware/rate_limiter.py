"""In-memory rate limiter dependencies for auth endpoints.

Uses a sliding-window counter per client IP. Suitable for single-process
deployments. For multi-worker / horizontal-scale deployments, swap this
for a Redis-backed limiter (e.g. slowapi with RedisStorage).
"""

import os
import time
from collections import defaultdict

from config import get_settings
from fastapi import HTTPException, Request, status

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
        self._buckets: dict[str, list[float]] = defaultdict(list)

    def _prune(self, key: str, now: float) -> None:
        cutoff = now - self.window_seconds
        self._buckets[key] = [t for t in self._buckets[key] if t > cutoff]
        if not self._buckets[key]:
            del self._buckets[key]

    def allow(self, key: str) -> bool:
        now = time.time()
        self._prune(key, now)
        count = len(self._buckets.get(key, []))
        if count >= self.max_requests:
            return False
        self._buckets[key].append(now)
        return True


# ── Pre-configured limiters ────────────────────────────────────────────

# Auth is handled by Clerk, so the old login/register/reset limiters were removed.
_scan_limit = get_settings().SCAN_RATE_LIMIT_PER_MINUTE
_scan_limiter = _SlidingWindowLimiter(max_requests=_scan_limit or 10**9, window_seconds=60)


# ── Helpers ────────────────────────────────────────────────────────────

def _client_ip(request: Request) -> str:
    # Only trust X-Forwarded-For when the request comes from a configured
    # reverse proxy; otherwise the header is client-spoofable.
    proxy = request.headers.get("X-Forwarded-For")
    if proxy and request.client and request.client.host in TRUSTED_PROXIES:
        return proxy.split(",")[0].strip()
    if request.client:
        return request.client.host
    return "unknown"


def _rate_limit(request: Request, limiter: _SlidingWindowLimiter, label: str) -> None:
    ip = _client_ip(request)
    if not limiter.allow(ip):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many {label} attempts. Please try again later.",
        )


# ── FastAPI dependencies (callable, so they work with Depends) ─────────

async def rate_limit_scan(request: Request) -> None:
    if _scan_limit == 0:  # unlimited (dev only)
        return
    _rate_limit(request, _scan_limiter, "scan")
