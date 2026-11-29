import { ENV, assertSupabaseEnv } from './env.config.js';

export const SUPABASE_URL = ENV.SUPABASE_URL;
export const SUPABASE_PUBLISHABLE_KEY = ENV.SUPABASE_PUBLISHABLE_KEY;
export const REMEMBER_KEY = 'wardrobein_remember';

function createClient(remember) {
  assertSupabaseEnv();
  return window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      storage: remember ? window.localStorage : window.sessionStorage,
      persistSession: true,
      autoRefreshToken: true,
    },
  });
}

let rememberSession = true;
try {
  rememberSession = localStorage.getItem(REMEMBER_KEY) !== '0';
} catch {
  rememberSession = true;
}

let supabaseClient = null;

export function getRememberSession() {
  return rememberSession;
}

export function getSupabaseClient() {
  if (!supabaseClient) {
    supabaseClient = createClient(rememberSession);
  }
  return supabaseClient;
}

/**
 * Mengatur penyimpanan sesi login ("Ingat sesi saya"):
 * - true  → localStorage (tetap login)
 * - false → sessionStorage (hilang saat browser ditutup)
 */
export function configureSessionStorage(rememberMe) {
  try {
    localStorage.setItem(REMEMBER_KEY, rememberMe ? '1' : '0');
  } catch {
    // Abaikan jika storage tidak tersedia
  }

  // Hapus sisa sesi di penyimpanan yang tidak dipakai
  const stale = rememberMe ? window.sessionStorage : window.localStorage;
  try {
    Object.keys(stale)
      .filter((k) => k.startsWith('sb-') && k.endsWith('-auth-token'))
      .forEach((k) => stale.removeItem(k));
  } catch {
    // Abaikan jika storage tidak dapat diakses
  }

  rememberSession = rememberMe;
  supabaseClient = createClient(rememberMe);
  return supabaseClient;
}
