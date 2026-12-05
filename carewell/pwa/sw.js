const cacheName = 'carewell-app-v13';
const shell = ['./', './style.css', './app.mjs', './conversation.mjs', './storage.mjs', './tier.mjs', './manifest.webmanifest', './icon-192.png', './icon-512.png', './report.html', './report.css', './report.mjs', './report-core.mjs'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then(async (cache) => {
    // Keep the expanded shell from opening every asset connection at once.
    for (let start = 0; start < shell.length; start += 4) {
      await cache.addAll(shell.slice(start, start + 4));
    }
  }));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key.startsWith('carewell-app-') && key !== cacheName).map((key) => caches.delete(key)),
  )));
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const reportPage = new URL('./report.html', self.registration.scope).href;
  if (request.mode === 'navigate' && [self.registration.scope, reportPage].includes(request.url)) {
    event.respondWith(fetch(request).catch(() => caches.match(request.url)));
    return;
  }
  const isShellAsset = shell.slice(1).some((path) => new URL(path, self.registration.scope).href === request.url);
  if (isShellAsset) event.respondWith(fetch(request).catch(() => caches.match(request)));
});
