/* ALP HUB · CONTROLLO DEL MESE (solo titolari): bolle contro fatture + banca. Il conto lo fa lo script Google (controlloMese_ in Sync.gs),
   qui si vede l'esito e si chiede di rifarlo tenendo premuto. Documento: fatture/_CONTROLLO-<aaaa-mm>. Dopo il 10 il mese è chiuso. */
'use strict';
const CT_S = { torna: ['torna', '#4a4d00'], differenze: ['non torna', 'var(--rosso)'], guardare: ['da guardare', '#8a5a00'], fattura: ['manca la fattura', 'var(--muted)'], bolle: ['mancano le foto', 'var(--rosso)'] };
const ctMese = () => { const d = new Date(); d.setDate(0); return ymd(d).slice(0, 7); };
const ctNome = m => MESI[Number(m.slice(5)) - 1];
let ctHold = null;
function renderControllo() {
  if (!me || me.r !== 'titolare') return;
  const m = ctMese(), vuoto = m < '2026-12', d = vuoto ? { chiuso: true } : fatture['_CONTROLLO-' + m] || {}, attesa = !d.chiuso && (d.stato === 'in corso' || Number(d.chiesto || 0) > Number(d.fatto || 0)), prima = m < '2027-01';
  let e = null; try { e = d.esito ? JSON.parse(d.esito) : null; } catch (x) {}
  $('#ctN').textContent = vuoto ? 'da domani' : ctNome(m) + (d.chiuso ? ', chiuso' : ', aperto');
  const riga = (a, b, rosso) => `<div class="li"><span>${a}</span><b${rosso ? ' style="color:var(--rosso)"' : ''}>${b}</b></div>`, c = d.conta || {};
  $('#ctConta').innerHTML = vuoto ? '' : (prima ? '' : riga('Bolle fotografate', e && !attesa ? e.nb || 0 : c.b == null ? '—' : c.b, !(e ? e.nb : c.b)))
    + riga('File nella cartella "Da controllare"', c.f == null ? '—' : c.f, c.f === 0) + (e ? riga('Movimenti della banca', e.banca ? e.banca.n : 'mancano', !e.banca) : '');
  $('#ctTasto').classList.toggle('hide', !!d.chiuso || guarda()); $('#ctB').disabled = attesa; $('#ctB').style.background = attesa ? 'var(--ink)' : '';
  if (!ctHold) { $('#ctL').textContent = attesa ? 'In corso' : 'Controlla'; $('#ctH').textContent = attesa ? 'qualche minuto' : 'tieni premuto 2 s'; }
  const dopo = MESI[new Date().getMonth()], pross = MESI[(new Date().getMonth() + 1) % 12];
  $('#ctNota').textContent = vuoto ? 'Si parte dal 1° gennaio.' : d.chiuso ? `${ctNome(m)[0].toUpperCase() + ctNome(m).slice(1)} è chiuso. Dal 1° ${pross} si controlla ${dopo}.` : attesa ? 'Ti arriva una notifica quando è pronto. Puoi chiudere l\'app.' : `Il 10 ${dopo} parte da solo e chiude il mese.` + (prima ? ' Per dicembre solo la banca: le bolle si contano da gennaio.' : '');
  if (d.stato === 'errore') { $('#ctEsito').innerHTML = '<span class="s13 b8" style="color:var(--rosso)">L\'ultimo controllo non è riuscito. Riprova o dillo a Claude.</span>'; return; }
  if (!e) { $('#ctEsito').innerHTML = ''; return; }
  const q = new Date(Number(d.fatto)), voce = x => `<div class="s13" style="padding:3px 0 3px 10px;display:flex;gap:8px"><span style="flex:1">${esc(x.t)}</span>${'e' in x ? `<b style="color:var(--rosso);white-space:nowrap">${eur(Math.abs(x.e))}</b>` : ''}</div>`;
  const blocco = (n, s, sotto, righe) => { const [t, col] = CT_S[s] || [s, '']; return `<details style="border-top:1px solid var(--line);padding:8px 0"><summary class="row sp" style="cursor:pointer;list-style:none;min-height:36px"><span><b>${esc(n)}</b><br><span class="s12 mut">${esc(sotto)}</span></span><b class="s13" style="color:${col};text-align:right">${t}</b></summary>${righe || '<span class="s13 mut">Niente da segnalare.</span>'}</details>`; };
  $('#ctEsito').innerHTML = `<div class="row sp" style="margin-top:4px"><span class="lab">ULTIMO CONTROLLO · ${esc(dataIt(ymd(q)).toUpperCase())} ${hm(q)}</span></div>
    <b style="font-size:16px;color:${e.e ? 'var(--rosso)' : 'var(--ink)'}">${e.e ? 'Non tornano ' + eur(e.e) : e.manca.length || e.forn.some(f => f.s !== 'torna') ? 'Nessuna differenza in euro, ma non è completo' : 'Torna tutto'}</b>`
    + e.forn.map(f => blocco(f.n, f.s, f.b + (f.b === 1 ? ' bolla · ' : ' bolle · ') + f.f + (f.f === 1 ? ' fattura' : ' fatture') + (f.tot ? ' · ' + eur(f.tot) : ''), f.r.map(voce).join(''))).join('')
    + (e.banca ? blocco('Banca', e.banca.s, e.banca.n + ' movimenti', e.banca.r.map(voce).join('') + e.banca.i.map(t => `<div class="s13 mut" style="padding:3px 0 3px 10px">${esc(t)}</div>`).join('')) : '')
    + (e.altre.length ? `<details style="border-top:1px solid var(--line);padding:8px 0"><summary class="row sp" style="cursor:pointer;list-style:none;min-height:36px"><b>Altre fatture, senza bolla</b><b class="s13 mut">${e.altre.length}</b></summary>${e.altre.map(f => `<div class="s13" style="padding:3px 0 3px 10px;display:flex;gap:8px"><span style="flex:1">${esc(f.n)} n. ${esc(f.num)}</span><b>${eur(f.tot)}</b></div>`).join('')}</details>` : '')
    + (e.manca.length ? `<div class="s13" style="border-top:1px solid var(--line);padding-top:8px"><b>Manca ancora:</b> ${e.manca.map(esc).join(', ')}</div>` : '')
    + (e.nonLetti ? `<div class="s13" style="color:var(--rosso)"><b>File che non riesco a leggere:</b> ${e.nonLetti.map(esc).join(', ')}</div>` : '');
}
(() => {
  const b = $('#ctB'), a = $('#ctArc'), G = 427.3;
  const molla = () => { if (ctHold) cancelAnimationFrame(ctHold); ctHold = null; a.style.strokeDashoffset = G; renderControllo(); };
  const chiedi = async () => {
    const m = ctMese(), k = '_CONTROLLO-' + m; if (!F) return toast('Aspetta la rete', 1);
    try { await F.fs.setDoc(F.fs.doc(F.db, 'fatture', k), { mese: m, chiesto: Date.now(), chiestoDa: me.nome }, { merge: true }); tic(true); toast('Controllo avviato ✓'); }
    catch (e) { console.log(e); toast('Non avviato: riprova', 1); }
  };
  const premi = e => {
    if (e.preventDefault) e.preventDefault(); if (ctHold || b.disabled) return; const t0 = performance.now(); let v = 0; vibra(15); $('#ctH').textContent = 'continua…';
    ctHold = requestAnimationFrame(function gira(t) {
      const p = Math.min(1, Math.max(0, t - t0) / HOLD); if (t - v > 180) { v = t; vibra(12); } a.style.strokeDashoffset = G * (1 - p);
      if (p < 1) ctHold = requestAnimationFrame(gira); else { b.disabled = true; molla(); chiedi(); }
    });
  };
  b.addEventListener('pointerdown', premi); ['pointerup', 'pointerleave', 'pointercancel'].forEach(x => b.addEventListener(x, () => { if (ctHold) molla(); }));
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) premi(e); }); b.addEventListener('keyup', () => { if (ctHold) molla(); });
})();
