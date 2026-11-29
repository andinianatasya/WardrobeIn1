/**
 * Resolver URL berbasis lokasi root aplikasi (src/utils/path.util.js → naik 2 tingkat ke root).
 * Bekerja konsisten baik dari index.html di root maupun dari halaman di dalam folder pages/.
 */
const APP_ROOT = new URL('../../', import.meta.url);

export function appUrl(relativePath) {
  return new URL(relativePath, APP_ROOT).href;
}

export function assetUrl(relativePath) {
  return appUrl(`assets/${relativePath.replace(/^\/+/, '')}`);
}

export function pageUrl(routePath) {
  return appUrl(routePath.replace(/^\/+/, ''));
}
