const DEFAULT = {
  tops:    [{id:'t1',hex:'#A3CEF1'},{id:'t2',hex:'#F4F1EA'},{id:'t3',hex:'#1E382B'},{id:'t4',hex:'#9BA899'},{id:'t5',hex:'#A04028'}],
  bottoms: [{id:'b1',hex:'#2E3138'},{id:'b2',hex:'#D7C4A5'},{id:'b3',hex:'#1C2942'},{id:'b4',hex:'#515B4C'},{id:'b5',hex:'#151719'}],
  selT:'t1', selB:'b1',
  hist: [
    {id:1,title:'Santai & Editorial Kasual',src:'AI Mix & Match',date:'Hari ini',status:'Sedang Dipakai',
     top:{id:'t9',hex:'#7E9473',back:false},bottom:{id:'b9',hex:'#EDE6D6',back:false}},
    {id:2,title:'Formal Minimalis Kantor',src:'Manual Studio',date:'Kemarin, 23 Okt',status:'Perlu Dicuci',
     top:{id:'t8',hex:'#9DB7D1',back:false},bottom:{id:'b8',hex:'#2B2D33',back:false}}
  ]
};
let S;
try { S = JSON.parse(localStorage.getItem('wardrobein')) || structuredClone(DEFAULT); } catch { S = structuredClone(DEFAULT); }
const save = () => { try { localStorage.setItem('wardrobein', JSON.stringify(S)); } catch {} };

/* ===== Sesi pengguna (butuh supabase.js dimuat lebih dulu) ===== */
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

/* ===== Komponen bersama ===== */
const logo = `<a href="studio.html" class="flex items-center gap-2">
  <img src="assets/img/logo.png" alt="" class="h-8 w-auto rounded-md">
  <span class="font-serif text-xl">WardrobeIn</span></a>`;

const garment = (hex, size='w-12 h-14') => `<div class="${size} rounded-md bg-[#E9E7E2] relative shrink-0">
  <span class="absolute bottom-1 left-1 w-2.5 h-2.5 rounded-full ring-1 ring-black/10" style="background:${hex}"></span></div>`;

const tabs = [['mix','AI Mix & Match','soon.html?p=mix'],['studio','Manual Studio','studio.html'],['katalog','Katalog Lemari','soon.html?p=katalog'],
              ['tambah','Tambah Pakaian','tambah.html'],['history','Riwayat Outfit','history.html']];

const nav = (active) => `<header class="max-w-[1280px] mx-auto px-4 pt-4">
  <div class="flex items-center justify-between gap-4 bg-white/60 rounded-xl px-4 py-2 shadow-sm">
    <div class="flex items-center gap-2">${logo}<span class="hidden sm:inline-block text-[11px] font-medium uppercase tracking-wider bg-[#E9E8E4] text-slate-600 rounded-full px-2.5 py-1">AI Closet</span></div>
    <nav class="flex gap-1 bg-sand rounded-lg p-1 overflow-x-auto text-sm">
      ${tabs.map(([k,l,h])=>`<a href="${h}" class="px-3 py-1.5 rounded-md whitespace-nowrap ${k===active?'bg-navy text-white':'text-slate-700 hover:bg-white'}">${l}</a>`).join('')}
    </nav>
    <a href="profil.html" title="Buka profil" class="text-sm font-medium whitespace-nowrap max-w-[160px] truncate rounded-md px-4 py-2 bg-navy text-white hover:bg-ink transition-colors">${esc(userName)}</a>
  </div></header>`;

function toast(m){
  let t=document.getElementById('toast');
  if(!t){t=document.createElement('div');t.id='toast';t.className='fixed bottom-5 left-1/2 -translate-x-1/2 bg-ink text-white text-sm px-4 py-2 rounded-lg transition-opacity';document.body.appendChild(t)}
  t.textContent=m;t.style.opacity=1;clearTimeout(toast.t);toast.t=setTimeout(()=>t.style.opacity=0,2200);
}
