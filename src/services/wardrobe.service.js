import { CLOTHING_STATUS } from '../config/constants.js';
import { getSupabaseClient } from '../config/supabase.config.js';
import { getAppUserId } from './auth.service.js';
import { createSignedUrlMap, removePhoto, resolvePhotoUrl, uploadClothingPhoto } from './storage.service.js';

export async function fetchCategories() {
  const db = getSupabaseClient();
  const { data } = await db
    .from('kategori')
    .select('id_kategori, nama_kategori, tipe')
    .order('id_kategori');
  return data || [];
}

export async function fetchStyles() {
  const db = getSupabaseClient();
  const { data, error } = await db
    .from('style')
    .select('id_style, nama_style')
    .order('id_style');
  return error ? [] : data || [];
}

/** Ringkasan pakaian aktif di lemari (untuk dropdown jangkar di AI Mix & Match). */
export async function fetchActiveClosetSummary(authId) {
  const idUser = await getAppUserId(authId);
  if (idUser == null) return [];

  const db = getSupabaseClient();
  const { data, error } = await db
    .from('pakaian')
    .select('id_pakaian, nama_item, warna_dominan, id_style, kategori(tipe)')
    .eq('id_user', idUser)
    .eq('status', CLOTHING_STATUS.CLOSET)
    .order('id_pakaian', { ascending: false });

  if (error) return [];
  return (data || []).map((item) => ({
    ...item,
    tipe: item.kategori?.tipe || '',
  }));
}

/** Memuat lemari aktif untuk halaman Manual Studio (dipisahkan atasan & bawahan + signed URL). */
export async function fetchActiveClosetForStudio(authId) {
  const idUser = await getAppUserId(authId);
  if (idUser == null) throw new Error('Data akun tidak ditemukan.');

  const db = getSupabaseClient();
  const { data, error } = await db
    .from('pakaian')
    .select('id_pakaian, nama_item, warna_dominan, kelompok_warna, url_foto, kategori(tipe)')
    .eq('id_user', idUser)
    .eq('status', CLOTHING_STATUS.CLOSET)
    .order('id_pakaian', { ascending: false });

  if (error) throw new Error('Pakaian tidak dapat dimuat: ' + error.message);

  const all = data || [];
  const urlMap = await createSignedUrlMap(all.map((x) => x.url_foto));
  all.forEach((item) => {
    item.foto = resolvePhotoUrl(item.url_foto, urlMap);
  });

  return {
    tops: all.filter((x) => x.kategori && x.kategori.tipe === 'atasan'),
    bottoms: all.filter((x) => x.kategori && x.kategori.tipe === 'bawahan'),
  };
}

/** Memuat daftar katalog pakaian aktif beserta kategori dan signed URL foto. */
export async function fetchCatalogItems(authId) {
  const idUser = await getAppUserId(authId);
  if (idUser == null) {
    throw new Error('Data akun tidak ditemukan. Periksa policy baca tabel users.');
  }

  const db = getSupabaseClient();
  const [pakaianRes, kategoriRes] = await Promise.all([
    db
      .from('pakaian')
      .select('id_pakaian, nama_item, warna_dominan, url_foto, id_kategori')
      .eq('id_user', idUser)
      .eq('status', CLOTHING_STATUS.CLOSET)
      .order('id_pakaian', { ascending: false }),
    db.from('kategori').select('id_kategori, nama_kategori, tipe'),
  ]);

  if (pakaianRes.error || kategoriRes.error) {
    throw new Error('Katalog tidak dapat dimuat: ' + (pakaianRes.error || kategoriRes.error).message);
  }

  const katMap = Object.fromEntries((kategoriRes.data || []).map((k) => [k.id_kategori, k]));
  const items = (pakaianRes.data || []).map((item) => ({
    ...item,
    tipe: (katMap[item.id_kategori] || {}).tipe,
    nama_kategori: (katMap[item.id_kategori] || {}).nama_kategori,
  }));

  const urlMap = await createSignedUrlMap(items.map((x) => x.url_foto));
  items.forEach((item) => {
    item.foto = resolvePhotoUrl(item.url_foto, urlMap);
  });

  return items;
}

/** Menghitung jumlah riwayat outfit yang merujuk pada item pakaian (karena ON DELETE CASCADE). */
export async function countOutfitReferences(idPakaian) {
  const db = getSupabaseClient();
  const { count, error } = await db
    .from('outfit_item')
    .select('id_outfit_item', { count: 'exact', head: true })
    .eq('id_pakaian', idPakaian);

  return error ? 0 : (count || 0);
}

/** Mengunggah foto ke storage dan menyimpan item pakaian baru; rollback foto jika insert DB gagal. */
export async function createClothingItem({
  authId,
  idKategori,
  idStyle = null,
  namaItem,
  warnaDominan,
  kelompokWarna,
  photoBlob,
}) {
  const idUser = await getAppUserId(authId);
  if (idUser == null) {
    throw new Error('Data akun tidak ditemukan. Periksa policy baca tabel users.');
  }

  const path = await uploadClothingPhoto(authId, photoBlob);
  const db = getSupabaseClient();

  const row = {
    id_user: idUser,
    id_kategori: idKategori,
    nama_item: namaItem,
    warna_dominan: warnaDominan,
    kelompok_warna: kelompokWarna,
    url_foto: path,
    status: CLOTHING_STATUS.CLOSET,
  };
  if (idStyle != null) row.id_style = idStyle;

  const { data, error } = await db.from('pakaian').insert(row).select();

  if (error || !data || !data.length) {
    await removePhoto(path); // Bersihkan foto yatim
    throw new Error('Gagal menyimpan: ' + (error ? error.message : 'ditolak oleh kebijakan keamanan tabel.'));
  }

  return data[0];
}

export async function deleteClothingItem(item) {
  const db = getSupabaseClient();
  const { data, error } = await db
    .from('pakaian')
    .delete()
    .eq('id_pakaian', item.id_pakaian)
    .select();

  if (error || !data || !data.length) {
    throw new Error(
      error
        ? 'Gagal menghapus: ' + error.message
        : 'Tidak dihapus. Periksa policy delete tabel pakaian.'
    );
  }

  // Bersihkan foto dari storage tanpa memblokir respons UI
  if (item.url_foto) {
    removePhoto(item.url_foto).catch(() => {});
  }
}
