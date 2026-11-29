import { COLOR_NAMES, COLOR_PRESETS } from '../config/constants.js';

export function hexToRgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

function rgbToHsv(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const mx = Math.max(rn, gn, bn);
  const mn = Math.min(rn, gn, bn);
  const d = mx - mn;
  const s = mx === 0 ? 0 : d / mx;
  const v = mx;

  let h = 0;
  if (d !== 0) {
    if (mx === rn) h = ((gn - bn) / d) % 6;
    else if (mx === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return [h, s, v];
}

/**
 * Memetakan warna HEX ke kelompok warna baku: 'netral' | 'hangat' | 'dingin'.
 * Diselaraskan 1:1 dengan aturan HSV di wardrobein-ai/app/services/color_engine.py.
 */
export function getColorGroupFromHex(hex) {
  const [r, g, b] = hexToRgb(hex);
  const [hue, s, v] = rgbToHsv(r, g, b);

  if (v < 0.22) return 'netral'; // Hitam
  if (s < 0.08) return 'netral'; // Putih / Abu-abu
  if (s < 0.16 && v > 0.85) {
    if (hue >= 315 || hue <= 15) return 'hangat'; // Pink
    if (hue >= 18 && hue <= 55) return 'netral'; // Krem/Beige
    return 'netral'; // Putih
  }
  if (s < 0.22 && v <= 0.85) {
    if (hue >= 315 || hue <= 15) return 'hangat'; // Pink
    if (hue >= 18 && hue <= 55 && v > 0.58) return 'netral'; // Krem/Beige
    if (s >= 0.10 && hue > 68 && hue <= 165) return 'dingin'; // Hijau kusam / Sage
    if (s >= 0.12 && hue > 165 && hue <= 255) return 'dingin'; // Navy / Dusty Blue
    return 'netral'; // Abu-abu
  }

  if (hue <= 15 || hue >= 335) return 'hangat'; // Merah / Pink
  if (hue > 15 && hue <= 42) {
    if (v >= 0.58 && s < 0.45 && v > 0.72) return 'netral'; // Krem/Beige
    return 'hangat'; // Cokelat / Oranye
  }
  if (hue > 42 && hue <= 68) {
    if (v >= 0.58 && s < 0.42 && v > 0.75) return 'netral'; // Krem/Beige
    return 'hangat'; // Cokelat / Kuning
  }
  if (hue > 68 && hue <= 255) return 'dingin'; // Hijau / Navy / Biru
  if (hue > 255 && hue < 335) {
    return hue >= 295 && v > 0.62 ? 'hangat' : 'dingin'; // Pink vs Ungu
  }
  return 'netral';
}

export function findNearestPresetIndex(hex) {
  const a = hexToRgb(hex);
  let best = null;
  let bestDist = 1e9;

  COLOR_PRESETS.forEach((preset, idx) => {
    const b = hexToRgb(preset.hex);
    const dist = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    if (dist < bestDist) {
      bestDist = dist;
      best = idx;
    }
  });

  return bestDist < 70 ? best : null;
}

export function getColorName(hex) {
  const a = hexToRgb(hex || '#808080');
  let best = COLOR_NAMES[0][0];
  let bestDist = 1e9;

  for (const [name, sampleHex] of COLOR_NAMES) {
    const b = hexToRgb(sampleHex);
    const dist = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      best = name;
    }
  }

  return best;
}

/** Memindai warna dominan dari bagian tengah elemen <img> menggunakan kuantisasi piksel. */
export function scanDominantColorFromImage(imgElement, scanFraction = 0.6) {
  if (!imgElement || !imgElement.naturalWidth) return null;

  const margin = (1 - scanFraction) / 2;
  const size = 40;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;

  const ctx = canvas.getContext('2d');
  const w = imgElement.naturalWidth;
  const h = imgElement.naturalHeight;
  ctx.drawImage(imgElement, w * margin, h * margin, w * scanFraction, h * scanFraction, 0, 0, size, size);

  const data = ctx.getImageData(0, 0, size, size).data;
  const buckets = {};
  for (let i = 0; i < data.length; i += 4) {
    const key = ((data[i] >> 5) << 6) | ((data[i + 1] >> 5) << 3) | (data[i + 2] >> 5);
    const b = buckets[key] || (buckets[key] = { n: 0, r: 0, g: 0, b: 0 });
    b.n++;
    b.r += data[i];
    b.g += data[i + 1];
    b.b += data[i + 2];
  }

  const top = Object.values(buckets).sort((a, b) => b.n - a.n)[0];
  const hex =
    '#' +
    [top.r, top.g, top.b]
      .map((v) => Math.round(v / top.n).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();

  return {
    hex,
    presetIndex: findNearestPresetIndex(hex),
  };
}
