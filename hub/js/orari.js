/* ALP HUB · orari settimanali ed eccezioni */
'use strict';
/* ---------- ORARI ED ECCEZIONI (titolari) ---------- */
const nomiStaff = () => JSON.parse(localStorage.getItem('hub_nomi') || '[]');
function renderOrariEd() {
  if (me.r !== 'titolare') return;
  const sel = $('#oNome'), cur = sel.value, nomi = Array.from(new Set(nomiStaff().concat(Object.keys(orari)))).sort();
  sel.innerHTML = nomi.map(n => `<option ${n === cur ? 'selected' : ''}>${esc(n)}</option>`).join('');
  $('#ePers').innerHTML = nomi.map(n => `<option>${esc(n)}</option>`).join('');
  mostraOrari();
}
function mostraOrari() {
  const o = orari[$('#oNome').value] || {};
  $('#oGiorni').innerHTML = ['LUN', 'MAR', 'MER', 'GIO', 'VEN', 'SAB', 'DOM'].map(g => `<div class="row"><span class="b8 s13" style="width:44px">${g}</span><input data-g="${g}" value="${esc(o[g] || '')}" placeholder="riposo" style="padding:10px"></div>`).join('');
}
$('#oNome').onchange = mostraOrari;
$('#oSalva').onclick = async () => {
  const n = $('#oNome').value; if (!n) return;
  const d = {}; let ok = true;
  $$('#oGiorni input').forEach(x => { const v = x.value.replace(/\s/g, '').replace(/–/g, '-'); if (v && !/^(\d\d:\d\d-\d\d:\d\d)(,\d\d:\d\d-\d\d:\d\d)*$/.test(v)) ok = false; d[x.dataset.g] = v; });
  if (!ok) return toast('Formato orario: 17:00-22:00 (due turni separati da virgola)', 1);
  try { await F.fs.setDoc(F.fs.doc(F.db, 'staffOrari', n), d); toast('Orari di ' + n.split(' ')[0] + ' salvati'); } catch (e) { toast('Non salvati', 1); }
};
function renderEcc() {
  if (me.r !== 'titolare') return;
  const ks = Object.keys(ecc).filter(k => k >= oggi()).sort();
  $('#eLista').innerHTML = ks.length ? ks.map(k => { const e = ecc[k], d = new Date(k + 'T12:00'); let sp = {}; try { sp = e.speciali ? JSON.parse(e.speciali) : {}; } catch (x) {}
    const txt = (e.chiuso ? 'Locale chiuso' : '') + (e.blocco ? (e.chiuso ? ' · ' : '') + 'Ferie bloccate' : '') + (e.chiuso ? '' : (e.blocco && Object.keys(sp).length ? ' · ' : '')) + Object.keys(sp).map(n => n.split(' ')[0] + ': ' + (sp[n] ? (sp[n].charAt(0) === '+' ? 'in più ' + sp[n].slice(1) : sp[n]) : 'riposo')).join(' · ');
    return `<div class="li"><span><b>${GGL[d.getDay()].slice(0, 3)} ${d.getDate()} ${MESI[d.getMonth()].slice(0, 3)}</b><br><span class="s12 mut">${esc(txt)}</span></span><button class="btn g" style="height:36px;font-size:13px" data-edel="${k}">Togli</button></div>`; }).join('') : '<span class="s13 mut">Nessuna eccezione in programma.</span>';
}
$('#eTipo').onchange = () => $('#eRiga').classList.toggle('hide', ['chiuso', 'blocco'].indexOf($('#eTipo').value) >= 0);
$('#eRiga').classList.add('hide');
$('#eSalva').onclick = async () => {
  const k = $('#eData').value, tipo = $('#eTipo').value; if (!k) return toast('Scegli la data', 1);
  const e = Object.assign({}, ecc[k] || {}); let sp = {}; try { sp = e.speciali ? JSON.parse(e.speciali) : {}; } catch (x) {}
  if (tipo === 'chiuso') e.chiuso = 'si';
  else if (tipo === 'blocco') e.blocco = 'si';
  else {
    const n = $('#ePers').value, v = $('#eOra').value.replace(/\s/g, '').replace(/–/g, '-');
    if (tipo !== 'rip' && !/^\d\d:\d\d-\d\d:\d\d(,\d\d:\d\d-\d\d:\d\d)*$/.test(v)) return toast('Orario come 18:00-20:00', 1);
    sp[n] = tipo === 'rip' ? '' : (tipo === 'agg' ? '+' : '') + v; e.chiuso = e.chiuso || '';
  }
  e.speciali = JSON.stringify(sp);
  try { await F.fs.setDoc(F.fs.doc(F.db, 'staffEccezioni', k), { chiuso: e.chiuso || '', blocco: e.blocco || '', speciali: e.speciali }); toast('Eccezione salvata'); $('#eOra').value = ''; } catch (x) { toast('Non salvata', 1); }
};
$('#eLista').onclick = async ev => { const b = ev.target.closest('[data-edel]'); if (!b || !confirm('Togliere questa eccezione?')) return; await F.fs.deleteDoc(F.fs.doc(F.db, 'staffEccezioni', b.dataset.edel)); toast('Tolta'); };
