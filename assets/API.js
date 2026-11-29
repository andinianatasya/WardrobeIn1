/* ===== Klien API AI (layanan Python/FastAPI) =====
   Mengirim token login Supabase pengguna; API memverifikasinya dan memanggil Supabase atas nama pengguna.
   Kosongkan AI_API_URL untuk mematikan API (halaman otomatis memakai perhitungan di browser). */
const AI_API_URL = 'http://127.0.0.1:8000';   // ganti dengan alamat API setelah di-deploy (tanpa garis miring di akhir)

async function aiFetch(path, { method = 'GET', json, form } = {}) {
  if (!AI_API_URL) throw new Error('API AI dimatikan.');
  const { data } = await db.auth.getSession();
  const token = data.session && data.session.access_token;
  if (!token) throw new Error('Belum login.');
  const headers = { Authorization: 'Bearer ' + token };
  if (json) headers['Content-Type'] = 'application/json';
  const res = await fetch(AI_API_URL + path, { method, headers, body: json ? JSON.stringify(json) : form });
  if (!res.ok) {
    let m = '';
    try { const j = await res.json(); m = typeof j.detail === 'string' ? j.detail : JSON.stringify(j.detail); } catch {}
    throw new Error(m || 'API AI error ' + res.status);
  }
  return res.json();
}

/* opsi: { jumlah, id_style, kelompok_atasan, kelompok_bawahan, id_jangkar, variasi, seed } */
const aiRekomendasi = (opsi = {}) => aiFetch('/v1/recommendations', { method: 'POST', json: opsi });

/* blob foto → { nama_warna, kelompok_warna, warna_dominan } */
function aiAnalisisFoto(blob) {
  const f = new FormData();
  f.append('file', blob, 'foto.jpg');
  return aiFetch('/v1/analyze-image', { method: 'POST', form: f });
}