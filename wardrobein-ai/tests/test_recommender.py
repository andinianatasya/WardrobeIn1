import unittest
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from app.middleware.errors import ApiError
from app.schemas.wardrobe import RekomendasiReq
from app.services.recommender_service import generate_recommendations


@dataclass
class _FakeUser:
    id: str = "auth-uuid-1"
    token: str = "fake-jwt"


class _FakeRepo:
    def __init__(
        self,
        *,
        profile=None,
        closet=None,
        tones=None,
        rules=None,
        styles=None,
        history=None,
        rpc_fail=False,
    ):
        self._profile = profile
        self._closet = closet or []
        self._tones = tones or []
        self._rules = rules
        self._styles = styles or []
        self._history = history or []
        self._rpc_fail = rpc_fail
        self.rpc_calls = 0

    async def get_user_profile(self, token, auth_id):
        return self._profile

    async def get_active_closet(self, token, id_user):
        return self._closet

    async def get_tones(self, token):
        return self._tones

    async def get_active_color_rules(self, token, id_tone):
        return self._rules

    async def get_styles(self, token):
        return self._styles

    async def get_recent_wear_history(self, token, id_user, limit=50):
        return self._history

    async def rpc(self, token, fn_name, body):
        self.rpc_calls += 1
        if self._rpc_fail:
            raise ApiError(502, "RPC down")
        return {"skor": 0.85, "label": "Serasi", "nama_tone": "Warm"}


def _item(pid, tipe, nama, hex_col, grp, style=None):
    return {
        "id_pakaian": pid,
        "nama_item": nama,
        "warna_dominan": hex_col,
        "kelompok_warna": grp,
        "url_foto": f"1/{pid}.jpg",
        "id_style": style,
        "kategori": {"tipe": tipe, "nama_kategori": "Kemeja" if tipe == "atasan" else "Celana"},
    }


class TestRecommenderService(unittest.IsolatedAsyncioTestCase):
    async def test_uses_direct_rules_without_rpc_fanout(self):
        repo = _FakeRepo(
            profile={"id_user": 1, "id_tone": 3, "bio": "Suka gaya formal kantor"},
            tones=[{"id_tone": 3, "nama_tone": "Warm"}],
            styles=[{"id_style": 1, "nama_style": "minimalist"}, {"id_style": 3, "nama_style": "formal"}],
            rules=[
                {"kelompok_warna_atasan": "netral", "kelompok_warna_bawahan": "hangat", "skor_keserasian": 0.92},
                {"kelompok_warna_atasan": "hangat", "kelompok_warna_bawahan": "dingin", "skor_keserasian": 0.45},
            ],
            closet=[
                _item(1, "atasan", "Kemeja Putih", "#FFFFFF", "netral", style=3),
                _item(2, "atasan", "Kaos Merah", "#FF0000", "hangat", style=4),
                _item(10, "bawahan", "Chino Khaki", "#C2A884", "hangat", style=3),
                _item(11, "bawahan", "Celana Cyan", "#00FFFF", "dingin", style=4),
            ],
        )
        res = await generate_recommendations(_FakeUser(), RekomendasiReq(jumlah=2, seed=42), repo=repo)
        self.assertEqual(repo.rpc_calls, 0)  # Zero N+1 RPC fan-out!
        self.assertFalse(res["tone_none"])
        self.assertFalse(res["harm_err"])
        self.assertEqual(res["tone"], "Warm")
        self.assertEqual(res["rekomendasi"][0]["atasan"]["id_pakaian"], 1)
        self.assertEqual(res["rekomendasi"][0]["bawahan"]["id_pakaian"], 10)
        self.assertIsNotNone(res["rekomendasi"][0]["skor_kromatik"])
        self.assertIsNotNone(res["rekomendasi"][0]["jenis_harmoni"])

    async def test_rotation_penalizes_recently_worn_pair(self):
        now = datetime.now(timezone.utc)
        yesterday = (now - timedelta(days=1)).isoformat()
        repo = _FakeRepo(
            profile={"id_user": 1, "id_tone": 3, "bio": None},
            tones=[{"id_tone": 3, "nama_tone": "Warm"}],
            rules=[{"kelompok_warna_atasan": "netral", "kelompok_warna_bawahan": "netral", "skor_keserasian": 0.9}],
            closet=[
                _item(1, "atasan", "Kaos Putih", "#FFFFFF", "netral"),
                _item(2, "atasan", "Kemeja Putih", "#F4F1EA", "netral"),
                _item(10, "bawahan", "Celana Hitam", "#111111", "netral"),
                _item(11, "bawahan", "Celana Charcoal", "#36454F", "netral"),
            ],
            history=[
                {
                    "tanggal_pakai": yesterday,
                    "status": "selesai",
                    "outfit": {
                        "outfit_item": [
                            {"posisi": "atasan", "id_pakaian": 1},
                            {"posisi": "bawahan", "id_pakaian": 10},
                        ]
                    },
                }
            ],
        )
        res = await generate_recommendations(_FakeUser(), RekomendasiReq(jumlah=2, seed=7), repo=repo)
        top_pick = res["rekomendasi"][0]
        # Unworn pair (2, 11) should outrank recently worn pair (1, 10)
        self.assertEqual((top_pick["atasan"]["id_pakaian"], top_pick["bawahan"]["id_pakaian"]), (2, 11))
        self.assertGreater(top_pick["skor_rotasi"], 0.90)

    async def test_tone_none_still_ranks_with_chromatic_harmony(self):
        repo = _FakeRepo(
            profile={"id_user": 1, "id_tone": None, "bio": None},
            tones=[{"id_tone": 4, "nama_tone": "None"}],
            closet=[
                _item(1, "atasan", "Kemeja Putih", "#FFFFFF", "netral"),
                _item(2, "atasan", "Kaos Neon Merah", "#FF0000", "hangat"),
                _item(10, "bawahan", "Celana Navy", "#1E2A44", "dingin"),
                _item(11, "bawahan", "Celana Neon Hijau", "#00FF22", "dingin"),
            ],
        )
        res = await generate_recommendations(_FakeUser(), RekomendasiReq(jumlah=2, seed=1), repo=repo)
        self.assertTrue(res["tone_none"])
        self.assertIsNone(res["rekomendasi"][0]["skor_warna"])
        self.assertGreater(res["rekomendasi"][0]["skor_kromatik"], 0.85)
        self.assertEqual(res["rekomendasi"][0]["atasan"]["id_pakaian"], 1)

    async def test_rpc_error_sets_harm_err_instead_of_fake_zero(self):
        repo = _FakeRepo(
            profile={"id_user": 1, "id_tone": 3, "bio": None},
            tones=[{"id_tone": 3, "nama_tone": "Warm"}],
            rules=None,  # Simulate RLS blocking direct aturan_warna query -> triggers RPC fallback
            rpc_fail=True,
            closet=[
                _item(1, "atasan", "Kemeja Putih", "#FFFFFF", "netral"),
                _item(10, "bawahan", "Chino Khaki", "#C2A884", "hangat"),
            ],
        )
        res = await generate_recommendations(_FakeUser(), RekomendasiReq(jumlah=1, seed=1), repo=repo)
        self.assertTrue(res["harm_err"])
        # Must fallback to real HEX chromatic score (>0.8), NEVER fake 0.0
        self.assertGreater(res["rekomendasi"][0]["skor_warna"], 0.80)

    async def test_anchor_not_found_raises_404(self):
        repo = _FakeRepo(
            profile={"id_user": 1, "id_tone": None},
            closet=[_item(1, "atasan", "Baju", "#111111", "netral")],
        )
        with self.assertRaises(ApiError) as ctx:
            await generate_recommendations(_FakeUser(), RekomendasiReq(id_jangkar=999), repo=repo)
        self.assertEqual(ctx.exception.status, 404)


if __name__ == "__main__":
    unittest.main()
