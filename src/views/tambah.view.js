import { CATEGORY_TYPE_LABELS, COLOR_PRESETS } from '../config/constants.js';
import { esc, safeHex } from '../utils/dom.util.js';
import { ic } from './components/icons.component.js';

export function renderTambahPage({ kategori, styles = [], tipe }) {
  const tipes = [...new Set(kategori.map((k) => k.tipe))];

  const typeButtons = tipes
    .map((t) => {
      const on = t === tipe;
      const subs = kategori
        .filter((k) => k.tipe === t)
        .map((k) => k.nama_kategori)
        .join(', ');
      return `<button type="button" data-action="pick-type" data-type="${esc(t)}" aria-pressed="${on}" class="text-left rounded-lg px-4 py-3 transition-colors ${on ? 'bg-ink text-white' : 'bg-white hover:bg-white/70'}">
        <span class="flex items-center gap-3">
          ${ic(t === 'atasan' ? 'shirt' : 'pants', 'w-4 h-4 brightness-0 ' + (on ? 'invert' : ''))}
          <span class="flex-1 min-w-0"><span class="block text-sm font-medium">${esc(CATEGORY_TYPE_LABELS[t] || t)}</span>
            <span class="block text-[11px] truncate ${on ? 'text-white/80' : 'text-slate-500'}">${esc(subs)}</span></span>
          ${on ? '<span aria-hidden="true">✓</span>' : ''}</span></button>`;
    })
    .join('');

  const styleSection = styles.length
    ? `<p class="mt-6 text-xs font-semibold tracking-wide">GAYA PAKAIAN <span class="font-normal text-slate-500">(OPSIONAL)</span></p>
       <div id="style-chips" class="flex flex-wrap gap-2 mt-2"></div>`
    : '';

  return `<main class="max-w-[1280px] mx-auto px-4 sm:px-8 py-8">
    <h1 class="font-serif text-3xl sm:text-5xl">Tambah Pakaian Baru ke Lemari</h1>
    <p class="mt-3 sm:mt-4 text-slate-600 max-w-2xl">Masukkan pakaian yang baru dibeli atau pakaian yang siap dipakai kembali setelah sebelumnya dipakai (insert ke database katalog lemari aktif).</p>

    <div class="grid lg:grid-cols-[1.1fr_1fr] gap-6 mt-8 items-start">
      <section class="bg-sand rounded-xl p-5 sm:p-6">
        <div id="stage" class="relative aspect-[4/3] rounded-xl overflow-hidden bg-gradient-to-br from-[#EFE9DE] to-[#D9CDB9]">
          <video id="vid" class="hidden absolute inset-0 w-full h-full object-cover" playsinline muted></video>
          <img id="pimg" class="hidden absolute inset-0 w-full h-full object-contain" alt="Pratinjau pakaian">
          <p id="pempty" class="absolute inset-0 grid place-items-center text-sm text-slate-500 text-center px-6">Belum ada foto. Buka kamera atau unggah gambar pakaian.</p>
          <i aria-hidden="true" class="pointer-events-none absolute top-3 left-3 w-8 h-8 border-t-2 border-l-2 border-rust"></i>
          <i aria-hidden="true" class="pointer-events-none absolute top-3 right-3 w-8 h-8 border-t-2 border-r-2 border-rust"></i>
          <button type="button" id="rescan" data-action="rescan" class="hidden absolute bottom-3 left-3 text-xs bg-white/90 rounded-md px-3 py-1.5 hover:bg-white transition-colors shadow-sm">⟳ Pindai Ulang</button>
        </div>
        <div class="grid sm:grid-cols-2 gap-3 mt-4">
          <button type="button" id="btn-cam" data-action="camera" class="h-11 inline-flex items-center justify-center gap-2 rounded-md bg-ink text-white text-sm font-medium hover:bg-navy transition-colors">${ic('camera', 'w-4 h-4 brightness-0 invert')} Buka Kamera Langsung</button>
          <button type="button" data-action="upload-trigger" class="h-11 inline-flex items-center justify-center gap-2 rounded-md bg-[#E9E8E4] text-sm font-medium hover:bg-[#DFDDD7] transition-colors">${ic('upload')} Upload File Gambar</button>
        </div>
        <input id="file" type="file" accept="image/*" class="hidden">
        <input id="camin" type="file" accept="image/*" capture="environment" class="hidden">
        <p id="fmsg" role="alert" class="mt-3 text-sm text-rust empty:hidden"></p>
      </section>

      <section class="bg-sand rounded-xl p-5 sm:p-6">
        <div class="flex items-start justify-between gap-3">
          <div><h2 class="font-serif text-2xl">Spesifikasi Pakaian</h2><p class="text-xs text-slate-600 mt-1">Pastikan metadata pakaian akurat untuk perhitungan harmoni warna AI.</p></div>
          <span class="text-[11px] font-medium bg-blush text-rust rounded px-2.5 py-1 whitespace-nowrap shrink-0">INSERT MODE</span>
        </div>

        <p class="mt-6 text-xs font-semibold tracking-wide">PILIH KATEGORI PAKAIAN <span class="text-rust">*</span></p>
        <div class="grid sm:grid-cols-2 gap-3 mt-2">${typeButtons}</div>
        <div id="subs" class="flex flex-wrap gap-2 mt-3"></div>

        ${styleSection}

        <div class="flex flex-wrap items-center justify-between gap-2 mt-6">
          <p class="text-xs font-semibold tracking-wide">PALET WARNA PAKAIAN <span class="text-rust">*</span></p>
          <p class="text-[11px] text-slate-600">HEX Terpilih: <span id="hexv" class="font-mono bg-white rounded px-2 py-1 ml-1">—</span></p>
        </div>
        <div id="palet" class="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-2"></div>
        <input id="cpick" type="color" aria-label="Pilih warna kustom" class="sr-only" value="#808080">

        <p id="msg" role="alert" class="mt-4 text-sm empty:hidden"></p>
        <div class="flex flex-col sm:flex-row gap-3 mt-5">
          <button type="button" id="save" data-action="save" class="flex-1 h-12 inline-flex items-center justify-center gap-2 rounded-lg bg-ink text-white text-sm font-medium hover:bg-navy transition-colors disabled:opacity-50">${ic('save', 'w-4 h-4 brightness-0 invert')} Simpan ke Katalog Lemari</button>
          <button type="button" data-action="reset" class="px-5 h-12 rounded-lg bg-[#E9E8E4] text-sm font-medium hover:bg-[#DFDDD7] transition-colors">Batal / Reset</button>
        </div>
      </section>
    </div>
  </main>`;
}

export function renderSubcategories({ kategori, tipe, katId }) {
  return kategori
    .filter((k) => k.tipe === tipe)
    .map(
      (k) =>
        `<button type="button" data-action="pick-category" data-id="${k.id_kategori}" aria-pressed="${k.id_kategori === katId}" class="text-xs rounded-full px-3 py-1.5 transition-colors ${
          k.id_kategori === katId ? 'bg-navy text-white' : 'bg-white hover:bg-[#E9E8E4]'
        }">${esc(k.nama_kategori)}</button>`
    )
    .join('');
}

export function renderStyleChips({ styles = [], styleId = null }) {
  const noneActive = styleId == null;
  const noneChip = `<button type="button" data-action="pick-style" data-id="" aria-pressed="${noneActive}" class="text-xs rounded-full px-3 py-1.5 transition-colors ${
    noneActive ? 'bg-navy text-white' : 'bg-white hover:bg-[#E9E8E4]'
  }">Tidak ditentukan</button>`;

  const chips = styles
    .map((s) => {
      const on = s.id_style === styleId;
      return `<button type="button" data-action="pick-style" data-id="${s.id_style}" aria-pressed="${on}" class="text-xs rounded-full px-3 py-1.5 capitalize transition-colors ${
        on ? 'bg-navy text-white' : 'bg-white hover:bg-[#E9E8E4]'
      }">${esc(s.nama_style)}</button>`;
    })
    .join('');

  return noneChip + chips;
}

export function renderColorPalette({ hex, preset }) {
  const chip = (inner, on, attrs) =>
    `<button type="button" ${attrs} aria-pressed="${on}" class="flex items-center gap-2 rounded-md px-3 py-2.5 text-xs min-w-0 transition-colors ${
      on ? 'bg-[#E3E1DB] ring-1 ring-ink/20 font-medium' : 'bg-white hover:bg-white/70'
    }">${inner}</button>`;

  const dot = (c) =>
    `<i aria-hidden="true" class="w-5 h-5 rounded-full ring-1 ring-black/15 shrink-0 bg-[${safeHex(c)}]"></i>`;

  const presetChips = COLOR_PRESETS.map((p, i) =>
    chip(
      `${dot(p.hex)}<span class="truncate">${esc(p.n)}</span>`,
      preset === i,
      `data-action="pick-preset" data-hex="${p.hex}" data-index="${i}"`
    )
  ).join('');

  const customOn = Boolean(hex && preset === null);
  const customChip = chip(
    `${dot(customOn ? hex : '#9AA39B')}<span class="truncate">Custom</span>`,
    customOn,
    'data-action="pick-custom-color"'
  );

  return presetChips + customChip;
}

export function getCameraButtonHtml(isCameraActive) {
  return ic('camera', 'w-4 h-4 brightness-0 invert') + (isCameraActive ? ' Ambil Foto' : ' Buka Kamera Langsung');
}

export function getSaveButtonDefaultHtml() {
  return ic('save', 'w-4 h-4 brightness-0 invert') + ' Simpan ke Katalog Lemari';
}
