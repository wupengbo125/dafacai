const CACHE_NAME = 'dafacai-shell-v1';
const SHELL_URL = '/';
const APP_SHELL_STATIC = [
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
  '/favicon.ico'
];
const ASSET_REF_RE = /(?:src|href)=["'](\/_next\/static\/[^"']+)["']/g;

function extractAssetUrls(html) {
  const urls = new Set();
  if (typeof html !== 'string') return [];
  ASSET_REF_RE.lastIndex = 0;
  let match;
  while ((match = ASSET_REF_RE.exec(html)) !== null) {
    urls.add(match[1]);
  }
  return Array.from(urls);
}

function isCacheableAssetResponse(res) {
  if (!res || res.status !== 200) return false;
  if (res.type && res.type !== 'basic' && res.type !== 'default') return false;
  const ct = (res.headers && res.headers.get('content-type')) || '';
  return !ct.includes('text/html');
}

function isHtmlResponse(res) {
  if (!res || res.status !== 200) return false;
  const ct = (res.headers && res.headers.get('content-type')) || '';
  return ct.includes('text/html');
}

/**
 * Atomically refresh the root HTML shell and every /_next/static/* bundle it references.
 * Never overwrites the cached shell until every referenced asset is cached first,
 * preventing a half-updated shell from causing a blank screen or network stall.
 */
async function refreshAppShell() {
  const cache = await caches.open(CACHE_NAME);
  const prevHtmlRes = await cache.match(SHELL_URL);
  const prevAssets = new Set(prevHtmlRes ? extractAssetUrls(await prevHtmlRes.text()) : []);

  const res = await fetch(SHELL_URL, { cache: 'no-cache' });
  if (!isHtmlResponse(res)) return null;

  const htmlText = await res.text();
  const nextAssets = extractAssetUrls(htmlText);

  await Promise.all(
    nextAssets.map(async (assetUrl) => {
      const existing = await cache.match(assetUrl);
      if (existing) return;
      const assetRes = await fetch(assetUrl, { cache: 'no-cache' });
      if (!isCacheableAssetResponse(assetRes)) {
        throw new Error(`Failed to precache asset: ${assetUrl}`);
      }
      await cache.put(assetUrl, assetRes);
    })
  );

  // Store a clean non-redirected Response so iOS Safari/WebKit never rejects SW navigation responses.
  const cleanHtmlRes = new Response(htmlText, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' }
  });
  await cache.put(SHELL_URL, cleanHtmlRes.clone());

  const keepAssets = new Set([...prevAssets, ...nextAssets]);
  const keys = await cache.keys();
  await Promise.all(
    keys
      .filter((req) => {
        const pathname = new URL(req.url).pathname;
        return pathname.startsWith('/_next/static/') && !keepAssets.has(pathname);
      })
      .map((req) => cache.delete(req))
  );

  return cleanHtmlRes;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_STATIC).catch(() => {}))
      .then(() => refreshAppShell().catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (
    url.origin !== self.location.origin ||
    url.pathname === '/sw.js' ||
    url.pathname.startsWith('/api/')
  ) {
    return;
  }

  // 1. HTML navigation: Cache-First (instant local launch) + atomic background refresh
  if (request.mode === 'navigate') {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(SHELL_URL);
        const bgRefresh = refreshAppShell().catch(() => null);
        if (cached) {
          event.waitUntil(bgRefresh);
          return cached;
        }
        const fresh = await bgRefresh;
        if (fresh) return fresh;
        return fetch(request);
      })
    );
    return;
  }

  // 2. Content-hashed Next.js static bundles: pure Cache-First
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const res = await fetch(request);
        if (isCacheableAssetResponse(res)) {
          await cache.put(request, res.clone());
        }
        return res;
      })
    );
    return;
  }

  // 3. Other same-origin static assets (icons, spirits, manifest): Cache-First + background refresh
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      const fetchPromise = fetch(request)
        .then(async (res) => {
          if (isCacheableAssetResponse(res)) {
            await cache.put(request, res.clone());
          }
          return res;
        })
        .catch(() => cached || Response.error());
      if (cached) {
        event.waitUntil(fetchPromise);
        return cached;
      }
      return fetchPromise;
    })
  );
});
