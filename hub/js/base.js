/* ALP HUB · strumenti comuni, permessi del ruolo, avvio, accesso con PIN, Face ID */
'use strict';
const PIZZERIA = LOCALE.posizione, RAGGIO = LOCALE.raggio, HOLD = 2000;
const $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));
const GG = ['DOM', 'LUN', 'MAR', 'MER', 'GIO', 'VEN', 'SAB'], GGL = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const RUOLI = { cassiere: 'Cassa', rider: 'Rider', responsabile: 'Responsabile', titolare: 'Titolare' };
const IC = {
  oggi: '<path d="M3 11l9-7 9 7v9H3z"/><path d="M9 20v-6h6v6"/>',
  mansioni: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
  turni: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  bacheca: '<path d="M4 5h16v11H9l-5 4z"/>',
  gestione: '<path d="M5 12l5 5 9-10"/>',
  profilo: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>'
};
const OK = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1f1a17" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>';
const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const hm = d => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
const toast = (t, err) => { if (err && guarda()) t = 'Puoi solo guardare, non modificare'; const d = $('#toast'); d.textContent = t; d.className = 'on' + (err ? ' err' : ''); clearTimeout(toast.t); toast.t = setTimeout(() => d.className = '', 2800); };
const show = id => ['boot', 'login', 'lock', 'app'].forEach(x => $('#' + x).classList.toggle('hide', x !== id));

let F = null, me = null, msg = {}, msgMiei = {}, msgAttesa = {}, turni = {}, orari = {}, ecc = {}, rMie = {}, rSost = {}, rAp = {}, timbr = [], mansioni = {}, spunte = {}, tutteSpunte = {}, tutteTimbr = [], selDay = null, stop = [];
const oggi = () => ymd(new Date());
const fascia = () => (new Date().getHours() * 60 + new Date().getMinutes()) < 15 * 60 + 30 ? 'pranzo' : 'cena';
const capo = () => me && (me.r === 'titolare' || me.r === 'responsabile');
/* ---------- PERMESSI: ognuno parte da quelli del suo ruolo; Andrea cambia i singoli blocchi da Gestione > Permessi app (Firestore permessi/<nome>, solo le differenze) ---------- */
const PB = ['timbra', 'sett', 'mans', 'form', 'bach'], PRUOLO = { responsabile: PB.concat('arr', 'ord', 'squa'), cassiere: PB, rider: PB };
const guarda = () => !!(me && me.p && me.p.guarda);      // solo guardare: vede, ma non modifica niente (lo bloccano anche le regole del database)
const daRuolo = (rr, id) => id === 'guarda' ? false : rr[0] === 'titolare' ? id !== 'cons' && id !== 'cassaS' : id === 'cons' ? rr[0] === 'rider' : rr.some(r => (PRUOLO[r] || PB).includes(id));
const puo = id => { if (!me || (guarda() && ['timbra', 'arr', 'ord'].includes(id))) return false; const rr = [].concat(me.rr || me.r), p = me.p || {}; return rr[0] !== 'titolare' && typeof p[id] === 'boolean' ? p[id] : daRuolo(rr, id); };
/** Con "solo guardare" acceso ogni scrittura si ferma qui, tranne "ho letto" e il telefono per le notifiche. */
const soloLettura = x => {
  const fs = Object.assign({}, x.fs);
  ['setDoc', 'addDoc', 'updateDoc', 'deleteDoc'].forEach(n => { fs[n] = (r, ...a) => guarda() && !/^push\//.test(r.path || '') && !(n === 'updateDoc' && /^messaggi\//.test(r.path || '')) ? Promise.reject(new Error('solo guardare')) : x.fs[n](r, ...a); });
  return Object.assign({}, x, { fs });
};
const ANDREA = LOCALE.proprietario, VISTE = { mansioni: () => puo('mans'), turni: () => puo('sett'), bacheca: () => puo('bach'), gestione: () => puo('squa'), cassa: () => puo('cassa'), pranzo: () => (puo('cassaS') && diPranzo(me.nome, oggi())) || (puo('cassa') && !guarda()), merce: () => puo('arr') || puo('ord'), permessi: () => me.nome === ANDREA };
function applicaPermessi() {
  if (!puo('cassa')) { cassaRep = null; cassaConte = {}; pranzi = {}; if (!puo('cassaS')) { fattEm = {}; pranzoOggi = null; pranzoRider = null; pranzoFondo = null; } } if (!puo('squa')) { tutteTimbr = []; tutteSpunte = {}; rAp = {}; } if (!puo('bach')) { msg = {}; msgMiei = {}; }
  const v = ($$('.view').find(x => x.classList.contains('on')) || { id: 'v-oggi' }).id.slice(2);
  disegnaNav(); if (VISTE[v] && !VISTE[v]()) vai('oggi'); else $$('#nav button').forEach(x => x.classList.toggle('on', x.dataset.go === v));
  render();
}

async function api(fn, a) {
  const u = await Promise.race([FB.uid(), new Promise(r => setTimeout(() => r(null), 6000))]);
  const r = await fetch(window.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn, a, u }) })
    .then(x => x.json(), () => { throw new Error('Connessione assente: riprova'); });
  if (!r.ok) throw new Error(r.e); return r.r;
}


/* ---------- tocchi solidi: tic sonoro e vibrazione (dove il telefono la permette) ---------- */
let AC = null, APT = null;
function vibra(ms) {
  if (navigator.vibrate) { navigator.vibrate(ms); return; }
  try {                                                        // iPhone: Safari non ha vibrate, ma l'interruttore "switch" dà un colpetto aptico
    if (!APT) { APT = document.createElement('label'); APT.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none'; APT.innerHTML = '<input type="checkbox" switch>'; document.body.appendChild(APT); }
    APT.click();
  } catch (e) {}
}
function tic(forte) {
  try {
    if (navigator.vibrate) navigator.vibrate(forte ? 25 : 8);
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    // suono morbido: una goccia leggera al tocco, due note dolci quando qualcosa è fatto
    const nota = (da, a, quando, dura, vol) => { const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + quando; o.type = 'sine'; o.frequency.setValueAtTime(da, t); o.frequency.exponentialRampToValueAtTime(a, t + dura);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dura); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + dura + 0.02); };
    if (forte) { nota(523, 523, 0, 0.12, 0.07); nota(784, 784, 0.08, 0.2, 0.06); } else nota(420, 260, 0, 0.055, 0.05);
  } catch (e) {}
}
document.addEventListener('pointerdown', e => { if (e.target.closest('button,a,.testa,.task,.day,[data-go],[data-gr]') && !e.target.closest('#tb,#ctB')) tic(false); }, { passive: true });

/* ---------- RIQUADRI CHE SI APRONO E CHIUDONO: ogni .piega con un nome in data-piega; si tocca la testata, il telefono ricorda com'erano ---------- */
const pieghe = (() => { try { return JSON.parse(localStorage.getItem('hub_pieghe')) || {}; } catch (e) { return {}; } })();
function piega(c, aperta) { c.classList.toggle('chiusa', !aperta); const t = c.querySelector('.testa'); t.setAttribute('aria-expanded', aperta); }
$$('.piega').forEach(c => { const t = c.querySelector('.testa'), n = c.dataset.piega; t.tabIndex = 0; t.setAttribute('role', 'button'); piega(c, typeof pieghe[n] === 'boolean' ? pieghe[n] : c.dataset.aperta === '1');
  const gira = () => { const a = c.classList.contains('chiusa'); piega(c, a); pieghe[n] = a; try { localStorage.setItem('hub_pieghe', JSON.stringify(pieghe)); } catch (e) {} };
  t.addEventListener('click', e => { if (!e.target.closest('button,a,input,select')) gira(); }); t.addEventListener('keydown', e => { if (e.target === t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); gira(); } }); });

/* ---------- AVVIO ---------- */
async function avvio() {
  const cache = JSON.parse(localStorage.getItem('hub_me') || 'null');
  if (cache) { me = cache; entra(); }        // apre subito con l'ultimo accesso, poi verifica
  try { F = soloLettura(await FB.avvia()); } catch (e) { if (!cache) { show('login'); loginInit(); } return; }
  F.fs.onSnapshot(F.fs.doc(F.db, 'staffAccessi/' + F.uid), s => {
    if (s.exists()) {
      const d = s.data(), nuovo = !me || me.nome !== d.nome;
      me = { nome: d.nome, r: d.r, rr: String(d.rr || d.r).split(','), p: me && me.nome === d.nome ? me.p : {} }; localStorage.setItem('hub_me', JSON.stringify(me));
      if (nuovo) entra(); else { applicaPermessi(); ascolta(); }
      ascoltaPermessi();
    } else { me = null; localStorage.removeItem('hub_me'); show('login'); loginInit(); }
  }, () => { if (!cache) { show('login'); loginInit(); } });
}

let stopP = null, nomeP = '';
function ascoltaPermessi() {
  if (nomeP === me.nome) return; if (stopP) stopP(); nomeP = me.nome;
  stopP = F.fs.onSnapshot(F.fs.doc(F.db, 'permessi', nomeP), s => {
    const p = s.exists() ? s.data() : {}; if (!me || me.nome !== nomeP || JSON.stringify(p) === JSON.stringify(me.p || {})) return;
    me.p = p; localStorage.setItem('hub_me', JSON.stringify(me)); applicaPermessi(); ascolta();
  }, e => { console.log(e); nomeP = ''; });
}

function entra() {
  if (localStorage.getItem('hub_face') && !sessionStorage.getItem('hub_ok')) { $('#lockchi').textContent = me.nome.split(' ')[0]; show('lock'); return; }
  show('app'); disegnaNav(); intestazione(); ascolta(); render(); statoNotifiche(); 
  if ('Notification' in window && Notification.permission === 'granted') setTimeout(() => { if (F) salvaToken().then(statoNotifiche, () => {}); }, 3000);
  sorpresa();
}

/* ---------- pop-up per Stefano e Luisa (una volta sola) ---------- */
function sorpresa() {
  if (!['stefano colnago', 'luisa rota'].includes(me.nome.trim().toLowerCase()) || localStorage.getItem('hub_sorpresa')) return;
  localStorage.setItem('hub_sorpresa', '1');
  const pop = (t, dopo) => {
    const o = document.createElement('div');
    o.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:24px';
    o.innerHTML = `<div style="background:#fff;color:#222;border-radius:18px;padding:24px 20px;max-width:340px;text-align:center;font-size:18px;line-height:1.4;box-shadow:0 10px 40px rgba(0,0,0,.3)"><div>${t}</div><button style="margin-top:18px;padding:10px 28px;border:0;border-radius:12px;background:#c8102e;color:#fff;font-size:16px;font-weight:600">OK</button></div>`;
    o.querySelector('button').onclick = () => { o.remove(); if (dopo) dopo(); };
    document.body.appendChild(o);
  };
  setTimeout(() => pop('Pensa come si vedrebbe su un iPhone Duo bianco 512… grazie 😄', () => setTimeout(() => pop('A lui interessa solo quello 😂'), 5000)), 800);
}

/* ---------- LOGIN ---------- */
let pin = '', nomeSel = '';
async function loginInit() {
  const sel = $('#lnome'), riempi = l => { sel.innerHTML = '<option value="">Scegli il tuo nome</option>' + l.map(n => `<option>${esc(n)}</option>`).join(''); };
  const c = JSON.parse(localStorage.getItem('hub_nomi') || '[]'); if (c.length) riempi(c);
  try { const l = await api('hubNomi', []); localStorage.setItem('hub_nomi', JSON.stringify(l)); riempi(l); } catch (e) { if (!c.length) toast(e.message, 1); }
}
$('#lavanti').onclick = () => { nomeSel = $('#lnome').value; if (!nomeSel) return toast('Scegli il tuo nome', 1); $('#lchi').textContent = nomeSel; $('#l1').classList.add('hide'); $('#l2').classList.remove('hide'); pin = ''; pins(); };
$('#lindietro').onclick = () => { $('#l2').classList.add('hide'); $('#l1').classList.remove('hide'); };
$('#pad').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(k => k === '' ? '<span></span>' : `<button data-k="${k}">${k}</button>`).join('');
const pins = () => $$('#pins i').forEach((x, i) => x.classList.toggle('on', i < pin.length));
$('#pad').onclick = async e => {
  const k = e.target.dataset && e.target.dataset.k; if (k == null) return;
  if (k === '⌫') pin = pin.slice(0, -1); else if (pin.length < 4) pin += k;
  pins();
  if (pin.length === 4) {
    try { toast('Controllo…'); const r = await api('hubAccedi', [nomeSel, pin]); me = { nome: r.nome, r: r.ruolo, rr: String(r.ruoli || r.ruolo).split(',') }; if (r.rider) localStorage.setItem('rider_nome', r.rider); localStorage.setItem('hub_me', JSON.stringify(me)); sessionStorage.setItem('hub_ok', '1'); toast('Benvenuto ' + r.nome.split(' ')[0]); entra(); }
    catch (err) { toast(err.message, 1); pin = ''; pins(); }
  }
};

/* ---------- FACE ID (passkey del telefono) ---------- */
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))), unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function faceAttiva() {
  if (!window.PublicKeyCredential) return toast('Questo telefono non supporta Face ID qui', 1);
  try {
    const c = await navigator.credentials.create({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'ALP HUB' },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: me.nome, displayName: me.nome },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' }, timeout: 60000 } });
    localStorage.setItem('hub_face', b64(c.rawId)); sessionStorage.setItem('hub_ok', '1'); toast('Face ID attivo'); profilo();
  } catch (e) { toast('Face ID non attivato', 1); }
}
$('#sblocca').onclick = async () => {
  try {
    await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id: unb64(localStorage.getItem('hub_face')) }], userVerification: 'required', timeout: 60000 } });
    sessionStorage.setItem('hub_ok', '1'); entra();
  } catch (e) { toast('Riprova', 1); }
};
