import { ROUTES } from '../config/constants.js';
import { esc } from '../utils/dom.util.js';
import { pageUrl } from '../utils/path.util.js';

export function renderSoonPage({ title }) {
  return `<main class="max-w-[1280px] mx-auto px-4 sm:px-8 py-16 text-center">
    <h1 class="font-serif text-3xl sm:text-4xl">${esc(title)}</h1>
    <p class="mt-3 text-slate-600">Halaman ini sedang dalam pengembangan.</p>
    <a href="${pageUrl(ROUTES.STUDIO)}" class="inline-block mt-6 h-10 leading-10 px-5 rounded-md bg-ink text-white text-sm font-medium hover:bg-navy transition-colors">Kembali ke Manual Studio →</a>
  </main>`;
}
