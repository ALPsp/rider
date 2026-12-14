/* ALP HUB · Verifica presenze ed export paghe (solo titolari).
   Regole di Andrea: entrata in anticipo non conta; ritardo oltre 4 min = -30 min; straordinari a blocchi di 30 min per difetto,
   validi solo se approvati da Andrea; uscita anticipata: decide Andrea caso per caso; assenze (ferie, permessi, malattia) come Fluida. */
window.Verifica = (function () {
  let A = null, mese = null, timb = [], rich = [], dec = {}, stop = [];
  const m2h = m => { m = Math.round(m); const s = m < 0 ? '-' : ''; m = Math.abs(m); return s + Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : ''); };
  const hm2m = h => { const [a, b] = String(h || '').split(':'); return a * 60 + Number(b || 0); };
  const ora = ms => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const giorniMese = m => { const out = [], d = new Date(m + '-01T12:00'); while (A.ymd(d).slice(0, 7) === m) { out.push(A.ymd(d)); d.setDate(d.getDate() + 1); } return out; };

  function avvia(api) {
    A = api; mese = A.oggi().slice(0, 7);
    A.$('#vMese').value = mese; A.$('#vMese').onchange = () => { mese = A.$('#vMese').value; ascolta(); };
    A.$('#vExport').onclick = esporta;
    A.$('#vLista').onclick = clic;
    ascolta();
  }
  function ascolta() {
    stop.forEach(f => f()); stop = [];
    const { fs, db } = A.F(), da = mese + '-01', a = mese + '-31';
    stop.push(fs.onSnapshot(fs.query(fs.collection(db, 'timbrature'), fs.where('data', '>=', da), fs.where('data', '<=', a)), s => { timb = s.docs.map(d => d.data()).filter(x => !x.prova && x.r !== 'titolare').sort((x, y) => x.ms - y.ms); disegna(); }));
    stop.push(fs.onSnapshot(fs.query(fs.collection(db, 'richieste'), fs.where('stato', 'in', ['confermata', 'vista'])), s => { rich = s.docs.map(d => d.data()); disegna(); }));
    stop.push(fs.onSnapshot(fs.query(fs.collection(db, 'verifiche'), fs.where('mese', '==', mese)), s => { dec = {}; s.forEach(d => { dec[d.id] = d.data(); }); disegna(); }));
  }

  /** Calcolo di un giorno per una persona. */
  function giorno(nome, k) {
    const t = A.turnoPezzi(nome, k), tt = timb.filter(x => x.nome === nome && x.data === k), d = dec[k + '__' + nome] || {};
    const coppie = []; let ent = null;
    tt.forEach(x => { if (x.tipo === 'entrata') { if (ent) coppie.push([ent, null]); ent = x.ms; } else { coppie.push([ent, x.ms]); ent = null; } });
    if (ent) coppie.push([ent, null]);
    if (d.corr) { coppie.length = 0; d.corr.forEach(c => coppie.push([c[0] ? new Date(k + 'T' + c[0]).getTime() : null, c[1] ? new Date(k + 'T' + c[1]).getTime() : null])); }
    const ass = rich.filter(r => r.nome === nome && ((r.tipo === 'ferie' || r.tipo === 'malattia') ? k >= r.dal && k <= (r.al || r.dal) : r.data === k) && r.tipo !== 'cambio');
    const out = { nome, k, t, coppie, anom: [], ord: 0, straord: 0, rilevate: 0, assenze: [], note: [], d };
    coppie.forEach(c => { if (c[0] && c[1]) out.rilevate += (c[1] - c[0]) / 60000; });
    ass.forEach(r => {
      if (r.tipo === 'permesso') { const m = hm2m(r.alle) - hm2m(r.dalle); out.assenze.push(m2h(m) + ' Permesso'); out.permesso = (out.permesso || 0) + m; }
      else out.assenze.push(r.tipo === 'ferie' ? 'Ferie' : 'Malattia');
    });
    if (ass.some(r => r.tipo !== 'permesso')) return out;      // giorno di ferie/malattia: niente turno da controllare
    const minG = ms => { const x = new Date(ms); return x.getHours() * 60 + x.getMinutes(); };
    t.forEach(p => {
      const ini = hm2m(p[0]), fin = hm2m(p[1]);
      // la coppia di timbrature più vicina a questo pezzo di turno
      const c = coppie.filter(c => c[0] || c[1]).map(c => [c[0] ? minG(c[0]) : null, c[1] ? minG(c[1]) : null])
        .sort((a, b) => Math.abs((a[0] ?? a[1]) - ini) - Math.abs((b[0] ?? b[1]) - ini))[0];
      let ord = fin - ini;
      if (!c) { out.anom.push({ id: 'manca_' + p[0], tipo: 'manca', txt: 'Nessuna timbratura per il turno ' + p[0] + '–' + p[1] }); out.ord += 0; return; }
      if (c[0] == null) out.anom.push({ id: 'noent_' + p[0], tipo: 'manca', txt: 'Manca l\'entrata (turno ' + p[0] + ')' });
      if (c[1] == null) out.anom.push({ id: 'nousc_' + p[0], tipo: 'manca', txt: 'Manca l\'uscita (turno fino alle ' + p[1] + ')' });
      if (c[0] != null && c[0] > ini + 4) { ord -= 30; out.note.push('Ritardo ' + (c[0] - ini) + ' min (−30m)'); }
      if (c[0] != null && ini - c[0] >= 30) { const b = Math.floor((ini - c[0]) / 30) * 30; out.anom.push({ id: 'ant_' + p[0], tipo: 'str', min: b, txt: 'Entrato ' + (ini - c[0]) + ' min prima: straordinario ' + m2h(b) + '?' }); }
      if (c[1] != null && c[1] - fin >= 30) { const b = Math.floor((c[1] - fin) / 30) * 30; out.anom.push({ id: 'post_' + p[0], tipo: 'str', min: b, txt: 'Uscito ' + (c[1] - fin) + ' min dopo: straordinario ' + m2h(b) + '?' }); }
      if (c[1] != null && fin - c[1] > 4) out.anom.push({ id: 'pre_' + p[0], tipo: 'pre', min: fin - c[1], txt: 'Uscito ' + (fin - c[1]) + ' min prima della fine (' + p[1] + ')' });
      out.ord += Math.max(0, ord);
    });
    if (!t.length && out.rilevate > 0) { const b = Math.floor(out.rilevate / 30) * 30; out.anom.push({ id: 'extra', tipo: 'str', min: b, txt: 'Ha lavorato senza turno (' + m2h(out.rilevate) + '): straordinario ' + m2h(b) + '?' }); }
    if (out.permesso) out.ord = Math.max(0, out.ord - out.permesso);
    // decisioni di Andrea
    out.anom.forEach(a => {
      const s = (d.scelte || {})[a.id];
      a.fatta = s != null;
      if (a.tipo === 'str' && s && s.ok) { out.straord += s.min; out.note.push(m2h(s.min) + ' Straordinario'); }
      if (a.tipo === 'pre' && s && s.ok) { out.ord = Math.max(0, out.ord - a.min); out.note.push('Uscita anticipata −' + a.min + 'm'); }
      if (a.tipo === 'manca' && d.corr) a.fatta = true;
    });
    return out;
  }
  function calcola() {
    const nomi = Object.keys(A.orari()).sort(), out = [];
    const tutti = new Set(nomi.concat(timb.map(x => x.nome)));
    const primo = {}; timb.forEach(x => { if (!primo[x.nome] || x.data < primo[x.nome]) primo[x.nome] = x.data; });   // si controlla da quando la persona usa l'hub
    Array.from(tutti).sort().forEach(n => giorniMese(mese).forEach(k => { if (k > A.oggi() || !primo[n] || k < primo[n]) return; const g = giorno(n, k); if (g.t.length || g.coppie.length || g.assenze.length) out.push(g); }));
    return out;
  }
  function disegna() {
    if (!A) return;
    const g = calcola(), aperte = g.filter(x => x.anom.some(a => !a.fatta));
    A.$('#vN').textContent = aperte.length ? aperte.length + ' da vedere' : 'tutto verificato';
    A.$('#vLista').innerHTML = aperte.length ? aperte.slice(0, 40).map(x => `<div class="li" style="flex-direction:column;align-items:stretch;gap:6px;padding:10px 0">
      <div class="row sp"><b>${A.esc(x.nome)}</b><span class="s12 b8 mut">${A.dataIt(x.k)} · turno ${x.t.map(p => p.join('–')).join(', ') || '—'}</span></div>
      <span class="s12 mut">Timbrature: ${x.coppie.map(c => (c[0] ? ora(c[0]) : '?') + '→' + (c[1] ? ora(c[1]) : '?')).join(', ') || 'nessuna'}</span>
      ${x.anom.filter(a => !a.fatta).map(a => `<div style="background:var(--bg);border-radius:14px;padding:8px 10px;display:flex;flex-direction:column;gap:6px"><span class="s13 b8">${A.esc(a.txt)}</span><div class="row" style="gap:6px;flex-wrap:wrap">${
        a.tipo === 'str' ? `<button class="btn" style="height:36px;font-size:13px" data-v="${x.k}|${x.nome}|${a.id}|ok|${a.min}">Approva ${m2h(a.min)}</button><button class="btn g" style="height:36px;font-size:13px" data-v="${x.k}|${x.nome}|${a.id}|no|0">No</button>`
        : a.tipo === 'pre' ? `<button class="btn" style="height:36px;font-size:13px" data-v="${x.k}|${x.nome}|${a.id}|ok|${a.min}">Togli ${a.min} min</button><button class="btn g" style="height:36px;font-size:13px" data-v="${x.k}|${x.nome}|${a.id}|no|0">Non togliere</button>`
        : `<button class="btn" style="height:36px;font-size:13px" data-vc="${x.k}|${x.nome}">Correggi orari</button><button class="btn g" style="height:36px;font-size:13px" data-v="${x.k}|${x.nome}|${a.id}|no|0">Lascia così</button>`}</div></div>`).join('')}</div>`).join('')
      : '<span class="s13 mut">Nessuna incongruenza da verificare in questo mese.</span>';
  }
  async function salva(k, nome, agg) {
    const { fs, db } = A.F(), id = k + '__' + nome, d = Object.assign({ mese: k.slice(0, 7), nome, data: k, scelte: {} }, dec[id] || {}, agg, { agg: Date.now() });
    await fs.setDoc(fs.doc(db, 'verifiche', id), d);
  }
  function clic(e) {
    const b = e.target.closest('[data-v]'), c = e.target.closest('[data-vc]');
    if (b) { const [k, nome, id, esito, min] = b.dataset.v.split('|'); const sc = Object.assign({}, (dec[k + '__' + nome] || {}).scelte, { [id]: { ok: esito === 'ok', min: Number(min) } });
      salva(k, nome, { scelte: sc }).then(() => A.toast('Segnato'), () => A.toast('Non salvato', 1)); }
    if (c) { const [k, nome] = c.dataset.vc.split('|'), t = A.turnoPezzi(nome, k);
      const v = prompt('Orari giusti di ' + nome.split(' ')[0] + ' il ' + A.dataIt(k) + ' (es. 17:00-22:30, due turni con virgola):', t.map(p => p.join('-')).join(', '));
      if (!v) return; const corr = v.split(',').map(x => x.trim().split('-')).filter(p => p.length === 2 && /^\d\d:\d\d$/.test(p[0]) && /^\d\d:\d\d$/.test(p[1]));
      if (!corr.length) return A.toast('Formato: 17:00-22:30', 1);
      salva(k, nome, { corr }).then(() => A.toast('Orari corretti'), () => A.toast('Non salvato', 1)); }
  }
  /** Excel come il file di Fluida: un foglio per persona. */
  async function esporta() {
    if (!window.XLSX) await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
    const g = calcola(), aperte = g.filter(x => x.anom.some(a => !a.fatta)).length;
    if (aperte && !confirm(aperte + ' giorni non ancora verificati: esportare lo stesso?')) return;
    const wb = XLSX.utils.book_new(), per = {}, [y, mm] = mese.split('-'), nomeMese = A.MESI[Number(mm) - 1];
    g.forEach(x => { (per[x.nome] = per[x.nome] || []).push(x); });
    Object.keys(per).sort().forEach(n => {
      const righe = [['Azienda: AMO LA PIZZA DI ANDREA COLNAGO'], [], [n], [], [nomeMese.charAt(0).toUpperCase() + nomeMese.slice(1) + ' ' + y], [],
        ['Data', 'Entrata', 'Uscita', 'Entrata', 'Uscita', 'Rilevate', 'Ord.', 'Straord.', 'Assenze', 'Note', 'Turno previsto']];
      let tr = 0, to = 0, ts = 0;
      giorniMese(mese).forEach(k => {
        const x = per[n].find(z => z.k === k), c = x ? x.coppie : [];
        const cel = i => c[i] ? [c[i][0] ? ora(c[i][0]) : '', c[i][1] ? ora(c[i][1]) : ''] : ['', ''];
        if (x) { tr += x.rilevate; to += x.ord; ts += x.straord; }
        righe.push([k.split('-').reverse().join('/'), ...cel(0), ...cel(1), x && x.rilevate ? m2h(x.rilevate) : '', x && x.ord ? m2h(x.ord) : '', x && x.straord ? m2h(x.straord) : '',
          x ? x.assenze.join(', ') : '', x ? x.note.join(', ') : '', x && x.t.length ? x.t.map(p => p[0] + ' > ' + p[1]).join(' | ') : 'Riposo']);
      });
      righe.push([], ['TOTALI', '', '', '', '', m2h(tr), m2h(to), m2h(ts)]);
      const ws = XLSX.utils.aoa_to_sheet(righe); ws['!cols'] = [{ wch: 11 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 9 }, { wch: 9 }, { wch: 9 }, { wch: 18 }, { wch: 30 }, { wch: 26 }];
      XLSX.utils.book_append_sheet(wb, ws, n.toUpperCase().slice(0, 31));
    });
    XLSX.writeFile(wb, 'amolapizza-timbrature-' + nomeMese + '-' + y + '.xlsx');
  }
  return { avvia, disegna };
})();
