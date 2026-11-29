import asyncio
import unittest

from app.services.llm_stylist import (
    BaseStylistProvider,
    StylistCandidate,
    StylistPick,
    run_stylist_safely,
    validate_llm_picks,
)


def _cand(t_id: int, b_id: int) -> StylistCandidate:
    return StylistCandidate(
        id_atasan=t_id,
        id_bawahan=b_id,
        nama_atasan=f"Atasan {t_id}",
        warna_atasan="#FFFFFF",
        kelompok_atasan="netral",
        gaya_atasan="minimalist",
        nama_bawahan=f"Bawahan {b_id}",
        warna_bawahan="#1E2A44",
        kelompok_bawahan="dingin",
        gaya_bawahan="minimalist",
        skor_total=0.9,
        skor_warna=0.9,
        skor_kromatik=0.92,
        jenis_harmoni="Netral-Serbaguna",
        skor_rotasi=0.9,
    )


class _SlowProvider(BaseStylistProvider):
    name = "slow-test"

    async def curate(self, candidates, max_results, tone, bio, catatan_acara):
        await asyncio.sleep(2.0)
        return [StylistPick(1, 10, "Terlambat")]


class _CrashingProvider(BaseStylistProvider):
    name = "crash-test"

    async def curate(self, candidates, max_results, tone, bio, catatan_acara):
        raise RuntimeError("Upstream 503")


class _ValidProvider(BaseStylistProvider):
    name = "mock-gemini"

    async def curate(self, candidates, max_results, tone, bio, catatan_acara):
        return [StylistPick(1, 10, "Kombinasi putih dan navy tampil bersih dan rapi.")]


class TestLlmStylistGuardrails(unittest.IsolatedAsyncioTestCase):
    def test_validate_rejects_hallucinated_duplicates_booleans_and_empty_reasons(self):
        valid_pairs = {(1, 10), (2, 20)}
        raw = [
            {"id_atasan": 999, "id_bawahan": 10, "alasan": "Hallucinated ID"},
            {"id_atasan": True, "id_bawahan": 10, "alasan": "Bool ID"},
            {"id_atasan": 1, "id_bawahan": 10, "alasan": "   "},
            {"id_atasan": 1, "id_bawahan": 10, "alasan": "Cocok untuk acara kasual."},
            {"id_atasan": 1, "id_bawahan": 10, "alasan": "Duplicate pair"},
            {"id_atasan": 2, "id_bawahan": 20, "alasan": "<script>alert(1)</script> Tampil modern."},
        ]
        picks = validate_llm_picks(raw, valid_pairs, max_results=3)
        self.assertEqual(len(picks), 2)
        self.assertEqual((picks[0].id_atasan, picks[0].id_bawahan), (1, 10))
        self.assertEqual((picks[1].id_atasan, picks[1].id_bawahan), (2, 20))
        self.assertNotIn("<", picks[1].alasan)
        self.assertNotIn(">", picks[1].alasan)

    async def test_timeout_falls_back_cleanly_to_deterministic(self):
        picks, provider_name = await run_stylist_safely(
            _SlowProvider(), [_cand(1, 10)], 3, "Warm", None, None, timeout_seconds=0.05
        )
        self.assertEqual(picks, [])
        self.assertEqual(provider_name, "deterministic")

    async def test_upstream_crash_falls_back_cleanly_to_deterministic(self):
        picks, provider_name = await run_stylist_safely(
            _CrashingProvider(), [_cand(1, 10)], 3, "Warm", None, None, timeout_seconds=1.0
        )
        self.assertEqual(picks, [])
        self.assertEqual(provider_name, "deterministic")

    async def test_valid_provider_returns_curated_picks(self):
        picks, provider_name = await run_stylist_safely(
            _ValidProvider(), [_cand(1, 10)], 3, "Cool", "Minimalis", "Meeting", timeout_seconds=1.0
        )
        self.assertEqual(provider_name, "mock-gemini")
        self.assertEqual(len(picks), 1)
        self.assertIn("navy", picks[0].alasan)


if __name__ == "__main__":
    unittest.main()
