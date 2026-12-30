/* Umurage Hub: opens the app quickly and shows a friendly page when there is no connection.
   It keeps only the app's own built files. Answers from api/ and people's uploads are never stored. */
const CACHE = 'umurage-v3';
const ROOT = new URL('./', self.location).pathname;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(['offline.html', 'img/logo-192.png'].map(p => ROOT + p))).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(ROOT)) return;
  const path = u.pathname.slice(ROOT.length);
  if (r.mode === 'navigate') { e.respondWith(fetch(r).catch(() => caches.match(ROOT + 'offline.html'))); return; }
  if (path.startsWith('assets/')) {   // built files have a new name when they change, so a kept copy is always right
    e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)); }
      return res;
    })));
  }
});
