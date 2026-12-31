/* ALP HUB · pagina Permessi app (solo Andrea) */
'use strict';
/* ---------- PERMESSI APP (solo Andrea): si salvano subito in permessi/<nome>; chi ha l'app aperta li vede cambiare in diretta ---------- */
const PSEZ = [['Per tutti', [['timbra', 'Timbratura', 'entrata e uscita'], ['sett', 'La tua settimana', 'i suoi turni e le richieste'], ['mans', 'Mansionario', 'solo le sue mansioni'], ['form', 'Formazione', 'manuale e quiz'], ['bach', 'Bacheca', 'i messaggi dei suoi gruppi']]],
  ['Lavoro', [['cons', 'Consegne', 'app rider'], ['arr', 'Arrivo merce', 'foto della bolla e spunte'], ['ord', 'Nuovo ordine', 'ordini ai fornitori'], ['squa', 'Squadra', 'presenze, richieste, mansioni non fatte']]],
  ['Soldi e prezzi', [['cassaS', 'Incasso pranzo', 'scrive il pranzo e le fatture del giorno'], ['cassa', 'Chiusure', 'incassi, contanti, non riscossi, fatture', 1], ['prod', 'Prodotti', 'prezzi, ricette, food cost', 1]]]];
let permD = {}, permS = [], permN = '';
const permSu = (p, id) => { const v = (permD[p.n] || {})[id]; return (p.r[0] !== 'titolare' || id === 'guarda') && typeof v === 'boolean' ? v : daRuolo(p.r, id); };
const permFermo = (p, id) => id === 'guarda' ? p.n === ANDREA : p.r[0] === 'titolare' || (id === 'cons' && !p.r.includes('rider'));
function renderPermessi() {
  if (!$('#v-permessi').classList.contains('on')) return;
  const p = permS.find(x => x.n === permN) || permS.find(x => x.r[0] !== 'titolare') || permS[0];
  $('#pmP').classList.toggle('hide', !p); if (!p) { $('#pmN').textContent = 'Carico i nomi…'; return; }
  permN = p.n; const primi = permS.map(x => x.n.split(' ')[0]);
  $('#pmN').innerHTML = permS.map(x => { const n = Object.keys(permD[x.n] || {}).length, f = x.n.split(' ')[0]; return `<button data-pmn="${esc(x.n)}" aria-pressed="${x === p}">${esc(primi.filter(y => y === f).length > 1 ? x.n : f)}<small>${esc(RUOLI[x.r[0]] || x.r[0])}${n ? ' · ' + n + (n === 1 ? ' cambio' : ' cambi') : ''}</small></button>`; }).join('');
  $('#pmT').textContent = p.n; $('#pmR').textContent = p.r[0] === 'titolare' ? 'Titolare · vede sempre tutto' + (permSu(p, 'guarda') ? ', ma non può modificare niente' : '') : 'Tocca un blocco per accenderlo o spegnerlo';
  $('#pmS').innerHTML = (p.r[0] === 'titolare' && p.n !== ANDREA ? [['Modifiche', [['guarda', 'Solo guardare', 'vede tutto, non modifica niente']]]] : []).concat(PSEZ).map(([t, l]) => `<span class="lab" style="display:block;margin-top:12px;font-size:13px">${t}</span>` + l.map(([id, n, d, soldi]) => { const su = permSu(p, id), f = permFermo(p, id); return `<button class="pmB" role="switch" data-pmb="${id}" aria-checked="${su}" ${f ? 'disabled' : ''}><b>${n}</b><small>${id === 'cons' && f ? 'solo per i rider' : d}</small>${soldi && su && !f ? '<i>Attenzione: vede i soldi</i>' : ''}</button>`; }).join('')).join('');
  $('#pmZ').classList.toggle('hide', !Object.keys(permD[p.n] || {}).length);
}
async function permSalva(n, o) {
  if (!F) return toast('Non collegato: riprova', 1);
  const r = F.fs.doc(F.db, 'permessi', n);
  try { await (Object.keys(o).length ? F.fs.setDoc(r, o) : F.fs.deleteDoc(r)); toast('Salvato'); } catch (e) { console.log(e); toast('Non salvato: riprova', 1); }
}
$('#v-permessi').addEventListener('click', e => {
  const a = e.target.closest('[data-pmn]'), b = e.target.closest('[data-pmb]'), p = permS.find(x => x.n === permN);
  if (a) { permN = a.dataset.pmn; renderPermessi(); scrollTo(0, 0); return; }
  if (e.target.closest('#pmZ')) { permSalva(permN, {}); return; }
  if (!b || !p || permFermo(p, b.dataset.pmb)) return;
  const id = b.dataset.pmb, su = !permSu(p, id), o = Object.assign({}, permD[p.n] || {});
  if (su && id === 'cassa' && !confirm(p.n + ' vedrà incassi, contanti e chiusure, e potrà scrivere i contanti contati. Accendo?')) return;
  if (su && id === 'prod' && !confirm(p.n + ' vedrà ricette e costi, e potrà cambiare i prezzi di vendita. Accendo?')) return;
  if (su === daRuolo(p.r, id)) delete o[id]; else o[id] = su;
  permSalva(p.n, o);
});
