/* Umurage Hub: shows a friendly page when there is no connection.
   It keeps nothing else: pages, answers from api/ and people's uploads always come from the server,
   so a change you make in a file shows at once. */
const CACHE = 'umurage-plain-1';
const KEEP = ['offline.html', 'assets/img/logo-192.png'].map(f => new URL(f, self.location).href);

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(KEEP)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('umurage') && k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => caches.match(KEEP[0])));
  else if (KEEP.includes(e.request.url)) e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request)));
});
