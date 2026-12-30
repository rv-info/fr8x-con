// FR8X Production Service Worker v7.0.0
// Security-first caching:
// - Pre-caches ONLY public static branding assets + /offline.html (NEVER authenticated HTML).
// - Cache-First for immutable versioned /_next/static/* chunks and public icons.
// - Network-Only for ALL authenticated pages, APIs, auth tokens, rates, documents, and cross-origin requests.
// - Controlled updates: waits for { type: 'SKIP_WAITING' } from the user-approved update banner.

const CACHE_NAME = 'fr8x-cache-v7.1.0';
const STATIC_ASSETS = [
  '/offline.html',
  '/favicon.svg',
  '/icon.png',
  '/favicon.ico',
  '/favicon.png',
  '/apple-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(STATIC_ASSETS.map((asset) => cache.add(asset)))
    )
  );
  // Do NOT call skipWaiting() automatically — wait for user confirmation via postMessage.
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('fr8x-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle same-origin GET requests on http/https (never localhost dev)
  if (
    request.method !== 'GET' ||
    !url.protocol.startsWith('http') ||
    url.origin !== self.location.origin ||
    url.hostname === 'localhost' ||
    url.hostname === '127.0.0.1'
  ) {
    return;
  }

  // Strictly bypass ALL APIs, auth, admin, and private dynamic routes (Network Only)
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/auth/') ||
    url.pathname.startsWith('/godfather')
  ) {
    return;
  }

  // 1. Navigation requests: Network-Only (never cache authenticated HTML into shared Cache Storage)
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const offlinePage = await caches.match('/offline.html');
        if (offlinePage) return offlinePage;
        return new Response('Offline. Please retry when connected.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      })
    );
    return;
  }

  // 2. Versioned Next.js static bundles & non-sensitive public branding assets: Cache-First
  const isVersionedBundle = url.pathname.startsWith('/_next/static/');
  const isPublicBrandAsset =
    STATIC_ASSETS.includes(url.pathname) ||
    url.pathname === '/mobile-app-icon.png' ||
    url.pathname === '/manifest.json';

  if (isVersionedBundle || isPublicBrandAsset) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        });
      })
    );
  }
});
