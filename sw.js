const CACHE_NAME = 'pro-music-shell-v2';
const APP_SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icons/icon.svg'];
const STATIC_ASSET = /\.(?:css|js|mjs|svg|png|jpg|jpeg|webp|ico|woff2?)$/i;
const DYNAMIC_PATH = /^\/(?:api|auth|account|users?|orders?|payments?)(?:\/|$)/i;
const CONTENT_TYPE_BY_EXTENSION = {
  css: /^text\/css\b/i,
  js: /^(?:text|application)\/(?:javascript|ecmascript)\b/i,
  mjs: /^(?:text|application)\/(?:javascript|ecmascript)\b/i,
  svg: /^image\/svg\+xml\b/i,
  png: /^image\/png\b/i,
  jpg: /^image\/jpeg\b/i,
  jpeg: /^image\/jpeg\b/i,
  webp: /^image\/webp\b/i,
  ico: /^image\/(?:x-icon|vnd\.microsoft\.icon)\b/i,
  woff: /^font\/woff\b|^application\/font-woff\b/i,
  woff2: /^font\/woff2\b|^application\/font-woff2\b/i,
};

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((key) => key.startsWith('pro-music-shell-') && key !== CACHE_NAME)
        .map((key) => caches.delete(key)),
    )),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  // Navigation is network-first and only the app shell is used as an offline fallback.
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('/index.html')));
    return;
  }

  // Never cache API, authentication, account, or other dynamic responses.
  if (DYNAMIC_PATH.test(url.pathname) || !STATIC_ASSET.test(url.pathname)) return;
  event.respondWith(caches.match(request).then((cached) => {
    if (cached) return cached;
    return fetch(request).then((response) => {
      const extension = url.pathname.split('.').pop().toLowerCase();
      const contentType = response.headers.get('content-type') || '';
      const cacheControl = response.headers.get('cache-control') || '';
      const expectedType = CONTENT_TYPE_BY_EXTENSION[extension];
      const isCacheable = response.ok && response.type === 'basic'
        && expectedType?.test(contentType)
        && !/(?:^|,)\s*(?:private|no-store|no-cache|must-revalidate)\b/i.test(cacheControl);
      if (isCacheable) {
        event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone())));
      }
      return response;
    });
  }));
});
