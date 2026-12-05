/**
 * Flowscribe Service Worker
 * Version: 2.5.2
 * Provides offline caching and fast startup for Flowscribe PWA
 */

const CACHE_NAME = 'flowscribe-v2.5.2';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './skrivemaskine.html',
  './terminal.html',
  './styles.css',
  './focus-timer.css',
  './typewriter.css',
  './terminal.css',
  './ui-modals.css',
  './app.js',
  './focus-timer.js',
  './typewriter.js',
  './terminal.js',
  './js/sounds-data.js',
  './js/pwa.js',
  './js/core/export.js',
  './js/core/formatter.js',
  './js/core/markdown.js',
  './js/core/stats.js',
  './js/core/storage.js',
  './js/core/ui-modals.js',
  './vendor/feather.min.js',
  './vendor/marked.min.js',
  './vendor/mermaid.min.js',
  './vendor/purify.min.js',
  './sounds/backspace.wav',
  './sounds/enter.wav',
  './sounds/key1.wav',
  './sounds/key2.wav',
  './sounds/space.wav',
  './app-icons/icon-192.png',
  './app-icons/icon-512.png',
  './app-icons/icon-maskable.png',
  './app-icons/apple-touch-icon.png',
  './apple-touch-icon.png',
  './favicon.ico',
  './manifest.json'
];

// Install: Cache all core assets bypassing browser HTTP disk cache
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        return cache.addAll(PRECACHE_ASSETS.map((assetUrl) => new Request(assetUrl, { cache: 'reload' })));
      })
      .then(() => self.skipWaiting())
  );
});

// Activate: Clean up old Flowscribe caches only (preserves caches from other GitHub Pages apps on domain)
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name.startsWith('flowscribe-') && name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch: Network-First for HTML navigation, Stale-While-Revalidate for subresources
self.addEventListener('fetch', (event) => {
  // Only handle GET requests
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Ignore cross-origin non-cacheable schemes (like chrome-extension://)
  if (!url.protocol.startsWith('http')) return;

  const isHtmlRequest = event.request.mode === 'navigate' ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('/');

  if (isHtmlRequest) {
    event.respondWith(
      fetch(event.request, { cache: 'no-cache' })
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          return caches.match(event.request).then((cached) => {
            if (cached) return cached;
            if (url.pathname.endsWith('/terminal.html') || url.pathname.endsWith('terminal.html')) {
              return caches.match('./terminal.html');
            }
            if (url.pathname.endsWith('/skrivemaskine.html') || url.pathname.endsWith('skrivemaskine.html')) {
              return caches.match('./skrivemaskine.html');
            }
            return caches.match('./index.html');
          });
        })
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      // Fetch fresh version in background and update cache
      const fetchPromise = fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });
          }
          return networkResponse;
        })
        .catch(() => cachedResponse);

      // Return cached response immediately if found, else wait for network
      return cachedResponse || fetchPromise;
    })
  );
});

// Message: Allow clients to force skip waiting on update
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
