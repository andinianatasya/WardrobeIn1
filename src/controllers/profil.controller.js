import { BIO_MAX_LENGTH } from '../config/constants.js';
import { changePassword, initAuth, logout } from '../services/auth.service.js';
import {
  fetchActiveClosetStats,
  fetchProfileData,
  updateProfile,
} from '../services/profile.service.js';
import {
  renderClosetStat,
  renderProfilPage,
  renderToneSection,
} from '../views/profil.view.js';
import { notifyNavbarUserUpdated } from './navbar.controller.js';

const state = {
  authUser: null,
  user: null,
  bioSupported: true,
  tones: [],
  noneId: null,
  baseline: null,
  draft: null,
  stat: null,
};

const appEl = document.getElementById('app');

function setGlobalMsg(text, ok = false) {
  const el = document.getElementById('gmsg');
  if (!el) return;
  el.textContent = text || '';
  el.className = 'text-sm empty:hidden ' + (ok ? 'text-emerald-800' : 'text-rust');
}

function updateToneSection() {
  const toneSec = document.getElementById('tone-sec');
  if (toneSec) toneSec.innerHTML = renderToneSection(state);
}

function updateStatSection() {
  const statEl = document.getElementById('stat');
  if (statEl) statEl.innerHTML = renderClosetStat(state.stat);
}

function render() {
  appEl.innerHTML = renderProfilPage(state);
  updateToneSection();
  updateStatSection();
}

async function handleSaveProfile() {
  const nama = state.draft.nama.trim();
  if (!nama) {
    setGlobalMsg('Nama lengkap tidak boleh kosong.');
    document.getElementById('nama')?.focus();
    return;
  }

  const payload = {
    nama_profil: nama,
    id_tone: state.draft.on ? state.draft.toneId : state.noneId,
  };
  if (state.bioSupported) payload.bio = state.draft.bio.trim() || null;

  const saveBtn = document.getElementById('gsave');
  saveBtn.disabled = true;
  saveBtn.textContent = 'Menyimpan…';
  setGlobalMsg('');

  const res = await updateProfile(state.authUser.id, payload, state.draft.toneId);
  saveBtn.disabled = false;
  saveBtn.textContent = 'Simpan Profil';

  if (!res.ok) {
    setGlobalMsg(res.message);
    return;
  }

  state.draft.nama = nama;
  state.baseline = { ...state.draft };
  notifyNavbarUserUpdated(nama);

  const memberName = document.getElementById('mname');
  if (memberName) memberName.textContent = nama;

  setGlobalMsg('Profil berhasil disimpan.', true);
}

async function handlePasswordSubmit(e) {
  e.preventDefault();
  const msgEl = document.getElementById('pmsg');
  const btn = document.getElementById('pw-btn');
  const say = (text, ok = false) => {
    msgEl.textContent = text;
    msgEl.className = 'mt-3 text-sm empty:hidden ' + (ok ? 'text-emerald-800' : 'text-rust');
  };

  const currentPassword = document.getElementById('pw-cur').value;
  const newPassword = document.getElementById('pw-new').value;

  if (!currentPassword) return say('Isi kata sandi saat ini.');
  if (newPassword.length < 8 || !/[^A-Za-z0-9]/.test(newPassword)) {
    return say('Kata sandi baru minimal 8 karakter dan mengandung simbol.');
  }

  btn.disabled = true;
  btn.textContent = 'Memperbarui…';
  say('');

  const res = await changePassword({
    email: state.authUser.email,
    currentPassword,
    newPassword,
  });

  btn.disabled = false;
  btn.textContent = 'Perbarui Kata Sandi';
  if (!res.ok) {
    say(res.message);
    return;
  }

  e.target.reset();
  say(res.message, true);
}

appEl.addEventListener('click', (e) => {
  const trigger = e.target.closest('[data-action]');
  if (!trigger) return;

  const { action, id } = trigger.dataset;
  switch (action) {
    case 'pick-tone':
      if (!state.draft.on) return;
      state.draft.toneId = Number(id);
      updateToneSection();
      break;
    case 'toggle-tone':
      state.draft.on = !state.draft.on;
      updateToneSection();
      break;
    case 'open-guide':
      document.getElementById('panduan')?.showModal();
      break;
    case 'close-guide':
      document.getElementById('panduan')?.close();
      break;
    case 'logout':
      logout();
      break;
    case 'cancel':
      state.draft = { ...state.baseline };
      render();
      setGlobalMsg('');
      break;
    case 'save':
      handleSaveProfile();
      break;
  }
});

appEl.addEventListener('input', (e) => {
  if (e.target.id === 'nama') {
    state.draft.nama = e.target.value;
  }
  if (e.target.id === 'bio') {
    state.draft.bio = e.target.value;
    const counter = document.getElementById('bcount');
    if (counter) counter.textContent = `${e.target.value.length}/${BIO_MAX_LENGTH}`;
  }
});

appEl.addEventListener('submit', (e) => {
  if (e.target.id === 'pw-form') {
    handlePasswordSubmit(e);
  }
});

async function init() {
  const auth = await initAuth();
  state.authUser = auth.user;

  const data = await fetchProfileData(state.authUser, auth.userName);
  state.user = data.user;
  state.bioSupported = data.bioSupported;
  state.tones = data.tones;
  state.noneId = data.noneId;
  state.baseline = data.baseline;
  state.draft = { ...data.baseline };

  render();

  state.stat = await fetchActiveClosetStats(state.user.id_user);
  updateStatSection();
}

init();
