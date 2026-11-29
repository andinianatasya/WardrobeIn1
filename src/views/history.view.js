import { OUTFIT_SOURCE_LABELS, PER_ITEM_RETURN, ROUTES } from '../config/constants.js';
import { getOutfitItems } from '../services/history.service.js';
import { esc, formatDateKey, formatHistoryDateLabel, formatShortDate, safeHex } from '../utils/dom.util.js';
import { pageUrl } from '../utils/path.util.js';
import { ic } from './components/icons.component.js';

const isRowActive = (row) => row.status === 'dipakai';

function findPieceByPosition(row, posisi) {
  return (getOutfitItems(row).find((x) => x.posisi === posisi) || {}).pakaian || null;
}

function renderPiece(row, posisi, label) {
  const item = findPieceByPosition(row, posisi);
  if (!item) {
    return `<div class="flex items-center gap-4 bg-white rounded-lg p-3 flex-1 min-w-[200px]"><div class="w-20 h-24 rounded-md border border-dashed border-slate-300 shrink-0"></div><p class="text-xs text-slate-500 min-w-0">${label}<br>Item sudah dihapus dari lemari.</p></div>`;
  }

  const hex = safeHex(item.warna_dominan);
  const returned = item.status === 'closet';
  const actionHtml = returned
    ? '<p class="text-xs text-emerald-800 mt-2">✓ Sudah di lemari</p>'
    : PER_ITEM_RETURN && isRowActive(row)
      ? `<button type="button" data-action="return-item" data-id="${row.id_riwayat}" data-posisi="${posisi}" class="text-xs text-rust underline mt-2">↩ Kembalikan ${posisi === 'atasan' ? 'Baju' : 'Celana'} Saja</button>`
      : '';

  return `<div class="flex items-center gap-4 bg-white rounded-lg p-3 flex-1 min-w-[200px]">
    <div class="w-20 h-24 rounded-md bg-[#E9E7E2] relative shrink-0 overflow-hidden">${
      item.foto
        ? `<img src="${esc(item.foto)}" alt="${esc(item.nama_item || '')}" loading="lazy" class="w-full h-full object-cover">`
        : ''
    }
      <span aria-hidden="true" class="absolute top-1.5 right-1.5 w-3 h-3 rounded-full ring-1 ring-white bg-[${hex}]"></span></div>
    <div class="min-w-0 flex-1"><p class="text-xs tracking-wide font-medium">${label}</p><p class="text-xs text-slate-500 mt-0.5 truncate">${esc(item.nama_item || '')}</p>${actionHtml}</div></div>`;
}

function renderHistoryEntry(row, busy) {
  const outfit = row.outfit || {};
  const active = isRowActive(row);
  const isToday = formatDateKey(row.tanggal_pakai) === formatDateKey(new Date());

  const badge = active
    ? `Di Luar Lemari (${isToday ? 'Sedang Dipakai' : 'Perlu Dicuci'})`
    : 'Sudah di Lemari';
  const note = !active
    ? row.tanggal_kembali
      ? 'Dikembalikan ' + formatShortDate(row.tanggal_kembali)
      : 'Sudah dikembalikan'
    : isToday
      ? 'Kembalikan kedua pakaian ke katalog aktif'
      : 'Siap dimasukkan kembali ke lemari';

  return `<article class="grid lg:grid-cols-[220px_1fr_210px] gap-4 items-center bg-sand rounded-xl p-4 sm:p-5">
    <div><p class="text-xs"><span class="text-rust">● ${formatHistoryDateLabel(row.tanggal_pakai)}</span> <span class="ml-1 bg-[#E6E4DF] rounded px-2 py-0.5">${esc(OUTFIT_SOURCE_LABELS[outfit.sumber] || outfit.sumber || '-')}</span></p>
      <h3 class="font-serif text-xl mt-2">${esc(outfit.nama_outfit || 'Outfit')}</h3>
      <span class="inline-block mt-3 text-xs rounded-full px-3 py-1 ${active ? 'bg-blush text-rust' : 'bg-emerald-100 text-emerald-900'}">${badge}</span></div>
    <div class="flex flex-wrap gap-3">${renderPiece(row, 'atasan', 'ATASAN (TOP)')}${renderPiece(row, 'bawahan', 'BAWAHAN (BOTTOM)')}</div>
    <div class="text-center"><button type="button" data-action="return-outfit" data-id="${row.id_riwayat}" ${active && !busy ? '' : 'disabled'} class="w-full h-10 inline-flex items-center justify-center gap-2 rounded-md bg-ink text-white text-sm hover:bg-navy transition-colors disabled:opacity-40">${ic('return', 'w-4 h-4 brightness-0 invert')} Kembalikan ke Lemari</button>
      <p class="text-xs text-slate-500 mt-2">${note}</p></div></article>`;
}

export function renderHistoryPage({ rows, loading, err, busy }) {
  const activeCount = rows.filter(isRowActive).length;
  let body;

  if (loading) {
    body = '<p class="py-16 text-center text-slate-500">Memuat riwayat…</p>';
  } else if (err) {
    body = `<p class="py-16 text-center text-rust">${esc(err)}</p>`;
  } else if (!rows.length) {
    body = `<p class="py-16 text-center text-slate-500">Belum ada outfit yang dipakai. Padukan outfit di <a href="${pageUrl(ROUTES.STUDIO)}" class="text-rust underline">Manual Studio</a>.</p>`;
  } else {
    body = rows.map((r) => renderHistoryEntry(r, busy)).join('');
  }

  return `<main class="max-w-[1280px] mx-auto px-4 sm:px-8 py-8">
    <div class="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-black/10">
      <div class="max-w-xl"><p class="text-xs text-rust">● LOG AKTIVITAS</p><h1 class="font-serif text-3xl sm:text-4xl mt-1">Riwayat Pemakaian & Sirkulasi Lemari</h1>
        <p class="mt-3 text-sm text-slate-600">Pantau catatan outfit yang telah dikenakan. Kembalikan pakaian yang sudah dicuci atau siap pakai agar kembali aktif di katalog lemari dan dapat dipadu-padankan lagi oleh AI.</p></div>
      <button type="button" data-action="return-all" ${activeCount && !busy ? '' : 'disabled'} class="w-full sm:w-auto h-11 px-4 inline-flex items-center justify-center gap-2 rounded-md bg-ink text-white text-sm hover:bg-navy transition-colors disabled:opacity-40">${ic('return', 'w-4 h-4 brightness-0 invert')} Kembalikan Semua yang Siap Pakai (${activeCount} Pasang)</button></div>
    <div class="mt-6 space-y-4">${body}</div></main>`;
}
