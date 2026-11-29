"""Repository Supabase (memakai Bearer token pengguna agar RLS selalu aktif, tanpa service_role)."""
import httpx

from ..config.settings import settings
from ..middleware.errors import ApiError


class SupabaseRepository:
    def __init__(self, base_url: str, publishable_key: str, timeout: float = 15.0):
        self._base_url = base_url.rstrip("/")
        self._key = publishable_key
        self._timeout = timeout
        self._client: httpx.AsyncClient | None = None

    def _get_client(self) -> httpx.AsyncClient:
        if self._client is None or self._client.is_closed:
            self._client = httpx.AsyncClient(timeout=httpx.Timeout(self._timeout))
        return self._client

    async def close(self) -> None:
        if self._client is not None and not self._client.is_closed:
            await self._client.aclose()
        self._client = None

    def _headers(self, token: str) -> dict[str, str]:
        return {
            "apikey": self._key,
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        }

    @staticmethod
    def _check_response(response: httpx.Response) -> None:
        if response.status_code < 400:
            return
        try:
            payload = response.json()
            msg = payload.get("message") or payload.get("hint") or response.text
        except Exception:
            msg = response.text
        status = response.status_code if response.status_code in (401, 403, 404, 409, 422) else 502
        raise ApiError(status, f"Supabase: {msg}")

    async def verify_token(self, token: str) -> str | None:
        """Verifikasi JWT ke Supabase Auth.
        - 200      -> kembalikan auth user id (uuid)
        - 401/403  -> kembalikan None (token tidak valid / kedaluwarsa)
        - >= 500   -> lempar ApiError(502) agar gangguan server tidak salah dianggap 401
        """
        r = await self._get_client().get(
            f"{self._base_url}/auth/v1/user",
            headers={"apikey": self._key, "Authorization": f"Bearer {token}"},
        )
        if r.status_code == 200:
            return r.json().get("id")
        if r.status_code in (401, 403):
            return None
        raise ApiError(502, "Layanan autentikasi Supabase sedang bermasalah.")

    async def rest_get(self, token: str, table: str, params: dict) -> list[dict]:
        r = await self._get_client().get(
            f"{self._base_url}/rest/v1/{table}",
            params=params,
            headers=self._headers(token),
        )
        self._check_response(r)
        return r.json()

    async def rpc(self, token: str, fn_name: str, body: dict):
        r = await self._get_client().post(
            f"{self._base_url}/rest/v1/rpc/{fn_name}",
            json=body,
            headers=self._headers(token),
        )
        self._check_response(r)
        return r.json() if r.content else None

    async def get_user_profile(self, token: str, auth_id: str) -> dict | None:
        """Ambil profil user (id_user, id_tone, bio) dengan fallback aman bila kolom bio belum ada."""
        try:
            rows = await self.rest_get(
                token, "users", {"select": "id_user,id_tone,bio", "auth_id": f"eq.{auth_id}"}
            )
            return rows[0] if rows else None
        except ApiError:
            rows = await self.rest_get(
                token, "users", {"select": "id_user,id_tone", "auth_id": f"eq.{auth_id}"}
            )
            return rows[0] if rows else None

    async def get_active_closet(self, token: str, id_user: int) -> list[dict]:
        return await self.rest_get(
            token,
            "pakaian",
            {
                "select": "id_pakaian,nama_item,warna_dominan,kelompok_warna,url_foto,id_style,kategori(tipe,nama_kategori)",
                "id_user": f"eq.{id_user}",
                "status": "eq.closet",
            },
        )

    async def get_tones(self, token: str) -> list[dict]:
        try:
            return await self.rest_get(token, "tone_warna", {"select": "id_tone,nama_tone"})
        except ApiError:
            return []

    async def get_active_color_rules(self, token: str, id_tone: int) -> list[dict] | None:
        """Ambil aturan_warna aktif untuk satu tone. Kembalikan None bila RLS menolak baca langsung."""
        try:
            return await self.rest_get(
                token,
                "aturan_warna",
                {
                    "select": "kelompok_warna_atasan,kelompok_warna_bawahan,skor_keserasian",
                    "id_tone": f"eq.{id_tone}",
                    "status": "eq.true",
                },
            )
        except ApiError:
            return None

    async def get_styles(self, token: str) -> list[dict]:
        try:
            return await self.rest_get(token, "style", {"select": "id_style,nama_style"})
        except ApiError:
            return []

    async def get_recent_wear_history(self, token: str, id_user: int, limit: int = 50) -> list[dict]:
        try:
            return await self.rest_get(
                token,
                "riwayat_pemakaian",
                {
                    "select": "tanggal_pakai,status,outfit(outfit_item(posisi,id_pakaian))",
                    "id_user": f"eq.{id_user}",
                    "order": "tanggal_pakai.desc",
                    "limit": str(limit),
                },
            )
        except ApiError:
            return []


supabase_repo = SupabaseRepository(
    base_url=settings.supabase_url,
    publishable_key=settings.supabase_publishable_key,
)
