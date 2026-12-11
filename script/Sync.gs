/* ================= SINCRONIZZAZIONE FIREBASE → FOGLIO (dietro le quinte) =================
   Le app scrivono direttamente su Firebase (istantaneo). Ogni minuto, durante il servizio, questo script
   copia nel Foglio consegne, giri, turni e versamenti, calcola i tempi Google e gli avvisi.
   Report delle 14:30/22:30, pagella e km del mese continuano a leggere il Foglio come prima. */

const SYNC_ORARI = [[10, 30, 15, 30], [17, 0, 24, 0]]; // fasce in cui gira (ora italiana)

/** Da eseguire UNA volta dall'editor: aggiunge le colonne nuove e crea i trigger. */
function installaSync() {
  setup();
  aggiornaImpostazioni_();
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (['syncFirebase', 'kmMensile'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('syncFirebase').timeBased().everyMinutes(1).create();
  ScriptApp.newTrigger('kmMensile').timeBased().onMonthDay(1).atHour(10).nearMinute(15).inTimezone('Europe/Rome').create();
  PropertiesService.getScriptProperties().setProperty('sync_t', '0');
  syncFirebase(true);
  console.log('Sincronizzazione attiva ✓');
}

function inServizio_() {
  const d = new Date(), m = Number(Utilities.formatDate(d, 'Europe/Rome', 'H')) * 60 + Number(Utilities.formatDate(d, 'Europe/Rome', 'm'));
  return SYNC_ORARI.some(function (f) { return m >= f[0] * 60 + f[1] && m <= f[2] * 60 + f[3]; });
}

function syncFirebase(sempre) {
  if (sempre !== true && !inServizio_()) return;
  const lock = LockService.getScriptLock(); if (!lock.tryLock(5000)) return;
  try {
    const pr = PropertiesService.getScriptProperties(), dal = Number(pr.getProperty('sync_t') || 0) - 120000, ora = Date.now();
    const cons = fbCambiati_('consegne', dal), giri = fbCambiati_('giri', dal), turni = fbCambiati_('turni', dal), vers = fbCambiati_('versamenti', dal);
    if (!cons.length && !giri.length && !turni.length && !vers.length) { archiviaFoto_(); pr.setProperty('sync_t', String(ora)); return; }
    const imp = imp_();
    giri.forEach(function (g) { syncGiro_(g); });
    cons.forEach(function (c) { syncConsegna_(c, imp); });
    vers.forEach(function (v) { if (v.stato === 'ok') syncVersamento_(v); });
    analizzaConsegne_(imp);
    chiudiGiri_(giri, imp);
    turni.forEach(function (t) { syncTurno_(t, imp); });
    archiviaFoto_();
    pr.setProperty('sync_t', String(ora));
  } catch (e) { console.log('Sync: ' + (e && e.stack || e)); }
  finally { lock.releaseLock(); }
}

/* ---------- lettura da Firebase ---------- */
function fbCambiati_(coll, dal) {
  const url = 'https://firestore.googleapis.com/v1/projects/' + FB_PROGETTO + '/databases/(default)/documents:runQuery';
  const q = { structuredQuery: { from: [{ collectionId: coll }], where: { fieldFilter: { field: { fieldPath: 'agg' }, op: 'GREATER_THAN', value: { integerValue: String(Math.max(0, Math.floor(dal))) } } } } };
  const r = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, payload: JSON.stringify(q) });
  if (r.getResponseCode() >= 300) { console.log('Firebase ' + coll + ': ' + r.getContentText().slice(0, 300)); return []; }
  return JSON.parse(r.getContentText()).filter(function (x) { return x.document; }).map(function (x) {
    const o = {}; Object.keys(x.document.fields || {}).forEach(function (k) { o[k] = fbVal_(x.document.fields[k]); });
    o.id = o.id || x.document.name.split('/').pop(); return o;
  });
}
function fbVal_(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return new Date(v.timestampValue);
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fbVal_);
  if ('mapValue' in v) { const o = {}; Object.keys(v.mapValue.fields || {}).forEach(function (k) { o[k] = fbVal_(v.mapValue.fields[k]); }); return o; }
  return null;
}
const dt_ = function (ms) { return ms ? new Date(Number(ms)) : ''; };
function riga_(scheda, id) { return righe_(scheda).filter(function (r) { return String(r.ID) === String(id); })[0]; }
function salvaRiga_(scheda, id, valori) {
  const r = riga_(scheda, id);
  if (r) scrivi_(scheda, r._riga, valori); else aggiungi_(scheda, Object.assign({ ID: id }, valori));
}

/* ---------- consegne ---------- */
function syncConsegna_(c, imp) {
  const storia = (c.storia || []).filter(function (s) { return s && s.da; });
  const cambi = storia.map(function (s) { return ora_(dt_(s.t)) + ' ' + s.da + ' → ' + s.a + ' (' + (s.tipo || '') + (s.chi ? ', ' + s.chi : '') + ')'; }).join(' · ');
  const v = {
    Giro: c.giro || '', Rider: c.stato === 'annullata' ? '' : (c.rider || ''), Indirizzo: indirizzo_(c.via + (c.paese ? ', ' + c.paese : ''), imp),
    Note: c.note || '', Pagamento: c.pagamento === 'SumUp' ? 'SumUp' : 'Contanti', Importo: c.importo || '',
    'Orario previsto': c.previsto ? "'" + c.previsto : '', Creata: dt_(c.creata), 'N. consigliato': c.n || '',
    Consegnata: c.stato === 'consegnata' ? dt_(c.consegnata) : '', 'N. fatto': c.nFatto || '',
    Cliente: c.cliente || '', Telefono: c.telefono ? "'" + c.telefono : '', 'N. ordine': c.numero || '', Cassiere: c.cassiere || '',
    Lat: c.lat || '', Lng: c.lng || '', Paese: c.paese || '', Stato: c.stato || '', Cambi: cambi, Assegnata: dt_(c.assegnata), 'Creata da': c.creataDa || '',
    Pizze: Number(c.pizze) || 0, Burger: Number(c.burger) || 0, Tipo: c.tipo === 'ASPORTO' ? 'Asporto' : 'Domicilio'
  };
  const r = riga_('Consegne', c.id);
  // cambio dopo la consegna (forzato) o scambio: va negli avvisi, una volta sola
  const extra = storia.filter(function (s) { return /forzata|scambio/.test(s.tipo || ''); })
    .map(function (s) { return (/forzata/.test(s.tipo) ? 'Cambio forzato dopo la consegna: ' : 'Passata tra rider: ') + s.da + ' → ' + s.a; });
  if (extra.length) {
    const prima = r ? String(r.Avvisi || '').split(' · ').filter(function (a) { return a && !/^(Cambio forzato|Passata tra rider)/.test(a); }) : [];
    v.Avvisi = prima.concat(extra).join(' · ');
  }
  if (r && r.Consegnata && v.Consegnata && String(new Date(r.Consegnata).getTime()) !== String(v.Consegnata.getTime())) v['Tratta reale (min)'] = '';
  salvaRiga_('Consegne', c.id, v);
}

/** tempi reali contro Google per le consegne fatte e non ancora analizzate (come prima faceva "Consegnato") */
function analizzaConsegne_(imp) {
  const tol = Number(imp.TOLLERANZA_MIN) || 3, sosta = Number(imp.SOSTA_CLIENTE_MIN) || 3, piz = imp.INDIRIZZO_PIZZERIA || PIZZERIA;
  colonna_('Consegne', 'Uscita in ritardo (min)'); colonna_('Consegne', 'Causa ritardo uscita');
  const giri = {}, giriL = righe_('Giri'); giriL.forEach(function (g) { giri[g.ID] = g; });
  const perGiro = {}, tutte = righe_('Consegne');
  tutte.forEach(function (c) { if (c.Giro && c.Consegnata) (perGiro[c.Giro] = perGiro[c.Giro] || []).push(c); });
  Object.keys(perGiro).forEach(function (idg) {
    const g = giri[idg]; if (!g || !g.Partenza) return;
    const fatte = perGiro[idg].sort(function (a, b) { return new Date(a.Consegnata) - new Date(b.Consegnata); });
    let cum = 0;
    fatte.forEach(function (c, i) {
      if (!vuoto_(c['Tratta reale (min)'])) return;
      const prec = i ? fatte[i - 1] : null;
      const reale = min_(prec ? prec.Consegnata : g.Partenza, c.Consegnata), goo = google_(prec ? prec.Indirizzo : piz, c.Indirizzo);
      const avvisi = String(c.Avvisi || '').split(' · ').filter(function (a) { return a && !/^(Lento|In ritardo)/.test(a); });
      let ritTratta = '';
      if (goo !== null) { ritTratta = reale - goo - (prec ? sosta : 0); if (ritTratta > tol) avvisi.push('Lento: ' + reale + ' min invece di ' + goo + ' (Google)'); }
      // strada attesa dalla partenza fino a questa consegna: Google + sosta per le consegne prima
      if (goo === null) cum = null; else if (cum !== null) cum += goo + (prec ? sosta : 0);
      let ritOrario = '', uscita = '', causa = '';
      const prev = String(c['Orario previsto'] instanceof Date ? ora_(c['Orario previsto']) : c['Orario previsto'] || '').replace(/^'/, '');
      if (/^\d{1,2}:\d{2}$/.test(prev)) {
        const d = new Date(c.Consegnata), p = prev.split(':'), fine = Number(p[0]) * 60 + Number(p[1]) + 15; // "per le 19:00" = entro le 19:15
        ritOrario = minDelGiorno_(d) - (Number(p[0]) * 60 + Number(p[1]));
        if (cum !== null) {
          // uscita dal locale: se il rider parte quando, con la strada di Google, non può più arrivare entro la fascia, il ritardo non è suo
          uscita = Math.max(0, Math.round(minDelGiorno_(new Date(g.Partenza)) - (fine - cum)));
          if (uscita > 0) causa = causaUscita_(c, g, fine - cum, tutte, giriL, imp);
        }
        if (!(uscita > 0) && ritOrario - 15 > tol) avvisi.push('In ritardo di ' + (ritOrario - 15) + ' min oltre la fascia ' + prev);
      }
      scrivi_('Consegne', c._riga, { 'N. fatto': i + 1, 'Minuti dalla partenza': min_(g.Partenza, c.Consegnata), 'Tratta reale (min)': reale,
        'Tratta Google (min)': goo === null ? '' : goo, 'Ritardo tratta (min)': ritTratta, 'Ritardo su orario (min)': ritOrario, Avvisi: avvisi.join(' · '),
        'Uscita in ritardo (min)': uscita, 'Causa ritardo uscita': causa });
    });
  });
}

const minDelGiorno_ = function (d) { return Number(Utilities.formatDate(d, 'Europe/Rome', 'H')) * 60 + Number(Utilities.formatDate(d, 'Europe/Rome', 'm')); };
const hm_ = function (m) { m = Math.round(m); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
/** Perché è uscita tardi: 1) cassiere, fascia già piena quando ha preso l'ordine; 2) rider, nessuno libero all'ora giusta; 3) pizzeria/cucina. */
function causaUscita_(c, g, partIdeale, tutte, giri, imp) {
  const max = Number(imp.MAX_FASCIA) || 20, f = fascia_(c['Orario previsto']), giorno = data_(new Date(c.Creata || c.Consegnata));
  if (f) {
    const stesse = tutte.filter(function (x) { return x.Stato !== 'annullata' && fascia_(x['Orario previsto']) === f && x.Creata && data_(new Date(x.Creata)) === giorno; })
      .sort(function (a, b) { return new Date(a.Creata) - new Date(b.Creata); });
    let p = 0, b = 0;
    for (let k = 0; k < stesse.length && String(stesse[k].ID) !== String(c.ID); k++) { p += Number(stesse[k].Pizze) || 0; b += Number(stesse[k].Burger) || 0; }
    const cp = Number(c.Pizze) || 0, cb = Number(c.Burger) || 0;
    if ((cp && p + cp > max) || (cb && b + cb > max)) {
      const chi = c['Creata da'] && c['Creata da'] !== 'Cassa' ? c['Creata da'] : (c.Cassiere || 'cassa');
      return 'Cassiere ' + chi + ': fascia ' + f + ' già piena (' + p + ' pizze, ' + b + ' burger prima di questo ordine)';
    }
  }
  const prima = giri.filter(function (x) { return x.Rider === g.Rider && x.ID !== g.ID && x.Partenza && new Date(x.Partenza) < new Date(g.Partenza); })
    .sort(function (a, b) { return new Date(b.Partenza) - new Date(a.Partenza); })[0];
  if (prima && prima.Rientro && minDelGiorno_(new Date(prima.Rientro)) > partIdeale && data_(new Date(prima.Rientro)) === data_(new Date(g.Partenza)))
    return 'Rider: ' + g.Rider + ' ancora in giro (rientrato alle ' + ora_(prima.Rientro) + ', doveva partire alle ' + hm_(partIdeale) + ')';
  const cp = Number(c.Pizze) || 0, cb = Number(c.Burger) || 0;
  return cp && cb ? 'Pizzeria e cucina' : cb ? 'Cucina' : 'Pizzeria';
}
const fascia_ = function (v) {
  const s = String(v instanceof Date ? ora_(v) : v || '').replace(/^'/, ''), m = /^(\d{1,2}):(\d{2})$/.exec(s); if (!m) return '';
  const t = Number(m[1]) * 60 + Math.floor(Number(m[2]) / 15) * 15; return hm_(t);
};

/* ---------- giri ---------- */
function syncGiro_(g) {
  const r = riga_('Giri', g.id);
  const v = { Data: g.data, Servizio: g.servizio, Rider: g.rider, Partenza: dt_(g.partenza), Furgone: g.furgone ? 'SI' : '' };
  if (!r || r.Stato !== 'Chiuso') v.Stato = 'In consegna';
  salvaRiga_('Giri', g.id, v);
}
function chiudiGiri_(giri, imp) {
  const piz = imp.INDIRIZZO_PIZZERIA || PIZZERIA;
  giri.forEach(function (g) {
    const r = riga_('Giri', g.id); if (!r) return;
    // percorso consigliato da Google (una volta, alla partenza)
    if (vuoto_(r['Ordine consigliato'])) {
      const cons = righe_('Consegne').filter(function (c) { return c.Giro === g.id; });
      if (cons.length) {
        const ott = percorsoOttimo_(piz, cons.map(function (c) { return c.Indirizzo; }));
        if (ott) {
          ott.ordine.forEach(function (idx, pos) { scrivi_('Consegne', cons[idx]._riga, { 'Tratta Google pianificata (min)': ott.legs[pos] }); });
          scrivi_('Giri', r._riga, { 'Ordine consigliato': ott.ordine.map(function (i) { return String(cons[i].Indirizzo).split(',')[0]; }).join(' → '),
            'Google percorso ottimo (min)': ott.totale, Percorso: ott.linea });
        }
      }
    }
    if (g.rientro) { const r2 = riga_('Giri', g.id); if (r2.Stato !== 'Chiuso') chiudiGiro_(r2, imp, dt_(g.rientro)); }
  });
}

/* ---------- foto di fine turno: da Firebase a Drive ----------
   Cruscotto e 4 lati del furgone arrivano nella raccolta "foto". Qui si salvano nella cartella Drive
   "APP RIDER – Foto cruscotto" (sottocartella del mese), si scrive il link nella riga del turno e si cancella il documento. */
function archiviaFoto_() {
  const base = 'https://firestore.googleapis.com/v1/projects/' + FB_PROGETTO + '/databases/(default)/documents/';
  const h = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
  const r = UrlFetchApp.fetch(base + 'foto?pageSize=15', { headers: h, muteHttpExceptions: true });
  if (r.getResponseCode() >= 300) { console.log('Foto: ' + r.getContentText().slice(0, 300)); return; }
  const docs = JSON.parse(r.getContentText()).documents || [];
  if (!docs.length) return;
  colonna_('Turni', 'Foto furgone');
  const cartelle = {};
  docs.forEach(function (d) {
    try {
      const f = {}; Object.keys(d.fields || {}).forEach(function (k) { f[k] = fbVal_(d.fields[k]); });
      const t = riga_('Turni', f.turno);
      if (!t && Date.now() - Number(f.agg || 0) < 3600000) return; // il turno non è ancora nel Foglio: riprova al giro dopo
      const m = String(f.img || '').match(/^data:([^;]+);base64,(.*)$/);
      if (m) {
        const mese = String(f.data || '').slice(0, 7) || Utilities.formatDate(new Date(), 'Europe/Rome', 'yyyy-MM');
        if (!cartelle[mese]) { const c = cartellaFoto_(), it = c.getFoldersByName(mese); cartelle[mese] = it.hasNext() ? it.next() : c.createFolder(mese); }
        const nome = [f.data, f.rider, f.lato].join(' ') + (m[1].indexOf('png') >= 0 ? '.png' : '.jpg');
        const link = cartelle[mese].createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], nome)).getUrl();
        if (t) {
          if (f.lato === 'cruscotto') scrivi_('Turni', t._riga, { 'Foto fine': link });
          else { const prima = String(t['Foto furgone'] || ''); scrivi_('Turni', t._riga, { 'Foto furgone': (prima ? prima + '\n' : '') + f.lato + ': ' + link }); }
        }
      }
      UrlFetchApp.fetch('https://firestore.googleapis.com/v1/' + d.name, { method: 'delete', headers: h, muteHttpExceptions: true });
    } catch (e) { console.log('Foto ' + d.name + ': ' + (e && e.stack || e)); }
  });
}
/** Aggiunge in fondo alla scheda la colonna, se manca. */
function colonna_(scheda, nome) {
  const sh = sh_(scheda), h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  if (h.indexOf(nome) >= 0) return;
  sh.getRange(1, h.length + 1).setValue(nome).setFontWeight('bold').setBackground('#eef0b3');
  delete LETTE_[scheda];
}

/* ---------- turni e km ---------- */
function syncTurno_(t, imp) {
  const avvisi = [];
  if (t.manualeInizio) avvisi.push('Km di inizio scritti a mano (senza foto)');
  if (t.correttoInizio) avvisi.push('Km di inizio corretti a mano (foto: ' + t.kmLettiInizio + ', scritti: ' + t.kmInizio + ')');
  if (t.manualeFine) avvisi.push('Km di fine scritti a mano (senza foto)');
  if (t.correttoFine) avvisi.push('Km di fine corretti a mano (foto: ' + t.kmLettiFine + ', scritti: ' + t.kmFine + ')');
  const v = { Data: t.data, Servizio: t.servizio, Rider: t.rider, Inizio: dt_(t.inizio), 'Km inizio': t.kmInizio || '', 'Km letti inizio': t.kmLettiInizio || '',
    Furgone: t.furgone ? 'SI' : '', 'Km a mano': t.manualeInizio || t.correttoInizio || t.manualeFine || t.correttoFine ? 'SI' : '' };
  if (t.fine) {
    Object.assign(v, { Fine: dt_(t.fine), 'Km fine': t.kmFine || '', 'Km letti fine': t.kmLettiFine || '', 'Km percorsi': t.km === undefined ? '' : t.km });
    const kmG = kmGoogleTurno_(t.rider, dt_(t.inizio), dt_(t.fine)), tolKm = Number(imp.TOLLERANZA_KM) || 3;
    v['Km Google giri'] = kmG === null ? '' : kmG;
    if (kmG !== null && t.km - kmG > tolKm) avvisi.push(t.km + ' km dichiarati contro ' + kmG + ' km dei giri (Google)');
  }
  if (t.furgone) avvisi.push('Furgone di Amo la Pizza: km nel contatore del furgone');
  v.Avvisi = avvisi.join(' · ');
  salvaRiga_('Turni', t.id, v);
}

function syncVersamento_(v) {
  ['Fondo', 'Incasso', 'Atteso', 'Differenza'].forEach(function (k) { colonna_('Versamenti', k); });
  const atteso = v.contantiAtteso !== undefined ? Number(v.contantiAtteso) : (v.fondo !== undefined ? (Number(v.fondo) || 0) + (Number(v.incasso) || 0) : '');
  salvaRiga_('Versamenti', v.id, { Data: v.data, Servizio: v.servizio, Rider: v.rider, Contanti: v.contanti || 0, SumUp: v.sumup || '', Consegne: v.consegne || '',
    'Confermato da': v.confermatoDa || '', Ora: dt_(v.confermato || v.ora), Fondo: v.fondo || '', Incasso: v.incasso || '', Atteso: atteso,
    Differenza: atteso === '' ? '' : Math.round(((Number(v.contanti) || 0) - atteso) * 100) / 100 });
}

/** Il giorno 1: km del mese appena finito per ogni rider e per il furgone (dal Foglio, scheda Turni), via email. */
function kmMensile() {
  const ieri = new Date(Date.now() - 24 * 3600e3), mese = Utilities.formatDate(ieri, 'Europe/Rome', 'yyyy-MM');
  const nomeMese = Utilities.formatDate(ieri, 'Europe/Rome', 'MMMM yyyy'), km = {}; let furgone = 0;
  righe_('Turni').forEach(function (t) {
    if (!t.Inizio || Utilities.formatDate(new Date(t.Inizio), 'Europe/Rome', 'yyyy-MM') !== mese || vuoto_(t['Km percorsi'])) return;
    if (String(t.Furgone).toUpperCase() === 'SI') furgone += Number(t['Km percorsi']) || 0;
    else km[t.Rider] = (km[t.Rider] || 0) + (Number(t['Km percorsi']) || 0);
  });
  const imp = imp_(); if (!imp.EMAIL_REPORT) return;
  const righe = Object.keys(km).sort(function (a, b) { return km[b] - km[a]; })
    .map(function (n) { return '<tr><td style="padding:6px 10px"><b>' + n + '</b></td><td style="padding:6px 10px;text-align:right">' + Math.round(km[n]) + ' km</td></tr>'; }).join('');
  MailApp.sendEmail({ to: String(imp.EMAIL_REPORT), subject: '🛵 Km dei rider · ' + nomeMese,
    htmlBody: '<div style="font-family:-apple-system,Arial,sans-serif;max-width:520px"><div style="background:#CCD231;padding:14px 18px;border-radius:14px 14px 0 0">' +
      '<b style="color:#C6413C;font-size:20px">AMO LA PIZZA</b><div style="font-weight:700">Km del mese · ' + nomeMese + '</div></div>' +
      '<table style="border-collapse:collapse;width:100%;font-size:15px">' + (righe || '<tr><td>Nessun km registrato</td></tr>') +
      '<tr style="border-top:2px solid #333"><td style="padding:6px 10px"><b>🚐 Furgone di Amo la Pizza</b></td><td style="padding:6px 10px;text-align:right"><b>' + Math.round(furgone) + ' km</b></td></tr></table>' +
      '<p style="color:#888;font-size:12px">Dalle foto del cruscotto e dai km inseriti dai rider. I contatori nell\'app ripartono da zero.</p></div>' });
}

/** Allinea le impostazioni alle scelte di novembre 2026 (sosta 3 minuti, posizione corretta della pizzeria). */
function aggiornaImpostazioni_() {
  const nuove = { SOSTA_CLIENTE_MIN: 3, LAT_PIZZERIA: CENTRO[0], LNG_PIZZERIA: CENTRO[1] };
  righe_('Impostazioni').forEach(function (r) { if (nuove[r.Chiave] !== undefined) scrivi_('Impostazioni', r._riga, { Valore: nuove[r.Chiave] }); });
}

/* ================= CHALLENGE MENSILE DEI RIDER =================
   Partecipa chi tocca "Partecipo alla challenge" nell'app (campo challenge nel documento rider).
   Voto su 10: tempi del giro intero contro Google + 3 min a consegna + ritorno (40%), puntualità sull'orario (40%), rientri (20%).
   In classifica dalle 20 consegne del mese. Ogni notte scrive config/challenge, che l'app rider legge.
   Il giorno 1 chiude il mese prima e manda l'email con il vincitore e il valore del buono. */
const CH_PESI = { tempi: 0.4, puntualita: 0.4, rientri: 0.2 }, CH_MINIMO = 20;

/** Da eseguire UNA volta dall'editor: crea il trigger di ogni notte e calcola subito la classifica. */
function installaChallenge() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'aggiornaChallenge') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('aggiornaChallenge').timeBased().everyDays(1).atHour(1).nearMinute(30).inTimezone('Europe/Rome').create();
  aggiornaChallenge();
  console.log('Challenge attiva ✓');
}

function aggiornaChallenge() {
  const ora = new Date(), mese = Utilities.formatDate(ora, 'Europe/Rome', 'yyyy-MM');
  const base = 'https://firestore.googleapis.com/v1/projects/' + FB_PROGETTO + '/databases/(default)/documents/';
  const h = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
  const leggi = function (p) {
    const r = UrlFetchApp.fetch(base + p, { headers: h, muteHttpExceptions: true });
    return r.getResponseCode() < 300 ? JSON.parse(r.getContentText()) : {};
  };
  const campi = function (d) { const o = {}; Object.keys((d && d.fields) || {}).forEach(function (k) { o[k] = fbVal_(d.fields[k]); }); return o; };
  const iscritti = (leggi('rider?pageSize=200').documents || [])
    .map(function (d) { const r = campi(d); r.nome = r.nome || decodeURIComponent(d.name.split('/').pop()); return r; })
    .filter(function (r) { return r.challenge === true && String(r.nome).toUpperCase() !== 'TEST'; })
    .map(function (r) { return r.nome; });
  const prima = campi(leggi('config/challenge'));
  const dati = { mese: mese, minimo: CH_MINIMO, aggiornata: ora.getTime(), classifica: classificaChallenge_(mese, iscritti), precedente: prima.precedente || null };

  // il giorno 1: chiusura del mese passato
  const mesePrima = Utilities.formatDate(new Date(ora.getFullYear(), ora.getMonth(), 0, 12), 'Europe/Rome', 'yyyy-MM');
  if (Utilities.formatDate(ora, 'Europe/Rome', 'd') === '1' && (!prima.precedente || prima.precedente.mese !== mesePrima)) {
    const fin = classificaChallenge_(mesePrima, iscritti).filter(function (x) { return x.n >= CH_MINIMO; });
    const buono = Number(campi(leggi('segreti/app')).buono) || 0, imp = imp_();
    if (fin.length) dati.precedente = { mese: mesePrima, nome: fin[0].nome, voto: fin[0].voto, n: fin[0].n };
    if (imp.EMAIL_REPORT) MailApp.sendEmail({ to: String(imp.EMAIL_REPORT), subject: '🏆 Challenge rider ' + mesePrima + (fin.length ? ': vince ' + fin[0].nome : ': nessun vincitore'),
      htmlBody: '<div style="font-family:Arial,sans-serif"><h2>Challenge rider · ' + mesePrima + '</h2>' +
        (fin.length ? '<p>Vince <b>' + fin[0].nome + '</b> con <b>' + String(fin[0].voto).replace('.', ',') + '/10</b> su ' + fin[0].n + ' consegne.</p>' +
          '<p>' + (buono ? 'Premio: <b>buono Amazon da ' + buono.toFixed(2).replace('.', ',') + ' €</b>, da comprare e mandare.' : 'Valore del buono non impostato nella centrale.') + '</p>' +
          '<table cellpadding="6" style="border-collapse:collapse">' + fin.map(function (x, i) { return '<tr><td>' + (i + 1) + '°</td><td>' + x.nome + '</td><td><b>' + String(x.voto).replace('.', ',') + '</b></td><td>' + x.n + ' consegne</td><td style="color:#888">tempi ' + x.tempi + ' · puntualità ' + x.puntualita + ' · rientri ' + x.rientri + '</td></tr>'; }).join('') + '</table>'
          : '<p>Nessun partecipante ha raggiunto ' + CH_MINIMO + ' consegne.</p>') + '</div>' });
  }
  const r = UrlFetchApp.fetch(base + 'config/challenge', { method: 'patch', contentType: 'application/json', headers: h, muteHttpExceptions: true,
    payload: JSON.stringify({ fields: fbEnc_(dati).mapValue.fields }) });
  if (r.getResponseCode() >= 300) console.log('Challenge: ' + r.getContentText().slice(0, 300));
}

/** Calcola i voti del mese (yyyy-MM) per i rider iscritti, dal Foglio. */
function classificaChallenge_(mese, iscritti) {
  const st = {}; iscritti.forEach(function (n) { st[n] = { n: 0, t: [], p: [], r: [] }; });
  const delMese = function (d) { return d instanceof Date && Utilities.formatDate(d, 'Europe/Rome', 'yyyy-MM') === mese; };
  const num = function (v) { return v === '' || v === null || isNaN(Number(v)) ? null : Number(v); };
  const lim = function (x) { return Math.max(0, Math.min(1, x)); };
  righe_('Consegne').forEach(function (c) {
    const s = st[c.Rider]; if (!s || !delMese(c.Consegnata)) return;
    s.n++;
    const rt = num(c['Ritardo tratta (min)']), ro = num(c['Ritardo su orario (min)']);
    if (ro !== null && !(num(c['Uscita in ritardo (min)']) > 0)) s.p.push(lim(1 - (ro - 15) / 15)); // uscita in ritardo dal locale: non conta
  });
  const nCons = {}, sosta = Number(imp_().SOSTA_CLIENTE_MIN) || 3;
  righe_('Consegne').forEach(function (c) { if (c.Giro && c.Consegnata) nCons[c.Giro] = (nCons[c.Giro] || 0) + 1; });
  righe_('Giri').forEach(function (g) {
    const s = st[g.Rider]; if (!s || !delMese(g.Partenza)) return;
    const re = num(g['Rientro reale (min)']), go = num(g['Rientro Google (min)']);
    if (re !== null && go !== null) s.r.push(lim(1 - (re - go - 2) / 10)); // 2 min di margine, poi 10 min = zero
    const v = votoGiro_(g, nCons[g.ID] || 0, sosta); if (v !== null) s.t.push(v / 10); // giro intero: in linea con Google + 3 min a consegna = 8, più svelti fino a 10
  });
  const media = function (a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; };
  return Object.keys(st).map(function (nome) {
    const s = st[nome], m = { tempi: media(s.t), puntualita: media(s.p), rientri: media(s.r) };
    let som = 0, pes = 0; Object.keys(CH_PESI).forEach(function (k) { if (m[k] !== null) { som += m[k] * CH_PESI[k]; pes += CH_PESI[k]; } });
    const dieci = function (v) { return v === null ? '' : Math.round(v * 100) / 10; };
    return { nome: nome, n: s.n, voto: pes ? Math.round(som / pes * 100) / 10 : 0, tempi: dieci(m.tempi), puntualita: dieci(m.puntualita), rientri: dieci(m.rientri) };
  }).sort(function (a, b) { return (b.n >= CH_MINIMO) - (a.n >= CH_MINIMO) || b.voto - a.voto || b.n - a.n; });
}

/** Valore JS → formato Firestore REST. */
function fbEnc_(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(fbEnc_) } };
  const f = {}; Object.keys(v).forEach(function (k) { f[k] = fbEnc_(v[k]); }); return { mapValue: { fields: f } };
}

/* ================= ALP HUB · app unica dello staff =================
   Le pagine (…/rider/hub/) scrivono su Firebase: timbrature, spunte delle mansioni, foto.
   Qui: accesso con nome + PIN (scheda Staff), turni da "Orari settimanali" → "Turni staff", copia nel Foglio, foto su Drive. */
const HUB_STAFF = [['Andrea Colnago', 'titolare'], ['Meris Bertuletti', 'titolare'], ['Marco Anselmi', 'responsabile'],
  ['Michela Anselmi', 'responsabile'], ['Mattia Ghilardi', 'responsabile'], ['Antonello La Torre', 'responsabile'],
  ['Camilla Bonfanti', 'cassiere'], ['Sofia Brena', 'cassiere'], ['Lorenzo Finazzi', 'cassiere'],
  ['Filippo Bosisio', 'rider'], ['Alex Camozzi', 'rider'], ['Niccolò Duca', 'rider'], ['Simone Ferrari', 'rider'],
  ['Daniel Terzi', 'rider'], ['Claudio Verri', 'rider']];
const HUB_SCHEDE = {
  'Staff': ['Nome', 'Ruolo', 'PIN', 'Attivo'],
  'Turni staff': ['Nome', 'Data', 'Inizio', 'Fine', 'Note'],
  'Timbrature': ['ID', 'Nome', 'Tipo', 'Quando', 'Lat', 'Lng', 'Distanza (m)', 'Precisione (m)', 'Offline'],
  'Spunte': ['ID', 'Data', 'Nome', 'Mansione', 'Quando', 'Foto']
};

/** Da eseguire UNA volta dall'editor: crea le schede, i PIN dello staff e il trigger ogni 15 minuti. */
function installaHub() {
  const ss = ss_();
  Object.keys(HUB_SCHEDE).forEach(function (n) {
    if (!ss.getSheetByName(n)) {
      const sh = ss.insertSheet(n); sh.appendRow(HUB_SCHEDE[n]);
      sh.getRange(1, 1, 1, HUB_SCHEDE[n].length).setFontWeight('bold').setBackground('#eef0b3'); sh.setFrozenRows(1);
    }
  });
  const st = ss.getSheetByName('Staff');
  if (st.getLastRow() === 1) {
    const usati = {};
    HUB_STAFF.forEach(function (s) { let p; do { p = pin_(); } while (usati[p]); usati[p] = 1; st.appendRow([s[0], s[1], p, 'SI']); });
  }
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'hubOrario') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('hubOrario').timeBased().everyMinutes(15).create();
  hubOrario();
  console.log('ALP HUB attivo ✓');
}

/** Elenco dei nomi per la schermata di accesso (niente PIN). */
function hubNomi() {
  return piccola_('Staff').filter(function (r) { return String(r.Attivo).toUpperCase() !== 'NO'; }).map(function (r) { return r.Nome; });
}
/** Nome + PIN → abilita questo telefono (fbDopo_ scrive staffAccessi/<id del telefono>). */
function hubAccedi(nome, pin) {
  const n = String(nome || '').trim().toLowerCase();
  const r = righe_('Staff').filter(function (x) {
    return String(x.Nome).trim().toLowerCase() === n && String(x.PIN) === String(pin) && String(x.Attivo).toUpperCase() !== 'NO';
  })[0];
  if (!r) { Utilities.sleep(800); throw new Error('Nome o PIN non validi'); }
  return { nome: r.Nome, ruolo: String(r.Ruolo || 'cassiere').toLowerCase() };
}

/** Ogni 15 minuti: pubblica i turni dei prossimi 21 giorni, copia timbrature e spunte nel Foglio, archivia le foto. */
function hubOrario() {
  const lock = LockService.getScriptLock(); if (!lock.tryLock(10000)) return;
  try {
    const pr = PropertiesService.getScriptProperties(), dal = Number(pr.getProperty('hub_t') || 0) - 120000, ora = Date.now();
    hubPubblicaTurni_();
    fbCambiati_('timbrature', dal).forEach(function (t) {
      salvaRiga_('Timbrature', t.id, { Nome: t.nome, Tipo: t.tipo, Quando: dt_(t.ms), Lat: t.lat, Lng: t.lng,
        'Distanza (m)': t.dist, 'Precisione (m)': t.acc, Offline: t.off ? 'SI' : '' });
    });
    fbCambiati_('spunte', dal).forEach(function (s) {
      salvaRiga_('Spunte', s.id, { Data: s.data, Nome: s.nome, Mansione: s.titolo || s.mid, Quando: dt_(s.ms) });
    });
    hubArchiviaFoto_();
    pr.setProperty('hub_t', String(ora));
  } catch (e) { console.log('Hub: ' + (e && e.stack || e)); }
  finally { lock.releaseLock(); }
}
function hubPubblicaTurni_() {
  const oggi = data_(), fine = data_(new Date(Date.now() + 21 * 864e5)), c = CacheService.getScriptCache();
  righe_('Turni staff').forEach(function (r) {
    if (!r.Nome || !r.Data) return;
    const d = r.Data instanceof Date ? data_(r.Data) : String(r.Data).slice(0, 10);
    if (d < oggi || d > fine) return;
    const v = { nome: String(r.Nome), data: d, inizio: r.Inizio instanceof Date ? ora_(r.Inizio) : String(r.Inizio || ''),
      fine: r.Fine instanceof Date ? ora_(r.Fine) : String(r.Fine || ''), note: String(r.Note || '') };
    const id = v.nome + '__' + d, k = 'ht_' + Utilities.base64EncodeWebSafe(id).slice(0, 200), s = JSON.stringify(v);
    if (c.get(k) === s) return; // già pubblicato uguale
    fbScrivi_('staffTurni/' + id, v); c.put(k, s, 21600);
  });
}
function hubArchiviaFoto_() {
  const base = 'https://firestore.googleapis.com/v1/projects/' + FB_PROGETTO + '/databases/(default)/documents/';
  const h = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
  const r = UrlFetchApp.fetch(base + 'fotoMansioni?pageSize=15', { headers: h, muteHttpExceptions: true });
  if (r.getResponseCode() >= 300) return;
  const docs = JSON.parse(r.getContentText()).documents || [];
  if (!docs.length) return;
  const pr = PropertiesService.getScriptProperties();
  let rad = null; try { rad = DriveApp.getFolderById(pr.getProperty('hub_foto')); } catch (e) {}
  if (!rad) { rad = DriveApp.createFolder('ALP HUB – Foto mansioni'); pr.setProperty('hub_foto', rad.getId()); }
  docs.forEach(function (d) {
    try {
      const f = {}; Object.keys(d.fields || {}).forEach(function (k) { f[k] = fbVal_(d.fields[k]); });
      const m = String(f.img || '').match(/^data:([^;]+);base64,(.*)$/);
      if (m) {
        const mese = String(f.data || '').slice(0, 7), it = rad.getFoldersByName(mese), cart = it.hasNext() ? it.next() : rad.createFolder(mese);
        const link = cart.createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], [f.data, f.nome, f.titolo].join(' ') + '.jpg')).getUrl();
        salvaRiga_('Spunte', f.spunta, { Foto: link });
      }
      UrlFetchApp.fetch('https://firestore.googleapis.com/v1/' + d.name, { method: 'delete', headers: h, muteHttpExceptions: true });
    } catch (e) { console.log('Foto hub ' + d.name + ': ' + e); }
  });
}

/* ---------- ALP HUB · promemoria (notifiche push) e turni dagli orari settimanali ---------- */
const HUB_LINK = 'https://alpsp.github.io/rider/hub/';

/** Da eseguire UNA volta dall'editor dopo installaHub: trigger promemoria (ogni minuto) e turni (ogni mattina alle 6). */
function installaHub2() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (['hubPromemoria', 'hubFluida', 'hubSettimana'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('hubPromemoria').timeBased().everyMinutes(1).create();
  ScriptApp.newTrigger('hubSettimana').timeBased().everyDays(1).atHour(6).nearMinute(5).inTimezone('Europe/Rome').create();
  hubSettimana();
  console.log('Promemoria e turni attivi ✓');
}

const hhmm_ = function (hhmm) { const p = String(hhmm || '').split(':'); return Number(p[0]) * 60 + Number(p[1] || 0); };
/** Ogni minuto: "Ricordati di timbrare" 3 min prima di ogni turno, "Non hai timbrato l'uscita?" 20 min dopo la fine. */
function hubPromemoria() {
  const now = new Date(), m = Number(Utilities.formatDate(now, 'Europe/Rome', 'H')) * 60 + Number(Utilities.formatDate(now, 'Europe/Rome', 'm'));
  if (m < 9 * 60 + 30) return;
  const oggi = data_(now), c = CacheService.getScriptCache(), kt = 'hp_t_' + oggi;
  let turni = c.get(kt) ? JSON.parse(c.get(kt)) : null;
  if (!turni) {
    turni = [];
    righe_('Turni staff').forEach(function (r) {
      const d = r.Data instanceof Date ? data_(r.Data) : String(r.Data).slice(0, 10);
      if (d !== oggi || !r.Nome) return;
      const pezzi = String(r.Note || '').match(/\d\d:\d\d–\d\d:\d\d/g);
      (pezzi || [String(r.Inizio instanceof Date ? ora_(r.Inizio) : r.Inizio) + '–' + String(r.Fine instanceof Date ? ora_(r.Fine) : r.Fine)])
        .forEach(function (p) { const x = p.split('–'); turni.push({ n: String(r.Nome), i: x[0], f: x[1] }); });
    });
    c.put(kt, JSON.stringify(turni), 600);
  }
  let timbr = null;
  turni.forEach(function (t) {
    const ini = hhmm_(t.i), fin = hhmm_(t.f), k = 'hp_' + t.n + '_' + t.i;
    if (m >= ini - 3 && m < ini && !c.get(k + 'a')) {
      c.put(k + 'a', '1', 21600);
      hubPush_(t.n, 'Ricordati di timbrare', 'Il tuo turno inizia alle ' + t.i + '. Tieni premuto il pulsante per 4 secondi.');
    }
    if (m >= fin + 20 && m < fin + 30 && !c.get(k + 'u')) {
      c.put(k + 'u', '1', 21600);
      if (!timbr) timbr = hubTimbratureOggi_(oggi);
      const mie = timbr.filter(function (x) { return x.nome === t.n && x.ms >= hubMs_(oggi, ini - 120); });
      const ult = mie[mie.length - 1];
      if (!ult || ult.tipo !== 'uscita') hubPush_(t.n, 'Non hai timbrato?', 'Il turno è finito alle ' + t.f + ': ricordati di timbrare l\'uscita.');
    }
  });
}
function hubMs_(giorno, minuti) {
  const d = Utilities.parseDate(giorno + ' 00:00', 'Europe/Rome', 'yyyy-MM-dd HH:mm');
  return d.getTime() + minuti * 60000;
}
function hubTimbratureOggi_(oggi) {
  const url = 'https://firestore.googleapis.com/v1/projects/' + FB_PROGETTO + '/databases/(default)/documents:runQuery';
  const q = { structuredQuery: { from: [{ collectionId: 'timbrature' }], where: { fieldFilter: { field: { fieldPath: 'data' }, op: 'EQUAL', value: { stringValue: oggi } } } } };
  const r = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, payload: JSON.stringify(q) });
  if (r.getResponseCode() >= 300) return [];
  return JSON.parse(r.getContentText()).filter(function (x) { return x.document; }).map(function (x) {
    const o = {}; Object.keys(x.document.fields || {}).forEach(function (k) { o[k] = fbVal_(x.document.fields[k]); }); return o;
  }).sort(function (a, b) { return a.ms - b.ms; });
}
/** Notifica sul telefono (Firebase Cloud Messaging). Il telefono salva il suo indirizzo in push/<nome>. */
function hubPush_(nome, titolo, testo) {
  const h = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
  const r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + FB_PROGETTO + '/databases/(default)/documents/push/' + encodeURIComponent(nome), { headers: h, muteHttpExceptions: true });
  if (r.getResponseCode() >= 300) return false;
  const tok = fbVal_((JSON.parse(r.getContentText()).fields || {}).tok);
  if (!tok) return false;
  const s = UrlFetchApp.fetch('https://fcm.googleapis.com/v1/projects/' + FB_PROGETTO + '/messages:send', {
    method: 'post', contentType: 'application/json', headers: h, muteHttpExceptions: true,
    payload: JSON.stringify({ message: { token: tok, webpush: { notification: { title: titolo, body: testo, icon: HUB_LINK + 'icone/icona-192.png' }, fcm_options: { link: HUB_LINK } } } })
  });
  if (s.getResponseCode() >= 300) console.log('Push ' + nome + ': ' + s.getContentText().slice(0, 200));
  return s.getResponseCode() < 300;
}
/** Prova dall'editor: manda una notifica ad Andrea. */
function provaNotifica() { console.log('Inviata: ' + hubPush_('Andrea Colnago', 'ALP HUB', 'Le notifiche funzionano ✓')); }

/** Orari settimanali fissi (PDF "ORARI INVERNALI" casse e rider + turni previsti dei responsabili). Si cambiano nella scheda "Orari settimanali". */
const HUB_ORARI = [
  ['Camilla Bonfanti', 'MAR', '17:00', '22:00'], ['Camilla Bonfanti', 'VEN', '17:00', '22:30'], ['Camilla Bonfanti', 'SAB', '17:00', '22:30'], ['Camilla Bonfanti', 'DOM', '17:30', '20:30'],
  ['Lorenzo Finazzi', 'GIO', '17:00', '22:00'], ['Lorenzo Finazzi', 'VEN', '18:00', '20:00'], ['Lorenzo Finazzi', 'SAB', '11:30', '14:30'], ['Lorenzo Finazzi', 'DOM', '17:00', '22:00'],
  ['Sofia Brena', 'LUN', '17:00', '22:00'], ['Sofia Brena', 'MER', '17:00', '22:00'], ['Sofia Brena', 'SAB', '17:30', '21:00'],
  ['Claudio Verri', 'LUN', '17:00', '22:00'], ['Claudio Verri', 'SAB', '18:15', '22:15'], ['Claudio Verri', 'DOM', '18:00', '20:30'],
  ['Alex Camozzi', 'LUN', '11:30', '14:30'], ['Alex Camozzi', 'MAR', '11:30', '14:30'], ['Alex Camozzi', 'MAR', '17:30', '22:00'], ['Alex Camozzi', 'MER', '11:30', '14:30'],
  ['Alex Camozzi', 'GIO', '11:30', '14:30'], ['Alex Camozzi', 'VEN', '11:30', '14:30'], ['Alex Camozzi', 'DOM', '17:30', '21:30'],
  ['Simone Ferrari', 'MER', '17:30', '22:00'], ['Simone Ferrari', 'SAB', '18:00', '22:00'], ['Simone Ferrari', 'DOM', '18:30', '22:00'],
  ['Niccolò Duca', 'GIO', '18:00', '21:00'], ['Niccolò Duca', 'VEN', '18:30', '21:30'], ['Niccolò Duca', 'SAB', '18:00', '22:30'], ['Niccolò Duca', 'DOM', '18:00', '22:00'],
  ['Filippo Bosisio', 'GIO', '17:30', '22:00'], ['Filippo Bosisio', 'VEN', '17:30', '22:00'], ['Filippo Bosisio', 'SAB', '18:30', '21:30'], ['Filippo Bosisio', 'DOM', '18:30', '21:30'],
  ['Daniel Terzi', 'SAB', '18:30', '22:00'], ['Daniel Terzi', 'DOM', '18:00', '21:30'],
  // responsabili (dal file timbrature di novembre, turno previsto)
  ['Marco Anselmi', 'LUN', '10:30', '14:30'], ['Marco Anselmi', 'LUN', '16:30', '22:30'], ['Marco Anselmi', 'GIO', '10:30', '14:30'], ['Marco Anselmi', 'GIO', '16:30', '22:30'],
  ['Marco Anselmi', 'VEN', '10:30', '14:30'], ['Marco Anselmi', 'VEN', '16:30', '22:30'], ['Marco Anselmi', 'SAB', '11:00', '14:30'], ['Marco Anselmi', 'SAB', '16:30', '22:30'], ['Marco Anselmi', 'DOM', '16:30', '22:30'],
  ['Mattia Ghilardi', 'MAR', '10:30', '14:30'], ['Mattia Ghilardi', 'MAR', '16:30', '22:30'], ['Mattia Ghilardi', 'MER', '10:30', '14:00'], ['Mattia Ghilardi', 'MER', '17:00', '22:30'],
  ['Mattia Ghilardi', 'GIO', '10:30', '14:00'], ['Mattia Ghilardi', 'GIO', '17:00', '22:30'], ['Mattia Ghilardi', 'VEN', '10:30', '14:00'], ['Mattia Ghilardi', 'VEN', '17:00', '22:30'],
  ['Mattia Ghilardi', 'SAB', '11:00', '14:00'], ['Mattia Ghilardi', 'SAB', '17:00', '22:30'],
  ['Antonello La Torre', 'LUN', '10:30', '14:30'], ['Antonello La Torre', 'LUN', '17:00', '22:30'], ['Antonello La Torre', 'MAR', '10:30', '14:30'], ['Antonello La Torre', 'MAR', '17:00', '22:30'],
  ['Antonello La Torre', 'MER', '10:30', '14:30'], ['Antonello La Torre', 'MER', '17:00', '22:30'], ['Antonello La Torre', 'VEN', '10:30', '14:30'], ['Antonello La Torre', 'VEN', '17:00', '22:30'],
  ['Antonello La Torre', 'SAB', '11:00', '14:30'], ['Antonello La Torre', 'SAB', '16:30', '22:30'], ['Antonello La Torre', 'DOM', '16:30', '22:30'],
  ['Michela Anselmi', 'LUN', '10:30', '14:30'], ['Michela Anselmi', 'MAR', '10:30', '14:30'], ['Michela Anselmi', 'MER', '10:30', '14:30'], ['Michela Anselmi', 'GIO', '10:30', '14:30'], ['Michela Anselmi', 'VEN', '10:30', '14:30']];
const HUB_GG = ['DOM', 'LUN', 'MAR', 'MER', 'GIO', 'VEN', 'SAB'];

/** Ogni mattina: crea i turni dei prossimi 21 giorni dalla scheda "Orari settimanali" (niente Fluida).
    Giorni di chiusura: proprietà dello script HUB_CHIUSO (es. 2026-12-25,2027-01-06). */
function hubSettimana() {
  const ss = ss_();
  let os = ss.getSheetByName('Orari settimanali');
  if (!os) {
    os = ss.insertSheet('Orari settimanali'); os.appendRow(['Nome', 'Giorno', 'Inizio', 'Fine']);
    os.getRange(1, 1, 1, 4).setFontWeight('bold').setBackground('#eef0b3'); os.setFrozenRows(1);
    os.getRange(2, 1, HUB_ORARI.length, 4).setNumberFormat('@').setValues(HUB_ORARI);
  }
  const t = (x) => x instanceof Date ? ora_(x) : String(x || '').trim();
  const orari = os.getDataRange().getValues().slice(1).filter(function (r) { return r[0] && r[1]; })
    .map(function (r) { return { n: String(r[0]).trim(), g: String(r[1]).trim().toUpperCase().slice(0, 3), i: t(r[2]), f: t(r[3]) }; });
  const chiuso = String(PropertiesService.getScriptProperties().getProperty('HUB_CHIUSO') || '2026-12-25').split(',').map(function (s) { return s.trim(); });
  const oggi = data_(), nuove = [];
  for (let k = 0; k <= 21; k++) {
    const d = new Date(Date.now() + k * 864e5), giorno = data_(d), gg = HUB_GG[Number(Utilities.formatDate(d, 'Europe/Rome', 'u')) % 7];
    if (chiuso.indexOf(giorno) >= 0) continue;
    const per = {};
    orari.filter(function (o) { return o.g === gg; }).forEach(function (o) { (per[o.n] = per[o.n] || []).push([o.i, o.f]); });
    Object.keys(per).forEach(function (n) {
      const p = per[n].sort();
      nuove.push([n, giorno, "'" + p[0][0], "'" + p[p.length - 1][1], p.length > 1 ? p.map(function (x) { return x[0] + '–' + x[1]; }).join(' · ') : '']);
    });
  }
  const sh = sh_('Turni staff'), v = sh.getDataRange().getValues(), h = v.shift();
  const tenere = v.filter(function (r) { const d = r[1] instanceof Date ? data_(r[1]) : String(r[1]).slice(0, 10); return d && d < oggi; });
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, h.length).clearContent();
  const tutte = tenere.concat(nuove).map(function (r) { return r.slice(0, 5); });
  if (tutte.length) sh.getRange(2, 1, tutte.length, 5).setValues(tutte);
  delete LETTE_['Turni staff'];
  CacheService.getScriptCache().remove('hp_t_' + oggi);
  hubPulisciTurni_(nuove);
  hubPubblicaTurni_();
  console.log('Turni dagli orari settimanali: ' + nuove.length);
}
/** Toglie dall'app i turni non più previsti (tolti dagli orari o passati da oltre 7 giorni). */
function hubPulisciTurni_(nuove) {
  const ok = {}; nuove.forEach(function (r) { ok[r[0] + '__' + r[1]] = 1; });
  const oggi = data_(), vecchio = data_(new Date(Date.now() - 7 * 864e5)), h = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
  const base = 'https://firestore.googleapis.com/v1/projects/' + FB_PROGETTO + '/databases/(default)/documents/staffTurni';
  let pagina = '';
  do {
    const r = UrlFetchApp.fetch(base + '?pageSize=300' + (pagina ? '&pageToken=' + pagina : ''), { headers: h, muteHttpExceptions: true });
    if (r.getResponseCode() >= 300) return;
    const j = JSON.parse(r.getContentText());
    (j.documents || []).forEach(function (d) {
      const id = decodeURIComponent(d.name.split('/').pop()), giorno = id.split('__')[1] || '';
      if ((giorno >= oggi && !ok[id]) || giorno < vecchio) UrlFetchApp.fetch('https://firestore.googleapis.com/v1/' + d.name, { method: 'delete', headers: h, muteHttpExceptions: true });
    });
    pagina = j.nextPageToken || '';
  } while (pagina);
  // i turni cambiati vanno ripubblicati: svuota la memoria dei pubblicati
  nuove.forEach(function (r) { CacheService.getScriptCache().remove('ht_' + Utilities.base64EncodeWebSafe(r[0] + '__' + r[1]).slice(0, 200)); });
}
