const CACHE_NAME = 'geton-static-v2';
const STATIC_ASSETS = [
  '/logo.png',
  '/apple-touch-icon.png',
  '/favicon-32.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/manifest.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Never intercept mutations, Server Actions, Next.js JS/CSS chunks, or cross-origin requests.
  if (
    request.method !== 'GET' ||
    request.headers.has('next-action') ||
    !request.url.startsWith(self.location.origin)
  ) {
    return;
  }

  const url = new URL(request.url);

  // Cache-first ONLY for static brand icon/manifest assets.
  // Next.js `/_next/static/*` chunks are already cached via immutable HTTP headers in production
  // and must NOT be SW-cached to prevent stale-bundle hydration mismatches.
  if (STATIC_ASSETS.includes(url.pathname)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
    return;
  }

  // Network-first for HTML navigations with a branded offline fallback.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(
        () =>
          new Response(
            `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Offline · Get On Fashion</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0a1530;color:#fff;font-family:-apple-system,BlinkMacSystemFont,sans-serif;padding:24px;text-align:center}.card{max-width:360px;background:#112042;border:1px solid rgba(212,164,70,.35);border-radius:16px;padding:28px}img{width:72px;height:72px;border-radius:50%;border:2px solid #d4a446;margin-bottom:14px}h1{margin:0 0 8px;font-size:20px}p{margin:0 0 18px;font-size:14px;color:rgba(255,255,255,.78);line-height:1.5}button{background:#f7f1e6;color:#0a1530;border:0;border-radius:10px;padding:12px 20px;font-size:14px;font-weight:600;cursor:pointer;width:100%}</style></head><body><div class="card"><img src="/logo.png" alt="Get On Fashion"><h1>You are offline</h1><p>Please check your internet connection to sync live POS, stock, and accounting data.</p><button onclick="location.reload()">Try again</button></div></body></html>`,
            {
              status: 503,
              headers: { 'Content-Type': 'text/html; charset=utf-8' },
            },
          ),
      ),
    );
  }
});
