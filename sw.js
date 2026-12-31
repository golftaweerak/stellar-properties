const CACHE_PREFIX = 'stellar-';
const CACHE_NAME = 'stellar-properties-v72';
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
  './js/data/glossary.js',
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
  './share/canvas-labels.js',
  './share/sims-catalog.js',
  './share/tooltip.js',
  './share/math-core.js',
  './share/sim-gamification.js',
  './share/sim-bridge.js',
  './share/realworld/physics-solvers.js',
  './share/realworld/luminous-corona-kit.js',
  './share/vendor/three.module.min.js',
  './share/vendor/three.core.min.js',
  './share/realworld/diorama-core.js',
  './share/realworld/astro-bodies-3d.js',
  './share/fonts/kanit-500-thai.woff2',
  './share/fonts/kanit-500-latin.woff2',
  './share/fonts/kanit-600-thai.woff2',
  './share/fonts/kanit-600-latin.woff2',
  './share/fonts/kanit-700-thai.woff2',
  './share/fonts/kanit-700-latin.woff2',
  './share/fonts/sarabun-400-thai.woff2',
  './share/fonts/sarabun-400-latin.woff2',
  './share/fonts/sarabun-500-thai.woff2',
  './share/fonts/sarabun-500-latin.woff2',
  './share/fonts/sarabun-600-thai.woff2',
  './share/fonts/sarabun-600-latin.woff2',
  './share/fonts/sarabun-700-thai.woff2',
  './share/fonts/sarabun-700-latin.woff2',
];

function isCodeAsset(pathname) {
  return pathname.endsWith('/') || /\.(?:html|css|js|mjs|webmanifest)$/i.test(pathname);
}

function isCacheable(res) {
  return Boolean(res && res.status === 200 && (res.type === 'basic' || res.type === 'cors'));
}

function matchCurrentCache(req, opts) {
  return caches.open(CACHE_NAME).then((c) => c.match(req, opts));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.all(
        PRECACHE_URLS.map(async (u) => {
          const req = isCodeAsset(u) ? new Request(u, { cache: 'no-cache' }) : u;
          const res = await fetch(req);
          if (!res.ok) throw new Error(`Failed to precache ${u}: ${res.status}`);
          if (isCacheable(res)) {
            await cache.put(u, res).catch(() => {});
          }
        }),
      );
    }).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request, { cache: 'no-cache' })
        .then((response) => {
          if (isCacheable(response)) {
            const copy = response.clone();
            event.waitUntil(
              caches.open(CACHE_NAME)
                .then((cache) => cache.put('./index.html', copy))
                .catch(() => {}),
            );
          }
          return response;
        })
        .catch(() =>
          matchCurrentCache('./index.html', { ignoreSearch: true })
            .then((cached) => cached || Response.error()),
        ),
    );
    return;
  }

  if (isCodeAsset(reqUrl.pathname)) {
    event.respondWith(
      fetch(event.request, { cache: 'no-cache' })
        .then((response) => {
          if (isCacheable(response)) {
            const copy = response.clone();
            event.waitUntil(
              caches.open(CACHE_NAME)
                .then((cache) => cache.put(reqUrl.pathname, copy))
                .catch(() => {}),
            );
          }
          return response;
        })
        .catch(() =>
          matchCurrentCache(event.request, { ignoreSearch: true })
            .then((cached) => cached || Response.error()),
        ),
    );
    return;
  }

  event.respondWith(
    matchCurrentCache(event.request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (!isCacheable(response)) {
          return response;
        }
        const clone = response.clone();
        event.waitUntil(
          caches.open(CACHE_NAME)
            .then((cache) => cache.put(reqUrl.pathname, clone))
            .catch(() => {}),
        );
        return response;
      }).catch(() => Response.error());
    }),
  );
});
