/* ALP HUB · ascolto di Firebase, calcolo turni, barra in basso */
'use strict';
/* ---------- DATI IN TEMPO REALE ---------- */
function ascolta() {
  if (!F || !me) return;
  stop.forEach(f => f()); stop = [];
  const { fs, db } = F, q = (c, ...w) => fs.query(fs.collection(db, c), ...w), on = (qq, cb) => stop.push(fs.onSnapshot(qq, cb, e => console.log(e)));
  if (me.r === 'titolare') on(fs.collection(db, 'staffOrari'), s => { orari = {}; s.forEach(d => { orari[d.id] = d.data(); });
    if (!s.metadata.fromCache) ['Andrea Colnago', 'Meris Bertuletti'].forEach(n => { if (!orari[n]) { const o = {}; ['LUN', 'MAR', 'MER', 'GIO', 'VEN', 'SAB', 'DOM'].forEach(g => { o[g] = '18:00-22:00'; }); orari[n] = o; fs.setDoc(fs.doc(db, 'staffOrari', n), o).catch(() => {}); } }); calcolaTurni(); renderOrariEd(); if (window.Verifica) Verifica.disegna(); });
  else on(fs.doc(db, 'staffOrari', me.nome), d => { orari = d.exists() ? { [me.nome]: d.data() } : {}; calcolaTurni(); });
  on(q('richieste', fs.where('nome', '==', me.nome)), s => { rMie = {}; s.forEach(d => { rMie[d.id] = Object.assign({ id: d.id }, d.data()); }); renderRichieste(); });
  on(q('richieste', fs.where('sostituto', '==', me.nome)), s => { rSost = {}; s.forEach(d => { rSost[d.id] = Object.assign({ id: d.id }, d.data()); }); renderRichieste(); });
  if (puo('squa')) on(q('richieste', fs.where('stato', 'in', me.r === 'titolare' ? ['attesa_resp', 'attesa_titolare', 'segnalata'] : ['attesa_resp', 'attesa_titolare'])), s => { rAp = {}; s.forEach(d => { rAp[d.id] = Object.assign({ id: d.id }, d.data()); }); renderApprova(); });
  if (puo('bach')) on(q('messaggi', fs.where('gruppo', 'in', gruppiMiei()), fs.where('stato', '==', 'pubblicato')), s => { msg = {}; s.forEach(d => { msg[d.id] = Object.assign({ id: d.id }, d.data()); }); renderBacheca(); });
  if (puo('bach')) on(q('messaggi', fs.where('autore', '==', me.nome)), s => { msgMiei = {}; s.forEach(d => { msgMiei[d.id] = Object.assign({ id: d.id }, d.data()); }); renderBacheca(); });
  if (me.r === 'titolare') on(q('messaggi', fs.where('stato', '==', 'attesa')), s => { msgAttesa = {}; s.forEach(d => { msgAttesa[d.id] = Object.assign({ id: d.id }, d.data()); }); renderBacheca(); });
  on(fs.collection(db, 'staffEccezioni'), s => { ecc = {}; s.forEach(d => { ecc[d.id] = d.data(); }); calcolaTurni(); renderEcc(); });
  on(q('timbrature', fs.where('nome', '==', me.nome), fs.where('data', '==', oggi())), s => { timbr = s.docs.map(d => d.data()).sort((a, b) => a.ms - b.ms); render(); });
  if (puo('mans') || puo('squa')) on(fs.collection(db, 'mansioni'), s => { mansioni = {}; s.forEach(d => { mansioni[d.id] = Object.assign({ id: d.id }, d.data()); }); render(); renderGestione(); });
  on(q('spunte', fs.where('nome', '==', me.nome), fs.where('data', '==', oggi())), s => { spunte = {}; s.forEach(d => { spunte[d.data().mid] = d.data(); }); render(); });
  if (puo('arr') || puo('ord')) on(q('ordiniFornitori', fs.where('stato', 'in', ['bozza', 'inviato'])), s => { ordAperti = {}; s.forEach(d => { ordAperti[d.id] = Object.assign({ id: d.id }, d.data()); }); disegnaForn(); });
  if (me.r === 'titolare') on(fs.doc(db, 'report', 'ultimo'), d => { const r = d.exists() ? d.data() : null; $('#repH').innerHTML = r ? r.html : '<span class="s13 mut">Il primo report arriva lunedì alle 7.</span>'; if (r) $('#repN').textContent = dataIt(r.da) + ' – ' + dataIt(r.a); });
  if (me.r === 'titolare') on(fs.collection(db, 'fatture'), s => { fatture = {}; s.forEach(d => { fatture[d.id] = Object.assign({ id: d.id }, d.data()); }); renderPrezzi(); renderControllo(); });
  if (me.nome === ANDREA && me.r === 'titolare') on(fs.collection(db, 'permessi'), s => { permD = {}; permS = []; s.forEach(d => { if (d.id === '_STAFF') { try { permS = JSON.parse(d.data().l); } catch (e) {} } else permD[d.id] = d.data(); }); renderPermessi(); });
  if (puo('cassa')) { on(fs.doc(db, 'report', 'cassa'), d => { cassaRep = d.exists() ? d.data() : null; aggCassa(); }); on(fs.collection(db, 'cassa'), s => { cassaConte = {}; s.forEach(d => { cassaConte[d.id] = d.data(); }); aggCassa(); });
    const d0 = new Date(); d0.setDate(d0.getDate() - 45); const dal = [ymd(d0), DA_2027].sort()[1];
    on(q('pranzo', fs.where('data', '>=', dal)), s => { pranzi = {}; s.forEach(d => { pranzi[d.id] = d.data(); }); pranzoLetto = true; pranzoOggi = pranzi[oggi()] || null; pranzoAttesa = false; pranzoClienti = nrClienti(); aggCassa(); aggPranzo(); }); ascoltaPranzo(on, fs, db);
    on(q('fattureEmesse', fs.where('data', '>=', dal)), s => { fattEm = {}; s.forEach(d => { fattEm[d.id] = Object.assign({ id: d.id }, d.data()); }); aggCassa(); aggPranzo(); }); }
  else if (puo('cassaS')) {
    stop.push(fs.onSnapshot(fs.doc(db, 'pranzo', oggi()), { includeMetadataChanges: true }, d => { pranzoLetto = true; pranzoOggi = d.exists() ? d.data() : null; pranzoAttesa = d.metadata.hasPendingWrites; aggPranzo(); }, e => console.log(e)));
    on(fs.doc(db, 'pranzo', '_clienti'), d => { pranzoClienti = d.exists() ? d.data().nomi || [] : []; aggPranzo(); }); ascoltaPranzo(on, fs, db);
    on(q('fattureEmesse', fs.where('data', '==', oggi()), fs.where('turno', '==', 'pranzo')), s => { fattEm = {}; s.forEach(d => { fattEm[d.id] = Object.assign({ id: d.id }, d.data()); }); aggPranzo(); }); }
  if (me.r === 'titolare') { const da = new Date(); da.setDate(da.getDate() - 14); on(q('ordiniFornitori', fs.where('data', '>=', ymd(da))), s => { ordTutti = {}; s.forEach(d => { ordTutti[d.id] = Object.assign({ id: d.id }, d.data()); }); renderArrivi(); }); }
  if (puo('squa')) {
    on(q('timbrature', fs.where('data', '==', oggi())), s => { tutteTimbr = s.docs.map(d => d.data()).sort((a, b) => a.ms - b.ms); renderGestione(); });
    on(q('spunte', fs.where('data', '==', oggi())), s => { tutteSpunte = {}; s.forEach(d => { tutteSpunte[d.id] = d.data(); }); renderGestione(); });
  }
}


/* ---------- TURNI: settimana tipo (valida sempre) + eccezioni ---------- */
const SETT = ['DOM', 'LUN', 'MAR', 'MER', 'GIO', 'VEN', 'SAB'];
const pezzi = t => String(t || '').split(',').map(x => x.trim().replace(/^\+/, '').split('-')).filter(p => p.length === 2 && p[0]);
function turnoDi(nome, k) {
  const e = ecc[k] || {}; if (e.chiuso) return null;
  const d = new Date(k + 'T12:00'); let p = pezzi((orari[nome] || {})[SETT[d.getDay()]]);
  let sp = {}; try { sp = e.speciali ? JSON.parse(e.speciali) : {}; } catch (x) {}
  if (nome in sp) { const v = String(sp[nome] || ''); p = v.charAt(0) === '+' ? p.concat(pezzi(v)) : pezzi(v); }
  if (!p.length) return null;
  p.sort((a, b) => a[0].localeCompare(b[0]));
  return { inizio: p[0][0], fine: p[p.length - 1][1], note: p.length > 1 ? p.map(x => x[0] + '–' + x[1]).join(' · ') : '' };
}
/** In turno a pranzo quel giorno (cambi confermati compresi): l'incasso del pranzo lo scrive solo chi c'è. */
const diPranzo = (nome, k) => { const t = turnoDi(nome, k); return !!t && t.inizio < '15:00'; };
function calcolaTurni() {
  if (!me) return; turni = {};
  const d = new Date(); d.setDate(d.getDate() - 1);
  for (let i = 0; i < 62; i++) { const k = ymd(d), t = turnoDi(me.nome, k); if (t) turni[k] = t; d.setDate(d.getDate() + 1); }
  $('#pranzoBtn').classList.toggle('hide', !VISTE.pranzo());      // il pulsante del pranzo dipende dal turno di oggi, che arriva dopo la barra
  if (puo('cassa')) aggCassa();      // operatori della sera proposti dai turni
  render();
}

function turnoPezzi(nome, k) {
  const e = ecc[k] || {}; if (e.chiuso) return [];
  let p = pezzi((orari[nome] || {})[SETT[new Date(k + 'T12:00').getDay()]]);
  let sp = {}; try { sp = e.speciali ? JSON.parse(e.speciali) : {}; } catch (x) {}
  if (nome in sp) { const v = String(sp[nome] || ''); p = v.charAt(0) === '+' ? p.concat(pezzi(v)) : pezzi(v); }
  return p.sort((a, b) => a[0].localeCompare(b[0]));
}
let verificaPartita = false;
function avviaVerifica() {
  if (verificaPartita || !F || me.r !== 'titolare' || !window.Verifica) return; verificaPartita = true;
  Verifica.avvia({ $, F: () => F, ymd, oggi, esc, toast, dataIt, MESI, turnoPezzi, orari: () => orari });
}

/* ---------- NAVIGAZIONE ---------- */
function disegnaNav() {
  const voci = (puo('squa') ? ['oggi', 'turni', 'bacheca', 'gestione', 'profilo'] : ['oggi', 'mansioni', 'turni', 'bacheca', 'profilo']).filter(v => !VISTE[v] || VISTE[v]());
  const nomi = { oggi: 'Oggi', mansioni: 'Mansioni', turni: 'Turni', bacheca: 'Bacheca', gestione: me.r === 'titolare' ? 'Gestione' : 'Squadra', profilo: 'Profilo' };
  $('#nav').innerHTML = voci.map(v => `<button data-go="${v}" class="${v === 'oggi' ? 'on' : ''}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#6b625b" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${IC[v]}</svg>${nomi[v]}</button>`).join('');
  document.body.classList.toggle('guarda', guarda());
  $('#editor').classList.toggle('hide', me.r !== 'titolare'); $$('.titolare-only').forEach(x => x.classList.toggle('hide', me.r !== 'titolare'));
  $$('[data-p]').forEach(x => x.classList.toggle('hide', !puo(x.dataset.p))); $('#merceBtn').classList.toggle('hide', !VISTE.merce()); $('#pranzoBtn').classList.toggle('hide', !VISTE.pranzo()); $('#permBtn').classList.toggle('hide', !(me.r === 'titolare' && VISTE.permessi()));
}
document.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) vai(b.dataset.go); });
function vai(v) {
  if (VISTE[v] && !VISTE[v]()) v = 'oggi';
  $$('.view').forEach(x => x.classList.toggle('on', x.id === 'v-' + v));
  $$('#nav button').forEach(x => x.classList.toggle('on', x.dataset.go === v));
  $('#titolo').textContent = { oggi: 'Ciao ' + me.nome.split(' ')[0], mansioni: 'Mansioni di oggi', turni: 'Turni', bacheca: 'Bacheca', gestione: me.r === 'titolare' ? 'Gestione' : 'Squadra', profilo: 'Profilo', merce: 'Fornitori', cassa: 'Chiusure', pranzo: 'Incasso pranzo', permessi: 'Permessi app' }[v] || '';
  if (v === 'permessi') renderPermessi();
  if (v !== 'pranzo') prMod = '';
  if (v === 'cassa') renderCassa();
  if (v === 'pranzo') renderPranzo();
  if (v === 'profilo') profilo();
  if (v === 'bacheca') renderBacheca();
  if (v === 'gestione') { avviaVerifica(); if (window.Verifica) Verifica.disegna(); }
  scrollTo(0, 0);
}
function intestazione() { const d = new Date(); $('#oggiTxt').textContent = GGL[d.getDay()] + ' ' + d.getDate() + ' ' + MESI[d.getMonth()] + ' · ' + (RUOLI[me.r] || ''); $('#titolo').textContent = 'Ciao ' + me.nome.split(' ')[0]; }
