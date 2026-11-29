import { ROUTES } from '../config/constants.js';
import { esc, safeHex } from '../utils/dom.util.js';
import { pageUrl } from '../utils/path.util.js';
import { ic } from './components/icons.component.js';

function renderPhotoBox(item, cls) {
  const hex = safeHex(item.warna_dominan);
  return `<div class="${cls} rounded-md bg-[#E9E7E2] relative shrink-0 overflow-hidden">${
    item.foto
      ? `<img src="${esc(item.foto)}" alt="${esc(item.nama_item || '')}" loading="lazy" class="w-full h-full object-cover">`
      : ''
  }
    <span aria-hidden="true" class="absolute bottom-1 left-1 w-2.5 h-2.5 rounded-full ring-1 ring-black/20 bg-[${hex}]"></span></div>`;
}

function renderItemRow(item, kind, selectedId) {
  const on = item.id_pakaian === selectedId;
  return `<button type="button" data-action="pick" data-kind="${kind}" data-id="${item.id_pakaian}" aria-pressed="${on}" class="w-full flex items-center gap-3 p-3 rounded-lg text-left transition-colors ${on ? 'bg-[#E6E4DF]' : 'bg-white hover:bg-white/70'}">
    ${renderPhotoBox(item, 'w-12 h-14')}
    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-2">
        <span class="text-[11px] bg-sand px-2 py-0.5 rounded shrink-0">${kind === 'T' ? 'ATASAN' : 'BAWAHAN'}</span>
        <span class="text-[11px] font-mono text-slate-500 truncate">${esc((item.warna_dominan || '—').toUpperCase())}</span>
      </div>
      ${item.nama_item ? `<p class="text-xs font-medium text-ink truncate mt-1">${esc(item.nama_item)}</p>` : ''}
    </div>
    <span aria-hidden="true" class="ml-auto w-5 h-5 rounded-full shrink-0 grid place-items-center ${on ? 'bg-ink' : 'bg-sand'}">${on ? '<i class="w-2 h-2 rounded-full bg-white"></i>' : ''}</span></button>`;
}

function renderEmptyList() {
  return `<p class="text-sm text-slate-500 p-3">Belum ada pakaian di lemari aktif. <a href="${pageUrl(ROUTES.TAMBAH)}" class="text-rust underline">Tambah pakaian</a> atau kembalikan dari <a href="${pageUrl(ROUTES.HISTORY)}" class="text-rust underline">Riwayat Outfit</a>.</p>`;
}

function renderStageSlot(item, label) {
  return `<div class="flex items-center gap-4 bg-sand rounded-lg p-4 max-w-sm w-full mx-auto">
    ${item ? renderPhotoBox(item, 'w-24 h-28') : '<div class="w-24 h-28 rounded-md border border-dashed border-slate-300 shrink-0"></div>'}
    <div class="text-[11px] font-mono min-w-0 flex-1"><p>${item ? esc((item.warna_dominan || '—').toUpperCase()) : '—'}</p><p class="text-emerald-900 font-sans mt-0.5">${label} ${item ? 'Aktif Dipilih' : 'belum dipilih'}</p>${item ? `<p class="font-sans text-slate-600 truncate mt-0.5">${esc(item.nama_item || '')}</p>` : ''}</div></div>`;
}

function renderHarmonyBadge({ selT, selB, harm }) {
  if (!selT || !selB || harm === 'err') return '';
  const w = 'mt-4 text-center text-xs ';
  if (harm === undefined) return `<p class="${w}text-slate-500">Menghitung keserasian warna…</p>`;
  if (harm === null) {
    return `<p class="${w}text-slate-500">Rekomendasi warna nonaktif (tone: None). <a href="${pageUrl(ROUTES.PROFIL)}" class="text-rust underline">Ubah di Profil</a></p>`;
  }
  if (harm.skor == null) return `<p class="${w}text-slate-500">Belum ada aturan warna untuk kombinasi ini.</p>`;

  const colorClass =
    harm.skor >= 0.8
      ? 'bg-emerald-100 text-emerald-900'
      : harm.skor >= 0.5
        ? 'bg-amber-100 text-amber-900'
        : 'bg-blush text-rust';
  return `<p class="mt-4 text-center"><span class="inline-block text-xs font-medium rounded-full px-3 py-1 ${colorClass}">${esc(harm.label)} · ${Math.round(harm.skor * 100)}% · tone ${esc(harm.nama_tone)}</span></p>`;
}

export function renderStudioShell() {
  return `<main class="max-w-[1280px] mx-auto px-4 sm:px-8 py-8">
    <h1 class="font-serif text-3xl sm:text-4xl">Manual Studio Padu Padan</h1>
    <p class="mt-2 text-slate-600">Kreasikan kombinasi gaya Anda sendiri dari koleksi baju dan celana yang tersedia di lemari.</p>
    <p class="mt-6 flex items-center gap-3 bg-sand rounded-lg p-4 text-sm"><span class="grid place-items-center w-8 h-8 rounded-lg bg-blush text-rust shrink-0">${ic('note', 'w-4 h-4')}</span>
      <span><b class="font-medium">Catatan:</b> Pakaian yang dipakai keluar dari lemari aktif dan tercatat di <a href="${pageUrl(ROUTES.HISTORY)}" class="text-rust hover:underline">Riwayat Outfit</a>. Kembalikan setelah dicuci atau siap dipakai lagi.</span></p>
    <div class="grid lg:grid-cols-[1fr_1.6fr_1fr] gap-5 mt-6 items-start">
      <section class="bg-sand rounded-xl p-4"><h2 class="font-serif text-xl">Pilih Atasan (Baju)</h2><p class="text-xs text-slate-500 mt-1 mb-3">Pilih 1 atasan untuk dimuat ke kanvas tengah.</p><div id="col-top" class="space-y-2 max-h-[520px] overflow-y-auto pr-1"></div></section>
      <section id="stage" class="bg-white rounded-xl p-5 shadow-sm lg:sticky lg:top-6"></section>
      <section class="bg-sand rounded-xl p-4"><h2 class="font-serif text-xl">Pilih Bawahan (Celana)</h2><p class="text-xs text-slate-500 mt-1 mb-3">Pilih 1 celana untuk melengkapi padu padan.</p><div id="col-bot" class="space-y-2 max-h-[520px] overflow-y-auto pr-1"></div></section>
    </div></main>`;
}

export function renderStudioColumns({ loading, tops, bottoms, selT, selB }) {
  const empty = renderEmptyList();
  return {
    topHtml: loading
      ? '<p class="text-sm text-slate-500 p-3">Memuat…</p>'
      : tops.map((i) => renderItemRow(i, 'T', selT)).join('') || empty,
    botHtml: loading
      ? '<p class="text-sm text-slate-500 p-3">Memuat…</p>'
      : bottoms.map((i) => renderItemRow(i, 'B', selB)).join('') || empty,
  };
}

export function renderStudioStage({ selectedTop, selectedBottom, selT, selB, harm, err, busy }) {
  return `
    <div class="flex items-center justify-between gap-2 text-xs"><span class="tracking-wide">STAGE CURASI 1:1 <span class="ml-1 bg-sand rounded px-1.5 py-0.5">Live Mix</span></span><button type="button" data-action="reset-stage" class="hover:text-rust transition-colors">⟲ Reset Kanvas</button></div>
    <div class="mt-4 space-y-3">${renderStageSlot(selectedTop, 'Atasan')}<p class="text-center text-[11px] text-slate-500 border-t border-black/10 pt-3">SILUET SAMBUNGAN</p>${renderStageSlot(selectedBottom, 'Bawahan')}</div>
    ${renderHarmonyBadge({ selT, selB, harm })}
    <p id="serr" role="alert" class="mt-3 text-center text-sm text-rust empty:hidden">${esc(err)}</p>
    <button type="button" data-action="wear" ${selT && selB && !busy ? '' : 'disabled'} class="mt-4 w-full h-12 inline-flex items-center justify-center gap-2 rounded-lg bg-ink text-white font-medium hover:bg-navy transition-colors disabled:opacity-40">${busy ? 'Memproses…' : ic('hanger', 'w-5 h-5 brightness-0 invert') + 'Pakai Outfit Ini'}</button>
    <p class="mt-3 text-center text-xs sm:text-sm text-rust">Baju dan celana ini akan dikeluarkan dari lemari aktif dan dicatat di Riwayat Outfit.</p>`;
}
