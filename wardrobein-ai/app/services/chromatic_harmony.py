"""Mesin ilmu warna berbasis HEX (sRGB -> CIE L*a*b* & HSL) untuk harmoni kromatik & kontras."""
import colorsys
import math
import re
from dataclasses import dataclass

_HEX_RE = re.compile(r"^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$")


@dataclass(frozen=True)
class ChromaticResult:
    score: float
    harmony_type: str
    delta_l: float
    delta_e: float


def parse_hex(hex_str: str | None) -> tuple[int, int, int] | None:
    if not hex_str:
        return None
    raw = hex_str.strip()
    m = _HEX_RE.match(raw)
    if not m:
        return None
    body = m.group(1)
    if len(body) == 3:
        body = "".join(ch * 2 for ch in body)
    return int(body[0:2], 16), int(body[2:4], 16), int(body[4:6], 16)


def _linearize_srgb(channel_0_to_1: float) -> float:
    if channel_0_to_1 <= 0.04045:
        return channel_0_to_1 / 12.92
    return ((channel_0_to_1 + 0.055) / 1.055) ** 2.4


def rgb_to_lab(r: int, g: int, b: int) -> tuple[float, float, float]:
    """Konversi sRGB (0..255) ke CIE L*a*b* (illuminant D65)."""
    rl = _linearize_srgb(r / 255.0)
    gl = _linearize_srgb(g / 255.0)
    bl = _linearize_srgb(b / 255.0)

    # sRGB -> XYZ (D65)
    x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047
    y = (rl * 0.2126729 + gl * 0.7151522 + bl * 0.0721750) / 1.00000
    z = (rl * 0.0193339 + gl * 0.1191920 + bl * 0.9503041) / 1.08883

    def f(t: float) -> float:
        return t ** (1.0 / 3.0) if t > 0.008856 else (7.787 * t) + (16.0 / 116.0)

    fx, fy, fz = f(x), f(y), f(z)
    l_star = (116.0 * fy) - 16.0
    a_star = 500.0 * (fx - fy)
    b_star = 200.0 * (fy - fz)
    return l_star, a_star, b_star


def lab_delta_e(lab1: tuple[float, float, float], lab2: tuple[float, float, float]) -> float:
    return math.sqrt(
        (lab1[0] - lab2[0]) ** 2 + (lab1[1] - lab2[1]) ** 2 + (lab1[2] - lab2[2]) ** 2
    )


def _is_neutral_hsl(s: float, l: float) -> bool:
    return s < 0.14 or l < 0.14 or l > 0.90


def _circular_hue_diff(h1_deg: float, h2_deg: float) -> float:
    diff = abs(h1_deg - h2_deg) % 360.0
    return min(diff, 360.0 - diff)


def _contrast_bonus(delta_l: float) -> float:
    """Kontras terang-gelap optimal di 18..75 L* (+0.08); terlalu datar (<8) sedikit penalti."""
    if 18.0 <= delta_l <= 75.0:
        return 0.06
    if delta_l > 75.0:
        return 0.04
    if delta_l >= 10.0:
        return 0.02
    return -0.05


def evaluate_hex_harmony(hex_top: str | None, hex_bottom: str | None) -> ChromaticResult:
    """Hitung skor harmoni warna aktual (0..1) dari pasangan HEX atasan & bawahan."""
    rgb1 = parse_hex(hex_top)
    rgb2 = parse_hex(hex_bottom)
    if rgb1 is None or rgb2 is None:
        return ChromaticResult(score=0.70, harmony_type="Standar", delta_l=0.0, delta_e=0.0)

    lab1 = rgb_to_lab(*rgb1)
    lab2 = rgb_to_lab(*rgb2)
    delta_l = abs(lab1[0] - lab2[0])
    delta_e = lab_delta_e(lab1, lab2)

    # colorsys.rgb_to_hls mengembalikan (h, l, s)
    h1, l1, s1 = colorsys.rgb_to_hls(rgb1[0] / 255.0, rgb1[1] / 255.0, rgb1[2] / 255.0)
    h2, l2, s2 = colorsys.rgb_to_hls(rgb2[0] / 255.0, rgb2[1] / 255.0, rgb2[2] / 255.0)
    n1 = _is_neutral_hsl(s1, l1)
    n2 = _is_neutral_hsl(s2, l2)

    if n1 and n2:
        # Netral + Netral: kontras tinggi (hitam+putih/krem) sangat serasi; abu-abu mirip lebih datar
        base = 0.87 if delta_l >= 18.0 else (0.80 if delta_l >= 8.0 else 0.74)
        harmony = "Netral-Minimalis"
    elif n1 or n2:
        # Netral + Warna: pasangan kapsul paling fleksibel
        base = 0.90 + _contrast_bonus(delta_l)
        harmony = "Netral-Serbaguna"
    else:
        hue_diff = _circular_hue_diff(h1 * 360.0, h2 * 360.0)
        avg_sat = (s1 + s2) / 2.0
        both_neon = s1 > 0.78 and s2 > 0.78
        both_muted = s1 <= 0.45 and s2 <= 0.45

        if hue_diff <= 18.0:
            # Monokromatik / Tonal: semakin bagus bila ada beda terang-gelap
            base = (0.88 if delta_l >= 14.0 else 0.79) - (0.08 if both_neon else 0.0)
            harmony = "Monokromatik"
        elif hue_diff <= 55.0:
            # Analog: warna bertetangga di roda warna (mis. camel + terracotta)
            base = 0.85 + _contrast_bonus(delta_l) - (0.14 if both_neon else 0.0)
            harmony = "Analog"
        elif both_muted and hue_diff <= 95.0:
            # Harmoni Muted / Earth-Tone (mis. navy + sage/olive, dusty blue + forest green)
            base = 0.83 + _contrast_bonus(delta_l)
            harmony = "Harmoni Muted"
        elif 155.0 <= hue_diff <= 205.0:
            # Komplementer: seberang roda warna — elegan jika tidak keduanya neon
            base = 0.85 + (_contrast_bonus(delta_l) * 0.5) - (0.24 if both_neon else 0.0)
            harmony = "Komplementer"
        elif 110.0 <= hue_diff < 155.0:
            # Split-komplementer / Triadik — penalti kuat bila keduanya neon jenuh tinggi
            base = 0.76 + (_contrast_bonus(delta_l) * 0.5) - (0.28 if both_neon else 0.0)
            harmony = "Triadik"
        else:
            # Zona kontras (55..110 derajat): aman bila kalem/earth tone, tajam bila jenuh tinggi
            base = 0.74 - (avg_sat * 0.30) + max(0.0, _contrast_bonus(delta_l) * 0.5) - (0.12 if both_neon else 0.0)
            harmony = "Kontras Tajam"

    clamped = round(max(0.20, min(0.98, base)), 4)
    return ChromaticResult(
        score=clamped,
        harmony_type=harmony,
        delta_l=round(delta_l, 2),
        delta_e=round(delta_e, 2),
    )


def harmony_label(score: float | None) -> str | None:
    if score is None:
        return None
    if score >= 0.80:
        return "Serasi"
    if score >= 0.55:
        return "Cukup Serasi"
    return "Kontras"
