// Offline support: keeps the app's own files on the phone so Book Nook opens without internet.
const VERSION = "booknook-v4";
const SHELL = [
  "./", "./index.html", "./welcome.html", "./manifest.webmanifest", "./css/app.css",
  "./vendor/supabase.js", "./js/app.js", "./js/config.js", "./js/util.js", "./js/store.js", "./js/state.js", "./js/ui.js",
  "./js/consts.js", "./js/pet.js", "./js/views/bat.js", "./js/theme.js", "./js/lookup.js", "./js/csv.js", "./js/share.js",
  "./js/views/common.js", "./js/views/shelf.js", "./js/views/library.js", "./js/views/book.js", "./js/views/add.js",
  "./js/views/month.js", "./js/views/challenges.js", "./js/views/stats.js", "./js/views/settings.js", "./js/views/auth.js",
  "./icons/icon-192.png", "./icons/icon-180.png", "./icons/favicon-64.png"
];
self.addEventListener("install", e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== "booknook-fonts").map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request; if (req.method !== "GET") return;
  const url = new URL(req.url);
  // App files: serve from cache straight away, refresh in the background.
  if (url.origin === location.origin) {
    e.respondWith(caches.open(VERSION).then(async c => {
      const hit = await c.match(req, { ignoreSearch: true });
      const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }
  // Fonts: cache after first use.
  if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.open("booknook-fonts").then(async c => (await c.match(req)) || fetch(req).then(r => { c.put(req, r.clone()); return r; })));
  }
  // Everything else (Supabase, book search, covers) goes to the network as normal.
});
