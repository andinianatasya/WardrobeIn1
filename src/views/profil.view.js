import { BIO_MAX_LENGTH } from '../config/constants.js';
import { esc, safeHex } from '../utils/dom.util.js';

const FIELD_CLS =
  'mt-1.5 w-full px-3 rounded-md text-sm bg-sand text-ink border border-transparent focus:border-navy placeholder:text-slate-400 transition-colors';
const CARD_CLS = 'bg-white rounded-xl shadow-sm p-5 sm:p-6';

export function renderProfilPage({ user, bioSupported, baseline, draft }) {
  return `<main class="max-w-[1280px] mx-auto px-4 sm:px-8 pt-8 pb-40 sm:pb-28">
    <p class="text-xs tracking-wider text-rust">● AKUN PENGGUNA</p>
    <h1 class="font-serif text-3xl sm:text-5xl mt-2">Profil & Preferensi Harmoni Warna</h1>
    <p class="mt-4 text-slate-600 max-w-xl">Kelola data pribadi Anda dan sesuaikan algoritma rekomendasi pakaian berdasarkan karakteristik tone warna kulit Anda.</p>

    <div class="grid lg:grid-cols-[1fr_1.45fr] gap-6 mt-8 sm:mt-10 items-start">
      <div class="space-y-5">
        <section class="${CARD_CLS}">
          <span class="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-wide bg-sand rounded-full px-3 py-1"><i aria-hidden="true" class="w-1.5 h-1.5 rounded-full bg-emerald-900"></i>ATELIER MEMBER</span>
          <h2 id="mname" class="font-serif text-2xl mt-4 truncate">${esc(baseline.nama)}</h2>
          <p class="text-sm text-slate-500 truncate">${esc(user.email)}</p>
          <div class="mt-4 bg-sand rounded-lg p-4"><p class="text-[11px] tracking-wide text-slate-600">PAKAIAN AKTIF</p><div id="stat"></div></div>
        </section>

        <section class="${CARD_CLS}">
          <h2 class="font-serif text-xl">Identitas & Deskripsi Gaya</h2>
          <label for="nama" class="block mt-5 text-xs font-medium tracking-wide text-slate-600">NAMA LENGKAP</label>
          <input id="nama" type="text" required maxlength="100" value="${esc(draft.nama)}" class="${FIELD_CLS} h-10">

          <label for="email-kurator" class="block mt-4 text-xs font-medium tracking-wide text-slate-600">ALAMAT EMAIL KURATOR</label>
          <input id="email-kurator" type="email" readonly value="${esc(user.email)}" class="${FIELD_CLS} h-10 text-slate-500 cursor-not-allowed">

          <label for="bio" class="flex justify-between mt-4 text-xs font-medium tracking-wide text-slate-600">
            <span>BIO SINGKAT / KARAKTER GAYA</span>
            <span id="bcount">${draft.bio.length}/${BIO_MAX_LENGTH}</span>
          </label>
          <textarea id="bio" rows="3" maxlength="${BIO_MAX_LENGTH}" ${bioSupported ? '' : 'disabled'} placeholder="${bioSupported ? 'Contoh: Penyuka gaya minimalis…' : 'Kolom bio belum ada di database'}" class="${FIELD_CLS} py-2 resize-none disabled:opacity-60">${esc(draft.bio)}</textarea>
          <p class="mt-2 text-xs text-slate-500">Deskripsi ini digunakan oleh AI untuk menyelaraskan suasana outfit harian.</p>
        </section>

        <section class="${CARD_CLS}">
          <h2 class="font-serif text-xl">Keamanan & Kata Sandi</h2>
          <form id="pw-form" class="mt-4">
            <label for="pw-cur" class="block text-xs font-medium tracking-wide text-slate-600">KATA SANDI SAAT INI</label>
            <input id="pw-cur" type="password" required autocomplete="current-password" class="${FIELD_CLS} h-10">

            <label for="pw-new" class="block mt-4 text-xs font-medium tracking-wide text-slate-600">KATA SANDI BARU</label>
            <input id="pw-new" type="password" required minlength="8" autocomplete="new-password" placeholder="Minimal 8 karakter & simbol" class="${FIELD_CLS} h-10">

            <p id="pmsg" role="alert" class="mt-3 text-sm empty:hidden"></p>
            <button id="pw-btn" type="submit" class="mt-4 w-full h-10 rounded-md bg-sand text-sm font-medium hover:bg-[#E9E8E4] transition-colors disabled:opacity-50">Perbarui Kata Sandi</button>
          </form>
        </section>
      </div>
      <section id="tone-sec" class="${CARD_CLS}"></section>
    </div>

    <dialog id="panduan" class="m-auto bg-white text-ink shadow-xl rounded-xl p-6 max-w-md w-[92vw] backdrop:bg-black/40">
      <h3 class="font-serif text-2xl">Panduan Vena & Perhiasan</h3>
      <p class="mt-3 text-sm leading-relaxed"><b>Tes vena:</b> lihat pembuluh di pergelangan tangan dengan cahaya alami. Kebiruan/ungu → Cool. Kehijauan → Warm. Campuran keduanya → Neutral.</p>
      <p class="mt-3 text-sm leading-relaxed"><b>Tes perhiasan:</b> perak yang tampak serasi → Cool. Emas yang tampak serasi → Warm. Keduanya serasi → Neutral.</p>
      <button type="button" data-action="close-guide" class="mt-5 h-10 px-4 rounded-md bg-navy text-white text-sm hover:bg-ink transition-colors">Mengerti</button>
    </dialog>
  </main>

  <div class="fixed bottom-0 inset-x-0 bg-cream/95 backdrop-blur border-t border-black/10 z-20">
    <div class="max-w-[1280px] mx-auto px-4 sm:px-8 py-3 flex flex-col sm:flex-row sm:items-center gap-3">
      <div class="flex items-center justify-between sm:justify-start gap-3">
        <button type="button" data-action="logout" class="text-sm text-rust font-medium hover:underline">⎋ Keluar dari Akun (Logout)</button>
        <span id="gmsg" role="alert" class="text-sm empty:hidden"></span>
      </div>
      <div class="sm:ml-auto flex gap-3">
        <button type="button" data-action="cancel" class="flex-1 sm:flex-none h-10 px-4 rounded-md bg-sand text-sm font-medium hover:bg-[#E9E8E4] transition-colors">Batalkan Perubahan</button>
        <button type="button" id="gsave" data-action="save" class="flex-1 sm:flex-none h-10 px-5 rounded-md bg-ink text-white text-sm font-medium hover:bg-navy transition-colors disabled:opacity-50">Simpan Profil</button>
      </div>
    </div>
  </div>`;
}

export function renderToneSection({ tones, draft }) {
  const on = draft.on;
  const cards = tones
    .map((t) => {
      const disabled = !on || t.id == null;
      const active = on && t.id != null && draft.toneId === t.id;
      const attrs = disabled
        ? 'disabled tabindex="-1"'
        : `data-action="pick-tone" data-id="${t.id}"`;

      return `<button type="button" ${attrs} aria-pressed="${active}" class="w-full text-left rounded-xl p-4 border-2 transition-colors ${active ? 'border-ink bg-white' : 'border-transparent bg-sand hover:bg-sand/80'} ${t.id == null ? 'opacity-50' : ''}">
      <div class="flex items-start gap-3">
        <span aria-hidden="true" class="grid place-items-center w-9 h-9 rounded-lg ${active ? 'bg-blush text-rust' : 'bg-[#E9E8E4]'} text-lg shrink-0">${t.icon}</span>
        <div class="flex-1 min-w-0">
          <h3 class="font-serif text-xl">${t.title} ${active ? '<span class="align-middle ml-1 text-[11px] font-sans bg-rust text-white rounded-full px-2 py-0.5">Pilihan Aktif</span>' : ''}</h3>
          <p class="text-xs text-slate-600 mt-0.5">${t.sub}</p>
        </div>
        <span aria-hidden="true" class="w-5 h-5 rounded-full shrink-0 grid place-items-center ${active ? 'bg-ink text-white text-xs' : 'bg-[#E3E1DB]'}">${active ? '✓' : ''}</span>
      </div>
      <div class="flex flex-wrap items-center gap-2 mt-4">
        <div class="flex items-center gap-2">${t.dots.map((c) => `<i aria-hidden="true" class="w-6 h-6 rounded-full ring-1 ring-black/10 bg-[${safeHex(c)}]"></i>`).join('')}</div>
        <span class="sm:ml-2 text-xs ${active ? 'text-rust' : 'text-slate-700'}">${t.spec}</span>
      </div>
      <p class="mt-3 text-sm text-slate-600">${t.id == null ? 'Tone ini belum ada di tabel tone_warna.' : t.desc}</p></button>`;
    })
    .join('');

  return `
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-3"><span aria-hidden="true" class="grid place-items-center w-10 h-10 rounded-lg bg-blush text-rust shrink-0">✦</span><h2 class="font-serif text-2xl sm:text-3xl">AI Chromatic Skin Undertone</h2></div>
      <span class="inline-flex items-center gap-2 text-xs font-medium rounded-full px-3 py-1.5 ${on ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-200 text-slate-600'}"><i aria-hidden="true" class="w-1.5 h-1.5 rounded-full bg-current"></i>Status: ${on ? 'Aktif (ON)' : 'Nonaktif (OFF)'}</span>
    </div>
    <div class="mt-5 bg-sand rounded-lg p-4 flex items-center justify-between gap-4">
      <div><h3 class="text-sm font-semibold">Aktifkan Penyesuaian Rekomendasi AI Berdasarkan Tone Kulit</h3>
        <p class="text-xs text-slate-600 mt-1 max-w-md">Saat diaktifkan (ON), AI Mix & Match akan memprioritaskan harmoni warna atasan & bawahan yang paling menonjolkan dan menyatu dengan undertone kulit Anda.</p></div>
      <button type="button" role="switch" aria-checked="${on}" aria-label="Aktifkan penyesuaian tone kulit" data-action="toggle-tone" class="relative w-14 h-8 rounded-full shrink-0 transition-colors ${on ? 'bg-ink' : 'bg-slate-300'}"><span class="absolute top-1 w-6 h-6 rounded-full bg-white transition-all ${on ? 'right-1' : 'left-1'}"></span></button>
    </div>
    <div class="flex flex-wrap items-center justify-between gap-2 mt-6 mb-3 text-xs"><span class="tracking-wide text-slate-600">PILIH KARAKTERISTIK SPEKTRUM KULIT</span>
      <button type="button" data-action="open-guide" class="text-rust hover:underline">ⓘ Panduan Vena & Perhiasan</button></div>
    <div class="space-y-3 ${on ? '' : 'opacity-50 pointer-events-none'}" ${on ? '' : 'aria-disabled="true"'}>${cards}</div>`;
}

export function renderClosetStat(stat) {
  return stat
    ? `<p class="mt-1"><span class="font-serif text-3xl">${stat.total}</span> <span class="text-xs text-slate-600">items</span></p><p class="text-xs text-slate-600 mt-1">${stat.at} Atasan • ${stat.bw} Bawahan</p>`
    : '<p class="mt-1 font-serif text-3xl">—</p><p class="text-xs text-slate-500 mt-1">Data belum dapat dimuat</p>';
}
