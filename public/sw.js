// Minimal service worker — required for the app to qualify as an
// installable PWA (and therefore packageable as an APK via PWABuilder).
self.addEventListener("install", (e) => {
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  self.clients.claim();
});
self.addEventListener("fetch", (e) => {
  // Simple network-first strategy — no offline caching needed for this app.
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
