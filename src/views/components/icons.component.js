import { assetUrl } from '../../utils/path.util.js';

const ICON_FILES = {
  upload: 'icons/upload.svg',
  camera: 'icons/kamera.svg',
  hanger: 'icons/gantungan.svg',
  note: 'icons/catatan.svg',
  save: 'icons/simpan.svg',
  eye: 'icons/mata.svg',
  shirt: 'icons/baju.svg',
  pants: 'icons/celana.svg',
  mechanism: 'icons/mekanisme.svg',
  swap: 'icons/padu.svg',
  return: 'icons/kembalikan.svg',
};

const ICON_PATHS = {
  note: '<path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  mechanism: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M9 20h6M12 16v4M8.5 10l2.5 2.5L15.5 7.5"/>',
  swap: '<path d="M4 8h14m0 0-3-3m3 3-3 3M20 16H6m0 0 3-3m-3 3 3 3"/>',
  camera: '<path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="3.5"/>',
  upload: '<path d="M12 16V5m0 0-4 4m4-4 4 4"/><path d="M5 15v3a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3"/>',
  hanger: '<path d="M12 7.5a2 2 0 1 1 2 2c-1 0-2 .8-2 2V12"/><path d="M12 12 3.6 18.2a1 1 0 0 0 .6 1.8h15.6a1 1 0 0 0 .6-1.8L12 12Z"/>',
  return: '<path d="M12 3v8m0 0-3-3m3 3 3-3"/><path d="M4 14h4l1 2h6l1-2h4v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4Z"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
};

const ICON_RUST = ['note', 'mechanism'];

export function ic(name, cls = 'w-4 h-4') {
  const stroke = ICON_RUST.includes(name) ? '#A63D26' : '#0B1526';
  const fallbackSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON_PATHS[name] || ''}</svg>`;
  const src = ICON_FILES[name]
    ? assetUrl(ICON_FILES[name])
    : 'data:image/svg+xml,' + encodeURIComponent(fallbackSvg);

  return `<img src="${src}" alt="" aria-hidden="true" class="${cls} shrink-0 object-contain">`;
}
