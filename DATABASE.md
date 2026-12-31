# Database unico di Amo la Pizza — mappa (bozza 14/12/2026)

Un solo database in tempo reale: **Firebase Firestore, progetto `alp-hub-9cfb0`**.
Tutte le app (ALP HUB staff, app rider, centrale cassa, poi cassa iPad e app clienti) leggono e scrivono qui.
Ogni schermata scrive prima sul telefono (cache locale) e sincronizza in sottofondo: **tutto istantaneo**.

Regole decise da Andrea:
- **Login unico, graduale**: un PIN per persona per hub, rider e cassa; i vecchi PIN restano validi finché non è passato tutto.
- **Articoli con nomi nostri** + abbinamento ai codici di ogni fornitore (si confrontano i prezzi tra fornitori).
- **Fogli Google = copia di backup notturna** (leggibile), il database comanda.
- **Foto di bolle e fatture su Drive** (amolapizzadiandrea), nel database solo il link.
- **Fornitori, articoli, prezzi, ricette, magazzino e tutto lo storico li vedono solo i titolari** (Andrea, Meris). I responsabili caricano bolle, spuntano la merce e fanno gli ordini, senza vedere nient'altro.
- I prezzi stanno comunque in raccolte separate Per questo i prezzi stanno in raccolte separate:
  Firestore non può nascondere un singolo campo, può solo vietare una raccolta intera.

Legenda accessi: **T** = titolari · **R** = responsabili · **C** = cassieri · **D** = rider · **tutti** = chiunque ha fatto l'accesso · **script** = solo lo script Google.

---

## 1. Persone e accessi

| Raccolta | Cosa contiene | Legge | Scrive |
|---|---|---|---|
| `permessi/{nome}` | blocchi dell'app accesi/spenti per la persona, solo se diversi dal ruolo; `_STAFF` = elenco nomi e ruoli | la persona (solo il suo), Andrea | Andrea (`_STAFF`: script) |
| `persone/{id}` *(nuova)* | anagrafica unica: nome, ruoli `[titolare, responsabile, cassiere, rider, pizzaiolo, cucina]`, attivo, telefono, data assunzione | T, R (solo nome e ruoli) | T |
| `sessioni/{uid}` *(nuova, sostituirà `accessi` e `staffAccessi`)* | telefono abilitato dopo nome + PIN: persona, ruoli | il telefono stesso | script |
| `accessi/{uid}` *(esistente, app rider/centrale)* | resta finché le app rider e centrale non usano `sessioni` | il telefono stesso | script |
| `staffAccessi/{uid}` *(esistente, hub)* | resta finché l'hub non usa `sessioni` | il telefono stesso | script |
| `push/{nome}` *(esistente)* | token notifiche | — | la persona |

I PIN **non** stanno nel database: restano nel Foglio "ALP HUB – Dipendenti" e li controlla lo script.

## 2. Staff (esistenti, invariate)

`staffOrari`, `staffEccezioni`, `timbrature`, `mansioni`, `spunte`, `fotoMansioni`, `richieste`, `messaggi`, `verifiche`.
Vedi CLAUDE.md, sezione ALP HUB.

## 3. Rider e consegne (esistenti, invariate)

`consegne`, `giri`, `turni`, `versamenti`, `rider`, `km`, `posizioni`, `scambi`, `foto`, `indirizzi`, `config`, `segreti`, `quiz`, `stato`, `hub`.

## 4. Fornitori, articoli, ordini, bolle *(nuove)*

| Raccolta | Cosa contiene | Legge | Scrive |
|---|---|---|---|
| `fornitori/{id}` | nome, WhatsApp, giorni d'ordine e di consegna, note (es. Laura: ordine dom-mar-gio sera, consegna lun-mer-ven) | T | T |
| `articoli/{id}` | catalogo unico della merce con **nomi nostri**: nome, categoria, unità (KG/PZ/LT), contenuto confezione, fornitore abituale, scorta minima, scorta weekend (ven-dom), attivo | T | T |
| `catalogoOrdini/{fornitore}` | solo l'elenco della merce di ogni fornitore (nome, unità) per compilare l'ordine: niente prezzi, niente storico | T, R | T |
| `codiciFornitore/{id}` | abbinamento articolo ↔ codice del fornitore (es. FIOR DI LATTE = Laura FSMSFILA0200) | T | T |
| `prezzi/{id}` | prezzo per articolo e fornitore: prezzo listino, sconti, netto, valido dal, fonte (listino / fattura). Lo storico resta: un documento per ogni cambio | T | T, script |
| `ordiniFornitori/{id}` | fornitore, data, chi lo prepara, righe `{articolo, quantità}`, stato (bozza → inviato su WhatsApp → arrivato), testo del messaggio | T; R solo gli ordini aperti (da ricevere, per spuntare la merce) | T, R (Marco, Mattia, Michela, Antonello) |
| `bolle/{id}` | fornitore, data e numero DDT (letti dalla foto), chi l'ha caricata, foto (link Drive), righe lette `{articolo, quantità}`, ordine collegato, esito controllo (mancanze, doppioni) | T | T, R (caricano e basta, non vedono nessuna bolla) , script (lettura foto) |
| `fatture/{id}` | fornitore, numero, data, totale, bolle collegate, righe con prezzi, **controllo prezzi** (pagato vs listino) | T | T, script |

Flusso: **ordine** (cosa manca rispetto alla scorta) → **bolla** (cosa è arrivato) → **fattura** (quanto l'abbiamo pagato) → **prezzi** e **magazzino** si aggiornano da soli.

## 5. Prodotti, ricette, food cost *(nuove)*

| Raccolta | Cosa contiene | Legge | Scrive |
|---|---|---|---|
| `prodotti/{id}` | il menù unico: codice Z-Menù, nome, categoria, descrizione, allergeni, prezzo, prezzo nel menù, varianti, attivo, foto, ingredienti, pomodoro, mozzarella; `_INGREDIENTI` = prezzi e disponibilità degli ingredienti | tutti (anche app clienti) | T |
| `ricette/{prodottoId}` | righe `{ingrediente, quantita}` (grammi o pezzi), `costoDiretto` (prodotti senza ricetta), `costoVisto`, `storiaPrezzi`; `_INGREDIENTI` = costi, fornitori, allergeni, disponibilità | T | T |
| `foodCost/{prodottoId}` | calcolato: costo ingredienti, food cost %, data calcolo | T | script |

Il food cost oggi è nel Foglio "ORDINI FORNITORI GENERALI DEFINITIVO 2027" (schede FOOD COST, FC RICETTE, FC INGREDIENTI):
quando si passa al database, quel Foglio diventa la copia di backup.

## 6. Magazzino *(nuove)*

| Raccolta | Cosa contiene | Legge | Scrive |
|---|---|---|---|
| `giacenze/{articoloId}` | quantità in casa, ultimo aggiornamento | T | script, T |
| `movimenti/{id}` | articolo, tipo (carico da bolla / scarico da vendita tramite ricetta / inventario / scarto), quantità, riferimento, chi, quando | T | script, T, R (inventario e scarto) |

## 6b. Chiusure (dal 2027)

| Raccolta | Cosa contiene | Legge | Scrive |
|---|---|---|---|
| `pranzo/{data}` | incasso del pranzo, non riscossi, uscite; `_clienti` = nomi per la tendina | T; chi ha `cassaS` solo oggi | `cassaS` una volta sola; T corregge; `_clienti` script |
| `cassa/{data}` | chiusura di Andrea e Meris, scelte del confronto | T | T |
| `fattureEmesse/{id}` | numero, cliente, totale, giorno, `drive` = link alla copia | T; `cassaS` quelle del pranzo di oggi | come `pranzo`; serve la foto con lo stesso id |
| `fotoFatture/{id}` | foto della fattura | T, chi l'ha fatta | T, `cassaS` |

## 7. Vendite e clienti *(predisposte, per cassa iPad e app clienti)*

| Raccolta | Cosa contiene | Legge | Scrive |
|---|---|---|---|
| `comande/{id}` | canale (banco, tavolo, asporto, domicilio, app), righe, totale, "PER LE", cliente, stato, numero scontrino fiscale (Z-Menù o Epson) | T, R, C | C, T, app clienti |
| `clienti/{id}` | dati del cliente, indirizzi, punti | T (e il cliente stesso) | cliente, T |
| `tavoli/{id}` | stato dei tavoli e prenotazioni | T, R, C | C, T |

Il fiscale fa fede per i **totali**; statistiche e dettagli vengono da `comande`, con controllo incrociato.

## 8. Report *(nuove)*

| Raccolta | Cosa contiene | Legge | Scrive |
|---|---|---|---|
| `report/{aaaa-Wnn}` | report settimanale: ore timbrate vs turni, ritardi e straordinari, mansioni non fatte, km rider, incassi vs obiettivi | T | script |

Il report parte ogni lunedì alle 7:00 via email ad amolapizzadiandrea (Andrea e Meris) ed è visibile nella dashboard dei titolari.

---

## Ordine dei lavori
1. Questa mappa + regole — **fatto**.
2. Regole pubblicate nella console Firebase il 14/12/2026 (ok di Andrea). `script/firestore.rules` = regole online.
3. Caricare articoli, fornitori, prezzi e ricette dal Foglio "ORDINI FORNITORI GENERALI DEFINITIVO 2027".
4. Modulo fornitori nell'hub (bolle + ordini su WhatsApp), poi spegnere il vecchio hub Apps Script.
5. Menù da Z-Menù in `prodotti`.
6. Dashboard titolari + report del lunedì.
7. Più avanti: mansionari completi, cassa iPad, app clienti, magazzino in tempo reale.

## Modulo fornitori nell'hub (14/12/2026)
- `ordiniFornitori`: { fornitore, nomeFornitore, righe:[{id,nome,formato,q}], stato: bozza → inviato → ricevuto, creatoDa, creato, data, note,
  spunte:{idArticolo: quantità arrivata}, ricevutoDa }. Nuovo ordine dall'hub = crea bozza e la passa a inviato, poi apre WhatsApp col testo.
  Arrivo senza ordine = bozza vuota chiusa come ricevuto con righe q:0 (tutto "non ordinato").
- Nuovo ordine (uguale alla vecchia app "Fai ordine"): si scrive quanto c'è in casa, ordina = scorta − in casa; giovedì e venerdì vale la scorta weekend. Scorte SOLO dal Foglio
  DEFINITIVO 2027 (colonne C e D): `hubScorte_` in Sync.gs le copia in `catalogoOrdini` (`scorta`, `scortaWe`, `cod` e `nf` = codice e nome del fornitore, mai i prezzi) ogni 15 min. Bolla → articolo: `ALP.abbinaBolla` (codice, poi lettura); conversioni: `ALP.quantoNostro` (calcolo fisso, null se non si sa). Righe ordine: anche `casa` e `scorta`.
- Arrivo merce: foto della bolla → `ALP.leggiFoto(…, 'bolla')` → elenco della merce in bolla da spuntare → alla chiusura `controlloBolla()` confronta contato/bolla/ordine. Risultato in `note`:
  riga "Controllo da bolla", differenze "• …", "SEGNALAZIONE: …" ("Hai qualcosa da indicare?"): notifica ad Andrea e Meris e report del lunedì. Niente più foto della merce.
- `bolle`: { tipo: bolla | merce, img (jpeg in base64, < 900 KB), fornitore, ordine, data, ms, caricataDa, differenze:[testo] }. Le vede solo il titolare.
- Titolari: Gestione › "Arrivi merce" (ultimi 14 giorni, differenze dall'ordinato). Notifica push e prezzi da fattura: da fare nello script.
- `fatture/<idFileDrive>` (solo titolari): fatture Laura Catering lette dallo script ({fornitore, nome, data, url, righe:[{codice,nome,um,q,prezzoLordo,sconto,netto,listinoPrima,diff,stato,applicato}], aumenti, decisioni:{codice: accetta|contesta|ignora}}).
  "accetta" → lo script aggiorna LAURA CATERING!I (listino) e FC INGREDIENTI!D (in proporzione) nel Foglio DEFINITIVO 2027.
