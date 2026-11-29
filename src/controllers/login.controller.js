import { ROUTES } from '../config/constants.js';
import {
  loginWithPassword,
  redirectIfAuthenticated,
  requestPasswordReset,
} from '../services/auth.service.js';
import { bindPasswordToggle, setBusy, showMsg } from '../utils/dom.util.js';
import { pageUrl } from '../utils/path.util.js';

const SUBMIT_LABEL = 'Masuk ke WardrobeIn →';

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

async function handleLoginSubmit(e) {
  e.preventDefault();
  showMsg('');
  setBusy(true, 'Memproses…');

  const email = document.getElementById('email').value.trim();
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

async function handleForgotPassword(e) {
  e.preventDefault();
  const email = document.getElementById('email').value.trim();
  if (!email) {
    showMsg('Isi alamat email dulu, lalu klik "Lupa kata sandi?".');
    return;
  }
  const result = await requestPasswordReset(email);
  showMsg(result.message, result.ok);
}

function init() {
  redirectIfAuthenticated();
  hydrateStatusMessages();
  bindPasswordToggle();

  document.getElementById('login-form').addEventListener('submit', handleLoginSubmit);
  document.getElementById('forgot').addEventListener('click', handleForgotPassword);
}

init();
