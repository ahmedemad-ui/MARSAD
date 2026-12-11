// MARSAD web app only: keeps the app files on the phone so it opens at once instead of downloading
// them on every launch. Built files under assets/ have a hash in their name, so they never change and
// are served from the cache first. The page itself is shown from the cache and refreshed in the
// background, so a new release shows on the next open.
const CACHE = 'marsad-web-v1';
const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com$/;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const same = u.origin === self.location.origin;
  if (!same && !FONTS.test(u.origin)) return;
  if (same && u.pathname.endsWith('/sw.js')) return;
  const key = r.mode === 'navigate' ? new URL('./', self.registration.scope).href : r;
  const immutable = same && u.pathname.includes('/assets/') || u.hostname === 'fonts.gstatic.com';
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(key, { ignoreSearch: r.mode === 'navigate' });
    const net = fetch(r).then((res) => { if (res && (res.ok || res.type === 'opaque')) c.put(key, res.clone()).catch(() => {}); return res; });
    if (hit) { if (!immutable) e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  }).catch(() => fetch(r)));
});
