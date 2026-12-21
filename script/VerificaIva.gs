/** App clienti · fattura: cerca la partita IVA italiana nell'archivio europeo VIES.
    ATTENZIONE: molte partite IVA italiane attive NON sono iscritte al VIES, quindi valida:false NON vuol dire "inesistente".
    Per attivarla: incollarla in Sync.gs, aggiungere `verificaIva: verificaIva` in api_() (Codice.gs), nuova versione del deployment. */
function verificaIva(piva) {
  piva = String(piva || '').replace(/\D/g, '');
  if (!/^\d{11}$/.test(piva)) throw new Error('Partita IVA non valida');
  const c = CacheService.getScriptCache(), k = 'iva_' + piva, x = c.get(k); if (x) return JSON.parse(x);
  const conta = Number(c.get('iva_n') || 0); if (conta > 120) throw new Error('Troppe richieste');      // freno: al massimo 120 ricerche ogni 10 minuti
  c.put('iva_n', String(conta + 1), 600);
  const r = UrlFetchApp.fetch('https://ec.europa.eu/taxation_customs/vies/rest-api/ms/IT/vat/' + piva, { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Archivio non disponibile');
  const d = JSON.parse(r.getContentText()), p = function (t) { t = String(t || '').replace(/\s+/g, ' ').trim(); return /^-*$/.test(t) ? '' : t; };
  if (d.userError && !/^(VALID|INVALID)$/.test(d.userError)) throw new Error('Archivio non disponibile');
  const o = { valida: d.isValid === true, nome: p(d.name), indirizzo: p(d.address) };
  c.put(k, JSON.stringify(o), 21600); return o;
}
