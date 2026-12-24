/* ALP HUB · Bacheca */
'use strict';
/* ---------- BACHECA: gruppi Generale, Casse, Rider, Responsabili ---------- */
const GRUPPI = { generale: 'Generale', casse: 'Casse', rider: 'Rider', responsabili: 'Responsabili' };
const gruppiMiei = () => me.r === 'rider' ? ['generale', 'rider'] : me.r === 'cassiere' ? ['generale', 'casse'] : ['generale', 'casse', 'rider', 'responsabili'];
let gSel = 'generale';
function renderBacheca() {
  if (!me) return;
  const gs = gruppiMiei(), visti = JSON.parse(localStorage.getItem('hub_visti') || '{}'), tutti = Object.values(msg);
  $('#bGruppi').innerHTML = gs.map(g => { const nuovi = tutti.filter(m => m.gruppo === g && m.ms > (visti[g] || 0) && m.autore !== me.nome).length;
    return `<label style="${g === gSel ? 'background:var(--ink);color:#fff' : ''}" data-gr="${g}">${GRUPPI[g]}${nuovi ? ` <b style="background:var(--rosso);color:#fff;border-radius:999px;padding:0 7px;font-size:12px">${nuovi}</b>` : ''}</label>`; }).join('');
  const lista = tutti.concat(Object.values(msgMiei).filter(m => m.stato === 'attesa')).filter(m => m.gruppo === gSel).sort((a, b) => a.ms - b.ms).slice(-60);
  $('#bLista').innerHTML = lista.length ? lista.map(m => {
    const mio = m.autore === me.nome, letti = Object.keys(m.letti || {}).length;
    return `<div style="align-self:${mio ? 'flex-end' : 'flex-start'};max-width:85%;background:${m.importante ? '#fdecea' : mio ? 'var(--lime2)' : 'var(--bg)'};border-radius:18px;padding:10px 14px;display:flex;flex-direction:column;gap:2px">
      <span class="s12 b8" style="color:${m.importante ? 'var(--rosso)' : 'var(--muted)'}">${m.importante ? 'IMPORTANTE · ' : ''}${esc(m.autore.split(' ')[0])} · ${dataIt(ymd(new Date(m.ms)))} ${hm(new Date(m.ms))}</span>
      <span style="white-space:pre-wrap;font-size:15px">${esc(m.testo)}</span>
      ${m.stato === 'attesa' ? '<span class="s12 b8" style="color:var(--muted)">In attesa della conferma di Andrea</span>' : ''}
      ${m.importante && capo() ? `<span class="s12 mut">Letto da ${letti}</span>` : ''}</div>`; }).join('') : '<span class="s13 mut">Nessun messaggio in questo gruppo.</span>';
  if ($('#v-bacheca').classList.contains('on')) { visti[gSel] = Date.now(); localStorage.setItem('hub_visti', JSON.stringify(visti)); }
  $('#bImpL').classList.toggle('hide', me.r !== 'titolare');
  $('#bInfo').textContent = me.r === 'titolare' ? '' : 'Parte dopo la conferma di Andrea';
  const att = Object.values(msgAttesa).sort((a, b) => a.ms - b.ms);
  $('#bAttesaC').classList.toggle('hide', !att.length); $('#bAttesaN').textContent = att.length;
  $('#bAttesa').innerHTML = att.map(m => `<div class="li" style="flex-direction:column;align-items:stretch;gap:4px;padding:8px 0"><span class="s12 b8 mut">${esc(m.autore)} → ${GRUPPI[m.gruppo]}</span><span style="white-space:pre-wrap">${esc(m.testo)}</span><div class="row" style="gap:8px"><button class="btn g" style="flex:1;height:40px;font-size:14px" data-mno="${m.id}">Rifiuta</button><button class="btn" style="flex:1;height:40px;font-size:14px" data-msi="${m.id}">Pubblica</button></div></div>`).join('');
  // pallino sulla barra
  const tot = tutti.filter(m => gs.indexOf(m.gruppo) >= 0 && m.ms > (visti[m.gruppo] || 0) && m.autore !== me.nome).length + att.length;
  const nb = $('#nav [data-go="bacheca"]'); if (nb) nb.style.boxShadow = tot ? 'inset 0 0 0 2px var(--rosso)' : '';
  controllaImportanti();
}
$('#bGruppi').onclick = e => { const l = e.target.closest('[data-gr]'); if (l) { gSel = l.dataset.gr; renderBacheca(); } };
$('#bInvia').onclick = async () => {
  const t = $('#bTesto').value.trim(); if (!t) return;
  const now = Date.now(), d = { gruppo: gSel, autore: me.nome, testo: t, ms: now, agg: now, stato: me.r === 'titolare' ? 'pubblicato' : 'attesa', importante: me.r === 'titolare' && $('#bImp').checked, letti: {} };
  try { await F.fs.addDoc(F.fs.collection(F.db, 'messaggi'), d); $('#bTesto').value = ''; $('#bImp').checked = false; toast(d.stato === 'attesa' ? 'Inviato ad Andrea per la conferma' : 'Messaggio inviato'); }
  catch (x) { toast('Non inviato', 1); }
};
document.addEventListener('click', async e => {
  const si = e.target.closest('[data-msi]'), no = e.target.closest('[data-mno]');
  if (si) await F.fs.updateDoc(F.fs.doc(F.db, 'messaggi', si.dataset.msi), { stato: 'pubblicato', ms: Date.now(), agg: Date.now() }).then(() => toast('Pubblicato'), () => toast('Errore', 1));
  if (no && confirm('Rifiutare il messaggio?')) await F.fs.deleteDoc(F.fs.doc(F.db, 'messaggi', no.dataset.mno)).then(() => toast('Rifiutato'), () => toast('Errore', 1));
});
/** Avviso importante non letto: blocca l'app finché non si preme "Ho letto". */
let bloccoId = null;
function controllaImportanti() {
  const m = Object.values(msg).filter(x => x.importante && x.autore !== me.nome && !(x.letti || {})[me.nome]).sort((a, b) => a.ms - b.ms)[0];
  bloccoId = m ? m.id : null;
  $('#blocco').classList.toggle('hide', !m);
  if (m) { $('#bloccoDa').textContent = m.autore + ' · ' + GRUPPI[m.gruppo] + ' · ' + dataIt(ymd(new Date(m.ms))); $('#bloccoTesto').textContent = m.testo; }
}
$('#bloccoOk').onclick = async () => {
  if (!bloccoId) return; const id = bloccoId;
  msg[id].letti = Object.assign({}, msg[id].letti, { [me.nome]: Date.now() }); controllaImportanti();
  F.fs.updateDoc(F.fs.doc(F.db, 'messaggi', id), { ['letti.' + me.nome]: Date.now() }).catch(() => toast('Conferma di lettura non salvata', 1));
};
