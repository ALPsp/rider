/* ALP HUB · profilo e partenza (sempre per ultimo) */
'use strict';
/* ---------- PROFILO ---------- */
function profilo() {
  $('#pNome').textContent = me.nome; $('#pRuolo').textContent = RUOLI[me.r] || '';
  const on = !!localStorage.getItem('hub_face'); $('#pFace').textContent = on ? 'Disattiva' : 'Attiva';
}
$('#pFace').onclick = () => { if (localStorage.getItem('hub_face')) { localStorage.removeItem('hub_face'); profilo(); toast('Face ID disattivato'); } else faceAttiva(); };
$('#pEsci').onclick = () => { if (!confirm('Uscire da questo telefono? Per rientrare servirà il PIN.')) return; localStorage.removeItem('hub_me'); localStorage.removeItem('hub_face'); sessionStorage.clear(); const r = indexedDB.deleteDatabase('firebaseLocalStorageDb'); r.onsuccess = r.onerror = r.onblocked = () => location.reload(); };

setInterval(() => { if (me && !$('#app').classList.contains('hide')) render(); }, 60000);   // cambio fascia e mansioni scadute
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
avvio();
