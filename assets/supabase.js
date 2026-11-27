const SUPABASE_URL = 'https://bqbdyhtjajiddgjvpocc.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_s4vrBOzlkeNAkzzbKlWtTg_HrtnUIv3';

const REMEMBER_KEY = 'wardrobein_remember';

function makeClient(remember) {
  return window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      storage: remember ? window.localStorage : window.sessionStorage,
      persistSession: true,
      autoRefreshToken: true
    }
  });
}

let remember = true;
try { remember = localStorage.getItem(REMEMBER_KEY) !== '0'; } catch {}
let db = makeClient(remember);

function showMsg(text, ok = false) {
  const el = document.getElementById('msg');
  el.textContent = text;
  el.className = 'mt-4 text-sm ' + (ok ? 'text-emerald-800' : 'text-rust');
}
function setBusy(busy, label) {
  const b = document.getElementById('submit');
  b.disabled = busy; b.classList.toggle('opacity-60', busy);
  if (label) b.textContent = label;
}
function errId(e) {
  const m = (e.message || '').toLowerCase();
  if (m.includes('invalid login')) return 'Email atau kata sandi salah.';
  if (m.includes('email not confirmed')) return 'Email belum dikonfirmasi. Cek kotak masuk Anda.';
  if (m.includes('already registered')) return 'Email sudah terdaftar. Silakan masuk.';
  if (m.includes('database error')) return 'Pendaftaran gagal disimpan. Coba lagi atau gunakan email lain.';
  if (m.includes('rate limit')) return 'Terlalu banyak percobaan. Coba lagi beberapa saat.';
  if (m.includes('fetch')) return 'Tidak dapat terhubung ke server. Periksa koneksi internet.';
  return e.message || 'Terjadi kesalahan. Coba lagi.';
}
/* Panggil di halaman yang butuh login (studio.html, history.html, dll.) */
async function requireAuth() {
  const { data } = await db.auth.getSession();
  if (!data.session) location.href = 'login.html';
  return data.session;
}
