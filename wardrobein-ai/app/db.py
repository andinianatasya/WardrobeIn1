"""Panggilan ke Supabase ATAS NAMA PENGGUNA (memakai token login milik pengguna).
Karena itu RLS dan hak akses tabel tetap berlaku — tidak ada service_role di sini."""
import httpx

from .config import SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL
from .errors import ApiError

client = httpx.AsyncClient(timeout=httpx.Timeout(15.0))


def _headers(token: str) -> dict:
    return {"apikey": SUPABASE_PUBLISHABLE_KEY, "Authorization": f"Bearer {token}", "Content-Type": "application/json"}


def _cek(r: httpx.Response) -> None:
    if r.status_code < 400:
        return
    try:
        j = r.json()
        pesan = j.get("message") or j.get("hint") or r.text
    except Exception:
        pesan = r.text
    status = r.status_code if r.status_code in (401, 403, 404, 409, 422) else 502
    raise ApiError(status, f"Supabase: {pesan}")


async def verifikasi_token(token: str) -> str | None:
    """Kembalikan id pengguna (uuid) bila token valid; None bila tidak."""
    r = await client.get(f"{SUPABASE_URL}/auth/v1/user",
                         headers={"apikey": SUPABASE_PUBLISHABLE_KEY, "Authorization": f"Bearer {token}"})
    return r.json().get("id") if r.status_code == 200 else None


async def rest_get(token: str, tabel: str, params: dict) -> list:
    r = await client.get(f"{SUPABASE_URL}/rest/v1/{tabel}", params=params, headers=_headers(token))
    _cek(r)
    return r.json()


async def rpc(token: str, fungsi: str, body: dict):
    r = await client.post(f"{SUPABASE_URL}/rest/v1/rpc/{fungsi}", json=body, headers=_headers(token))
    _cek(r)
    return r.json() if r.content else None
