import { ROUTES } from '../config/constants.js';
import { resolvePhotoUrl } from '../services/storage.service.js';
import { esc } from '../utils/dom.util.js';
import { pageUrl } from '../utils/path.util.js';
import { ic } from './components/icons.component.js';
import { renderNavbar } from './components/navbar.component.js';

const hexText = (item) => esc((item.warna_dominan || '').toUpperCase());

function renderImage(item, urlCache) {
  const src = resolvePhotoUrl(item.url_foto, urlCache);
  return src
    ? `<img src="${esc(src)}" alt="${esc(item.nama_item || '')}" loading="lazy" class="w-full h-full object-cover">`
    : '';
}

function renderScorePill(rec) {
  if (rec.s == null) return '';
  const cls =
    rec.s >= 0.8
      ? 'bg-emerald-100 text-emerald-900'
      : rec.s >= 0.5
        ? 'bg-amber-100 text-amber-900'
        : 'bg-blush text-rust';
  return `<span class="text-xs font-medium rounded-full px-3 py-1 ${cls}">${esc(rec.label || 'Skor')} · ${Math.round(rec.s * 100)}%</span>`;
}

function renderPanel(label, item, urlCache) {
  return `<div class="bg-sand rounded-xl p-4"><div class="flex items-center justify-between text-xs tracking-wide"><span>${label}</span>
    <span class="font-mono text-[11px] bg-[#E6E4DF] rounded-full px-2.5 py-0.5">${hexText(item)}</span></div>
    <div class="mt-3 aspect-[3/4] rounded-lg overflow-hidden bg-[#E9E7E2]">${renderImage(item, urlCache)}</div></div>`;
}

function renderPrimaryCard(rec, { busy, toneNone, urlCache }) {
  return `<section class="bg-white rounded-xl shadow-md overflow-hidden max-w-[820px]">
    <div class="grid sm:grid-cols-2 gap-4 p-6">${renderPanel('ATASAN', rec.t, urlCache)}${renderPanel('BAWAHAN', rec.b, urlCache)}</div>
    <div class="bg-[#EAE8E3] px-6 py-4">
      <div class="flex flex-wrap items-center gap-4">
        <button data-action="wear" data-index="0" ${busy ? 'disabled' : ''} class="h-11 px-5 inline-flex items-center gap-2 rounded-md bg-[#A63D26] text-white text-sm font-medium hover:bg-[#8E321F] disabled:opacity-50">${ic('hanger', 'w-4 h-4 brightness-0 invert')} ${busy ? 'Memproses…' : 'Pakai Outfit Ini (Keluarkan dari Lemari)'}</button>
        ${renderScorePill(rec)}${toneNone ? '<span class="text-xs text-slate-600">Rekomendasi warna nonaktif (tone: None).</span>' : ''}
      </div>
      ${rec.alasan ? `<p class="mt-3 text-xs text-slate-600">${esc(rec.alasan)}</p>` : ''}
    </div></section>`;
}

function renderAlternativeCard(rec, displayNum, idx, { busy, urlCache }) {
  const column = (item, label) =>
    `<div><div class="aspect-[3/4] rounded-lg overflow-hidden bg-[#E9E7E2]">${renderImage(item, urlCache)}</div><p class="mt-2 text-xs text-slate-700">${label} • <span class="font-mono">${hexText(item)}</span></p></div>`;

  return `<section class="bg-white rounded-xl shadow-md overflow-hidden">
    <div class="p-6"><span class="text-[11px] font-medium bg-sand rounded px-2 py-1">KOMBINASI #${displayNum}</span>
      <div class="grid grid-cols-2 gap-3 mt-3">${column(rec.t, 'Atasan')}${column(rec.b, 'Bawahan')}</div>
      ${rec.s != null ? `<p class="mt-3">${renderScorePill(rec)}</p>` : ''}</div>
    <div class="bg-[#EAE8E3] px-6 py-4"><button data-action="wear" data-index="${idx}" ${busy ? 'disabled' : ''} class="h-9 px-4 rounded-md bg-ink text-white text-sm font-medium hover:bg-navy disabled:opacity-50">Pilih & Pakai Ini</button></div></section>`;
}

export function renderMixPage(state) {
  const {
    userName,
    recs,
    nAtasan,
    nBawahan,
    toneNone,
    toneName,
    harmErr,
    loading,
    err,
    busy,
    mode,
    apiErr,
    urlCache,
  } = state;

  const chip = toneNone ? 'Tone: None' : toneName ? 'Tone kulit: ' + toneName : '';
  let body;

  if (loading) {
    body = '<p class="py-20 text-center text-slate-500">Menganalisis lemari Anda…</p>';
  } else if (err) {
    body = `<p class="py-20 text-center text-rust">${esc(err)}</p>`;
  } else if (!nAtasan || !nBawahan || !recs.length) {
    body = `<div class="py-16 text-center bg-white rounded-xl shadow-sm max-w-[820px]">
      <p class="font-serif text-2xl">Lemari belum cukup untuk dipadukan</p>
      <p class="mt-2 text-sm text-slate-600">Dibutuhkan minimal 1 atasan dan 1 bawahan. Saat ini: ${nAtasan} atasan, ${nBawahan} bawahan.</p>
      <a href="${pageUrl(ROUTES.TAMBAH)}" class="inline-block mt-5 h-10 leading-10 px-5 rounded-md bg-ink text-white text-sm font-medium hover:bg-navy">Tambah Pakaian →</a></div>`;
  } else {
    body =
      renderPrimaryCard(recs[0], { busy, toneNone, urlCache }) +
      (recs.length > 1
        ? `<h2 class="font-serif text-3xl mt-16">Pilihan Alternatif AI Berdasarkan Isi Lemari</h2>
           <div class="grid lg:grid-cols-2 gap-6 mt-8">${recs
             .slice(1)
             .map((c, k) => renderAlternativeCard(c, k + 2, k + 1, { busy, urlCache }))
             .join('')}</div>`
        : '');
  }

  return (
    renderNavbar('mix', userName) +
    `<main class="max-w-[1280px] mx-auto px-4 sm:px-8 py-8">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div class="max-w-2xl"><h1 class="font-serif text-4xl sm:text-5xl">Rekomendasi AI Berbasis Harmoni Warna</h1>
        <p class="mt-3 text-slate-600">AI menganalisis nilai rona dan kontras warna antara atasan dan bawahan yang ada di lemari Anda untuk perpaduan terbaik.</p></div>
      <div class="flex items-center gap-2 text-xs">${chip ? `<a href="${pageUrl(ROUTES.PROFIL)}" class="bg-sand rounded-full px-3 py-1.5 hover:bg-[#E9E8E4]">${esc(chip)}</a>` : ''}
        <button data-action="refresh" ${loading || busy ? 'disabled' : ''} class="bg-sand rounded-full px-3 py-1.5 hover:bg-[#E9E8E4] disabled:opacity-50">↻ Segarkan</button></div>
    </div>
    ${!loading && mode === 'lokal' && apiErr ? '<p class="mt-4 text-xs text-slate-500">API AI tidak dapat dihubungi, memakai perhitungan di browser.</p>' : ''}
    ${harmErr && !loading ? '<p class="mt-4 text-sm text-rust">Skor keserasian warna tidak dapat dihitung untuk sebagian kombinasi.</p>' : ''}
    <div class="mt-8">${body}</div></main>`
  );
}
