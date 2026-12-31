/* ALP HUB · conti della giornata, fatture emesse con foto, maschera "Incasso pranzo" */
'use strict';
/* ---------- CONTI DELLA GIORNATA ----------
   Copia uguale in script/Sync.gs (contiGiorno). auto = report Z-Menù e SumUp (o null), mio = cassa/<giorno>, pr = pranzo/<giorno>, fatt = fatture emesse del giorno.
   Vale il numero automatico, tranne dove Andrea o Meris hanno scelto "Tengo il mio" o l'automatico non c'è. */
const CONTI_VOCI = ['incasso', 'bancomat', 'sumup', 'deliveroo', 'nonRiscossi', 'fatture'];
function contiGiorno(giorno, auto, mio, pr, fatt) {
  const r2 = function (x) { return Math.round((x + Number.EPSILON) * 100) / 100; }, num = function (x) { return typeof x === 'number' && !isNaN(x) ? x : null; };
  const som = function (l) { return r2((l || []).reduce(function (a, x) { return a + (Number(x.e) || 0); }, 0)); };
  mio = mio || {}; fatt = fatt || [];
  const domenica = new Date(giorno + 'T12:00:00Z').getUTCDay() === 0, delGiorno = fatt.filter(function (f) { return f.tipo !== 'fineMese'; });
  const nr = (pr && pr.nr || []).concat(mio.nrSera || []);
  const m = { incasso: num(mio.incasso), bancomat: num(mio.bancomat), sumup: num(mio.sumup), deliveroo: num(mio.deliveroo), nonRiscossi: mio.salvata ? som(nr) : null, fatture: mio.salvata ? som(delGiorno) : null };
  const p = pr ? { incasso: num(pr.incasso) || 0, bancomat: num(pr.bancomat) || 0, sumup: num(pr.sumup) || 0, deliveroo: num(pr.deliveroo) || 0, nonRiscossi: som(pr.nr), fatture: som(delGiorno.filter(function (f) { return f.turno === 'pranzo'; })) } : null;
  const o = { m: m, p: p, v: {}, cena: {}, diff: [], aperte: 0, nr: nr, domenica: domenica, mancaPranzo: !pr && !domenica, avvisi: [] }, scelte = mio.scelte || {};
  CONTI_VOCI.forEach(function (k) {
    const a = auto ? num(auto[k]) : null, x = m[k];
    o.v[k] = x != null && (a == null || scelte[k] === 'mio') ? x : a;
    if (a != null && x != null) { const d = r2(x - a), da = Math.abs(d) > 0.004; o.diff.push({ k: k, mio: x, auto: a, d: d, scelta: scelte[k] || '' }); if (da && !scelte[k]) o.aperte++; }
  });
  o.uscPranzo = pr ? som(pr.uscite) : 0; o.uscSera = som(mio.uscite); o.uscite = r2(o.uscPranzo + o.uscSera);
  o.fineMese = som(fatt.filter(function (f) { return f.tipo === 'fineMese'; }));
  const netto = function (x, u) { return r2((x.incasso || 0) - (x.bancomat || 0) - (x.sumup || 0) - (x.deliveroo || 0) - (x.nonRiscossi || 0) - u); };
  o.nettoPranzo = p ? netto(p, o.uscPranzo) : null;
  o.attesi = o.v.incasso == null ? null : netto(o.v, o.uscite);
  if (!o.mancaPranzo && o.v.incasso != null) CONTI_VOCI.forEach(function (k) { o.cena[k] = r2((o.v[k] || 0) - (p ? p[k] : 0)); });
  const cs = [num(mio.dx), num(mio.sx), num(mio.k1)]; o.casse = cs.every(function (x) { return x == null; }) ? null : r2(cs.reduce(function (a, x) { return a + (x || 0); }, 0));
  o.diffCasse = o.casse == null || o.v.incasso == null ? null : r2(o.casse - (o.v.incasso - (o.v.fatture || 0)));
  o.diffContanti = num(mio.contati) == null || o.attesi == null ? null : r2(mio.contati - o.attesi);
  // incongruenze del pranzo
  const NOMI = { incasso: 'incasso', bancomat: 'bancomat', sumup: 'SumUp', deliveroo: 'Deliveroo', nonRiscossi: 'non riscossi', fatture: 'fatture' };
  if (p && o.nettoPranzo < -0.004) o.avvisi.push('Pranzo: i contanti vengono sotto zero, un importo è sbagliato');
  const rA = pr ? num(pr.riderAtteso) : null, rV = pr ? num(pr.rider) : null, it = function (x) { return x.toFixed(2).replace('.', ',') + ' €'; };      // contanti del rider: attesi dalle consegne, versati scritti dal cassiere
  if (rA != null && rV != null && Math.abs(rV - rA) > 0.004) o.avvisi.push('Rider: versati ' + it(rV) + ' invece di ' + it(rA));
  if (rA > 0 && rV == null) o.avvisi.push('Rider: non è scritto quanto ha versato, attesi ' + it(rA));
  if (p && auto) CONTI_VOCI.forEach(function (k) { if (num(auto[k]) != null && p[k] - auto[k] > 0.004) o.avvisi.push('Pranzo: ' + NOMI[k] + ' più alto del totale del giorno'); });
  const visti = {}; fatt.forEach(function (f) { const n = String(f.n || '').trim(); if (!n) return; if (visti[n]) o.avvisi.push('Fattura ' + n + ' caricata due volte'); visti[n] = 1; });
  const nz = auto && String(auto.fattureNum || '').match(/^(\d+)(?:\D+(\d+))?$/);
  if (nz && Number(auto.fattureN) > 0) { const manca = []; for (let i = Number(nz[1]); i <= Number(nz[2] || nz[1]) && manca.length < 20; i++) if (!visti[i]) manca.push(i); if (manca.length) o.avvisi.push((manca.length === 1 ? 'Manca la foto della fattura ' : 'Mancano le foto delle fatture ') + manca.join(', ')); }
  return o;
}
const DA_2027 = '2027-01-01';                 // da questo giorno si scrive tutto dall'app
const euro = x => x == null || isNaN(x) ? '—' : Number(x).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' }) + ' €';
const importo = t => { const x = String(t == null ? '' : t).replace(/\s|€/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'); return x === '' || !/^\d+(\.\d+)?$/.test(x) ? null : Math.round(Number(x) * 100) / 100; };
const perCampo = x => x == null ? '' : Number(x).toFixed(2).replace('.', ',');

/* ---------- FATTURE EMESSE: foto obbligatoria, l'app prova a leggere numero, cliente e totale ----------
   fattureEmesse/<id> = { data, turno, tipo: 'giorno'|'fineMese', n, c, e, chi, agg }   ·   fotoFatture/<id> = { data, nome, img }   (lo script copia la foto su Drive) */
let fattEm = {}, fdg = null;                  // fatture emesse in ascolto; finestra aperta
const fattDel = g => Object.values(fattEm).filter(f => f.data === g).sort((a, b) => a.agg - b.agg);
const rigaFatt = (f, togli) => `<div class="li"><button data-ffoto="${f.id}" style="flex:1;min-width:0;border:none;background:none;text-align:left;padding:8px 0;color:var(--ink)"><b style="color:#4a7a00" aria-label="Foto caricata">✓</b> <b>Fattura ${esc(f.n)}</b> · ${esc(f.c)}${togli === 't' ? `<br><span class="s12 mut">${f.turno === 'pranzo' ? 'pranzo' : 'sera'} · ${esc(String(f.chi || '').split(' ')[0])} · tocca per vedere la foto</span>` : ''}</button><b style="white-space:nowrap">${euro(f.e)}</b>${togli ? `<button data-fx="${f.id}" aria-label="Togli la fattura ${esc(f.n)}" style="border:none;background:none;width:44px;height:44px;color:var(--muted)">✕</button>` : ''}</div>`;
function apriFattura(data, turno, tipo) {
  if (data < DA_2027) return toast('Si parte il 1° gennaio: per ora non si salva', 1);
  fdg = { data, turno, tipo, id: data + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), img: null, k: 0 };
  const o = document.createElement('div'); o.id = 'fdg'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Aggiungi fattura');
  o.style.cssText = 'position:fixed;inset:0;z-index:30;background:rgba(31,26,23,.55);display:flex;align-items:flex-end;justify-content:center';
  const nr = tipo === 'nr';      // non riscosso: foto dello scontrino, senza numero; finisce nell'elenco del pranzo
  o.innerHTML = `<div style="background:var(--bg);border-radius:24px 24px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom));width:100%;max-width:480px;max-height:92vh;overflow:auto;display:flex;flex-direction:column;gap:12px">
    <div class="row sp"><h2>${nr ? 'Non riscosso' : tipo === 'fineMese' ? 'Fattura di fine mese' : 'Fattura'}</h2><button class="btn g" style="height:44px;background:#fff" id="fefChiudi">Annulla</button></div>
    <img id="fefImg" class="hide" alt="Foto ${nr ? 'dello scontrino' : 'della fattura'}" style="width:100%;max-height:34vh;object-fit:contain;border-radius:16px;background:#fff">
    <button class="btn k" id="fefFoto">📷 Fai la foto</button><input type="file" id="fefCam" accept="image/*" capture="environment" class="hide">
    <div id="fefDati" class="hide" style="flex-direction:column;gap:10px"><span class="s13 b8 mut" id="fefStato"></span>
      <div class="row" style="gap:8px;align-items:flex-end"><label class="${nr ? 'hide' : ''}" style="flex:0 0 40%">Numero<input id="fefN" inputmode="numeric" autocomplete="off"></label><label style="flex:1;min-width:0">Totale<input id="fefE" inputmode="decimal" autocomplete="off" placeholder="0,00"></label></div>
      <label>Cliente<input id="fefC" autocomplete="off" maxlength="80" ${nr ? 'list="fefL"' : ''}></label>${nr ? `<datalist id="fefL">${pranzoClienti.map(n => `<option value="${esc(n)}">`).join('')}</datalist>` : ''}<button class="btn" id="fefOk">${nr ? 'Aggiungi il non riscosso' : 'Carica la fattura'}</button></div></div>`;
  document.body.appendChild(o); $('#fefFoto').focus();
  const chiudi = () => { fdg = null; o.remove(); }; $('#fefChiudi').onclick = chiudi;
  $('#fefFoto').onclick = () => $('#fefCam').click();
  $('#fefCam').onchange = async () => {
    const f = $('#fefCam').files[0], w = fdg; if (!f || !w) return; const k = ++w.k;
    try { w.img = await comprimi(f); if (w.img.length > 880000) throw 0; } catch (e) { w.img = null; return toast('Foto non riuscita: riprova', 1); }
    $('#fefImg').src = w.img; $('#fefImg').classList.remove('hide'); $('#fefFoto').textContent = '📷 Rifai la foto'; $('#fefFoto').className = 'btn g'; $('#fefFoto').style.background = '#fff';
    $('#fefDati').classList.remove('hide'); $('#fefDati').style.display = 'flex'; $('#fefStato').textContent = nr ? 'Leggo lo scontrino…' : 'Leggo la fattura…';
    try {
      if (!SEG) { const d = await F.fs.getDoc(F.fs.doc(F.db, 'segreti', 'app')); SEG = d.exists() ? d.data() : {}; }
      const r = await ALP.leggiFoto(w.img, nr ? 'nonRiscosso' : 'fattura', SEG.gemini, SEG.modello); if (fdg !== w || w.k !== k) return;
      const metti = (id, v) => { if (v !== '' && v != null && !$(id).value.trim()) $(id).value = v; }, t = Number(String(r.totale).replace(',', '.'));
      metti('#fefN', String(r.numero || '').replace(/\D.*$/, '')); metti('#fefC', String(r.cliente || '').slice(0, 80)); if (r.totale !== '' && t > 0) metti('#fefE', perCampo(t));
      $('#fefStato').textContent = nr ? 'Controlla totale e cliente' : 'Controlla numero, totale e cliente';
    } catch (e) { if (fdg === w && w.k === k) $('#fefStato').textContent = nr ? 'Non riesco a leggerlo: scrivi tu totale e cliente' : 'Non riesco a leggerla: scrivi tu numero, totale e cliente'; }
  };
  $('#fefOk').onclick = async () => {
    const w = fdg, n = $('#fefN').value.trim(), e = importo($('#fefE').value); let c = $('#fefC').value.trim();
    if (!w.img) return toast('Prima fai la foto', 1); if (!nr && !/^\d{1,6}$/.test(n)) return toast('Scrivi il numero della fattura', 1); if (!e) return toast('Scrivi il totale, es. 18,30', 1); if (!c) return toast('Scrivi il cliente', 1);
    const doppia = !nr && Object.values(fattEm).find(f => f.n === n && f.data.slice(0, 4) === w.data.slice(0, 4)); if (doppia) return toast('La fattura ' + n + ' è già caricata', 1);
    $('#fefOk').disabled = true; $('#fefOk').textContent = 'Carico…'; const ora = Date.now();
    if (fattEm[w.id]) { chiudi(); return toast('✓ Fattura caricata correttamente'); }
    try {                                    // prima la foto, poi la fattura: le regole non accettano una fattura senza foto
      await entro(F.fs.setDoc(F.fs.doc(F.db, 'fotoFatture', w.id), { data: w.data, nome: me.nome, img: w.img }));
      if (nr) { c = pranzoClienti.find(x => x.toLowerCase() === c.toLowerCase()) || c; const z = prendiBozza(); if (z.g !== w.data) throw new Error('giorno cambiato'); z.nr.push({ c, e, f: w.id }); tieniBozza(); tic(true); chiudi(); renderPranzo(); return toast('✓ Non riscosso aggiunto'); }
      await entro(F.fs.setDoc(F.fs.doc(F.db, 'fattureEmesse', w.id), { data: w.data, turno: w.turno, tipo: w.tipo, n, c, e, chi: me.nome, agg: ora }));
      tic(true); chiudi(); toast('✓ Fattura caricata correttamente');
    } catch (x) { console.log(x); if (fdg === w) { $('#fefOk').disabled = false; $('#fefOk').textContent = 'Riprova'; } toast((nr ? 'Non riscosso non caricato' : 'Fattura non caricata') + ': controlla la rete e riprova', 1); }
  };
}
/** Senza rete Firestore aspetta all'infinito: dopo 20 secondi si avvisa. */
const entro = p => Promise.race([p, new Promise((_, ko) => setTimeout(() => ko(new Error('rete')), 20000))]);
async function vediFoto(id, titolo) {
  const f = fattEm[id]; let img = '';
  try { const d = await F.fs.getDoc(F.fs.doc(F.db, 'fotoFatture', id)); if (d.exists()) img = d.data().img; } catch (e) {}
  if (!/^data:image\//.test(img)) return toast('Foto non disponibile ora', 1);
  const o = document.createElement('div'); o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Foto della fattura'); o.style.cssText = 'position:fixed;inset:0;z-index:31;background:rgba(0,0,0,.88);display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;padding:16px';
  o.innerHTML = `<b style="color:#fff">${esc(titolo || (f ? 'Fattura ' + f.n + ' · ' + f.c + ' · ' + euro(f.e) : 'Fattura'))}</b><img src="${img}" alt="Foto della fattura" style="max-width:100%;max-height:78vh;border-radius:12px"><button class="btn" >Chiudi</button>`;
  o.querySelector('button').onclick = () => o.remove(); document.body.appendChild(o);
}
document.addEventListener('click', async e => {
  const v = e.target.closest('[data-ffoto]'); if (v) return vediFoto(v.dataset.ffoto, v.dataset.ft);
  const n = e.target.closest('[data-fnuova]'); if (n) return apriFattura(n.dataset.g, n.dataset.turno, n.dataset.fnuova);
  const x = e.target.closest('[data-fx]'); if (!x || !F) return;
  const f = fattEm[x.dataset.fx]; if (!f || !confirm('Tolgo la fattura ' + f.n + ' di ' + f.c + '?')) return;
  try { await entro(F.fs.deleteDoc(F.fs.doc(F.db, 'fattureEmesse', f.id))); await F.fs.deleteDoc(F.fs.doc(F.db, 'fotoFatture', f.id)).catch(() => {}); } catch (err) { toast('Non tolta: riprova', 1); }
});

/* ---------- RIGHE LIBERE (non riscossi e uscite): usate dal pranzo e dalle Chiusure ---------- */
const rigaVoce = (t, e, attr) => `<div class="li"><span class="b8" style="min-width:0;overflow-wrap:anywhere">${esc(t)}</span><span class="row" style="gap:2px"><b style="white-space:nowrap">${euro(e)}</b>${attr ? `<button ${attr} aria-label="Togli ${esc(t)}" style="border:none;background:none;width:44px;height:44px;color:var(--muted)">✕</button>` : ''}</span></div>`;
/** Non riscosso: con la foto dello scontrino si tocca per vederla; quelli senza foto (scritti nelle Chiusure) restano una riga semplice. */
const rigaNr = (x, attr, poi) => !x.f ? rigaVoce(x.c + (poi || ''), x.e, attr) : `<div class="li"><button data-ffoto="${esc(x.f)}" data-ft="${esc('Non riscosso · ' + x.c + ' · ' + euro(x.e))}" style="flex:1;min-width:0;border:none;background:none;text-align:left;padding:8px 0;color:var(--ink);overflow-wrap:anywhere"><b style="color:#4a7a00" aria-label="Foto caricata">✓</b> <b>${esc(x.c + (poi || ''))}</b></button><b style="white-space:nowrap">${euro(x.e)}</b>${attr ? `<button ${attr} aria-label="Togli ${esc(x.c)}" style="border:none;background:none;width:44px;height:44px;color:var(--muted)">✕</button>` : ''}</div>`;
const nuovaVoce = (id, testo, elenco, bottone) => `<div class="row" style="gap:8px;align-items:flex-end"><label style="flex:1;min-width:0">${testo}<input id="${id}T" autocomplete="off" maxlength="80" ${elenco ? `list="${id}L"` : ''}></label><label style="flex:0 0 92px">Importo<input id="${id}E" inputmode="decimal" autocomplete="off" placeholder="0,00"></label></div>${elenco ? `<datalist id="${id}L">${elenco.map(n => `<option value="${esc(n)}">`).join('')}</datalist>` : ''}<button class="btn g" style="height:46px" id="${id}B">+ ${bottone}</button>`;
/** Legge una riga nuova; null = manca qualcosa (già avvisato). Il nome cliente si riscrive come nell'elenco. */
function prendiVoce(id, elenco, cosa) {
  let t = $('#' + id + 'T').value.trim(); const e = importo($('#' + id + 'E').value);
  if (!t) { toast('Scrivi ' + cosa, 1); return null; } if (!e) { toast('Scrivi l\'importo, es. 9,90', 1); return null; }
  t = (elenco || []).find(n => n.toLowerCase() === t.toLowerCase()) || t; return { t, e };
}

/* ---------- INCASSO PRANZO (blocco "cassaS"): una volta salvato lo cambiano solo Andrea e Meris ---------- */
let pranzoOggi = null, pranzoAttesa = false, pranzoLetto = false, pranzoClienti = [], pranzoFondo = null, pranzoRider = null, bozza = null, prMod = '', prSospeso = false;
/** Giorno della maschera: oggi per i cassieri, quello scelto in Chiusure quando Andrea o Meris correggono. */
const prG = () => prMod && puo('cassa') ? prMod : oggi();
const scrivendo = s => { const a = document.activeElement; return !!a && a.matches('input,textarea') && $(s).contains(a); };
/** Dati nuovi dal database: se qualcuno sta scrivendo si aspetta che esca dalla casella. */
const aggPranzo = () => { if (scrivendo('#v-pranzo')) prSospeso = true; else renderPranzo(); };
const BZ = ['incasso', 'bancomat', 'sumup', 'deliveroo'], chiaveBozza = () => 'hub_pranzo_' + prG() + '_' + me.nome;
function prendiBozza() {
  const g = prG(); if (bozza && bozza.g === g) return bozza;
  if (prMod && puo('cassa')) { const p = pranzi[g] || {}; bozza = { g, nr: (p.nr || []).slice(), uscite: (p.uscite || []).slice(), note: p.note || '' }; BZ.concat('rider').forEach(k => { bozza[k] = perCampo(p[k]); }); return bozza; }
  try { bozza = JSON.parse(localStorage.getItem(chiaveBozza())); } catch (e) { bozza = null; }
  return bozza = Object.assign({ g, nr: [], uscite: [], note: '' }, bozza && bozza.g === g ? bozza : {});
}
function tieniBozza() { if (!prMod) try { localStorage.setItem(chiaveBozza(), JSON.stringify(bozza)); } catch (e) {} }
/** I numeri scritti nella maschera, pronti per i conti e per il salvataggio. */
function pranzoScritto() { const b = prendiBozza(), o = { nr: b.nr, uscite: b.uscite, note: String(b.note || '').trim() }; BZ.concat('rider').forEach(k => { o[k] = importo(b[k]); }); return o; }       // rider = contanti versati dal rider nel cassettone: solo controllo, sono già dentro l'incasso
/** Contanti che il rider deve versare: consegne del pranzo pagate in contanti (le calcola lo script, pranzo/_rider). Correggendo vale quello salvato. */
const riderAtteso = () => { const g = prG(); if (prMod && puo('cassa') && pranzi[g]) return pranzi[g].riderAtteso == null ? null : pranzi[g].riderAtteso; return pranzoRider && pranzoRider.giorno === g && (pranzoRider.voci || []).length ? pranzoRider.tot : null; };
const fondoTesto = n => pranzoFondo == null ? 'oltre al fondo fisso' : 'oltre ai ' + euro(pranzoFondo) + ' di fondo' + (n == null ? '' : ' · in tutto ' + euro(n + pranzoFondo));
function contaPranzo() {
  if (!$('#prRd')) return; const o = pranzoScritto(), c = contiGiorno(prG(), null, null, o, fattDel(prG()));
  if ($('#prNetto')) {      // i contanti del cassettone li vedono solo Andrea e Meris
  $('#prNetto').textContent = o.incasso == null ? '—' : euro(c.nettoPranzo); $('#prNetto').style.color = o.incasso != null && c.nettoPranzo < 0 ? 'var(--rosso)' : '';
  $('#prFondo').textContent = fondoTesto(o.incasso == null ? null : c.nettoPranzo); }
  const a = riderAtteso(), d = a != null && o.rider != null ? Math.round((o.rider - a) * 100) / 100 : null;
  $('#prRd').textContent = d == null ? '' : Math.abs(d) < 0.005 ? '✓ Giusto' : (d > 0 ? 'Ci sono ' + euro(d) + ' in più' : 'Mancano ' + euro(-d)); $('#prRd').style.color = d != null && Math.abs(d) > 0.004 ? 'var(--rosso)' : '#4a7a00';
}
function renderPranzo() {
  const b = $('#pranzoBtn'); if (!b || !me) return;
  $('#pranzoSub').textContent = pranzoOggi ? '✓ salvato' : 'incasso, non riscossi, fatture, uscite';
  if (!$('#v-pranzo').classList.contains('on')) return; const w = $('#prW'), g = prG(), ff = fattDel(g).filter(f => f.turno === 'pranzo'), d = new Date(g + 'T12:00'), corregge = !!prMod && puo('cassa');
  $('#prGiorno').textContent = GGL[d.getDay()] + ' ' + d.getDate() + ' ' + MESI[d.getMonth()] + ' · ' + me.nome.split(' ')[0];
  if (!corregge && !pranzoLetto) { w.innerHTML = '<div class="card"><span class="mut">Un momento…</span></div>'; return; }
  if (!corregge && d.getDay() === 0) { w.innerHTML = '<div class="card"><h2>A pranzo siamo chiusi</h2><span class="mut">La domenica non c\'è niente da scrivere.</span></div>'; return; }
  const blocco = (t, l, dentro) => `<div class="card"><div class="row sp"><h2>${t}</h2><span class="s13 b8 mut">${l.length ? euro(l.reduce((a, x) => a + x.e, 0)) : 'nessuno'}</span></div>${dentro}</div>`;
  if (!corregge && pranzoOggi) {
    const p = pranzoOggi, c = contiGiorno(g, null, null, p, ff), N = { incasso: 'Incasso pranzo', bancomat: 'Bancomat', sumup: 'SumUp', deliveroo: 'Deliveroo / bonifico' };
    w.innerHTML = `<div class="card" style="background:var(--lime2)"><h2>${pranzoAttesa ? 'Aspetto la rete' : '✓ Pranzo salvato'}</h2><span class="s13">${pranzoAttesa ? 'Il pranzo parte appena torna la connessione: tieni aperta l\'app.' : puo('cassa') ? 'Scritto da ' + esc(String(pranzoOggi.chi || '').split(' ')[0]) + '.' : 'Non si può più cambiare. Se c\'è un errore dillo ad Andrea o Meris.'}</span>${puo('cassa') ? '<button class="btn g" style="background:#fff" id="prCorr">Correggi il pranzo</button>' : ''}</div>
      <div class="card">${BZ.map(k => `<div class="li"><span>${N[k]}</span><b>${euro(p[k])}</b></div>`).join('')}${[['Non riscossi', c.p.nonRiscossi], ['Fatture', c.p.fatture], ['Fatture fine mese', c.fineMese], ['Contanti versati dal rider', p.rider], ['Uscite', c.uscPranzo]].map(x => `<div class="li"><span>${x[0]}</span><b>${euro(x[1])}</b></div>`).join('')}${puo('cassa') ? `<div class="li"><span class="b8">Contanti nel cassettone<br><span class="s12 mut">${fondoTesto(c.nettoPranzo)}</span></span><b style="white-space:nowrap">${euro(c.nettoPranzo)}</b></div>` : ''}${p.note ? `<div style="padding-top:8px"><span class="s13 mut">Nota</span><br><span style="overflow-wrap:anywhere">${esc(p.note)}</span></div>` : ''}</div>`;
    return;
  }
  const z = prendiBozza(), campo = (k, t) => `<label>${t}<input data-pr="${k}" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${esc(z[k] || '')}"></label>`;
  const f1 = ff.filter(f => f.tipo !== 'fineMese'), f2 = ff.filter(f => f.tipo === 'fineMese');
  w.innerHTML = `${g < DA_2027 ? '<div class="card" style="background:var(--lime2)"><h2>Si parte il 1° gennaio</h2><span class="s13">Per ora puoi guardare e provare a scrivere: non si salva niente.</span></div>' : ''}<div class="card"><h2>Dati del pranzo</h2><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">${campo('incasso', 'Incasso pranzo')}${campo('bancomat', 'Bancomat')}${campo('sumup', 'SumUp')}${campo('deliveroo', 'Deliveroo / bonifico')}</div></div>
    ${blocco('Non riscossi', z.nr, z.nr.map((x, i) => rigaNr(x, `data-prx="nr${i}"`)).join('') + `<button class="btn g" style="height:46px" data-fnuova="nr" data-g="${g}" data-turno="pranzo">+ Aggiungi non riscosso</button>`)}
    ${blocco('Fatture', f1, f1.map(f => rigaFatt(f, true)).join('') + `<button class="btn g" style="height:46px" data-fnuova="giorno" data-g="${g}" data-turno="pranzo">+ Aggiungi fattura</button>`)}
    ${blocco('Fatture fine mese', f2, f2.map(f => rigaFatt(f, true)).join('') + `<button class="btn g" style="height:46px" data-fnuova="fineMese" data-g="${g}" data-turno="pranzo">+ Aggiungi fattura di fine mese</button>`)}
    <div class="card"><h2>Contanti del rider</h2><div class="row sp"><span class="b8">Contanti che dovresti avere dal rider</span><b style="font-size:18px;white-space:nowrap">${euro(riderAtteso())}</b></div><span class="s12 mut">${riderAtteso() == null ? 'Nessuna consegna in contanti segnata finora nell\'app dei rider.' : corregge ? 'Dalle consegne segnate nell\'app dei rider, senza il suo fondo.' : (pranzoRider.voci || []).map(x => esc(x.n) + ' ' + euro(x.e)).join(', ') + ' · senza il suo fondo · aggiornato alle ' + new Date(pranzoRider.ora).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}</span>${campo('rider', 'Versati dal rider nel cassettone')}<span class="s13 b8" id="prRd" role="status"></span></div>
    ${blocco('Uscite', z.uscite, z.uscite.map((x, i) => rigaVoce(x.t, x.e, `data-prx="us${i}"`)).join('') + nuovaVoce('prU', 'Cosa', null, 'Aggiungi uscita'))}
    <div class="card"><h2>Nota</h2><label>Qualcosa da segnalare, se serve<textarea data-pr="note" maxlength="300" rows="3">${esc(z.note || '')}</textarea></label></div>
    ${puo('cassa') ? `<div class="card"><div class="row sp"><span class="b8">Contanti che dovresti avere nel cassettone</span><b style="font-size:20px;white-space:nowrap" id="prNetto"></b></div><span class="s13 b8" id="prFondo"></span><span class="s12 mut">Lo calcola l'app, non si può modificare.</span></div>` : ''}
    <button class="btn" id="prSalva">Salva il pranzo</button>${corregge ? '<button class="btn g" style="background:#fff" data-go="cassa">Torna alle Chiusure</button>' : `<span class="s12 mut" style="padding:0 6px">${puo('cassa') ? 'Dopo il salvataggio lo correggono solo Andrea e Meris.' : 'Dopo il salvataggio non si può più cambiare.'}</span>`}`;
  contaPranzo();
}
$('#v-pranzo').addEventListener('input', e => { const k = e.target.dataset.pr; if (!k) return; prendiBozza()[k] = e.target.value; tieniBozza(); contaPranzo(); });
$('#v-pranzo').addEventListener('click', async e => {
  const z = prendiBozza(), x = e.target.closest('[data-prx]');
  if (x) { const s = x.dataset.prx, t = s.slice(0, 2) === 'nr' ? z.nr[Number(s.slice(2))] : null; if (t && !confirm('Tolgo il non riscosso di ' + t.c + '?')) return;
    if (t && t.f && F && !prMod) F.fs.deleteDoc(F.fs.doc(F.db, 'fotoFatture', t.f)).catch(() => {}); (s.slice(0, 2) === 'nr' ? z.nr : z.uscite).splice(Number(s.slice(2)), 1); tieniBozza(); return renderPranzo(); }
  if (e.target.closest('#prUB')) { const r = prendiVoce('prU', null, 'cosa è stato pagato'); if (r) { z.uscite.push(r); tieniBozza(); renderPranzo(); } return; }
  if (e.target.closest('#prCorr')) { prMod = oggi(); bozza = null; return renderPranzo(); }
  const s = e.target.closest('#prSalva'); if (!s || !F) return; if (prG() < DA_2027) return toast('Si parte il 1° gennaio: per ora non si salva', 1);
  if ($('#prUT').value.trim() || $('#prUE').value.trim()) return toast('C\'è un\'uscita scritta ma non aggiunta', 1);
  const o = pranzoScritto(), sbagliato = BZ.concat('rider').find(k => o[k] == null && String(z[k] || '').trim()); if (sbagliato) return toast('Controlla gli importi: si scrivono così, 604,46', 1);
  if (o.incasso == null) return toast('Scrivi l\'incasso del pranzo', 1);
  BZ.forEach(k => { if (o[k] == null) o[k] = 0; }); o.riderAtteso = riderAtteso(); const g = prG(), corregge = !!prMod && puo('cassa'), c = contiGiorno(g, null, null, o, fattDel(g));
  if (!confirm('Salvo il pranzo?\n\nIncasso ' + euro(o.incasso) + '\nBancomat ' + euro(o.bancomat) + '\nSumUp ' + euro(o.sumup) + '\nDeliveroo ' + euro(o.deliveroo) + '\nNon riscossi ' + euro(c.p.nonRiscossi) + '\nFatture ' + euro(c.p.fatture) + '\nVersati dal rider ' + (o.rider == null ? 'non scritto' : euro(o.rider)) + (o.riderAtteso == null ? '' : ' (attesi ' + euro(o.riderAtteso) + ')') + '\nUscite ' + euro(c.uscPranzo) + (puo('cassa') ? '\nContanti nel cassettone ' + euro(c.nettoPranzo) + ', ' + fondoTesto(null) : '') + (c.nettoPranzo < 0 ? '\n\nATTENZIONE: gli importi non tornano, controllali.' : '') + (corregge || puo('cassa') ? '' : '\n\nDopo non si può più cambiare.'))) return;
  s.disabled = true; s.textContent = 'Salvo…';
  try { await entro(F.fs.setDoc(F.fs.doc(F.db, 'pranzo', g), Object.assign(o, { data: g, chi: corregge && pranzi[g] ? pranzi[g].chi : me.nome, agg: Date.now() }, corregge ? { corr: me.nome } : {}))); tic(true); toast('✓ Pranzo salvato'); try { localStorage.removeItem(chiaveBozza()); } catch (x) {} bozza = null; if (corregge) vai('cassa'); else renderPranzo(); scrollTo(0, 0); }
  catch (x) { console.log(x); if (x.message === 'rete') { bozza = null; renderPranzo(); return toast('Rete lenta: il pranzo parte appena torna la connessione', 1); } s.disabled = false; s.textContent = 'Salva il pranzo'; toast('Non salvato: riprova', 1); }
});
$('#v-pranzo').addEventListener('focusout', () => setTimeout(() => { if (prSospeso && !scrivendo('#v-pranzo')) { prSospeso = false; renderPranzo(); } }, 400));
/** Fondo del cassettone (pranzo/_clienti) e contanti attesi dal rider (pranzo/_rider): li scrive lo script. */
function ascoltaPranzo(on, fs, db) {
  on(fs.doc(db, 'pranzo', '_clienti'), d => { pranzoFondo = d.exists() && typeof d.data().fondo === 'number' ? d.data().fondo : null; aggPranzo(); });
  on(fs.doc(db, 'pranzo', '_rider'), d => { pranzoRider = d.exists() ? d.data() : null; aggPranzo(); });
}
