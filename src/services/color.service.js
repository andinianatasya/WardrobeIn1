import { COLOR_NAMES, COLOR_PRESETS } from '../config/constants.js';

export function hexToRgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

/** Memetakan warna HEX custom ke kelompok warna baku: 'netral' | 'hangat' | 'dingin'. */
export function getColorGroupFromHex(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const l = (mx + mn) / 2;
  const d = mx - mn;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));

  if (s < 0.12 || l < 0.12 || l > 0.92) return 'netral';

  let hue = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  hue = (hue * 60 + 360) % 360;
  return hue <= 100 || hue >= 335 ? 'hangat' : 'dingin';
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
