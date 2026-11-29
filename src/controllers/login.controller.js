import { ROUTES } from '../config/constants.js';
import { getRememberSession } from '../config/supabase.config.js';
import {
  hasRecoveryCallbackParams,
  loginWithPassword,
  redirectIfAuthenticated,
  requestPasswordReset,
} from '../services/auth.service.js';
import { bindPasswordToggle, setBusy, showMsg } from '../utils/dom.util.js';
import { pageUrl } from '../utils/path.util.js';

const SUBMIT_LABEL = 'Masuk ke WardrobeIn →';
const FORGOT_SUBMIT_LABEL = 'Kirim Tautan Reset';
const RESEND_COOLDOWN_SECONDS = 60;

let cooldownTimer = null;
let cooldownRemaining = 0;

function hydrateStatusMessages() {
  const qs = new URLSearchParams(window.location.search);
  if (qs.get('registered')) {
    showMsg('Akun berhasil dibuat. Silakan masuk dengan email dan kata sandi Anda.', true);
    try {
      const regEmail = sessionStorage.getItem('regEmail');
      if (regEmail) {
        document.getElementById('email').value = regEmail;
        sessionStorage.removeItem('regEmail');
        document.getElementById('password').focus();
      }
    } catch {
      // Abaikan jika sessionStorage tidak tersedia
    }
  }
  if (qs.get('reset')) {
    showMsg('Kata sandi berhasil diubah. Silakan masuk dengan kata sandi baru.', true);
  }
}

function setForgotMsg(text, ok = false) {
  const el = document.getElementById('forgot-msg');
  if (!el) return;
  el.textContent = text || '';
  el.className = 'mt-3 text-sm empty:hidden ' + (ok ? 'text-emerald-800' : 'text-rust');
}

function startResendCooldown(btn) {
  cooldownRemaining = RESEND_COOLDOWN_SECONDS;
  clearInterval(cooldownTimer);

  const update = () => {
    if (cooldownRemaining <= 0) {
      clearInterval(cooldownTimer);
      cooldownTimer = null;
      btn.disabled = false;
      btn.textContent = FORGOT_SUBMIT_LABEL;
      return;
    }
    btn.disabled = true;
    btn.textContent = `Kirim Ulang (${cooldownRemaining}d)`;
    cooldownRemaining--;
  };

  update();
  cooldownTimer = setInterval(update, 1000);
}

async function handleLoginSubmit(e) {
  e.preventDefault();
  showMsg('');
  setBusy(true, 'Memproses…');

  const email = document.getElementById('email').value.trim().toLowerCase();
  const password = document.getElementById('password').value;
  const rememberMe = document.getElementById('remember').checked;

  const result = await loginWithPassword({ email, password, rememberMe });
  if (!result.ok) {
    showMsg(result.message);
    setBusy(false, SUBMIT_LABEL);
    return;
  }

  window.location.href = pageUrl(ROUTES.STUDIO);
}

function handleOpenForgotDialog() {
  const dlg = document.getElementById('forgot-dlg');
  const forgotEmail = document.getElementById('forgot-email');
  const loginEmail = document.getElementById('email').value.trim();

  if (loginEmail && !forgotEmail.value.trim()) {
    forgotEmail.value = loginEmail;
  }
  if (!cooldownTimer) setForgotMsg('');
  dlg.showModal();
  forgotEmail.focus();
}

async function handleForgotSubmit(e) {
  e.preventDefault();
  if (cooldownTimer) return;

  const emailInput = document.getElementById('forgot-email');
  const submitBtn = document.getElementById('forgot-submit');
  const email = emailInput.value.trim().toLowerCase();

  if (!email || !emailInput.checkValidity()) {
    setForgotMsg('Masukkan alamat email yang valid.');
    emailInput.focus();
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Mengirim…';
  setForgotMsg('');

  const result = await requestPasswordReset(email);
  setForgotMsg(result.message, result.ok);

  if (result.ok) {
    startResendCooldown(submitBtn);
  } else {
    submitBtn.disabled = false;
    submitBtn.textContent = FORGOT_SUBMIT_LABEL;
  }
}

function init() {
  // Jika Supabase mengarahkan tautan pemulihan ke Site URL (index.html), teruskan otomatis ke pages/reset.html
  if (hasRecoveryCallbackParams()) {
    window.location.replace(pageUrl(ROUTES.RESET) + window.location.search + window.location.hash);
    return;
  }

  redirectIfAuthenticated();
  hydrateStatusMessages();
  bindPasswordToggle();

  document.getElementById('remember').checked = getRememberSession();
  document.getElementById('login-form').addEventListener('submit', handleLoginSubmit);
  document.getElementById('forgot').addEventListener('click', handleOpenForgotDialog);
  document.getElementById('forgot-form').addEventListener('submit', handleForgotSubmit);
  document.getElementById('forgot-cancel').addEventListener('click', () => {
    document.getElementById('forgot-dlg').close();
  });
}

init();
