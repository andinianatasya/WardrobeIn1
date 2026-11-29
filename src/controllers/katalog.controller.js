import { initAuth } from '../services/auth.service.js';
import {
  countOutfitReferences,
  deleteClothingItem,
  fetchCatalogItems,
} from '../services/wardrobe.service.js';
import { toast } from '../utils/dom.util.js';
import { renderKatalogPage } from '../views/katalog.view.js';

const state = {
  user: null,
  userName: '',
  items: [],
  filter: 'semua',
  loading: true,
  err: '',
  hapusId: null,
};

const appEl = document.getElementById('app');
const dlgEl = document.getElementById('dlg');
const dlgTextEl = document.getElementById('dlg-text');
const dlgWarnEl = document.getElementById('dlg-warn');
const dlgOkBtn = document.getElementById('dlg-ok');
const dlgCancelBtn = document.getElementById('dlg-cancel');

function render() {
  appEl.innerHTML = renderKatalogPage(state);
}

async function handleAskDelete(id) {
  const item = state.items.find((x) => x.id_pakaian === id);
  if (!item) return;

  state.hapusId = id;
  dlgTextEl.textContent = `“${item.nama_item || 'Pakaian ini'}” akan dihapus permanen dari lemari beserta fotonya.`;
  dlgWarnEl.textContent = '';
  dlgOkBtn.disabled = false;
  dlgEl.showModal();

  // Peringatan: outfit_item ON DELETE CASCADE → pakaian ikut hilang dari riwayat outfit
  const refCount = await countOutfitReferences(id);
  if (refCount > 0 && state.hapusId === id) {
    dlgWarnEl.textContent = `Pakaian ini tercatat di ${refCount} riwayat outfit dan akan ikut hilang dari riwayat tersebut.`;
  }
}

async function handleConfirmDelete() {
  const item = state.items.find((x) => x.id_pakaian === state.hapusId);
  if (!item) return;

  dlgOkBtn.disabled = true;
  try {
    await deleteClothingItem(item);
    state.items = state.items.filter((x) => x.id_pakaian !== item.id_pakaian);
    dlgEl.close();
    render();
    toast('Pakaian dihapus dari lemari.');
  } catch (error) {
    dlgOkBtn.disabled = false;
    dlgWarnEl.textContent = error.message;
  }
}

appEl.addEventListener('click', (e) => {
  const trigger = e.target.closest('[data-action]');
  if (!trigger) return;

  const { action, filter, id } = trigger.dataset;
  if (action === 'filter') {
    state.filter = filter;
    render();
  }
  if (action === 'ask-delete') {
    handleAskDelete(Number(id));
  }
});

dlgCancelBtn.addEventListener('click', () => dlgEl.close());
dlgOkBtn.addEventListener('click', handleConfirmDelete);

async function init() {
  const auth = await initAuth();
  state.user = auth.user;
  state.userName = auth.userName;
  render();

  try {
    state.items = await fetchCatalogItems(state.user.id);
  } catch (error) {
    state.err = error.message;
  } finally {
    state.loading = false;
    render();
  }
}

init();
