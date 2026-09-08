/* Immigré runtime: progressive configuration, privacy-first diagnostics and resilient UI preferences. */
(() => {
  "use strict";

  const CONFIG_KEY = "immigre-runtime-config-v1";
  const EVENTS_KEY = "immigre-runtime-events-v1";
  const CONSENT_KEY = "immigre-diagnostics-consent";
  const TEXT_KEY = "immigre-text-scale";
  const CONTRAST_KEY = "immigre-high-contrast";
  const DATA_KEY = "immigre-reduce-data";
  const OFFLINE_ACTIONS_KEY = "immigre-offline-actions-v1";
  const MAX_EVENTS = 60;
  const MAX_OFFLINE_ACTIONS = 40;
  const allowedOfflineActions = new Set(["music-favorite", "music-queue", "social-draft", "preference"]);
  const defaults = {
    version: "local",
    flags: {
      dailyLoop: true,
      musicDiscovery: true,
      playbackResume: true,
      universeThemes: true,
      offlineStatus: true,
      anonymousDiagnostics: true,
      polishV2: true,
      ambientHome: true,
      smartPreload: true,
      offlineActions: true,
      performanceHealth: true,
    },
  };
  const surface = document.getElementById("socialApp") ? "app" : "site";
  document.documentElement.dataset.immigreSurface = surface;
  const platform = window.Capacitor?.isNativePlatform?.()
    ? String(window.Capacitor?.getPlatform?.() || "native")
    : /iphone|ipad|ipod/i.test(navigator.userAgent) ? "ios-web"
      : /android/i.test(navigator.userAgent) ? "android-web" : "web";
  let config = read(CONFIG_KEY, defaults);
  let flushing = false;
  const prefetched = new Set();

  function read(key, fallback) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "null");
      return value ?? fallback;
    } catch {
      return fallback;
    }
  }

  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch { return false; }
  }

  function scrub(value, maximum = 260) {
    return String(value || "")
      .replace(/https?:\/\/\S+/gi, "[url]")
      .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, "[email]")
      .replace(/[?&](?:token|key|secret|code|signature)=[^&\s]+/gi, "[secret]")
      .slice(0, maximum);
  }

  function enabled(flag) {
    return config?.flags?.[flag] !== false;
  }

  function goodConnection() {
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    return navigator.onLine !== false
      && localStorage.getItem(DATA_KEY) !== "1"
      && connection?.saveData !== true
      && !["slow-2g", "2g"].includes(String(connection?.effectiveType || ""));
  }

  function diagnostic(type, message, detail = {}) {
    if (!enabled("anonymousDiagnostics")) return;
    const events = read(EVENTS_KEY, []);
    const safeDetail = {};
    for (const [key, value] of Object.entries(detail || {}).slice(0, 8)) {
      if (["password", "token", "secret", "body", "email"].includes(key.toLowerCase())) continue;
      safeDetail[scrub(key, 40)] = typeof value === "number" || typeof value === "boolean" ? value : scrub(value, 120);
    }
    events.push({
      id: typeof crypto?.randomUUID === "function" ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
      type: scrub(type, 48).toLowerCase().replace(/[^a-z0-9:_-]/g, "-") || "client",
      message: scrub(message),
      detail: safeDetail,
      surface,
      platform,
      path: location.pathname.slice(0, 100),
      createdAt: new Date().toISOString(),
    });
    write(EVENTS_KEY, events.slice(-MAX_EVENTS));
    updateDiagnosticsUi();
    if (localStorage.getItem(CONSENT_KEY) === "1" && navigator.onLine) void flushDiagnostics();
  }

  async function flushDiagnostics() {
    if (flushing || !enabled("anonymousDiagnostics") || localStorage.getItem(CONSENT_KEY) !== "1" || !navigator.onLine) return;
    const events = read(EVENTS_KEY, []);
    if (!events.length) return;
    flushing = true;
    const batch = events.slice(0, 20);
    try {
      const response = await fetch("/api/client-events", {
        method: "POST",
        credentials: "same-origin",
        keepalive: true,
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ events: batch, runtimeVersion: config.version }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const sent = new Set(batch.map((event) => event.id));
      write(EVENTS_KEY, read(EVENTS_KEY, []).filter((event) => !sent.has(event.id)));
    } catch {
      // Diagnostics are best-effort and never block the app.
    } finally {
      flushing = false;
      updateDiagnosticsUi();
    }
  }

  function queueAction(type, detail = {}) {
    if (!enabled("offlineActions") || !allowedOfflineActions.has(type)) return false;
    const safeDetail = {};
    for (const [key, value] of Object.entries(detail || {}).slice(0, 6)) {
      if (!/^(?:id|active|position|screen|kind|updatedAt)$/i.test(key)) continue;
      safeDetail[scrub(key, 32)] = typeof value === "boolean" || typeof value === "number" ? value : scrub(value, 80);
    }
    const action = { id: typeof crypto?.randomUUID === "function" ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`, type, detail: safeDetail, createdAt: new Date().toISOString() };
    const actions = read(OFFLINE_ACTIONS_KEY, []);
    actions.push(action);
    write(OFFLINE_ACTIONS_KEY, actions.slice(-MAX_OFFLINE_ACTIONS));
    if (navigator.onLine) {
      if (typeof window.queueMicrotask === "function") window.queueMicrotask(flushActions);
      else window.setTimeout(flushActions, 0);
    }
    return true;
  }

  function flushActions() {
    if (!enabled("offlineActions") || !navigator.onLine) return;
    const actions = read(OFFLINE_ACTIONS_KEY, []);
    if (!actions.length) return;
    actions.forEach((action) => window.dispatchEvent(new CustomEvent("immigre:offline-action", { detail: action })));
    localStorage.removeItem(OFFLINE_ACTIONS_KEY);
    window.dispatchEvent(new CustomEvent("immigre:offline-actions-flushed", { detail: { count: actions.length } }));
  }

  function preload(url, { as = "image" } = {}) {
    if (!enabled("smartPreload") || !goodConnection()) return false;
    let target;
    try { target = new URL(String(url || ""), location.href); } catch { return false; }
    if (!/^https?:$/.test(target.protocol) || prefetched.has(target.href) || prefetched.size >= 12) return false;
    if (as === "audio" && target.origin !== location.origin) return false;
    prefetched.add(target.href);
    const link = document.createElement("link");
    link.rel = as === "image" ? "preload" : "prefetch";
    link.as = as;
    link.href = target.href;
    document.head.appendChild(link);
    return true;
  }

  function measure(name, startedAt, detail = {}) {
    if (!enabled("performanceHealth")) return 0;
    const duration = Math.max(0, performance.now() - Number(startedAt || performance.now()));
    if (duration >= 1200) diagnostic("performance:slow", `${scrub(name, 60)} lent`, { ...detail, duration: Math.round(duration) });
    return duration;
  }

  function inspectPerformanceBudget() {
    if (!enabled("performanceHealth") || !("getEntriesByType" in performance)) return;
    const resources = performance.getEntriesByType("resource");
    const bytes = resources.reduce((total, entry) => total + Math.max(0, Number(entry.transferSize || 0)), 0);
    const slow = resources.filter((entry) => Number(entry.duration) > 2500).length;
    const oversized = resources.filter((entry) => Number(entry.transferSize) > 1_500_000).length;
    if (bytes > 8_000_000 || slow > 2 || oversized) {
      document.documentElement.classList.add("immigre-budget-warning");
      diagnostic("performance:budget", "Budget de chargement dépassé", { kilobytes: Math.round(bytes / 1024), slow, oversized });
    }
  }

  function monitorMediaFailures() {
    document.addEventListener("error", (event) => {
      const media = event.target;
      if (!(media instanceof HTMLImageElement || media instanceof HTMLAudioElement || media instanceof HTMLVideoElement || media instanceof HTMLIFrameElement)) return;
      let source = "";
      try { source = new URL(media.currentSrc || media.src || "", location.href).hostname; } catch {}
      diagnostic("media:error", `${media.tagName.toLowerCase()} indisponible`, { host: source || "local", screen: document.body?.dataset?.appScreen || "" });
    }, true);
  }

  function applyPreferences() {
    const scale = ["small", "normal", "large"].includes(localStorage.getItem(TEXT_KEY)) ? localStorage.getItem(TEXT_KEY) : "normal";
    const contrast = localStorage.getItem(CONTRAST_KEY) === "1";
    const reduceData = localStorage.getItem(DATA_KEY) === "1" || navigator.connection?.saveData === true;
    document.documentElement.dataset.immigreText = scale;
    document.documentElement.classList.toggle("immigre-high-contrast", contrast);
    document.documentElement.classList.toggle("immigre-reduce-data", reduceData);
    const scaleSelect = document.getElementById("appTextScale");
    if (scaleSelect) scaleSelect.value = scale;
    const contrastInput = document.getElementById("appHighContrast");
    if (contrastInput) contrastInput.checked = contrast;
    const dataInput = document.getElementById("appReduceData");
    if (dataInput) dataInput.checked = localStorage.getItem(DATA_KEY) === "1";
  }

  function ensureStatusBanner() {
    if (!enabled("offlineStatus") || document.getElementById("immigreNetworkStatus")) return;
    const banner = document.createElement("div");
    banner.id = "immigreNetworkStatus";
    banner.className = "immigre-network-status";
    banner.setAttribute("role", "status");
    banner.setAttribute("aria-live", "polite");
    banner.innerHTML = '<span aria-hidden="true"></span><strong></strong><small></small>';
    document.body.appendChild(banner);
    updateNetworkStatus();
  }

  function updateNetworkStatus() {
    const banner = document.getElementById("immigreNetworkStatus");
    if (!banner) return;
    const online = navigator.onLine;
    banner.classList.toggle("is-visible", !online);
    banner.querySelector("strong").textContent = online ? "Connexion retrouvée" : "Mode hors connexion";
    banner.querySelector("small").textContent = online ? "Synchronisation en cours" : "L’app reste accessible. Les actions seront reprises dès le retour du réseau.";
    document.documentElement.classList.toggle("immigre-offline", !online);
    const status = document.getElementById("appRuntimeNetwork");
    if (status) status.textContent = online ? "En ligne" : "Hors connexion";
  }

  function updateDiagnosticsUi() {
    const count = read(EVENTS_KEY, []).length;
    const status = document.getElementById("appDiagnosticsStatus");
    if (status) status.textContent = count ? `${count} événement${count > 1 ? "s" : ""} en attente` : "Aucun incident en attente";
    const input = document.getElementById("appDiagnosticsConsent");
    if (input) input.checked = localStorage.getItem(CONSENT_KEY) === "1";
  }

  function downloadDiagnostics() {
    const payload = {
      exportedAt: new Date().toISOString(),
      surface,
      platform,
      runtimeVersion: config.version,
      events: read(EVENTS_KEY, []),
    };
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
    link.download = `immigre-diagnostics-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  function bindSettings() {
    document.getElementById("appTextScale")?.addEventListener("change", (event) => {
      localStorage.setItem(TEXT_KEY, event.target.value);
      if (!navigator.onLine) queueAction("preference", { kind: "text-scale", updatedAt: new Date().toISOString() });
      applyPreferences();
    });
    document.getElementById("appHighContrast")?.addEventListener("change", (event) => {
      localStorage.setItem(CONTRAST_KEY, event.target.checked ? "1" : "0");
      if (!navigator.onLine) queueAction("preference", { kind: "contrast", active: event.target.checked, updatedAt: new Date().toISOString() });
      applyPreferences();
    });
    document.getElementById("appReduceData")?.addEventListener("change", (event) => {
      localStorage.setItem(DATA_KEY, event.target.checked ? "1" : "0");
      if (!navigator.onLine) queueAction("preference", { kind: "reduce-data", active: event.target.checked, updatedAt: new Date().toISOString() });
      applyPreferences();
    });
    document.getElementById("appDiagnosticsConsent")?.addEventListener("change", (event) => {
      localStorage.setItem(CONSENT_KEY, event.target.checked ? "1" : "0");
      if (event.target.checked) void flushDiagnostics();
    });
    document.getElementById("appDiagnosticsExport")?.addEventListener("click", downloadDiagnostics);
    document.getElementById("appDiagnosticsClear")?.addEventListener("click", () => {
      localStorage.removeItem(EVENTS_KEY);
      updateDiagnosticsUi();
    });
    applyPreferences();
    updateDiagnosticsUi();
  }

  async function loadConfig() {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 3500);
    try {
      const response = await fetch("/api/app-config", { cache: "no-store", credentials: "same-origin", headers: { Accept: "application/json" }, signal: controller.signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const remote = await response.json();
      if (remote?.flags && typeof remote.flags === "object") {
        config = { ...defaults, ...remote, flags: { ...defaults.flags, ...remote.flags }, cachedAt: Date.now() };
        write(CONFIG_KEY, config);
      }
    } catch {
      config = { ...defaults, ...(config || {}), flags: { ...defaults.flags, ...(config?.flags || {}) } };
    } finally {
      window.clearTimeout(timeout);
      document.documentElement.dataset.immigreRuntime = config.version || "local";
      window.dispatchEvent(new CustomEvent("immigre:runtime-ready", { detail: { config } }));
      ensureStatusBanner();
    }
  }

  window.addEventListener("error", (event) => diagnostic("runtime:error", event.message || "Erreur JavaScript", { source: event.filename?.split("/").pop() || "", line: event.lineno || 0 }));
  window.addEventListener("unhandledrejection", (event) => diagnostic("runtime:promise", event.reason?.message || event.reason || "Promesse rejetée"));
  window.addEventListener("offline", () => { updateNetworkStatus(); diagnostic("network:offline", "Connexion perdue"); });
  window.addEventListener("online", () => { updateNetworkStatus(); void flushDiagnostics(); flushActions(); });
  window.addEventListener("immigre:diagnostic", (event) => diagnostic(event.detail?.type || "app:event", event.detail?.message || "", event.detail?.context || {}));
  document.addEventListener("DOMContentLoaded", () => { applyPreferences(); bindSettings(); ensureStatusBanner(); monitorMediaFailures(); flushActions(); });
  window.addEventListener("load", () => window.setTimeout(inspectPerformanceBudget, 1200), { once: true });

  window.ImmigreRuntime = {
    enabled,
    diagnostic,
    flush: flushDiagnostics,
    config: () => ({ ...config, flags: { ...config.flags } }),
    preferences: applyPreferences,
    goodConnection,
    preload,
    measure,
    queueAction,
    flushActions,
  };
  void loadConfig();
})();
