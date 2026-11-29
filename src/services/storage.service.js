import { SIGNED_URL_TTL, STORAGE_BUCKET } from '../config/constants.js';
import { getSupabaseClient } from '../config/supabase.config.js';

export const isHttpUrl = (value) => /^https?:/.test(value || '');

/**
 * Membuat signed URL secara batch untuk path foto pada private bucket.
 * Dapat menerima object `cache` agar path yang sudah pernah ditandatangani tidak di-request ulang.
 */
export async function createSignedUrlMap(paths, cache = {}) {
  const need = [...new Set(paths)].filter((p) => p && !isHttpUrl(p) && !(p in cache));
  if (need.length) {
    const db = getSupabaseClient();
    const { data } = await db.storage.from(STORAGE_BUCKET).createSignedUrls(need, SIGNED_URL_TTL);
    (data || []).forEach((item) => {
      if (item.signedUrl) cache[item.path] = item.signedUrl;
    });
  }
  return cache;
}

export function resolvePhotoUrl(rawPath, urlMap = {}) {
  if (!rawPath) return '';
  return isHttpUrl(rawPath) ? rawPath : (urlMap[rawPath] || '');
}

export async function uploadClothingPhoto(authUserId, blob) {
  const db = getSupabaseClient();
  const path = `${authUserId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await db.storage
    .from(STORAGE_BUCKET)
    .upload(path, blob, { contentType: 'image/jpeg' });

  if (error) {
    throw new Error('Foto gagal diunggah: ' + error.message);
  }
  return path;
}

export async function removePhoto(path) {
  if (!path || isHttpUrl(path)) return;
  const db = getSupabaseClient();
  await db.storage.from(STORAGE_BUCKET).remove([path]);
}
