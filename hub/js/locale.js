/* ALP HUB · dati del locale: tutto quello che cambia da un locale all'altro sta qui.
   Il collegamento al database è in ../fb.js; regole e script hanno la loro copia del nome del proprietario. */
'use strict';
window.API_URL = 'https://script.google.com/macros/s/AKfycbwzKqDFmwR66rYvYyHV4Ih1mdb4jtuXlwYGJskz69RNnCKwuONjjDLgIU8nRQBmYwJf/exec';
const LOCALE = {
  posizione: [45.6860723, 9.7990781], raggio: 50,     // timbratura: posizione e metri di distanza
  proprietario: 'Andrea Colnago',                      // l'unico che cambia i permessi
  operatori: ['Andrea', 'Meris', 'Michela', 'Lorenzo', 'Camilla', 'Sofia'],      // chi può stare in cassa (stesso elenco nella scheda Operatori del Foglio)
  titolari: ['Andrea', 'Meris'],                      // spuntano le differenze; non proposti da soli come operatori della sera
  fornitori: [['laura-catering', 'Laura Catering'], ['santoriello', 'Santoriello'], ['silvagel', 'Silvagel'], ['vismara', 'Vismara'], ['metro', 'Metro'], ['cartorobica', 'Cartorobica'], ['eredi-pulizia', 'Eredi pulizia'], ['amazon', 'Amazon']]
};
