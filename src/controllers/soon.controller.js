import { NAV_TABS } from '../config/constants.js';
import { initAuth } from '../services/auth.service.js';
import { renderSoonPage } from '../views/soon.view.js';

async function init() {
  await initAuth();
  const key = new URLSearchParams(window.location.search).get('p') || 'mix';
  const tab = NAV_TABS.find((t) => t[0] === key) || NAV_TABS[0];

  document.getElementById('app').innerHTML = renderSoonPage({
    title: tab[1],
  });
}

init();
