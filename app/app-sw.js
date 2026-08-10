const CACHE_NAME = "immigre-app-v5";
const CACHE_PREFIX = "immigre-app-";
const APP_SHELL = [
  "/app/",
  "/app/index.html",
  "/app/app.css",
  "/app/app.js",
  "/app/app.webmanifest",
  "/assets/logos/immigre-production-gold.png",
  "/assets/logos/immigre-production-logo-poster.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    for (const asset of APP_SHELL) {
      try {
        const response = await fetch(asset, { cache: "no-store" });
        if (response.ok && !response.redirected) await cache.put(asset, response);
      } catch {
        // Une ressource indisponible ne bloque pas l'installation de l'app.
      }
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function networkFirst(request, fallback = "/app/") {
  try {
    const response = await fetch(request, { cache: "no-store" });
    if (response.ok && !response.redirected) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    return (await caches.match(request)) || (await caches.match(fallback)) || Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET"
    || request.headers.has("range")
    || url.origin !== self.location.origin
    || url.pathname.startsWith("/api/")
    || ["audio", "video"].includes(request.destination)) return;

  if (request.mode === "navigate" || ["script", "style", "font"].includes(request.destination)) {
    event.respondWith(networkFirst(request));
    return;
  }

  if (request.destination === "image") {
    event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then((response) => {
      if (response.ok && !response.redirected) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)));
      }
      return response;
    })));
  }
});
