/* ALP HUB: prende sempre la versione nuova dalla rete; senza rete apre la copia salvata. */
const C = 'hub-v44';
const BASE = ['./', 'manifest.json', '../fb.js', '../comune.js', 'verifica.js', 'hub.css', 'js/locale.js', 'js/base.js', 'js/dati.js', 'js/oggi.js', 'js/permessi.js', 'js/fornitori.js', 'js/controllo.js', 'js/pranzo.js', 'js/cassa.js', 'js/gestione.js', 'js/notifiche.js', 'js/richieste.js', 'js/bacheca.js', 'js/orari.js', 'js/avvio.js', 'marchio.png', 'sfondo.jpg', 'icone/icona-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(BASE)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('hub-') && x !== C).map(x => caches.delete(x))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
/* notifiche (promemoria timbratura) */
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (x) {}
  const n = d.notification || d.data || {};
  e.waitUntil(self.registration.showNotification(n.title || 'ALP HUB', { body: n.body || '', icon: 'icone/icona-192.png', badge: 'icone/icona-192.png', data: { link: (d.fcmOptions && d.fcmOptions.link) || './' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => l.length ? l[0].focus() : self.clients.openWindow('./')));
});
