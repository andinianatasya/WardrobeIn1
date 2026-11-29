import { RPC_ERRORS } from '../config/constants.js';

export function mapAuthError(error) {
  const m = (error?.message || '').toLowerCase();
  if (m.includes('invalid login')) return 'Email atau kata sandi salah.';
  if (m.includes('email not confirmed')) return 'Email belum dikonfirmasi. Cek kotak masuk Anda.';
  if (m.includes('already registered')) return 'Email sudah terdaftar. Silakan masuk.';
  if (m.includes('database error')) return 'Pendaftaran gagal disimpan. Coba lagi atau gunakan email lain.';
  if (m.includes('rate limit')) return 'Terlalu banyak percobaan. Coba lagi beberapa saat.';
  if (m.includes('fetch')) return 'Tidak dapat terhubung ke server. Periksa koneksi internet.';
  return error?.message || 'Terjadi kesalahan. Coba lagi.';
}

export function mapRpcError(error, overrides = {}) {
  const map = { ...RPC_ERRORS, ...overrides };
  return (error?.hint && map[error.hint]) || error?.message || 'Terjadi kesalahan.';
}
