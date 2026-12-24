/* ALP HUB · pagina Oggi, mansioni, timbratura */
'use strict';
/* ---------- RENDER ---------- */
function render() { if (!me || $('#app').classList.contains('hide')) return; renderTurno(); renderStrip(); renderMansioni(); renderTurniLista(); }

function renderTurno() {
  const t = turni[oggi()];
  $('#turnoOre').textContent = t && t.inizio ? t.inizio + ' – ' + t.fine : 'Nessun turno oggi';
  $('#turnoRuolo').textContent = (t && t.note) || RUOLI[me.r] || '';
  const ult = timbr[timbr.length - 1], dentro = ult && ult.tipo === 'entrata';
  $('#tb').classList.toggle('out', !!dentro);
  $('#tbL').textContent = dentro ? 'Esci' : 'Timbra'; $('#tbH').textContent = 'tieni premuto 2 s';
  $('#gpsTxt').innerHTML = dentro ? `<i class="dot"></i><span>Entrata alle ${hm(new Date(ult.ms))}</span>` : (ult ? `<i class="dot no"></i><span>Uscita alle ${hm(new Date(ult.ms))}</span>` : '<i class="dot"></i><span>La posizione si legge solo quando timbri</span>');
}
function giorni(n) { const out = [], d = new Date(); d.setDate(d.getDate() - 1); for (let i = 0; i < n; i++) { out.push(new Date(d)); d.setDate(d.getDate() + 1); } return out; }
function renderStrip() {
  const gs = giorni(15); if (!selDay) selDay = oggi();
  $('#strip').innerHTML = gs.map(d => { const k = ymd(d), t = turni[k]; return `<button class="day ${k === oggi() ? 'oggi' : ''} ${k === selDay ? 'sel' : ''} ${t ? '' : 'lib'}" data-day="${k}"><span>${GG[d.getDay()]}</span><b>${d.getDate()}</b><span>${t ? esc(t.inizio) : 'Libero'}</span></button>`; }).join('');
  const d = new Date(selDay + 'T12:00'), t = turni[selDay];
  $('#selG').textContent = GGL[d.getDay()] + ' ' + d.getDate() + (selDay === oggi() ? ' · oggi' : '');
  $('#selD').textContent = t ? (t.note || RUOLI[me.r]) + ' · ' + t.inizio + '–' + t.fine : 'Riposo';
  if (!renderStrip.fatto) { const o = $('#strip .oggi'); if (o) $('#strip').scrollLeft = o.offsetLeft - 90; renderStrip.fatto = 1; }
}
$('#strip').onclick = e => { const b = e.target.closest('[data-day]'); if (b) { selDay = b.dataset.day; const s = $('#strip').scrollLeft; renderStrip(); $('#strip').scrollLeft = s; } };

/** Ritiri rifiuti di San Paolo d'Argon, SOLO 2027 (calendario Servizi Comunali). g = giorno del ritiro aaaa-mm-gg. Copia uguale in hub/index.html e script/Sync.gs. */
function rifiutiDel(g) {
  if (String(g).slice(0, 4) !== '2027') return [];
  const n = Math.round((Date.parse(g + 'T00:00:00Z') - Date.parse('2027-01-05T00:00:00Z')) / 864e5), s = ((n % 14) + 14) % 14, out = [];   // 5/1/2027 = primo martedì del vetro
  if (n < 0) return out;
  if (s === 0) out.push('vetro e lattine');
  if (s === 1) out.push('plastica');
  if (s === 8) out.push('carta');
  if (s % 7 === 2) out.push('indifferenziato', 'umido');
  if (s % 7 === 6 && g >= '2027-05-03' && g <= '2027-09-27') out.push('umido');   // lunedì, solo da maggio a settembre
  return out;
}
/** Mansione automatica della sera prima del ritiro (fissata in alto, 17:30–18:30); null se domani non ritirano niente. */
function mansioneRifiuti() {
  const d = new Date(); d.setDate(d.getDate() + 1); const cosa = rifiutiDel(ymd(d));
  return cosa.length ? { id: 'rifiuti', titolo: 'Porta fuori: ' + cosa.join(', '), nota: 'Domani mattina li ritirano.', gruppo: 'Rifiuti', entro: '18:30', dalle: '17:30' } : null;
}
function rifiutiMiei() {
  const m = mansioneRifiuti(), rr = [].concat(me.rr || me.r), t = turni[oggi()]; if (!m || hm(new Date()) < m.dalle) return [];
  return rr.indexOf('responsabile') >= 0 || (rr.indexOf('rider') >= 0 && t && (t.fine > m.dalle || t.fine <= t.inizio)) ? [m] : [];
}
function mieMansioni() {
  const dow = new Date().getDay(), f = fascia();
  return rifiutiMiei().concat(Object.values(mansioni).filter(m => m.attiva !== false && (m.ruoli || []).some(r => r === 'tutti' || (me.rr || [me.r]).indexOf(r) >= 0) && (m.giorni || []).indexOf(dow) >= 0 && (m.fascia === 'sempre' || m.fascia === f))
    .sort((a, b) => String(a.entro).localeCompare(String(b.entro)) || String(a.gruppo || '').localeCompare(String(b.gruppo || '')) || (a.ordine || 0) - (b.ordine || 0) || String(a.titolo).localeCompare(String(b.titolo))));
}
function rigaM(m, breve) {
  const s = spunte[m.id], ok = !!s;
  return `<button class="task ${ok ? 'ok' : ''}" data-m="${m.id}"><span class="chk">${ok ? OK : ''}</span><span style="flex:1;display:flex;flex-direction:column"><span class="t">${esc(m.titolo)}</span>${m.nota && !ok && !breve ? `<span class="s12" style="color:var(--ink);opacity:.75;white-space:pre-line">${esc(m.nota)}</span>` : ''}<span class="s12 mut">${ok ? (s.foto ? 'Foto inviata · ' : 'Fatto alle ') + hm(new Date(s.ms)) : (m.dalle ? '📌 Dalle ' + m.dalle + ' alle ' : 'Entro le ') + esc(m.entro) + (m.foto ? ' · serve la foto' : '')}</span></span>${m.foto && !ok ? '<span class="pill">SCATTA</span>' : ''}</button>`;
}
function renderMansioni() {
  const l = mieMansioni(), fatte = l.filter(m => spunte[m.id]).length, pc = l.length ? Math.max(3, fatte / l.length * 100) : 0;
  const vuoto = '<div class="s13 mut" style="padding:8px 0">Nessuna mansione in questa fascia.</div>';
  $('#mCont').textContent = $('#mCont2').textContent = fatte + ' di ' + l.length;
  $('#mBar').style.width = $('#mBar2').style.width = pc + '%';
  const daFare = l.filter(m => !spunte[m.id]);
  $('#mBreve').innerHTML = l.length ? (daFare.length ? daFare.slice(0, 3).map(m => rigaM(m, true)).join('') : '<div class="s13 b8" style="padding:8px 0;color:#4a4d00">Tutto fatto, grazie!</div>') : vuoto;
  let gPrec = null; $('#mTutte').innerHTML = l.length ? l.map(m => { const g = m.gruppo || ''; const h = g && g !== gPrec ? `<span class="lab" style="margin-top:8px">${esc(g.toUpperCase())}</span>` : ''; gPrec = g; return h + rigaM(m, false); }).join('') : vuoto;
  $('#fasciaTxt').textContent = fascia() === 'pranzo' ? 'Fascia pranzo' : 'Fascia cena';
}
function renderTurniLista() {
  const ks = Object.keys(turni).filter(k => k >= oggi()).sort().slice(0, 14);
  $('#turniLista').innerHTML = ks.length ? ks.map(k => { const d = new Date(k + 'T12:00'), t = turni[k]; return `<div class="li"><span class="b8 s13" style="width:64px">${GGL[d.getDay()].slice(0, 3)} ${d.getDate()}</span><span style="flex:1;font-weight:700">${esc(t.inizio)} – ${esc(t.fine)}</span><span class="s12 mut">${esc(t.note || '')}</span></div>`; }).join('') : '<span class="s13 mut">Nessun turno in programma nei prossimi giorni.</span>';
}

/* ---------- SPUNTA MANSIONI ---------- */
let fotoPer = null;
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-m]'); if (!b || !F) return;
  const m = mansioni[b.dataset.m] || (b.dataset.m === 'rifiuti' && mansioneRifiuti()); if (!m) return; const id = oggi() + '__' + me.nome + '__' + m.id;
  if (spunte[m.id]) { await F.fs.deleteDoc(F.fs.doc(F.db, 'spunte', id)).catch(() => toast('Non riesco a togliere la spunta', 1)); return; }
  if (m.foto) { fotoPer = m; $('#cam').value = ''; $('#cam').click(); return; }
  spunta(m, false);
});
function spunta(m, foto) {
  const id = oggi() + '__' + me.nome + '__' + m.id, now = Date.now();
  spunte[m.id] = { mid: m.id, ms: now, foto }; tic(true); render();       // subito a schermo, anche senza rete
  F.fs.setDoc(F.fs.doc(F.db, 'spunte', id), { nome: me.nome, mid: m.id, titolo: m.titolo, data: oggi(), ms: now, agg: now, foto }).catch(() => { delete spunte[m.id]; render(); toast('Spunta non salvata', 1); });
  return id;
}
$('#cam').onchange = async () => {
  const f = $('#cam').files[0], m = fotoPer; if (!f || !m) return;
  try {
    const img = await createImageBitmap(f), k = Math.min(1, 1280 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const data = c.toDataURL('image/jpeg', 0.6), id = spunta(m, true);
    await F.fs.addDoc(F.fs.collection(F.db, 'fotoMansioni'), { nome: me.nome, mid: m.id, titolo: m.titolo, data: oggi(), spunta: id, img: data, agg: Date.now() });
    toast('Foto inviata');
  } catch (e) { toast('Foto non inviata: riprova', 1); }
};

/* ---------- TIMBRATURA: tieni premuto 2 secondi ---------- */
let hold = null, posP = null;
const arc = $('#arc'), C = 427.3;
function posizione() {
  return new Promise((ok, ko) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => ok(p.coords), e => ko(e), { enableHighAccuracy: true, timeout: 12000, maximumAge: 20000 }) : ko(new Error('GPS assente')));
}
const metri = (a, b) => { const R = 6371000, r = x => x * Math.PI / 180, dl = r(b[0] - a[0]), dg = r(b[1] - a[1]); const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dg / 2) ** 2; return Math.round(2 * R * Math.asin(Math.sqrt(h))); };
function inizio(e) {
  e.preventDefault(); if (hold) return;
  posP = posizione(); posP.catch(() => {});             // il GPS parte subito, mentre tiene premuto
  const t0 = performance.now(); let ultV = 0;
  vibra(15);
  hold = requestAnimationFrame(function tick(t) {
    const p = Math.min(1, (t - t0) / HOLD);
    if (t - ultV > 180) { ultV = t; vibra(12); }               // vibra mentre tiene premuto
    arc.style.strokeDashoffset = C * (1 - p); $('#tbH').textContent = Math.ceil((1 - p) * 2) + ' s';
    if (p >= 1) { hold = null; fine(true); timbra(); } else hold = requestAnimationFrame(tick);
  });
}
function fine(fatto) { if (hold) cancelAnimationFrame(hold); hold = null; if (!fatto) { arc.style.strokeDashoffset = C; $('#tbH').textContent = 'tieni premuto 2 s'; } }
const tb = $('#tb');
tb.addEventListener('pointerdown', inizio); ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => tb.addEventListener(ev, () => { if (hold) fine(false); }));
tb.addEventListener('contextmenu', e => e.preventDefault());

async function timbra() {
  if (navigator.vibrate) navigator.vibrate([40, 60, 40]); else { vibra(); setTimeout(vibra, 120); }
  $('#tbH').textContent = 'controllo GPS…';
  let c; const libero = me.r === 'titolare';          // titolari: timbrano sempre, senza limite GPS (per le prove)
  try { c = await posP; } catch (e) { if (!libero) { arc.style.strokeDashoffset = C; renderTurno(); return toast(e && e.code === 1 ? 'Consenti la posizione per timbrare (Impostazioni › Safari › Posizione)' : 'GPS non disponibile: riprova all\'aperto', 1); } c = { latitude: null, longitude: null, accuracy: null }; }
  const dist = c.latitude == null ? -1 : metri(PIZZERIA, [c.latitude, c.longitude]), acc = Math.round(c.accuracy || 0);
  if (!libero && dist > RAGGIO && dist - Math.min(acc, 40) > RAGGIO) { arc.style.strokeDashoffset = C; renderTurno(); return toast(`Sei a ${dist} m dalla pizzeria: per timbrare devi essere qui`, 1); }
  const ult = timbr[timbr.length - 1], tipo = ult && ult.tipo === 'entrata' ? 'uscita' : 'entrata', now = Date.now();
  const doc = { nome: me.nome, r: me.r, prova: me.r === 'titolare', tipo, quando: F.fs.serverTimestamp(), ms: now, agg: now, data: oggi(), lat: c.latitude, lng: c.longitude, acc, dist, off: !navigator.onLine };
  timbr.push(Object.assign({}, doc)); tic(true); renderTurno();                      // subito a schermo
  F.fs.addDoc(F.fs.collection(F.db, 'timbrature'), doc).catch(() => { timbr.pop(); renderTurno(); toast('Timbratura non salvata: riprova', 1); });
  $('#tbL').textContent = tipo === 'entrata' ? 'Entrata ' + hm(new Date(now)) : 'Uscita ' + hm(new Date(now));
  $('#tbH').textContent = tipo === 'entrata' ? 'Buon lavoro!' : 'A presto!';
  toast(tipo === 'entrata' ? 'Entrata registrata alle ' + hm(new Date(now)) : 'Uscita registrata alle ' + hm(new Date(now)));
  if (me.r === 'rider' && puo('cons') && localStorage.getItem('rider_nome')) setTimeout(() => { location.href = '../rider/'; }, 1800);   // prima timbra, poi va avanti: foto del cruscotto
  setTimeout(() => { arc.style.strokeDashoffset = C; renderTurno(); }, 2500);
}
