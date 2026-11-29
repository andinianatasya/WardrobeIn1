"""Mesin warna berbasis aturan (HSV) — dipindahkan dari wardrobe_app.py (tanpa Tkinter).
Catatan: ini heuristik berbasis aturan, bukan model pembelajaran mesin."""
import colorsys
import io
from collections import Counter

from PIL import Image, ImageOps

Image.MAX_IMAGE_PIXELS = 25_000_000   # tolak gambar raksasa (decompression bomb)

# Nama warna → kelompok. Nilai kelompok HARUS sama dengan tabel aturan_warna (huruf kecil).
LABEL_KE_KELOMPOK = {
    "Hitam": "netral", "Putih": "netral", "Abu-abu": "netral", "Krem/Beige": "netral",
    "Merah": "hangat", "Pink": "hangat", "Oranye": "hangat", "Kuning": "hangat", "Cokelat": "hangat",
    "Hijau": "dingin", "Biru": "dingin", "Navy": "dingin", "Ungu": "dingin",
}


def classify_single_pixel(r, g, b):
    h, s, v = colorsys.rgb_to_hsv(r / 255.0, g / 255.0, b / 255.0)
    hue_deg = h * 360

    if v < 0.22:
        return "Hitam"
    if s < 0.08:
        return "Putih" if v > 0.82 else "Abu-abu"
    if s < 0.16 and v > 0.85:
        if (315 <= hue_deg <= 360) or (0 <= hue_deg <= 15):
            return "Pink"
        if 18 <= hue_deg <= 50:
            return "Krem/Beige"
        return "Putih"
    if s < 0.20 and v <= 0.85:
        if (315 <= hue_deg <= 360) or (0 <= hue_deg <= 15):
            return "Pink"
        if 18 <= hue_deg <= 50 and v > 0.60:
            return "Krem/Beige"
        # TAMBAHAN (tidak ada di versi desktop): hijau/biru yang kusam (mis. sage, dusty blue) tidak lagi dianggap abu-abu
        if s >= 0.10 and 68 < hue_deg <= 165:
            return "Hijau"
        if s >= 0.12 and 165 < hue_deg <= 255:
            return "Navy" if v < 0.45 else "Biru"
        return "Abu-abu"

    if (0 <= hue_deg <= 15) or (335 <= hue_deg <= 360):
        return "Pink" if (v > 0.68 and s < 0.68) else "Merah"
    elif 15 < hue_deg <= 42:
        if v < 0.58:
            return "Cokelat"
        if s < 0.45 and v > 0.72:
            return "Krem/Beige"
        return "Oranye"
    elif 42 < hue_deg <= 68:
        if v < 0.58:
            return "Cokelat"
        if s < 0.42 and v > 0.75:
            return "Krem/Beige"
        return "Kuning"
    elif 68 < hue_deg <= 165:
        return "Hijau"
    elif 165 < hue_deg <= 255:
        return "Navy" if v < 0.45 else "Biru"
    elif 255 < hue_deg < 335:
        return "Pink" if (hue_deg >= 295 and v > 0.62) else "Ungu"
    return "Abu-abu"


def analyze_image_color(data: bytes) -> dict:
    """Terima byte gambar → {'nama_warna', 'kelompok_warna', 'warna_dominan' (#RRGGBB)}."""
    img = Image.open(io.BytesIO(data))
    img = ImageOps.exif_transpose(img).convert("RGBA").resize((64, 64), Image.Resampling.BILINEAR)
    w, h = img.size
    raw = img.tobytes()

    def px(x, y):
        i = (y * w + x) * 4
        return raw[i], raw[i + 1], raw[i + 2], raw[i + 3]

    # 1) perkirakan warna latar dari tepi gambar
    border = []
    for x in range(w):
        for y in (0, 1, h - 2, h - 1):
            r, g, b, a = px(x, y)
            if a > 200:
                border.append((r, g, b))
    for y in range(h):
        for x in (0, 1, w - 2, w - 1):
            r, g, b, a = px(x, y)
            if a > 200:
                border.append((r, g, b))

    bg = None
    if border:
        kuantisasi = [((r // 16) * 16, (g // 16) * 16, (b // 16) * 16) for r, g, b in border]
        warna, jumlah = Counter(kuantisasi).most_common(1)[0]
        if jumlah > len(border) * 0.45:
            bg = warna

    # 2) piksel di 60% bagian tengah "memilih" nama warnanya
    votes, sums = Counter(), {}
    x0, x1, y0, y1 = int(w * 0.20), int(w * 0.80), int(h * 0.20), int(h * 0.80)

    def pilih(lewati_latar: bool):
        for y in range(y0, y1):
            for x in range(x0, x1):
                r, g, b, a = px(x, y)
                if a < 128:
                    continue
                if lewati_latar and bg is not None and abs(r - bg[0]) + abs(g - bg[1]) + abs(b - bg[2]) < 42:
                    continue
                label = classify_single_pixel(r, g, b)
                votes[label] += 1
                s = sums.setdefault(label, [0, 0, 0])
                s[0] += r; s[1] += g; s[2] += b

    pilih(True)
    if not votes:
        pilih(False)
    if not votes:
        return {"nama_warna": "Putih", "kelompok_warna": "netral", "warna_dominan": "#FFFFFF"}

    label, n = votes.most_common(1)[0]
    r, g, b = (round(v / n) for v in sums[label])     # rata-rata RGB piksel pemenang → kode HEX
    return {"nama_warna": label, "kelompok_warna": LABEL_KE_KELOMPOK[label],
            "warna_dominan": f"#{r:02X}{g:02X}{b:02X}"}
