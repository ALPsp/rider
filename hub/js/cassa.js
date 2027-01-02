/* ALP HUB · Cassa */
'use strict';
/* ---------- CASSA (titolari) ---------- */
let cassaRep = null, cassaConte = {}, cxSel = null;
const eur = x => x == null || isNaN(x) ? '—' : Number(x).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const SOGLIA = 5;
function giornoCassa(k) { if (k >= DA_2027) return giornoNuovo(k); const g = ((cassaRep || {}).giorni || []).find(x => x.data === k) || null; if (!g) return null; const c = cassaConte[k]; const o = Object.assign({}, g, c && typeof c.contati === 'number' ? { contati: c.contati } : {});
  // non riscossi: vale il Foglio; se lì è vuoto si prende il report Z-Menù e si tolgono dai contanti attesi
  if (o.nonRiscossi == null && g.z && g.z.nonRiscosso) { o.nonRiscossi = g.z.nonRiscosso; if (o.contantiAttesi != null) o.contantiAttesi = c2(o.contantiAttesi - o.nonRiscossi); }
  return o; }
/* non riscossi: di chi sono (Firebase cassa/<giorno>.nr = [{c: cliente, e: importo}]); se Andrea non ha ancora scelto si leggono dalle note del Foglio "NR Cliente 10,60 €" */
const c2 = x => Math.round(x * 100) / 100;
let nrMese = null;
function nrClienti() {
  const out = [], agg = n => { n = String(n || '').trim(); if (n && !out.find(x => x.toLowerCase() === n.toLowerCase())) out.push(n); };
  ((cassaRep || {}).clienti || []).forEach(agg); ((cassaConte._clienti || {}).nomi || []).forEach(agg);
  Object.values(cassaConte).forEach(d => (d.nr || []).forEach(x => agg(x.c)));
  return out;
}
function nrGiorno(g) {
  if (g.data >= DA_2027) return g.conti ? g.conti.nr : giornoNuovo(g.data).conti.nr;
  const d = cassaConte[g.data]; if (d && Array.isArray(d.nr)) return d.nr;
  const noti = nrClienti(), out = [], re = /NR\s+([^\d€]+?)\s*(\d+(?:[.,]\d{1,2})?)/gi; let m;
  while ((m = re.exec(g.nrNote || ''))) { const n = m[1].trim(), k = n.toLowerCase().split(/\s+/)[0]; out.push({ c: noti.find(x => x.toLowerCase().split(/\s+/)[0] === k) || n, e: Number(m[2].replace(',', '.')) }); }
  return out;
}
const nrResto = g => c2((g.nonRiscossi || 0) - nrGiorno(g).reduce((a, x) => a + x.e, 0));
function htmlNr(g) {
  const l = nrGiorno(g), resto = nrResto(g), zn = g.z && typeof g.z.nonRiscosso === 'number' ? g.z.nonRiscosso : null;
  return `<div class="li" style="border:0"><span>Non riscossi (fattura a fine mese)</span><b>${eur(g.nonRiscossi || 0)}</b></div>
    ${zn != null && Math.abs(zn - (g.nonRiscossi || 0)) > 0.004 ? `<div class="s13 b8" style="color:var(--rosso)">Nel report Z-Menù sono ${eur(zn)}: controlla</div>` : ''}
    ${l.map((x, i) => `<div class="li" style="padding-left:12px"><span class="s13 b8">${esc(x.c)}</span><span class="row" style="gap:4px"><span class="s13">${eur(x.e)}</span><button data-nrx="${i}" aria-label="Togli" style="border:none;background:none;width:40px;height:40px;color:var(--muted)">✕</button></span></div>`).join('')}
    ${resto > 0.004 ? `<div class="row" style="gap:8px;align-items:flex-end;padding:0 0 8px 12px"><label style="flex:0 0 96px">Da assegnare<input id="nrE" inputmode="decimal" value="${String(resto.toFixed(2)).replace('.', ',')}"></label><label style="flex:1;min-width:0">Cliente<select id="nrC"><option value="">Scegli…</option>${nrClienti().map(n => `<option>${esc(n)}</option>`).join('')}<option value="+">+ Nuovo cliente</option></select></label></div>`
      : resto < -0.004 ? `<div class="s13 b8" style="color:var(--rosso)">I clienti superano il totale Z-Menù di ${eur(-resto)}</div>` : ''}`;
}
const cassaSet = (id, d) => F.fs.setDoc(F.fs.doc(F.db, 'cassa', id), Object.assign({}, d, { chi: me.nome, agg: Date.now() }), { merge: true });
const leggiEuro = t => { const x = String(t).replace(/\s|€/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'); return x === '' || isNaN(x) ? null : c2(Number(x)); };
/* scheda clienti a fattura: totale del mese per cliente e confronto con la fattura (caselle aperte dagli ultimi 3 giorni del mese) */
function renderNrMese(gg) {
  const mesi = [...new Set(gg.map(g => g.data.slice(0, 7)).concat(Object.keys(cassaConte).filter(k => /^fatture-/.test(k)).map(k => k.slice(8))))].sort().reverse(), h = new Date(), mOggi = ymd(h).slice(0, 7);
  if (!nrMese || !mesi.includes(nrMese)) nrMese = h.getDate() <= 5 && mesi.find(m => m < mOggi) || mesi[0];
  const fine = new Date(Number(nrMese.slice(0, 4)), Number(nrMese.slice(5)), 0).getDate(), aperta = nrMese < mOggi || h.getDate() > fine - 3;
  const doc = cassaConte['fatture-' + nrMese] || {}, per = {}; let senza = 0; const giorniSenza = [];
  gg.filter(g => g.data.slice(0, 7) === nrMese).map(g => giornoCassa(g.data)).forEach(g => { nrGiorno(g).forEach(x => { (per[x.c] = per[x.c] || []).push({ d: g.data, e: x.e }); }); const r = nrResto(g); if (r > 0.004) { senza = c2(senza + r); giorniSenza.push([g.data, r]); } });
  Object.keys(doc.fatture || {}).forEach(n => { if (!per[n] && doc.fatture[n]) per[n] = []; });
  const nomi = Object.keys(per).sort(), tot = n => per[n].length ? c2(per[n].reduce((a, x) => a + x.e, 0)) : ((doc.fatture || {})[n] || {}).tot || 0;
  const MM = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
    const emessa = n => { const u = nrMese + '-' + String(fine).padStart(2, '0'), l = Object.values(fattEm).filter(f => f.tipo === 'fineMese' && f.c.toLowerCase().split(/\s+/)[0] === n.toLowerCase().split(/\s+/)[0] && (ggDopo(u, f.data) >= -3 && ggDopo(u, f.data) <= 10)); return l.length ? c2(l.reduce((a, f) => a + f.e, 0)) : null; };   // fattura di fine mese già caricata con la foto
  $('#cxNrN').textContent = eur(c2(nomi.reduce((a, n) => a + tot(n), 0) + senza)); $('#cxNrN').style.color = senza ? 'var(--rosso)' : '';
  $('#cxClienti').innerHTML = `<div class="chips">${mesi.slice(0, 4).map(m => `<label data-nrm="${m}" style="cursor:pointer;${m === nrMese ? 'background:var(--ink);color:#fff' : ''}">${MM[Number(m.slice(5)) - 1]}</label>`).join('')}</div>
    ${nomi.map(n => { const fs = ((doc.fatture || {})[n] || {}).e, f = fs == null ? emessa(n) : fs, t = tot(n), df = f == null ? null : c2(f - t);
      return `<div style="border-bottom:1px solid #f0ebe3;padding:6px 0"><details><summary style="display:flex;justify-content:space-between;align-items:center;min-height:44px;gap:8px;cursor:pointer"><span><b>${esc(n)}</b><br><span class="s12 mut">${per[n].length ? per[n].length + (per[n].length === 1 ? ' scontrino' : ' scontrini') + ' · vedi storico' : 'solo totale salvato'}</span></span><b>${eur(t)}</b></summary>${per[n].sort((a, b) => b.d.localeCompare(a.d)).map(x => `<div data-cx="${x.d}" class="s13" style="display:flex;justify-content:space-between;padding:8px 0 8px 12px;cursor:pointer"><span class="mut">${esc(dataIt(x.d))}</span><span>${eur(x.e)}</span></div>`).join('')}</details>
      ${aperta ? `<div class="row" style="gap:8px;align-items:flex-end;padding-bottom:6px"><label style="flex:1">Fattura di fine mese (IVA compresa)<input data-nrf="${esc(n)}" data-tot="${t}" inputmode="decimal" placeholder="0,00" value="${f == null ? '' : f.toFixed(2).replace('.', ',')}"></label></div>${df == null ? '' : `<div class="s13 b8" style="padding-bottom:6px;color:${Math.abs(df) < 0.005 ? '#4a4d00' : 'var(--rosso)'}">${Math.abs(df) < 0.005 ? '✓ La fattura torna' : df < 0 ? 'La fattura è ' + eur(-df) + ' in meno degli scontrini' : 'La fattura è ' + eur(df) + ' in più degli scontrini'}</div>`}` : ''}</div>`; }).join('') || '<span class="s13 mut">Nessun non riscosso assegnato in questo mese.</span>'}
    ${senza ? `<span class="s13 b8" style="color:var(--rosso)">Da assegnare a un cliente: ${eur(senza)}</span><div class="chips">${giorniSenza.sort().map(x => `<label data-cx="${x[0]}" style="cursor:pointer">${esc(dataIt(x[0]))} · ${eur(x[1])}</label>`).join('')}</div>` : ''}
    <div class="li" style="border:0"><span class="b8">Totale del mese</span><b>${eur(c2(nomi.reduce((a, n) => a + tot(n), 0) + senza))}</b></div>
    ${aperta ? '' : '<span class="s12 mut">Le caselle delle fatture si aprono negli ultimi 3 giorni del mese.</span>'}`;
}
document.addEventListener('click', async e => {
  const m = e.target.closest('[data-nrm]'); if (m) { nrMese = m.dataset.nrm; return renderCassa(); }
  const x = e.target.closest('[data-nrx]'); if (!x || !F) return;
  const l = nrGiorno(giornoCassa(cxSel)).slice(), t = l[Number(x.dataset.nrx)]; if (!t || !confirm('Tolgo ' + t.c + ' (' + eur(t.e) + ')? Poi puoi riassegnarlo.')) return;
  l.splice(Number(x.dataset.nrx), 1);
  try { await cassaSet(cxSel, { nr: l }); tic(true); } catch (err) { toast('Non salvato', 1); }
});
document.addEventListener('change', async e => {
  if (!F) return;
  if (e.target.id === 'nrC') {
    const g = giornoCassa(cxSel), imp = leggiEuro($('#nrE').value); let c = e.target.value; if (!c) return;
    if (!imp || imp <= 0 || imp > nrResto(g) + 0.004) { e.target.value = ''; return toast('Importo massimo ' + eur(nrResto(g)), 1); }
    try {
      if (c === '+') { c = (prompt('Nome del cliente') || '').trim(); if (!c) { e.target.value = ''; return; } const gia = nrClienti().find(n => n.toLowerCase() === c.toLowerCase()); if (gia) c = gia; else await cassaSet('_clienti', { nomi: ((cassaConte._clienti || {}).nomi || []).concat(c) }); }
      await cassaSet(cxSel, { nr: nrGiorno(g).concat({ c: c, e: imp }) }); tic(true); toast('Assegnato a ' + c);
    } catch (err) { toast('Non salvato', 1); }
  } else if (e.target.dataset && e.target.dataset.nrf != null) {
    const v = leggiEuro(e.target.value); if (v == null && e.target.value.trim()) return toast('Scrivi un importo, es. 120,50', 1);
    try { await cassaSet('fatture-' + nrMese, { fatture: { [e.target.dataset.nrf]: v == null ? null : { e: v, tot: Number(e.target.dataset.tot) } } }); tic(true); toast('Fattura salvata'); } catch (err) { toast('Non salvato', 1); }
  }
});
function tagDiff(d) { if (d == null) return '<span class="s12 mut">—</span>'; const ok = Math.abs(d) <= SOGLIA; return `<span class="s12 b8" style="white-space:nowrap;flex-shrink:0;padding:3px 9px;border-radius:999px;background:${ok ? 'var(--lime2)' : '#fdecea'};color:${ok ? '#4a4d00' : 'var(--rosso)'}">${d > 0 ? '+' : ''}${eur(d)}</span>`; }
function renderCassa() {
  if (!puo('cassa')) return;
  const gg = ((cassaRep || {}).giorni || []).filter(g => g.incasso && g.data < DA_2027).concat(giorniNuovi()).sort((a, b) => b.data.localeCompare(a.data));
  const ieri = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return ymd(d); })();
  const aperto = gg.find(g => g.data >= DA_2027 && !g.chiusa && g.data < oggi());
  if (aperto) $('#cassaSub').textContent = 'da chiudere: ' + dataIt(aperto.data);
  else if (gg.length) { const g0 = giornoCassa((gg.find(g => g.incasso) || gg[0]).data);   // oggi non è ancora chiuso: vale l'ultimo giorno con l'incasso
    $('#cassaSub').textContent = 'ultimo: ' + dataIt(g0.data) + ' · ' + (g0.contati != null ? 'contati ' + eur(g0.contati) : 'mancano i contanti contati'); }
  if (!$('#v-cassa').classList.contains('on')) return;
  if (!gg.length) { $('#cxGiorno').innerHTML = '<span class="s13 mut">Dati in arrivo dal Foglio (ogni 15 minuti).</span>'; return; }
  if (!cxSel || !gg.find(g => g.data === cxSel)) cxSel = (gg.find(g => g.data === ieri) || gg[0]).data;
  $('#cxGiorni').innerHTML = gg.slice(0, 10).map(g => `<label style="cursor:pointer;${g.data === cxSel ? 'background:var(--ink);color:#fff' : ''}" data-cx="${g.data}">${dataIt(g.data)}</label>`).join('');
  const g = giornoCassa(cxSel), dc = g.contati != null && g.contantiAttesi != null ? Math.round((g.contati - g.contantiAttesi) * 100) / 100 : null;
  const m = (l, v) => `<div style="background:var(--bg);border-radius:14px;padding:8px 10px"><span class="s12 mut" style="display:block">${l}</span><b style="font-size:17px">${eur(v)}</b></div>`;
  if (g.data >= DA_2027) $('#cxGiorno').innerHTML = htmlChiusura(g); else
  $('#cxGiorno').innerHTML = `<span class="lab">${esc(dataIt(g.data).toUpperCase())}${g.op ? ' · ' + esc(g.op) : ''}</span>
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">${m('Incasso', g.incasso)}${m('Bancomat', g.bancomat)}${m('SumUp', g.sumup)}${m('Deliveroo / bonifico', g.deliveroo)}</div>
    ${htmlNr(g)}<div class="li"><span>Fatture del giorno${g.z && g.z.fattureN ? `<br><span class="s12 mut">${g.z.fattureN === 1 ? '1 fattura, n. ' : g.z.fattureN + ' fatture, n. '}${esc(g.z.fattureNum)}</span>` : ''}</span><b>${eur(g.fatture != null ? g.fatture : g.z && g.z.fatture || 0)}</b></div>${g.uscite ? `<div class="li"><span>Uscite${g.note ? ' · ' + esc(g.note) : ''}</span><span>${eur(g.uscite)}</span></div>` : ''}
    <div class="li"><span class="b8">Contanti che dovresti avere</span><b>${eur(g.contantiAttesi)}</b></div>
    <div class="row" style="gap:8px"><label style="flex:1">Contanti che ho<input id="cxIn" inputmode="decimal" placeholder="0,00" value="${g.contati != null ? String(g.contati).replace('.', ',') : ''}"></label><button class="btn" style="align-self:flex-end;height:46px" id="cxSalva">Salva</button></div>
    <div class="li"><span>Differenza contanti</span>${tagDiff(dc)}</div>
    ${dc != null && Math.abs(dc) > SOGLIA ? `<div class="s13 b8" style="color:var(--rosso)">${dc < 0 ? 'Mancano ' + eur(-dc) : 'Ci sono ' + eur(dc) + ' in più'}</div>` : ''}
    <div class="li"><span>Chiusure casse Z-Menù vs incasso (fatture tolte)</span>${tagDiff(g.diffVera)}</div>
    ${g.z ? `<div class="li"><span>Incasso nel foglio vs report Z-Menù (${eur(g.z.incasso)})</span>${tagDiff(g.incasso != null && g.z.incasso != null ? Math.round((g.incasso - g.z.incasso) * 100) / 100 : null)}</div>` : ''}
    ${g.sumupApi != null ? `<div class="li" style="border:0"><span>SumUp nel foglio vs SumUp reale (${eur(g.sumupApi)})</span>${tagDiff(g.sumup != null ? Math.round((g.sumup - g.sumupApi) * 100) / 100 : null)}</div>` : ''}`;
  // settimana: da venerdì (versamento) a oggi
  const v = new Date(); while (v.getDay() !== 5) v.setDate(v.getDate() - 1); const da = ymd(v), prossimo = new Date(v); prossimo.setDate(prossimo.getDate() + 7);
  const sett = gg.filter(x => x.data >= da && (x.data < DA_2027 || x.chiusa)).map(x => giornoCassa(x.data)), att = sett.reduce((a, x) => a + (x.contantiAttesi || 0), 0), con = sett.reduce((a, x) => a + (x.contati || 0), 0), manc = sett.filter(x => x.contati == null).length;
  $('#cxSettN').textContent = eur(con || att) + ' · ' + dataIt(ymd(prossimo));
  $('#cxSett').innerHTML = `<span class="s12 mut" style="display:block;margin-bottom:8px">Da ${esc(dataIt(da))}, si versa ${esc(dataIt(ymd(prossimo)))}</span>
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">${m('Contanti attesi', att)}${m('Contati', con)}</div>
    <div class="li" style="border:0"><span>Differenza</span>${manc ? `<span class="s12 mut">manca il conteggio di ${manc} giorn${manc === 1 ? 'o' : 'i'}</span>` : tagDiff(Math.round((con - att) * 100) / 100)}</div>`;
  renderNrMese(gg);
  // fondi fissi: importi in Firebase (cassa/_fondi), mai scritti nel codice perché le pagine sono pubbliche
  const fo = ((cassaConte._fondi || {}).voci || []), tf = c2(fo.reduce((a, x) => a + x.e, 0));
  $('#cxFondiN').textContent = fo.length ? eur(tf) : '';
  $('#cxFondi').innerHTML = fo.length ? fo.map(x => `<div class="li"><span>${esc(x.n)}</span><b>${eur(x.e)}</b></div>`).join('') + `<div class="li" style="border:0"><span class="b8">Totale fondi</span><b>${eur(tf)}</b></div><span class="s12 mut">${esc(cassaConte._fondi.nota || '')}</span>` : '<span class="s13 mut">Importi non ancora caricati.</span>';
  $('#cxUltN').textContent = Math.min(gg.length, 14) + ' giorni';
  $('#cxLista').innerHTML = gg.slice(0, 14).map(x => { const y = giornoCassa(x.data), d = y.contati != null && y.contantiAttesi != null ? Math.round((y.contati - y.contantiAttesi) * 100) / 100 : null; return `<div class="li" data-cx="${x.data}" style="cursor:pointer"><span style="width:72px" class="b8 s13">${esc(dataIt(x.data))}</span><span style="flex:1" class="s13">${x.data >= DA_2027 && !x.chiusa ? 'da chiudere' : eur(y.incasso) + (y.conti && y.conti.aperte ? ' · <b style="color:var(--rosso)">' + (y.conti.aperte === 1 ? '1 differenza' : y.conti.aperte + ' differenze') + '</b>' : '')}</span>${tagDiff(x.data >= DA_2027 && !x.chiusa ? null : d)}</div>`; }).join('');
  $('#cxFonte').textContent = 'I numeri automatici arrivano dal report Z-Menù e da SumUp ogni 15 minuti; tutto finisce nel Foglio "MODULO CHIUSURA 2027". Verde = entro ' + SOGLIA + ' €.';
}
document.addEventListener('click', e => { const b = e.target.closest('[data-cx]'); if (b) { cxSel = b.dataset.cx; renderCassa(); scrollTo(0, 0); } });
document.addEventListener('click', async e => {
  if (!e.target.closest('#cxSalva') || !F) return;
  const raw = $('#cxIn').value.replace(/\s|€/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'), val = Math.round(Number(raw) * 100) / 100;
  if (!raw || isNaN(val)) return toast('Scrivi un importo, es. 585,00', 1);
  try { await cassaSet(cxSel, { contati: val }); tic(true); toast('Contanti salvati'); } catch (x) { toast('Non salvato', 1); }
});

/* ---------- CHIUSURE DAL 2027: Andrea e Meris scrivono tutto qui, il Foglio si riempie da solo ----------
   cassa/<giorno> = { incasso, bancomat, sumup, deliveroo, nrSera: [{c,e}], uscite: [{t,e}], dx, sx, k1, contati, opCena, note, salvata, scelte: {voce: 'mio'|'auto'} } */
let pranzi = {}, cxB = null, cxMod = '', cxSospeso = false;
const VOCI = { incasso: 'Incasso', bancomat: 'Bancomat', sumup: 'SumUp', deliveroo: 'Deliveroo / bonifico', nonRiscossi: 'Non riscossi', fatture: 'Fatture' };
const ggDopo = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
const aggCassa = () => { if (scrivendo('#cxGiorno')) cxSospeso = true; else renderCassa(); };
$('#cxGiorno').addEventListener('focusout', () => setTimeout(() => { if (cxSospeso && !scrivendo('#cxGiorno')) { cxSospeso = false; renderCassa(); } }, 400));
function autoDi(k) {
  const g = ((cassaRep || {}).giorni || []).find(x => x.data === k); if (!g || g.incasso == null) return null; const z = g.z || {};
  return { incasso: g.incasso, bancomat: g.bancomat || 0, sumup: g.sumupApi != null ? g.sumupApi : g.sumup || 0, deliveroo: g.deliveroo || 0, nonRiscossi: g.nonRiscossi || 0, fatture: g.fatture || 0, fattureN: z.fattureN, fattureNum: z.fattureNum };
}
function giornoNuovo(k) {
  const mio = cassaConte[k] || {}, auto = autoDi(k), c = contiGiorno(k, auto, mio, pranzi[k] || null, fattDel(k)), ch = !!mio.salvata;
  return { data: k, chiusa: ch, conti: c, auto: !!auto, mio, incasso: c.v.incasso, bancomat: c.v.bancomat, sumup: c.v.sumup, deliveroo: c.v.deliveroo, fatture: c.v.fatture, uscite: c.uscite,
    nonRiscossi: ch ? c.v.nonRiscossi : c.nr.reduce((a, x) => c2(a + x.e), 0), contantiAttesi: ch ? c.attesi : null, contati: typeof mio.contati === 'number' ? mio.contati : null, op: mio.opCena || '' };
}
/** Dal 1/1/2027 a oggi (al massimo 45 giorni); fuori i giorni in cui Z-Menù dice incasso zero. */
function giorniNuovi() {
  const l = [], d = new Date(); d.setHours(12, 0, 0, 0);
  for (let i = 0; i < 45; i++) { const k = ymd(d); if (k < DA_2027) break; const g = giornoNuovo(k), a = autoDi(k); if (k === oggi() || g.chiusa || !a || a.incasso) l.push(g); d.setDate(d.getDate() - 1); }
  return l;
}
/** Chi è in cassa la sera secondo i turni (cambi confermati compresi): solo una proposta, si può cambiare. */
function opSera(k) {
  return LOCALE.operatori.filter(n => !LOCALE.titolari.includes(n)).map(n => { const t = Object.keys(orari).find(x => x.split(' ')[0] === n), p = t ? turnoPezzi(t, k).find(x => x[0] >= '15:00') : null; return p && [n, p[0]]; })
    .filter(Boolean).sort((a, b) => a[1].localeCompare(b[1])).map(x => x[0]).join(' / ');
}
/** Differenza di contanti o casse accettata da Andrea o Meris: cassa/<giorno>.diffOk = {chi, ms, c, k}. Se un numero cambia, la spunta non vale più. */
const puoOk = () => puo('cassa') && !guarda() && LOCALE.titolari.includes(me.nome.split(' ')[0]);
const diffOk = g => { const o = g.mio.diffOk, u = (a, b) => Math.abs((a || 0) - (b || 0)) < 0.005; return o && o.chi && u(o.c, g.conti.diffContanti) && u(o.k, g.conti.diffCasse) ? o : null; };
function htmlOk(g) {
  const c = g.conti, ok = diffOk(g); if (!ok && !c.diffContanti && !c.diffCasse) return '';
  return `<label style="display:flex;flex-direction:row;align-items:center;gap:12px;min-height:52px;cursor:pointer;font-weight:800"><input type="checkbox" id="cxOk" ${ok ? 'checked' : ''} ${puoOk() ? '' : 'disabled'} style="width:28px;height:28px;flex-shrink:0;accent-color:#4a7a00"><span>Ok, va bene: so io${ok ? `<br><span class="s12 mut">${esc(ok.chi.split(' ')[0])}</span>` : ''}</span></label>`;
}
function bozzaCx(g) {
  const m = g.mio; if (cxB && cxB.g === g.data) { if (!cxB.opT && !m.opCena) cxB.opCena = opSera(g.data); return cxB; }
  cxB = { g: g.data, nrSera: (m.nrSera || []).slice(), uscite: (m.uscite || []).slice(), opCena: m.opCena || opSera(g.data), note: m.note || '' };
  ['incasso', 'bancomat', 'sumup', 'deliveroo', 'dx', 'sx', 'k1', 'contati'].forEach(k => { cxB[k] = perCampo(m[k]); }); return cxB;
}
function htmlPranzo(g) {
  const p = pranzi[g.data], c = g.conti, chi = p ? String(p.chi || '').split(' ')[0] : '';
  const b = (t, a) => `<button class="btn g" style="height:46px;flex:1;font-size:14px" ${a}>${t}</button>`;
  if (!p) return g.conti.domenica ? '' : `<div style="background:#fff0d2;border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:8px"><b>Manca il pranzo</b><span class="s13">Finché non c'è, la cena non si può calcolare.</span><div class="row" style="gap:8px">${b('Scrivilo tu', 'data-cxp="scrivi"')}${b('A pranzo chiusi', 'data-cxp="chiusi"')}</div></div>`;
  return `<div style="background:var(--bg);border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:4px"><div class="row sp"><b>Pranzo · ${esc(chi)}</b><b>${euro(p.incasso)}</b></div><span class="s13 mut">Contanti attesi ${euro(c.nettoPranzo)}${p.rider == null ? '' : ' · versati dal rider ' + euro(p.rider) + (p.riderAtteso == null ? '' : ' su ' + euro(p.riderAtteso))}${p.corr ? ' · corretto da ' + esc(p.corr.split(' ')[0]) : ''}</span>${p.note ? `<span class="s13" style="overflow-wrap:anywhere"><b>Nota:</b> ${esc(p.note)}</span>` : ''}<button data-cxp="scrivi" style="border:none;background:none;text-align:left;padding:0;min-height:44px;color:var(--rosso);font-weight:800;font-size:14px">Correggi il pranzo</button></div>`;
}
const avvisiCx = l => l.map(x => `<div class="s13 b8" style="background:#fdecea;color:var(--rosso);border-radius:12px;padding:10px 12px">${esc(x)}</div>`).join('');
function htmlChiusura(g) {
  const testa = `<span class="lab">${esc(dataIt(g.data).toUpperCase())}${g.op && g.chiusa ? ' · ' + esc(g.op) : ''}</span>`, c = g.conti, p = pranzi[g.data], griglia = d => `<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">${d}</div>`;
  const ff = fattDel(g.data), h = (t, n) => `<div class="row sp" style="margin-top:8px"><h2 style="font-size:16px">${t}</h2><span class="s13 b8 mut">${n}</span></div>`;
  if (!g.chiusa || cxMod === g.data) {
    const z = bozzaCx(g), campo = (k, t, st) => `<label>${t}<input data-cxf="${k}" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${esc(z[k])}" ${st || ''}></label>`, sera = l => euro(l.reduce((a, x) => a + x.e, 0));
    return testa + avvisiCx(c.avvisi.filter(x => /^Rider/.test(x))) + htmlPranzo(g) + h('Totali della giornata', 'pranzo + cena') + griglia(campo('incasso', 'Incasso') + campo('bancomat', 'Bancomat') + campo('sumup', 'SumUp') + campo('deliveroo', 'Deliveroo / bonifico'))
      + h('Non riscossi', sera((p && p.nr || []).concat(z.nrSera))) + (p && p.nr || []).map(x => rigaNr(x, '', ' · pranzo')).join('') + z.nrSera.map((x, i) => rigaVoce(x.c, x.e, `data-cxx="nr${i}"`)).join('') + nuovaVoce('cxN', 'Cliente', nrClienti(), 'Aggiungi non riscosso')
      + h('Fatture', euro(c2(ff.filter(f => f.tipo !== 'fineMese').reduce((a, f) => a + f.e, 0)))) + ff.filter(f => f.tipo !== 'fineMese').map(f => rigaFatt(f, 't')).join('') + `<button class="btn g" style="height:46px" data-fnuova="giorno" data-g="${g.data}" data-turno="cena">+ Aggiungi fattura</button>`
      + h('Fatture fine mese', euro(c.fineMese)) + ff.filter(f => f.tipo === 'fineMese').map(f => rigaFatt(f, 't')).join('') + `<button class="btn g" style="height:46px" data-fnuova="fineMese" data-g="${g.data}" data-turno="cena">+ Aggiungi fattura di fine mese</button>`
      + h('Uscite', sera((p && p.uscite || []).concat(z.uscite))) + (p && p.uscite || []).map(x => rigaVoce(x.t + ' · pranzo', x.e)).join('') + z.uscite.map((x, i) => rigaVoce(x.t, x.e, `data-cxx="us${i}"`)).join('') + nuovaVoce('cxU', 'Cosa', null, 'Aggiungi uscita')
      + h('Chiusure casse e contanti', '') + griglia(campo('dx', 'Cassa DX') + campo('sx', 'Cassa SX') + campo('k1', 'Cassa K1') + campo('contati', 'Contanti che ho', 'style="border:2px solid #e39a2d;background:#fff6e6"'))
      + `<label>In cassa la sera<input data-cxf="opCena" autocomplete="off" maxlength="60" list="cxOp" value="${esc(z.opCena)}"></label><datalist id="cxOp">${LOCALE.operatori.map(n => `<option value="${esc(n)}">`).join('')}</datalist><label>Note generali<input data-cxf="note" autocomplete="off" maxlength="300" value="${esc(z.note)}"></label>
      <button class="btn" id="cxChiudi">Salva la chiusura</button>${g.chiusa ? '<button class="btn g" id="cxAnnulla">Annulla</button>' : '<span class="s12 mut">I numeri automatici li vedi dopo il salvataggio, così il controllo è vero.</span>'}`;
  }
  const tab = CONTI_VOCI.map(k => `<tr><td style="text-align:left;padding:7px 0">${VOCI[k]}</td><td>${c.p ? euro(c.p[k]) : c.domenica ? '—' : 'manca'}</td><td>${c.cena[k] == null ? '—' : euro(c.cena[k])}</td><td><b>${euro(c.v[k])}</b></td></tr>`).join('');
  const conf = c.diff.map(d => { const no = Math.abs(d.d) > 0.004;
    return !no ? `<div class="li"><span><b style="color:#4a7a00">✓</b> ${VOCI[d.k]}</span><span>${euro(d.mio)}</span></div>`
      : `<div style="border-bottom:1px solid #f0ebe3;padding:10px 0;display:flex;flex-direction:column;gap:6px"><div class="row sp"><b style="color:${d.scelta ? 'var(--ink)' : 'var(--rosso)'}">${VOCI[d.k]}</b><b style="color:${d.scelta ? 'var(--muted)' : 'var(--rosso)'}">${d.d > 0 ? '+' : ''}${euro(d.d)}</b></div><div class="row" style="gap:8px">${[['mio', 'Tengo il mio', d.mio], ['auto', 'Uso l\'automatico', d.auto]].map(x => `<button data-cxs="${d.k}:${x[0]}" aria-pressed="${d.scelta === x[0]}" style="flex:1;min-height:52px;border-radius:14px;border:2px solid ${d.scelta === x[0] ? 'var(--lime)' : 'var(--line)'};background:${d.scelta === x[0] ? 'var(--lime)' : '#fff'};color:var(--ink);font-weight:800;font-size:13px">${x[1]}<br>${euro(x[2])}</button>`).join('')}</div></div>`; }).join('');
  return testa + `<div style="border-radius:16px;padding:12px;font-weight:800;background:${!g.auto ? '#fff0d2' : c.aperte ? '#fdecea' : 'var(--lime2)'};color:${c.aperte ? 'var(--rosso)' : 'var(--ink)'}">${!g.auto ? 'Chiusura salvata. Il report di Z-Menù non è ancora arrivato: il confronto parte da solo quando arriva.' : c.aperte ? (c.aperte === 1 ? '1 differenza da controllare' : c.aperte + ' differenze da controllare') : '✓ I tuoi numeri e quelli automatici tornano'}</div>` + avvisiCx(c.avvisi) + (g.auto ? h('Confronto', 'tu e automatico') + `<div>${conf}</div>` : '') + htmlPranzo(g)
    + h('Pranzo e cena', '') + `<table style="width:100%;border-collapse:collapse;text-align:right;font-size:13px"><tr class="mut"><th></th><th>Pranzo</th><th>Cena</th><th>Totale</th></tr>${tab}</table>`
    + h('Contanti', '') + `<div class="li"><span>Uscite${(p && p.uscite || []).concat(g.mio.uscite || []).length ? ' · ' + esc((p && p.uscite || []).concat(g.mio.uscite || []).map(x => x.t).join(', ')) : ''}</span><b>${euro(c.uscite)}</b></div><div class="li"><span>Contanti attesi</span><b>${euro(c.attesi)}</b></div><div class="li"><span>Contanti che ho</span><b>${euro(g.contati)}</b></div><div class="li"><span>Differenza contanti</span>${tagDiff(c.diffContanti)}</div><div class="li"><span>Casse e incasso (fatture tolte)</span>${tagDiff(c.diffCasse)}</div>` + htmlOk(g)
    + (ff.length ? h('Fatture', '') + ff.map(f => rigaFatt(f, '').replace('Fattura ', f.tipo === 'fineMese' ? 'Fine mese ' : 'Fattura ')).join('') : '') + (c.nr.length ? h('Non riscossi', '') + c.nr.map(x => rigaNr(x)).join('') : '') + (g.mio.note ? h('Note', '') + `<span>${esc(g.mio.note)}</span>` : '') + '<button class="btn g" id="cxModifica">Modifica la chiusura</button>';
}
$('#cxGiorno').addEventListener('change', async e => {
  if (e.target.id !== 'cxOk' || !F || !puoOk()) return; const g = giornoNuovo(cxSel), si = e.target.checked;
  try { await entro(cassaSet(cxSel, { diffOk: si ? { chi: me.nome, ms: Date.now(), c: g.conti.diffContanti, k: g.conti.diffCasse } : null })); tic(true); toast(si ? 'Differenza confermata' : 'Conferma tolta'); } catch (x) { toast('Non salvato: riprova', 1); renderCassa(); }
});
$('#cxGiorno').addEventListener('input', e => { const k = e.target.dataset.cxf; if (k) { const z = bozzaCx(giornoNuovo(cxSel)); if (k === 'opCena') z.opT = 1; z[k] = e.target.value; } });
$('#cxGiorno').addEventListener('click', async e => {
  if (!F || cxSel < DA_2027) return; const g = giornoNuovo(cxSel), q = s => e.target.closest(s);
  if (q('#cxModifica')) { cxB = null; cxMod = cxSel; renderCassa(); return scrollTo(0, 0); }
  if (q('#cxAnnulla')) { cxB = null; cxMod = ''; return renderCassa(); }
  const pz = q('[data-cxp]'); if (pz) {
    if (pz.dataset.cxp === 'scrivi') { prMod = cxSel; bozza = null; return vai('pranzo'); }
    if (!confirm('Segno che il ' + dataIt(cxSel) + ' a pranzo eravate chiusi?')) return;
    try { await entro(F.fs.setDoc(F.fs.doc(F.db, 'pranzo', cxSel), { data: cxSel, chi: me.nome, corr: me.nome, agg: Date.now(), incasso: 0, bancomat: 0, sumup: 0, deliveroo: 0, nr: [], uscite: [] })); toast('Salvato'); } catch (x) { toast('Non salvato: riprova', 1); } return; }
  const s = q('[data-cxs]'); if (s) { const [k, v] = s.dataset.cxs.split(':'); try { await entro(cassaSet(cxSel, { scelte: { [k]: v } })); tic(true); } catch (x) { toast('Non salvato: riprova', 1); } return; }
  const x = q('[data-cxx]'); if (x) { const z = bozzaCx(g), t = x.dataset.cxx; (t.slice(0, 2) === 'nr' ? z.nrSera : z.uscite).splice(Number(t.slice(2)), 1); return renderCassa(); }
  if (q('#cxNB')) { const r = prendiVoce('cxN', nrClienti(), 'il cliente'); if (r) { bozzaCx(g).nrSera.push({ c: r.t, e: r.e }); renderCassa(); } return; }
  if (q('#cxUB')) { const r = prendiVoce('cxU', null, 'cosa è stato pagato'); if (r) { bozzaCx(g).uscite.push(r); renderCassa(); } return; }
  const b = q('#cxChiudi'); if (!b) return;
  if (['cxNT', 'cxNE', 'cxUT', 'cxUE'].some(i => $('#' + i).value.trim())) return toast('C\'è una riga scritta ma non aggiunta', 1);
  const z = bozzaCx(g), o = {}, tutti = ['incasso', 'bancomat', 'sumup', 'deliveroo', 'dx', 'sx', 'k1', 'contati'];
  tutti.forEach(k => { o[k] = importo(z[k]); }); if (tutti.some(k => o[k] == null && String(z[k]).trim())) return toast('Controlla gli importi: si scrivono così, 1.973,78', 1);
  if (o.incasso == null) return toast('Scrivi l\'incasso della giornata', 1); if (o.contati == null && !confirm('Non hai scritto i contanti che hai. Salvo lo stesso?')) return;
  ['bancomat', 'sumup', 'deliveroo'].forEach(k => { if (o[k] == null) o[k] = 0; });
  const prima = g.conti.m, dopo = contiGiorno(cxSel, null, Object.assign({}, o, { nrSera: z.nrSera, salvata: 1 }), pranzi[cxSel] || null, fattDel(cxSel)).m, sc = {};
  CONTI_VOCI.forEach(k => { sc[k] = prima[k] === dopo[k] && (g.mio.scelte || {})[k] || null; });      // numero cambiato = la scelta di prima non vale più
  b.disabled = true; b.textContent = 'Salvo…';
  try { await entro(cassaSet(cxSel, Object.assign(o, { nrSera: z.nrSera, uscite: z.uscite, opCena: z.opCena.trim(), note: z.note.trim(), salvata: Date.now(), scelte: sc }))); cxB = null; cxMod = ''; tic(true); toast('✓ Chiusura salvata'); renderCassa(); scrollTo(0, 0); }
  catch (x) { console.log(x); b.disabled = false; b.textContent = 'Salva la chiusura'; toast('Non salvata: controlla la rete e riprova', 1); }
});
