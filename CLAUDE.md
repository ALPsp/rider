# APP RIDER – Amo la Pizza · istruzioni per Claude

Proprietario: Andrea Colnago (non programmatore). Rispondi in italiano, conciso, chiedi prima delle scelte che costano,
consuma pochi token, mostra un mock-up prima di cambiare la grafica, metti la stima token in fondo.

## Dove sta cosa
- Sito (GitHub Pages, repo `ALPsp/rider`, branch `main`): `rider/` app rider · `centrale/` centrale cassa (iPad) ·
  `manuale/` · `comune.js` funzioni comuni · `fb.js` Firebase. Copie di riserva: `rider-vecchia/`, `centrale-vecchia/`.
- Database in tempo reale: Firebase progetto `alp-hub-9cfb0` (consegne, rider, giri, versamenti, indirizzi, stato).
- Motore pesante: Apps Script "APP RIDER – Amo la Pizza" (account amolapizzadiandrea),
  id `16YeNCF-BdIs8-KkRIEDsKCR1TY1dedwCZo_Xcu9D8ID3Ywg6n9P8oF2D`.
  File nel progetto: `Codice.gs` (= `script/Codice-v6.gs` del repo) e `Sync.gs` (= `script/Sync.gs`).
  `script/Codice.gs` e `script/Firebase.gs` del repo sono vecchi: non usarli.
- Web app (doPost): deployment `AKfycbwzKqDFmwR66rYvYyHV4Ih1mdb4jtuXlwYGJskz69RNnCKwuONjjDLgIU8nRQBmYwJf` (versione 10 del 15/11/2026).
- Foglio "APP RIDER – Amo la Pizza" id `1y_QIAARjBJAY_qAK6heMKlGDiiowUwjcI2huT8jM8W8`
  (schede Rider, Accessi, Giri, Consegne, Turni, Versamenti, Premiazioni, Report, Impostazioni). Leggibile col connettore Google Sheets.

## Aggiornare il sito (centrale / rider)
1. Clona il repo, modifica, controlla la sintassi JS (estrai gli `<script>` e `new Function(...)`).
2. Alza la versione cache in `centrale/sw.js` (o `rider/sw.js`): `alp-vN` → `alp-vN+1`.
3. Commit + `git push` su `main`: GitHub Pages pubblica in 1–2 minuti. Il sandbox non apre github.io: verifica dal browser della app.

## Aggiornare lo script Google (senza incollare il codice a mano)
1. Modifica `script/Codice-v6.gs` / `script/Sync.gs` nel repo, controlla la sintassi (`cat Sync.gs Codice-v6.gs` → `new Function`), push.
2. Browser della app (built-in): apri `https://script.google.com/u/1/home/projects/<id>/edit` (account /u/1/).
3. Con `javascript_tool`: `monaco.editor.getModels()` → `file_1.js` = Codice.gs, `file_4.js` = Sync.gs.
   - PRIMA confronta l'online col repo (può essere stato cambiato a mano): calcola nel browser solo le righe diverse,
     non scaricare il file intero (supera i limiti).
   - Se identico a parte le tue modifiche: `fetch('https://raw.githubusercontent.com/ALPsp/rider/<commit>/script/...')`
     e `model.pushEditOperations` con tutto il testo. Altrimenti applica solo sostituzioni esatte (ognuna trovata 1 volta).
4. Salva: pulsante "Salva progetto su Drive". Trigger e report usano subito il codice salvato.
5. Se cambia `doPost`/`api_()` (funzioni chiamate dalle pagine): Esegui il deployment → Gestisci deployment → Modifica (matita)
   → Versione: Nuova versione → Esegui il deployment. Imposta prima il viewport a 1280x800, poi rimettilo "desktop".
6. Verifica: chiama l'exec URL dal browser con `fetch(POST, text/plain, {fn, a})`; per le funzioni interne aggiungi una
   funzione temporanea, eseguila dall'editor (seleziona il file giusto, poi la funzione), controlla il Foglio, poi TOGLILA e risalva.
7. Allinea il repo all'online alla fine.

## Regole di Amo la Pizza da rispettare
- "PER LE 19:00" = arrivo tra 19:00 e 19:15. Fasce da 15 min; limite 20 pizze o 20 burger per fascia (consigliato 15).
- Sosta al cliente 3 min (Impostazioni SOSTA_CLIENTE_MIN). Fondo cassa rider 80,05 €, versano tutto a fine turno.
- Voto tempi per giro intero: Google andata + 3 min a consegna + Google ritorno contro partenza→rientro; in linea = 8, ±0,5 al minuto (0–10).
- Puntualità: se il rider esce già in ritardo (partenza + Google non entra nella fascia) la consegna NON conta per lui.
  Causa dell'uscita in ritardo (colonne Consegne "Uscita in ritardo (min)", "Causa ritardo uscita"):
  1) Cassiere se la fascia era già piena quando ha preso l'ordine; 2) Rider se era ancora in giro; 3) Pizzeria / Cucina.
- Report 14:30 e 22:30 via email: per rider km, contanti, SumUp, discrepanze (Versamenti: Atteso/Differenza);
  sezione USCITA PRODOTTI CUCINA (per reparto); classifica mensile nella pagella del giorno 1.
- Centrale: striscia consegne scorrevole, filtro per fascia (si apre su quella attuale) + stato
  (Da assegnare, In giro, Consegnate, 🥡 Asporto, Cestino). Elimina = cestino recuperabile, resta chi/quando.
  Tutti i cassieri possono modificare/riaprire/cambiare rider anche dopo la consegna; i rider no.
- Indirizzi: prima OpenStreetMap, poi Google tramite lo script (`geocodifica`, solo paese giusto ed entro 25 km);
  le vie trovate restano in Firebase `indirizzi/` per tutti.
- Nei materiali per i dipendenti non deve mai comparire la chiave Gemini. Non guardare mai le password di Andrea.
- Prima di cancellare dati chiedi conferma; prima di dire che una cosa esiste, controlla.

## ALP HUB (app unica staff) — cartella `hub/`
- Indirizzo: https://alpsp.github.io/rider/hub/ · stessa Firebase e stesso script dell'app rider, ma il personale sta nel Foglio separato
  "ALP HUB – Dipendenti" (id nella proprietà script `HUB_FOGLIO`): schede Staff (PIN), Orari settimanali, Eccezioni, Timbrature, Spunte.
- Accesso: nome + PIN (scheda Staff), lo script scrive `staffAccessi/<uid>` (nome, r = titolare|responsabile|cassiere|rider).
- Orari: settimana tipo che vale SEMPRE (finché Andrea non la cambia dall'app o la persona è Attivo=NO) → Firebase `staffOrari/<nome>` (LUN..DOM, "17:00-22:00", due turni con virgola).
  Eccezioni → `staffEccezioni/<aaaa-mm-gg>` (chiuso, speciali = JSON {nome: "orario" | "+orario in più" | "" riposo}). Si modificano dall'app (Gestione, solo titolari); il Foglio è una copia.
- Altro su Firebase: `timbrature`, `mansioni`, `spunte`, `fotoMansioni` (→ Drive "ALP HUB – Foto mansioni"), `push/<nome>` (token notifiche).
- Script: sezione "ALP HUB" in fondo a `script/Sync.gs` (`installaHub3`, `hubNomi`, `hubAccedi`, trigger `hubOrario` ogni 15 min, `hubPromemoria` ogni minuto). Regole in `script/firestore.rules` (da pubblicare nella console Firebase).
- Regole: raggio GPS 50 m, tieni premuto 2 s (con vibrazione), posizione solo alla timbratura; promemoria 3 min prima e 20 min dopo la fine. Fluida NON si usa.
  Chiedere sempre ad Andrea prima di decidere regole nuove (orari, durate, ecc.). Cache: alza `hub/sw.js` hub-vN a ogni modifica.

- Permessi app (Gestione, SOLO Andrea): blocchi `timbra sett mans form bach cons arr ord squa cassa prod`. `permessi/<nome>` contiene solo le differenze dal ruolo (true/false); base dei ruoli in `daRuolo()` (hub/index.html)
  e in `puo(k, base)` (firestore.rules): se si cambia una, cambiare anche l'altra. `permessi/_STAFF` = nomi e ruoli, lo scrive `hubStaffPermessi_` ogni 15 min. I titolari vedono sempre tutto. `cassaS` = "Incasso pranzo" (il pulsante lo vedono anche i titolari, tranne chi può solo guardare).
  Formazione e Consegne nascondono solo il pulsante (manuale e app rider hanno un loro indirizzo). Regole di prima: `script/firestore-prima-dei-permessi.rules`.

- File dell'app (divisi il 24/12/2026): `hub/index.html` = solo pagina; `hub/hub.css`; `hub/js/` un file per sezione (base, dati, oggi, permessi, fornitori, cassa, gestione, notifiche, richieste, bacheca, orari, avvio per ultimo),
  script normali che condividono le variabili: niente nomi doppi tra file. `hub/js/locale.js` = tutto quello che cambia da un locale all'altro. File nuovo → aggiungerlo in index.html e in `hub/sw.js`.
- Script: `hubOrario` (timbrature, spunte, foto, orari, accessi) e lavori separati `lavoroCassa`, `lavoroFornitori`, `lavoroReport`, ognuno ogni 15 min (`installaLavori` li crea). Un lavoro nuovo pesante = funzione sua con `hubLavoro_`, non dentro `hubOrario`.
- Prezzi dalle bolle: `prezziBolle_` (dentro lavoroFornitori) legge i prezzi dalla foto in `bolle` per tutti tranne Laura (che ha le fatture), confronta con `prezzi/_BOLLE-<fornitore>` o col listino del Foglio, scrive `fatture/bolla-<id>`, avvisa solo Andrea e Meris.
  I prezzi si leggono SOLO nello script, mai sul telefono dei dipendenti. "Accetta" aggiorna Foglio e costo in `ricette/_INGREDIENTI` (`prezziFoodCost_`, collegamento per codice dalla scheda FC INGREDIENTI).
- Solo guardare: `permessi/<nome>.guarda` = vede ma non modifica (Luisa Rota e Stefano Colnago). Ogni regola di scrittura nuova in firestore.rules deve avere `scrive()`.
- Prima Amo la Pizza; la versione da vendere ad altri locali viene dopo: intanto non scrivere dati del locale nelle sezioni, metterli in `locale.js`.

- Rifiuti (calendario comune 2027, senza pannolini e assorbenti per scelta di Andrea): `rifiutiDel(g)`, copia uguale in `hub/js/oggi.js` e `script/Sync.gs`. Notifica alle 17:30 della sera prima a rider di turno la sera + tutti i responsabili;
  mansione automatica fissata in alto 17:30–18:30 (spunta `mid: 'rifiuti'`). Vale SOLO per il 2027: a dicembre serve il calendario nuovo.

## Database unico 2027
- Mappa di tutte le raccolte, chi legge e chi scrive: `DATABASE.md`. Regole online = `script/firestore.rules` (pubblicate il 14/12/2026; `firestore-2027.rules` è la stessa versione). Console: /u/1/ (account amolapizzadiandrea), editor CodeMirror: `document.querySelector('.cm-content').cmView.view`.
- Prezzi, costi, fatture in raccolte separate visibili solo ai titolari. Food cost oggi nel Foglio "ORDINI FORNITORI GENERALI DEFINITIVO 2027" (id 1qus5JtV4pdLXR4Q-IirQAJXwO98Ye9cnR9R7Gz-XeyU).

## Cassa (titolari)
- Foglio "CHIUSURA 2027" id `1r6Ou_58Lbcis2juvt1-Kh5lHInUQDFW6SGIlEIMV8qc` (schede Chiusura dal 1/12/2026, Riepilogo mesi, Fondi e regole; Andrea fa la chiusura ogni mattina 8–10): lo script (`hubCassa_` in Sync.gs, ogni 15 min)
  riempie i giorni vuoti da report Z-Menù (PDF "REPORT DEL GIORNO" su Drive) e SumUp, scrive i contanti contati dall'app (Firebase `cassa/<data>`), copia in `report/cassa`.
- "MODULO CHIUSURA 2026" (`1jixC70tpDJeHIGjWG7esV96lgsxWVBB7Ss4kqqbre8E`) è archivio: SOLO LETTURA, non scriverci mai.
- Non riscossi: da Z-Menù (colonna I del Foglio), tolti dai contanti attesi. Cliente: `cassa/<data>.nr` = [{c, e}]; se manca si leggono le note "NR Cliente 10,60 €" (colonna U → `nrNote`).
  Elenco clienti: scheda "Clienti a fattura" + `cassa/_clienti`. Fatture di fine mese: `cassa/fatture-<aaaa-mm>`. Mai i nomi dei clienti nel repo (è pubblico).
- Fondi fissi: importi SOLO in Firebase `cassa/_fondi` ({voci:[{n,e}], nota}), mai nel codice o in questo file (repo pubblico).
- Dal 2027 nessuno scrive nel Foglio (ora si chiama "MODULO CHIUSURA 2027"): tutto dall'app. `hub/js/pranzo.js` = maschera "Incasso pranzo" (blocco `cassaS`, una volta salvato lo cambiano solo i titolari), fatture con foto obbligatoria e `contiGiorno` (copia uguale in Sync.gs).
  `cassa.js` = chiusura di Andrea e Meris con confronto tra i loro numeri e quelli automatici; gli automatici si vedono solo dopo il salvataggio. Raccolte: `pranzo/<data>`, `cassa/<data>`, `fattureEmesse`, `fotoFatture`.
  `chiusureNelFoglio_` riempie le schede Modulo (stesse colonne del 2026 + CONTROLLO), Confronto e Chiusura, solo nelle caselle senza formula. NON spostare le colonne di quelle schede. `pranzo.rider` = contanti versati dal rider nel cassettone (colonna AS di Modulo): solo controllo, non entra nei conti; `riderAtteso` (AT) viene da `riderPranzo_` (consegne in contanti del pranzo, `pranzo/_rider`). Fondo del cassettone in `pranzo/_clienti.fondo`. "Contanti che dovresti avere nel cassettone" lo vedono SOLO Andrea e Meris, mai i cassieri. Corrispettivi e "Pranzo e cena" sono solo formule.
Dal 1/1/2027 (`DA_2027` in pranzo.js, `CH_DAL` in Sync.gs). Il pulsante "Incasso pranzo" compare ai cassieri solo se quel giorno sono in turno a pranzo (`diPranzo`, cambi confermati compresi).
  Non riscossi del pranzo: foto dello scontrino obbligatoria (`pranzo.nr[].f` = `fotoFatture/<id>`, copiata su Drive il giorno dopo); `pranzo.note` = nota libera.
  La scheda "Modulo" si chiama ora "Foglio chiusura"; "Operatori" = elenco di chi sta in cassa (copia in `LOCALE.operatori`).
  MODULO CENA (deciso con Andrea il 31/12/2026, da costruire dopo il suo ok all'immagine): fatture e non riscossi solo con foto; SumUp per rider proposto dalle consegne; contanti di ogni rider = fondo 80,05 (che ridà alla cassa) + incasso, il rider conferma dalla sua app; con due cassieri chiude chi finisce più tardi; acceso solo per Andrea e Meris, agli altri lo accende Andrea.
- 02/01/2027: operatore della sera proposto dai turni (`opSera`), spunta "Ok, va bene: so io" sulle differenze (`cassa/<data>.diffOk`, solo Andrea e Meris, decade se cambia un numero). Foglio chiusura: AU-AX link del giorno (`linkGiorno_`), AY differenza confermata; Arrotondamento = contanti che ho - attesi (formula); dove non c'è niente si scrive 0.
  **DA PUBBLICARE nello script online**: le modifiche a Sync.gs del 02/01/2027 (link, zeri, diffOk) sono solo nel repo. Togliere questa riga dopo averle pubblicate.
- Riquadri di Chiusure e Gestione: classe `piega` + `data-piega`, testata `.testa` (si aprono e chiudono, il telefono ricorda). I riquadri nuovi vanno fatti così.
- Parole di Andrea: "patty" o "pezzi di carne", mai "polpette"; la pagina Cassa si chiama "Chiusure".

## App clienti (`clienti/`) — VERSIONE DI PROVA, gli ordini non partono
- `menu.js` + `dati.js` = menù di partenza, allergeni, calorie; `app.js` = tutto il resto. Sul sito legge in diretta la raccolta `prodotti`
  (prezzo, attivo, foto, ingredienti, pomodoro, mozzarella, descrizione); `prodotti/_INGREDIENTI` = prezzo e disponibilità degli ingredienti.
- Gestione: NON più qui, si fa in `hub/prodotti/`. `prodotti/{id}.finito` = contiene un ingrediente finito (non ordinabile).
- QR tavoli: `clienti/#tavolo-1` … `#tavolo-9`.
- La stessa raccolta `prodotti` va usata dall'app presa ordini della cassa. ATTENZIONE: `carica2027()` in Sync.gs sovrascrive per intero i
  documenti `prodotti` (cancellerebbe foto e ingredienti): prima di rilanciarla va cambiata per aggiornare solo i suoi campi.
- Nome e cognome obbligatori per tutti (anche al tavolo). "Ti serve la fattura?" in cassa: prima solo la P.IVA; se trovata compila da sola nome e sede, se no chiede nome azienda, tipo, sede, email, codice univoco (facoltativo), telefono; la fattura la emette la pizzeria. Ricerca nel VIES: `verificaIva` in Sync.gs, pubblicata il 21/12/2026 (deployment versione 16; per tornare indietro scegliere la 15).
- Ancora da fare: login vero, ordini in `comande`, punti sul server (servono regole Firestore nuove, solo con ok di Andrea).

## Prodotti (`hub/prodotti/`, solo titolari) — scheda prodotto unica
- Un solo posto per prezzo, foto, ricetta in grammi, costi, disponibilità; un Salva aggiorna insieme `prodotti/{id}` (pubblico) e `ricette/{id}` (titolari).
- Costi ingredienti: `ricette/_INGREDIENTI` (`ingredienti.{NOME}` = c, u, f, a, k, st stima, da fonte, fin finito). Se manca si parte da `foodCost/_INGREDIENTI`.
- **IL SITO È PUBBLICO: mai mettere costi, fornitori o grammi nei file del repo** (`ingredienti.js` ha solo unità, allergeni, calorie, chiave dell'app clienti).
- Regola di Andrea: il prezzo di vendita non cambia MAI da solo; se i costi salgono compare solo "Proposta di aumento" (confronto con `costoVisto`).
- Da ora la fonte è il database, non più le schede FC del Foglio. NON rilanciare `carica2027()`: sovrascrive prodotti e ricette.

## Controlli automatici (31/12/2026)
- Avviso "Collegamento fermo": `hubGuardiano_` in Sync.gs, dentro `hubPromemoria`, ogni 15 min dalle 8 alle 23. `hubBackup` salva anche ricette, prezzi, ordini, fatture, chiusure.
- Report del lunedì: lo script prepara solo il file "Report lunedi ALP HUB.txt" (Drive, cartella "ALP HUB – Report"); il report unico lo manda Claude (attività programmata, 7:15). Niente email.
- Registro bolle: `prezziBolle_` legge ogni foto (anche Laura) e scrive una riga per articolo nel Foglio "Registro bolle ALP HUB" (proprietà script `registro_bolle`).
- Primo del mese 10:08: promemoria unico (fatture dal cassetto fiscale + movimenti banca, cartella Drive "DA CONTROLLARE - fatture e banca"). Il 10 alle 15:08: controllo del mese prima (bolle, fatture, banca), poi il mese è chiuso.
- Controllo del mese: `controlloMese_` in fondo a Sync.gs (timer `lavoroControllo` ogni 5 min) + `hub/js/controllo.js` (Gestione, solo titolari, tieni premuto 2 s). Documento `fatture/_CONTROLLO-<aaaa-mm>` (`chiesto`, `stato`, `fatto`, `chiuso`, `esito` JSON). Il 10 dalle 14:30 gira da solo, chiude il mese e scrive "Controllo del mese.txt" nella cartella "ALP HUB – Report"; alle 15:08 Claude lo legge e manda il riassunto. L'abbinamento (`ctrlAbbina_`, `ctrlBanca_`, `ctrlXml_`) è fatto di funzioni pure, si prova con node.
- Archivio del mese: `archivioMese_` / `arcSposta_` in fondo a Sync.gs (stesso timer). Solo a mese chiuso e dopo il sì nell'app (`archivia` nel documento del controllo). Drive "ARCHIVIO – Amo la Pizza"/<mese>; la foto esce da `bolle` (campo `img`) solo se la copia riletta è identica, al suo posto resta `drive` = link. Fatture e cruscotti si spostano, niente si cancella e niente si comprime (deciso con Andrea il 31/12/2026).
- Script delle mail: progetto separato "ORGANIZZA MAIL" (senza titolo, id `12oN70LXWn1tHwYxZoL3mGDjulHttzJGBYm4_vCbubML86Vs8IkupAomy`), non è nel repo. `nomeLibero_`: più documenti nello stesso giorno → (2), (3).
