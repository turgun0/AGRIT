/* AGRIT Service Worker
   Goal: Offline read-only support WITHOUT breaking updates.
   Strategy:
   - Navigation requests: network-first (fallback cached index)
   - API GET: network-first (fallback cached JSON)
   - Static same-origin: cache-first (best effort)
*/

const CACHE_NAME = "agrit-cache-v2";
const API_CACHE = "agrit-api-cache-v2";

const APP_SHELL = [
  "/manifest.webmanifest",
  "/index.html",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll(APP_SHELL);
      self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => ![CACHE_NAME, API_CACHE].includes(k))
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});

function isApiGet(request) {
  try {
    const url = new URL(request.url);
    return request.method === "GET" && url.pathname.startsWith("/api/");
  } catch {
    return false;
  }
}

function isNavigation(request) {
  return request.mode === "navigate";
}

self.addEventListener("fetch", (event) => {
  const req = event.request;

  // 1) Navigation: network-first, fallback to cached index
  if (isNavigation(req)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        try {
          const fresh = await fetch(req);
          if (fresh && fresh.ok) {
            cache.put("/index.html", fresh.clone());
          }
          return fresh;
        } catch {
          const cached = await cache.match("/index.html");
          return cached || fetch(req);
        }
      })(),
    );
    return;
  }

  // 2) API GET: network-first, fallback cache
  if (isApiGet(req)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(API_CACHE);
        try {
          const fresh = await fetch(req);
          if (fresh && fresh.ok) {
            cache.put(req, fresh.clone());
          }
          return fresh;
        } catch {
          const cached = await cache.match(req);
          return (
            cached ||
            new Response(JSON.stringify({ error: "offline" }), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            })
          );
        }
      })(),
    );
    return;
  }

  // 3) Same-origin static: cache-first
  event.respondWith(
    (async () => {
      const url = new URL(req.url);
      if (url.origin !== self.location.origin) {
        return fetch(req);
      }

      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(req);
      if (cached) return cached;

      try {
        const fresh = await fetch(req);
        if (fresh && fresh.ok) {
          cache.put(req, fresh.clone());
        }
        return fresh;
      } catch {
        return cached || fetch(req);
      }
    })(),
  );
});
