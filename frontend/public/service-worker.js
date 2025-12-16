/* AGRIT Service Worker (simple app shell + API GET cache)
   Offline mode: read-only cache (as per user choice 3A)
*/

const CACHE_NAME = "agrit-cache-v1";
const API_CACHE = "agrit-api-cache-v1";

const APP_SHELL = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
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
      self.clients.claim();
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

self.addEventListener("fetch", (event) => {
  const req = event.request;

  // Network-first for API GET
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

  // Cache-first for app shell
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(req);
      if (cached) return cached;
      try {
        const fresh = await fetch(req);
        if (fresh && fresh.ok && req.url.startsWith(self.location.origin)) {
          cache.put(req, fresh.clone());
        }
        return fresh;
      } catch {
        return cached || fetch(req);
      }
    })(),
  );
});
