import { esc } from '../utils/dom.util.js';
import { renderNavbar } from './components/navbar.component.js';

export function renderSoonPage({ activeKey, title, userName }) {
  return (
    renderNavbar(activeKey, userName) +
    `<main class="max-w-[1280px] mx-auto px-4 sm:px-8 py-16 text-center">
      <h1 class="font-serif text-3xl">${esc(title)}</h1>
      <p class="mt-3 text-slate-600">Halaman ini belum dibuat.</p>
    </main>`
  );
}
