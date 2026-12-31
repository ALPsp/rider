/* ALP · funzioni comuni di App Rider e Centrale (calcoli istantanei sul dispositivo, senza aspettare server). */
(function () {
  const CASA = [45.6860723, 9.7990781];              // Amo la Pizza, via Francesco Baracca 2, San Paolo d'Argon
  const COLORI = { Claudio: '#1d5fd1', Camozzi: '#c2185b', Simone: '#d97100', Duca: '#6d35d6', Filippo: '#0f7a68', Daniel: '#7a5c00' };
  const RISERVA = ['#1d5fd1', '#d97100', '#6d35d6', '#0f7a68', '#c2185b', '#7a5c00', '#00838f', '#5d4037'];
  const due = n => String(n).padStart(2, '0');

  /* Orari invernali dei rider, dai PDF di Andrea (0=domenica … 6=sabato) */
  const ORARI = {
    Claudio: { 1: [['17:00', '22:00']], 6: [['18:15', '22:15']], 0: [['18:00', '20:30']] },
    Camozzi: { 1: [['11:30', '14:30']], 2: [['11:30', '14:30'], ['17:30', '22:00']], 3: [['11:30', '14:30']], 4: [['11:30', '14:30']], 5: [['11:30', '14:30']], 0: [['17:30', '21:30']] },
    Simone: { 3: [['17:30', '22:00']], 6: [['18:00', '22:00']], 0: [['18:30', '22:00']] },
    Duca: { 4: [['18:00', '21:00']], 5: [['18:30', '21:30']], 6: [['18:00', '22:30']], 0: [['18:00', '22:00']] },
    Filippo: { 4: [['17:30', '22:00']], 5: [['17:30', '22:00']], 6: [['18:30', '21:30']], 0: [['18:30', '21:30']] },
    Daniel: { 6: [['18:30', '22:00']], 0: [['18:00', '21:30']] }
  };

  const A = window.ALP = {
    ORARI,
    /** chi è di turno adesso (o sta per iniziare): [{nome, da, a, tra}] */
    attesi(quanti) {
      const d = new Date(), g = d.getDay(), m = d.getHours() * 60 + d.getMinutes(), anticipo = quanti == null ? 30 : quanti, out = [];
      Object.keys(ORARI).forEach(n => (ORARI[n][g] || []).forEach(([da, a]) => {
        const i = Number(da.slice(0, 2)) * 60 + Number(da.slice(3)), f = Number(a.slice(0, 2)) * 60 + Number(a.slice(3));
        if (m >= i - anticipo && m <= f) out.push({ nome: n, da, a, tra: Math.max(0, i - m) });
      }));
      return out.sort((x, y) => x.da.localeCompare(y.da));
    },
    FONDO: 80.05, CASA, PIZZERIA: "Via Francesco Baracca 2, 24060 San Paolo d'Argon BG", SOSTA: 3, VEL: 35, GPS_OGNI: 15,
    colore: n => COLORI[n] || RISERVA[[...String(n)].reduce((a, c) => a + c.charCodeAt(0), 0) % RISERVA.length],
    $: s => document.querySelector(s),
    tutti: s => [...document.querySelectorAll(s)],
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    euro: v => (Number(v) || 0).toFixed(2).replace('.', ',') + ' €',
    hhmm: t => t ? new Date(t).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) : '',
    oggi: (d = new Date()) => d.getFullYear() + '-' + due(d.getMonth() + 1) + '-' + due(d.getDate()),
    mese: (d = new Date()) => d.getFullYear() + '-' + due(d.getMonth() + 1),
    servizio: (d = new Date()) => d.getHours() < 17 ? 'Pranzo' : 'Cena',
    id: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    num: v => Number(String(v == null ? '' : v).replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')) || 0,
    ls: { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
          set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} },
          del: k => { try { localStorage.removeItem(k); } catch (e) {} } },

    /** "Via del Convento 38/A" -> "Convento" · "Via Aldo Moro 6" -> "Moro" */
    corto(via) {
      const stop = /^(via|viale|v\.le|v\.|piazza|p\.za|p\.zza|largo|corso|c\.so|vicolo|strada|localita|localit\u00e0|loc\.|contrada|borgo|salita|str\.)$/i;
      const w = String(via || '').replace(/[,.;].*$/, '').split(/\s+/)
        .filter(x => x && !stop.test(x) && !/^\d+[a-z]?(\/[a-z0-9]+)?$/i.test(x) && !/^(n|snc|int|sc|scala)$/i.test(x));
      return (w[w.length - 1] || String(via || '').trim() || '—').replace(/[^0-9A-Za-z\u00C0-\u017F'\-]/g, '');
    },
    /** fascia da 15 minuti: "20:07" -> "20:00" */
    fascia(hhmm) {
      const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '')); if (!m) return '';
      const t = Number(m[1]) * 60 + Math.floor(Number(m[2]) / 15) * 15;
      return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
    },
    /** toglie minuti a un orario "20:15" */
    meno(hhmm, min) {
      const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '')); if (!m) return '';
      let t = Number(m[1]) * 60 + Number(m[2]) - min; if (t < 0) t += 1440;
      return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
    },
    /** elenco delle fasce del servizio */
    fasce(servizio) {
      const [da, a] = servizio === 'Pranzo' ? [11 * 60 + 45, 14 * 60 + 15] : [18 * 60 + 15, 22 * 60];
      const out = []; for (let t = da; t <= a; t += 15) out.push(String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'));
      return out;
    },

    /** distanza in km in linea d'aria */
    km(a, b) {
      const R = 6371, r = Math.PI / 180, dLa = (b[0] - a[0]) * r, dLo = (b[1] - a[1]) * r;
      const x = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2;
      return 2 * R * Math.asin(Math.sqrt(x));
    },
    /** minuti di guida stimati (strada ≈ 1,35 × linea d'aria a 35 km/h) */
    minuti: (a, b) => Math.max(1, Math.round(A.km(a, b) * 1.35 / A.VEL * 60)),
    pt: c => c && c.lat ? [c.lat, c.lng] : null,

    /** Ordine migliore delle consegne partendo da "inizio" e tornando in pizzeria.
        Fino a 7 consegne prova tutte le combinazioni (istantaneo), oltre usa "la più vicina". */
    ordina(inizio, cons) {
      const con = cons.filter(c => c.lat), senza = cons.filter(c => !c.lat);
      if (con.length < 2) return con.concat(senza);
      const costo = seq => { let t = 0, p = inizio; seq.forEach(c => { t += A.minuti(p, [c.lat, c.lng]) + A.SOSTA; p = [c.lat, c.lng]; }); return t + A.minuti(p, CASA); };
      let best = null;
      if (con.length <= 7) {
        const perm = (arr, pre) => {
          if (!arr.length) { const c = costo(pre); if (!best || c < best.c) best = { c, s: pre }; return; }
          arr.forEach((x, i) => perm(arr.slice(0, i).concat(arr.slice(i + 1)), pre.concat([x])));
        };
        perm(con, []);
        return best.s.concat(senza);
      }
      const resto = con.slice(), out = []; let p = inizio;
      while (resto.length) { resto.sort((a, b) => A.km(p, [a.lat, a.lng]) - A.km(p, [b.lat, b.lng])); const c = resto.shift(); out.push(c); p = [c.lat, c.lng]; }
      return out.concat(senza);
    },
    /** Orari stimati: arrivo a ogni consegna e rientro in pizzeria */
    eta(inizio, t0, seq) {
      const tappe = {}; let t = t0, p = inizio;
      seq.forEach((c, i) => { const q = A.pt(c) || p; t += (i ? A.SOSTA : 0) * 60000 + A.minuti(p, q) * 60000; tappe[c.id] = t; p = q; });
      const rientro = t + (seq.length ? A.SOSTA * 60000 : 0) + A.minuti(p, CASA) * 60000;
      return { tappe, rientro };
    },
    /** minuti di ritardo rispetto all'orario "PER LE" (null se non c'è) */
    ritardo(previsto, arrivo) {
      if (!/^\d{1,2}:\d{2}$/.test(previsto || '') || !arrivo) return null;
      const d = new Date(arrivo), [h, m] = previsto.split(':').map(Number);
      return Math.round((d.getHours() * 60 + d.getMinutes()) - (h * 60 + m));
    },

    /** Indirizzo → coordinate (OpenStreetMap, gratis). Prima la memoria del dispositivo, poi l'archivio comune su Firebase
        (un indirizzo trovato da un dispositivo vale per tutti), solo alla fine i servizi esterni, una richiesta per volta. */
    geocodifica(via, paese) {
      const q = ((via || '') + ', ' + (paese || "San Paolo d'Argon") + ', BG').replace(/\s+/g, ' ').trim(), k = 'geo:' + q.toLowerCase();
      const c = A.ls.get(k); if (c) return Promise.resolve(JSON.parse(c));
      const id = k.slice(4).replace(/[\/.#$\[\]]/g, '_').slice(0, 300);
      const comune = window.FB ? Promise.race([FB.leggi('indirizzi/' + id), new Promise(r => setTimeout(() => r(null), 2500))]).catch(() => null) : Promise.resolve(null);
      return comune.then(d => {
        if (d && typeof d.lat === 'number') { const p = [d.lat, d.lng]; A.ls.set(k, JSON.stringify(p)); return p; }
        A._coda = (A._coda || Promise.resolve()).then(() => { const att = 1100 - (Date.now() - (A._ultima || 0)); return att > 0 ? new Promise(r => setTimeout(r, att)) : null; })
          .then(() => A._geo(via, paese)).then(p => { A._ultima = Date.now();
            if (p && window.FB) FB.scrivi('indirizzi/' + id, { lat: p[0], lng: p[1], q: q.slice(0, 300), t: Date.now() }).catch(() => {});
            return p; });
        return A._coda;
      });
    },
    async _geo(via, paese) {
      const q = (via + ', ' + (paese || "San Paolo d'Argon") + ', BG').replace(/\s+/g, ' ').trim(), k = 'geo:' + q.toLowerCase();
      const c = A.ls.get(k); if (c) return JSON.parse(c);
      const vicino = p => p && A.km(p, CASA) < 40 ? p : null;
      let p = null;
      try {
        const r = await (await fetch('https://photon.komoot.io/api/?limit=1&lang=it&lat=' + CASA[0] + '&lon=' + CASA[1] + '&q=' + encodeURIComponent(q))).json();
        const f = r.features && r.features[0]; if (f) p = vicino([f.geometry.coordinates[1], f.geometry.coordinates[0]]);
      } catch (e) {}
      if (!p) try {
        const r = await (await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=it&q=' + encodeURIComponent(q))).json();
        if (r[0]) p = vicino([Number(r[0].lat), Number(r[0].lon)]);
      } catch (e) {}
      if (!p && window.API_URL) try { // OpenStreetMap non la trova: la cerca Google tramite lo script
        const r = await (await fetch(window.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn: 'geocodifica', a: [via, paese || "San Paolo d'Argon"] }) })).json();
        if (r.ok && r.r) p = vicino([Number(r.r[0]), Number(r.r[1])]);
      } catch (e) {}
      if (p) A.ls.set(k, JSON.stringify(p));
      return p;
    },

    /** Foto ridotta (jpeg) */
    comprimi(file, max) {
      return new Promise((ok, ko) => {
        const img = new Image(), url = URL.createObjectURL(file);
        img.onload = () => {
          const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
          ok(c.toDataURL('image/jpeg', 0.8));
        };
        img.onerror = ko; img.src = url;
      });
    },

    /** Riga di bolla → nostro articolo: prima il codice del fornitore (se è di un solo articolo), poi quello che propone la lettura. */
    abbinaBolla(x, l) {
      const norm = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), c = norm(x.cod), p = c ? l.filter(r => norm(r.cod) === c) : [];
      if (p.length === 1) return { r: p[0], sic: true };
      const r = x.i === '' || x.i == null ? null : l[Number(x.i)] || null;
      return { r, sic: !!r && x.sicuro !== false };
    },
    /** Quantità della bolla nel nostro formato. Calcolo fisso, niente stime: se il cambio non è scritto da nessuna parte ritorna null. circa = ricavata dal peso. */
    quantoNostro(q, um, desc, r) {
      if (q == null) return { n: null };
      const u = String(um || '').toUpperCase().trim(), f = String(r.formato || 'PZ').toUpperCase(), d = String(desc || '').toUpperCase(), c = String(r.contenuto || '').toLowerCase().replace(',', '.');
      const U = /^KG|^CHIL/.test(u) ? 'KG' : /^(CT|C|CRT|CS|CART.*|COLL.*)\.?$/.test(u) ? 'CARTONE' : /^(NR?|PZ|PEZZ.*)\.?$/.test(u) ? 'PZ' : u, t = n => ({ n: Math.round(n * 100) / 100 });
      if (U === f || (U === 'KG' && f === 'BUSTA' && /^1 kg/.test(c))) return t(q);
      const xct = (d.match(/(\d+)\s*PZ\s*X\s*CT/) || [])[1], pz = Number(xct || (c.match(/^(\d+)\s*pz/) || [])[1] || 0), peso = c.match(/^(\d+)\s*pz\s*x\s*([\d.]+)\s*(kg|g)\b/);
      if (f === 'CARTONE' && U === 'PZ' && pz) return t(q / pz);
      if (f === 'CARTONE' && U === 'KG' && peso) return t(q / (peso[1] * peso[2] / (peso[3] === 'g' ? 1000 : 1)));
      if (f === 'PZ' && U === 'CARTONE' && xct) return t(q * pz);
      const gr = (d.match(/^HAMBURGER.*GR\.?\s*(\d+)/) || [])[1];
      if (f === 'PZ' && U === 'KG' && gr) return { n: Math.round(q * 1000 / gr), circa: true };
      return { n: null };
    },
    /** Lettura veloce della foto con Gemini (Google). tipo: 'ordine' (comanda + scontrino) o 'km' (cruscotto). */
    async leggiFoto(dataUrl, tipo, chiave, modello, elenco) {
      if (!chiave) throw new Error('Lettura foto non attiva');
      const prompt = tipo === 'bolla'
        ? 'Foto di una BOLLA di consegna (DDT) di un fornitore alla pizzeria Amo la Pizza. Leggi TUTTE le righe di merce, nell\'ordine in cui sono scritte. Questi sono i nostri articoli, con un numero davanti: ' +
          (elenco || []).map((x, i) => i + ') ' + x).join('; ') + '. Rispondi solo JSON: {"righe":[{"cod":"codice articolo scritto in bolla o vuoto","desc":"descrizione come in bolla, senza codice","q":quantità scritta in bolla o null,"um":"unità scritta in bolla (KG, CT, NR, PEZZI...)","i":numero del nostro articolo che corrisponde o null,"sicuro":true o false}]}. ' +
          'Regole: copia le quantità esattamente come sono scritte in bolla, senza convertirle e senza inventarle. Abbinamento dubbio = sicuro false; nessun nostro articolo corrispondente = i null. I nomi del fornitore possono essere abbreviati o con la marca. Ignora prezzi, trasporto, cauzioni e note.'
        : tipo === 'merce'
        ? 'Foto di merce appena consegnata da un fornitore a una pizzeria (scatoloni, sacchi, confezioni, vaschette). Questo è l\'elenco di quello che era stato ordinato, con un numero davanti: ' +
          (elenco || []).map((x, i) => i + ') ' + x).join('; ') + '. Per ogni articolo dell\'elenco che vedi nella foto indica quante confezioni conti. Rispondi solo JSON: {"trovati":[{"i":numero dell\'elenco,"q":confezioni contate}],"altri":["prodotti visibili che non sono nell\'elenco"]}. Se non sei sicuro di un articolo non metterlo.'
        : tipo === 'nonRiscosso'
        ? 'Foto di uno SCONTRINO o preconto NON RISCOSSO della pizzeria Amo la Pizza (il cliente paga a fine mese). Rispondi solo JSON: {"cliente":"nome del CLIENTE, spesso scritto a mano, non Amo la Pizza e non Andrea Colnago","totale":totale da pagare, con il punto per i decimali}. Copia i dati come sono scritti, senza inventarli: quello che non si legge = "".'
        : tipo === 'fattura'
        ? 'Foto di una FATTURA emessa dalla pizzeria Amo la Pizza a un suo cliente. Rispondi solo JSON: {"numero":"numero della fattura, solo le cifre prima di eventuali barre","cliente":"nome o ragione sociale del CLIENTE a cui è intestata, non Amo la Pizza e non Andrea Colnago","totale":totale della fattura IVA compresa, con il punto per i decimali}. Copia i dati come sono scritti, senza inventarli: quello che non si legge = "".'
        : tipo === 'km'
        ? 'Foto del cruscotto di uno scooter o di un furgone. Leggi il CONTACHILOMETRI TOTALE (il numero più grande, non il parziale/trip). Rispondi solo JSON: {"km": numero intero oppure null}'
        : 'Foto di una COMANDA della pizzeria Amo la Pizza (San Paolo d\'Argon, BG). Lo scontrino fiscale può esserci accanto oppure NO: se manca, leggi tutto dalla sola comanda (la comanda riporta anche prezzi e "Totale"). Estrai i dati e rispondi solo JSON con queste chiavi: ' +
          '{"tipo":"DOMICILIO" o "ASPORTO" o "","numero":"numero ordine dopo N:","cliente":"nome cliente","via":"via e numero civico","paese":"paese (la riga sotto la via, prima del trattino)","telefono":"","previsto":"orario PER LE in formato HH:MM","importo":numero dopo "Totale:",' +
          '"pizze":numero dopo PIZ:,"burger":numero dopo BUR:,' +
          '"pagamento":"Contanti" oppure "SumUp","cassiere":"nome dopo OP.","note":"citofono, scala, piano se scritti"}. ' +
          'Regole: "PONY POS" o "Carte di credito" = SumUp; un codice "PIENISSIMO" in fondo = ordine dall\'app, quindi SumUp; "PONY CONTANTI" o altro = Contanti; se il pagamento non è scritto da nessuna parte = Contanti. Numeri non leggibili = 0, testi non leggibili = "". Rispondi SEMPRE con il JSON, anche se alcuni dati mancano.';
      // impostazione "pensiero" giusta per ogni generazione: 2.x = budget 0, 3.x e successivi = livello minimo
      const pensiero = (mod, liv) => /gemini-2\./.test(mod) ? { thinkingBudget: 0 } : { thinkingLevel: liv || 'minimal' };
      const prova = async (mod, liv) => {
        const gc = { temperature: 0, responseMimeType: 'application/json', thinkingConfig: pensiero(mod, liv) };
        const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + mod.replace(/^models\//, '') + ':generateContent?key=' + encodeURIComponent(chiave), {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: 'image/jpeg', data: dataUrl.split(',')[1] } }] }],
            safetySettings: ['HARASSMENT', 'HATE_SPEECH', 'SEXUALLY_EXPLICIT', 'DANGEROUS_CONTENT'].map(c => ({ category: 'HARM_CATEGORY_' + c, threshold: 'BLOCK_NONE' })),
            generationConfig: gc })
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) { const e = new Error((j.error && j.error.message) || ('errore ' + r.status)); e.status = r.status; throw e; }
        const parti = j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts;
        if (!parti) throw new Error('risposta vuota' + (j.candidates && j.candidates[0] ? ' (' + j.candidates[0].finishReason + ')' : ''));
        const t = parti.filter(p => !p.thought).map(p => p.text || '').join('');
        let o = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));
        if (Array.isArray(o)) o = o[0] || {};
        for (const k in o) if (o[k] === null) o[k] = '';
        return o;
      };
      const usa = async m => {
        try { return await prova(m); }
        catch (e) { if (/think/i.test(e.message)) return await prova(m, 'low'); throw e; } // se "minimal" non è accettato
      };
      const morto = e => e.status === 404 || /no longer|not found|not supported for generateContent|deprecat|is not available/i.test(e.message);
      // ordine: quello che ha già funzionato, poi i modelli veloci (Flash-Lite) e solo dopo i Flash normali
      let salvato; try { salvato = localStorage.getItem('alp_gemini_v2'); } catch (e) {}
      const lista = [salvato, 'gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3.5-flash', 'gemini-flash-latest']
        .filter((x, i, v) => x && !/gemini-2\.5-flash$/.test(x) && v.indexOf(x) === i);
      let ultimo;
      for (const m of lista) {
        try { const o = await usa(m); try { localStorage.setItem('alp_gemini_v2', m); } catch (e) {} return o; }
        catch (e) { ultimo = e; if (!morto(e)) { try { const o = await usa(m); localStorage.setItem('alp_gemini_v2', m); return o; } catch (e2) { ultimo = e2; if (!morto(e2)) throw e2; } } }
      }
      // ultima spiaggia: chiedo a Google l'elenco e prendo un Flash-Lite (veloce) o un Flash
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=' + encodeURIComponent(chiave));
      const j = await r.json().catch(() => ({}));
      const ver = n => parseFloat((n.match(/gemini-(\d+(\.\d+)?)/) || [0, 0])[1]);
      const m = (j.models || []).filter(x => (x.supportedGenerationMethods || []).includes('generateContent'))
        .map(x => x.name.replace(/^models\//, ''))
        .filter(n => /^gemini-.*flash/.test(n) && !/image|tts|live|audio|exp|8b/.test(n))
        .sort((x, y) => (/lite/.test(y) - /lite/.test(x)) || ver(y) - ver(x) || (/preview/.test(x) - /preview/.test(y)))[0];
      if (!m) throw ultimo || new Error('nessun modello disponibile');
      const o = await usa(m); try { localStorage.setItem('alp_gemini_v2', m); } catch (e) {} return o;
    },

    /** suono breve + vibrazione (nuova consegna, rider libero…) */
    suono(alto) {
      try {
        const C = A._ac || (A._ac = new (window.AudioContext || window.webkitAudioContext)());
        [0, .18].forEach((d, i) => { const o = C.createOscillator(), g = C.createGain(); o.frequency.value = (alto ? 988 : 784) + i * 200;
          g.gain.setValueAtTime(.0001, C.currentTime + d); g.gain.exponentialRampToValueAtTime(.3, C.currentTime + d + .02); g.gain.exponentialRampToValueAtTime(.0001, C.currentTime + d + .16);
          o.connect(g).connect(C.destination); o.start(C.currentTime + d); o.stop(C.currentTime + d + .18); });
      } catch (e) {}
      if (navigator.vibrate) navigator.vibrate([80, 60, 80]);
    },
    /** messaggio veloce in basso, non blocca niente */
    toast(t, err) {
      let d = A.$('#toast'); if (!d) { d = document.createElement('div'); d.id = 'toast'; document.body.appendChild(d); }
      d.textContent = t; d.className = 'on' + (err ? ' err' : ''); clearTimeout(A._tt); A._tt = setTimeout(() => d.className = '', 2600);
    },
    /** chiamata allo script Google: SOLO per il PIN (abilita il dispositivo), mai durante il lavoro */
    async pin(fn, pin) {
      const u = await Promise.race([FB.uid(), new Promise(r => setTimeout(() => r(null), 5000))]);
      const r = await fetch(window.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn, a: [pin], u }) })
        .then(r => r.json(), () => { throw new Error('Connessione assente: riprova'); });
      if (!r.ok) throw new Error(r.e); return r.r;
    }
  };
})();
