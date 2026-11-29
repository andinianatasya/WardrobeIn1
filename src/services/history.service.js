import { getSupabaseClient } from '../config/supabase.config.js';
import { mapRpcError } from '../utils/error.util.js';
import { createSignedUrlMap, resolvePhotoUrl } from './storage.service.js';

export function getOutfitItems(row) {
  return (row.outfit && row.outfit.outfit_item) || [];
}

export async function fetchWearHistory(idUser, limit = 30) {
  const db = getSupabaseClient();
  const { data, error } = await db
    .from('riwayat_pemakaian')
    .select(
      'id_riwayat, tanggal_pakai, tanggal_kembali, status, ' +
        'outfit(id_outfit, nama_outfit, sumber, outfit_item(posisi, pakaian(id_pakaian, nama_item, warna_dominan, url_foto, status)))'
    )
    .eq('id_user', idUser)
    .order('tanggal_pakai', { ascending: false })
    .limit(limit);

  if (error) {
    throw new Error('Riwayat tidak dapat dimuat: ' + error.message);
  }

  const rows = data || [];
  const paths = rows.flatMap((row) =>
    getOutfitItems(row).map((i) => i.pakaian && i.pakaian.url_foto)
  );
  const urlMap = await createSignedUrlMap(paths);

  rows.forEach((row) => {
    getOutfitItems(row).forEach((item) => {
      if (item.pakaian) {
        item.pakaian.foto = resolvePhotoUrl(item.pakaian.url_foto, urlMap);
      }
    });
  });

  return rows;
}

/** INSERT: return_outfit_insert → status riwayat 'selesai', seluruh pakaian kembali ke 'closet'. */
export async function returnOutfit(idRiwayat) {
  const db = getSupabaseClient();
  const { error } = await db.rpc('return_outfit_insert', { p_id_riwayat: idRiwayat });
  if (error) return { ok: false, message: mapRpcError(error) };
  return { ok: true };
}

export async function returnAllOutfits(idList) {
  let failed = 0;
  for (const id of idList) {
    const res = await returnOutfit(id);
    if (!res.ok) failed++;
  }
  return { total: idList.length, failed };
}

/** Opsional: mengembalikan satu pakaian saja (butuh RPC return_item_insert di database). */
export async function returnSingleItem(idRiwayat, posisi) {
  const db = getSupabaseClient();
  const { error } = await db.rpc('return_item_insert', {
    p_id_riwayat: idRiwayat,
    p_posisi: posisi,
  });
  if (error) return { ok: false, message: mapRpcError(error) };
  return { ok: true };
}
