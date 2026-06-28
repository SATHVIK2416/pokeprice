"""In-memory rate limiter dependencies for auth endpoints.

Uses a sliding-window counter per client IP. Suitable for single-process
deployments. For multi-worker / horizontal-scale deployments, swap this
for a Redis-backed limiter (e.g. slowapi with RedisStorage).
"""

import time
from collections import defaultdict

from fastapi import HTTPException, Request, status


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

_login_limiter      = _SlidingWindowLimiter(max_requests=10, window_seconds=60)
_register_limiter   = _SlidingWindowLimiter(max_requests=5,  window_seconds=60)
_forgot_pw_limiter  = _SlidingWindowLimiter(max_requests=5,  window_seconds=300)
_reset_pw_limiter   = _SlidingWindowLimiter(max_requests=5,  window_seconds=60)
_refresh_limiter    = _SlidingWindowLimiter(max_requests=20, window_seconds=60)


# ── Helpers ────────────────────────────────────────────────────────────

def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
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

async def rate_limit_login(request: Request) -> None:
    _rate_limit(request, _login_limiter, "login")


async def rate_limit_register(request: Request) -> None:
    _rate_limit(request, _register_limiter, "registration")


async def rate_limit_forgot_password(request: Request) -> None:
    _rate_limit(request, _forgot_pw_limiter, "password reset request")


async def rate_limit_reset_password(request: Request) -> None:
    _rate_limit(request, _reset_pw_limiter, "password reset")


async def rate_limit_refresh(request: Request) -> None:
    _rate_limit(request, _refresh_limiter, "token refresh")
