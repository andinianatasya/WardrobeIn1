import { RPC_ERRORS } from '../config/constants.js';

export function mapAuthError(error) {
  const m = (error?.message || '').toLowerCase();
  if (m.includes('invalid login')) return 'Email atau kata sandi salah.';
  if (m.includes('email not confirmed')) return 'Email belum dikonfirmasi. Cek kotak masuk Anda.';
  if (m.includes('already registered')) return 'Email sudah terdaftar. Silakan masuk.';
  if (m.includes('database error')) return 'Pendaftaran gagal disimpan. Coba lagi atau gunakan email lain.';
  if (m.includes('different from the old password') || m.includes('same password')) {
    return 'Kata sandi baru harus berbeda dari kata sandi sebelumnya.';
  }
  if (m.includes('otp_expired') || m.includes('expired') || m.includes('invalid or has expired')) {
    return 'Tautan reset kata sandi tidak valid atau sudah kedaluwarsa. Silakan minta tautan baru.';
  }
  if (m.includes('weak_password') || m.includes('password should be')) {
    return 'Kata sandi terlalu lemah. Gunakan minimal 8 karakter dan mengandung simbol.';
  }
  if (m.includes('for security purposes') || m.includes('only request this after') || m.includes('rate limit')) {
    return 'Terlalu banyak percobaan. Tunggu beberapa saat lalu coba lagi.';
  }
  if (m.includes('auth session missing')) {
    return 'Sesi pemulihan sudah berakhir. Silakan minta tautan reset kata sandi baru.';
  }
  if (m.includes('fetch')) return 'Tidak dapat terhubung ke server. Periksa koneksi internet.';
  return error?.message || 'Terjadi kesalahan. Coba lagi.';
}

export function mapRpcError(error, overrides = {}) {
  const map = { ...RPC_ERRORS, ...overrides };
  return (error?.hint && map[error.hint]) || error?.message || 'Terjadi kesalahan.';
}
