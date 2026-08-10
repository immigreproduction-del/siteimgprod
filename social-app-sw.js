const CACHE_NAME = "immigre-social-v11";
const IMAGE_CACHE = "immigre-social-images-v1";
const IMAGE_HOSTS = new Set(["i1.sndcdn.com", "res.cloudinary.com"]);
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
    caches.keys().then((keys) => Promise.all(keys.filter((key) => ![CACHE_NAME, IMAGE_CACHE].includes(key)).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

async function cacheImage(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok || response.type === "opaque") {
    const cache = await caches.open(IMAGE_CACHE);
    await cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener("push", (event) => {
  event.waitUntil((async () => {
    let payload = {};
    try { payload = event.data ? event.data.json() : {}; } catch { payload = {}; }
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    clients.forEach((client) => client.postMessage({ type: "social-refresh" }));
    await self.registration.showNotification(payload.title || "Immigré Social", {
      body: payload.body || "Nouvelle activité dans la kommu.",
      icon: "/assets/app-icons/social-192.png",
      badge: "/assets/app-icons/social-192.png",
      tag: payload.tag || "immigre-social",
      renotify: true,
      data: { url: payload.url || "/social-app/" },
    });
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const target = new URL(event.notification.data?.url || "/social-app/", self.location.origin).href;
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = clients.find((client) => client.url.startsWith(self.location.origin + "/social-app"));
    if (existing) {
      await existing.focus();
      if ("navigate" in existing) await existing.navigate(target);
    } else {
      await self.clients.openWindow(target);
    }
  })());
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET") return;
  if (url.origin !== self.location.origin) {
    if (event.request.destination === "image" && IMAGE_HOSTS.has(url.hostname)) {
      event.respondWith(cacheImage(event.request));
    }
    return;
  }
  if (url.pathname.startsWith("/api/")) return;
  event.respondWith(
    (async () => {
      let response;
      try {
        response = await fetch(event.request, { cache: "no-store" });
      } catch {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        throw new Error("Ressource indisponible");
      }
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
