const cacheName = 'north-path-panel-reader-0.1.1';
const shell = ['./index.html', './reader.css', './reader.js?v=0.1.1', './panel-detection.js?v=0.1.1', './CHANGELOG.md'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(names => Promise.all(names
    .filter(name => name.startsWith('north-path-panel-reader-') && name !== cacheName)
    .map(name => caches.delete(name)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  const scope = new URL('./', self.location.href);
  if (event.request.method !== 'GET' || url.origin !== scope.origin) return;
  const fromShell = shell.some(path => new URL(path, scope).pathname === url.pathname);
  if (event.request.mode === 'navigate' && (fromShell || url.pathname === scope.pathname)) {
    const document = url.pathname.endsWith('CHANGELOG.md') ? './CHANGELOG.md' : './index.html';
    event.respondWith(fetch(event.request).catch(() => caches.match(document, { cacheName })));
  } else if (fromShell) {
    event.respondWith(caches.match(event.request, { cacheName }).then(cached => cached || fetch(event.request)));
  }
});
