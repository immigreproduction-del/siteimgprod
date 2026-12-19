const CACHE_NAME = "immigre-social-shell-v254";
const CACHE_PREFIX = "immigre-social-shell-";
const LEGACY_CACHE_PREFIX = "immigre-social-v";
const IMAGE_CACHE_NAME = "immigre-social-images-v4";
const IMAGE_CACHE_PREFIX = "immigre-social-images-";
const MAX_IMAGE_ENTRIES = 160;

async function networkFetch(input, init = {}, timeoutMs = 10_000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}
// Le HTML publié est la source des URL versionnées. Les médias des jeux et des
// passeports ne font pas partie du démarrage, ils se chargent à la demande.
const APP_SHELL = [
  "/social-app/",
  "/social-app.webmanifest",
  "/assets/vendor/hls.light.min.js",
  "/assets/logos/immigre-production-logo.png",
  "/assets/app-icons/social-192.png",
  "/assets/app-icons/social-512.png",
];

function startupAssets(html) {
  const assets = new Set(APP_SHELL.slice(1));
  for (const match of html.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)=["'](\/[^"']+\.(?:css|js)(?:\?[^"']*)?)["']/gi)) {
    const url = new URL(match[1], self.location.origin);
    if (url.origin === self.location.origin) assets.add(url.pathname + url.search);
  }
  return [...assets];
}

async function installShell() {
  const cache = await caches.open(CACHE_NAME);
  const page = await networkFetch("/social-app/", { cache: "no-store" });
  if (!page.ok || page.redirected) throw new Error("Page de démarrage indisponible");
  const queue = startupAssets(await page.clone().text());
  async function populate() {
    while (queue.length) {
      const asset = queue.shift();
      try {
        const response = await networkFetch(asset, { cache: "no-store" });
        if (response.ok && !response.redirected && !response.headers.get("content-type")?.includes("text/html")) {
          await cache.put(asset, response);
        }
      } catch {
        // Un prochain chargement en ligne complètera les ressources manquantes.
      }
    }
  }
  await Promise.all(Array.from({ length: 6 }, populate));
  await cache.put("/social-app/", page);
}

self.addEventListener("install", (event) => {
  // Une mise à jour attend la fermeture des fenêtres pour préserver les parties en cours.
  event.waitUntil(installShell());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith(CACHE_PREFIX)
        || key.startsWith(LEGACY_CACHE_PREFIX)
        || (key.startsWith(IMAGE_CACHE_PREFIX) && key !== IMAGE_CACHE_NAME))
      .filter((key) => key !== CACHE_NAME)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    await Promise.all(clients.map(async (client) => {
      client.postMessage({ type: "immigre-cache-ready", version: CACHE_NAME });
    }));
  })());
});

function isImageRequest(request, url) {
  return request.destination === "image" || /\.(?:avif|gif|jpe?g|png|svg|webp)(?:$|\?)/i.test(url.pathname);
}

function isCacheableImageRequest(request, url) {
  if (!isImageRequest(request, url)) return false;
  return url.origin === self.location.origin || [
    "res.cloudinary.com",
    "i1.sndcdn.com",
    "static-cdn.jtvnw.net",
    "cdn.7tv.app",
    "cdn.betterttv.net",
  ].includes(url.hostname);
}

async function trimImageCache(cache) {
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_IMAGE_ENTRIES)).map((key) => cache.delete(key)));
}

async function cacheFirstImage(request, event) {
  const cache = await caches.open(IMAGE_CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;
  const url = new URL(request.url);
  if (url.origin === self.location.origin && APP_SHELL.includes(url.pathname)) {
    const icon = await (await caches.open(CACHE_NAME)).match(url.pathname);
    if (icon) return icon;
  }
  try {
    const response = await networkFetch(request, {}, 12_000);
    if (response.ok || response.type === "opaque") {
      const copy = response.clone();
      event.waitUntil(cache.put(request, copy).then(() => trimImageCache(cache)));
    }
    return response;
  } catch {
    return cached || Response.error();
  }
}

// Opening the app always asks the network first, so one launch is enough to get a new version.
// The cached page is only used offline or when the network is too slow to answer in time.
async function freshNavigation(request, url) {
  const cache = await caches.open(CACHE_NAME);
  try {
    let response = await networkFetch(request, { cache: "no-store" }, 4_000);
    if (response.redirected) response = await networkFetch(response.url, { cache: "no-store" }, 4_000);
    if (response.ok && !response.redirected) {
      await cache.put(url.pathname, response.clone());
      return response;
    }
    return (await cache.match(url.pathname)) || response;
  } catch {
    return (await cache.match(url.pathname))
      || (url.pathname.startsWith("/social-app/") && await cache.match("/social-app/"))
      || Response.error();
  }
}

async function cachedShell(request, event, url) {
  if (request.mode === "navigate") return freshNavigation(request, url);
  const cache = await caches.open(CACHE_NAME);
  const cacheKey = url.pathname + url.search;
  const cached = await cache.match(cacheKey);
  const refresh = (async () => {
    let response = await networkFetch(request, { cache: "no-store" });
    if (response.redirected) response = await networkFetch(response.url, { cache: "no-store" });
    if (response.headers.get("content-type")?.includes("text/html")) throw new Error("Ressource invalide");
    if (response.ok && !response.redirected) await cache.put(cacheKey, response.clone());
    return response;
  })();
  if (cached) {
    event.waitUntil(refresh.catch(() => undefined));
    return cached;
  }
  try {
    return await refresh;
  } catch {
    return (await cache.match(cacheKey)) || Response.error();
  }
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
  if (url.origin === self.location.origin && (url.pathname.startsWith("/api/") || url.pathname === "/app-update.json")) return;

  if (isCacheableImageRequest(request, url)) {
    event.respondWith(cacheFirstImage(request, event));
    return;
  }

  if (url.origin !== self.location.origin) return;
  if (["audio", "video"].includes(request.destination)) return;
  if (url.pathname === "/social-app/admin" || url.pathname === "/social-app/admin/") {
    event.respondWith(networkFetch(request, { cache: "no-store" }).catch(() => Response.error()));
    return;
  }

  if (request.mode === "navigate" || APP_SHELL.includes(url.pathname) || /\.(?:js|css)$/i.test(url.pathname)) {
    event.respondWith(cachedShell(request, event, url));
    return;
  }

  event.respondWith((async () => {
    try {
      let response = await networkFetch(request, { cache: "no-store" });
      if (response.redirected) response = await networkFetch(response.url, { cache: "no-store" });
      if (response.ok && !response.redirected) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)));
      }
      return response;
    } catch {
      return (await caches.match(request)) || Response.error();
    }
  })());
});
