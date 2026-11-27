// Keeps the site's pictures, film frames, models and code on the device after the first visit, so the next visit
// opens at once. Each deploy registers a new version (?v=build id) and the old cache is dropped. Videos, PDFs and
// range requests go straight to the network (a cached whole file cannot answer the player's byte-range requests).
const V = new URL(self.location).searchParams.get('v') || '0';
const CACHE = 'masar-' + V;
const MEDIA = /^\/(film|work|aerial|villa|gallery|eng|models|draco|data|assets)\//;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('masar-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim())));

self.addEventListener('fetch', (e) => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== self.location.origin || !MEDIA.test(u.pathname)) return;
  if (/\.(mp4|pdf)$/i.test(u.pathname) || req.headers.has('range')) return;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    const r = await fetch(req);
    if (r.ok && r.status === 200) c.put(req, r.clone());
    return r;
  }));
});
