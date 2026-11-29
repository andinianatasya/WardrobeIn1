"""Rate limiter sliding-window ringan berbasis memori per pengguna."""
import time
from collections import defaultdict, deque

from fastapi import Depends

from .auth import UserCtx, current_user
from .errors import ApiError


class SlidingWindowRateLimiter:
    def __init__(self, max_requests: int, window_seconds: float = 60.0):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str) -> None:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        bucket = self._hits[key]
        while bucket and bucket[0] <= cutoff:
            bucket.popleft()
        if len(bucket) >= self.max_requests:
            raise ApiError(429, "Terlalu banyak permintaan. Coba lagi dalam beberapa saat.")
        bucket.append(now)

    def clear(self) -> None:
        self._hits.clear()


def rate_limit_dependency(max_requests: int, window_seconds: float = 60.0):
    limiter = SlidingWindowRateLimiter(max_requests=max_requests, window_seconds=window_seconds)

    async def _dependency(user: UserCtx = Depends(current_user)) -> UserCtx:
        limiter.check(user.id)
        return user

    _dependency.limiter = limiter  # type: ignore[attr-defined]
    return _dependency
