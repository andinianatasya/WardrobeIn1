import {
  CLOTHING_STATUS,
  NONE_TONE_REGEX,
  RE_ATASAN,
  RE_BAWAHAN,
  SKIN_TONE_DEFINITIONS,
  TONE_STORAGE_KEY,
} from '../config/constants.js';
import { getSupabaseClient } from '../config/supabase.config.js';
import { mapAuthError } from '../utils/error.util.js';

export async function fetchProfileData(authUser, fallbackName) {
  const db = getSupabaseClient();
  const baseCols = 'id_user, username, email, nama_profil, id_tone';
  let bioSupported = true;

  let res = await db
    .from('users')
    .select(`${baseCols}, bio`)
    .eq('auth_id', authUser.id)
    .maybeSingle();

  if (res.error) {
    bioSupported = false;
    res = await db
      .from('users')
      .select(baseCols)
      .eq('auth_id', authUser.id)
      .maybeSingle();
  }

  const user = res.data || {
    id_user: null,
    username: fallbackName,
    email: authUser.email,
    nama_profil: fallbackName,
    id_tone: null,
  };

  const toneRes = await db.from('tone_warna').select('id_tone, nama_tone');
  const toneRows = toneRes.data || [];

  const tones = SKIN_TONE_DEFINITIONS.map((def) => {
    const found = toneRows.find((row) => def.re.test(row.nama_tone || ''));
    return { ...def, id: found ? found.id_tone : null };
  });

  const noneRow = toneRows.find(
    (row) =>
      NONE_TONE_REGEX.test(row.nama_tone || '') &&
      !tones.some((t) => t.re.test(row.nama_tone || ''))
  );
  const noneId = noneRow ? noneRow.id_tone : null;

  let rememberedTone = null;
  try {
    rememberedTone = Number(localStorage.getItem(TONE_STORAGE_KEY)) || null;
  } catch {
    rememberedTone = null;
  }

  const isOn = user.id_tone != null && user.id_tone !== noneId;
  const firstToneId = (tones.find((t) => t.id != null) || {}).id ?? null;
  const initialToneId = isOn
    ? user.id_tone
    : tones.some((t) => t.id === rememberedTone)
      ? rememberedTone
      : firstToneId;

  return {
    user,
    bioSupported,
    tones,
    noneId,
    baseline: {
      nama: user.nama_profil || user.username || '',
      bio: user.bio || '',
      on: isOn,
      toneId: initialToneId,
    },
  };
}

export async function updateProfile(authId, payload, rememberedToneId) {
  const db = getSupabaseClient();
  const { data, error } = await db
    .from('users')
    .update(payload)
    .eq('auth_id', authId)
    .select();

  if (error || !data || !data.length) {
    return {
      ok: false,
      message: error
        ? mapAuthError(error)
        : 'Perubahan tidak tersimpan. Periksa policy RLS dan grant update tabel users.',
    };
  }

  try {
    if (rememberedToneId != null) {
      localStorage.setItem(TONE_STORAGE_KEY, String(rememberedToneId));
    }
  } catch {
    // Abaikan jika localStorage tidak tersedia
  }

  return { ok: true };
}

export async function fetchActiveClosetStats(idUser) {
  if (idUser == null) return null;

  const db = getSupabaseClient();
  const [pakaianRes, kategoriRes] = await Promise.all([
    db.from('pakaian').select('id_kategori, status').eq('id_user', idUser),
    db.from('kategori').select('id_kategori, nama_kategori, tipe'),
  ]);

  if (pakaianRes.error || kategoriRes.error) return null;

  const katMap = Object.fromEntries(
    (kategoriRes.data || []).map((k) => [k.id_kategori, `${k.tipe || ''} ${k.nama_kategori || ''}`])
  );
  const activeStatuses = [CLOTHING_STATUS.CLOSET];
  const aktif = (pakaianRes.data || []).filter((x) =>
    activeStatuses.includes(String(x.status || '').toLowerCase())
  );

  return {
    total: aktif.length,
    at: aktif.filter((x) => RE_ATASAN.test(katMap[x.id_kategori] || '')).length,
    bw: aktif.filter((x) => RE_BAWAHAN.test(katMap[x.id_kategori] || '')).length,
  };
}
