import { initAuth } from '../services/auth.service.js';
import { evaluateColorHarmony, useOutfitPop } from '../services/outfit.service.js';
import { fetchActiveClosetForStudio } from '../services/wardrobe.service.js';
import { toast } from '../utils/dom.util.js';
import {
  renderStudioColumns,
  renderStudioShell,
  renderStudioStage,
} from '../views/studio.view.js';

const state = {
  user: null,
  userName: '',
  tops: [],
  bottoms: [],
  selT: null,
  selB: null,
  harm: undefined,
  loading: true,
  err: '',
  busy: false,
  tokenH: 0,
};

const appEl = document.getElementById('app');

const getSelectedTop = () => state.tops.find((x) => x.id_pakaian === state.selT);
const getSelectedBottom = () => state.bottoms.find((x) => x.id_pakaian === state.selB);

function renderCols() {
  const { topHtml, botHtml } = renderStudioColumns(state);
  const colTop = document.getElementById('col-top');
  const colBot = document.getElementById('col-bot');
  if (colTop) colTop.innerHTML = topHtml;
  if (colBot) colBot.innerHTML = botHtml;
}

function renderStage() {
  const stage = document.getElementById('stage');
  if (!stage) return;
  stage.innerHTML = renderStudioStage({
    selectedTop: getSelectedTop(),
    selectedBottom: getSelectedBottom(),
    selT: state.selT,
    selB: state.selB,
    harm: state.harm,
    err: state.err,
    busy: state.busy,
  });
}

function renderShell() {
  appEl.innerHTML = renderStudioShell(state.userName);
  renderCols();
  renderStage();
}

async function checkHarmony() {
  const top = getSelectedTop();
  const bottom = getSelectedBottom();
  const token = ++state.tokenH;

  if (!top || !bottom) {
    state.harm = undefined;
    renderStage();
    return;
  }

  state.harm = undefined;
  renderStage();

  const result = await evaluateColorHarmony(top.kelompok_warna, bottom.kelompok_warna);
  if (token !== state.tokenH) return;

  state.harm = result;
  renderStage();
}

function handlePick(kind, id) {
  if (kind === 'T') state.selT = id;
  else state.selB = id;
  state.err = '';
  renderCols();
  renderStage();
  checkHarmony();
}

function handleResetStage() {
  state.selT = null;
  state.selB = null;
  state.err = '';
  renderCols();
  renderStage();
}

async function handleWear() {
  if (state.busy || !state.selT || !state.selB) return;

  state.busy = true;
  state.err = '';
  renderStage();

  const res = await useOutfitPop({
    idAtasan: state.selT,
    idBawahan: state.selB,
    sumber: 'manual',
  });

  state.busy = false;
  if (!res.ok) {
    state.err = res.message;
    renderStage();
    return;
  }

  state.tops = state.tops.filter((x) => x.id_pakaian !== state.selT);
  state.bottoms = state.bottoms.filter((x) => x.id_pakaian !== state.selB);
  state.selT = state.tops[0] ? state.tops[0].id_pakaian : null;
  state.selB = state.bottoms[0] ? state.bottoms[0].id_pakaian : null;

  renderCols();
  renderStage();
  checkHarmony();
  toast('Outfit dipakai. Lihat di Riwayat Outfit.');
}

appEl.addEventListener('click', (e) => {
  const trigger = e.target.closest('[data-action]');
  if (!trigger) return;

  const { action, kind, id } = trigger.dataset;
  if (action === 'pick') handlePick(kind, Number(id));
  if (action === 'reset-stage') handleResetStage();
  if (action === 'wear') handleWear();
});

async function init() {
  const auth = await initAuth();
  state.user = auth.user;
  state.userName = auth.userName;
  renderShell();

  try {
    const { tops, bottoms } = await fetchActiveClosetForStudio(state.user.id);
    state.tops = tops;
    state.bottoms = bottoms;

    // Dari Katalog: studio.html?pakaian=ID memilih pakaian itu lebih dulu
    const want = Number(new URLSearchParams(window.location.search).get('pakaian'));
    state.selT = (tops.find((x) => x.id_pakaian === want) || tops[0] || {}).id_pakaian ?? null;
    state.selB = (bottoms.find((x) => x.id_pakaian === want) || bottoms[0] || {}).id_pakaian ?? null;
    state.loading = false;
    renderCols();
    renderStage();
    checkHarmony();
  } catch (error) {
    state.loading = false;
    state.err = error.message;
    renderShell();
  }
}

init();
