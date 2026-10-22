/* Offline assets are scoped to this installation, including sub-paths. */
var CACHE = 'glass-recipe-handsfree-v2-' + self.registration.scope;
var ASSETS = ['./', './index.html', './demo.html', './app.js', './styles.css', './manifest.json', './icon-192.png', './icon-512.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  // Other apps and other installations own their caches.
  e.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(e.request).then(function (resp) {
      return resp || fetch(e.request).catch(function (error) {
        if (e.request.mode === 'navigate') return c.match('./index.html');
        throw error;
      });
    });
  }));
});
self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});
