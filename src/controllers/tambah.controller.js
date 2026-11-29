import { COLOR_PRESETS } from '../config/constants.js';
import { analyzeClothingImage, isAiApiEnabled } from '../services/ai.service.js';
import { initAuth } from '../services/auth.service.js';
import {
  findNearestPresetIndex,
  getColorGroupFromHex,
  scanDominantColorFromImage,
} from '../services/color.service.js';
import {
  captureVideoFrameToBlob,
  compressImageToJpeg,
  isCameraSupported,
  openRearCameraStream,
  stopMediaStream,
} from '../services/media.service.js';
import { createClothingItem, fetchCategories, fetchStyles } from '../services/wardrobe.service.js';
import { safeHex } from '../utils/dom.util.js';
import {
  getCameraButtonHtml,
  getSaveButtonDefaultHtml,
  renderColorPalette,
  renderStyleChips,
  renderSubcategories,
  renderTambahPage,
} from '../views/tambah.view.js';

const SCAN_FRACTIONS = [0.6, 0.35, 0.85]; // Porsi area tengah foto yang dipindai

const state = {
  user: null,
  kategori: [],
  styles: [],
  tipe: 'atasan',
  katId: null,
  styleId: null,
  hex: null,
  preset: null,
  grupApi: null, // Kelompok warna dari API (null = pakai perhitungan di browser)
  photo: null,
  stream: null,
  photoUrl: null,
  busy: false,
  scanMode: 0,
};

const appEl = document.getElementById('app');
const $ = (id) => document.getElementById(id);

function setPhotoMsg(text, ok = false) {
  const el = $('fmsg');
  if (!el) return;
  el.textContent = text || '';
  el.className = 'mt-3 text-sm empty:hidden ' + (ok ? 'text-emerald-800' : 'text-rust');
}

function setFormMsg(text, ok = false) {
  const el = $('msg');
  if (!el) return;
  el.textContent = text || '';
  el.className = 'mt-4 text-sm empty:hidden ' + (ok ? 'text-emerald-800' : 'text-rust');
}

function updateSubcategories() {
  const el = $('subs');
  if (el) el.innerHTML = renderSubcategories(state);
}

function updateStyleChips() {
  const el = $('style-chips');
  if (el) el.innerHTML = renderStyleChips(state);
}

function updatePalette() {
  const paletEl = $('palet');
  const hexEl = $('hexv');
  if (paletEl) paletEl.innerHTML = renderColorPalette(state);
  if (hexEl) hexEl.textContent = state.hex || '—';
}

function updatePhotoPreview() {
  const hasPhoto = Boolean(state.photoUrl);
  const camActive = Boolean(state.stream);
  const video = $('vid');

  $('pimg')?.classList.toggle('hidden', !hasPhoto || camActive);
  video?.classList.toggle('hidden', !camActive);
  $('pempty')?.classList.toggle('hidden', hasPhoto || camActive);
  $('rescan')?.classList.toggle('hidden', !hasPhoto || camActive);

  // Pasang ulang stream kamera bila halaman di-render ulang saat kamera aktif (mis. ganti tipe kategori)
  if (camActive && video && video.srcObject !== state.stream) {
    video.srcObject = state.stream;
    video.play().catch(() => {});
  }

  const camBtn = $('btn-cam');
  if (camBtn) camBtn.innerHTML = getCameraButtonHtml(camActive);
  if (hasPhoto && $('pimg')) $('pimg').src = state.photoUrl;
}

function setSelectedHex(hexValue, presetIdx, fromApi = false) {
  if (!fromApi) state.grupApi = null;
  state.hex = safeHex(hexValue, '#808080');
  state.preset = presetIdx;
  updatePalette();
}

function render() {
  appEl.innerHTML = renderTambahPage(state);

  const onFileChosen = (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (file) processPhotoFile(file);
  };
  $('file').addEventListener('change', onFileChosen);
  $('camin').addEventListener('change', onFileChosen);
  $('pimg').onerror = () => setPhotoMsg('Pratinjau foto gagal dimuat.');
  $('cpick').addEventListener('input', (e) => setSelectedHex(e.target.value, null));

  updateSubcategories();
  updateStyleChips();
  updatePalette();
  updatePhotoPreview();
  if (!state.kategori.length) {
    setFormMsg('Daftar kategori tidak dapat dimuat. Periksa policy baca tabel kategori.');
  }
}

function stopCamera() {
  stopMediaStream(state.stream);
  state.stream = null;
  const video = $('vid');
  if (video) video.srcObject = null;
}

async function handleCameraAction() {
  if (state.stream) {
    const video = $('vid');
    const blob = await captureVideoFrameToBlob(video, 0.95);
    stopCamera();
    if (blob) await processPhotoFile(blob);
    return;
  }

  if (!isCameraSupported()) {
    $('camin')?.click();
    return;
  }

  try {
    state.stream = await openRearCameraStream();
    const video = $('vid');
    video.srcObject = state.stream;
    await video.play();
    updatePhotoPreview();
    setFormMsg('');
  } catch {
    state.stream = null;
    setFormMsg('Kamera tidak dapat diakses. Memakai kamera bawaan perangkat / pilih file.');
    $('camin')?.click();
  }
}

function detectDominantColor(isRescan = false) {
  const img = $('pimg');
  if (!img || !img.naturalWidth) return;

  state.scanMode = isRescan ? (state.scanMode + 1) % SCAN_FRACTIONS.length : 0;
  const fraction = SCAN_FRACTIONS[state.scanMode];
  const result = scanDominantColorFromImage(img, fraction);
  if (!result) return;

  setSelectedHex(result.hex, result.presetIndex);
  if (isRescan) {
    setPhotoMsg(`Dipindai ulang (area tengah ${Math.round(fraction * 100)}%): ${state.hex}`, true);
  } else {
    setPhotoMsg('');
  }
}

async function analyzeWithServer() {
  if (!isAiApiEnabled() || !state.photo) return;
  try {
    const res = await analyzeClothingImage(state.photo);
    setSelectedHex(res.warna_dominan, findNearestPresetIndex(res.warna_dominan), true);
    state.grupApi = res.kelompok_warna;
    setPhotoMsg(`Warna terdeteksi server: ${res.nama_warna} (${res.kelompok_warna})`, true);
  } catch (error) {
    console.warn('API analisis gagal:', error.message);
  }
}

async function processPhotoFile(file) {
  stopCamera();
  setPhotoMsg('Memproses foto…', true);

  try {
    if (file.type && !/^image\//.test(file.type)) {
      setPhotoMsg('Pilih file gambar (JPG atau PNG).');
      return;
    }

    const compressed = await compressImageToJpeg(file);
    if (!compressed) {
      setPhotoMsg('Foto terlalu besar untuk dikompres. Coba foto lain.');
      return;
    }

    state.photo = compressed;
    if (state.photoUrl) URL.revokeObjectURL(state.photoUrl);
    state.photoUrl = URL.createObjectURL(compressed);

    $('pimg').onload = () => {
      detectDominantColor(false);
      analyzeWithServer();
    };
    updatePhotoPreview();
    setFormMsg('');
  } catch (error) {
    console.error(error);
    setPhotoMsg('Gambar tidak dapat dibaca: ' + (error.message || error));
  }
}

function resetForm() {
  stopCamera();
  if (state.photoUrl) URL.revokeObjectURL(state.photoUrl);
  state.photo = null;
  state.photoUrl = null;
  state.hex = null;
  state.preset = null;
  state.grupApi = null;
  state.styleId = null;
  if ($('file')) $('file').value = '';
  state.katId = (state.kategori.find((k) => k.tipe === state.tipe) || {}).id_kategori ?? null;
  render();
}

async function handleSave() {
  if (state.busy) return;
  if (!state.photo) return setFormMsg('Tambahkan foto pakaian terlebih dahulu.');
  if (!state.katId) return setFormMsg('Pilih jenis pakaian.');
  if (!state.hex) return setFormMsg('Pilih warna pakaian.');

  const kat = state.kategori.find((k) => k.id_kategori === state.katId);
  const grup =
    state.grupApi ||
    (state.preset !== null ? COLOR_PRESETS[state.preset].g : getColorGroupFromHex(state.hex));
  const nama = kat.nama_kategori + ' ' + (state.preset !== null ? COLOR_PRESETS[state.preset].n : 'Custom');

  state.busy = true;
  const saveBtn = $('save');
  saveBtn.disabled = true;
  saveBtn.textContent = 'Menyimpan…';
  setFormMsg('');

  const restoreSaveBtn = () => {
    state.busy = false;
    const btn = $('save');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = getSaveButtonDefaultHtml();
    }
  };

  try {
    await createClothingItem({
      authId: state.user.id,
      idKategori: state.katId,
      idStyle: state.styleId,
      namaItem: nama,
      warnaDominan: state.hex,
      kelompokWarna: grup,
      photoBlob: state.photo,
    });
    restoreSaveBtn();
    resetForm();
    setFormMsg(`“${nama}” berhasil disimpan ke katalog lemari.`, true);
  } catch (error) {
    restoreSaveBtn();
    setFormMsg(error.message);
  }
}

appEl.addEventListener('click', (e) => {
  const trigger = e.target.closest('[data-action]');
  if (!trigger) return;

  const { action, type, id, hex, index } = trigger.dataset;
  switch (action) {
    case 'rescan':
      detectDominantColor(true);
      break;
    case 'camera':
      handleCameraAction();
      break;
    case 'upload-trigger':
      $('file')?.click();
      break;
    case 'pick-type':
      state.tipe = type;
      state.katId = (state.kategori.find((k) => k.tipe === type) || {}).id_kategori ?? null;
      render();
      break;
    case 'pick-category':
      state.katId = Number(id);
      updateSubcategories();
      break;
    case 'pick-style':
      state.styleId = id ? Number(id) : null;
      updateStyleChips();
      break;
    case 'pick-preset':
      setSelectedHex(hex, Number(index));
      break;
    case 'pick-custom-color': {
      const picker = $('cpick');
      if (picker) {
        if (state.hex) picker.value = safeHex(state.hex, '#808080');
        picker.click();
      }
      break;
    }
    case 'save':
      handleSave();
      break;
    case 'reset':
      resetForm();
      break;
  }
});

window.addEventListener('pagehide', stopCamera);

async function init() {
  const auth = await initAuth();
  state.user = auth.user;

  const [kategori, styles] = await Promise.all([fetchCategories(), fetchStyles()]);
  state.kategori = kategori;
  state.styles = styles;
  state.tipe = (state.kategori[0] || {}).tipe || 'atasan';
  state.katId = (state.kategori.find((k) => k.tipe === state.tipe) || {}).id_kategori ?? null;
  render();
}

init();
