import { RECOMMENDATION_COUNT } from '../config/constants.js';
import { initAuth } from '../services/auth.service.js';
import { getMixRecommendations, useOutfitPop } from '../services/outfit.service.js';
import { fetchActiveClosetSummary, fetchStyles } from '../services/wardrobe.service.js';
import { toast } from '../utils/dom.util.js';
import { renderMixPage } from '../views/mix.view.js';

const state = {
  user: null,
  recs: [],
  styles: [],
  closetItems: [],
  filterStyleId: null,
  filterAnchorId: null,
  filterNote: '',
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
  provider: 'deterministic',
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
      idStyle: state.filterStyleId,
      idJangkar: state.filterAnchorId,
      catatanAcara: state.filterNote,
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
    state.provider = res.provider || 'deterministic';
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

async function handleApplyFilters() {
  if (state.loading || state.busy) return;
  const styleVal = document.getElementById('mix-style')?.value || '';
  const anchorVal = document.getElementById('mix-anchor')?.value || '';
  const noteVal = document.getElementById('mix-note')?.value || '';

  state.filterStyleId = styleVal ? Number(styleVal) : null;
  state.filterAnchorId = anchorVal ? Number(anchorVal) : null;
  state.filterNote = noteVal.trim();
  state.gen = 0;
  state.busy = true;
  render();
  await loadRecommendations();
  state.busy = false;
  render();
}

async function handleResetFilters() {
  if (state.loading || state.busy) return;
  state.filterStyleId = null;
  state.filterAnchorId = null;
  state.filterNote = '';
  state.gen = 0;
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
    idStyle: state.filterStyleId,
    skor: rec.s,
    errorOverrides: {
      ITEM_NOT_AVAILABLE: 'Salah satu pakaian sudah tidak ada di lemari aktif.',
    },
  });

  if (!res.ok) {
    toast(res.message);
  } else {
    toast('Outfit dipakai. Lihat di Riwayat Outfit.');
    // Jika item jangkar baru saja dipakai, kosongkan filter jangkar agar tidak 404 saat hitung ulang
    if (
      state.filterAnchorId === rec.t.id_pakaian ||
      state.filterAnchorId === rec.b.id_pakaian
    ) {
      state.filterAnchorId = null;
    }
    state.closetItems = state.closetItems.filter(
      (i) => i.id_pakaian !== rec.t.id_pakaian && i.id_pakaian !== rec.b.id_pakaian
    );
  }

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
  if (action === 'reset-filters') handleResetFilters();
});

appEl.addEventListener('submit', (e) => {
  if (e.target.id === 'mix-filter-form') {
    e.preventDefault();
    handleApplyFilters();
  }
});

async function init() {
  const auth = await initAuth();
  state.user = auth.user;

  const anchorParam = Number(new URLSearchParams(window.location.search).get('jangkar'));
  if (anchorParam > 0) state.filterAnchorId = anchorParam;

  render();

  const [styles, closetItems] = await Promise.all([
    fetchStyles(),
    fetchActiveClosetSummary(state.user.id),
  ]);
  state.styles = styles;
  state.closetItems = closetItems;
  if (state.filterAnchorId && !closetItems.some((i) => i.id_pakaian === state.filterAnchorId)) {
    state.filterAnchorId = null;
  }

  await loadRecommendations();
  state.loading = false;
  render();
}

init();
