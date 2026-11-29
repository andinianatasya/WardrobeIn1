import { ROUTES } from '../config/constants.js';
import { configureSessionStorage, getSupabaseClient } from '../config/supabase.config.js';
import { mapAuthError } from '../utils/error.util.js';
import { pageUrl } from '../utils/path.util.js';

const RECOVERY_FLAG_KEY = 'wardrobein_recovery_active';

export function validatePasswordStrength(password) {
  const value = String(password || '');
  const hasMinLength = value.length >= 8;
  const hasSymbol = /[^A-Za-z0-9]/.test(value);
  return {
    ok: hasMinLength && hasSymbol,
    hasMinLength,
    hasSymbol,
    message:
      hasMinLength && hasSymbol
        ? ''
        : 'Kata sandi minimal 8 karakter dan mengandung simbol.',
  };
}

/** Mendeteksi apakah URL saat ini membawa parameter callback reset kata sandi dari Supabase. */
export function hasRecoveryCallbackParams(
  search = typeof window !== 'undefined' ? window.location.search : '',
  hash = typeof window !== 'undefined' ? window.location.hash : ''
) {
  const q = new URLSearchParams(search || '');
  const h = new URLSearchParams(String(hash || '').replace(/^#/, ''));
  return (
    q.get('type') === 'recovery' ||
    h.get('type') === 'recovery' ||
    q.get('error_code') === 'otp_expired' ||
    h.get('error_code') === 'otp_expired'
  );
}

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

let initAuthPromise = null;

/**
 * Memastikan pengguna sudah login. Jika belum, arahkan ke halaman login (index.html)
 * dan kembalikan Promise yang tidak selesai agar halaman tidak sempat ter-render.
 * Hasilnya di-cache per page load agar navbar dan controller halaman berbagi 1 request saja.
 */
export function initAuth() {
  if (initAuthPromise) return initAuthPromise;

  initAuthPromise = (async () => {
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
  })();

  return initAuthPromise;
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
  const cleanEmail = String(email || '').trim().toLowerCase();
  const db = getSupabaseClient();
  const { error } = await db.auth.resetPasswordForEmail(cleanEmail, {
    redirectTo: pageUrl(ROUTES.RESET),
  });
  if (error) {
    return { ok: false, message: mapAuthError(error) };
  }
  return {
    ok: true,
    message:
      'Tautan reset kata sandi telah dikirim ke email Anda. Periksa kotak masuk atau folder spam.',
  };
}

function cleanCurrentUrl() {
  try {
    window.history.replaceState(null, '', window.location.pathname);
  } catch {
    // Abaikan bila history API tidak tersedia
  }
}

function setRecoveryFlag(active) {
  try {
    if (active) sessionStorage.setItem(RECOVERY_FLAG_KEY, '1');
    else sessionStorage.removeItem(RECOVERY_FLAG_KEY);
  } catch {
    // Abaikan bila sessionStorage tidak tersedia
  }
}

function hasRecoveryFlag() {
  try {
    return sessionStorage.getItem(RECOVERY_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Memverifikasi sesi pemulihan kata sandi dari tautan email Supabase
 * (mendukung alur Implicit #access_token, PKCE ?code, maupun ?token_hash).
 */
export async function verifyPasswordRecoverySession() {
  const db = getSupabaseClient();
  const query = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));

  // 1) Tangani parameter error dari Supabase (mis. link kedaluwarsa / sudah dipakai)
  const errCode = query.get('error_code') || hash.get('error_code') || '';
  const errName = query.get('error') || hash.get('error') || '';
  const errDesc = query.get('error_description') || hash.get('error_description') || '';
  if (errCode || errName || errDesc) {
    setRecoveryFlag(false);
    cleanCurrentUrl();
    return {
      ok: false,
      message: mapAuthError({ message: `${errCode} ${errDesc || errName}`.trim() }),
    };
  }

  // 2) Alur token_hash (?token_hash=...&type=recovery)
  const tokenHash = query.get('token_hash');
  if (tokenHash && query.get('type') === 'recovery') {
    const { data, error } = await db.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' });
    cleanCurrentUrl();
    if (error || !data?.session) {
      setRecoveryFlag(false);
      return {
        ok: false,
        message: mapAuthError(error || { message: 'otp_expired' }),
      };
    }
    setRecoveryFlag(true);
    return { ok: true, email: data.user?.email || data.session.user?.email || '' };
  }

  // 3) Alur PKCE (?code=...)
  const code = query.get('code');
  if (code) {
    const { data, error } = await db.auth.exchangeCodeForSession(code);
    cleanCurrentUrl();
    if (error || !data?.session) {
      setRecoveryFlag(false);
      return {
        ok: false,
        message: mapAuthError(error || { message: 'otp_expired' }),
      };
    }
    setRecoveryFlag(true);
    return { ok: true, email: data.user?.email || data.session.user?.email || '' };
  }

  // 4) Alur Implicit (#access_token=...&type=recovery) atau refresh halaman saat sesi pemulihan aktif
  const hasImplicitToken = hash.get('type') === 'recovery' || Boolean(hash.get('access_token'));
  const session = await new Promise((resolve) => {
    let settled = false;
    let timer = null;
    let subscription = null;

    const finish = (s) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      if (subscription) subscription.unsubscribe();
      resolve(s || null);
    };

    const { data: listener } = db.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && hasImplicitToken)) {
        finish(s);
      }
    });
    subscription = listener?.subscription || null;

    db.auth
      .getSession()
      .then(({ data }) => {
        if (data?.session && (hasImplicitToken || hasRecoveryFlag())) {
          finish(data.session);
        } else if (!hasImplicitToken) {
          finish(null);
        }
      })
      .catch(() => finish(null));

    if (hasImplicitToken) {
      timer = setTimeout(async () => {
        const s = await getSession().catch(() => null);
        finish(s);
      }, 4000);
    }
  });

  if (hasImplicitToken) cleanCurrentUrl();

  if (!session) {
    setRecoveryFlag(false);
    return {
      ok: false,
      message:
        'Tautan reset kata sandi tidak ditemukan atau sudah kedaluwarsa. Silakan minta tautan baru.',
    };
  }

  setRecoveryFlag(true);
  return { ok: true, email: session.user?.email || '' };
}

/** Menyimpan kata sandi baru dari sesi pemulihan, lalu keluar agar pengguna masuk ulang dengan sandi baru. */
export async function completePasswordReset(newPassword) {
  const db = getSupabaseClient();
  const { error } = await db.auth.updateUser({ password: newPassword });
  if (error) {
    return { ok: false, message: mapAuthError(error) };
  }

  setRecoveryFlag(false);
  await db.auth.signOut().catch(() => {});
  return { ok: true };
}

export async function clearRecoverySession() {
  setRecoveryFlag(false);
  const db = getSupabaseClient();
  await db.auth.signOut().catch(() => {});
}

export async function changePassword({ email, currentPassword, newPassword }) {
  const db = getSupabaseClient();
  const check = await db.auth.signInWithPassword({ email, password: currentPassword });
  if (check.error) {
    return { ok: false, message: 'Kata sandi saat ini salah.' };
  }

  const { error } = await db.auth.updateUser({ password: newPassword });
  if (error) {
    return { ok: false, message: mapAuthError(error) };
  }

  return { ok: true, message: 'Kata sandi berhasil diperbarui.' };
}

export async function logout() {
  setRecoveryFlag(false);
  const db = getSupabaseClient();
  await db.auth.signOut();
  window.location.href = pageUrl(ROUTES.LOGIN);
}
