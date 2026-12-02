// Service worker: aplikasi tetap bisa dibuka tanpa internet. Data Google tidak pernah di-cache.
const CACHE = "tm-2.9.1-9a6bcc1";
const SHELL = ["./", "index.html", "app.css", "app.mjs", "core.mjs", "drive.mjs", "config.mjs", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-192.png", "icons/maskable-512.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return; // Google API/login: selalu lewat jaringan
  // jaringan dulu (versi terbaru; no-cache = selalu tanya server, abaikan cache browser), cache bila offline
  // halaman (navigate) tetap apa adanya agar pengalihan alamat tidak gagal
  const req = e.request.mode === "navigate" ? e.request : new Request(e.request, { cache: "no-cache" });
  e.respondWith(fetch(req).then((r) => {
    const copy = r.clone();
    caches.open(CACHE).then((c) => c.put(e.request, copy));
    return r;
  }).catch(() => caches.match(e.request).then((r) => r || caches.match("index.html"))));
});
