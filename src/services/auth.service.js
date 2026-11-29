import { ROUTES } from '../config/constants.js';
import { configureSessionStorage, getSupabaseClient } from '../config/supabase.config.js';
import { mapAuthError } from '../utils/error.util.js';
import { pageUrl } from '../utils/path.util.js';

export async function getSession() {
  const db = getSupabaseClient();
  const { data } = await db.auth.getSession();
  return data?.session || null;
}

export async function getAccessToken() {
  const session = await getSession();
  return session?.access_token || null;
}

export async function redirectIfAuthenticated() {
  const session = await getSession();
  if (session) {
    window.location.href = pageUrl(ROUTES.STUDIO);
    return true;
  }
  return false;
}

/**
 * Memastikan pengguna sudah login. Jika belum, arahkan ke halaman login (index.html)
 * dan kembalikan Promise yang tidak selesai agar halaman tidak sempat ter-render.
 */
export async function initAuth() {
  const session = await getSession();
  if (!session) {
    window.location.href = pageUrl(ROUTES.LOGIN);
    return new Promise(() => {});
  }

  const user = session.user;
  let userName = user.user_metadata?.username || user.email || '';

  try {
    const db = getSupabaseClient();
    const { data } = await db
      .from('users')
      .select('nama_profil, username')
      .eq('auth_id', user.id)
      .maybeSingle();
    if (data) userName = data.nama_profil || data.username || userName;
  } catch {
    // Gunakan fallback metadata/email bila gagal membaca tabel users
  }

  return { session, user, userName };
}

export async function getAppUserId(authId) {
  const db = getSupabaseClient();
  const { data, error } = await db
    .from('users')
    .select('id_user')
    .eq('auth_id', authId)
    .maybeSingle();

  if (error || !data) return null;
  return data.id_user;
}

/** Aturan normalisasi username (sama dengan trigger handle_new_user di database). */
export function toUsername(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_.]/g, '')
    .slice(0, 43);
}

export async function loginWithPassword({ email, password, rememberMe }) {
  const db = configureSessionStorage(rememberMe);
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) {
    return { ok: false, message: mapAuthError(error) };
  }
  return { ok: true };
}

export async function registerAccount({ email, password, username, namaProfil }) {
  const db = getSupabaseClient();
  const { data, error } = await db.auth.signUp({
    email,
    password,
    options: { data: { username, nama_profil: namaProfil } },
  });

  if (error) {
    return { status: 'error', message: mapAuthError(error) };
  }

  // Email sudah terdaftar: Supabase mengembalikan user tanpa identities
  if (data.user && data.user.identities && data.user.identities.length === 0) {
    return { status: 'error', message: 'Email sudah terdaftar. Silakan masuk.' };
  }

  // Konfirmasi email aktif → user harus cek email dulu
  if (!data.session) {
    return {
      status: 'confirm_email',
      message: 'Akun dibuat. Cek email Anda untuk konfirmasi, lalu masuk.',
    };
  }

  // Akun langsung jadi → keluar dulu agar pengguna login dari halaman masuk
  await db.auth.signOut();
  return { status: 'registered' };
}

export async function requestPasswordReset(email) {
  const db = getSupabaseClient();
  const { error } = await db.auth.resetPasswordForEmail(email, {
    redirectTo: pageUrl(ROUTES.RESET),
  });
  if (error) {
    return { ok: false, message: mapAuthError(error) };
  }
  return { ok: true, message: 'Tautan reset kata sandi telah dikirim ke email Anda.' };
}

export async function changePassword({ email, currentPassword, newPassword }) {
  const db = getSupabaseClient();
  const check = await db.auth.signInWithPassword({ email, password: currentPassword });
  if (check.error) {
    return { ok: false, message: 'Kata sandi saat ini salah.' };
  }

  const { error } = await db.auth.updateUser({ password: newPassword });
  if (error) {
    const msg = /different/i.test(error.message)
      ? 'Kata sandi baru harus berbeda dari yang lama.'
      : mapAuthError(error);
    return { ok: false, message: msg };
  }

  return { ok: true, message: 'Kata sandi berhasil diperbarui.' };
}

export async function logout() {
  const db = getSupabaseClient();
  await db.auth.signOut();
  window.location.href = pageUrl(ROUTES.LOGIN);
}
