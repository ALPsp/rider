/* Menù dell'app clienti. Prezzi: Pienissimo/Z-Menù del 21/12/2026. Ingredienti: Foglio ricette 2027 (Maliziosa corretta con il tonno).
   ING = chiave: [nome, prezzo se aggiunto (null = non si può aggiungere), gruppo, colore, forma nel disegno] */
const ING = {
  cotto:['Prosciutto cotto',1.4,'s','#f0a3a0','fetta'], crudo:['Crudo',2,'s','#c4504a','fetta'], speck:['Speck',2,'s','#9d3a35','fetta'],
  salamino:['Salamino piccante',1.4,'s','#c1331f','disco'], salame:['Salame dolce',1.4,'s','#b9605a','disco'], bresaola:['Bresaola',2,'s','#8e2430','fetta'],
  pancetta:['Pancetta',1.4,'s','#d97a6c','striscia'], mortadella:['Mortadella',2,'s','#f3b5b0','fetta'], salsiccia:['Salsiccia',1.4,'s','#9c5b3c','cubo'], wurstel:['Wurstel',1.4,'s','#d98a66','disco'], cotechino:['Cotechino',null,'s','#a24b3c','disco'],
  tonno:['Tonno',1.4,'p','#c9a188','cubo'], salmone:['Salmone',2.5,'p','#f58b62','fetta'], gamberetti:['Gamberetti',1.9,'p','#f7a58a','anello'], frutti:['Frutti di mare',2,'p','#e3b29a','anello'], acciughe:['Acciughe',.9,'p','#7d6a5c','striscia'],
  bufala:['Bufala',1.9,'f','#ffffff','macchia'], stracciatella:['Stracciatella',1.9,'f','#fffdf5','macchia'], zola:['Zola',.9,'f','#dfe3cf','cubo'], grana:['Grana',1,'f','#f6dd8f','striscia'], scamorza:['Scamorza',1.4,'f','#e8b868','disco'], branzi:['Branzi',1.4,'f','#f1d271','cubo'], taleggio:['Taleggio',1.4,'f','#f0d9a0','cubo'], emmental:['Emmental',1,'f','#f7de86','cubo'], quartirolo:['Quartirolo',1,'f','#fbf6e6','cubo'], cheddar:['Cheddar',1,'f','#f29a1f','striscia'],
  funghi:['Funghi',.9,'v','#cdb598','fungo'], porcini:['Porcini',2.1,'v','#8f6237','fungo'], carciofi:['Carciofi',0,'v','#a9b06a','foglia'], olive:['Olive',1.2,'v','#3a3440','anello'], capperi:['Capperi',.5,'v','#5f7a35','punto'], pomodorini:['Pomodorini',1.4,'v','#e5392c','disco'], rucola:['Rucola',.9,'v','#3f8a35','foglia'], melanzane:['Melanzane',.9,'v','#5e3a63','disco'], zucchine:['Zucchine',.9,'v','#7fae4a','disco'], peperoni:['Peperoni',1,'v','#efb21c','striscia'], spinaci:['Spinaci',.9,'v','#2f6d35','foglia'], friarielli:['Friarielli',1.2,'v','#3d6b2c','foglia'], trevisana:['Trevisana',1.4,'v','#8b2950','foglia'], cipolle:['Cipolle',.9,'v','#d9a9c4','anello'], aglio:['Aglio',.5,'v','#fbf4dc','punto'],
  patatine:['Patatine fritte',2.5,'x','#f6c743','striscia'], uovo:['Uovo',1.4,'x','#ffb21e','uovo'], panna:['Panna',.9,'x','#fffaf0','macchia'], noci:['Noci',1.5,'x','#a5713f','cubo'], pistacchio:['Pistacchio',2,'x','#9dbb48','punto'], salsarosa:['Salsa rosa',.5,'x','#f4a58c','macchia'], origano:['Origano',0,'x','#5c7a3a','punto']
};
const GRUPPI = { s:'Carne e salumi', f:'Formaggi', v:'Verdure', p:'Pesce', x:'Sfizi' };
/* [id, nome, descrizione, differenza di prezzo, colore, forma] */
const BASI = [
  ['classico','Classico','Tonda, impasto contemporaneo',0,'#e9b96c','tonda'],
  ['singola','Scrocchiarella singola','Alta, in pala, croccante',3,'#dfa04e','ovale'],
  ['doppia','Scrocchiarella doppia','Rettangolare in pala, per 2-3 persone',6,'#dfa04e','pala'],
  ['schiacciata','Schiacciata','Sottile e croccante',0,'#eec583','sottile'],
  ['canapa','Canapa bio','Tonda, impasto alla canapa',2.5,'#a99a5e','tonda'],
  ['farro','Farro bio','Tonda, impasto al farro',2.5,'#c08e50','tonda'],
  ['sg','Senza glutine','Tonda, base senza glutine',3.5,'#f0d6a4','tonda']
];
const P = (n, p, b, i) => ({ n, p, pom: b.includes('P'), moz: b.includes('M'), i: i ? i.split(' ') : [] });
const PIZZE = [
  P('Margherita',6.9,'PM',''), P('Marinara',6.4,'P','aglio origano'), P('Prosciutto',7.9,'PM','cotto'), P('Diavola',7.9,'PM','salamino'),
  P('Americana',9.9,'PM','wurstel patatine'), P('Americana 4.0',9.9,'PM','wurstel patatine cheddar pancetta'), P('Capricciosa',9.4,'PM','cotto funghi carciofi olive origano'),
  P('Amortazza',9.9,'M','mortadella pistacchio stracciatella'), P('Andrea',9.9,'PM','salamino zola porcini grana'), P('Bomba',9.4,'PM','cotto funghi salamino'), P('Buna',9.9,'PM','speck grana'),
  P('Bufala',8.9,'PM','bufala'), P('Bufalina',9.9,'PM','bufala pomodorini'), P('4 Formaggi',8.9,'PM','emmental quartirolo zola grana'), P('Affumicata',9.4,'M','scamorza speck'),
  P('Anse',8.9,'P','zucchine salamino grana'), P('Antica',9.9,'PM','zucchine carciofi olive origano'), P("Birra 'n' Banda",9.4,'PM','taleggio cotechino'), P('Bresaola',8.9,'PM','bresaola'),
  P('Carbonara',9.9,'PM','pancetta uovo grana'), P('Ciccio',9.9,'PM','salsiccia funghi zola grana'), P('Crudo',8.9,'PM','crudo'), P('Del Pescatore',10.4,'PM','salmone panna pomodorini origano'),
  P('Divina',10.4,'PM','emmental quartirolo zola grana crudo'), P('Ecstasy Love',9.4,'PM','cotto salamino grana'), P('Eretica',9.4,'','cotto gamberetti grana salsarosa'),
  P('Evergreen',8.9,'','melanzane zucchine peperoni spinaci grana origano'), P('Focaccia 4.0',6.4,'','origano grana'), P('Frutti di mare',9.9,'PM','frutti'), P('Furmai',9.9,'PM','emmental quartirolo zola grana branzi'),
  P('Gamberetti',8.9,'PM','gamberetti'), P('Grana',8.4,'PM','grana'), P('Maliziosa',9.9,'PM','tonno rucola pomodorini'), Object.assign(P('Margherita 4.0',9.9,'PM',''), { d:'Pomodoro e mozzarella, tutto a crudo', solo:1 }),
  P('Pancetta',8.9,'PM','pancetta'), P('Paradiso',9.9,'PM','cotto porcini grana'), P('Pomodorini',8.4,'PM','pomodorini'), P('Porcini',9.9,'PM','porcini'), P('Romana',9.4,'PM','acciughe olive capperi origano'),
  P('Rucola',8.4,'PM','rucola'), P('Salame',8.9,'PM','salame'), P('Salmone',9.9,'PM','salmone'), P('Salsiccia e friarielli',8.9,'M','salsiccia friarielli'), P('San Paolo',9.9,'PM','branzi salsiccia porcini grana'),
  P('Scamorza',8.4,'PM','scamorza'), P('Speck',8.9,'PM','speck'), P('Stuzzicosa',9.9,'PM','salamino capperi acciughe olive origano'), P('Tirolese',9.9,'PM','wurstel speck'), P('Tonno e cipolle',8.9,'PM','tonno cipolle'),
  P('Trentina',9.9,'PM','emmental quartirolo zola grana uovo speck'), P('Trevisana',8.9,'PM','trevisana grana'), P('Verdure',8.9,'PM','melanzane zucchine peperoni spinaci grana'), P('Verdure 4.0',9.4,'P','melanzane zucchine peperoni spinaci carciofi olive funghi'),
  P('Wow',9.4,'','crudo pomodorini bufala grana'), P('Zingara',9.9,'PM','peperoni olive acciughe capperi origano grana'), P('Zola e noci',9.4,'PM','zola noci')
];
const X = (n, p, d) => ({ n, p, d: d || '', i: d ? d.split(', ') : [] });
const BURGER = [
  X('Number One',8.9,'Manzo, cheddar, insalata, pomodoro, ketchup, maionese, salsa BBQ'), X('Crispyno',9.4,'Manzo, bacon, cheddar, ketchup, maionese, salsa cheddar, salsa BBQ'),
  X("Bell'Italia",9.9,'Manzo, bacon, grana, insalata, pomodoro, salsa cheddar, salsa yogurt'), X('Peppino',9.9,'Manzo, bacon, cheddar, salamino piccante, salsa cheddar, salsa piccante'),
  X('Riccanza',11.4,'Manzo, bacon, cheddar, insalata, pomodoro, ketchup, maionese, salsa BBQ, salsa cheddar'), X('Supreme',11.4,'Manzo, bacon, edamer, grana, porcini, ketchup, salsa greca'),
  X('Happy Cow',10.5,'Beyond Burger, grana, insalata, pomodoro, mix di salse'), X('Peace and Love',10.5,'Beyond Burger, edamer, insalata, pomodoro, salsa yogurt')
];
const MENU_BURGER = 4; /* differenza tra burger e burger in menù */
const SANDWICH = [
  X('Best Classic',8.9,'Crudo, fontina, maionese'), X('Super Easy',8.9,'Prosciutto cotto, fontina, maionese'), X('30ino',9.4,'Speck, mozzarella, maionese'), X('Diablo',9.4,'Prosciutto cotto, fontina, salamino piccante, salsa piccante'),
  X('Capriccioso',9.4,'Prosciutto cotto, mozzarella, funghi, carciofi, olive'), X('Veg Life',9.4,'Mozzarella, zucchine, melanzane, peperoni, maionese veg'), X('Amortazza sandwich',9.9,'Mortadella, stracciatella, pistacchio'), X('MyGamberetto',9.9,'Prosciutto cotto, mozzarella, insalata, gamberetti, salsa rosa')
];
const ALTRI = {
  fritti:[X('Patatine M',3.4),X('Patatine L',4.4),X('Pata Tornado',5.4),X('We Love Pata',5.9),X('Ali di pollo M',5.4),X('Ali di pollo L',9.4),X('Anelli di cipolla M',5.9),X('Anelli di cipolla L',9.9),X('Bandidos M',5.4),X('Bandidos L',9.4),X('Jalap M',5.4),X('Jalap L',9.4),X('Pops M',5.4),X('Pops L',9.4),X('Ketchup',.6),X('Maionese',.6),X('Salsa BBQ',.6),X('Salsa cheddar',.6),X('Salsa harissa hot',.6)],
  dolci:[X('Tiramisù classico',5.5),X('Tiramisù pistacchio',6),X('Tiramisù caramello',6),X('Scrocchia dolce',6)],
  birre:[X('Serial Keller',5),X('American Hype',5),X('Bloom',5),X('Falesia',5),X('New Age',5),X('Special K senza glutine',5),X('Analcolica',4.5)],
  bibite:[X('Acqua naturale',1.5),X('Acqua frizzante',1.5),X('Coca-Cola lattina',3.4),X('Coca-Cola Zero',3.4),X('Coca-Cola Zero senza caffeina',3.4),X('Coca-Cola bottiglia',5.9),X('Fanta',3.4),X('Sprite',3.4),X('Pepsi',3.4),X('Tè al limone',3.4),X('Tè alla pesca',3.4)]
};
const POKE = {
  misure:[['M','Poke M',9.9],['L','Poke L',13.9]],
  passi:[
    ['Base',{M:[1,1],L:[2,2]},['Riso basmati','Riso nero','Quinoa bio','Insalata mista']],
    ['Proteine',{M:[1,1],L:[2,2]},['Salmone','Filetti di tonno','Gamberi thai','Pollo a filetti','Bresaola','Mandorle','Proteine vegane (chiedi se ci sono)']],
    ['Ingredienti',{M:[0,4],L:[0,4]},['Edamame','Carote','Mais','Pomodorini','Ceci','Fagioli','Fagioli messicani','Piselli','Peperoni','Carciofi','Olive','Zenzero','Anacardi tostati','Semi di sesamo','Semi di chia','Semi di girasole','Semi di papavero']],
    ['Condimento',{M:[0,1],L:[0,2]},['Soia','Teriyaki','Yogurt','Maionese','Tartara','Olio','Aceto']],
    ['Extra',{M:[0,4],L:[0,4]},[['Avocado',1],['Stracciatella',1],['Pistacchio',1],['Bufala',.5],['Mozzarella',.5],['Grana a scaglie',.5]]]
  ]
};
const CATEGORIE = [['pizze','Pizze'],['burger','Burger'],['poke','Poke'],['sandwich','Sandwich'],['fritti','Fritti'],['dolci','Dolci'],['birre','Birre'],['bibite','Bibite']];

