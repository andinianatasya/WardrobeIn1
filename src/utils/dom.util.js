import { TIMEZONE } from '../config/constants.js';

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));

export function showMsg(text, ok = false, elementId = 'msg') {
  const el = document.getElementById(elementId);
  if (!el) return;
  el.textContent = text || '';
  el.className = 'mt-4 text-sm ' + (ok ? 'text-emerald-800' : 'text-rust');
}

export function setBusy(busy, label, buttonId = 'submit') {
  const b = document.getElementById(buttonId);
  if (!b) return;
  b.disabled = busy;
  b.classList.toggle('opacity-60', busy);
  if (label) b.textContent = label;
}

let toastTimer = null;
export function toast(message) {
  let t = document.getElementById('toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toast';
    t.className = 'fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-ink text-white text-sm px-4 py-2 rounded-lg transition-opacity';
    document.body.appendChild(t);
  }
  t.textContent = message;
  t.style.opacity = 1;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    t.style.opacity = 0;
  }, 2200);
}

export function bindPasswordToggle(toggleBtnId = 'toggle-pw', inputId = 'password', slashId = 'pw-slash') {
  const btn = document.getElementById(toggleBtnId);
  const input = document.getElementById(inputId);
  const slash = document.getElementById(slashId);
  if (!btn || !input) return;

  btn.addEventListener('click', (e) => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    e.currentTarget.setAttribute('aria-pressed', String(show));
    e.currentTarget.setAttribute('aria-label', show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
    if (slash) slash.classList.toggle('hidden', show);
  });
}

export function formatDateKey(dateValue) {
  return new Date(dateValue).toLocaleDateString('en-CA', { timeZone: TIMEZONE });
}

export function formatShortDate(dateValue) {
  return new Date(dateValue).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    timeZone: TIMEZONE,
  });
}

export function formatHistoryDateLabel(dateValue) {
  const today = formatDateKey(new Date());
  const yesterday = formatDateKey(Date.now() - 864e5);
  const target = formatDateKey(dateValue);
  const shortUpper = formatShortDate(dateValue).toUpperCase();
  if (target === today) return 'HARI INI';
  if (target === yesterday) return `KEMARIN, ${shortUpper}`;
  return shortUpper;
}
