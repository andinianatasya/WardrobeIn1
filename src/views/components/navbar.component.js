import { NAV_TABS, ROUTES } from '../../config/constants.js';
import { esc } from '../../utils/dom.util.js';
import { assetUrl, pageUrl } from '../../utils/path.util.js';

export function renderNavbar(activeTab, userName) {
  const logoHtml = `<a href="${pageUrl(ROUTES.STUDIO)}" class="flex items-center gap-2">
    <img src="${assetUrl('img/logo.svg')}" alt="" class="h-8 w-auto rounded-md">
    <span class="font-serif text-xl">WardrobeIn</span></a>`;

  const navLinks = NAV_TABS.map(
    ([key, label, route]) =>
      `<a href="${pageUrl(route)}" class="px-3 py-1.5 rounded-md whitespace-nowrap ${
        key === activeTab ? 'bg-navy text-white' : 'text-slate-700 hover:bg-white'
      }">${label}</a>`
  ).join('');

  return `<header class="max-w-[1280px] mx-auto px-4 pt-4">
  <div class="flex items-center justify-between gap-4 bg-white/60 rounded-xl px-4 py-2 shadow-sm">
    <div class="flex items-center gap-2">${logoHtml}<span class="hidden sm:inline-block text-[11px] font-medium uppercase tracking-wider bg-[#E9E8E4] text-slate-600 rounded-full px-2.5 py-1">AI Closet</span></div>
    <nav class="flex gap-1 bg-sand rounded-lg p-1 overflow-x-auto text-sm">
      ${navLinks}
    </nav>
    <a id="nav-profile-link" href="${pageUrl(ROUTES.PROFIL)}" title="Buka profil" class="text-sm font-medium whitespace-nowrap max-w-[160px] truncate rounded-md px-4 py-2 bg-navy text-white hover:bg-ink transition-colors">${esc(userName)}</a>
  </div></header>`;
}
