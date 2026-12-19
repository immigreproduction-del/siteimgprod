const SITE_CACHE = "immigre-site-v94";
const IMAGE_CACHE = "immigre-site-images-v5";
const CACHE_PREFIXES = ["immigre-site-", "immigre-images-"];
const MAX_IMAGE_ENTRIES = 160;
const SITE_SHELL = [
  "/audio-stream.js",
  "/",
  "/styles.css",
  "/site-v3.css",
  "/site-v4.css",
  "/site-v4-studio.js",
  "/image-cropper.js",
  "/assets/kronikesanciennes/kronikes-1.png",
  "/assets/minigame/oswald-bold.ttf",
  "/social-v3.css",
  "/admin-v3.css",
  "/script.js",
  "/game-results.js",
  "/voice-capsules.js",
  "/voice-capsules.css",
  "/social-comfort.js",
  "/social-comfort.css",
  "/app-runtime.js",
  "/app-runtime.css",
  "/lib/shuffle-cycle.js",
  "/sun-times.js",
  "/site-app-features.js",
  "/site-app-extras.js",
  "/vinyl-scratch.js",
  "/kafmoments.js",
  "/kafmoments.css",
  "/social-pulse.js",
  "/social-pulse.css",
  "/site-kommu-suite.js",
  "/site-kommu-suite.css",
  "/music-library.js",
  "/klip-library.js",
  "/passport-client.js",
  "/community-recap.js",
  "/passport-calibration-admin.js",
  "/games-frame.js",
  "/passport-calibration-admin.css",
  "/assets/passport/qrcode-browser.js",
  "/assets/passport/passport-series.json",
  "/assets/logos/immigre-production-logo.png",
  "/assets/logos/immigre-production-logo-192.webp",
];
const IMAGE_HOSTS = new Set(["i1.sndcdn.com"]);

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SITE_CACHE);
    for (const asset of SITE_SHELL) {
      try {
        const response = await fetch(asset, { cache: "no-store" });
        if (response.ok && !response.redirected) await cache.put(asset, response);
      } catch {
        // Une ressource manquante ne doit pas bloquer l'installation complète.
      }
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => CACHE_PREFIXES.some((prefix) => key.startsWith(prefix)))
      .filter((key) => ![SITE_CACHE, IMAGE_CACHE].includes(key))
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

function isImageRequest(request, url) {
  return request.destination === "image" || /\.(?:avif|gif|jpe?g|png|webp)(?:$|\?)/i.test(url.pathname);
}

async function trimCache(cacheName, maximum) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - maximum)).map((key) => cache.delete(key)));
}

async function staleWhileRevalidate(request, cacheName, maximum = 0, event = null) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const network = fetch(request).then(async (response) => {
    if (response.ok || response.type === "opaque") {
      await cache.put(request, response.clone());
      if (maximum) await trimCache(cacheName, maximum);
    }
    return response;
  }).catch(() => null);
  if (cached) {
    event?.waitUntil(network);
    return cached;
  }
  return (await network) || Response.error();
}

async function networkFirst(request, fallback = "/") {
  try {
    const response = await fetch(request, { cache: "no-store" });
    if (response.ok && !response.redirected) {
      const cache = await caches.open(SITE_CACHE);
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    return (await caches.match(request)) || (await caches.match(fallback)) || Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET"
    || request.headers.has("range")
    || url.pathname.startsWith("/api/")
    || url.pathname.startsWith("/social-app")
    || url.pathname.startsWith("/app/")) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
    return;
  }

  // Cloudinary media must always come from its CDN. Caching opaque responses
  // here could preserve a failed image forever in normal browsing sessions.
  if (url.hostname === "res.cloudinary.com") return;

  if (isImageRequest(request, url) && (url.origin === self.location.origin || IMAGE_HOSTS.has(url.hostname))) {
    event.respondWith(staleWhileRevalidate(request, IMAGE_CACHE, MAX_IMAGE_ENTRIES, event));
    return;
  }

  if (url.origin === self.location.origin && ["script", "style", "font"].includes(request.destination)) {
    event.respondWith(networkFirst(request));
  }
});
