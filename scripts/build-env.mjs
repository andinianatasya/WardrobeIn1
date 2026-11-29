/**
 * Menghasilkan src/config/env.generated.js (diabaikan oleh Git) dari file .env / process.env.
 * Hanya variabel publik pada PUBLIC_KEYS yang diekspos ke browser; variabel rahasia/backend
 * TIDAK pernah ditulis ke file frontend.
 *
 * Penggunaan: npm run env
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const ENV_PATH = path.join(ROOT_DIR, '.env');
const OUTPUT_PATH = path.join(ROOT_DIR, 'src', 'config', 'env.generated.js');

const PUBLIC_KEYS = [
  'SUPABASE_URL',
  'SUPABASE_PUBLISHABLE_KEY',
  'AI_API_URL',
  'STORAGE_BUCKET',
];

const REQUIRED_KEYS = ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY'];

function parseDotEnv(content) {
  const result = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;

    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (key) result[key] = value;
  }
  return result;
}

function loadEnv() {
  const fromFile = fs.existsSync(ENV_PATH)
    ? parseDotEnv(fs.readFileSync(ENV_PATH, 'utf8'))
    : {};

  const merged = { ...fromFile };
  for (const key of PUBLIC_KEYS) {
    if (process.env[key] !== undefined) {
      merged[key] = process.env[key];
    }
  }
  return merged;
}

function main() {
  const env = loadEnv();

  const missing = REQUIRED_KEYS.filter((k) => !String(env[k] || '').trim());
  if (missing.length) {
    console.error(
      `[build-env] Variabel wajib belum diisi di .env: ${missing.join(', ')}\n` +
        'Salin .env.example menjadi .env, isi nilainya, lalu jalankan: npm run env'
    );
    process.exit(1);
  }

  const pubKey = String(env.SUPABASE_PUBLISHABLE_KEY || '').trim();
  if (/^sb_secret_/i.test(pubKey) || /service_role/i.test(pubKey)) {
    console.error(
      '[build-env] BAHAYA: SUPABASE_PUBLISHABLE_KEY terlihat seperti secret/service_role key!\n' +
        'Gunakan publishable/anon key saja untuk frontend.'
    );
    process.exit(1);
  }

  const publicEnv = {
    SUPABASE_URL: String(env.SUPABASE_URL || '').trim().replace(/\/+$/, ''),
    SUPABASE_PUBLISHABLE_KEY: pubKey,
    AI_API_URL: String(env.AI_API_URL || '').trim().replace(/\/+$/, ''),
    STORAGE_BUCKET: String(env.STORAGE_BUCKET || 'wardrobe-media').trim(),
  };

  const output = [
    '// AUTO-GENERATED dari .env oleh scripts/build-env.mjs — JANGAN edit manual atau commit ke Git!',
    `export const ENV = Object.freeze(${JSON.stringify(publicEnv, null, 2)});`,
    '',
  ].join('\n');

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, output, 'utf8');
  console.log('[build-env] Berhasil membuat src/config/env.generated.js dari .env');
}

main();
