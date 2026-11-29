import { ROUTES } from '../config/constants.js';
import { esc } from '../utils/dom.util.js';
import { assetUrl, pageUrl } from '../utils/path.util.js';

function renderBrandHeader() {
  return `<a href="${pageUrl(ROUTES.LOGIN)}" class="flex items-center gap-2 w-fit">
    <img src="${assetUrl('img/logo.png')}" alt="" class="h-8 w-auto rounded-md">
    <span class="font-serif text-xl">WardrobeIn</span>
  </a>`;
}

function renderPasswordField({ id, label, placeholder, toggleId, slashId, autocomplete }) {
  return `<label for="${id}" class="block mt-5 text-xs font-medium tracking-wide text-slate-600">${label}</label>
  <div class="relative mt-1.5">
    <input id="${id}" type="password" required minlength="8" autocomplete="${autocomplete}" placeholder="${placeholder}" class="w-full h-10 pl-3 pr-11 rounded-md bg-sand text-sm text-ink placeholder:text-slate-400 border border-transparent focus:border-navy transition-colors">
    <button type="button" id="${toggleId}" aria-label="Tampilkan kata sandi" aria-pressed="false" class="absolute inset-y-0 right-0 w-11 grid place-items-center rounded-r-md">
      <span class="relative block">
        <img src="${assetUrl('icons/mata.svg')}" alt="" class="w-[17px] h-3 object-contain hover:brightness-75">
        <i id="${slashId}" aria-hidden="true" class="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-0.5 bg-slate-500 rotate-[35deg]"></i>
      </span>
    </button>
  </div>`;
}

function renderVerifyingCard() {
  return `<section class="rounded-xl bg-white p-8 sm:p-10 shadow-sm text-center">
    <span class="inline-flex items-center gap-1.5 text-[11px] font-medium text-rust bg-blush rounded-full px-3 py-1">
      <i aria-hidden="true" class="w-1.5 h-1.5 rounded-full bg-rust"></i>Pemulihan Akun
    </span>
    <h1 class="font-serif text-3xl mt-4">Memverifikasi Tautan…</h1>
    <p class="mt-3 text-sm text-slate-600">Mohon tunggu sebentar selagi kami memeriksa keabsahan tautan reset kata sandi Anda.</p>
  </section>`;
}

function renderReadyCard({ email }) {
  return `<section class="rounded-xl bg-white p-6 sm:p-10 shadow-sm">
    <span class="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-900 bg-emerald-100 rounded-full px-3 py-1">
      <i aria-hidden="true" class="w-1.5 h-1.5 rounded-full bg-emerald-900"></i>Tautan Terverifikasi
    </span>
    <h1 class="font-serif text-3xl sm:text-4xl leading-tight mt-3">Buat Kata Sandi Baru</h1>
    <p class="mt-3 text-sm text-slate-600 leading-relaxed">
      ${email ? `Atur kata sandi baru untuk akun <b class="font-medium text-ink">${esc(email)}</b>.` : 'Atur kata sandi baru untuk akun WardrobeIn Anda.'}
    </p>

    <form id="reset-form" class="mt-2">
      ${renderPasswordField({
        id: 'new-password',
        label: 'KATA SANDI BARU',
        placeholder: 'Minimal 8 karakter & simbol',
        toggleId: 'toggle-new-pw',
        slashId: 'new-pw-slash',
        autocomplete: 'new-password',
      })}

      <ul class="mt-3 space-y-1 text-xs text-slate-500">
        <li id="rule-len" class="flex items-center gap-2"><span aria-hidden="true">○</span> Minimal 8 karakter</li>
        <li id="rule-sym" class="flex items-center gap-2"><span aria-hidden="true">○</span> Mengandung minimal 1 simbol (contoh: ! @ # $)</li>
      </ul>

      ${renderPasswordField({
        id: 'confirm-password',
        label: 'KONFIRMASI KATA SANDI BARU',
        placeholder: 'Ulangi kata sandi baru',
        toggleId: 'toggle-confirm-pw',
        slashId: 'confirm-pw-slash',
        autocomplete: 'new-password',
      })}
      <p id="match-hint" class="mt-1.5 text-xs empty:hidden"></p>

      <p id="msg" role="alert" class="mt-4 text-sm text-rust empty:hidden"></p>
      <button id="submit" type="submit" class="mt-6 w-full h-11 rounded-md bg-navy text-white text-sm font-medium hover:bg-ink transition-colors disabled:opacity-60">Simpan Kata Sandi Baru →</button>
    </form>

    <div class="mt-6 pt-5 border-t border-black/10 text-center">
      <button type="button" data-action="back-login" class="text-sm text-slate-600 hover:text-rust transition-colors">Batalkan & Kembali ke Halaman Masuk</button>
    </div>
  </section>`;
}

function renderInvalidCard({ errorMessage }) {
  return `<section class="rounded-xl bg-white p-6 sm:p-10 shadow-sm">
    <span class="inline-flex items-center gap-1.5 text-[11px] font-medium text-rust bg-blush rounded-full px-3 py-1">
      <i aria-hidden="true" class="w-1.5 h-1.5 rounded-full bg-rust"></i>Tautan Tidak Valid
    </span>
    <h1 class="font-serif text-3xl leading-tight mt-3">Tautan Reset Tidak Dapat Digunakan</h1>
    <p class="mt-3 text-sm text-slate-600 leading-relaxed">${esc(errorMessage)}</p>

    <form id="resend-form" class="mt-6 pt-6 border-t border-black/10">
      <h2 class="font-serif text-xl">Minta Tautan Reset Baru</h2>
      <p class="mt-1.5 text-xs text-slate-600">Masukkan email terdaftar Anda untuk mendapatkan tautan pemulihan baru.</p>
      <label for="resend-email" class="block mt-4 text-xs font-medium tracking-wide text-slate-600">ALAMAT EMAIL</label>
      <input id="resend-email" type="email" required autocomplete="email" placeholder="nama@email.com" class="mt-1.5 w-full h-10 px-3 rounded-md bg-sand text-sm text-ink placeholder:text-slate-400 border border-transparent focus:border-navy transition-colors">
      <p id="resend-msg" role="alert" class="mt-3 text-sm empty:hidden"></p>
      <button id="resend-submit" type="submit" class="mt-4 w-full h-11 rounded-md bg-navy text-white text-sm font-medium hover:bg-ink transition-colors disabled:opacity-60">Kirim Tautan Reset Baru</button>
    </form>

    <p class="mt-6 pt-5 border-t border-black/10 text-center text-sm text-slate-600">
      <a href="${pageUrl(ROUTES.LOGIN)}" class="font-medium text-ink underline hover:text-rust transition-colors">← Kembali ke Halaman Masuk</a>
    </p>
  </section>`;
}

export function renderResetPage({ status, email, errorMessage }) {
  let card;
  if (status === 'verifying') card = renderVerifyingCard();
  else if (status === 'ready') card = renderReadyCard({ email });
  else card = renderInvalidCard({ errorMessage });

  return `<div class="max-w-[1280px] mx-auto px-4 sm:px-8 py-6">
    ${renderBrandHeader()}
    <main class="max-w-lg mx-auto mt-8 sm:mt-14">${card}</main>
  </div>`;
}
