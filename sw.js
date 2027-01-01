/* ==========================================================================
   Miles & Poppy Service Worker — App Shell Offline Cache Only
   Security rule: NEVER cache Google API, OAuth, or personal Drive responses
   in the Service Worker HTTP cache (text cache lives in IndexedDB so
   Sign Out & Wipe Cache clears everything deterministically).
   ========================================================================== */

const SHELL_CACHE = 'miles-poppy-shell-v29';
const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/icons/icon.svg',
  './assets/icons/icon-maskable.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './assets/icons/apple-touch-icon.png',
  './css/tokens.css',
  './css/base.css',
  './css/layout.css',
  './css/components.css',
  './css/print.css',
  './js/main.js',
  './js/catalog.js',
  './js/icons.js',
  './js/qr.js',
  './js/tour.js',
  './js/utils.js',
  './js/storage.js',
  './js/drive.js',
  './js/store.js',
  './js/demo-data.js',
  './js/pdf-export.js',
  './js/views/auth.js',
  './js/views/overview.js',
  './js/views/passport.js',
  './js/views/health.js',
  './js/views/ask-vet.js',
  './js/views/finance.js',
  './js/views/boarding.js',
  './js/views/reminders.js',
  './js/views/settings.js',
  './js/views/modals.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        Promise.all(
          SHELL_ASSETS.map((url) =>
            fetch(new Request(url, { cache: 'reload' })).then((res) =>
              res.ok ? cache.put(url, res) : null
            )
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== SHELL_CACHE).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Never intercept cross-origin Google API or OAuth calls
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(request, { cache: 'no-cache' })
      .then((networkRes) => {
        if (networkRes.ok) {
          const clone = networkRes.clone();
          caches.open(SHELL_CACHE).then((cache) => cache.put(request, clone));
        }
        return networkRes;
      })
      .catch(() =>
        caches.match(request).then((cached) => cached || caches.match('./index.html'))
      )
  );
});
