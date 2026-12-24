// Keeps a copy of the app on the device so it opens offline.
// The network comes first, so everyone gets new versions the next time they open it online.
const CACHE = 'orale-1';
const FILES = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // Other apps on the same address have their own caches, so only old Órale ones are removed.
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('orale-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const font = /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (e.request.method !== 'GET' || (url.origin !== location.origin && !font)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const page = e.request.mode === 'navigate';
    const saved = () => cache.match(page ? './' : e.request);
    if (font) { const hit = await saved(); if (hit) return hit; }
    try {
      const res = await fetch(e.request);
      if (res.ok) await cache.put(page ? './' : e.request, res.clone());
      return res;
    } catch (err) {
      const hit = await saved();
      if (hit) return hit;
      throw err;
    }
  })());
});
