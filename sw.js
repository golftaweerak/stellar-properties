const CACHE_NAME = 'stellar-properties-v11';
const PRECACHE_URLS = [
  './',
  './index.html',
  './styles/tokens.css',
  './styles/main.css',
  './js/app.js',
  './js/math-render.js',
  './js/labs/blackbody-lab.js',
  './js/labs/hr-diagram-lab.js',
  './js/labs/binary-lab.js',
  './js/labs/photometry-binary-lab.js',
  './js/labs/data-sandbox-lab.js',
  './js/curriculum/lessons.js',
  './js/curriculum/problems.js',
  './js/curriculum/drill-generator.js',
  './js/ui/trainer.js',
  './js/data/stars-catalog.js',
  './js/physics/constants.js',
  './js/physics/radiation.js',
  './js/physics/photometry.js',
  './js/physics/evolution.js',
  './js/physics/binary.js',
  './js/physics/sandbox.js',
  './assets/icon.svg',
  './assets/icon-spectrum.svg',
  './manifest.webmanifest',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys
        .filter((key) => key !== CACHE_NAME)
        .map((key) => caches.delete(key)),
    )),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (!response || response.status !== 200 || response.type !== 'basic') {
          return response;
        }
        const clone = response.clone();
        event.waitUntil(
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)),
        );
        return response;
      });
    }),
  );
});
