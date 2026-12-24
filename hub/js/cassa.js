/* ALP HUB · Cassa */
'use strict';
/* ---------- CASSA (titolari) ---------- */
let cassaRep = null, cassaConte = {}, cxSel = null;
const eur = x => x == null || isNaN(x) ? '—' : Number(x).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const SOGLIA = 5;
function giornoCassa(k) { const g = ((cassaRep || {}).giorni || []).find(x => x.data === k) || null; if (!g) return null; const c = cassaConte[k]; const o = Object.assign({}, g, c && typeof c.contati === 'number' ? { contati: c.contati } : {});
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
  $('#cxNrN').textContent = eur(c2(nomi.reduce((a, n) => a + tot(n), 0) + senza)); $('#cxNrN').style.color = senza ? 'var(--rosso)' : '';
  $('#cxClienti').innerHTML = `<div class="chips">${mesi.slice(0, 4).map(m => `<label data-nrm="${m}" style="cursor:pointer;${m === nrMese ? 'background:var(--ink);color:#fff' : ''}">${MM[Number(m.slice(5)) - 1]}</label>`).join('')}</div>
    ${nomi.map(n => { const f = ((doc.fatture || {})[n] || {}).e, t = tot(n), df = f == null ? null : c2(f - t);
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
  const gg = ((cassaRep || {}).giorni || []).filter(g => g.incasso).sort((a, b) => b.data.localeCompare(a.data));
  const ieri = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return ymd(d); })();
  if (gg.length) { const g0 = giornoCassa((gg.find(g => g.incasso) || gg[0]).data);   // oggi non è ancora chiuso: vale l'ultimo giorno con l'incasso
    $('#cassaSub').textContent = 'ultimo: ' + dataIt(g0.data) + ' · ' + (g0.contati != null ? 'contati ' + eur(g0.contati) : 'mancano i contanti contati'); }
  if (!$('#v-cassa').classList.contains('on')) return;
  if (!gg.length) { $('#cxGiorno').innerHTML = '<span class="s13 mut">Dati in arrivo dal Foglio (ogni 15 minuti).</span>'; return; }
  if (!cxSel || !gg.find(g => g.data === cxSel)) cxSel = (gg.find(g => g.data === ieri) || gg[0]).data;
  $('#cxGiorni').innerHTML = gg.slice(0, 10).map(g => `<label style="cursor:pointer;${g.data === cxSel ? 'background:var(--ink);color:#fff' : ''}" data-cx="${g.data}">${dataIt(g.data)}</label>`).join('');
  const g = giornoCassa(cxSel), dc = g.contati != null && g.contantiAttesi != null ? Math.round((g.contati - g.contantiAttesi) * 100) / 100 : null;
  const m = (l, v) => `<div style="background:var(--bg);border-radius:14px;padding:8px 10px"><span class="s12 mut" style="display:block">${l}</span><b style="font-size:17px">${eur(v)}</b></div>`;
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
  const sett = gg.filter(x => x.data >= da).map(x => giornoCassa(x.data)), att = sett.reduce((a, x) => a + (x.contantiAttesi || 0), 0), con = sett.reduce((a, x) => a + (x.contati || 0), 0), manc = sett.filter(x => x.contati == null).length;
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
  $('#cxLista').innerHTML = gg.slice(0, 14).map(x => { const y = giornoCassa(x.data), d = y.contati != null && y.contantiAttesi != null ? Math.round((y.contati - y.contantiAttesi) * 100) / 100 : null; return `<div class="li" data-cx="${x.data}" style="cursor:pointer"><span style="width:72px" class="b8 s13">${esc(dataIt(x.data))}</span><span style="flex:1" class="s13">${eur(y.incasso)}</span>${tagDiff(d)}</div>`; }).join('');
  $('#cxFonte').textContent = 'Fonte: Foglio "CHIUSURA 2027" (si aggiorna ogni 15 minuti; i giorni del 2026 vengono dal vecchio foglio, solo in lettura). Verde = entro ' + SOGLIA + ' €.';
}
document.addEventListener('click', e => { const b = e.target.closest('[data-cx]'); if (b) { cxSel = b.dataset.cx; renderCassa(); scrollTo(0, 0); } });
document.addEventListener('click', async e => {
  if (!e.target.closest('#cxSalva') || !F) return;
  const raw = $('#cxIn').value.replace(/\s|€/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'), val = Math.round(Number(raw) * 100) / 100;
  if (!raw || isNaN(val)) return toast('Scrivi un importo, es. 585,00', 1);
  try { await cassaSet(cxSel, { contati: val }); tic(true); toast('Contanti salvati'); } catch (x) { toast('Non salvato', 1); }
});
