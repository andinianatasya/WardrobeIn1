import { ENV as RAW_ENV } from './env.generated.js';

export const ENV = Object.freeze({
  SUPABASE_URL: String(RAW_ENV?.SUPABASE_URL || '').trim().replace(/\/+$/, ''),
  SUPABASE_PUBLISHABLE_KEY: String(RAW_ENV?.SUPABASE_PUBLISHABLE_KEY || '').trim(),
  AI_API_URL: String(RAW_ENV?.AI_API_URL || '').trim().replace(/\/+$/, ''),
  STORAGE_BUCKET: String(RAW_ENV?.STORAGE_BUCKET || 'wardrobe-media').trim(),
});

export function assertSupabaseEnv() {
  if (!ENV.SUPABASE_URL || !ENV.SUPABASE_PUBLISHABLE_KEY) {
    throw new Error(
      'Konfigurasi Supabase belum tersedia. Isi file .env lalu jalankan "npm run env".'
    );
  }
}
