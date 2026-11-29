import { NAV_TABS, ROUTES } from '../../config/constants.js';
import { esc } from '../../utils/dom.util.js';
import { assetUrl, pageUrl } from '../../utils/path.util.js';

export function renderNavbar(activeTab, userName) {
  const logoHtml = `<a href="${pageUrl(ROUTES.STUDIO)}" class="flex items-center gap-2 shrink-0">
    <img src="${assetUrl('img/logo.svg')}" alt="" class="h-8 w-auto rounded-md">
    <span class="font-serif text-xl">WardrobeIn</span></a>`;

  const navLinks = NAV_TABS.map(([key, label, route]) => {
    const active = key === activeTab;
    return `<a href="${pageUrl(route)}" ${active ? 'aria-current="page"' : ''} class="px-3 py-1.5 rounded-md whitespace-nowrap transition-colors ${
      active ? 'bg-navy text-white' : 'text-slate-700 hover:bg-white'
    }">${label}</a>`;
  }).join('');

  return `<header class="max-w-[1280px] mx-auto px-4 sm:px-8 pt-4">
  <div class="flex flex-wrap lg:flex-nowrap items-center justify-between gap-3 bg-white/80 backdrop-blur rounded-xl px-4 py-2.5 shadow-sm border border-black/5">
    <div class="flex items-center gap-2 shrink-0 order-1">${logoHtml}<span class="hidden sm:inline-block text-[11px] font-medium uppercase tracking-wider bg-[#E9E8E4] text-slate-600 rounded-full px-2.5 py-1">AI Closet</span></div>
    <a id="nav-profile-link" href="${pageUrl(ROUTES.PROFIL)}" title="Buka profil" class="order-2 lg:order-3 text-sm font-medium whitespace-nowrap max-w-[160px] truncate rounded-md px-4 py-2 bg-navy text-white hover:bg-ink transition-colors">${esc(userName || 'Profil')}</a>
    <nav aria-label="Navigasi utama" class="order-3 lg:order-2 w-full lg:w-auto flex gap-1 bg-sand rounded-lg p-1 overflow-x-auto text-sm">
      ${navLinks}
    </nav>
  </div></header>`;
}
