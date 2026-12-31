const CACHE_NAME = 'dafacai-shell-v3';
const MEDIA_CACHE_NAME = 'dafacai-media-v1';
const SHELL_URL = '/';
const SHELL_REFRESH_DELAY_MS = 2500;
const SHELL_REFRESH_COOLDOWN_MS = 5 * 60 * 1000;
const FETCH_TIMEOUT_MS = 8000;

const APP_SHELL_STATIC = [
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
  '/favicon.ico'
];
const ASSET_REF_RE = /(?:src|href)=["'](\/_next\/static\/[^"']+)["']/g;

let lastShellRefreshAt = 0;
let shellRefreshInFlight = null;

function isImmutableApiMediaPath(pathname) {
  return pathname.startsWith('/api/media/') && pathname !== '/api/media/spec';
}

function isStaticMediaPath(pathname) {
  return (
    pathname.startsWith('/spirits/') ||
    pathname.startsWith('/task-demos/') ||
    pathname === '/icon-192.png' ||
    pathname === '/icon-512.png' ||
    pathname === '/apple-touch-icon.png' ||
    pathname === '/favicon.ico'
  );
}

function extractAssetUrls(html) {
  const urls = new Set();
  if (typeof html !== 'string') return [];
  ASSET_REF_RE.lastIndex = 0;
  let match;
  while ((match = ASSET_REF_RE.exec(html)) !== null) {
    const assetPath = match[1];
    if (assetPath.includes('/chunks/polyfills-')) continue;
    urls.add(assetPath);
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

async function fetchWithTimeout(input, init, timeoutMs = FETCH_TIMEOUT_MS) {
  if (typeof AbortController === 'undefined') {
    return fetch(input, init);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Atomically refresh the root HTML shell and every /_next/static/* bundle it references.
 * Deduplicated in-flight so overlapping install/navigate calls never thrash Cache Storage.
 */
function refreshAppShell() {
  if (shellRefreshInFlight) return shellRefreshInFlight;
  const run = (async () => {
    const cache = await caches.open(CACHE_NAME);
    const prevHtmlRes = await cache.match(SHELL_URL);
    const prevAssets = new Set(prevHtmlRes ? extractAssetUrls(await prevHtmlRes.text()) : []);

    const res = await fetchWithTimeout(SHELL_URL, { cache: 'no-cache' });
    if (!isHtmlResponse(res)) return null;

    const htmlText = await res.text();
    const nextAssets = extractAssetUrls(htmlText);

    await Promise.all(
      nextAssets.map(async (assetUrl) => {
        const existing = await cache.match(assetUrl);
        if (existing) return;
        const assetRes = await fetchWithTimeout(assetUrl, { cache: 'no-cache' });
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
    lastShellRefreshAt = Date.now();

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
  })().finally(() => {
    if (shellRefreshInFlight === run) {
      shellRefreshInFlight = null;
    }
  });
  shellRefreshInFlight = run;
  return run;
}

function scheduleDeferredShellRefresh() {
  const now = Date.now();
  if (shellRefreshInFlight || now - lastShellRefreshAt < SHELL_REFRESH_COOLDOWN_MS) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    setTimeout(() => {
      refreshAppShell().then(resolve, () => resolve(null));
    }, SHELL_REFRESH_DELAY_MS);
  });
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
      Promise.all(keys.filter((k) => k !== CACHE_NAME && k !== MEDIA_CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname === '/sw.js') {
    return;
  }

  // Immutable uploaded task media (/api/media/<key>): pure Cache-First in persistent cache
  if (isImmutableApiMediaPath(url.pathname)) {
    event.respondWith(
      caches.open(MEDIA_CACHE_NAME).then(async (cache) => {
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

  if (url.pathname.startsWith('/api/')) {
    return;
  }

  // 1. HTML navigation: network-first (short timeout) so a fresh deploy shows
  // immediately; fall back to the cached shell only when offline/slow.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(SHELL_URL);
        try {
          const fresh = await Promise.race([
            refreshAppShell(),
            new Promise((resolve) => setTimeout(() => resolve(null), 3500)),
          ]);
          if (fresh) return fresh;
        } catch {
          // fall through to cache
        }
        if (cached) {
          event.waitUntil(scheduleDeferredShellRefresh());
          return cached;
        }
        const fresh = await refreshAppShell().catch(() => null);
        if (fresh) return fresh;
        return fetch(request);
      })()
    );
    return;
  }

  // 2. Content-hashed Next.js static bundles & rarely-changing icons/spirits: pure Cache-First
  if (url.pathname.startsWith('/_next/static/') || isStaticMediaPath(url.pathname)) {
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

  // 3. Other small same-origin files (e.g., manifest.json): Cache-First + background refresh
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      const fetchPromise = fetchWithTimeout(request, {})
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
