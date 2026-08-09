const SITE_CACHE = "immigre-site-v1";
const IMAGE_CACHE = "immigre-images-v1";
const SITE_SHELL = [
  "/",
  "/styles.css",
  "/script.js",
  "/assets/logos/immigre-production-logo.png",
];
const IMAGE_HOSTS = new Set([
  "i1.sndcdn.com",
  "res.cloudinary.com",
]);

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SITE_CACHE);
    await cache.addAll(SITE_SHELL);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys
        .filter((key) => ![SITE_CACHE, IMAGE_CACHE].includes(key))
        .map((key) => caches.delete(key)),
    )).then(() => self.clients.claim()),
  );
});

function isImageRequest(request, url) {
  return request.destination === "image"
    || /\.(?:avif|gif|jpe?g|png|webp)(?:$|\?)/i.test(url.pathname);
}

function isStaticRequest(request, url) {
  return url.origin === self.location.origin
    && ["script", "style", "font", "image"].includes(request.destination);
}

async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok || response.type === "opaque") {
    const cache = await caches.open(cacheName);
    await cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.pathname.startsWith("/api/") || url.pathname.startsWith("/social-app")) {
    return;
  }

  if (isImageRequest(request, url) && (url.origin === self.location.origin || IMAGE_HOSTS.has(url.hostname))) {
    event.respondWith(cacheFirst(request, url.origin === self.location.origin ? SITE_CACHE : IMAGE_CACHE));
    return;
  }

  if (isStaticRequest(request, url)) {
    event.respondWith(cacheFirst(request, SITE_CACHE));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        return await fetch(request, { cache: "no-store" });
      } catch {
        return caches.match("/");
      }
    })());
  }
});
