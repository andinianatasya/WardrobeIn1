import { NAV_TABS } from '../config/constants.js';
import { initAuth } from '../services/auth.service.js';
import { renderNavbar } from '../views/components/navbar.component.js';

export const USER_UPDATED_EVENT = 'wardrobe:user-updated';

/** Menentukan tab aktif dari atribut data-active, pathname halaman, atau query ?p= (soon.html). */
export function resolveActiveTab(mountEl, pathname = window.location.pathname, search = window.location.search) {
  if (mountEl && mountEl.dataset.active !== undefined) {
    return mountEl.dataset.active;
  }

  const file = pathname.split('/').pop() || '';
  if (file === 'soon.html') {
    const param = new URLSearchParams(search).get('p') || NAV_TABS[0][0];
    return NAV_TABS.some(([key]) => key === param) ? param : NAV_TABS[0][0];
  }

  const match = NAV_TABS.find(([, , route]) => route.split('/').pop() === file);
  return match ? match[0] : '';
}

export function notifyNavbarUserUpdated(userName) {
  window.dispatchEvent(new CustomEvent(USER_UPDATED_EVENT, { detail: { userName } }));
}

async function initNavbar() {
  const mountEl = document.getElementById('navbar');
  if (!mountEl) return;

  const auth = await initAuth();
  const activeTab = resolveActiveTab(mountEl);

  const render = (name) => {
    mountEl.innerHTML = renderNavbar(activeTab, name);
  };

  render(auth.userName);

  window.addEventListener(USER_UPDATED_EVENT, (e) => {
    const nextName = e.detail?.userName;
    if (typeof nextName === 'string') render(nextName);
  });
}

if (typeof document !== 'undefined') {
  initNavbar();
}
