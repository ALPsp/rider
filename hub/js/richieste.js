/* ALP HUB · cambio turno, ferie, permessi, malattia */
'use strict';
/* ---------- RICHIESTE: cambio turno, ferie, permesso a ore, malattia ---------- */
const STATI = { attesa_sostituto: 'In attesa del collega', attesa_resp: 'In attesa del responsabile', attesa_titolare: 'In attesa di conferma', confermata: 'Confermata', rifiutata: 'Rifiutata', annullata: 'Annullata', segnalata: 'Segnalata', vista: 'Vista da Andrea' };
const TIPI = { cambio: 'Cambio turno', ferie: 'Ferie', permesso: 'Permesso', malattia: 'Malattia' };
const ore = t => !t ? 0 : t.note ? t.note.split(' · ').reduce((a, p) => { const [x, y] = p.split('–'); return a + (hm2m(y) - hm2m(x)) / 60; }, 0) : (hm2m(t.fine) - hm2m(t.inizio)) / 60;
const hm2m = h => { const [a, b] = String(h).split(':'); return a * 60 + Number(b || 0); };
const dataIt = k => { const d = new Date(k + 'T12:00'); return GGL[d.getDay()].slice(0, 3) + ' ' + d.getDate() + ' ' + MESI[d.getMonth()].slice(0, 3); };
const giorniTra = (a, b) => { const out = [], d = new Date(a + 'T12:00'), f = new Date((b || a) + 'T12:00'); while (d <= f && out.length < 60) { out.push(ymd(d)); d.setDate(d.getDate() + 1); } return out; };
const descr = r => r.tipo === 'cambio' ? dataIt(r.data) + ' ' + r.inizio + '–' + r.fine + ' → ' + r.sostituto : r.tipo === 'permesso' ? dataIt(r.data) + ' dalle ' + r.dalle + ' alle ' + r.alle : dataIt(r.dal) + (r.al && r.al !== r.dal ? ' → ' + dataIt(r.al) : '');
let rTipo = null;
document.addEventListener('click', e => {
  const b = e.target.closest('[data-rt]'); if (!b) return;
  rTipo = b.dataset.rt; $('#rForm').classList.remove('hide'); $('#rTit').textContent = TIPI[rTipo]; $('#rAvv').classList.add('hide');
  $$('.rf').forEach(x => x.classList.toggle('hide', !x.classList.contains('rf-' + rTipo)));
  if (rTipo === 'cambio') {
    const lim = Date.now() + 24 * 3600e3, ks = Object.keys(turni).filter(k => new Date(k + 'T' + turni[k].inizio) > lim).sort();
    $('#rTurno').innerHTML = ks.length ? ks.map(k => `<option value="${k}">${dataIt(k)} · ${turni[k].inizio}–${turni[k].fine}</option>`).join('') : '<option value="">Nessun turno tra più di 24 ore</option>';
    $('#rSost').innerHTML = nomiStaff().filter(n => n !== me.nome).map(n => `<option>${esc(n)}</option>`).join('');
  }
  $('#rDal').value = $('#rAl').value = $('#rGio').value = oggi();
});
$('#rAnn').onclick = () => $('#rForm').classList.add('hide');
$('#rForm').onsubmit = async e => {
  e.preventDefault(); const now = Date.now(), nota = $('#rNota').value.trim();
  const d = { tipo: rTipo, nome: me.nome, ruolo: me.r, creata: now, agg: now, nota, storia: [me.nome.split(' ')[0] + ' ha chiesto · ' + hm(new Date())] };
  if (rTipo === 'cambio') {
    const k = $('#rTurno').value; if (!k) return toast('Nessun turno disponibile', 1);
    const t = turni[k], h = (new Date(k + 'T' + t.inizio) - now) / 3600e3;
    Object.assign(d, { data: k, inizio: t.inizio, fine: t.fine, ore: Math.round(ore(t) * 100) / 100, sostituto: $('#rSost').value, stato: 'attesa_sostituto' });
    if (h < 48 && !confirm('Mancano meno di 48 ore al turno. Inviare comunque?')) return;
  } else if (rTipo === 'ferie') {
    const dal = $('#rDal').value, al = $('#rAl').value || dal; if (!dal || al < dal) return toast('Controlla le date', 1);
    const bloc = giorniTra(dal, al).filter(k => (ecc[k] || {}).blocco); if (bloc.length) return toast('Ferie bloccate il ' + bloc.map(dataIt).join(', '), 1);
    const anticipo = (new Date(dal + 'T00:00') - now) / 864e5;
    if (anticipo < 30 && !confirm('Preavviso sotto i 30 giorni: serve la conferma di Andrea o di un responsabile. Inviare?')) return;
    Object.assign(d, { dal, al, breve: anticipo < 30, stato: 'attesa_resp' });
  } else if (rTipo === 'permesso') {
    const g = $('#rGio').value, a = $('#rDalle').value, b = $('#rAlle').value; if (!g || !a || !b || b <= a) return toast('Controlla giorno e orari', 1);
    Object.assign(d, { data: g, dalle: a, alle: b, stato: 'attesa_resp' });
  } else {
    const dal = $('#rDal').value, al = $('#rAl').value || dal, f = $('#rFoto').files[0], prot = $('#rProt').value.trim();
    if (!f && !prot) return toast('Aggiungi la foto del certificato o il numero di protocollo', 1);
    Object.assign(d, { dal, al, protocollo: prot, stato: 'segnalata' });
    if (f) { try { d.img = await comprimi(f); } catch (x) {} }
  }
  try { await F.fs.addDoc(F.fs.collection(F.db, 'richieste'), d); $('#rForm').classList.add('hide'); $('#rNota').value = ''; toast(rTipo === 'malattia' ? 'Malattia segnalata ad Andrea e Meris' : 'Richiesta inviata'); }
  catch (x) { toast('Non inviata: riprova', 1); }
};
async function comprimi(f) {
  const img = await createImageBitmap(f), k = Math.min(1, 1280 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.6);
}
async function cambiaStato(r, stato, testo) {
  const storia = (r.storia || []).concat(me.nome.split(' ')[0] + ' ' + testo + ' · ' + hm(new Date()));
  try {
    if (stato === 'confermata' || stato === 'vista') await applica(r);
    await F.fs.updateDoc(F.fs.doc(F.db, 'richieste', r.id), { stato, storia, agg: Date.now() });
    toast(STATI[stato]);
  } catch (x) { toast('Non riuscito: ' + x.message, 1); }
}
/** Conferma del titolare: aggiorna gli orari di quei giorni (eccezioni). */
async function applica(r) {
  const metti = async (k, nome, val) => {
    const e = Object.assign({}, ecc[k] || {}); let sp = {}; try { sp = e.speciali ? JSON.parse(e.speciali) : {}; } catch (x) {}
    sp[nome] = val; await F.fs.setDoc(F.fs.doc(F.db, 'staffEccezioni', k), { chiuso: e.chiuso || '', blocco: e.blocco || '', speciali: JSON.stringify(sp) });
    ecc[k] = Object.assign(e, { speciali: JSON.stringify(sp) });
  };
  if (r.tipo === 'cambio') { await metti(r.data, r.nome, ''); const t = turnoDi(r.sostituto, r.data); await metti(r.data, r.sostituto, (t ? '+' : '') + r.inizio + '-' + r.fine); }
  if (r.tipo === 'ferie' || r.tipo === 'malattia') for (const k of giorniTra(r.dal, r.al)) await metti(k, r.nome, '');
}
function rigaR(r, bottoni) {
  return `<div class="li" style="flex-direction:column;align-items:stretch;padding:8px 0;gap:4px"><div class="row sp"><b>${TIPI[r.tipo]}${r.nome !== me.nome ? ' · ' + esc(r.nome) : ''}</b><span class="s12 b8" style="color:${r.stato === 'confermata' ? '#4a4d00' : r.stato === 'rifiutata' ? 'var(--rosso)' : 'var(--muted)'}">${STATI[r.stato] || ''}</span></div>
    <span class="s13">${esc(descr(r))}${r.ore ? ' · ' + r.ore + ' h' : ''}${r.breve ? ' · <b style="color:var(--rosso)">preavviso breve</b>' : ''}</span>${r.nota ? `<span class="s12 mut">${esc(r.nota)}</span>` : ''}${r.protocollo ? `<span class="s12">Protocollo: ${esc(r.protocollo)}</span>` : ''}${r.img && me.r === 'titolare' ? `<img src="${r.img}" alt="Certificato" style="max-width:100%;border-radius:12px">` : ''}${bottoni || ''}</div>`;
}
const btns = (id, a, b) => `<div class="row" style="gap:8px;margin-top:4px"><button class="btn g" style="flex:1;height:40px;font-size:14px" data-rno="${id}">${b || 'Rifiuta'}</button><button class="btn" style="flex:1;height:40px;font-size:14px" data-rsi="${id}">${a}</button></div>`;
function renderRichieste() {
  const mie = Object.values(rMie).filter(r => r.creata > Date.now() - 45 * 864e5).sort((a, b) => b.creata - a.creata).slice(0, 8);
  $('#rMie').innerHTML = mie.map(r => rigaR(r, ['attesa_sostituto', 'attesa_resp', 'attesa_titolare'].indexOf(r.stato) >= 0 ? `<button class="s12 b8" style="border:none;background:none;color:var(--muted);text-align:left;padding:0" data-rann="${r.id}">Annulla richiesta</button>` : '')).join('');
  const da = Object.values(rSost).filter(r => r.stato === 'attesa_sostituto');
  $('#rDaRisp').classList.toggle('hide', !da.length);
  $('#rDaRispL').innerHTML = da.map(r => rigaR(r, btns(r.id, 'Accetto', 'Non posso'))).join('');
  // banca ore del mese: cambi confermati tra colleghi
  const mese = oggi().slice(0, 7), saldo = {};
  Object.values(rMie).concat(Object.values(rSost)).forEach(r => {
    if (r.tipo !== 'cambio' || r.stato !== 'confermata' || String(r.data).slice(0, 7) !== mese) return;
    const altro = r.nome === me.nome ? r.sostituto : r.nome; saldo[altro] = (saldo[altro] || 0) + (r.nome === me.nome ? -r.ore : r.ore);
  });
  const v = Object.keys(saldo).filter(n => Math.abs(saldo[n]) > 0.01);
  $('#banca').innerHTML = v.length ? v.map(n => saldo[n] < 0 ? `Devi <b>${-saldo[n]} h</b> a ${esc(n)}` : `${esc(n)} ti deve <b>${saldo[n]} h</b>`).join('<br>') + '<br><span class="s12 mut">Da pareggiare entro fine mese.</span>' : '<span class="mut">Tutto in pari.</span>';
}
function renderApprova() {
  if (!puo('squa')) return;
  const l = Object.values(rAp).filter(r => me.r === 'titolare' || r.stato === 'attesa_resp').sort((a, b) => a.creata - b.creata);
  $('#apN').textContent = l.length;
  $('#apL').innerHTML = l.length ? l.map(r => rigaR(r, btns(r.id, r.tipo === 'malattia' ? 'Presa visione' : me.r === 'titolare' ? 'Conferma' : 'Approva'))).join('') : '<span class="s13 mut">Niente da approvare.</span>';
}
document.addEventListener('click', e => {
  const si = e.target.closest('[data-rsi]'), no = e.target.closest('[data-rno]'), an = e.target.closest('[data-rann]');
  const trova = id => rSost[id] || rAp[id] || rMie[id];
  if (an) { const r = rMie[an.dataset.rann]; if (r && confirm('Annullare la richiesta?')) cambiaStato(r, 'annullata', 'ha annullato'); }
  if (si) { const r = trova(si.dataset.rsi); if (!r) return;
    if (r.stato === 'attesa_sostituto') cambiaStato(r, 'attesa_resp', 'ha accettato');
    else if (me.r === 'titolare') cambiaStato(r, r.tipo === 'malattia' ? 'vista' : 'confermata', r.tipo === 'malattia' ? 'ha preso visione' : 'ha confermato');
    else cambiaStato(r, 'attesa_titolare', 'ha approvato'); }
  if (no) { const r = trova(no.dataset.rno); if (r && confirm('Rifiutare?')) cambiaStato(r, 'rifiutata', r.stato === 'attesa_sostituto' ? 'non può' : 'ha rifiutato'); }
});
