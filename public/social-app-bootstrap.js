(() => {
  // Appliquer les préférences avant le premier affichage et avant le module de Noël.
  const prefs = document.documentElement.dataset;
  try {
    const theme = localStorage.getItem("immigre-v4-theme");
    const decor = localStorage.getItem("immigre-v4-decor");
    prefs.theme = ["studio", "amoled", "gold", "sunset"].includes(theme) ? theme : "studio";
    prefs.decor = ["none", "winter", "spooky", "party"].includes(decor) ? decor : "auto";
    prefs.touch = localStorage.getItem("immigre-v4-touch") === "off" ? "off" : "on";
  } catch {}
  const userAgent = navigator.userAgent || "";
  const isIos = /iPad|iPhone|iPod/i.test(userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroid = /android/i.test(userAgent);
  const isNativeApp = Boolean(window.Capacitor?.isNativePlatform?.());
  const isStandalone = Boolean(isNativeApp || window.navigator.standalone || window.matchMedia("(display-mode: standalone)").matches);
  if (isIos) document.documentElement.classList.add("app-ios");
  if (isAndroid) document.documentElement.classList.add("app-android");
  document.documentElement.classList.add(isStandalone ? "app-standalone" : "app-browser");
  // Ce fichier externe est exécuté avant le premier affichage, y compris avec la CSP de production.
  if (window.Capacitor?.getPlatform?.() === "android") {
    let known;
    try { known = JSON.parse(localStorage.getItem("immigre-apk-check")); } catch {}
    if (!known || !(known.installed >= known.required)) {
      const root = document.documentElement;
      root.classList.add("app-update-gate");
      setTimeout(() => {
        if (root.dataset.updateBlocked !== "1") root.classList.remove("app-update-gate");
      }, 5000);
    }
  }
  // Opening animation, once per cold start. It never blocks taps and is skipped when motion is reduced.
  try {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && !sessionStorage.getItem("immigre-app-intro")) {
      sessionStorage.setItem("immigre-app-intro", "1");
      document.documentElement.classList.add("app-intro-play");
      setTimeout(() => document.documentElement.classList.remove("app-intro-play"), 1000);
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
    const { signal, ...options } = init;
    if (signal?.aborted) return Promise.reject(abortError());
    const key = url.pathname + url.search;
    let entry = recent.get(key);
    if (!entry || Date.now() - entry.at > SHARE_MS) {
      const controller = new AbortController();
      const current = { at: Date.now(), controller, pending: 0, done: false };
      const forget = () => { if (recent.get(key) === current) recent.delete(key); };
      // Attendre le corps JSON avant de libérer les délais individuels des appelants.
      current.response = nativeFetch(key, { ...options, signal: controller.signal }).then(async response => {
        if (!response.ok) forget();
        await response.clone().arrayBuffer();
        return response;
      }).catch(error => { forget(); throw error; }).finally(() => { current.done = true; });
      recent.set(key, current);
      setTimeout(forget, SHARE_MS);
      entry = current;
    }
    entry.pending++;
    let onAbort;
    return new Promise((resolve, reject) => {
      onAbort = () => reject(abortError());
      signal?.addEventListener("abort", onAbort, { once: true });
      entry.response.then(response => {
        if (!signal?.aborted) resolve(response.clone());
      }).catch(reject);
    }).finally(() => {
      signal?.removeEventListener("abort", onAbort);
      if (--entry.pending === 0 && !entry.done) {
        if (recent.get(key) === entry) recent.delete(key);
        entry.controller.abort();
      }
    });
  };
})();
