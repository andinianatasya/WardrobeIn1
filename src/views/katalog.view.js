import { CATEGORY_LABELS, ROUTES } from '../config/constants.js';
import { getColorName } from '../services/color.service.js';
import { esc, safeHex } from '../utils/dom.util.js';
import { pageUrl } from '../utils/path.util.js';
import { ic } from './components/icons.component.js';

function renderItemCard(item) {
  const hex = safeHex(item.warna_dominan, '#808080');
  const colorName = getColorName(hex);
  const studioLink = pageUrl(`${ROUTES.STUDIO}?pakaian=${item.id_pakaian}`);

  return `<article class="bg-white rounded-xl shadow-sm p-3 flex flex-col">
    <div class="relative aspect-[4/5] rounded-lg overflow-hidden bg-[#E9E7E2]">
      ${item.foto ? `<img src="${esc(item.foto)}" alt="${esc(item.nama_item || '')}" loading="lazy" class="w-full h-full object-cover">` : '<div class="w-full h-full grid place-items-center text-xs text-slate-400">Tanpa foto</div>'}
      <span class="absolute top-2 left-2 text-[11px] bg-white/95 rounded px-2 py-0.5">${CATEGORY_LABELS[item.tipe] || esc(item.nama_kategori || '')}</span>
    </div>
    ${item.nama_item ? `<h2 class="mt-3 text-sm font-medium text-ink truncate">${esc(item.nama_item)}</h2>` : ''}
    <p class="${item.nama_item ? 'mt-1' : 'mt-3'} flex items-center gap-2 text-xs text-slate-700"><i aria-hidden="true" class="w-3.5 h-3.5 rounded-full ring-1 ring-black/15 shrink-0 bg-[${hex}]"></i><span class="truncate">${esc((item.warna_dominan || '—').toUpperCase())} ${esc(colorName)}</span></p>
    <div class="flex gap-2 mt-3 pt-1">
      <a href="${studioLink}" class="flex-1 h-9 inline-flex items-center justify-center gap-2 rounded-md bg-sand text-sm font-medium hover:bg-[#E9E8E4] transition-colors">${ic('swap')} Padu-padankan</a>
      <button type="button" data-action="ask-delete" data-id="${item.id_pakaian}" aria-label="Hapus ${esc(item.nama_item || 'pakaian')}" class="w-9 h-9 shrink-0 grid place-items-center rounded-md bg-sand hover:bg-blush transition-colors">${ic('trash')}</button>
    </div></article>`;
}

export function renderKatalogPage({ items, filter, loading, err }) {
  const countByType = (t) => items.filter((i) => i.tipe === t).length;
  const tabButton = (key, label, count) =>
    `<button type="button" data-action="filter" data-filter="${key}" aria-pressed="${filter === key}" class="px-4 py-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors ${filter === key ? 'bg-ink text-white' : 'text-slate-700 hover:bg-white'}">${label} (${count})</button>`;

  const list = filter === 'semua' ? items : items.filter((i) => i.tipe === filter);

  let body;
  if (loading) {
    body = '<p class="py-20 text-center text-slate-500">Memuat lemari…</p>';
  } else if (err) {
    body = `<p class="py-20 text-center text-rust">${esc(err)}</p>`;
  } else if (!list.length) {
    body = `<div class="py-16 px-6 text-center"><p class="font-serif text-2xl">${items.length ? 'Tidak ada pakaian di kategori ini.' : 'Lemari Anda masih kosong.'}</p>
      <a href="${pageUrl(ROUTES.TAMBAH)}" class="inline-block mt-4 h-10 leading-10 px-5 rounded-md bg-ink text-white text-sm font-medium hover:bg-navy transition-colors">Input Pakaian →</a></div>`;
  } else {
    body = `<div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5 sm:gap-6">${list.map(renderItemCard).join('')}</div>`;
  }

  return `<main class="max-w-[1280px] mx-auto px-4 sm:px-8 py-8">
    <p class="text-xs tracking-wider"><span class="text-rust">CAPSULE INVENTORY</span> <span class="text-rust">●</span> Live Active Vault</p>
    <h1 class="font-serif text-3xl sm:text-5xl mt-1">Katalog Lemari Saya</h1>
    <div class="flex flex-wrap items-center justify-between gap-3 mt-6 sm:mt-8">
      <div class="flex gap-1 bg-sand rounded-lg p-1 overflow-x-auto max-w-full">${tabButton('semua', 'Semua Pakaian', items.length)}${tabButton('atasan', 'Atasan / Baju', countByType('atasan'))}${tabButton('bawahan', 'Bawahan / Celana', countByType('bawahan'))}</div>
      <p class="text-sm text-slate-600">✓ Pakaian siap pakai di lemari fisik</p>
    </div>
    <div class="mt-6">${body}</div>
    <section class="mt-10 flex flex-wrap items-center justify-between gap-4 bg-sand rounded-xl p-5">
      <div class="flex items-center gap-4 min-w-0 flex-1"><span class="grid place-items-center w-10 h-10 rounded-lg bg-blush text-rust shrink-0">${ic('mechanism', 'w-5 h-5')}</span>
        <div class="min-w-0"><p class="text-[11px] font-semibold tracking-wide text-rust">MEKANISME LEMARI WARDROBEIN</p>
        <p class="text-sm text-slate-700 mt-0.5">Pakaian yang dipakai pada fitur <b class="font-medium">AI Mix & Match</b> atau <b class="font-medium">Manual Studio</b> otomatis terhapus dari katalog ini. Pakaian baru dimasukkan secara mandiri melalui input foto kamera.</p></div></div>
      <a href="${pageUrl(ROUTES.TAMBAH)}" class="h-10 leading-10 px-4 rounded-md bg-white text-sm font-medium hover:bg-[#E9E8E4] transition-colors shrink-0">Input Pakaian →</a>
    </section>
  </main>`;
}
