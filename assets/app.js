const LOGO_SRC = 'assets/img/logo.svg';

let userName = '';
let currentUser = null;
const esc = (s) => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

async function initAuth() {
  const session = await requireAuth();                 // belum login → diarahkan ke login.html
  if (!session) return new Promise(() => {});          // hentikan render selama redirect
  currentUser = session.user;
  userName = session.user.user_metadata?.username || session.user.email;
  try {
    const { data } = await db.from('users').select('nama_profil, username')
      .eq('auth_id', session.user.id).maybeSingle();
    if (data) userName = data.nama_profil || data.username;
  } catch {}
}
async function logout() { await db.auth.signOut(); location.href = 'login.html'; }

/* ===== Ikon (tag <img>) =====
   ICON_FILE  : ikon dari desain Anda (file di assets/icons/)
   ICON_PATH  : ikon bawaan (dipakai bila nama tidak ada di ICON_FILE)
   ic('camera', 'w-4 h-4')                        → ikon apa adanya
   ic('camera', 'w-4 h-4 brightness-0 invert')    → dipaksa putih (untuk tombol gelap)
   ic('camera', 'w-4 h-4 brightness-0')           → dipaksa hitam */
const ICON_FILE = {
  upload:    'assets/icons/upload.svg',
  camera:    'assets/icons/kamera.svg',
  hanger:    'assets/icons/gantungan.svg',
  note:      'assets/icons/catatan.svg',
  save:      'assets/icons/simpan.svg',
  eye:       'assets/icons/mata.svg',
  shirt:     'assets/icons/baju.svg',
  pants:     'assets/icons/celana.svg',
  mechanism: 'assets/icons/mekanisme.svg',
  swap:      'assets/icons/padu.svg',
  return:    'assets/icons/kembalikan.svg'
  // trash: 'assets/icons/sampah.png'
};
const ICON_PATH = {
  note: '<path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  mechanism: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M9 20h6M12 16v4M8.5 10l2.5 2.5L15.5 7.5"/>',
  swap: '<path d="M4 8h14m0 0-3-3m3 3-3 3M20 16H6m0 0 3-3m-3 3 3 3"/>',
  camera: '<path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="3.5"/>',
  upload: '<path d="M12 16V5m0 0-4 4m4-4 4 4"/><path d="M5 15v3a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3"/>',
  hanger: '<path d="M12 7.5a2 2 0 1 1 2 2c-1 0-2 .8-2 2V12"/><path d="M12 12 3.6 18.2a1 1 0 0 0 .6 1.8h15.6a1 1 0 0 0 .6-1.8L12 12Z"/>',
  return: '<path d="M12 3v8m0 0-3-3m3 3 3-3"/><path d="M4 14h4l1 2h6l1-2h4v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4Z"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>'
};
const ICON_RUST = ['note', 'mechanism'];   // warna ikon bawaan: terakota; lainnya navy

function ic(name, cls = 'w-4 h-4') {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${ICON_RUST.includes(name) ? '#A63D26' : '#0B1526'}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON_PATH[name] || ''}</svg>`;
  const src = ICON_FILE[name] || 'data:image/svg+xml,' + encodeURIComponent(svg);
  return `<img src="${src}" alt="" aria-hidden="true" class="${cls} shrink-0 object-contain">`;
}

/* ===== Komponen bersama ===== */
const logo = `<a href="studio.html" class="flex items-center gap-2">
  <img src="${LOGO_SRC}" alt="" class="h-8 w-auto rounded-md">
  <span class="font-serif text-xl">WardrobeIn</span></a>`;

const tabs = [
  ['mix',     'AI Mix & Match', 'soon.html?p=mix'],
  ['studio',  'Manual Studio',  'studio.html'],
  ['katalog', 'Katalog Lemari', 'katalog.html'],
  ['tambah',  'Tambah Pakaian', 'tambah.html'],
  ['history', 'Riwayat Outfit', 'history.html']
];

const nav = (active) => `<header class="max-w-[1280px] mx-auto px-4 pt-4">
  <div class="flex items-center justify-between gap-4 bg-white/60 rounded-xl px-4 py-2 shadow-sm">
    <div class="flex items-center gap-2">${logo}<span class="hidden sm:inline-block text-[11px] font-medium uppercase tracking-wider bg-[#E9E8E4] text-slate-600 rounded-full px-2.5 py-1">AI Closet</span></div>
    <nav class="flex gap-1 bg-sand rounded-lg p-1 overflow-x-auto text-sm">
      ${tabs.map(([k, l, h]) => `<a href="${h}" class="px-3 py-1.5 rounded-md whitespace-nowrap ${k === active ? 'bg-navy text-white' : 'text-slate-700 hover:bg-white'}">${l}</a>`).join('')}
    </nav>
    <a href="profil.html" title="Buka profil" class="text-sm font-medium whitespace-nowrap max-w-[160px] truncate rounded-md px-4 py-2 bg-navy text-white hover:bg-ink transition-colors">${esc(userName)}</a>
  </div></header>`;

function toast(m) {
  let t = document.getElementById('toast');
  if (!t) {
    t = document.createElement('div'); t.id = 'toast';
    t.className = 'fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-ink text-white text-sm px-4 py-2 rounded-lg transition-opacity';
    document.body.appendChild(t);
  }
  t.textContent = m; t.style.opacity = 1;
  clearTimeout(toast.t); toast.t = setTimeout(() => t.style.opacity = 0, 2200);
}