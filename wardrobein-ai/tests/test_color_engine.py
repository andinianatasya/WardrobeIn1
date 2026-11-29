import io
import unittest

from PIL import Image, ImageDraw

from app.services.chromatic_harmony import evaluate_hex_harmony, harmony_label, parse_hex
from app.services.color_engine import analyze_image_color, classify_hex_to_group


def _make_garment_on_bg(bg_rgb, garment_rgb, size=100, fmt="JPEG") -> bytes:
    img = Image.new("RGB", (size, size), bg_rgb)
    draw = ImageDraw.Draw(img)
    # Garment occupies center ~40% so center 60% crop still contains plenty of background
    draw.rectangle([30, 30, 70, 70], fill=garment_rgb)
    buf = io.BytesIO()
    img.save(buf, format=fmt)
    return buf.getvalue()


class TestColorEngine(unittest.TestCase):
    def test_pure_white_background_is_removed_correctly(self):
        """Regression test for the #FFFFFF quantization bug (240 vs 255 -> delta 45 >= 42)."""
        raw = _make_garment_on_bg(bg_rgb=(255, 255, 255), garment_rgb=(30, 42, 68), fmt="PNG")
        res = analyze_image_color(raw)
        self.assertTrue(res["latar_terhapus"])
        self.assertEqual(res["nama_warna"], "Navy")
        self.assertEqual(res["kelompok_warna"], "dingin")
        # Dominant hex should be close to Navy (30, 42, 68), NOT White
        r, g, b = parse_hex(res["warna_dominan"])
        self.assertLess(r, 70)
        self.assertLess(g, 85)
        self.assertLess(b, 110)

    def test_white_garment_on_white_background_graceful_fallback(self):
        raw = _make_garment_on_bg(bg_rgb=(255, 255, 255), garment_rgb=(252, 252, 252), fmt="PNG")
        res = analyze_image_color(raw)
        self.assertEqual(res["nama_warna"], "Putih")
        self.assertEqual(res["kelompok_warna"], "netral")

    def test_terracotta_on_cream_background(self):
        raw = _make_garment_on_bg(bg_rgb=(245, 240, 230), garment_rgb=(196, 83, 58), fmt="PNG")
        res = analyze_image_color(raw)
        self.assertTrue(res["latar_terhapus"])
        self.assertEqual(res["kelompok_warna"], "hangat")

    def test_classify_hex_to_group_consistency(self):
        self.assertEqual(classify_hex_to_group("#111111"), "netral")
        self.assertEqual(classify_hex_to_group("#FFFFFF"), "netral")
        self.assertEqual(classify_hex_to_group("#F2EEE3"), "netral")
        self.assertEqual(classify_hex_to_group("#C4533A"), "hangat")
        self.assertEqual(classify_hex_to_group("#1E2A44"), "dingin")
        self.assertEqual(classify_hex_to_group("#4A6B53"), "dingin")


class TestChromaticHarmony(unittest.TestCase):
    def test_neutral_plus_color_scores_high(self):
        res = evaluate_hex_harmony("#FFFFFF", "#1E2A44")
        self.assertGreaterEqual(res.score, 0.90)
        self.assertEqual(res.harmony_type, "Netral-Serbaguna")
        self.assertEqual(harmony_label(res.score), "Serasi")

    def test_analogous_navy_and_sage_beats_neon_clash(self):
        calm = evaluate_hex_harmony("#1E2A44", "#4A6B53")
        clash = evaluate_hex_harmony("#FF0000", "#00FF22")
        self.assertGreater(calm.score, clash.score)

    def test_invalid_hex_falls_back_gracefully(self):
        res = evaluate_hex_harmony(None, "not-a-hex")
        self.assertEqual(res.score, 0.70)
        self.assertEqual(res.harmony_type, "Standar")


if __name__ == "__main__":
    unittest.main()
