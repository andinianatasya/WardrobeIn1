import { CLOTHING_STATUS, RECOMMENDATION_COUNT } from '../config/constants.js';
import { getSupabaseClient } from '../config/supabase.config.js';
import { mapRpcError } from '../utils/error.util.js';
import { fetchAiRecommendations, isAiApiEnabled } from './ai.service.js';
import { getAppUserId } from './auth.service.js';
import { createSignedUrlMap } from './storage.service.js';

export async function evaluateColorHarmony(kelompokAtasan, kelompokBawahan) {
  const db = getSupabaseClient();
  const { data, error } = await db.rpc('evaluate_color_harmony', {
    p_kelompok_atasan: kelompokAtasan,
    p_kelompok_bawahan: kelompokBawahan,
  });
  if (error) return 'err';
  return data; // null jika tone None
}

/**
 * POP: use_outfit_pop memeriksa kepemilikan, membuat outfit + riwayat, dan mengubah status pakaian menjadi 'dipakai'.
 */
export async function useOutfitPop({
  idAtasan,
  idBawahan,
  sumber,
  namaOutfit = null,
  idStyle = null,
  skor = null,
  errorOverrides = {},
}) {
  const db = getSupabaseClient();
  const { error } = await db.rpc('use_outfit_pop', {
    p_id_atasan: idAtasan,
    p_id_bawahan: idBawahan,
    p_nama_outfit: namaOutfit,
    p_sumber: sumber,
    p_id_style: idStyle,
    p_skor: skor,
  });

  if (error) {
    return { ok: false, message: mapRpcError(error, errorOverrides) };
  }
  return { ok: true };
}

function colorPairKey(top, bottom) {
  return top.kelompok_warna && bottom.kelompok_warna
    ? `${top.kelompok_warna}|${bottom.kelompok_warna}`
    : null;
}

/** Cadangan lokal: menghitung rekomendasi outfit di browser memakai RPC evaluate_color_harmony. */
async function fetchLocalRecommendations({ authId, count, isVariation, harmonyCache }) {
  const idUser = await getAppUserId(authId);
  if (idUser == null) throw new Error('Data akun tidak ditemukan.');

  const db = getSupabaseClient();
  const { data, error } = await db
    .from('pakaian')
    .select('id_pakaian, nama_item, warna_dominan, kelompok_warna, url_foto, kategori(tipe)')
    .eq('id_user', idUser)
    .eq('status', CLOTHING_STATUS.CLOSET);

  if (error) throw new Error('Lemari tidak dapat dimuat: ' + error.message);

  const all = data || [];
  const tops = all.filter((x) => x.kategori && x.kategori.tipe === 'atasan');
  const bottoms = all.filter((x) => x.kategori && x.kategori.tipe === 'bawahan');

  if (!tops.length || !bottoms.length) {
    return {
      recs: [],
      nAtasan: tops.length,
      nBawahan: bottoms.length,
      toneNone: false,
      toneName: '',
      harmErr: false,
    };
  }

  const todo = new Set();
  tops.forEach((t) =>
    bottoms.forEach((b) => {
      const k = colorPairKey(t, b);
      if (k && !(k in harmonyCache)) todo.add(k);
    })
  );

  await Promise.all(
    [...todo].map(async (k) => {
      const [a, b] = k.split('|');
      harmonyCache[k] = await evaluateColorHarmony(a, b);
    })
  );

  const values = Object.values(harmonyCache);
  const toneNone = values.some((x) => x === null);
  const harmErr = values.some((x) => x === 'err');
  const sample = values.find((x) => x && typeof x === 'object');
  const toneName = sample?.nama_tone || '';

  const getInfo = (t, b) => {
    const k = colorPairKey(t, b);
    const h = k ? harmonyCache[k] : null;
    return h && typeof h === 'object' ? h : null;
  };
  const getScore = (t, b) => {
    const h = getInfo(t, b);
    return h && h.skor != null ? Number(h.skor) : toneNone ? null : 0;
  };

  const noise = isVariation ? 0.12 : 0.02;
  const combos = [];
  tops.forEach((t) =>
    bottoms.forEach((b) => {
      const s = getScore(t, b);
      const h = getInfo(t, b);
      combos.push({
        t,
        b,
        s,
        label: h ? h.label : null,
        alasan: '',
        rank: (s ?? 0) + Math.random() * noise,
      });
    })
  );

  combos.sort((x, y) => y.rank - x.rank);

  const selected = [];
  for (const c of combos) {
    if (selected.length >= count) break;
    if (!selected.some((p) => p.t === c.t || p.b === c.b)) selected.push(c);
  }
  for (const c of combos) {
    if (selected.length >= count) break;
    if (!selected.includes(c)) selected.push(c);
  }

  return {
    recs: selected,
    nAtasan: tops.length,
    nBawahan: bottoms.length,
    toneNone,
    toneName,
    harmErr,
  };
}

/**
 * Mengambil rekomendasi outfit: memanggil API Python (FastAPI) terlebih dahulu,
 * dan otomatis fallback ke perhitungan lokal di browser jika API tidak aktif atau gagal.
 */
export async function getMixRecommendations({
  authId,
  count = RECOMMENDATION_COUNT,
  isVariation = false,
  harmonyCache = {},
  urlCache = {},
}) {
  let result;
  let mode = 'lokal';
  let apiErr = '';

  try {
    if (isAiApiEnabled()) {
      const r = await fetchAiRecommendations({ jumlah: count, variasi: isVariation });
      result = {
        recs: r.rekomendasi.map((x) => ({
          t: x.atasan,
          b: x.bawahan,
          s: x.skor_warna,
          label: x.label,
          alasan: x.alasan,
        })),
        nAtasan: r.jumlah_atasan,
        nBawahan: r.jumlah_bawahan,
        toneNone: r.tone_none,
        toneName: r.tone || '',
        harmErr: false,
      };
      mode = 'api';
    } else {
      result = await fetchLocalRecommendations({ authId, count, isVariation, harmonyCache });
    }
  } catch (err) {
    if (!isAiApiEnabled()) {
      throw err;
    }
    console.warn('API AI gagal, memakai perhitungan lokal:', err.message);
    mode = 'lokal';
    apiErr = err.message;
    result = await fetchLocalRecommendations({ authId, count, isVariation, harmonyCache });
  }

  const paths = result.recs.flatMap((c) => [c.t.url_foto, c.b.url_foto]);
  await createSignedUrlMap(paths, urlCache);

  return { ...result, mode, apiErr };
}
