// Service Worker: macht die App installierbar und offline lesbar.
const CACHE = "acro-v6";
const FILES = ["./", "index.html", "app.html", "app.js", "core.js", "db.js", "config.js", "styles.css", "logo.png", "logo-neg.png", "caveat-brush.woff2", "jost.woff2", "icon-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Erst Netz, bei Offline den Zwischenspeicher – so sind Änderungen sofort sichtbar.
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(
    // no-cache: immer beim Server nachfragen (günstig per ETag), nie eine veraltete Browser-Kopie zeigen
    fetch(e.request.url, { cache: "no-cache", credentials: "same-origin" }).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request))
  );
});
