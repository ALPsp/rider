/* ALP HUB · nuovo ordine, arrivo merce, prezzi fornitori */
'use strict';
/* ---------- FORNITORI: nuovo ordine e arrivo merce ---------- */
const FORN = LOCALE.fornitori;
let ordAperti = {}, ordTutti = {}, mz = { modo: 'arrivo' };
const nomeF = id => (FORN.find(f => f[0] === id) || [id, id])[1];
async function fotoDati(f, lato) {
  const img = await createImageBitmap(f), k = Math.min(1, lato / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  let q = 0.7, d = c.toDataURL('image/jpeg', q); while (d.length > 850000 && q > 0.3) { q -= 0.1; d = c.toDataURL('image/jpeg', q); }
  return d;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-mz]'); if (!b || !puo(b.dataset.mz === 'arrivo' ? 'arr' : 'ord')) return; mz = { modo: b.dataset.mz }; apriMerce(); });
function apriMerce() {
  vai('merce'); $('#titolo').textContent = mz.modo === 'arrivo' ? 'Arrivo merce' : 'Nuovo ordine';
  $('#mzForn').classList.remove('hide'); $('#mzLista').classList.add('hide');
  $('#mzFornT').textContent = mz.modo === 'arrivo' ? 'Chi è arrivato?' : 'A chi fai l\'ordine?';
  disegnaForn();
}
function disegnaForn() {
  if (!$('#v-merce').classList.contains('on')) return;
  $('#mzFornL').innerHTML = FORN.map(([id, n]) => {
    const ap = Object.values(ordAperti).filter(o => o.fornitore === id && o.stato === 'inviato').sort((a, b) => b.creato - a.creato)[0];
    const sub = mz.modo === 'arrivo' ? (ap ? 'ordine del ' + dataIt(ap.data) + ' · ' + (ap.righe || []).length + ' righe' : 'nessun ordine aperto') : '';
    return `<button data-mzf="${id}" style="border:${ap && mz.modo === 'arrivo' ? '2px solid var(--rosso)' : '1px solid var(--line)'};border-radius:16px;background:#fff;padding:12px;text-align:left;display:flex;flex-direction:column;gap:2px;min-height:58px"><b>${esc(n)}</b><span class="s12 mut">${esc(sub)}</span></button>`;
  }).join('');
}
$('#mzFornL').onclick = async e => {
  const b = e.target.closest('[data-mzf]'); if (!b || !F) return;
  mz.f = b.dataset.mzf; mz.q = {}; mz.casa = {}; mz.tocc = {}; mz.extra = []; mz.bolla = null; mz.bl = null; mz.mano = false; letN++; $('#mzBollaTxt').textContent = '📷 Fotografa la bolla'; $('#mzNota').value = ''; $('#mzSegn').value = '';
  mz.ord = mz.modo === 'arrivo' ? Object.values(ordAperti).filter(o => o.fornitore === mz.f && o.stato === 'inviato').sort((a, b) => b.creato - a.creato)[0] || null : null;
  {
    try { const d = await F.fs.getDoc(F.fs.doc(F.db, 'catalogoOrdini', mz.f)); mz.cat = d.exists() ? (d.data().righe || []) : []; } catch (x) { mz.cat = []; }
    if (!mz.cat.length) toast('Nessun articolo in elenco per questo fornitore', 1);
  }
  if (mz.ord) (mz.ord.righe || []).forEach(r => { mz.q[r.id] = 0; });
  $('#mzForn').classList.add('hide'); $('#mzLista').classList.remove('hide'); disegnaRighe(); scrollTo(0, 0);
};
$('#mzIndietro').onclick = apriMerce;
/* foto della bolla: la legge (Gemini), la mostra la merce che risulta in bolla; i ragazzi spuntano le quantità. Il confronto con l'ordine si fa alla chiusura e va ai titolari */
let SEG = null, letN = 0;
async function leggiBolla(dataUrl) {
  const mia = ++letN, ord = mz.ord, l = mz.cat && mz.cat.length ? mz.cat : ord ? ord.righe || [] : []; if (!window.ALP) return;
  $('#mzBollaTxt').textContent = '⏳ Leggo la bolla…';
  try {
    if (!SEG) { const d = await F.fs.getDoc(F.fs.doc(F.db, 'segreti', 'app')); SEG = d.exists() ? d.data() : {}; }
    const o = await ALP.leggiFoto(dataUrl, 'bolla', SEG.gemini, SEG.modello, l.map(r => r.nome + (r.nf ? ' (in bolla: ' + r.nf + ')' : '')));
    if (mia !== letN || ord !== mz.ord) return;                   // nel frattempo ha cambiato fornitore o rifatto la foto
    const num = x => x === '' || x == null || !isFinite(Number(x)) ? null : Math.round(Number(x) * 100) / 100;
    const bl = (o.righe || []).filter(x => x && x.desc && !/\bCONAI\b/i.test(x.desc)).slice(0, 80).map(x => { const ab = ALP.abbinaBolla(x, l), art = ab.r, q = num(x.q), qn = art ? ALP.quantoNostro(q, x.um, x.desc, art) : { n: null };
      return { d: String(x.desc).slice(0, 70), um: String(x.um || '').slice(0, 12), q, c: q || 0, ok: false, id: art ? art.id : null, n: qn.n, circa: !!qn.circa, sic: ab.sic }; });
    if (!bl.length) throw new Error('vuota');
    mz.bl = bl; disegnaRighe(); tic(true); toast('Bolla letta: ora spunta la merce');
  } catch (e) { if (mia === letN) { mz.mano = true; mz.bl = null; disegnaRighe(); toast('Bolla salvata, ma non riesco a leggerla: spunta a mano', 1); } }
  if (mia === letN) $('#mzBollaTxt').textContent = '✓ Bolla fotografata (tocca per rifarla)';
}
function righeCorrenti() { return mz.ord ? mz.ord.righe || [] : (mz.cat || []).map(r => Object.assign({ q: 0 }, r)); }
/* ---- nuovo ordine, uguale alla vecchia app: si scrive quanto c'è in casa, l'ordine = scorta − in casa; giovedì e venerdì vale la scorta weekend ---- */
const scortaWe = r => { const g = new Date().getDay(); return (g === 4 || g === 5) && r.scortaWe != null; };
const scortaDi = r => scortaWe(r) ? r.scortaWe : r.scorta == null ? null : r.scorta;
const virg = x => String(x).replace('.', ','), numIt = s => { const n = Number(String(s).trim().replace(',', '.')); return isFinite(n) && n > 0 ? n : 0; };
function unita(r, q) {
  const uno = q === 1, u = { 'CARTONE': uno ? 'cartone' : 'cartoni', 'KG': 'kg', 'CASSETTA': uno ? 'cassetta' : 'cassette', 'PACCHETTO': uno ? 'pacchetto' : 'pacchetti', 'BUSTA': uno ? 'busta' : 'buste', 'BUSTA DA 1 KG': uno ? 'busta' : 'buste', 'CARTONCINO': uno ? 'cartoncino' : 'cartoncini' }[String(r.formato).toUpperCase()];
  return !u ? '' : /^CARTON/.test(r.nome) && /^carton/.test(u) ? 'box ' : u + ' ';
}
function disegnaOrdine() {
  const passo = (id, c, v, et) => `<span style="flex:1;display:flex;flex-direction:column;align-items:center;gap:2px"><span class="lab">${et}</span><span class="row" style="gap:4px"><button class="btn g" style="height:40px;width:36px;flex:none;padding:0;font-size:20px" data-o="${c}-" data-id="${id}" aria-label="${et} meno">−</button><input inputmode="decimal" autocomplete="off" data-o="${c}" data-id="${id}" value="${v}" aria-label="${et}" style="width:50px;flex:none;padding:8px 2px;text-align:center;font-size:17px;font-weight:800${c === 'o' ? ';color:var(--rosso)' : ''}"><button class="btn g" style="height:40px;width:36px;flex:none;padding:0;font-size:20px" data-o="${c}+" data-id="${id}" aria-label="${et} più">+</button></span></span>`;
  $('#mzRighe').innerHTML = (mz.cat || []).map(r => { const s = scortaDi(r);
    return `<div data-riga="${r.id}" style="border:2px solid var(--line);border-radius:16px;padding:10px;margin-top:8px;display:flex;flex-direction:column;gap:8px"><span><b>${esc(r.nome)}</b><br><span class="s12 mut">${esc(String(r.formato || '').toLowerCase())}${s == null ? ' · scorta da decidere' : ' · scorta ' + virg(s) + (scortaWe(r) ? ' (weekend)' : '')}</span></span><span class="row" style="gap:6px">${passo(r.id, 'c', '', 'IN CASA')}${passo(r.id, 'o', '0', 'ORDINA')}</span></div>`; }).join('');
  contaOrdine();
}
function contaOrdine() {
  const l = mz.cat || [];
  $('#mzRiepO').textContent = 'Contati ' + l.filter(r => mz.casa[r.id] != null).length + ' su ' + l.length + ' · da ordinare ' + l.filter(r => mz.q[r.id] > 0).length;
  $('#mzPronto').classList.add('hide'); $('#mzPronto').style.display = 'none';
}
function calcolaOrdine(id, campo) {
  const r = (mz.cat || []).find(x => x.id === id), s = scortaDi(r), el = $('#mzRighe').querySelector(`[data-riga="${id}"]`);
  if (!mz.tocc[id] && s != null) mz.q[id] = mz.casa[id] == null ? 0 : Math.max(0, Math.round((s - mz.casa[id]) * 100) / 100);
  if (campo !== 'c') el.querySelector('[data-o="c"]').value = mz.casa[id] == null ? '' : virg(mz.casa[id]);
  if (campo !== 'o') el.querySelector('[data-o="o"]').value = virg(mz.q[id] || 0);
  el.style.borderColor = mz.q[id] > 0 ? 'var(--rosso)' : 'var(--line)'; contaOrdine();
}
$('#mzRighe').addEventListener('click', e => {
  const b = e.target.closest('button[data-o]'); if (!b) return; const id = b.dataset.id, d = b.dataset.o[1] === '+' ? 1 : -1, tondo = x => Math.max(0, Math.round((x + d) * 100) / 100);
  if (b.dataset.o[0] === 'c') { mz.casa[id] = tondo(mz.casa[id] || 0); mz.tocc[id] = false; } else { mz.q[id] = tondo(mz.q[id] || 0); mz.tocc[id] = true; }
  calcolaOrdine(id);
});
$('#mzRighe').addEventListener('input', e => {
  const i = e.target.closest('input[data-o]'); if (!i) return; const id = i.dataset.id;
  if (i.dataset.o === 'c') { if (i.value.trim() && isNaN(Number(i.value.trim().replace(',', '.')))) return; if (i.value.trim()) mz.casa[id] = numIt(i.value); else delete mz.casa[id]; mz.tocc[id] = false; }
  else { mz.q[id] = numIt(i.value); mz.tocc[id] = true; }
  calcolaOrdine(id, i.dataset.o);
});
function righeOrdine() { return (mz.cat || []).filter(r => mz.q[r.id] > 0).map(r => ({ id: r.id, nome: r.nome, formato: r.formato || '', q: mz.q[r.id], casa: mz.casa[r.id] == null ? null : mz.casa[r.id], scorta: scortaDi(r) })); }
function preparaOrdine() {
  const righe = righeOrdine(), manca = (mz.cat || []).filter(r => mz.casa[r.id] == null && !(mz.q[r.id] > 0)).length, nota = $('#mzNota').value.trim();
  if (!righe.length) return toast('Non c\'è niente da ordinare', 1);
  if (manca && !confirm('Non hai contato ' + manca + ' prodotti: non verranno ordinati. Continuo?')) return;
  $('#mzTesto').textContent = nomeF(mz.f) + '\n' + righe.map(r => virg(r.q) + ' ' + unita(r, r.q) + r.nome.toLowerCase()).join('\n') + (nota ? '\n\n' + nota : '');
  $('#mzWa').classList.add('hide'); $('#mzSalva').disabled = false; $('#mzSalva').textContent = '✓ Salva e copia';
  $('#mzPronto').classList.remove('hide'); $('#mzPronto').style.display = 'flex'; $('#mzPronto').scrollIntoView({ behavior: 'smooth' });
}
function copiaTesto(t) {
  const classico = () => { const a = document.createElement('textarea'); a.value = t; a.readOnly = true; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); a.setSelectionRange(0, t.length); let ok = false; try { ok = document.execCommand('copy'); } catch (e) {} a.remove(); return ok; };
  try { return navigator.clipboard.writeText(t).then(() => true, classico); } catch (e) { return Promise.resolve(classico()); }
}
$('#mzRighe').addEventListener('click', e => { if (e.target.id === 'mzMano') { mz.mano = true; disegnaRighe(); } });
$('#mzNota').addEventListener('input', () => { if (mz.modo === 'ordine') contaOrdine(); });
$('#mzSalva').onclick = async () => {
  if (!F) return; const { fs, db } = F, now = Date.now(), t = $('#mzTesto').textContent, righe = righeOrdine();
  $('#mzSalva').disabled = true; $('#mzSalva').textContent = 'Salvo…';
  const copia = copiaTesto(t);                                    // subito, finché il telefono considera valido il tocco
  try {
    const ref = await fs.addDoc(fs.collection(db, 'ordiniFornitori'), { fornitore: mz.f, nomeFornitore: nomeF(mz.f), righe, stato: 'bozza', creatoDa: me.nome, creato: now, data: oggi(), note: $('#mzNota').value.trim(), agg: now });
    await fs.updateDoc(ref, { stato: 'inviato', agg: Date.now() });
  } catch (e) { $('#mzSalva').disabled = false; $('#mzSalva').textContent = '✓ Salva e copia'; return toast('Ordine non salvato: riprova', 1); }
  const ok = await copia; $('#mzSalva').textContent = ok ? '✓ Salvato e copiato' : '✓ Salvato';
  $('#mzWa').href = 'https://wa.me/?text=' + encodeURIComponent(t); $('#mzWa').classList.remove('hide'); $('#mzWa').style.display = 'flex';
  toast(ok ? 'Salvato e copiato: incollalo nel gruppo ORDINI FORNITORI' : 'Ordine salvato: premi "Apri WhatsApp"');
};
/* merce scritta in bolla: una spunta per riga, − e + se la quantità contata è diversa */
function disegnaBolla() {
  $('#mzRighe').innerHTML = mz.bl.map((x, i) => `<div class="task" style="gap:8px"><button class="chk" style="background:${x.ok ? 'var(--lime)' : '#fff'}" data-bt="${i}" aria-label="Spunta">${x.ok ? OK : ''}</button><span style="flex:1;display:flex;flex-direction:column"><b>${esc(x.d)}</b><span class="s12 mut">in bolla: ${x.q == null ? 'quantità non leggibile, contala' : virg(x.q) + ' ' + esc(x.um)}</span>${x.ok && x.q != null && x.c !== x.q ? `<span class="s12 b8" style="color:var(--rosso)">contati ${virg(x.c)}</span>` : ''}</span><span class="row" style="gap:6px;flex:none"><button class="btn g" style="height:38px;width:36px;padding:0" data-bm="${i}" aria-label="meno">−</button><b style="min-width:30px;text-align:center">${virg(x.c)}</b><button class="btn g" style="height:38px;width:36px;padding:0" data-bp="${i}" aria-label="più">+</button></span></div>`).join('')
    + mz.extra.map(x => `<div class="li"><span>➕ ${esc(x.nome)}</span><b>${esc(x.q)}</b></div>`).join('');
}
$('#mzRighe').addEventListener('click', e => {
  const t = e.target.closest('[data-bt],[data-bm],[data-bp]'); if (!t || !mz.bl) return;
  const x = mz.bl[t.dataset.bt || t.dataset.bm || t.dataset.bp];
  if (t.dataset.bt) x.ok = !x.ok; else { x.c = Math.max(0, Math.round((x.c + (t.dataset.bp ? 1 : -1)) * 100) / 100); x.ok = true; }
  tic(); disegnaRighe();
});
/* controllo: contato contro bolla, poi contro l'ordine. arr = quantità arrivate nel nostro formato (senza le righe non confrontabili) */
function controlloBolla() {
  const out = [], arr = {}, dub = {}, circa = {}, extra = [];
  mz.bl.forEach(x => {
    if (x.q != null && x.c !== x.q) out.push(x.d + ': in bolla ' + virg(x.q) + ', contati ' + virg(x.c));
    if (!x.id) { extra.push(x); return; }
    if (x.n == null || !x.sic || !x.q) dub[x.id] = x; else { if (x.circa) circa[x.id] = 1; arr[x.id] = Math.round(((arr[x.id] || 0) + x.n * x.c / x.q) * 100) / 100; }
  });
  if (!mz.ord) return { out: ['Arrivo senza ordine'].concat(out), arr };
  const ord = {}; (mz.ord.righe || []).forEach(r => { ord[r.id] = r;
    if (dub[r.id]) out.push(r.nome + ': ordinati ' + virg(r.q) + ' ' + String(r.formato || '').toLowerCase() + ', in bolla ' + dub[r.id].d + ' ' + virg(dub[r.id].c) + ' ' + dub[r.id].um + ' (da controllare)');
    else if (!arr[r.id]) out.push('MANCA ' + r.nome + ' (ordinati ' + virg(r.q) + ')');
    else if (circa[r.id] && Math.abs(arr[r.id] - r.q) <= r.q * 0.06) arr[r.id] = r.q;                       // merce a peso: entro il 6% va bene
    else if (arr[r.id] < r.q) out.push('MANCA ' + r.nome + ': arrivati ' + virg(arr[r.id]) + ' di ' + virg(r.q));
    else if (arr[r.id] > r.q) out.push('IN PIÙ ' + r.nome + ': arrivati ' + virg(arr[r.id]) + ', ordinati ' + virg(r.q)); });
  mz.bl.forEach(x => { if (x.id && !ord[x.id] && x.c > 0) out.push('NON ORDINATO ' + x.d + ' (' + virg(x.c) + ' ' + x.um + ')'); });
  extra.forEach(x => { if (x.c > 0) out.push('NON ORDINATO o non riconosciuto ' + x.d + ' (' + virg(x.c) + ' ' + x.um + ')'); });
  mz.extra.forEach(x => out.push('NON IN BOLLA ' + x.nome + ' (' + x.q + ')'));
  return { out, arr };
}
function disegnaRighe() {
  const arr = mz.modo === 'arrivo', l = righeCorrenti();
  $('#mzListaT').textContent = nomeF(mz.f);
  $('#mzListaS').textContent = arr ? (mz.bl ? 'Questa è la merce scritta in bolla: spunta ogni riga dopo averla contata. Se la quantità è diversa correggi con − e +.' : 'Fotografa la bolla: ti mostro la merce da spuntare.') : 'Scrivi quanto c\'è in casa. L\'ordine si calcola da solo; puoi correggerlo con + e −.';
  $('#mzRiepO').classList.toggle('hide', arr); $('#mzPronto').classList.add('hide'); $('#mzPronto').style.display = 'none';
  const attesa = arr && !mz.bl && !mz.mano; ['mzExtra', 'mzChiudi', 'mzRiep', 'mzSegnL'].forEach(x => $('#' + x).classList.toggle('hide', attesa || (x !== 'mzChiudi' && !arr)));
  if (!arr) disegnaOrdine(); else if (mz.bl) disegnaBolla(); else if (attesa) $('#mzRighe').innerHTML = '<button class="s13 b8" id="mzMano" style="border:none;background:none;color:var(--muted);padding:12px 0">Non ho la bolla: spunto a mano</button>'; else
  $('#mzRighe').innerHTML = l.map(r => {
    const v = mz.q[r.id] || 0, ok = arr && mz.ord && v >= (r.q || 0) && v > 0;
    const qta = `<span class="row" style="gap:6px;flex:none"><button class="btn g" style="height:34px;width:34px;padding:0" data-mzm="${r.id}">−</button><b style="min-width:${arr && mz.ord ? 44 : 22}px;text-align:center">${v}${arr && mz.ord ? ' di ' + r.q : ''}</b><button class="btn g" style="height:34px;width:34px;padding:0" data-mzp="${r.id}">+</button></span>`;
    return `<div class="task ${ok ? 'ok' : ''}" style="gap:8px">${arr && mz.ord ? `<button class="chk" style="background:${ok ? 'var(--lime)' : '#fff'}" data-mzt="${r.id}">${ok ? OK : ''}</button>` : ''}<span style="flex:1;display:flex;flex-direction:column"><span class="t">${esc(r.nome)}</span><span class="s12 mut">${esc([r.formato, r.contenuto].filter(Boolean).join(' · '))}</span></span>${qta}</div>`;
  }).join('') + mz.extra.map(x => `<div class="li"><span>➕ ${esc(x.nome)}</span><b>${esc(x.q)}</b></div>`).join('');
  $('#mzNotaL').classList.toggle('hide', arr); $('#mzBollaB').classList.toggle('hide', !arr); $('#mzBollaB').style.display = arr ? 'flex' : 'none';
  $('#mzChiudi').textContent = arr ? '✓ Chiudi arrivo merce' : 'Prepara ordine';
  if (arr && mz.bl) $('#mzRiep').textContent = 'Spuntate ' + mz.bl.filter(x => x.ok).length + ' righe su ' + mz.bl.length;
  else if (arr) { const d = diff(); $('#mzRiep').textContent = mz.ord ? `${l.filter(r => (mz.q[r.id] || 0) >= r.q).length} di ${l.length} arrivati` + (d.length ? ' · ' + d.length + ' differenze' : '') : l.filter(r => mz.q[r.id]).length + ' articoli segnati'; }
}
function diff() {
  if (!mz.ord) return [];
  const out = []; (mz.ord.righe || []).forEach(r => { const v = mz.q[r.id] || 0; if (v !== r.q) out.push(v === 0 ? r.nome + ': non arrivato' : r.nome + ': ' + v + ' di ' + r.q); });
  mz.extra.forEach(x => out.push(x.nome + ': non ordinato (' + x.q + ')')); return out;
}
$('#mzRighe').onclick = e => {
  const t = e.target.closest('[data-mzt],[data-mzm],[data-mzp]'); if (!t) return;
  const id = t.dataset.mzt || t.dataset.mzm || t.dataset.mzp, r = righeCorrenti().find(x => x.id === id), v = mz.q[id] || 0;
  if (t.dataset.mzt) mz.q[id] = v >= r.q ? 0 : r.q; else if (t.dataset.mzm) mz.q[id] = Math.max(0, v - 1); else mz.q[id] = v + 1;
  tic(); disegnaRighe();
};
$('#mzExtra').onclick = () => { const n = prompt('Cosa è arrivato in più?'); if (!n) return; const q = prompt('Quanti?', '1'); mz.extra.push({ nome: n.trim().slice(0, 60), q: String(q || '1').slice(0, 10) }); disegnaRighe(); };
$('#mzBolla').onchange = async () => { const f = $('#mzBolla').files[0]; $('#mzBolla').blur(); if (!f) return; try { mz.bolla = await fotoDati(f, 1600); $('#mzBolla').value = ''; } catch (e) { return toast('Foto non letta', 1); } leggiBolla(mz.bolla); };
$('#mzChiudi').onclick = async () => {
  if (!F) return; const { fs, db } = F, now = Date.now();
  if (mz.modo === 'ordine') return preparaOrdine();
  const l = righeCorrenti(), segnati = mz.bl ? l.filter(r => mz.bl.some(x => x.id === r.id)) : mz.ord ? l : l.filter(r => mz.q[r.id]);
  if (mz.bl) { const n = mz.bl.filter(x => !x.ok).length; if (n) return toast('Mancano ' + n + ' righe da spuntare. Se un prodotto non c\'è metti 0', 1); }
  else if (!segnati.length && !mz.extra.length) return toast('Segna almeno un articolo', 1);
  if (!mz.bolla && !confirm('Chiudere senza la foto della bolla?')) return;
  const segn = $('#mzSegn').value.trim().replace(/\s*\n\s*/g, ' · ');
  const cb = mz.bl ? controlloBolla() : null, d = cb ? cb.out : diff(), spunteQ = {}; if (cb) Object.assign(spunteQ, cb.arr); else segnati.forEach(r => { spunteQ[r.id] = mz.q[r.id] || 0; });
  const nota = cb ? ['Controllo da bolla'].concat(d.map(x => '• ' + x)).join('\n').slice(0, 4000) : mz.extra.map(x => 'Non ordinato: ' + x.nome + ' × ' + x.q).join('\n');
  $('#mzChiudi').disabled = true; toast('Salvo…');
  try {
    let ref;
    if (mz.ord) ref = fs.doc(db, 'ordiniFornitori', mz.ord.id);
    else ref = await fs.addDoc(fs.collection(db, 'ordiniFornitori'), { fornitore: mz.f, nomeFornitore: nomeF(mz.f), righe: [], stato: 'bozza', creatoDa: me.nome, creato: now, data: oggi(), note: '', agg: now });
    const upd = { stato: 'ricevuto', spunte: spunteQ, ricevutoDa: me.nome, agg: Date.now(), note: [mz.ord ? mz.ord.note || '' : 'Arrivo senza ordine', nota, segn ? 'SEGNALAZIONE: ' + segn : ''].filter(String).join('\n') };
    if (!mz.ord) upd.righe = segnati.map(r => ({ id: r.id, nome: r.nome, formato: r.formato || '', q: 0 }));
    await fs.updateDoc(ref, upd);
    const base = { fornitore: mz.f, ordine: ref.id, data: oggi(), ms: Date.now(), caricataDa: me.nome, agg: Date.now(), segnalazione: segn, differenze: mz.ord || cb ? d : ['Arrivo senza ordine'], righe: (mz.bl || []).map(x => ({ d: x.d, um: x.um, q: x.q, contati: x.c, articolo: x.id, nostro: x.n, sicuro: x.sic })) };
    if (mz.bolla) await fs.addDoc(fs.collection(db, 'bolle'), Object.assign({ tipo: 'bolla', img: mz.bolla }, base));
    tic(true); toast('Arrivo merce chiuso ✓ Grazie!'); mz = { modo: 'arrivo' }; vai('oggi');
  } catch (e) { console.log(e); toast('Non salvato: riprova', 1); }
  $('#mzChiudi').disabled = false;
};
function renderArrivi() {
  if (me.r !== 'titolare') return;
  const l = Object.values(ordTutti).filter(o => o.stato === 'ricevuto').sort((a, b) => b.agg - a.agg);
  const dif = o => { const nl = String(o.note || '').split('\n'); if (nl.includes('Controllo da bolla')) return nl.filter(x => x.startsWith('• ')).map(x => x.slice(2)); const out = []; (o.righe || []).forEach(r => { const v = (o.spunte || {})[r.id] || 0; if (v !== r.q) out.push(r.q ? (v ? r.nome + ': ' + v + ' di ' + r.q : r.nome + ': non arrivato') : r.nome + ': non ordinato (' + v + ')'); }); String(o.note || '').split('\n').filter(x => /^Non ordinato/.test(x)).forEach(x => out.push(x)); return out; };
  const conD = l.filter(o => dif(o).length).length;
  $('#arrN').textContent = conD ? conD + ' con differenze' : ''; $('#arrN').style.color = 'var(--rosso)';
  const aperti = Object.values(ordTutti).filter(o => o.stato === 'inviato').map(o => `<div class="li"><span><b>${esc(o.nomeFornitore || nomeF(o.fornitore))}</b><br><span class="s12 mut">ordinato il ${dataIt(o.data)} da ${esc(o.creatoDa)} · da ricevere</span></span></div>`).join('');
  const segnO = o => String(o.note || '').split('\n').filter(x => x.startsWith('SEGNALAZIONE: ')).map(x => `<br><span class="s12 b8">💬 ${esc(x.slice(14))}</span>`).join('');
  $('#arrL').innerHTML = aperti + (l.length ? l.map(o => { const d = dif(o); return `<div class="li" style="align-items:flex-start;padding:8px 0"><span style="flex:1"><b>${esc(o.nomeFornitore || nomeF(o.fornitore))}</b> <span class="s12 mut">${dataIt(o.data)} · ricevuto da ${esc(o.ricevutoDa || '')}</span>${d.length ? d.map(x => `<br><span class="s12" style="color:var(--rosso)">• ${esc(x)}</span>`).join('') : '<br><span class="s12" style="color:#4a4d00">Tutto come ordinato</span>'}${segnO(o)}</span></div>`; }).join('') : (aperti ? '' : '<span class="s13 mut">Nessun arrivo negli ultimi 14 giorni.</span>'));
}

/* ---------- PREZZI FORNITORI (titolari) ---------- */
let fatture = {};
function renderPrezzi() {
  const da = ymd(new Date(Date.now() - 30 * 864e5)), out = []; let aperte = 0;
  Object.values(fatture).filter(f => f.data && String(f.data) >= da).sort((a, b) => String(b.data).localeCompare(String(a.data))).forEach(f => {
    const r = (f.righe || []).filter(x => ['aumento', 'calo', 'da verificare'].includes(x.stato)); if (!r.length) return;
    out.push(`<span class="lab" style="margin-top:10px">${esc(dataIt(f.data).toUpperCase())} · ${esc((f.nomeFornitore || 'Laura Catering').toUpperCase())} · ${f.bolla ? `<button data-vbolla="${esc(f.bolla)}" style="border:0;background:none;padding:0;font:inherit;color:var(--rosso);text-decoration:underline">bolla</button>` : `<a href="${esc(f.url)}" target="_blank" style="color:var(--rosso)">fattura</a>`}</span>`);
    r.forEach(x => {
      const d = (f.decisioni || {})[x.codice]; if (!d && x.stato === 'aumento') aperte++;
      const col = x.stato === 'aumento' ? 'var(--rosso)' : x.stato === 'calo' ? '#4a4d00' : 'var(--muted)';
      out.push(`<div class="li" style="align-items:flex-start;padding:8px 0;flex-wrap:wrap"><span style="flex:1;min-width:60%"><b>${esc(x.nome)}</b><br><span class="s12 mut">${esc(f.bolla ? { KG: 'al kg', PZ: 'al pezzo', CARTONE: 'a cartone' }[x.um] || x.um : x.codice)} · ${eur(x.listinoPrima)} → </span><b class="s13" style="color:${col}">${eur(x.netto)} (${x.diff > 0 ? '+' : ''}${x.diff}%)</b>${x.stato === 'da verificare' ? '<br><span class="s12 mut">lettura incerta: controlla la ' + (f.bolla ? 'bolla' : 'fattura') + '</span>' : ''}</span>
        ${d ? `<span class="s12 b8">${d === 'accetta' ? '✓ accettato' + (x.applicato ? (x.food && x.food.length ? ', food cost aggiornato' : ', aggiorna il costo in Prodotti') : ' (aggiorno entro 15 min)') : d === 'contesta' ? '✉️ contestato' : 'ignorato'}</span>`
          : `<span class="row" style="gap:6px"><button class="btn" style="height:34px;font-size:13px;padding:0 12px" data-prz="accetta" data-f="${f.id}" data-c="${esc(x.codice)}">Accetta</button><button class="btn g" style="height:34px;font-size:13px;padding:0 12px" data-prz="contesta" data-f="${f.id}" data-c="${esc(x.codice)}">Contesta</button><button class="btn g" style="height:34px;font-size:13px;padding:0 10px" data-prz="ignora" data-f="${f.id}" data-c="${esc(x.codice)}">✕</button></span>`}</div>`);
    });
  });
  $('#przL').innerHTML = out.join('') || '<span class="s13 mut">Nessuna variazione di prezzo negli ultimi 30 giorni.</span>';
  $('#przN').textContent = aperte ? aperte + ' da decidere' : '';
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-prz]'); if (!b || !F) return;
  const f = fatture[b.dataset.f], c = b.dataset.c, x = (f.righe || []).find(r => r.codice === c), v = b.dataset.prz;
  if (v === 'accetta' && !confirm('Accetto il nuovo prezzo di ' + x.nome + ' (' + eur(x.netto) + ')? Aggiorno il listino e, se è collegato, il food cost. I prezzi di vendita non cambiano.')) return;
  try { await F.fs.updateDoc(F.fs.doc(F.db, 'fatture', f.id), { ['decisioni.' + c]: v, agg: Date.now() }); tic(true); } catch (err) { return toast('Non salvato', 1); }
  if (v === 'contesta') location.href = 'https://wa.me/?text=' + encodeURIComponent('Buongiorno, nella ' + (f.bolla ? 'bolla' : 'fattura') + ' ' + (f.nomeFornitore || 'Laura Catering') + ' del ' + dataIt(f.data) + ' il prezzo di ' + x.nome + ' (cod. ' + c.replace(/_[A-Z]+$/, '') + ') è ' + eur(x.netto) + ' invece di ' + eur(x.listinoPrima) + '. Potete verificare? Grazie, Andrea – Amo la Pizza');
});
/* foto della bolla a tutto schermo (solo titolari) */
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-vbolla]'); if (!b || !F) return;
  try {
    const d = await F.fs.getDoc(F.fs.doc(F.db, 'bolle', b.dataset.vbolla)); if (d.exists() && !d.data().img && /^https:\/\/drive\.google\.com\//.test(d.data().drive || '')) { location.href = d.data().drive; return; }   // mese archiviato: la foto è sul Drive
    if (!d.exists() || !/^data:image\//.test(d.data().img || '')) return toast('Foto non trovata', 1);
    const o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;z-index:50;background:#1f1a17;overflow:auto;-webkit-overflow-scrolling:touch';
    const x = document.createElement('button'), i = document.createElement('img'); x.className = 'btn'; x.textContent = 'Chiudi'; x.style.cssText = 'position:sticky;top:12px;left:12px;margin:12px;z-index:1'; x.onclick = () => o.remove();
    i.src = d.data().img; i.alt = 'Foto della bolla'; i.style.cssText = 'display:block;width:max(100%,900px)'; o.append(x, i); document.body.appendChild(o);
  } catch (err) { toast('Foto non caricata', 1); }
});
