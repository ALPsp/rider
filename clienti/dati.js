/* Foto, allergeni, premi, news e collegamento con la gestione del menù */
const slug = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const CON_FOTO = 'andrea amortazza-sandwich patatine-m poke-m margherita americana-4-0 ciccio affumicata carbonara crudo porcini speck wow maliziosa number-one crispyno bell-italia peppino riccanza supreme happy-cow peace-and-love tiramisu-classico tiramisu-pistacchio tiramisu-caramello scrocchia-dolce serial-keller american-hype bloom falesia new-age coca-cola-lattina coca-cola-zero sprite marinara prosciutto diavola americana capricciosa amortazza bomba buna bufala bufalina 4-formaggi anse antica birra-n-banda bresaola divina ecstasy-love eretica evergreen focaccia-4-0 frutti-di-mare furmai gamberetti grana margherita-4-0 paradiso pomodorini romana rucola salame salmone salsiccia-e-friarielli san-paolo scamorza stuzzicosa tirolese tonno-e-cipolle trentina trevisana verdure verdure-4-0 zola-e-noci super-easy 30ino diablo capriccioso veg-life jalap-m anelli-di-cipolla-m pata-tornado pops-m ali-di-pollo-m fanta coca-cola-zero-senza-caffeina acqua-frizzante acqua-naturale coca-cola-bottiglia te-al-limone te-alla-pesca pepsi analcolica special-k-senza-glutine'.split(' ');
const STESSA_FOTO = {'patatine-l': 'patatine-m', 'ali-di-pollo-l': 'ali-di-pollo-m', 'anelli-di-cipolla-l': 'anelli-di-cipolla-m', 'jalap-l': 'jalap-m', 'pops-l': 'pops-m'};
const TUTTI = []; /* tutti i prodotti, con id = categoria-nome */
const LISTE = { pizze:PIZZE, burger:BURGER, sandwich:SANDWICH, ...ALTRI };
for (const [c, l] of Object.entries(LISTE)) for (const x of l) { x.c = c; x.id = c + '-' + slug(x.n); x.on = true; const f = STESSA_FOTO[slug(x.n)] || slug(x.n); x.foto = CON_FOTO.includes(f) ? 'foto/' + f + '.jpg' : ''; TUTTI.push(x); }
const ORIG = Object.fromEntries(TUTTI.map(x => [x.id, { p:x.p, on:true, foto:x.foto, d:x.d, i:[...x.i], pom:x.pom, moz:x.moz }]));
const ING0 = Object.fromEntries(Object.entries(ING).map(([k, x]) => [k, x[1]])), FINITI = new Set();
const COPERTINE = { pizze:'foto/andrea.jpg', burger:'foto/crispyno.jpg', poke:'foto/poke-m.jpg', sandwich:'foto/amortazza-sandwich.jpg', fritti:'foto/patatine-m.jpg', dolci:'foto/tiramisu-classico.jpg', birre:'foto/serial-keller.jpg', bibite:'foto/coca-cola-lattina.jpg' };

/* Modifiche fatte in "Gestione menù": documenti menu/<id prodotto> e menu/ing-<ingrediente> */
function applica(doc) {
  for (const x of TUTTI) { const m = doc[x.id] || {}, o = ORIG[x.id]; x.p = typeof m.p === 'number' ? m.p : o.p; x.on = m.on !== false; x.fin = !!m.fin; x.foto = /^(\/_blob\/|data:image\/(jpeg|png);base64,|foto\/|https:\/\/alpsp\.github\.io\/rider\/clienti\/foto\/)[^'"()\s<>]+$/.test(m.foto || '') ? m.foto : o.foto;
    if (x.c === 'pizze') { x.i = Array.isArray(m.i) ? m.i.filter(k => ING[k]) : [...o.i]; x.pom = m.pom ?? o.pom; x.moz = m.moz ?? o.moz; } else { x.d = typeof m.d === 'string' ? m.d : o.d; x.i = x.d ? x.d.split(',').map(t => t.trim()).filter(Boolean) : []; } }
  FINITI.clear(); for (const k in ING) { const m = doc['ing-' + k] || {}; ING[k][1] = typeof m.p === 'number' ? m.p : ING0[k]; if (m.on === false) FINITI.add(k); }
}
const disponibile = x => x.on && !x.fin && !(x.c === 'pizze' && x.i.some(k => FINITI.has(k)));

/* ---------- allergeni ---------- maiuscola = contiene, minuscola = può contenere (dipende dalla marca: va letta l'etichetta) */
const NOMI_AL = { G:'glutine', L:'latte', U:'uova', P:'pesce', C:'crostacei', M:'molluschi', N:'frutta a guscio', S:'soia', E:'sesamo', T:'senape', D:'sedano', F:'solfiti', A:'arachidi', I:'lupini' };
const AL = { 'prosciutto cotto':'ls', crudo:'', speck:'', 'salamino piccante':'l', 'salame dolce':'l', bresaola:'', pancetta:'', bacon:'', mortadella:'nls', salsiccia:'lf', wurstel:'lst', cotechino:'l',
  tonno:'P', 'filetti di tonno':'P', salmone:'P', gamberetti:'Cf', 'gamberi thai':'Cpf', 'frutti di mare':'Mcpf', acciughe:'P',
  mozzarella:'L', bufala:'L', stracciatella:'L', zola:'L', grana:'Lu', 'grana a scaglie':'Lu', scamorza:'L', branzi:'L', taleggio:'L', emmental:'L', quartirolo:'L', cheddar:'L', edamer:'L', fontina:'L', panna:'L',
  funghi:'f', porcini:'f', carciofi:'f', olive:'f', capperi:'f', pomodorini:'', pomodoro:'', rucola:'', insalata:'', melanzane:'', zucchine:'', peperoni:'', spinaci:'', friarielli:'f', trevisana:'', cipolle:'', aglio:'', origano:'',
  'patatine fritte':'g', uovo:'U', noci:'N', pistacchio:'N', 'salsa rosa':'Utp', manzo:'', ketchup:'d', maionese:'Ut', 'maionese veg':'ts', 'salsa bbq':'tdg', 'salsa cheddar':'Lu', 'salsa yogurt':'Lu', 'salsa greca':'Lu', 'salsa piccante':'td', 'mix di salse':'lutd',
  'riso basmati':'', 'riso nero':'', 'quinoa bio':'', 'insalata mista':'', 'pollo a filetti':'g', mandorle:'N', 'proteine vegane (chiedi se ci sono)':'sg', edamame:'S', carote:'', mais:'', ceci:'', fagioli:'', 'fagioli messicani':'', piselli:'', zenzero:'', 'anacardi tostati':'N', 'semi di sesamo':'E', 'semi di chia':'e', 'semi di girasole':'e', 'semi di papavero':'e',
  soia:'SG', teriyaki:'SG', yogurt:'Lu', tartara:'Utp', olio:'', aceto:'F', avocado:'' };
/* prodotti senza ricetta: solo quelli certi. Gli altri risultano "da completare" */
const AL_FISSI = { 'patatine-m':'g', 'patatine-l':'g', 'anelli-di-cipolla-m':'G', 'anelli-di-cipolla-l':'G', maionese:'Ut', ketchup:'d', 'salsa-bbq':'tdg', 'salsa-cheddar':'Lu', 'tiramisu-classico':'GUL', 'tiramisu-pistacchio':'GULN', 'tiramisu-caramello':'GULs', 'scrocchia-dolce':'GLNS' };
function uniscoAl(testi, extra) { let s = extra || '', mancano = []; for (const t of testi) { const a = AL[t.toLowerCase()]; a === undefined ? mancano.push(t) : s += a; }
  const si = Object.keys(NOMI_AL).filter(k => s.includes(k)); return { si, forse:Object.keys(NOMI_AL).filter(k => s.includes(k.toLowerCase()) && !si.includes(k)), mancano }; }
const alPizza = z => uniscoAl([...(z.pom ? ['pomodoro'] : []), ...(z.moz ? ['mozzarella'] : []), ...z.i.map(k => ING[k][0])], (z.base === 'sg' ? 'g' : 'G') + 'es');
function alProdotto(x) {
  if (x.c === 'pizze') return alPizza({ ...x, base:'classico' });
  if (x.c === 'burger') return uniscoAl(x.i, 'Geul'); if (x.c === 'sandwich') return uniscoAl(x.i, 'Ges');
  if (x.c === 'birre') return uniscoAl([], /senza glutine/i.test(x.n) ? 'g' : 'G'); if (x.c === 'bibite') return uniscoAl([], '');
  const f = AL_FISSI[slug(x.n)]; return f === undefined ? null : uniscoAl([], f);
}

/* Premi letti da Pienissimo il 21/12/2026 (raccolta "FIRST", oggi spenta) */
const PREMI = [[45,'Patatine L'],[65,'Bandidos M'],[95,'Birra Serial Keller 0,33'],[165,'2 dolci'],[255,'2 pizze e 2 bibite a scelta'],[333,'2 menù burger'],[555,'Cappello Amo la Pizza limited edition'],[777,'Maglietta Amo la Pizza limited edition'],[999,'Felpa Amo la Pizza limited edition'],[1444,'Cena per due persone'],[2222,'Un mese di pasti gratis']];
const NEWS = [
  { t:'Sai qual è il vero segreto della nostra pizza?', d:'Lievito madre, farine selezionate e almeno 48 ore di lievitazione.', x:'Frutto di 16 anni di esperienza, il nostro impasto unisce lievito madre e un mix di farine con germe di grano vivo e semi croccanti. Lievita per almeno 48 ore ad alta idratazione, regalando una base fragrante e leggera.', f:'foto/margherita.jpg', c:'pizze' },
  { t:'Che pasto sarebbe senza il crunch dei nostri fritti?', d:'Preparati al momento, dorati e tutti da condividere.', x:'C’è sempre spazio per un po’ di croccantezza. I nostri fritti vengono preparati al momento per aggiungere qualcosa di sfizioso al pasto: perfetti da condividere al tavolo o da accompagnare al tuo ordine.', f:'foto/patatine-m.jpg', c:'fritti' },
  { t:'Scopri il lato più crunchy della nostra pizza', d:'Un impasto leggero e gli ingredienti protagonisti: la schiacciata.', x:'La nostra pizza schiacciata parte da un impasto steso sottile e cotto con cura, pensato per essere leggero e super digeribile. La base lascia spazio agli ingredienti e al loro gusto.', f:'foto/wow.jpg', c:'pizze' }
];
const LINK = { instagram:'https://www.instagram.com/amolapizzadiandrea', spotify:'https://open.spotify.com/playlist/1JKSFLPB1VxOy4MhywDyLG', gioco:'https://giocoamolapizza.pages.dev', email:'amolapizzadiandrea@gmail.com', tel:'0354254044' };
/* Orari per giorno (0 = domenica), da Pienissimo, in minuti */
const APERTO = d => d === 0 ? [[1050,1350]] : [[d === 6 ? 660 : 630, 870],[1050,1350]];
const INFORMATIVA = 'bozza-2026-12-21';

/* ---------- calorie indicative ---------- kcal per porzione: grammi del Foglio ricette 2027 x valori medi. Impasto 250 g (150 g di farina). Peso di panino e scrocchiarella: da pesare */
const KC = { 'prosciutto cotto':80, crudo:125, speck:150, 'salamino piccante':180, 'salame dolce':170, bresaola:60, pancetta:170, bacon:170, mortadella:185, salsiccia:180, wurstel:135, cotechino:210, tonno:115, salmone:90, gamberetti:40, 'frutti di mare':55, acciughe:20,
  mozzarella:215, bufala:270, stracciatella:165, zola:130, grana:60, scamorza:200, branzi:150, taleggio:155, emmental:120, quartirolo:85, cheddar:135, edamer:100, panna:95, funghi:15, porcini:30, carciofi:25, olive:30, capperi:2, pomodorini:10, pomodoro:20, rucola:4, insalata:3, melanzane:10, zucchine:5, peperoni:10, spinaci:10, friarielli:50, trevisana:5, cipolle:10, aglio:3, origano:0,
  'patatine fritte':130, uovo:75, noci:100, pistacchio:60, 'salsa rosa':85, manzo:430, 'beyond burger':250, ketchup:15, maionese:105, 'salsa bbq':25, 'salsa cheddar':50, 'salsa yogurt':50, 'salsa greca':50, 'salsa piccante':20, 'mix di salse':60 };
const KC_FISSE = { 'patatine-m':330, 'patatine-l':550, 'coca-cola-lattina':140, 'coca-cola-zero':0, 'coca-cola-zero-senza-caffeina':0, 'acqua-naturale':0, 'acqua-frizzante':0 };
const sommaKc = (l, k0) => { let s = k0; for (const t of l) { const v = KC[t.toLowerCase()]; if (v === undefined) return null; s += v; } return Math.round(s / 10) * 10; };
const kcPizza = z => ['classico','canapa','farro'].includes(z.base) ? sommaKc([...(z.pom ? ['pomodoro'] : []), ...(z.moz ? ['mozzarella'] : []), ...z.i.map(k => ING[k][0])], 565 + 45) : null;
const kcProdotto = x => x.c === 'pizze' ? kcPizza({ ...x, base:'classico' }) : x.c === 'burger' ? sommaKc(x.i, 220) : KC_FISSE[slug(x.n)] ?? null;
