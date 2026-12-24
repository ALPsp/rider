/* ALP HUB · Gestione / Squadra ed editor mansioni */
'use strict';
/* ---------- GESTIONE ---------- */
function renderGestione() {
  if (!puo('squa')) return;
  const ult = {}; tutteTimbr.forEach(t => { ult[t.nome] = t; });
  const dentro = Object.values(ult).filter(t => t.tipo === 'entrata');
  $('#presN').textContent = dentro.length;
  $('#presenze').innerHTML = dentro.length ? dentro.map(t => `<div class="li"><span class="b8">${esc(t.nome)}</span><span class="s12 mut">dalle ${hm(new Date(t.ms))}${t.off ? ' · offline' : ''}</span></div>`).join('') : '<span class="s13 mut">Nessuno ha ancora timbrato.</span>';
  // mansioni scadute senza spunta, per chi ha timbrato oggi
  const dow = new Date().getDay(), ora = hm(new Date()), f = fascia(), out = [];
  Object.keys(ult).forEach(nome => Object.values(mansioni).forEach(m => {
    if (m.attiva === false || (m.giorni || []).indexOf(dow) < 0 || !(m.fascia === 'sempre' || m.fascia === f) || !(m.entro < ora)) return;
    if (tutteSpunte[oggi() + '__' + nome + '__' + m.id]) return;
    if ((m.ruoli || []).indexOf('tutti') < 0 && (m.ruoli || []).indexOf(ult[nome].r) < 0) return;
    out.push(`<div class="li"><span><b>${esc(m.titolo)}</b><br><span class="s12 mut">${esc(nome)} · entro le ${esc(m.entro)}</span></span></div>`);
  }));
  const rif = mansioneRifiuti();                              // rifiuti: basta che li porti fuori uno
  if (rif && rif.entro < ora && !Object.values(tutteSpunte).some(x => x.mid === 'rifiuti')) out.unshift(`<div class="li"><span><b>${esc(rif.titolo)}</b><br><span class="s12 mut">nessuno ha spuntato · entro le ${rif.entro}</span></span></div>`);
  $('#nonFatte').innerHTML = out.length ? out.join('') : '<span class="s13 mut">Tutto in regola.</span>';
  if (me.r === 'titolare') {                                  // titolari: tutte le mansioni di tutti, man mano che le spuntano
    const sp = Object.values(tutteSpunte).sort((a, b) => b.ms - a.ms);
    $('#dirN').textContent = sp.length + ' fatte oggi';
    $('#dirPers').innerHTML = Object.keys(ult).filter(n => ult[n].r !== 'titolare').map(nome => {
      const mie = Object.values(mansioni).filter(m => m.attiva !== false && (m.giorni || []).indexOf(dow) >= 0 && (m.fascia === 'sempre' || m.fascia === f) && ((m.ruoli || []).indexOf('tutti') >= 0 || (m.ruoli || []).indexOf(ult[nome].r) >= 0));
      const fatte = mie.filter(m => tutteSpunte[oggi() + '__' + nome + '__' + m.id]).length;
      return `<div class="li"><span class="b8">${esc(nome)}</span><span class="s13 mut">${fatte} di ${mie.length}${ult[nome].tipo === 'uscita' ? ' · uscito' : ''}</span></div>`;
    }).join('') || '<span class="s13 mut">Nessun dipendente ha timbrato oggi.</span>';
    $('#dirLista').innerHTML = sp.length ? sp.slice(0, 40).map(x => `<div class="li"><span><b>${esc(x.titolo || '')}</b><br><span class="s12 mut">${esc(x.nome)}${x.foto ? ' · 📷 foto' : ''}</span></span><span class="s13 b8">${hm(new Date(x.ms))}</span></div>`).join('') : '<span class="s13 mut">Ancora nessuna spunta oggi.</span>';
  }
  renderElenco();
}
function renderElenco() {
  if (me.r !== 'titolare') return;
  const l = Object.values(mansioni).sort((a, b) => (b.fascia === 'pranzo') - (a.fascia === 'pranzo') || String(a.entro).localeCompare(String(b.entro)) || String(a.gruppo || '').localeCompare(String(b.gruppo || '')) || (a.ordine || 0) - (b.ordine || 0));
  let gp = null;
  $('#mElenco').innerHTML = l.length ? l.map(m => {
    const g = m.gruppo || 'Senza gruppo', h = g !== gp ? `<span class="lab" style="display:block;margin-top:10px">${esc(g.toUpperCase())} · ${esc(m.fascia)} · entro ${esc(m.entro)}</span>` : ''; gp = g;
    return h + `<button class="li" data-ed="${m.id}" style="width:100%;border:none;background:none;text-align:left;padding:8px 0"><span><b>${esc(m.titolo)}</b><br><span class="s12 mut">${esc((m.ruoli || []).map(r => RUOLI[r] || 'Tutti').join(', '))} · ${(m.giorni || []).map(g => GG[g].slice(0, 2)).join(' ')}${m.foto ? ' · foto' : ''}</span></span></button>`;
  }).join('') : '<span class="s13 mut">Nessuna mansione: crea la prima con "+ Nuova".</span>';
}
$('#fRuoli').innerHTML = ['tutti', 'cassiere', 'rider', 'responsabile'].map(r => `<label><input type="checkbox" value="${r}"> ${r === 'tutti' ? 'Tutti' : RUOLI[r]}</label>`).join('');
$('#fGiorni').innerHTML = [1, 2, 3, 4, 5, 6, 0].map(g => `<label><input type="checkbox" value="${g}" checked> ${GG[g].slice(0, 1) + GG[g].slice(1).toLowerCase()}</label>`).join('');
function apriForm(m) {
  $('#mForm').classList.remove('hide'); $('#fDel').classList.toggle('hide', !m);
  $('#fId').value = m ? m.id : ''; $('#fTit').value = m ? m.titolo : ''; $('#fGru').value = m ? (m.gruppo || '') : ''; $('#fNota').value = m ? (m.nota || '') : '';
  $('#fGruL').innerHTML = Array.from(new Set(Object.values(mansioni).map(x => x.gruppo).filter(Boolean))).sort().map(g => `<option value="${esc(g)}">`).join(''); $('#fFascia').value = m ? m.fascia : 'cena'; $('#fEntro').value = m ? m.entro : '18:00'; $('#fFoto').checked = !!(m && m.foto);
  $$('#fRuoli input').forEach(x => x.checked = m ? (m.ruoli || []).indexOf(x.value) >= 0 : x.value === 'cassiere');
  $$('#fGiorni input').forEach(x => x.checked = m ? (m.giorni || []).indexOf(Number(x.value)) >= 0 : true);
  $('#fTit').focus();
}
$('#mNuova').onclick = () => apriForm(null);
$('#fAnn').onclick = () => $('#mForm').classList.add('hide');
$('#mElenco').onclick = e => { const b = e.target.closest('[data-ed]'); if (b) apriForm(mansioni[b.dataset.ed]); };
$('#mForm').onsubmit = async e => {
  e.preventDefault();
  const vecchia = mansioni[$('#fId').value] || {};
  const d = { gruppo: $('#fGru').value.trim(), nota: $('#fNota').value.trim(), ordine: vecchia.ordine || 99, titolo: $('#fTit').value.trim(), fascia: $('#fFascia').value, entro: $('#fEntro').value, foto: $('#fFoto').checked, attiva: true,
    ruoli: $$('#fRuoli input:checked').map(x => x.value), giorni: $$('#fGiorni input:checked').map(x => Number(x.value)), agg: Date.now() };
  if (!d.titolo || !d.ruoli.length || !d.giorni.length) return toast('Scrivi la mansione e scegli per chi e quali giorni', 1);
  const id = $('#fId').value || ('m' + Date.now().toString(36));
  try { await F.fs.setDoc(F.fs.doc(F.db, 'mansioni', id), d); $('#mForm').classList.add('hide'); toast('Mansione salvata'); } catch (err) { toast('Non salvata: ' + err.message, 1); }
};
$('#fDel').onclick = async () => { const id = $('#fId').value; if (!id || !confirm('Eliminare questa mansione?')) return; await F.fs.deleteDoc(F.fs.doc(F.db, 'mansioni', id)); $('#mForm').classList.add('hide'); toast('Eliminata'); };
