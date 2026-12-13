// MARSAD web app only: keeps the app files on the phone so it opens fast.
// Built files under assets/ have a hash in their name, so they never change and come from the cache first.
// The page itself comes from the network first (the cache only when offline or very slow), so a new
// release shows on the very next open, not the one after (Ahmed, Dec 13: 0.2.20 still looked like 0.2.19).
const CACHE = 'marsad-web-v3';
const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com$/;
self.addEventListener('install', () => self.skipWaiting());
// When this replaces an older copy, open pages reload once so they switch to the new release at once.
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const old = (await caches.keys()).filter(k => k.startsWith('marsad-web-') && k !== CACHE);
  await Promise.all(old.map(k => caches.delete(k)));
  await self.clients.claim();
  if (old.length) (await self.clients.matchAll({ type: 'window' })).forEach(c => c.navigate(c.url).catch(() => {}));
})()));
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const same = u.origin === self.location.origin;
  if (!same && !FONTS.test(u.origin)) return;
  if (same && u.pathname.endsWith('/sw.js')) return;
  const nav = r.mode === 'navigate';
  const key = nav ? new URL('./', self.registration.scope).href : r;
  const immutable = same && u.pathname.includes('/assets/') || u.hostname === 'fonts.gstatic.com';
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const net = fetch(r).then((res) => { if (res && (res.ok || res.type === 'opaque')) c.put(key, res.clone()).catch(() => {}); return res; });
    if (nav) {
      // Network first; fall back to the saved page if offline or no answer within 4 seconds.
      const hit = c.match(key, { ignoreSearch: true });
      return Promise.race([net, new Promise((_, no) => setTimeout(no, 4000))]).catch(async () => (await hit) || net);
    }
    const hit = await c.match(key);
    if (hit) { if (!immutable) e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  }).catch(() => fetch(r)));
});
