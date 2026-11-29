"""Dependency autentikasi Bearer JWT Supabase."""
from dataclasses import dataclass

from fastapi import Header

from ..repositories.supabase_repo import supabase_repo
from .errors import ApiError


@dataclass(frozen=True)
class UserCtx:
    token: str
    id: str


async def current_user(authorization: str = Header(default="")) -> UserCtx:
    """Pastikan header 'Authorization: Bearer <access_token Supabase>' valid."""
    if not authorization.lower().startswith("bearer "):
        raise ApiError(401, "Token login tidak ada.")
    token = authorization[7:].strip()
    if not token:
        raise ApiError(401, "Token login kosong.")

    uid = await supabase_repo.verify_token(token)
    if not uid:
        raise ApiError(401, "Sesi tidak valid atau kedaluwarsa. Silakan masuk lagi.")
    return UserCtx(token=token, id=uid)
