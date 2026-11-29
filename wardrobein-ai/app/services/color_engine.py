"""Mesin analisis warna foto pakaian:
- Penghapusan latar belakang berbasis rata-rata aktual bin tepi + jarak perseptual CIELAB (memperbaiki bug latar #FFFFFF).
- Ekstraksi warna dominan deterministik via K-means (k=3) agar hasil HEX merepresentasikan warna nyata pakaian.
- Klasifikasi label warna & kelompok (netral | hangat | dingin) selaras dengan frontend.
"""
import colorsys
import io
from collections import Counter

from PIL import Image, ImageOps

from .chromatic_harmony import lab_delta_e, parse_hex, rgb_to_lab

Image.MAX_IMAGE_PIXELS = 25_000_000   # Tolak gambar raksasa (decompression bomb)

# Nama warna -> kelompok. Nilai kelompok HARUS cocok dengan tabel aturan_warna (huruf kecil).
LABEL_KE_KELOMPOK = {
    "Hitam": "netral",
    "Putih": "netral",
    "Abu-abu": "netral",
    "Krem/Beige": "netral",
    "Merah": "hangat",
    "Pink": "hangat",
    "Oranye": "hangat",
    "Kuning": "hangat",
    "Cokelat": "hangat",
    "Hijau": "dingin",
    "Biru": "dingin",
    "Navy": "dingin",
    "Ungu": "dingin",
}

_BG_DELTA_E_THRESHOLD = 14.0


def classify_single_pixel(r: int, g: int, b: int) -> str:
    h, s, v = colorsys.rgb_to_hsv(r / 255.0, g / 255.0, b / 255.0)
    hue_deg = h * 360.0

    if v < 0.22:
        return "Hitam"
    if s < 0.08:
        return "Putih" if v > 0.82 else "Abu-abu"
    if s < 0.16 and v > 0.85:
        if (315.0 <= hue_deg <= 360.0) or (0.0 <= hue_deg <= 15.0):
            return "Pink"
        if 18.0 <= hue_deg <= 55.0:
            return "Krem/Beige"
        return "Putih"
    if s < 0.22 and v <= 0.85:
        if (315.0 <= hue_deg <= 360.0) or (0.0 <= hue_deg <= 15.0):
            return "Pink"
        if 18.0 <= hue_deg <= 55.0 and v > 0.58:
            return "Krem/Beige"
        if s >= 0.10 and 68.0 < hue_deg <= 165.0:
            return "Hijau"
        if s >= 0.12 and 165.0 < hue_deg <= 255.0:
            return "Navy" if v < 0.45 else "Biru"
        return "Abu-abu"

    if (0.0 <= hue_deg <= 15.0) or (335.0 <= hue_deg <= 360.0):
        return "Pink" if (v > 0.68 and s < 0.68) else "Merah"
    if 15.0 < hue_deg <= 42.0:
        if v < 0.58:
            return "Cokelat"
        if s < 0.45 and v > 0.72:
            return "Krem/Beige"
        return "Oranye"
    if 42.0 < hue_deg <= 68.0:
        if v < 0.58:
            return "Cokelat"
        if s < 0.42 and v > 0.75:
            return "Krem/Beige"
        return "Kuning"
    if 68.0 < hue_deg <= 165.0:
        return "Hijau"
    if 165.0 < hue_deg <= 255.0:
        return "Navy" if v < 0.45 else "Biru"
    if 255.0 < hue_deg < 335.0:
        return "Pink" if (hue_deg >= 295.0 and v > 0.62) else "Ungu"
    return "Abu-abu"


def classify_hex_to_group(hex_str: str | None) -> str:
    rgb = parse_hex(hex_str)
    if rgb is None:
        return "netral"
    return LABEL_KE_KELOMPOK[classify_single_pixel(*rgb)]


def _estimate_background_lab(raw: bytes, w: int, h: int) -> tuple[float, float, float] | None:
    """Perkirakan warna latar dari piksel tepi tanpa menghitung sudut ganda.
    Memakai rata-rata RGB aktual dari bin dominan agar latar putih murni (#FFFFFF) terdeteksi tepat.
    """
    border_pixels: list[tuple[int, int, int]] = []
    seen: set[tuple[int, int]] = set()

    def collect(x: int, y: int) -> None:
        if (x, y) in seen:
            return
        seen.add((x, y))
        idx = (y * w + x) * 4
        if raw[idx + 3] > 200:
            border_pixels.append((raw[idx], raw[idx + 1], raw[idx + 2]))

    row_edges = {0, min(1, h - 1), max(0, h - 2), h - 1}
    col_edges = {0, min(1, w - 1), max(0, w - 2), w - 1}
    for y in row_edges:
        for x in range(w):
            collect(x, y)
    for x in col_edges:
        for y in range(h):
            collect(x, y)

    if not border_pixels:
        return None

    bins: dict[tuple[int, int, int], list[tuple[int, int, int]]] = {}
    for rgb in border_pixels:
        key = (rgb[0] // 16, rgb[1] // 16, rgb[2] // 16)
        bins.setdefault(key, []).append(rgb)

    dominant_bin = max(bins.values(), key=len)
    if len(dominant_bin) < len(border_pixels) * 0.40:
        return None

    n = len(dominant_bin)
    mean_r = round(sum(p[0] for p in dominant_bin) / n)
    mean_g = round(sum(p[1] for p in dominant_bin) / n)
    mean_b = round(sum(p[2] for p in dominant_bin) / n)
    return rgb_to_lab(mean_r, mean_g, mean_b)


def _kmeans_dominant_rgb(pixels: list[tuple[int, int, int]], k: int = 3, iterations: int = 8) -> tuple[tuple[int, int, int], float]:
    """K-means deterministik di ruang RGB untuk menemukan klaster warna dominan nyata pada pakaian."""
    if not pixels:
        return (255, 255, 255), 1.0

    unique = list(set(pixels))
    if len(unique) <= 1:
        return unique[0], 1.0

    k = min(k, len(unique))
    # Inisialisasi deterministik berdasarkan urutan luminansi (gelap, tengah, terang)
    ordered = sorted(unique, key=lambda c: 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2])
    centroids = [
        [float(c) for c in ordered[int(i * (len(ordered) - 1) / max(1, k - 1))]]
        for i in range(k)
    ]

    counts = [0] * k
    for _ in range(iterations):
        sums = [[0.0, 0.0, 0.0] for _ in range(k)]
        counts = [0] * k
        for r, g, b in pixels:
            best_i = 0
            best_d = 1e18
            for idx, (cr, cg, cb) in enumerate(centroids):
                d = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2
                if d < best_d:
                    best_d = d
                    best_i = idx
            sums[best_i][0] += r
            sums[best_i][1] += g
            sums[best_i][2] += b
            counts[best_i] += 1

        new_centroids = []
        for idx in range(k):
            if counts[idx] > 0:
                new_centroids.append([
                    sums[idx][0] / counts[idx],
                    sums[idx][1] / counts[idx],
                    sums[idx][2] / counts[idx],
                ])
            else:
                new_centroids.append(centroids[idx])
        if all(
            sum((new_centroids[i][c] - centroids[i][c]) ** 2 for c in range(3)) < 0.5
            for i in range(k)
        ):
            centroids = new_centroids
            break
        centroids = new_centroids

    # Pilih klaster dengan jumlah piksel terbesar
    best_cluster = max(range(k), key=lambda i: counts[i])
    dom = tuple(max(0, min(255, round(v))) for v in centroids[best_cluster])
    share = round(counts[best_cluster] / len(pixels), 4)
    return (dom[0], dom[1], dom[2]), share


def analyze_image_color(data: bytes) -> dict:
    """Terima byte gambar -> {'nama_warna', 'kelompok_warna', 'warna_dominan', 'latar_terhapus', 'persentase_dominan'}."""
    with Image.open(io.BytesIO(data)) as raw_img:
        img = ImageOps.exif_transpose(raw_img).convert("RGBA").resize((64, 64), Image.Resampling.BILINEAR)

    w, h = img.size
    raw = img.tobytes()
    bg_lab = _estimate_background_lab(raw, w, h)

    x0, x1 = int(w * 0.20), int(w * 0.80)
    y0, y1 = int(h * 0.20), int(h * 0.80)

    center_opaque: list[tuple[int, int, int]] = []
    foreground: list[tuple[int, int, int]] = []

    for y in range(y0, y1):
        for x in range(x0, x1):
            idx = (y * w + x) * 4
            r, g, b, a = raw[idx], raw[idx + 1], raw[idx + 2], raw[idx + 3]
            if a < 128:
                continue
            center_opaque.append((r, g, b))
            if bg_lab is None or lab_delta_e(rgb_to_lab(r, g, b), bg_lab) >= _BG_DELTA_E_THRESHOLD:
                foreground.append((r, g, b))

    bg_removed = bg_lab is not None and len(foreground) >= max(8, int(len(center_opaque) * 0.08))
    selected_pixels = foreground if bg_removed else center_opaque

    if not selected_pixels:
        return {
            "nama_warna": "Putih",
            "kelompok_warna": "netral",
            "warna_dominan": "#FFFFFF",
            "latar_terhapus": False,
            "persentase_dominan": 1.0,
        }

    (dr, dg, db), share = _kmeans_dominant_rgb(selected_pixels, k=3)
    label = classify_single_pixel(dr, dg, db)

    # Jika klaster dominan hanya sedikit menang, periksa juga konsistensi mayoritas label
    if share < 0.35:
        votes = Counter(classify_single_pixel(*p) for p in selected_pixels)
        top_label, top_count = votes.most_common(1)[0]
        if top_count / len(selected_pixels) > 0.50:
            label = top_label
            label_pixels = [p for p in selected_pixels if classify_single_pixel(*p) == label]
            (dr, dg, db), _ = _kmeans_dominant_rgb(label_pixels, k=1)
            share = round(top_count / len(selected_pixels), 4)

    return {
        "nama_warna": label,
        "kelompok_warna": LABEL_KE_KELOMPOK[label],
        "warna_dominan": f"#{dr:02X}{dg:02X}{db:02X}",
        "latar_terhapus": bg_removed,
        "persentase_dominan": share,
    }
