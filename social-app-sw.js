const CACHE_NAME = "immigre-social-v2";
const APP_SHELL = [
  "/social-app/",
  "/social-app.css",
  "/social-app.js",
  "/assets/logos/immigre-production-logo.png",
  "/assets/app-icons/social-192.png",
  "/assets/app-icons/social-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    for (const asset of APP_SHELL) {
      const response = await fetch(asset, { cache: "no-store" });
      if (response.ok && !response.redirected) {
        await cache.put(asset, response);
      }
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  event.respondWith(
    (async () => {
      const cached = await caches.match(event.request);
      if (cached) return cached;

      let response = await fetch(event.request);
      if (response.redirected) {
        response = await fetch(response.url, { cache: "no-store" });
      }
      if (response.ok && !response.redirected) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)));
      }
      return response;
    })().catch(async () => caches.match(event.request))
  );
});
