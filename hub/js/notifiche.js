/* ALP HUB · notifiche sul telefono */
'use strict';
/* ---------- NOTIFICHE (promemoria) ---------- */
const VAPID = 'BAdvu7Z_B34KQNts1v9NpvbCZSq_dMoy077JyP-2sfrpaCX1KI1ydRhpVaYz0iGrBTnODj8AEvzmcQo3_VMwW4s';
const casa = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
async function salvaToken() {
  const V = '12.19.0', a = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`), m = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-messaging.js`);
  if (!(await m.isSupported())) throw new Error('non supportate');
  const reg = await navigator.serviceWorker.ready;
  const tok = await m.getToken(m.getMessaging(a.getApp()), { vapidKey: VAPID, serviceWorkerRegistration: reg });
  if (!tok) throw new Error('nessun token');
  await F.fs.setDoc(F.fs.doc(F.db, 'push', me.nome), { tok, agg: Date.now(), ua: navigator.userAgent.slice(0, 120) });
  localStorage.setItem('hub_push', '1');
}
async function attivaNotifiche() {
  if (!('Notification' in window) || !('serviceWorker' in navigator)) return toast(casa() ? 'Notifiche non disponibili su questo telefono' : 'Prima aggiungi l\'app alla schermata Home (Condividi › Aggiungi a Home)', 1);
  const p = await Notification.requestPermission();
  if (p !== 'granted') return toast('Notifiche non consentite: attivale da Impostazioni › Notifiche › ALP HUB', 1);
  try { await salvaToken(); toast('Notifiche attive'); } catch (e) { toast('Notifiche non attivate: riprova', 1); }
  statoNotifiche();
}
function statoNotifiche() {
  const on = 'Notification' in window && Notification.permission === 'granted' && localStorage.getItem('hub_push');
  $('#notBanner').classList.toggle('hide', !!on || !casa());
  $('#pNot').textContent = on ? 'Attive' : 'Attiva'; $('#pNot').disabled = !!on;
}
$('#notBtn').onclick = $('#pNot').onclick = attivaNotifiche;
