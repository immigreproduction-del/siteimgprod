const CACHE_NAME = "immigre-social-v42";
const IMAGE_CACHE = "immigre-social-images-v2";
const CACHE_PREFIX = "immigre-social-";
const MAX_IMAGE_ENTRIES = 140;
const IMAGE_HOSTS = new Set(["i1.sndcdn.com", "res.cloudinary.com"]);
const APP_SHELL = [
  "/social-app/",
  "/social-app.css",
  "/social-app.js",
  "/social-app-bootstrap.js",
  "/social-hub.css",
  "/social-hub.js",
  "/assets/logos/immigre-production-logo.png",
  "/assets/app-icons/social-192.png",
  "/assets/app-icons/social-512.png",
  "/assets/app-icons/reader-shuffle.png",
  "/assets/app-icons/reader-repeat.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    for (const asset of APP_SHELL) {
      try {
        const response = await fetch(asset, { cache: "no-store" });
        if (response.ok && !response.redirected) await cache.put(asset, response);
      } catch {
        // L'app reste installable même si une ressource est momentanément indisponible.
      }
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith(CACHE_PREFIX))
      .filter((key) => ![CACHE_NAME, IMAGE_CACHE].includes(key))
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function trimImageCache() {
  const cache = await caches.open(IMAGE_CACHE);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_IMAGE_ENTRIES)).map((key) => cache.delete(key)));
}

async function cacheImage(request, event = null) {
  const cache = await caches.open(IMAGE_CACHE);
  const cached = await cache.match(request);
  const network = fetch(request).then(async (response) => {
    if (response.ok || response.type === "opaque") {
      await cache.put(request, response.clone());
      await trimImageCache();
    }
    return response;
  }).catch(() => null);
  if (cached) {
    event?.waitUntil(network);
    return cached;
  }
  return (await network) || Response.error();
}

self.addEventListener("push", (event) => {
  event.waitUntil((async () => {
    let payload = {};
    try { payload = event.data ? event.data.json() : {}; } catch { payload = {}; }
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    clients.forEach((client) => client.postMessage({ type: "social-refresh" }));
    await self.registration.showNotification(payload.title || "Immigré App", {
      body: payload.body || "Nouvelle activité dans la kommu.",
      icon: "/assets/app-icons/social-192.png",
      badge: "/assets/app-icons/social-192.png",
      tag: payload.tag || "immigre-app",
      renotify: true,
      data: { url: payload.url || "/social-app/" },
    });
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const requested = new URL(event.notification.data?.url || "/social-app/", self.location.origin);
    const target = requested.origin === self.location.origin
      ? requested.href
      : new URL("/social-app/", self.location.origin).href;
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = clients.find((client) => client.url.startsWith(self.location.origin + "/social-app"));
    if (existing) {
      await existing.focus();
      if ("navigate" in existing && existing.url !== target) await existing.navigate(target);
    } else {
      await self.clients.openWindow(target);
    }
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || request.headers.has("range")) return;

  if (url.origin !== self.location.origin) {
    if (request.destination === "image" && IMAGE_HOSTS.has(url.hostname)) event.respondWith(cacheImage(request, event));
    return;
  }
  if (url.pathname.startsWith("/api/") || ["audio", "video"].includes(request.destination)) return;

  event.respondWith((async () => {
    try {
      let response = await fetch(request, { cache: "no-store" });
      if (response.redirected) response = await fetch(response.url, { cache: "no-store" });
      if (response.ok && !response.redirected) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)));
      }
      return response;
    } catch {
      return (await caches.match(request)) || (await caches.match("/social-app/")) || Response.error();
    }
  })());
});
