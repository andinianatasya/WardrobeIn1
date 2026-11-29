import { RECOMMENDATION_COUNT } from '../config/constants.js';
import { initAuth } from '../services/auth.service.js';
import { getMixRecommendations, useOutfitPop } from '../services/outfit.service.js';
import { toast } from '../utils/dom.util.js';
import { renderMixPage } from '../views/mix.view.js';

const state = {
  user: null,
  userName: '',
  recs: [],
  nAtasan: 0,
  nBawahan: 0,
  urlCache: {},
  harmonyCache: {},
  toneNone: false,
  toneName: '',
  harmErr: false,
  loading: true,
  err: '',
  busy: false,
  gen: 0,
  mode: 'lokal',
  apiErr: '',
};

const appEl = document.getElementById('app');

function render() {
  appEl.innerHTML = renderMixPage(state);
}

async function loadRecommendations() {
  state.err = '';
  try {
    const res = await getMixRecommendations({
      authId: state.user.id,
      count: RECOMMENDATION_COUNT,
      isVariation: state.gen > 0,
      harmonyCache: state.harmonyCache,
      urlCache: state.urlCache,
    });
    state.recs = res.recs;
    state.nAtasan = res.nAtasan;
    state.nBawahan = res.nBawahan;
    state.toneNone = res.toneNone;
    state.toneName = res.toneName;
    state.harmErr = res.harmErr;
    state.mode = res.mode;
    state.apiErr = res.apiErr;
  } catch (error) {
    state.err = error.message;
    state.recs = [];
  }
}

async function handleRefresh() {
  if (state.loading || state.busy) return;
  state.gen++;
  state.busy = true;
  render();
  await loadRecommendations();
  state.busy = false;
  render();
}

async function handleWear(index) {
  const rec = state.recs[index];
  if (!rec || state.busy) return;

  state.busy = true;
  render();

  const res = await useOutfitPop({
    idAtasan: rec.t.id_pakaian,
    idBawahan: rec.b.id_pakaian,
    sumber: 'ai',
    errorOverrides: {
      ITEM_NOT_AVAILABLE: 'Salah satu pakaian sudah tidak ada di lemari aktif.',
    },
  });

  if (!res.ok) toast(res.message);
  else toast('Outfit dipakai. Lihat di Riwayat Outfit.');

  await loadRecommendations(); // Lemari berubah (atau data usang) → hitung ulang
  state.busy = false;
  render();
}

appEl.addEventListener('click', (e) => {
  const trigger = e.target.closest('[data-action]');
  if (!trigger) return;

  const { action, index } = trigger.dataset;
  if (action === 'refresh') handleRefresh();
  if (action === 'wear') handleWear(Number(index));
});

async function init() {
  const auth = await initAuth();
  state.user = auth.user;
  state.userName = auth.userName;

  render();
  await loadRecommendations();
  state.loading = false;
  render();
}

init();
