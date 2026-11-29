import { ENV } from './env.config.js';

export const STORAGE_BUCKET = ENV.STORAGE_BUCKET;
export const SIGNED_URL_TTL = 3600;

export const PHOTO_MAX_BYTES = 450 * 1000; // Target ukuran foto (< batas 500 KB bucket)
export const PHOTO_MAX_SIDE = 1000;        // Sisi terpanjang foto setelah kompresi (px)

export const CLOTHING_STATUS = {
  CLOSET: 'closet',
  WORN: 'dipakai',
};

export const RECOMMENDATION_COUNT = 3; // 1 rekomendasi utama + 2 alternatif
export const PER_ITEM_RETURN = false;  // return_outfit_insert mengembalikan seluruh outfit
export const TIMEZONE = 'Asia/Jakarta';
export const BIO_MAX_LENGTH = 140;
export const TONE_STORAGE_KEY = 'wardrobein_tone';

export const ROUTES = {
  LOGIN: 'index.html',
  REGISTER: 'pages/register.html',
  MIX: 'pages/mix.html',
  STUDIO: 'pages/studio.html',
  KATALOG: 'pages/katalog.html',
  TAMBAH: 'pages/tambah.html',
  HISTORY: 'pages/history.html',
  PROFIL: 'pages/profil.html',
  SOON: 'pages/soon.html',
  RESET: 'pages/reset.html',
};

export const NAV_TABS = [
  ['mix', 'AI Mix & Match', ROUTES.MIX],
  ['studio', 'Manual Studio', ROUTES.STUDIO],
  ['katalog', 'Katalog Lemari', ROUTES.KATALOG],
  ['tambah', 'Tambah Pakaian', ROUTES.TAMBAH],
  ['history', 'Riwayat Outfit', ROUTES.HISTORY],
];

export const OUTFIT_SOURCE_LABELS = {
  ai: 'AI Mix & Match',
  manual: 'Manual Studio',
};

export const CATEGORY_LABELS = {
  atasan: 'Baju',
  bawahan: 'Celana',
};

export const CATEGORY_TYPE_LABELS = {
  atasan: 'Baju (Atasan)',
  bawahan: 'Celana (Bawahan)',
};

// Kelompok warna harus cocok dengan tabel aturan_warna: netral | hangat | dingin
export const COLOR_PRESETS = [
  { n: 'Hitam', hex: '#111111', g: 'netral' },
  { n: 'Putih', hex: '#FFFFFF', g: 'netral' },
  { n: 'Navy', hex: '#1E2A44', g: 'dingin' },
  { n: 'Sage', hex: '#4A6B53', g: 'dingin' },
  { n: 'Khaki', hex: '#C2A884', g: 'hangat' },
  { n: 'Denim', hex: '#3B6785', g: 'dingin' },
  { n: 'Terracotta', hex: '#C4533A', g: 'hangat' },
  { n: 'Charcoal', hex: '#44464D', g: 'netral' },
  { n: 'Cream', hex: '#F2EEE3', g: 'netral' },
];

// Referensi nama warna terdekat untuk tampilan katalog
export const COLOR_NAMES = [
  ['Off-White', '#F4F1EA'], ['White', '#FFFFFF'], ['Cream', '#F2EEE3'], ['Beige', '#D9C7A8'],
  ['Khaki', '#D1B894'], ['Camel', '#C19A6B'], ['Brown', '#6B4A32'], ['Terracotta', '#C4533A'],
  ['Rust', '#A04028'], ['Burgundy', '#6D1F2F'], ['Red', '#C0392B'], ['Dusty Rose', '#D4A5A5'],
  ['Orange', '#D9822B'], ['Mustard', '#D0A02E'], ['Yellow', '#E8C547'], ['Olive', '#556B2F'],
  ['Sage', '#9CAF88'], ['Forest Green', '#1E382B'], ['Teal', '#2E6F73'], ['Sky Blue', '#BFD7EA'],
  ['Light Blue', '#A3CEF1'], ['Denim', '#3B6785'], ['Navy', '#1C2942'], ['Deep Indigo', '#1A2744'],
  ['Royal Blue', '#2F5DA8'], ['Lavender', '#B9A9D1'], ['Purple', '#5B3A78'], ['Light Grey', '#D0D0D0'],
  ['Grey', '#8A8D91'], ['Charcoal', '#36454F'], ['Onyx', '#212121'], ['Black', '#0F0F0F'],
];

export const SKIN_TONE_DEFINITIONS = [
  {
    key: 'cool',
    re: /cool|dingin/i,
    icon: '❄',
    title: 'Cool Undertone',
    sub: 'Rona dingin • Vena kebiruan/ungu • Selaras dengan aksen perak',
    dots: ['#1E2A44', '#0F8F6B', '#8B1E4B', '#8FA3C4', '#FFFFFF'],
    spec: 'Spektrum Dingin & Jewel Tones',
    desc: 'Cocok dengan spektrum dingin, kontras tajam, permata (jewel tones), dan aksen keperakan yang mempertegas garis wajah.',
  },
  {
    key: 'neutral',
    re: /neutral|netral/i,
    icon: '⚖',
    title: 'Neutral Undertone',
    sub: 'Rona seimbang • Vena biru-kehijauan • Luwes dengan perak maupun emas',
    dots: ['#C98B84', '#7FA58A', '#8C7B6E', '#3A3F47', '#F4F1E8'],
    spec: 'Spektrum Halus & Muted',
    desc: 'Harmonis dengan palet lembut, nada seimbang, earth-tone pudar, dan gradasi monokrom tanpa saturasi berlebih.',
  },
  {
    key: 'warm',
    re: /warm|hangat/i,
    icon: '☼',
    title: 'Warm Undertone',
    sub: 'Rona hangat • Vena kehijauan / golden olive • Menawan dengan perhiasan emas',
    dots: ['#A63D26', '#4F6B3E', '#C9A57B', '#D0A02E', '#EDE5D5'],
    spec: 'Earth Tones & Golden Amber',
    desc: 'Sangat bersinar dengan warna earth tones, emas, zaitun, mustard, dan rona hangat terakota yang memantulkan glow kulit Anda secara alami.',
  },
];

export const NONE_TONE_REGEX = /none|tanpa|nonaktif|off/i;
export const RE_ATASAN = /atas|top/i;
export const RE_BAWAHAN = /bawah|bottom/i;

export const RPC_ERRORS = {
  UNAUTHENTICATED: 'Sesi berakhir. Silakan masuk lagi.',
  ITEM_NOT_AVAILABLE: 'Salah satu pakaian sudah tidak ada di lemari aktif. Muat ulang halaman.',
  ITEM_NOT_FOUND: 'Pakaian tidak ditemukan di lemari Anda.',
  INVALID_CATEGORY: 'Kategori pakaian tidak sesuai (atasan/bawahan).',
  INVALID_INPUT: 'Pilihan tidak valid.',
  ALREADY_RETURNED: 'Outfit ini sudah dikembalikan sebelumnya.',
  HISTORY_NOT_FOUND: 'Riwayat tidak ditemukan.',
};
