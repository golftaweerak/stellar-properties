const CACHE_NAME = 'stellar-properties-v19';
const PRECACHE_URLS = [
  './',
  './index.html',
  './styles/tokens.css',
  './styles/main.css',
  './js/app.js',
  './js/math-render.js',
  './js/labs/star-visual.js',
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
  './share/aurora-shell.css',
  './share/aurora-sidebar.js',
  './share/sims-catalog.js'
];

function isCodeAsset(pathname) {
  return pathname.endsWith('/') || /\.(?:html|css|js|webmanifest)$/i.test(pathname);
}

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
        .filter((key) => key.startsWith('stellar-') && key !== CACHE_NAME)
        .map((key) => caches.delete(key)),
    )),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request, { cache: 'no-cache' })
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy)));
          }
          return response;
        })
        .catch(() => caches.match('./index.html', { ignoreSearch: true })),
    );
    return;
  }

  if (isCodeAsset(reqUrl.pathname)) {
    event.respondWith(
      fetch(event.request, { cache: 'no-cache' })
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(reqUrl.pathname, copy)));
          }
          return response;
        })
        .catch(() => caches.match(event.request, { ignoreSearch: true })),
    );
    return;
  }

  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (!response || response.status !== 200 || response.type !== 'basic') {
          return response;
        }
        const clone = response.clone();
        event.waitUntil(
          caches.open(CACHE_NAME).then((cache) => cache.put(reqUrl.pathname, clone)),
        );
        return response;
      });
    }),
  );
});
