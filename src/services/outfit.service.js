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
async function fetchLocalRecommendations({
  authId,
  count,
  isVariation,
  idStyle = null,
  idJangkar = null,
  harmonyCache,
}) {
  const idUser = await getAppUserId(authId);
  if (idUser == null) throw new Error('Data akun tidak ditemukan.');

  const db = getSupabaseClient();
  const { data, error } = await db
    .from('pakaian')
    .select('id_pakaian, nama_item, warna_dominan, kelompok_warna, url_foto, id_style, kategori(tipe)')
    .eq('id_user', idUser)
    .eq('status', CLOTHING_STATUS.CLOSET);

  if (error) throw new Error('Lemari tidak dapat dimuat: ' + error.message);

  const all = data || [];
  let tops = all.filter((x) => x.kategori && x.kategori.tipe === 'atasan');
  let bottoms = all.filter((x) => x.kategori && x.kategori.tipe === 'bawahan');
  const nAtasan = tops.length;
  const nBawahan = bottoms.length;

  let anchorSide = null;
  if (idJangkar != null) {
    if (tops.some((x) => x.id_pakaian === idJangkar)) {
      tops = tops.filter((x) => x.id_pakaian === idJangkar);
      anchorSide = 'atasan';
    } else if (bottoms.some((x) => x.id_pakaian === idJangkar)) {
      bottoms = bottoms.filter((x) => x.id_pakaian === idJangkar);
      anchorSide = 'bawahan';
    }
  }

  const styleOk = (item) => idStyle == null || item.id_style == null || item.id_style === idStyle;
  if (anchorSide !== 'atasan') tops = tops.filter(styleOk);
  if (anchorSide !== 'bawahan') bottoms = bottoms.filter(styleOk);

  if (!tops.length || !bottoms.length) {
    return {
      recs: [],
      nAtasan,
      nBawahan,
      toneNone: false,
      toneName: '',
      harmErr: false,
      provider: 'browser-fallback',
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
        skorTotal: s,
        skorKromatik: null,
        skorGaya: null,
        skorRotasi: null,
        jenisHarmoni: null,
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
    nAtasan,
    nBawahan,
    toneNone,
    toneName,
    harmErr,
    provider: 'browser-fallback',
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
  idStyle = null,
  idJangkar = null,
  catatanAcara = '',
  harmonyCache = {},
  urlCache = {},
}) {
  let result;
  let mode = 'lokal';
  let apiErr = '';

  const payload = {
    jumlah: count,
    variasi: isVariation,
  };
  if (idStyle != null) payload.id_style = idStyle;
  if (idJangkar != null) payload.id_jangkar = idJangkar;
  if (catatanAcara && catatanAcara.trim()) payload.catatan_acara = catatanAcara.trim();

  try {
    if (isAiApiEnabled()) {
      const r = await fetchAiRecommendations(payload);
      result = {
        recs: r.rekomendasi.map((x) => ({
          t: x.atasan,
          b: x.bawahan,
          s: x.skor_warna,
          skorTotal: x.skor_total,
          skorKromatik: x.skor_kromatik ?? null,
          skorGaya: x.skor_gaya ?? null,
          skorRotasi: x.skor_rotasi ?? null,
          jenisHarmoni: x.jenis_harmoni ?? null,
          label: x.label,
          alasan: x.alasan,
        })),
        nAtasan: r.jumlah_atasan,
        nBawahan: r.jumlah_bawahan,
        toneNone: r.tone_none,
        toneName: r.tone || '',
        harmErr: Boolean(r.harm_err),
        provider: r.provider || 'deterministic',
      };
      mode = 'api';
    } else {
      result = await fetchLocalRecommendations({
        authId,
        count,
        isVariation,
        idStyle,
        idJangkar,
        harmonyCache,
      });
    }
  } catch (err) {
    if (!isAiApiEnabled()) {
      throw err;
    }
    console.warn('API AI gagal, memakai perhitungan lokal:', err.message);
    mode = 'lokal';
    apiErr = err.message;
    result = await fetchLocalRecommendations({
      authId,
      count,
      isVariation,
      idStyle,
      idJangkar,
      harmonyCache,
    });
  }

  const paths = result.recs.flatMap((c) => [c.t.url_foto, c.b.url_foto]);
  await createSignedUrlMap(paths, urlCache);

  return { ...result, mode, apiErr };
}
