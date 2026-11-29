from dataclasses import dataclass

from fastapi import Header

from . import db
from .errors import ApiError


@dataclass
class UserCtx:
    token: str
    id: str


async def current_user(authorization: str = Header(default="")) -> UserCtx:
    """Dependency: pastikan header 'Authorization: Bearer <access_token Supabase>' valid."""
    if not authorization.lower().startswith("bearer "):
        raise ApiError(401, "Token login tidak ada.")
    token = authorization[7:].strip()
    uid = await db.verifikasi_token(token)
    if not uid:
        raise ApiError(401, "Sesi tidak valid atau kedaluwarsa. Silakan masuk lagi.")
    return UserCtx(token=token, id=uid)
