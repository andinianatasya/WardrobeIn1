import { ROUTES } from '../config/constants.js';
import {
  redirectIfAuthenticated,
  registerAccount,
  toUsername,
} from '../services/auth.service.js';
import { bindPasswordToggle, setBusy, showMsg } from '../utils/dom.util.js';
import { pageUrl } from '../utils/path.util.js';

const SUBMIT_LABEL = 'Buat Akun & Mulai Tata Lemari →';

async function handleRegisterSubmit(e) {
  e.preventDefault();
  showMsg('');

  const nama = document.getElementById('username').value.trim();
  const uname = toUsername(nama);
  const email = document.getElementById('email').value.trim().toLowerCase();
  const password = document.getElementById('password').value;

  if (uname.length < 3) {
    showMsg('Nama pengguna minimal 3 huruf/angka (spasi dan simbol tidak dihitung).');
    document.getElementById('username').focus();
    return;
  }
  if (password.length < 8 || !/[^A-Za-z0-9]/.test(password)) {
    showMsg('Kata sandi minimal 8 karakter dan mengandung simbol.');
    document.getElementById('password').focus();
    return;
  }

  setBusy(true, 'Membuat akun…');
  const result = await registerAccount({ email, password, username: uname, namaProfil: nama });

  if (result.status === 'error') {
    showMsg(result.message);
    setBusy(false, SUBMIT_LABEL);
    return;
  }

  if (result.status === 'confirm_email') {
    showMsg(result.message, true);
    setBusy(false, SUBMIT_LABEL);
    return;
  }

  try {
    sessionStorage.setItem('regEmail', email);
  } catch {
    // Abaikan jika sessionStorage tidak tersedia
  }
  window.location.href = pageUrl(`${ROUTES.LOGIN}?registered=1`);
}

function init() {
  redirectIfAuthenticated();
  bindPasswordToggle();

  const usernameInput = document.getElementById('username');
  const previewEl = document.getElementById('upreview');
  usernameInput.addEventListener('input', () => {
    const cleaned = toUsername(usernameInput.value);
    previewEl.textContent = cleaned || '—';
    const invalid = usernameInput.value.trim().length > 0 && cleaned.length < 3;
    previewEl.className = 'font-mono ' + (invalid ? 'text-rust' : 'text-ink');
  });

  document.getElementById('register-form').addEventListener('submit', handleRegisterSubmit);
}

init();
