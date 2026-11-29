import { AI_API_URL } from '../config/api.config.js';
import { getAccessToken } from './auth.service.js';

export const isAiApiEnabled = () => Boolean(AI_API_URL);

export async function aiFetch(path, { method = 'GET', json, form } = {}) {
  if (!AI_API_URL) throw new Error('API AI dimatikan.');

  const token = await getAccessToken();
  if (!token) throw new Error('Belum login.');

  const headers = { Authorization: 'Bearer ' + token };
  if (json) headers['Content-Type'] = 'application/json';

  const res = await fetch(AI_API_URL + path, {
    method,
    headers,
    body: json ? JSON.stringify(json) : form,
  });

  if (!res.ok) {
    let message = '';
    try {
      const payload = await res.json();
      message = typeof payload.detail === 'string' ? payload.detail : JSON.stringify(payload.detail);
    } catch {
      // Abaikan kegagalan parsing JSON error
    }
    throw new Error(message || 'API AI error ' + res.status);
  }

  return res.json();
}

/**
 * opsi: { jumlah, id_style, kelompok_atasan, kelompok_bawahan, id_jangkar, variasi, seed }
 */
export function fetchAiRecommendations(options = {}) {
  return aiFetch('/v1/recommendations', { method: 'POST', json: options });
}

/**
 * blob foto → { nama_warna, kelompok_warna, warna_dominan }
 */
export function analyzeClothingImage(blob) {
  const form = new FormData();
  form.append('file', blob, 'foto.jpg');
  return aiFetch('/v1/analyze-image', { method: 'POST', form });
}
