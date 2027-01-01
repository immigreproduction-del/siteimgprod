const CACHE_NAME = "immigre-social-shell-v264";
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
const APP_SHELL = [
  "/audio-stream.js",
  "/assets/vendor/hls.light.min.js",
  "/social-app/",
  "/social-app.css",
  "/social-app.js",
  "/voice-capsules.js",
  "/voice-capsules.css",
  "/social-comfort.js",
  "/social-comfort.css",
  "/app-admin.js",
  "/app-admin.css",
  "/social-app-bootstrap.js",
  "/social-hub.css",
  "/social-hub.js",
  "/vinyl-scratch.js",
  "/app-runtime.js",
  "/app-runtime.css",
  "/lib/shuffle-cycle.js",
  "/social-v2.css",
  "/social-v2.js",
  "/app-fx.js",
  "/app-fx.css",
  "/kafmoments.js",
  "/kafmoments.css",
  "/image-cropper.js",
  "/hub-kommu.css",
  "/home-simple.css",
  "/music-simple.css",
  "/blindtest-show.css",
  "/blindtest-show.js",
  "/hub-suite.css",
  "/kafcenter.css",
  "/app-polish.css",
  "/app-finish.css",
  "/social-finish.css",
  "/player-v3.css",
  "/v3-welcome.css",
  "/v3-welcome.js",
  "/kafmonde-welcome.css",
  "/kafmonde-welcome.js",
  "/sun-times.js",
  "/social-pulse.js",
  "/al-marj-core.js",
  "/al-marj.js",
  "/al-marj.css",
  "/juste-kafpoint.js",
  "/juste-kafpoint.css",
  "/app-gestures.js",
  "/app-v4.js",
  "/guerre-teams.js",
  "/app-native.js",
  "/social-noel-snow.js",
  "/app-v4.css",
  "/guerre-teams.css",
  "/assets/daily-vote/keur-sticker-480.webp",
  "/social-pulse.css",
  "/kafmillion-show.js",
  "/kafmillion-show.css",
  "/experience-v2.js",
  "/music-library.js",
  "/klip-library.js",
  "/experience-v2.css",
  "/passport-client.js",
  "/community-recap.js",
  "/social-community-suite.js",
  "/kafmillion-game.css",
  "/kafmillion-tv.css",
  "/kafmillion-game.js",
  "/kafmillion-host-dialogues.js",
  "/assets/games/kafmillion-media/transition.mp3?v=2",
  "/assets/games/kafmillion-media/presenter/01_pointe_camera.png",
  "/assets/games/kafmillion-media/presenter/02_pouce_leve_casque.png",
  "/assets/games/kafmillion-media/presenter/03_ajuste_casque.png",
  "/assets/games/kafmillion-media/presenter/04_reflexion.png",
  "/assets/games/kafmillion-media/presenter/05_machiavelique.png",
  "/assets/games/kafmillion-media/presenter/06_pointe_sur_le_cote.png",
  "/assets/games/kafmillion-media/presenter/07_stop.png",
  "/assets/games/kafmillion-media/presenter/08_argent.png",
  "/assets/games/kafmillion-media/presenter/09_pouce_simple.png",
  "/assets/games/kafmillion-media/presenter/10_double_pouce.png",
  "/assets/games/kafmillion-media/presenter/11_chut.png",
  "/assets/games/kafmillion-media/presenter/12_coeur_mains.png",
  "/assets/games/kafmillion-media/presenter/13_tasse.png",
  "/assets/games/kafmillion-media/presenter/14_surprise.png",
  "/assets/games/kafmillion-media/presenter/15_idee_tempe.png",
  "/assets/games/kafmillion-media/presenter/16_lunettes.png",
  "/assets/games/kafmillion-media/presenter/17_victoire.png",
  "/assets/games/kafmillion-media/menu.png",
  "/assets/games/kafmillion-announcement.jpg",
  "/assets/games/kafmillion-media/question.png",
  "/assets/games/kafmillion-media/attentereponse.png",
  "/assets/games/kafmillion-media/bravo.png",
  "/assets/games/kafmillion-media/tromper.png",
  "/assets/games/kafmillion-callers/fafanou.png",
  "/assets/icons/kafidees.gif",
  "/assets/hub/hub-kommunautaire-header.webp",
  "/assets/app-preview/home-morning.webp",
  "/assets/app-preview/home-afternoon-clear.webp",
  "/assets/app-preview/home-evening.webp",
  "/assets/app-preview/home-night-clear.webp",
  "/assets/app-preview/immigre-games.webp",
  "/assets/app-preview/kafblindtest-banner.webp",
  "/assets/app-preview/kafmusique-du-jour-banner.webp",
  "/assets/passport/member-passport-template.png",
  "/assets/passport/passport-layout.json",
  "/assets/passport/passport-series.json",
  "/assets/passport/qrcode-browser.js",
  "/assets/passport/series/red-dead-redemption-2.png",
  "/assets/passport/series/battlefield-v.png",
  "/assets/passport/series/uwu.png",
  "/assets/passport/series/prestige-noir-or.png",
  "/assets/passport/series/cyberpunk.png",
  "/assets/passport/series/galaxie.png",
  "/assets/logos/immigre-production-logo.png",
  "/assets/app-icons/social-192.png",
  "/assets/app-icons/social-512.png",
  "/assets/app-icons/reader-shuffle.png",
  "/assets/app-icons/reader-repeat.png",
];
const APP_SHELL_PATHS = new Set(APP_SHELL.map((asset) => new URL(asset, self.location.origin).pathname));

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    for (const asset of APP_SHELL) {
      try {
        const response = await networkFetch(asset, { cache: "no-store" });
        if (response.ok && !response.redirected) await cache.put(asset, response);
      } catch {
        // L'app reste installable même si une ressource est momentanément indisponible.
      }
    }
    // Une mise à jour attend la fermeture réelle des fenêtres ouvertes. Cela évite
    // qu'une partie ou une publication soit interrompue en plein usage.
  })());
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
      || (await cache.match("/social-app/"))
      || Response.error();
  }
}

async function cachedShell(request, event, url) {
  if (request.mode === "navigate") return freshNavigation(request, url);
  const cache = await caches.open(CACHE_NAME);
  const cacheKey = url.searchParams.has("v") ? `${url.pathname}${url.search}` : url.pathname;
  const cached = await cache.match(cacheKey);
  const refresh = (async () => {
    let response = await networkFetch(request, { cache: "no-store" });
    if (response.redirected) response = await networkFetch(response.url, { cache: "no-store" });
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
    return (await cache.match(cacheKey))
      || (await cache.match(url.pathname))
      || (await cache.match("/social-app/"))
      || Response.error();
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

  if (isCacheableImageRequest(request, url)) {
    event.respondWith(cacheFirstImage(request, event));
    return;
  }

  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || ["audio", "video"].includes(request.destination)) return;
  if (url.pathname === "/social-app/admin" || url.pathname === "/social-app/admin/") {
    event.respondWith(networkFetch(request, { cache: "no-store" }).catch(() => Response.error()));
    return;
  }

  if (request.mode === "navigate" || APP_SHELL_PATHS.has(url.pathname)) {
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
      return (await caches.match(request))
        || (await caches.match(url.pathname))
        || (await caches.match("/social-app/"))
        || Response.error();
    }
  })());
});
