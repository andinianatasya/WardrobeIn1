import { ROUTES } from '../config/constants.js';
import {
  clearRecoverySession,
  completePasswordReset,
  requestPasswordReset,
  validatePasswordStrength,
  verifyPasswordRecoverySession,
} from '../services/auth.service.js';
import { bindPasswordToggle, setBusy, showMsg } from '../utils/dom.util.js';
import { pageUrl } from '../utils/path.util.js';
import { renderResetPage } from '../views/reset.view.js';

const SUBMIT_LABEL = 'Simpan Kata Sandi Baru →';
const RESEND_LABEL = 'Kirim Tautan Reset Baru';
const RESEND_COOLDOWN_SECONDS = 60;

const state = {
  status: 'verifying', // 'verifying' | 'ready' | 'invalid'
  email: '',
  errorMessage: '',
};

const appEl = document.getElementById('app');
let cooldownTimer = null;

function setRuleVisual(id, passed, label) {
  const el = document.getElementById(id);
  if (!el) return;
  el.className = 'flex items-center gap-2 ' + (passed ? 'text-emerald-800 font-medium' : 'text-slate-500');
  el.innerHTML = `<span aria-hidden="true">${passed ? '✓' : '○'}</span> ${label}`;
}

function updateLiveValidation() {
  const pw = document.getElementById('new-password')?.value || '';
  const confirm = document.getElementById('confirm-password')?.value || '';
  const check = validatePasswordStrength(pw);

  setRuleVisual('rule-len', check.hasMinLength, 'Minimal 8 karakter');
  setRuleVisual('rule-sym', check.hasSymbol, 'Mengandung minimal 1 simbol (contoh: ! @ # $)');

  const matchHint = document.getElementById('match-hint');
  if (!matchHint) return;
  if (!confirm) {
    matchHint.textContent = '';
    matchHint.className = 'mt-1.5 text-xs empty:hidden';
  } else if (pw === confirm) {
    matchHint.textContent = '✓ Kata sandi cocok.';
    matchHint.className = 'mt-1.5 text-xs text-emerald-800';
  } else {
    matchHint.textContent = 'Konfirmasi kata sandi belum cocok.';
    matchHint.className = 'mt-1.5 text-xs text-rust';
  }
}

async function handleResetSubmit(e) {
  e.preventDefault();
  showMsg('');

  const pwInput = document.getElementById('new-password');
  const confirmInput = document.getElementById('confirm-password');
  const password = pwInput.value;
  const confirm = confirmInput.value;

  const strength = validatePasswordStrength(password);
  if (!strength.ok) {
    showMsg(strength.message);
    pwInput.focus();
    return;
  }

  if (password !== confirm) {
    showMsg('Konfirmasi kata sandi tidak cocok.');
    confirmInput.focus();
    return;
  }

  setBusy(true, 'Menyimpan…');
  const result = await completePasswordReset(password);
  if (!result.ok) {
    showMsg(result.message);
    setBusy(false, SUBMIT_LABEL);
    return;
  }

  window.location.href = pageUrl(`${ROUTES.LOGIN}?reset=1`);
}

function startResendCooldown(btn) {
  let remaining = RESEND_COOLDOWN_SECONDS;
  clearInterval(cooldownTimer);

  const tick = () => {
    if (remaining <= 0) {
      clearInterval(cooldownTimer);
      cooldownTimer = null;
      btn.disabled = false;
      btn.textContent = RESEND_LABEL;
      return;
    }
    btn.disabled = true;
    btn.textContent = `Kirim Ulang (${remaining}d)`;
    remaining--;
  };

  tick();
  cooldownTimer = setInterval(tick, 1000);
}

async function handleResendSubmit(e) {
  e.preventDefault();
  if (cooldownTimer) return;

  const emailInput = document.getElementById('resend-email');
  const submitBtn = document.getElementById('resend-submit');
  const msgEl = document.getElementById('resend-msg');
  const email = emailInput.value.trim().toLowerCase();

  const say = (text, ok = false) => {
    msgEl.textContent = text || '';
    msgEl.className = 'mt-3 text-sm empty:hidden ' + (ok ? 'text-emerald-800' : 'text-rust');
  };

  if (!email || !emailInput.checkValidity()) {
    say('Masukkan alamat email yang valid.');
    emailInput.focus();
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Mengirim…';
  say('');

  const result = await requestPasswordReset(email);
  say(result.message, result.ok);

  if (result.ok) {
    startResendCooldown(submitBtn);
  } else {
    submitBtn.disabled = false;
    submitBtn.textContent = RESEND_LABEL;
  }
}

function render() {
  appEl.innerHTML = renderResetPage(state);

  if (state.status === 'ready') {
    bindPasswordToggle('toggle-new-pw', 'new-password', 'new-pw-slash');
    bindPasswordToggle('toggle-confirm-pw', 'confirm-password', 'confirm-pw-slash');
    document.getElementById('new-password').addEventListener('input', updateLiveValidation);
    document.getElementById('confirm-password').addEventListener('input', updateLiveValidation);
    document.getElementById('reset-form').addEventListener('submit', handleResetSubmit);
  }

  if (state.status === 'invalid') {
    document.getElementById('resend-form').addEventListener('submit', handleResendSubmit);
  }
}

appEl.addEventListener('click', async (e) => {
  const trigger = e.target.closest('[data-action="back-login"]');
  if (!trigger) return;
  trigger.disabled = true;
  await clearRecoverySession();
  window.location.href = pageUrl(ROUTES.LOGIN);
});

async function init() {
  render();
  const result = await verifyPasswordRecoverySession();
  if (result.ok) {
    state.status = 'ready';
    state.email = result.email;
  } else {
    state.status = 'invalid';
    state.errorMessage = result.message;
  }
  render();
}

init();
