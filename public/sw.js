// Service worker: keeps the heavy, never-changing files on the phone so the game opens almost at once and spends little data.
// - /art, /fonts, /audio, /brand, /_next/static: cache first (a fixed picture keeps its name; Next's build files carry a hash).
// - Everything else (pages, /api): straight to the network, never cached, so game state is always live.
const VERSION = 'tk-v1';
const STATIC = `${VERSION}-static`;
const MAX_ITEMS = 600;   // oldest pictures are dropped beyond this, so the cache cannot grow without end

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (!k.startsWith(VERSION)) await caches.delete(k);
    await self.clients.claim();
  })());
});

const cacheable = (url) => url.origin === self.location.origin && /^\/(art|fonts|audio|brand|_next\/static)\//.test(url.pathname);

async function trim(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - MAX_ITEMS; i++) await cache.delete(keys[i]);
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;   // audio range requests go to the network
  const url = new URL(req.url);
  if (!cacheable(url)) return;
  e.respondWith((async () => {
    const cache = await caches.open(STATIC);
    const hit = await cache.match(req);
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok && res.status === 200) { cache.put(req, res.clone()).then(() => trim(cache)).catch(() => {}); }
    return res;
  })());
});
