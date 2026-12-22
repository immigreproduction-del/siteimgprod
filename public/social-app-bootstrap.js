(() => {
  const userAgent = navigator.userAgent || "";
  const isIos = /iPad|iPhone|iPod/i.test(userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroid = /android/i.test(userAgent);
  const isNativeApp = Boolean(window.Capacitor?.isNativePlatform?.());
  const isStandalone = Boolean(isNativeApp || window.navigator.standalone || window.matchMedia("(display-mode: standalone)").matches);
  if (isIos) document.documentElement.classList.add("app-ios");
  if (isAndroid) document.documentElement.classList.add("app-android");
  document.documentElement.classList.add(isStandalone ? "app-standalone" : "app-browser");
  // APK Android : l'écran reste couvert jusqu'à la vérification de version, pour qu'une APK périmée
  // ne voie rien de la nouvelle app avant sa mise à jour. social-hub.js le découvre ; 5 s au plus sans réponse.
  try {
    if (window.Capacitor?.getPlatform?.() === "android") {
      const known = JSON.parse(localStorage.getItem("immigre-apk-check") || "null");
      if (!(known && known.installed >= known.required)) {
        const root = document.documentElement;
        root.classList.add("app-update-gate");
        setTimeout(() => { if (root.dataset.updateBlocked !== "1") root.classList.remove("app-update-gate"); }, 5000);
      }
    }
  } catch {}
  // Opening animation, once per cold start. It never blocks taps and is skipped when motion is reduced.
  try {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && !sessionStorage.getItem("immigre-app-intro")) {
      sessionStorage.setItem("immigre-app-intro", "1");
      document.documentElement.classList.add("app-intro-play");
      // app-v4.js retire la classe quand le logo a rejoint l'en-tête. Ce délai ne sert que si ce fichier ne charge pas.
      setTimeout(() => document.documentElement.classList.remove("app-intro-play"), 4500);
    }
  } catch {}
  // Shared API reads: every module asks for the session, votes, tracks... on its own.
  // Identical GETs within a few seconds share one request; any write clears the cache.
  const nativeFetch = window.fetch?.bind(window);
  if (!nativeFetch) return;
  const SHARE_MS = 4000;
  const recent = new Map();
  const abortError = () => new DOMException("La requête a été annulée.", "AbortError");
  window.fetch = (input, init = {}) => {
    const isRequest = typeof Request !== "undefined" && input instanceof Request;
    const method = String(init.method || (isRequest ? input.method : "GET")).toUpperCase();
    let url;
    try { url = new URL(isRequest ? input.url : String(input), location.href); } catch { return nativeFetch(input, init); }
    if (url.origin !== location.origin || !url.pathname.startsWith("/api/")) return nativeFetch(input, init);
    if (method !== "GET") {
      recent.clear();
      return nativeFetch(input, init).finally(() => recent.clear());
    }
    if (isRequest || init.body || url.pathname.startsWith("/api/audio") || /[?&](refresh|resolve)=1/.test(url.search)) return nativeFetch(input, init);
    const key = url.pathname + url.search;
    let entry = recent.get(key);
    if (!entry || Date.now() - entry.at > SHARE_MS) {
      const { signal, ...options } = init;
      entry = { at: Date.now(), response: nativeFetch(key, options) };
      recent.set(key, entry);
      const current = entry;
      current.response.then((response) => { if (!response.ok && recent.get(key) === current) recent.delete(key); }, () => { if (recent.get(key) === current) recent.delete(key); });
    }
    const shared = entry.response.then((response) => response.clone());
    const { signal } = init;
    if (!signal) return shared;
    if (signal.aborted) return Promise.reject(abortError());
    return new Promise((resolve, reject) => {
      const onAbort = () => reject(abortError());
      signal.addEventListener("abort", onAbort, { once: true });
      shared.then(resolve, reject).finally(() => signal.removeEventListener("abort", onAbort));
    });
  };
})();
