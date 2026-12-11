/* ALP HUB: si apre subito dalla copia salvata, poi si aggiorna in silenzio. */
const C = 'hub-v10';
const BASE = ['./', 'manifest.json', '../fb.js', 'marchio.png', 'icone/icona-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(BASE))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('hub-') && x !== C).map(x => caches.delete(x))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(C).then(c => c.match(e.request).then(vecchio => {
    const nuovo = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => vecchio);
    return vecchio || nuovo;
  })));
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
