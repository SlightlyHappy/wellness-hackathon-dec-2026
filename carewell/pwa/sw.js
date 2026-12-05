const cacheName = 'carewell-app-v8';
const shell = ['./', './style.css', './app.mjs', './api.mjs', './conversation.mjs', './storage.mjs', './tier.mjs', './council.html', './report.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(shell)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key.startsWith('carewell-app-') && key !== cacheName).map((key) => caches.delete(key)),
  )));
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  if (request.mode === 'navigate' && request.url === self.registration.scope) {
    event.respondWith(fetch(request).catch(() => caches.match('./')));
    return;
  }
  const isShellAsset = shell.slice(1).some((path) => new URL(path, self.registration.scope).href === request.url);
  if (isShellAsset) event.respondWith(fetch(request).catch(() => caches.match(request)));
});
