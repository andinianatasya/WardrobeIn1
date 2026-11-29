import { ROUTES } from '../config/constants.js';
import { resolvePhotoUrl } from '../services/storage.service.js';
import { esc, safeHex } from '../utils/dom.util.js';
import { pageUrl } from '../utils/path.util.js';
import { ic } from './components/icons.component.js';

const hexText = (item) => esc((item.warna_dominan || '—').toUpperCase());

function renderImage(item, urlCache) {
  const src = resolvePhotoUrl(item.url_foto, urlCache);
  return src
    ? `<img src="${esc(src)}" alt="${esc(item.nama_item || '')}" loading="lazy" class="w-full h-full object-cover">`
    : '<div class="w-full h-full grid place-items-center text-xs text-slate-400">Tanpa foto</div>';
}

function renderScorePill(rec) {
  const score = rec.s != null ? rec.s : rec.skorKromatik;
  if (score == null) return '';
  const cls =
    score >= 0.8
      ? 'bg-emerald-100 text-emerald-900'
      : score >= 0.55
        ? 'bg-amber-100 text-amber-900'
        : 'bg-blush text-rust';
  const label = rec.s != null ? (rec.label || 'Harmoni') : 'Kromatik';
  return `<span class="text-xs font-medium rounded-full px-3 py-1 ${cls}">${esc(label)} · ${Math.round(score * 100)}%</span>`;
}

function renderDetailPills(rec) {
  const pills = [];
  if (rec.jenisHarmoni) {
    pills.push(
      `<span class="text-[11px] font-medium rounded-full px-2.5 py-0.5 bg-white text-slate-700">${esc(rec.jenisHarmoni)}</span>`
    );
  }
  if (rec.skorRotasi != null) {
    pills.push(
      `<span class="text-[11px] rounded-full px-2.5 py-0.5 bg-white text-slate-600">Rotasi ${Math.round(rec.skorRotasi * 100)}%</span>`
    );
  }
  return pills.join('');
}

function renderFilterBar({
  styles = [],
  closetItems = [],
  filterStyleId = null,
  filterAnchorId = null,
  filterNote = '',
  loading = false,
  busy = false,
}) {
  const hasFilters = filterStyleId != null || filterAnchorId != null || Boolean(filterNote.trim());
  const styleOptions = styles
    .map(
      (s) =>
        `<option value="${s.id_style}" ${filterStyleId === s.id_style ? 'selected' : ''}>${esc(s.nama_style)}</option>`
    )
    .join('');

  const anchorOptions = closetItems
    .map((item) => {
      const prefix = item.tipe === 'atasan' ? 'Atasan' : item.tipe === 'bawahan' ? 'Bawahan' : 'Item';
      const label = `${prefix} — ${item.nama_item || '#' + item.id_pakaian}`;
      return `<option value="${item.id_pakaian}" ${filterAnchorId === item.id_pakaian ? 'selected' : ''}>${esc(label)}</option>`;
    })
    .join('');

  const fieldCls =
    'mt-1 w-full h-10 px-3 rounded-md bg-white text-sm text-ink border border-transparent focus:border-navy transition-colors';

  return `<form id="mix-filter-form" class="mt-6 bg-sand rounded-xl p-4 sm:p-5">
    <div class="grid sm:grid-cols-2 lg:grid-cols-[1fr_1.2fr_1.4fr_auto] gap-3 items-end">
      <div>
        <label for="mix-style" class="block text-[11px] font-semibold tracking-wide text-slate-600">GAYA OUTFIT</label>
        <select id="mix-style" class="${fieldCls}">
          <option value="">Semua Gaya</option>
          ${styleOptions}
        </select>
      </div>
      <div>
        <label for="mix-anchor" class="block text-[11px] font-semibold tracking-wide text-slate-600">PADUKAN ITEM TERTENTU</label>
        <select id="mix-anchor" class="${fieldCls}">
          <option value="">Bebas (Seluruh Lemari)</option>
          ${anchorOptions}
        </select>
      </div>
      <div>
        <label for="mix-note" class="block text-[11px] font-semibold tracking-wide text-slate-600">CATATAN ACARA / SUASANA</label>
        <input id="mix-note" type="text" maxlength="200" value="${esc(filterNote)}" placeholder="Contoh: Kuliah pagi, meeting, hangout…" class="${fieldCls} placeholder:text-slate-400">
      </div>
      <div class="flex gap-2">
        <button type="submit" ${loading || busy ? 'disabled' : ''} class="flex-1 sm:flex-none h-10 px-4 rounded-md bg-ink text-white text-sm font-medium hover:bg-navy transition-colors disabled:opacity-50">Terapkan</button>
        ${hasFilters ? `<button type="button" data-action="reset-filters" ${loading || busy ? 'disabled' : ''} class="h-10 px-3 rounded-md bg-white text-sm text-slate-700 hover:bg-[#E9E8E4] transition-colors disabled:opacity-50">Reset</button>` : ''}
      </div>
    </div>
  </form>`;
}

function renderPanel(label, item, urlCache) {
  const hex = safeHex(item.warna_dominan);
  return `<div class="bg-sand rounded-xl p-4"><div class="flex items-center justify-between gap-2 text-xs tracking-wide"><span class="font-medium">${label}</span>
    <span class="inline-flex items-center gap-1.5 font-mono text-[11px] bg-[#E6E4DF] rounded-full px-2.5 py-0.5"><i aria-hidden="true" class="w-2.5 h-2.5 rounded-full ring-1 ring-black/15 shrink-0 bg-[${hex}]"></i>${hexText(item)}</span></div>
    <div class="mt-3 aspect-[3/4] rounded-lg overflow-hidden bg-[#E9E7E2]">${renderImage(item, urlCache)}</div>
    ${item.nama_item ? `<p class="mt-2.5 text-xs font-medium text-slate-700 truncate">${esc(item.nama_item)}</p>` : ''}</div>`;
}

function renderPrimaryCard(rec, { busy, toneNone, provider, urlCache }) {
  const aiBadge =
    provider && provider !== 'deterministic' && provider !== 'browser-fallback'
      ? `<span class="text-[11px] font-medium rounded-full px-2.5 py-0.5 bg-navy text-white">✦ AI Stylist (${esc(provider)})</span>`
      : '';

  return `<section class="bg-white rounded-xl shadow-md overflow-hidden max-w-[820px]">
    <div class="grid sm:grid-cols-2 gap-4 p-4 sm:p-6">${renderPanel('ATASAN', rec.t, urlCache)}${renderPanel('BAWAHAN', rec.b, urlCache)}</div>
    <div class="bg-[#EAE8E3] px-4 sm:px-6 py-4">
      <div class="flex flex-wrap items-center gap-2.5 sm:gap-3">
        <button type="button" data-action="wear" data-index="0" ${busy ? 'disabled' : ''} class="h-11 px-5 inline-flex items-center gap-2 rounded-md bg-rust text-white text-sm font-medium hover:bg-rust/90 transition-colors disabled:opacity-50">${ic('hanger', 'w-4 h-4 brightness-0 invert')} ${busy ? 'Memproses…' : 'Pakai Outfit Ini (Keluarkan dari Lemari)'}</button>
        ${renderScorePill(rec)}
        ${renderDetailPills(rec)}
        ${aiBadge}
        ${toneNone ? '<span class="text-xs text-slate-600">Tone kulit: None (ranking kromatik + rotasi).</span>' : ''}
      </div>
      ${rec.alasan ? `<p class="mt-3 text-xs text-slate-600 leading-relaxed">${esc(rec.alasan)}</p>` : ''}
    </div></section>`;
}

function renderAlternativeCard(rec, displayNum, idx, { busy, urlCache }) {
  const column = (item, label) => {
    const hex = safeHex(item.warna_dominan);
    return `<div class="min-w-0"><div class="aspect-[3/4] rounded-lg overflow-hidden bg-[#E9E7E2]">${renderImage(item, urlCache)}</div>
      <p class="mt-2 flex items-center gap-1.5 text-xs text-slate-700"><i aria-hidden="true" class="w-2.5 h-2.5 rounded-full ring-1 ring-black/15 shrink-0 bg-[${hex}]"></i><span class="truncate">${label} • <span class="font-mono">${hexText(item)}</span></span></p>
      ${item.nama_item ? `<p class="text-[11px] text-slate-500 truncate mt-0.5">${esc(item.nama_item)}</p>` : ''}</div>`;
  };

  return `<section class="bg-white rounded-xl shadow-md overflow-hidden flex flex-col">
    <div class="p-4 sm:p-6 flex-1"><span class="text-[11px] font-medium bg-sand rounded px-2 py-1">KOMBINASI #${displayNum}</span>
      <div class="grid grid-cols-2 gap-3 mt-3">${column(rec.t, 'Atasan')}${column(rec.b, 'Bawahan')}</div>
      <div class="mt-3 flex flex-wrap items-center gap-2">${renderScorePill(rec)}${renderDetailPills(rec)}</div>
      ${rec.alasan ? `<p class="mt-2.5 text-xs text-slate-600 leading-relaxed">${esc(rec.alasan)}</p>` : ''}</div>
    <div class="bg-[#EAE8E3] px-4 sm:px-6 py-4"><button type="button" data-action="wear" data-index="${idx}" ${busy ? 'disabled' : ''} class="h-9 px-4 rounded-md bg-ink text-white text-sm font-medium hover:bg-navy transition-colors disabled:opacity-50">Pilih & Pakai Ini</button></div></section>`;
}

export function renderMixPage(state) {
  const {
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
    provider,
    urlCache,
    filterStyleId,
    filterAnchorId,
    filterNote,
  } = state;

  const chip = toneNone ? 'Tone: None' : toneName ? 'Tone kulit: ' + toneName : '';
  const hasFilters = filterStyleId != null || filterAnchorId != null || Boolean((filterNote || '').trim());
  let body;

  if (loading) {
    body = '<p class="py-20 text-center text-slate-500">Menganalisis lemari Anda…</p>';
  } else if (err) {
    body = `<div class="py-16 px-6 text-center bg-white rounded-xl shadow-sm max-w-[820px]">
      <p class="text-rust text-sm">${esc(err)}</p>
      <button type="button" data-action="refresh" class="mt-4 h-10 px-5 rounded-md bg-ink text-white text-sm font-medium hover:bg-navy transition-colors">Coba Lagi</button></div>`;
  } else if (!nAtasan || !nBawahan) {
    body = `<div class="py-14 px-6 text-center bg-white rounded-xl shadow-sm max-w-[820px]">
      <p class="font-serif text-2xl">Lemari belum cukup untuk dipadukan</p>
      <p class="mt-2 text-sm text-slate-600">Dibutuhkan minimal 1 atasan dan 1 bawahan. Saat ini: ${nAtasan} atasan, ${nBawahan} bawahan.</p>
      <a href="${pageUrl(ROUTES.TAMBAH)}" class="inline-block mt-5 h-10 leading-10 px-5 rounded-md bg-ink text-white text-sm font-medium hover:bg-navy transition-colors">Tambah Pakaian →</a></div>`;
  } else if (!recs.length) {
    body = `<div class="py-14 px-6 text-center bg-white rounded-xl shadow-sm max-w-[820px]">
      <p class="font-serif text-2xl">Tidak ada kombinasi yang cocok dengan filter ini</p>
      <p class="mt-2 text-sm text-slate-600">Coba ubah pilihan gaya atau reset filter untuk melihat seluruh kombinasi lemari Anda.</p>
      ${hasFilters ? '<button type="button" data-action="reset-filters" class="mt-5 h-10 px-5 rounded-md bg-ink text-white text-sm font-medium hover:bg-navy transition-colors">Reset Filter</button>' : ''}</div>`;
  } else {
    body =
      renderPrimaryCard(recs[0], { busy, toneNone, provider, urlCache }) +
      (recs.length > 1
        ? `<h2 class="font-serif text-2xl sm:text-3xl mt-10 sm:mt-14">Pilihan Alternatif AI Berdasarkan Isi Lemari</h2>
           <div class="grid lg:grid-cols-2 gap-6 mt-6 sm:mt-8">${recs
             .slice(1)
             .map((c, k) => renderAlternativeCard(c, k + 2, k + 1, { busy, urlCache }))
             .join('')}</div>`
        : '');
  }

  return `<main class="max-w-[1280px] mx-auto px-4 sm:px-8 py-8">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div class="max-w-2xl"><h1 class="font-serif text-3xl sm:text-5xl">Rekomendasi AI Berbasis Harmoni Warna</h1>
        <p class="mt-3 text-slate-600">AI menganalisis harmoni warna kromatik (HEX), undertone kulit, gaya pakaian, serta rotasi riwayat pemakaian lemari Anda.</p></div>
      <div class="flex items-center gap-2 text-xs">${chip ? `<a href="${pageUrl(ROUTES.PROFIL)}" class="bg-sand rounded-full px-3 py-1.5 hover:bg-[#E9E8E4] transition-colors">${esc(chip)}</a>` : ''}
        <button type="button" data-action="refresh" ${loading || busy ? 'disabled' : ''} class="bg-sand rounded-full px-3 py-1.5 hover:bg-[#E9E8E4] transition-colors disabled:opacity-50">${busy && !loading ? '↻ Memuat…' : '↻ Segarkan'}</button></div>
    </div>
    ${renderFilterBar(state)}
    ${!loading && mode === 'lokal' && apiErr ? '<p class="mt-4 text-xs text-slate-500">API AI tidak dapat dihubungi, memakai perhitungan di browser.</p>' : ''}
    ${harmErr && !loading ? '<p class="mt-4 text-sm text-rust">Sebagian aturan warna database gagal dimuat; memakai estimasi harmoni kromatik.</p>' : ''}
    <div class="mt-8">${body}</div></main>`;
}
