import { getAppUserId, initAuth } from '../services/auth.service.js';
import {
  fetchWearHistory,
  returnAllOutfits,
  returnOutfit,
  returnSingleItem,
} from '../services/history.service.js';
import { toast } from '../utils/dom.util.js';
import { renderHistoryPage } from '../views/history.view.js';

const state = {
  user: null,
  userName: '',
  idUser: null,
  rows: [],
  loading: true,
  err: '',
  busy: false,
};

const appEl = document.getElementById('app');

function render() {
  appEl.innerHTML = renderHistoryPage(state);
}

async function loadHistory() {
  try {
    state.rows = await fetchWearHistory(state.idUser);
    state.err = '';
  } catch (error) {
    state.err = error.message;
  } finally {
    state.loading = false;
    render();
  }
}

async function handleReturnOutfit(idRiwayat) {
  if (state.busy) return;
  state.busy = true;
  render();

  const res = await returnOutfit(idRiwayat);
  state.busy = false;
  if (!res.ok) {
    render();
    toast(res.message);
    return;
  }

  toast('Outfit dikembalikan ke lemari.');
  await loadHistory();
}

async function handleReturnAll() {
  const activeIds = state.rows
    .filter((r) => r.status === 'dipakai')
    .map((r) => r.id_riwayat);

  if (!activeIds.length || !window.confirm(`Kembalikan ${activeIds.length} outfit ke lemari?`)) {
    return;
  }

  state.busy = true;
  render();

  const { failed } = await returnAllOutfits(activeIds);
  state.busy = false;
  toast(
    failed
      ? `${failed} outfit gagal dikembalikan.`
      : 'Semua outfit dikembalikan ke lemari.'
  );
  await loadHistory();
}

async function handleReturnItem(idRiwayat, posisi) {
  if (state.busy) return;
  state.busy = true;
  render();

  const res = await returnSingleItem(idRiwayat, posisi);
  state.busy = false;
  if (!res.ok) {
    render();
    toast(res.message);
    return;
  }

  toast('Pakaian dikembalikan ke lemari.');
  await loadHistory();
}

appEl.addEventListener('click', (e) => {
  const trigger = e.target.closest('[data-action]');
  if (!trigger) return;

  const { action, id, posisi } = trigger.dataset;
  if (action === 'return-outfit') handleReturnOutfit(Number(id));
  if (action === 'return-all') handleReturnAll();
  if (action === 'return-item') handleReturnItem(Number(id), posisi);
});

async function init() {
  const auth = await initAuth();
  state.user = auth.user;
  state.userName = auth.userName;
  render();

  const idUser = await getAppUserId(state.user.id);
  if (idUser == null) {
    state.loading = false;
    state.err = 'Data akun tidak ditemukan.';
    render();
    return;
  }

  state.idUser = idUser;
  await loadHistory();
}

init();
