(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const coverAccents = new Map();
  const coverAccentRequests = new Set();
  const isAndroidNative = Boolean(window.Capacitor?.isNativePlatform?.() && window.Capacitor?.getPlatform?.() === "android");
  const isLocalPreview = /^(?:localhost|127\.0\.0\.1)$/.test(location.hostname);
  const previewParams = new URLSearchParams(location.search);
  const androidUpdatePreview = isLocalPreview && previewParams.has("previewAndroidUpdate");
  const androidUiPreview = isLocalPreview && previewParams.has("previewAndroidUi");
  const iosUiPreview = isLocalPreview && previewParams.has("previewIosUi");
  const isIosDevice = /iphone|ipad|ipod/i.test(navigator.userAgent || "") || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandaloneDisplay = Boolean(window.navigator.standalone || window.matchMedia("(display-mode: standalone)").matches);
  const isAndroidApp = isAndroidNative || androidUiPreview;
  const isIosApp = iosUiPreview || (isIosDevice && isStandaloneDisplay);
  const useIosPlayback = isIosDevice || iosUiPreview;
  const isAppPlayer = isAndroidApp || isIosApp;
  const androidAudioBridge = isAndroidNative ? window.Capacitor?.Plugins?.ImmigreAudio : null;
  const androidUpdater = isAndroidNative ? window.Capacitor?.Plugins?.ImmigreUpdate : null;
  const androidAudio = androidAudioBridge;
  document.documentElement.classList.toggle("app-android-apk", isAndroidApp);
  document.documentElement.classList.toggle("app-ios-player", isIosApp);
  const productionOrigin = "https://immigreprod.pages.dev";
  const fallbackArtwork = "/assets/logos/immigre-production-logo-poster.png";
  const pendingListenMaxAge = 6 * 60 * 60 * 1000;
  const shuffleCycleApi = window.ImmigreShuffleCycle;
  const shuffleCycleStorageKey = "immigre-app-shuffle-cycle-v1";
  const shuffleHistoryStorageKey = "immigre-app-shuffle-history-v1";
  const shuffleHistoryMaxAge = 7 * 24 * 60 * 60 * 1000;
  const shuffleHistoryMaxEntries = 100;
  const favoriteTracksStorageKey = "immigre-music-favorites-v1";
  const recentTracksStorageKey = "immigre-music-recents-v1";
  const playbackResumeStorageKey = "immigre-music-resume-v1";
  const catalogCacheStorageKey = "immigre-app-catalog-cache-v2";
  const clips = window.ImmigreKlips?.all?.() || [];
  const hubKlipPlayers = new Map();
  let hubYouTubeApiReady = null;
  let hubKlipObserver = null;
  const fallbackTracks = [
    { id: "fallback-1", title: "brrrougasexe", account: "Immigré Production 3", date: "2026-07-16T00:00:00Z", plays: 0, artwork: fallbackArtwork, srcUrl: "https://soundcloud.com/immigreproduction3/brrrougasexe" },
    { id: "fallback-2", title: "No Al Marj No Party", account: "Immigré Production 3", date: "2026-07-16T00:00:00Z", plays: 0, artwork: fallbackArtwork, srcUrl: "https://soundcloud.com/immigreproduction3/namnp" },
  ];
  const fallbackAlbums = [
    {
      id: "kronikes-anciennes", title: "Kronikes Anciennes", year: "Album",
      url: "https://soundcloud.com/immigreproduction2/sets/kronikes-anciennes",
      artwork: "https://i1.sndcdn.com/artworks-x9qr1g0F4mI48ntj-m3lAGg-t500x500.jpg",
      trackPermalinks: ["le-prelude-delzen-10", "la-commu-de-kafka-11", "son-envie-de-rager-12", "roulette-all-1", "ne-me-ban-pas-encore-2"],
    },
    {
      id: "summer-mix-2026", title: "Summer Mix 2026", year: "2026",
      url: "https://soundcloud.com/immigreproduction2/sets/summer-mix-2026",
      artwork: "https://i1.sndcdn.com/artworks-KQD4rcbmOMr50N8X-nfZByg-t500x500.jpg",
      trackPermalinks: ["epic-aeem-2026-remix-1", "sup_nono-outrun-2026-remix-2", "k-kom-kanet-2026-remix-3", "synthwave-aeem2026-remix-4", "fafanou-grosse-merde-2026-remix-5"],
    },
  ];
  const fallbackProducts = [
    { name: "Kronikes Anciennes album", kind: "Kronikes Anciennes", price: "24,99 EUR", image: "assets/kronikesanciennes/kronikes-1.png" },
    { name: "Kronikes Anciennes t-shirt", kind: "Kronikes Anciennes", price: "39,99 EUR", image: "assets/kronikesanciennes/kronikes-2.png" },
    { name: "Kronikes Anciennes hoodie", kind: "Kronikes Anciennes", price: "79,99 EUR", image: "assets/kronikesanciennes/kronikes-3.png" },
    { name: "Kronikes Anciennes mug", kind: "Kronikes Anciennes", price: "19,99 EUR", image: "assets/kronikesanciennes/kronikes-4.png" },
    { name: "Summer Mix 2026 album", kind: "Album", price: "24,99 EUR", image: "assets/merch/merch-1.png" },
    { name: "T-shirt Immigré Prod", kind: "Merch", price: "39,99 EUR", image: "assets/merch/merch-2.png" },
    { name: "Hoodie Immigré Prod", kind: "Merch", price: "79,99 EUR", image: "assets/merch/merch-3.png" },
    { name: "Mug Immigré Prod", kind: "Merch", price: "14,99 EUR", image: "assets/merch/merch-4.png" },
  ];
  const homeModuleCatalog = [
    { id: "kafpoints", label: "Kafpoints", description: "Solde, défis et boutique", view: "home", icon: "kafpoints", glyph: "K" },
    { id: "music", label: "Titres", description: "Musique", view: "music", icon: "music", glyph: "♫" },
    { id: "social", label: "Social", description: "La kommu", view: "feed", icon: "social", glyph: "◎" },
    { id: "live", label: "Live", description: "La kommu maintenant", view: "live", icon: "live", glyph: "●" },
    { id: "radio", label: "Radio", description: "Deux stations", view: "radio", icon: "radio", glyph: "◉" },
    { id: "clips", label: "6", description: "Klips", view: "clips", icon: "clips", glyph: "▻" },
    { id: "albums", label: "Albums", description: "À écouter", view: "music", target: "albums", icon: "albums", glyph: "▣" },
    { id: "store", label: "Store", description: "Merch fictif", view: "store", icon: "store", glyph: "◇" },
    { id: "members", label: "Kommu", description: "Les membres", view: "members", icon: "members", glyph: "" },
    { id: "calendar", label: "Kalendar", description: "Dates de la kommu", view: "calendar", icon: "calendar", glyph: "17" },
    { id: "blindtest", label: "Kafblindtest", description: "Teste tes oreilles", view: "blindtest", icon: "blindtest", glyph: "?" },
    { id: "ideas", label: "Kafidées", description: "Propose et vote", view: "ideas", icon: "ideas", glyph: "✦" },
  ];
  const defaultHomeLayout = ["kafpoints", "music", "social", "live", "radio", "clips", "albums", "store", "members", "calendar", "blindtest", "ideas"];

  const state = {
    tracks: [], products: [], albums: fallbackAlbums, albumsRequest: null, filteredTracks: [], currentTrack: null, contextList: [], contextIndex: -1,
    shuffleHistory: [], shuffleHistoryIndex: -1, shuffleHistorySnapshot: readObject(shuffleHistoryStorageKey, null), shuffleCycle: readShuffleCycle(),
    queue: readJson("immigre-app-hub-queue", []), cart: readJson("immigre-app-hub-cart", []),
    favoriteTrackIds: readJson(favoriteTracksStorageKey, []).map(String).slice(0, 200), recentTracks: readJson(recentTracksStorageKey, []).slice(0, 40), discoveryMode: "recommended", resumeSnapshot: readObject(playbackResumeStorageKey, null), pendingResumePosition: 0, playbackPersistAt: 0,
    homeLayout: normalizeHomeLayout(readJson("immigre-app-home-layout", defaultHomeLayout)),
    homeVisible: readHomeVisibility(),
    volume: isAndroidNative ? 100 : clamp(Number(localStorage.getItem("immigre-app-volume") || 72), 0, 100),
    muted: isAndroidNative ? false : localStorage.getItem("immigre-app-muted") === "true", shuffle: localStorage.getItem("immigre-app-shuffle") === "true",
    repeat: localStorage.getItem("immigre-app-repeat") || "off", nativeAudio: false, isPlaying: false,
    playRequested: false, buffering: false, switching: false, miniDismissed: false, miniShortcutDismissed: localStorage.getItem("immigre-mini-shortcut-dismissed") === "1", token: 0, widget: null, widgetReady: false, widgetDuration: 0, widgetStartTimer: null, widgetProgressTimer: null, widgetStartAttempts: 0, widgetResetToken: -1, widgetStartedToken: -1, activeView: "home", musicSpace: "music", musicCatalogTab: "tracks", activeAlbumId: "",
    communityPlaylists: [], communityUser: null, communityPlaylistEditorId: "", communityPlaylistDetailId: "",
    communityLoaded: false, communityRequest: null, communityFingerprint: "", dataRequest: null, dataFingerprint: "",
    androidNative: false, androidSystemSession: false, androidReady: false, androidQueue: [], androidQueueMap: new Map(), androidCurrentNativeId: "", androidDuration: 0,
    currentTime: 0, currentDuration: 0, androidSessionSyncAt: 0, androidSessionDuration: 0, listenSession: null, listenStartPromise: null, listenSyncTimer: null, completedListenKeys: new Set(readJson("immigre-completed-listens", [])), pendingListenRecords: readPendingListenRecords(), listenFlushPromise: null,
    recentActivity: [], onlineMembers: [], activitySummary: {}, popularPosts: [], activityFilter: "all", kommuCenterEnabled: true, activityRequest: null, activityFetchedAt: 0, liveUpdatedAt: "",
    dailyKafTrack: null, dailyKafDay: "", dailyKafmusicClaimed: false, dailyKafmusicClaimedAt: "", dailyKafmusicClaiming: false, dailyKafmusicChecking: false, dailyKafmusicStatusKnown: false, dailyKafmusicTimer: null, dailyKafmusicHideTimer: null,
    artworkTransition: null, miniTrackId: "", miniTrackTimer: null,
  };

  function readJson(key, fallback) { try { const value = JSON.parse(localStorage.getItem(key) || "null"); return Array.isArray(value) ? value : fallback; } catch { return fallback; } }
  function readObject(key, fallback) { try { const value = JSON.parse(localStorage.getItem(key) || "null"); return value && typeof value === "object" && !Array.isArray(value) ? value : fallback; } catch { return fallback; } }
  function runtimeEnabled(flag) { return window.ImmigreRuntime?.enabled?.(flag) !== false; }
  function emitDiagnostic(type, message, context = {}) { window.dispatchEvent(new CustomEvent("immigre:diagnostic", { detail: { type, message, context } })); }
  async function fetchWithTimeout(input, init = {}, timeoutMs = 10_000) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(input, { ...init, signal: controller.signal });
      await response.clone().arrayBuffer();
      return response;
    } finally {
      window.clearTimeout(timer);
    }
  }
  function readShuffleCycle() {
    try {
      const value = JSON.parse(localStorage.getItem(shuffleCycleStorageKey) || "null");
      return value && typeof value === "object" ? value : null;
    } catch {
      return null;
    }
  }
  function persistShuffleCycle() {
    try {
      if (state.shuffleCycle) localStorage.setItem(shuffleCycleStorageKey, JSON.stringify(state.shuffleCycle));
      else localStorage.removeItem(shuffleCycleStorageKey);
    } catch {}
  }
  function shuffleTrackIds(list = state.contextList) {
    return [...new Set((Array.isArray(list) ? list : []).map((track) => String(track?.id || "")).filter(Boolean))];
  }
  function resetShuffleCycle(list = state.contextList, currentTrack = state.currentTrack) {
    state.shuffleCycle = shuffleCycleApi?.create(shuffleTrackIds(list), currentTrack?.id || "") || null;
    persistShuffleCycle();
  }
  function markShuffleCycleTrack(track, list = state.contextList) {
    if (!state.shuffle || !track?.id || !shuffleCycleApi) return;
    state.shuffleCycle = shuffleCycleApi.markPlayed(state.shuffleCycle, shuffleTrackIds(list), track.id);
    persistShuffleCycle();
  }
  function takeShuffleIndex(list = state.contextList, currentTrack = state.currentTrack) {
    if (!Array.isArray(list) || list.length < 2) return -1;
    if (!shuffleCycleApi) {
      const candidates = list.map((track, index) => ({ track, index })).filter((item) => item.track?.id !== currentTrack?.id);
      return candidates[Math.floor(Math.random() * candidates.length)]?.index ?? 0;
    }
    const result = shuffleCycleApi.takeNext(state.shuffleCycle, shuffleTrackIds(list), currentTrack?.id || "");
    state.shuffleCycle = result.state;
    persistShuffleCycle();
    return list.findIndex((track) => String(track?.id || "") === result.id);
  }
  function enableShuffleAndPlay(list, options = {}) {
    if (!Array.isArray(list) || !list.length) return;
    if (!state.shuffle) {
      state.shuffle = true;
      resetShuffleCycle(list, state.currentTrack && list.some((track) => track.id === state.currentTrack.id) ? state.currentTrack : null);
      localStorage.setItem("immigre-app-shuffle", "true");
    }
    const index = list.length === 1 ? 0 : takeShuffleIndex(list, state.currentTrack);
    if (index >= 0) playTrack(list[index], list, index, options);
    updatePlayerUi();
  }
  function readPendingListenRecords() {
    const now = Date.now();
    const records = readJson("immigre-pending-listens", []).filter((item) => {
      const listenedAt = Date.parse(item?.listenedAt || "");
      return item?.track?.id && !String(item.track.id).startsWith("fallback-") && Number.isFinite(listenedAt) && listenedAt >= now - pendingListenMaxAge && listenedAt <= now + 120000;
    }).slice(0, 20);
    try { localStorage.setItem("immigre-pending-listens", JSON.stringify(records)); } catch {}
    return records;
  }
  function normalizeHomeLayout(value) {
    const valid = new Set(homeModuleCatalog.map((module) => module.id));
    const saved = Array.isArray(value) ? value : [];
    const layout = [...new Set([...saved, ...defaultHomeLayout])].filter((id) => valid.has(id));
    if (!saved.includes("live")) {
      const liveIndex = layout.indexOf("live");
      const socialIndex = layout.indexOf("social");
      if (liveIndex >= 0 && socialIndex >= 0) layout.splice(socialIndex + 1, 0, layout.splice(liveIndex, 1)[0]);
    }
    return layout;
  }
  function readHomeVisibility() {
    const defaults = Object.fromEntries(homeModuleCatalog.map((module, index) => [module.id, index < 4]));
    try { const stored = JSON.parse(localStorage.getItem("immigre-app-home-visible") || "null"); return stored && typeof stored === "object" ? { ...defaults, ...stored } : defaults; } catch { return defaults; }
  }
  function clamp(value, min, max) { return Math.max(min, Math.min(max, Number.isFinite(value) ? value : min)); }
  function escapeHtml(value) { return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char])); }
  function formatDate(value) { const date = new Date(value); return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", year: "numeric" }).format(date) : "—"; }
  function formatTime(seconds) { const value = Number(seconds); if (!Number.isFinite(value) || value < 0) return "0:00"; return `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, "0")}`; }
  function assetUrl(value) { const source = String(value || ""); if (/^(?:https?:|data:|\/)/i.test(source)) return source; return `/${source.replace(/^\.\//, "")}`; }
  function absoluteProductionUrl(value) {
    try { return new URL(String(value || ""), productionOrigin).href; }
    catch { return ""; }
  }
  function soundCloudPlayerUrl(url, autoPlay = true) { return `https://w.soundcloud.com/player/?url=${encodeURIComponent(url)}&color=%23ff6a3d&auto_play=${autoPlay}&hide_related=true&show_comments=false&show_user=false&show_reposts=false&show_teaser=false&visual=false`; }
  function showToast(message, tone = "") { const toast = $("#appToast"); if (!toast) return; toast.textContent = message; toast.dataset.tone = tone; toast.hidden = false; clearTimeout(showToast.timer); showToast.timer = setTimeout(() => { toast.hidden = true; }, 3000); }

  function socialView(view) {
    const button = $(`[data-app-view="${CSS.escape(view)}"]`);
    button?.click();
  }

  function renderHome() {
    window.dispatchEvent(new CustomEvent("immigre:catalog"));
    const latest = state.tracks[0];
    $("#hubFeaturedArtwork").src = latest?.artwork || fallbackArtwork;
    $("#hubFeaturedTitle").textContent = latest?.title || "Le catalogue arrive";
    $("#hubFeaturedAccount").textContent = latest?.account || "Immigré Production";
    $("#hubFeaturedDate").textContent = latest ? formatDate(latest.date) : "—";
    $("#hubFeaturedTrack").onclick = () => latest && playTrack(latest, state.tracks, 0, { open: true });
    const grid = $("#hubHomeGrid");
    grid.innerHTML = state.homeLayout.filter((id) => state.homeVisible[id] !== false).map((id) => homeModuleCatalog.find((module) => module.id === id)).filter(Boolean).map((module) => `
      <button type="button" data-hub-home-module="${module.id}" data-hub-home-view="${module.view}"${module.target ? ` data-hub-home-target="${module.target}"` : ""}>
        <span class="hub-home-icon hub-home-icon-${module.icon}" aria-hidden="true">${module.glyph || ""}</span><strong>${escapeHtml(module.label === "Titres" ? (state.tracks.length || "0") : module.label)}</strong><small>${escapeHtml(module.description)}</small>
      </button>`).join("");
    $$('[data-hub-home-module]', grid).forEach((button) => button.addEventListener("click", () => {
      openHomeModule(button.dataset.hubHomeModule, button.dataset.hubHomeView, button.dataset.hubHomeTarget);
    }));
    renderHomeCustomizer();
    renderResumeSession();
    renderDailyKafmusic();
  }

  function currentKafDay() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  function dailyTrackIndex(day, length) {
    let hash = 2166136261;
    for (const character of day) { hash ^= character.charCodeAt(0); hash = Math.imul(hash, 16777619); }
    return length ? Math.abs(hash >>> 0) % length : -1;
  }
  function selectDailyKafmusic() {
    if (!state.tracks.length) return null;
    const index = dailyTrackIndex(currentKafDay(), state.tracks.length);
    return state.tracks[index] || state.tracks[0];
  }
  function renderDailyKafmusic() {
    const card = $("#hubDailyKafmusic");
    if (!card) return;
    placeDailyKafmusic(state.activeView);
    const day = currentKafDay();
    if (state.dailyKafDay && state.dailyKafDay !== day) {
      state.dailyKafmusicClaimed = false;
      state.dailyKafmusicClaimedAt = "";
      state.dailyKafmusicStatusKnown = false;
    }
    state.dailyKafDay = day;
    state.dailyKafTrack = selectDailyKafmusic();
    const studioTitle = $("#v4DailyTrack");
    if (studioTitle) studioTitle.textContent = state.dailyKafTrack?.title || "";
    if (state.dailyKafmusicHideTimer) window.clearTimeout(state.dailyKafmusicHideTimer);
    let shouldShow = Boolean(state.dailyKafTrack);
    if (document.body.classList.contains("app-v2-preview") && state.dailyKafmusicClaimed) {
      const claimedAt = Date.parse(state.dailyKafmusicClaimedAt || "");
      const hideAt = (Number.isFinite(claimedAt) ? claimedAt : Date.now()) + 15 * 60 * 1000;
      const remaining = hideAt - Date.now();
      shouldShow = remaining > 0;
      if (shouldShow) state.dailyKafmusicHideTimer = window.setTimeout(() => { card.hidden = true; }, remaining);
    }
    card.hidden = !shouldShow;
    if (!state.dailyKafTrack) return;
    $("#hubDailyKafmusicTitle").textContent = state.dailyKafTrack.title;
    const status = $("#hubDailyKafmusicStatus");
    const button = $("#hubDailyKafmusicPlay");
    if (state.dailyKafmusicClaimed) {
      status.textContent = "Mission accomplie aujourd'hui. Tes 20 Kafpoints sont dans ton solde.";
      button.classList.add("is-complete");
      button.querySelector("b").textContent = "Réécouter";
      button.querySelector("i").textContent = "✓";
    } else {
      status.textContent = "Écoute au moins la moitié du titre, sans avancer, pour gagner 20 Kafpoints.";
      button.classList.remove("is-complete");
      button.querySelector("b").textContent = "Écouter";
      button.querySelector("i").textContent = "▶";
    }
  }
  function scheduleDailyKafmusicRefresh() {
    if (state.dailyKafmusicTimer) window.clearTimeout(state.dailyKafmusicTimer);
    const now = new Date();
    const nextMidnight = new Date(now);
    nextMidnight.setHours(24, 0, 0, 25);
    state.dailyKafmusicTimer = window.setTimeout(() => {
      state.dailyKafmusicClaimed = false;
      state.dailyKafmusicClaimedAt = "";
      state.dailyKafmusicStatusKnown = false;
      renderDailyKafmusic();
      loadDailyKafmusicStatus();
      scheduleDailyKafmusicRefresh();
    }, Math.max(1000, nextMidnight.getTime() - now.getTime()));
  }
  async function loadDailyKafmusicStatus() {
    if (state.dailyKafmusicChecking) return;
    const trackId = state.dailyKafTrack?.id;
    if (!trackId) { state.dailyKafmusicClaimed = false; state.dailyKafmusicStatusKnown = true; renderDailyKafmusic(); return; }
    state.dailyKafmusicChecking = true;
    try {
      const response = await fetchWithTimeout(`/api/kafpoints?view=daily-kafmusic&trackId=${encodeURIComponent(trackId)}`, { credentials: "same-origin", cache: "no-store" });
      const data = response.ok ? await response.json() : {};
      if (trackId === state.dailyKafTrack?.id) {
        state.dailyKafmusicClaimed = Boolean(data.claimed);
        state.dailyKafmusicClaimedAt = data.reward?.created_at || "";
      }
    } catch { state.dailyKafmusicClaimed = false; state.dailyKafmusicClaimedAt = ""; }
    finally { state.dailyKafmusicChecking = false; state.dailyKafmusicStatusKnown = true; renderDailyKafmusic(); renderRecentActivity(); }
  }
  async function claimDailyKafmusic(track, listenSessionId) {
    if (!track?.id || !listenSessionId || state.dailyKafmusicClaimed || state.dailyKafmusicClaiming || track.id !== state.dailyKafTrack?.id) return;
    state.dailyKafmusicClaiming = true;
    try {
      const response = await fetchWithTimeout("/api/kafpoints", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ action: "claim-daily-kafmusic", trackId: track.id, listenSessionId }) });
      if (response.status === 401) { showToast("Konnecte-toi pour gagner les 20 Kafpoints."); return; }
      if (!response.ok) return;
      const data = await response.json();
      state.dailyKafmusicClaimed = true;
      state.dailyKafmusicClaimedAt = new Date().toISOString();
      state.dailyKafmusicStatusKnown = true;
      renderDailyKafmusic();
      renderRecentActivity();
      window.dispatchEvent(new CustomEvent("immigre:kafpoints-refresh"));
    } catch {}
    finally { state.dailyKafmusicClaiming = false; }
  }

  function activityLabel(entry) {
    if (entry.type === "listen") return `a écouté ${entry.trackTitle || entry.track_title || "un titre vérifié"}`;
    if (entry.type === "playlist") return `a créé la playlist ${entry.name || "sans nom"}`;
    if (entry.type === "blindtest") return `a atteint ${entry.best_score || 0}/10 au Kafblindtest`;
    if (entry.type === "kafmillion") return `a terminé une partie avec ${entry.correct_answers || 0} bonne${Number(entry.correct_answers || 0) > 1 ? "s" : ""} réponse${Number(entry.correct_answers || 0) > 1 ? "s" : ""}`;
    if (entry.type === "justekaf") return `a fait ${gameScore(entry)} pts au Juste Kafpoint`;
    if (entry.type === "almarj") return `a fait ${gameScore(entry)} pts à Al Marj Target${entry.mode === "infinite" ? " (mode infini)" : ""}`;
    if (entry.type === "comment") return "a répondu à un tweet";
    return "vient de publier sur le Social";
  }
  const gameScore = (entry) => Number(entry.score || 0).toLocaleString("fr-FR");

  function placeDailyKafmusic(view = state.activeView) {
    const card = $("#hubDailyKafmusic");
    const homeSlot = $("#hubHomeDailyKafmusic");
    const musicPanel = $('[data-hub-music-panel="music"]');
    if (!card || !musicPanel) return;
    if (view === "home" && homeSlot) {
      homeSlot.append(card);
    } else if (card.parentElement !== musicPanel) {
      musicPanel.insertBefore(card, $(".hub-music-toolbar", musicPanel));
    }
  }
  function persistShuffleHistory() {
    try {
      if (!state.shuffle || !state.shuffleHistory.length) {
        localStorage.removeItem(shuffleHistoryStorageKey);
        return;
      }
      localStorage.setItem(shuffleHistoryStorageKey, JSON.stringify({
        version: 1,
        ids: state.shuffleHistory.map((track) => String(track?.id || "")).filter(Boolean),
        index: state.shuffleHistoryIndex,
        updatedAt: Date.now(),
      }));
    } catch {}
  }
  function restoreShuffleHistory() {
    if (!state.shuffle || !state.tracks.length || state.shuffleHistory.length) return;
    const snapshot = state.shuffleHistorySnapshot;
    state.shuffleHistorySnapshot = null;
    if (!snapshot || Date.now() - Number(snapshot.updatedAt || 0) > shuffleHistoryMaxAge) {
      try { localStorage.removeItem(shuffleHistoryStorageKey); } catch {}
      return;
    }
    const byId = new Map(state.tracks.map((track) => [String(track.id), track]));
    const hydrated = shuffleCycleApi?.hydrateHistory
      ? shuffleCycleApi.hydrateHistory(snapshot, [...byId.keys()], shuffleHistoryMaxEntries)
      : snapshot;
    state.shuffleHistory = (hydrated?.ids || []).map((id) => byId.get(String(id))).filter(Boolean);
    state.shuffleHistoryIndex = state.shuffleHistory.length
      ? Math.min(Math.max(Number(hydrated?.index || 0), 0), state.shuffleHistory.length - 1)
      : -1;
    persistShuffleHistory();
  }
  function activityMeta(entry) {
    if (["listen", "playlist"].includes(entry.type)) return { className: "music", glyph: "♫" };
    if (["blindtest", "kafmillion", "justekaf", "almarj"].includes(entry.type)) return { className: "games", glyph: entry.type === "kafmillion" ? "K" : entry.type === "justekaf" ? "€" : entry.type === "almarj" ? "◎" : "?" };
    if (entry.type === "comment") return { className: "comment", glyph: "↳" };
    return { className: "social", glyph: "✎" };
  }
  function relativeActivityTime(value) {
    const elapsed = Math.max(0, Date.now() - new Date(value).getTime());
    if (!Number.isFinite(elapsed) || elapsed < 45_000) return "à l'instant";
    const minutes = Math.floor(elapsed / 60_000);
    if (minutes < 60) return `il y a ${minutes} min`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `il y a ${hours} h`;
    return formatDate(value);
  }
  function cleanRecentActivity(entries) {
    const seenListens = new Map();
    return entries.filter((entry) => {
      if (entry.type !== "listen") return true;
      const title = String(entry.trackTitle || entry.track_title || entry.track_id || "").trim().toLocaleLowerCase("fr-FR");
      const key = `${entry.userId || entry.user_id || ""}:${title}`;
      const timestamp = Date.parse(entry.createdAt || entry.created_at || "");
      const previous = seenListens.get(key);
      if (Number.isFinite(previous) && Number.isFinite(timestamp) && Math.abs(previous - timestamp) < 60000) return false;
      seenListens.set(key, timestamp);
      return true;
    });
  }
  // Consecutive activities of the same member and kind (same day, within 3 h) become one row.
  function groupActivity(entries) {
    const groups = [];
    for (const entry of entries) {
      const last = groups[groups.length - 1];
      const oldest = last?.items[last.items.length - 1];
      const close = oldest && Math.abs(new Date(oldest.createdAt) - new Date(entry.createdAt)) < 3 * 3600_000;
      const sameMember = last && String(last.items[0].userId) === String(entry.userId);
      // Games played together (several members, close in time) also become one row.
      const sharedGame = last && ["kafmillion", "blindtest", "justekaf", "almarj"].includes(entry.type) && oldest && Math.abs(new Date(oldest.createdAt) - new Date(entry.createdAt)) < 45 * 60_000;
      if (last && last.items[0].type === entry.type && close && (sameMember || sharedGame)
        && activityDayLabel(last.items[0].createdAt) === activityDayLabel(entry.createdAt) && ["listen", "kafmillion", "blindtest", "comment", "justekaf", "almarj"].includes(entry.type)) {
        last.items.push(entry);
      } else {
        groups.push({ items: [entry] });
      }
    }
    return groups;
  }
  function groupMembers(group) {
    return [...new Set(group.items.map((item) => item.displayName || item.username || "La kommu"))];
  }
  function groupLabel(group) {
    const [entry] = group.items, count = group.items.length;
    if (count < 2) return activityLabel(entry);
    const members = groupMembers(group);
    if (members.length > 1) {
      const who = members.length === 2 ? `avec ${members[1]}` : `avec ${members.length - 1} membres`;
      if (entry.type === "kafmillion") return `${count} parties de QVGDK ${who}`;
      if (entry.type === "blindtest") return `${count} blindtests ${who}`;
      if (entry.type === "justekaf") return `${count} parties de Juste Kafpoint ${who}`;
      if (entry.type === "almarj") return `${count} parties d'Al Marj Target ${who}`;
    }
    if (entry.type === "listen") return `a écouté ${count} titres`;
    if (entry.type === "kafmillion") return `a joué ${count} parties de QVGDK`;
    if (entry.type === "blindtest") return `a joué ${count} blindtests`;
    if (entry.type === "justekaf") return `a joué ${count} parties de Juste Kafpoint`;
    if (entry.type === "almarj") return `a joué ${count} parties d'Al Marj Target`;
    if (entry.type === "comment") return `a répondu ${count} fois`;
    return activityLabel(entry);
  }
  function groupDetail(group) {
    if (group.items.length < 2) return "";
    const [entry] = group.items;
    if (entry.type === "listen") {
      const titles = [...new Set(group.items.map((item) => item.trackTitle || item.track_title).filter(Boolean))];
      return titles.length ? `${titles.slice(0, 2).join(" · ")}${titles.length > 2 ? ` · +${titles.length - 2}` : ""}` : "";
    }
    if (entry.type === "kafmillion") {
      const top = group.items.reduce((winner, item) => Number(item.correct_answers || 0) > Number(winner.correct_answers || 0) ? item : winner, group.items[0]);
      const best = Number(top.correct_answers || 0);
      const by = groupMembers(group).length > 1 ? ` (${top.displayName || top.username})` : "";
      return `Meilleure partie : ${best} bonne${best > 1 ? "s" : ""} réponse${best > 1 ? "s" : ""}${by}`;
    }
    if (entry.type === "justekaf" || entry.type === "almarj") {
      const top = group.items.reduce((winner, item) => Number(item.score || 0) > Number(winner.score || 0) ? item : winner, group.items[0]);
      const by = groupMembers(group).length > 1 ? ` (${top.displayName || top.username})` : "";
      return `Meilleur score : ${gameScore(top)} pts${by}`;
    }
    return "";
  }
  function activityDayLabel(value) {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return "Plus tôt";
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const day = new Date(date); day.setHours(0, 0, 0, 0);
    const diff = Math.round((today - day) / 86_400_000);
    if (diff <= 0) return "Aujourd'hui";
    if (diff === 1) return "Hier";
    return new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(date);
  }
  function liveAvatarMarkup(item) {
    const base = item.avatarUrl
      ? `<img src="${escapeHtml(item.avatarUrl)}" alt="" />`
      : `<i>${escapeHtml((item.displayName || item.username || "K").slice(0,1))}</i>`;
    return `${base}${item.kafFrameImage ? `<img class="hub-live-avatar-frame" src="${escapeHtml(item.kafFrameImage)}" alt="" loading="lazy" decoding="async" />` : ""}`;
  }
  function syncKommuCenterAccess() {
    const next = true;
    const changed = state.kommuCenterEnabled !== next;
    state.kommuCenterEnabled = next;
    $("#hubLiveView")?.classList.toggle("is-kommu-private", next);
    $$('[data-kommu-center-only]').forEach((element) => { element.hidden = !next; });
    const title = $("#hubLiveTitle");
    if (title) title.textContent = next ? "Hub Kommunautaire" : "Live de la kommu";
    const menu = $("#hubKommuMenuEntry");
    if (menu) menu.innerHTML = next ? `<span class="hub-menu-live-icon">●</span><strong>Hub Kommunautaire</strong><small>Toute l'activité</small>` : `<span class="hub-menu-live-icon">●</span><strong>Live</strong><small>La kommu maintenant</small>`;
    const module = homeModuleCatalog.find((item) => item.id === "live");
    if (module) module.label = next ? "Hub Kommunautaire" : "Live";
    window.dispatchEvent(new CustomEvent("immigre:notification-navigation-change"));
    const liveTeaser = $("#hubLiveTeaser"), nowTeaser = $("#hubLiveNowTeaser");
    if (liveTeaser) liveTeaser.hidden = next;
    if (nowTeaser) nowTeaser.hidden = next;
    if (changed) renderHome();
  }
  function renderRecentActivity() {
    const teaserCount = $("#hubLiveTeaserCount"), teaserStatus = $("#hubLiveTeaserStatus");
    if (teaserCount) teaserCount.textContent = String(state.onlineMembers.length);
    if (teaserStatus) teaserStatus.textContent = state.onlineMembers.length ? `${state.onlineMembers.length} membre${state.onlineMembers.length > 1 ? "s" : ""} actif${state.onlineMembers.length > 1 ? "s" : ""} maintenant` : "Voir qui est là maintenant";
    const cleanedActivity = cleanRecentActivity(state.recentActivity);
    const nowStatus = $("#hubLiveNowStatus"), latestActivity = cleanedActivity[0];
    if (nowStatus) nowStatus.textContent = latestActivity ? `${latestActivity.displayName || latestActivity.username || "La kommu"} ${activityLabel(latestActivity)}` : "Les dernières activités de la kommu";
    const summary = state.activitySummary || {};
    const totalActivity = Number(summary.posts24h || 0) + Number(summary.comments24h || 0) + Number(summary.listens24h || 0);
    const pulseTitle = $("#hubKommuPulseTitle"), pulseCopy = $("#hubKommuPulseCopy");
    if (pulseTitle) pulseTitle.textContent = totalActivity >= 30 ? "La kommu est en feu" : totalActivity >= 10 ? "La kommu est bien réveillée" : totalActivity ? "Ça bouge dans la kommu" : "La kommu se réveille";
    if (pulseCopy) pulseCopy.textContent = totalActivity ? `${totalActivity} activité${totalActivity > 1 ? "s" : ""} enregistrée${totalActivity > 1 ? "s" : ""} ces dernières 24 heures.` : "Les nouvelles activités apparaîtront ici au fil de la journée.";
    [["#hubKommuOnline", summary.online ?? state.onlineMembers.length], ["#hubKommuPosts", summary.posts24h], ["#hubKommuComments", summary.comments24h], ["#hubKommuListens", summary.listens24h]].forEach(([selector, value]) => { const node = $(selector); if (node) node.textContent = String(Number(value || 0)); });

    const daily = state.dailyKafTrack;
    const dailySection = $("#hubKommuDaily");
    if (dailySection) dailySection.hidden = true;
    if (daily) {
      const artwork = $("#hubKommuDailyArtwork"), title = $("#hubKommuDailyTitle"), status = $("#hubKommuDailyStatus");
      if (artwork) artwork.src = daily.artwork || fallbackArtwork;
      if (title) title.textContent = daily.title || "Kafmusique du jour";
      if (status) status.textContent = state.dailyKafmusicClaimed ? "Mission accomplie, tu peux la réécouter." : "Écoute la moitié du titre pour gagner 20 Kafpoints.";
    }

    const popular = $("#hubKommuPopular");
    if (popular) popular.innerHTML = state.popularPosts.length ? state.popularPosts.map((post, index) => {
      const interactions = Number(post.likeCount || 0) + Number(post.commentCount || 0) + Number(post.reactionCount || 0);
      const body = String(post.body || "Un tweet fait parler la kommu.").replace(/\s+/g, " ").trim();
      const bodyMarkup = window.ImmigreEmotes?.format ? window.ImmigreEmotes.format(body) : escapeHtml(body);
      return `<button type="button" class="hub-kommu-popular-row" data-hub-open-post="${escapeHtml(post.id)}" style="--hub-entry-delay:${index * 45}ms"><span class="hub-kommu-rank">0${index + 1}</span><span><small>@${escapeHtml(post.username || "kommu")}</small><strong>${bodyMarkup}</strong></span><b>${interactions}<small> interaction${interactions > 1 ? "s" : ""}</small></b><em aria-hidden="true">›</em></button>`;
    }).join("") : `<div class="hub-live-empty"><span>·</span><strong>La place est libre</strong><small>Les discussions les plus actives apparaîtront ici.</small></div>`;

    const list = $("#hubLiveActivityList"), members = $("#hubLiveMembers"); if (!list || !members) return;
    const onlineIds = new Set(state.onlineMembers.map((member) => String(member.id)));
    $("#hubLiveMemberCount").textContent = String(state.onlineMembers.length);
    members.innerHTML = state.onlineMembers.length ? state.onlineMembers.map((member, index) => `<button type="button" data-app-profile-id="${escapeHtml(member.id)}" data-app-profile-username="${escapeHtml(member.username)}" style="--hub-entry-delay:${Math.min(index, 8) * 35}ms"><span class="hub-live-avatar">${liveAvatarMarkup(member)}<b aria-label="En ligne"></b></span><strong>${escapeHtml(member.displayName || member.username)}</strong><small>@${escapeHtml(member.username)}</small></button>`).join("") : `<div class="hub-live-empty"><span>○</span><strong>Personne n'est visible en ligne</strong><small>Les membres qui partagent leur activité apparaîtront ici.</small></div>`;
    const filteredActivity = cleanedActivity.filter((entry) => state.activityFilter === "all" || (state.activityFilter === "social" ? ["post", "comment"].includes(entry.type) : state.activityFilter === "music" ? ["listen", "playlist"].includes(entry.type) : ["blindtest", "kafmillion", "justekaf", "almarj"].includes(entry.type)));
    const groups = groupActivity(filteredActivity).slice(0, 12);
    let previousDay = "";
    list.innerHTML = groups.length ? groups.map((group, index) => {
      const entry = group.items[0];
      const postId = entry.type === "post" ? entry.id : entry.type === "comment" ? entry.post_id : "";
      const destination = postId ? `data-hub-open-post="${escapeHtml(postId)}"` : `data-app-view="${entry.type === "listen" || entry.type === "playlist" ? "music" : entry.type === "blindtest" ? "blindtest" : entry.type === "kafmillion" ? "kafmillion" : entry.type === "justekaf" || entry.type === "almarj" ? "games" : "feed"}"`;
      const meta = activityMeta(entry);
      const day = activityDayLabel(entry.createdAt);
      const separator = day !== previousDay ? `<p class="hub-live-day">${escapeHtml(day)}</p>` : "";
      previousDay = day;
      const detail = groupDetail(group);
      // Listening groups show every title, one per line, not just "a écouté 4 titres".
      const listenTitles = entry.type === "listen" && group.items.length > 1
        ? [...new Set(group.items.map((item) => item.trackTitle || item.track_title).filter(Boolean))]
        : [];
      return `${separator}<button type="button" class="hub-live-entry is-${meta.className}${group.items.length > 1 ? " is-grouped" : ""}" ${destination} style="--hub-entry-delay:${Math.min(index, 10) * 35}ms"><span class="hub-live-avatar">${liveAvatarMarkup(entry)}${onlineIds.has(String(entry.userId)) ? `<b aria-label="En ligne"></b>` : ""}<i class="hub-activity-kind" aria-hidden="true">${meta.glyph}</i></span><span><strong>${escapeHtml(entry.displayName || entry.username || "La kommu")}</strong><small>${escapeHtml(groupLabel(group))}</small>${listenTitles.length ? `<span class="hub-live-titles">${listenTitles.map((title) => `<i>♪ ${escapeHtml(title)}</i>`).join("")}</span>` : detail ? `<em class="hub-live-detail">${escapeHtml(detail)}</em>` : ""}</span><time>${escapeHtml(relativeActivityTime(entry.createdAt))}</time></button>`;
    }).join("") : `<div class="hub-live-empty"><span>·</span><strong>Rien dans ce filtre pour le moment</strong><small>Les nouvelles activités apparaîtront ici automatiquement.</small></div>`;
    const liveView = $("#hubLiveView");
    if (liveView) {
      liveView.classList.remove("is-kommu-updated");
      requestAnimationFrame(() => liveView.classList.add("is-kommu-updated"));
    }
  }
  async function loadRecentActivity({ force = false } = {}) {
    if (state.activityRequest) return state.activityRequest;
    if (!force && state.activityFetchedAt && Date.now() - state.activityFetchedAt < 25_000) return;
    state.activityRequest = (async () => {
      try {
        let data;
        for (let attempt = 0; attempt < 2; attempt += 1) {
          try {
            const response = await fetchWithTimeout("/api/community?view=recent-activity", { cache: "no-cache", credentials: "same-origin", headers: { Accept: "application/json" } });
            if (!response.ok) { const error = new Error("Hub momentanément indisponible."); error.status = response.status; throw error; }
            data = await response.json();
            if (!Array.isArray(data.activity) || !Array.isArray(data.onlineMembers)) throw new Error("Réponse du Hub incomplète.");
            break;
          } catch (error) {
            if (attempt || (error.status && error.status < 500) || navigator.onLine === false) throw error;
            await new Promise((resolve) => setTimeout(resolve, 400));
          }
        }
        syncKommuCenterAccess();
        state.recentActivity = data.activity; state.onlineMembers = data.onlineMembers;
        state.activitySummary = data.summary || {}; state.popularPosts = data.popularPosts || [];
        state.activityFetchedAt = Date.now(); state.liveUpdatedAt = data.serverTime || new Date().toISOString();
        $("#hubActivityError")?.remove();
        renderRecentActivity();
      } catch {
        syncKommuCenterAccess();
        if (!state.activityFetchedAt) {
          for (const selector of ["#hubLiveActivityList", "#hubLiveMembers", "#hubKommuPopular"]) {
            const section = $(selector);
            if (section) section.innerHTML = '<p class="app-loading">Chargement interrompu. Réessaie dans quelques instants.</p>';
          }
        }
        if (!$("#hubActivityError")) {
          const notice = document.createElement("div");
          notice.id = "hubActivityError";
          notice.className = "app-empty";
          notice.setAttribute("role", "status");
          notice.innerHTML = '<span>Le Hub n’a pas pu être actualisé.</span><button type="button" class="app-button app-button-small" data-hub-retry-activity>Réessayer</button>';
          $("#hubLiveActivityList")?.before(notice);
        }
      } finally { state.activityRequest = null; }
    })();
    return state.activityRequest;
  }

  function openHomeModule(moduleId, view, target) {
    if (moduleId === "kafpoints") {
      document.querySelector("[data-kafpoints-balance]")?.click();
      return;
    }
    socialView(view);
    if (moduleId === "albums" || target === "albums") {
      window.setTimeout(() => $("[data-hub-music-tab='albums']")?.click(), 0);
    }
  }

  function renderHomeCustomizer() {
    const list = $("#hubHomeModuleList");
    if (!list) return;
    list.innerHTML = state.homeLayout.map((id, index) => {
      const module = homeModuleCatalog.find((item) => item.id === id);
      if (!module) return "";
      return `<div class="hub-home-module-row" data-home-module-row="${module.id}"><span class="hub-home-module-icon hub-home-icon-${module.icon}" aria-hidden="true"></span><span><strong>${escapeHtml(module.label === "Titres" ? "Musique" : module.label)}</strong><small>${escapeHtml(module.description)}</small></span><label><input type="checkbox" data-home-module-toggle="${module.id}" ${state.homeVisible[module.id] !== false ? "checked" : ""} /><span>Afficher</span></label><button type="button" data-home-move="up" data-home-module="${module.id}" aria-label="Mettre plus haut" ${index === 0 ? "disabled" : ""}>↑</button><button type="button" data-home-move="down" data-home-module="${module.id}" aria-label="Mettre plus bas" ${index === state.homeLayout.length - 1 ? "disabled" : ""}>↓</button></div>`;
    }).join("");
  }

  function saveHomeLayout() {
    localStorage.setItem("immigre-app-home-layout", JSON.stringify(state.homeLayout));
    localStorage.setItem("immigre-app-home-visible", JSON.stringify(state.homeVisible));
    renderHome();
  }

  function openHomeCustomize() { renderHomeCustomizer(); $("#hubHomeCustomize").hidden = false; document.body.classList.add("hub-home-customize-open"); }
  function closeHomeCustomize() { $("#hubHomeCustomize").hidden = true; document.body.classList.remove("hub-home-customize-open"); }

  function isFavoriteTrack(trackOrId) {
    const id = String(trackOrId?.id || trackOrId || "");
    return Boolean(id && state.favoriteTrackIds.includes(id));
  }

  function saveFavoriteTracks() {
    localStorage.setItem(favoriteTracksStorageKey, JSON.stringify(state.favoriteTrackIds.slice(0, 200)));
  }

  function favoriteButtonMarkup(track, compact = false) {
    const favorite = isFavoriteTrack(track);
    return `<button class="hub-favorite-button${favorite ? " is-favorite" : ""}${compact ? " is-compact" : ""}" type="button" data-hub-favorite="${escapeHtml(track.id)}" aria-label="${favorite ? "Retirer des" : "Ajouter aux"} favoris : ${escapeHtml(track.title)}" aria-pressed="${favorite}">${favorite ? "♥" : "♡"}</button>`;
  }

  function toggleFavoriteTrack(trackOrId) {
    const track = typeof trackOrId === "object" ? trackOrId : state.tracks.find((item) => String(item.id) === String(trackOrId));
    if (!track?.id) return;
    const id = String(track.id);
    const adding = !isFavoriteTrack(id);
    if (!adding) state.favoriteTrackIds = state.favoriteTrackIds.filter((item) => item !== id);
    else state.favoriteTrackIds = [id, ...state.favoriteTrackIds.filter((item) => item !== id)].slice(0, 200);
    nativeHaptic(adding ? "MEDIUM" : "LIGHT");
    saveFavoriteTracks();
    if (!navigator.onLine) window.ImmigreRuntime?.queueAction?.("music-favorite", { id, active: isFavoriteTrack(id), updatedAt: new Date().toISOString() });
    renderMusic();
    updatePlayerUi();
  }

  function recordRecentTrack(track) {
    if (!track?.id || String(track.id).startsWith("radio-")) return;
    const entry = { id: String(track.id), playedAt: new Date().toISOString() };
    state.recentTracks = [entry, ...state.recentTracks.filter((item) => String(item?.id) !== entry.id)].slice(0, 40);
    localStorage.setItem(recentTracksStorageKey, JSON.stringify(state.recentTracks));
    renderMusicDiscovery();
  }

  function trackAccent(track) {
    const cover = coverAccents.get(String(track?.artwork || ""));
    if (cover) return cover;
    const source = String(track?.id || track?.title || "immigre");
    let hash = 0;
    for (let index = 0; index < source.length; index += 1) hash = ((hash << 5) - hash + source.charCodeAt(index)) | 0;
    const palette = [8, 14, 20, 26, 32, 38, 44];
    return `hsl(${palette[Math.abs(hash) % palette.length]} 72% 58%)`;
  }

  // The player takes the dominant vivid colour of the artwork, read from a small copy of the cover.

  function coverSampleUrl(artwork) {
    return String(artwork || "").replace(/-t500x500(\.(?:jpg|jpeg|png))(\?.*)?$/i, "-large$1$2");
  }

  function dominantCoverColor(pixels) {
    const buckets = Array.from({ length: 12 }, () => ({ weight: 0, r: 0, g: 0, b: 0 }));
    for (let index = 0; index < pixels.length; index += 4) {
      const r = pixels[index], g = pixels[index + 1], b = pixels[index + 2];
      if (pixels[index + 3] < 200) continue;
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      const light = (max + min) / 510;
      const saturation = max === min ? 0 : (max - min) / (255 - Math.abs(max + min - 255));
      if (saturation < 0.28 || light < 0.12 || light > 0.9) continue;
      let hue = max === r ? (g - b) / (max - min) : max === g ? 2 + (b - r) / (max - min) : 4 + (r - g) / (max - min);
      hue = (hue * 60 + 360) % 360;
      const bucket = buckets[Math.floor(hue / 30) % 12];
      const weight = saturation * (1 - Math.abs(light - 0.5));
      bucket.weight += weight; bucket.r += r * weight; bucket.g += g * weight; bucket.b += b * weight;
    }
    const best = buckets.reduce((top, bucket) => bucket.weight > top.weight ? bucket : top);
    if (best.weight < 1.5) return "";
    const r = best.r / best.weight / 255, g = best.g / best.weight / 255, b = best.b / best.weight / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let hue = max === min ? 0 : max === r ? (g - b) / (max - min) : max === g ? 2 + (b - r) / (max - min) : 4 + (r - g) / (max - min);
    hue = Math.round((hue * 60 + 360) % 360);
    // Readable on the dark player whatever the cover: vivid but never neon or muddy.
    return `hsl(${hue} 74% 60%)`;
  }

  function loadCoverAccent(track) {
    const artwork = String(track?.artwork || "");
    if (!artwork || coverAccents.has(artwork) || coverAccentRequests.has(artwork) || typeof document.createElement("canvas").getContext !== "function") return;
    coverAccentRequests.add(artwork);
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.decoding = "async";
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 24; canvas.height = 24;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        context.drawImage(image, 0, 0, 24, 24);
        const color = dominantCoverColor(context.getImageData(0, 0, 24, 24).data);
        if (color) coverAccents.set(artwork, color);
      } catch {}
      coverAccentRequests.delete(artwork);
      if (coverAccents.has(artwork) && String(state.currentTrack?.artwork || "") === artwork) updatePlayerUi();
    };
    image.onerror = () => coverAccentRequests.delete(artwork);
    image.src = coverSampleUrl(artwork);
  }

  function validResumeSnapshot() {
    const snapshot = state.resumeSnapshot;
    const age = Date.now() - Date.parse(snapshot?.updatedAt || "");
    if (!snapshot?.trackId || !(Number(snapshot.position) >= 5) || !(Number(snapshot.duration) > Number(snapshot.position) + 8) || !Number.isFinite(age) || age > 14 * 86400_000) return null;
    const track = state.tracks.find((item) => String(item.id) === String(snapshot.trackId));
    if (!track) return null;
    let context = (Array.isArray(snapshot.contextIds) ? snapshot.contextIds : [])
      .map((id) => state.tracks.find((item) => String(item.id) === String(id)))
      .filter(Boolean);
    if (!context.length) context = [...state.tracks];
    if (!context.some((item) => String(item.id) === String(track.id))) context.push(track);
    return { ...snapshot, track, context };
  }

  function renderResumeSession() {
    const container = $("#hubResumeSession");
    if (!container) return;
    const snapshot = !state.currentTrack && validResumeSnapshot();
    container.hidden = !snapshot;
    if (!snapshot) { container.innerHTML = ""; return; }
    const progress = clamp(Number(snapshot.position) / Number(snapshot.duration), 0, 1);
    const remaining = Math.max(0, Number(snapshot.duration) - Number(snapshot.position));
    container.innerHTML = `<article class="hub-session-card" style="--hub-session-accent:${trackAccent(snapshot.track)}"><button class="hub-session-main" type="button" data-hub-resume-session aria-label="Reprendre ${escapeHtml(snapshot.track.title)} à ${formatTime(snapshot.position)}"><span class="hub-session-art"><img src="${escapeHtml(snapshot.track.artwork || fallbackArtwork)}" alt="" /><i aria-hidden="true">▶</i></span><span class="hub-session-copy"><small>REPRENDRE MA SESSION</small><strong>${escapeHtml(snapshot.track.title)}</strong><em>${escapeHtml(snapshot.track.account || "Immigré Production")}</em><span class="hub-session-time">À ${formatTime(snapshot.position)} · encore ${formatTime(remaining)}</span><span class="hub-session-progress" aria-hidden="true"><i style="width:${Math.round(progress * 100)}%"></i></span></span></button><button class="hub-session-forget" type="button" data-hub-forget-session aria-label="Oublier cette session">×</button></article>`;
    $("[data-hub-resume-session]", container)?.addEventListener("click", resumeSavedTrack);
    $("[data-hub-forget-session]", container)?.addEventListener("click", () => {
      state.resumeSnapshot = null;
      localStorage.removeItem(playbackResumeStorageKey);
      renderResumeSession();
      renderMusicDiscovery();
      showToast("Session d'écoute oubliée.");
    });
  }

  function persistPlaybackSession(force = false) {
    if (!runtimeEnabled("playbackResume") || !state.currentTrack?.id || String(state.currentTrack.id).startsWith("radio-")) return;
    const now = Date.now();
    if (!force && now - state.playbackPersistAt < 4000) return;
    state.playbackPersistAt = now;
    const position = Math.max(0, Number(state.currentTime || 0));
    const duration = Math.max(0, Number(state.currentDuration || 0));
    if (duration > 0 && (position < 5 || position >= duration - 8)) {
      state.resumeSnapshot = null;
      localStorage.removeItem(playbackResumeStorageKey);
    } else if (position >= 5) {
      state.resumeSnapshot = {
        trackId: String(state.currentTrack.id),
        position,
        duration,
        contextIds: state.contextList.map((track) => String(track.id)).filter(Boolean).slice(0, 100),
        contextIndex: state.contextIndex,
        shuffle: state.shuffle,
        repeat: state.repeat,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem(playbackResumeStorageKey, JSON.stringify(state.resumeSnapshot));
    }
    renderResumeSession();
  }

  function resumeSavedTrack() {
    const snapshot = validResumeSnapshot();
    if (!snapshot) return showToast("Aucune écoute à reprendre.");
    if (typeof snapshot.shuffle === "boolean") {
      state.shuffle = snapshot.shuffle;
      localStorage.setItem("immigre-app-shuffle", state.shuffle);
    }
    if (["off", "all", "one"].includes(snapshot.repeat)) {
      state.repeat = snapshot.repeat;
      localStorage.setItem("immigre-app-repeat", state.repeat);
    }
    const index = snapshot.context.findIndex((item) => String(item.id) === String(snapshot.track.id));
    playTrack(snapshot.track, snapshot.context, index, { open: true, resumeAt: snapshot.position });
  }

  function discoveryTracks(mode) {
    if (mode === "favorites") return state.favoriteTrackIds.map((id) => state.tracks.find((track) => String(track.id) === id)).filter(Boolean);
    if (mode === "recent") return state.recentTracks.map((entry) => state.tracks.find((track) => String(track.id) === String(entry?.id))).filter(Boolean);
    const favoriteTracks = discoveryTracks("favorites");
    const recentTracks = discoveryTracks("recent");
    const preferredAccounts = new Set([...favoriteTracks, ...recentTracks.slice(0, 8)].map((track) => track.account).filter(Boolean));
    const preferredTags = new Set([...favoriteTracks, ...recentTracks.slice(0, 8)].map((track) => track.tag).filter(Boolean));
    const recentRank = new Map(state.recentTracks.map((entry, index) => [String(entry?.id), index]));
    return [...state.tracks].sort((left, right) => {
      const score = (track) => (isFavoriteTrack(track) ? 12 : 0)
        + (preferredAccounts.has(track.account) ? 5 : 0)
        + (preferredTags.has(track.tag) ? 3 : 0)
        + Math.min(4, Math.log10(Number(track.plays || 0) + 1))
        - (recentRank.has(String(track.id)) ? Math.max(0, 5 - recentRank.get(String(track.id))) : 0);
      return score(right) - score(left) || new Date(right.date) - new Date(left.date);
    });
  }

  function ensureMusicDiscovery() {
    if (!runtimeEnabled("musicDiscovery")) return null;
    let section = $("#hubMusicDiscovery");
    if (section) return section;
    section = document.createElement("section");
    section.id = "hubMusicDiscovery";
    section.className = "hub-music-discovery";
    section.setAttribute("aria-labelledby", "hubMusicDiscoveryTitle");
    const grid = $("#hubTrackGrid");
    const catalogueTools = grid?.previousElementSibling?.classList.contains("music-library-tools") ? grid.previousElementSibling : null;
    (catalogueTools || grid)?.before(section);
    return section;
  }

  function renderMusicDiscovery() {
    const section = ensureMusicDiscovery();
    if (!section || !state.tracks.length) return;
    section.hidden = state.musicCatalogTab !== "tracks";
    const resume = !state.currentTrack && validResumeSnapshot();
    const mode = state.discoveryMode;
    const list = discoveryTracks(mode).slice(0, 8);
    const modeLabel = mode === "favorites" ? "Tes favoris" : mode === "recent" ? "Écoutés récemment" : "Choisis pour toi";
    const resumeSlot = $("#hubMusicResume");
    if (resumeSlot) {
      resumeSlot.hidden = !resume;
      resumeSlot.innerHTML = resume ? `<button class="hub-resume-card" type="button" data-hub-resume><img src="${escapeHtml(resume.track.artwork || fallbackArtwork)}" alt="" /><span><small>REPRENDRE À ${formatTime(resume.position)}</small><strong>${escapeHtml(resume.track.title)}</strong><em>${escapeHtml(resume.track.account || "Immigré Production")}</em></span><b aria-hidden="true">▶</b></button>` : "";
      $('[data-hub-resume]', resumeSlot)?.addEventListener("click", resumeSavedTrack);
    }
    $("#hubMusicView")?.classList.toggle("has-resume", Boolean(resume));
    section.innerHTML = `<header><div><small>DÉCOUVERTE</small><h2 id="hubMusicDiscoveryTitle">${modeLabel}</h2></div><div role="group" aria-label="Filtrer les recommandations">${[["recommended", "Pour toi"], ["recent", "Récents"], ["favorites", "Favoris"]].map(([id, label]) => `<button type="button" data-hub-discovery-mode="${id}" class="${mode === id ? "is-active" : ""}" aria-pressed="${mode === id}">${label}</button>`).join("")}</div></header><div class="hub-discovery-list">${list.length ? list.map((track) => `<article><button class="hub-discovery-play" type="button" data-hub-discovery-play="${escapeHtml(track.id)}" aria-label="Lire ${escapeHtml(track.title)}"><img loading="lazy" decoding="async" src="${escapeHtml(track.artwork || fallbackArtwork)}" alt="" /><span><strong>${escapeHtml(track.title)}</strong><small>${escapeHtml(track.account || "Immigré Production")}</small></span><i aria-hidden="true">▶</i></button>${favoriteButtonMarkup(track, true)}</article>`).join("") : `<p>${mode === "favorites" ? "Ajoute des titres avec le cœur pour les retrouver ici." : "Tes prochaines écoutes apparaîtront ici."}</p>`}</div>`;
    $$('[data-hub-discovery-mode]', section).forEach((button) => button.addEventListener("click", () => { state.discoveryMode = button.dataset.hubDiscoveryMode; renderMusicDiscovery(); }));
    $$('[data-hub-discovery-play]', section).forEach((button) => button.addEventListener("click", () => { const track = state.tracks.find((item) => String(item.id) === button.dataset.hubDiscoveryPlay); if (track) playTrack(track, discoveryTracks(mode), discoveryTracks(mode).findIndex((item) => item.id === track.id), { open: true }); }));
    $$('[data-hub-favorite]', section).forEach((button) => button.addEventListener("click", () => toggleFavoriteTrack(button.dataset.hubFavorite)));
  }

  function renderMusic() {
    const normalize = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr");
    const query = normalize($("#hubMusicSearch").value.trim());
    state.filteredTracks = state.tracks.filter((track) => !query || normalize(`${track.title} ${track.account}`).includes(query));
    const visibleTracks = window.ImmigreMusicLibrary.select($("#hubTrackGrid"), state.tracks, renderMusic, $("#hubMusicSearch"));
    $("#hubTrackGrid").innerHTML = visibleTracks.length ? visibleTracks.map((track) => `
      <article class="hub-track-card${isFavoriteTrack(track) ? " is-favorite" : ""}">
        <button class="hub-track-art" type="button" data-hub-play="${escapeHtml(track.id)}" aria-label="Lire ${escapeHtml(track.title)}"><img loading="lazy" decoding="async" src="${escapeHtml(track.artwork || fallbackArtwork)}" alt="Pochette de ${escapeHtml(track.title)}" /><span>▶</span></button>
        <div class="hub-track-copy"><small>${escapeHtml(track.account || "Immigré Production")}</small><strong>${escapeHtml(track.title)}</strong><em>${formatDate(track.date)} · ${Number(track.plays || 0).toLocaleString("fr-FR")} écoutes</em><div class="hub-track-actions"><button type="button" data-hub-queue="${escapeHtml(track.id)}" aria-label="Ajouter à la file d’écoute : ${escapeHtml(track.title)}">＋ À suivre</button>${favoriteButtonMarkup(track, true)}</div></div>
      </article>`).join("") : `<p class="app-empty-state">Aucun titre trouvé.</p>`;
    $$('[data-hub-play]', $("#hubTrackGrid")).forEach((button) => button.addEventListener("click", (event) => {
      event.stopPropagation();
      const track = state.tracks.find((item) => item.id === button.dataset.hubPlay);
      if (track) playTrack(track, state.filteredTracks, state.filteredTracks.indexOf(track), { open: true });
    }));
    $$('[data-hub-queue]', $("#hubTrackGrid")).forEach((button) => button.addEventListener("click", (event) => {
      event.stopPropagation();
      const track = state.tracks.find((item) => item.id === button.dataset.hubQueue);
      if (track) addToQueue(track);
    }));
    $$('[data-hub-favorite]', $("#hubTrackGrid")).forEach((button) => button.addEventListener("click", (event) => { event.stopPropagation(); toggleFavoriteTrack(button.dataset.hubFavorite); }));
    renderMusicDiscovery();
    markCurrentTrack();
  }

  // The title being played stands out in the catalogue, in the colour of its artwork.
  function markCurrentTrack() {
    const currentId = String(state.currentTrack?.id || "");
    if (currentId) {
      const resumeSlot = $("#hubMusicResume");
      if (resumeSlot) resumeSlot.hidden = true;
      $("#hubMusicView")?.classList.remove("has-resume");
    }
    $$('#hubTrackGrid .hub-track-card').forEach((card) => {
      const current = Boolean(currentId) && card.querySelector("[data-hub-play]")?.dataset.hubPlay === currentId;
      card.classList.toggle("is-current", current);
      if (current) card.style.setProperty("--hub-track-accent", trackAccent(state.currentTrack));
      else card.style.removeProperty("--hub-track-accent");
    });
  }

  function renderMusicSkeleton() {
    const grid = $("#hubTrackGrid");
    if (!grid || state.tracks.length || grid.children.length) return;
    grid.innerHTML = Array.from({ length: 6 }, (_, index) => `<article class="hub-track-skeleton" style="--hub-skeleton-index:${index}" aria-hidden="true"><span></span><div><i></i><i></i><i></i></div></article>`).join("");
  }

  function communityPlaylistTracks(playlist) {
    return (playlist?.trackIds || []).map((id) => state.tracks.find((track) => track.id === id)).filter(Boolean);
  }

  function renderCommunityPlaylists() {
    const grid = $("#hubCommunityPlaylistGrid");
    if (!grid) return;
    $("#hubCommunityPlaylists")?.classList.toggle("is-empty", !state.communityPlaylists.length);
    if (!state.communityPlaylists.length) {
      grid.innerHTML = `<p class="hub-community-empty">Aucune playlist publique pour le moment.</p>`;
      renderCommunityPlaylistDetail();
      return;
    }
    grid.innerHTML = state.communityPlaylists.map((playlist) => {
      const own = Boolean(state.communityUser?.id && state.communityUser.id === playlist.ownerId);
      return `<article class="hub-community-playlist-card"><button class="hub-community-playlist-cover" type="button" data-hub-open-playlist="${escapeHtml(playlist.id)}" aria-label="Voir les titres de ${escapeHtml(playlist.name)}"><img loading="lazy" decoding="async" src="${escapeHtml(playlist.coverUrl || fallbackArtwork)}" alt="Pochette de ${escapeHtml(playlist.name)}" /></button><div class="hub-community-playlist-copy"><small>Playlist publique</small><h3>${escapeHtml(playlist.name)}</h3><p>Par ${escapeHtml(playlist.ownerDisplayName || playlist.owner || "Membre de la kommu")}</p><span>${playlist.trackIds?.length || 0} titre${playlist.trackIds?.length === 1 ? "" : "s"}</span><div class="hub-community-playlist-actions"><button class="app-text-button" type="button" data-hub-open-playlist="${escapeHtml(playlist.id)}">Voir les titres</button><button class="hub-primary-button" type="button" data-hub-play-playlist="${escapeHtml(playlist.id)}">Lire</button>${own ? `<button class="app-text-button" type="button" data-hub-edit-playlist="${escapeHtml(playlist.id)}">Modifier</button>` : ""}</div></div></article>`;
    }).join("");
    renderCommunityPlaylistDetail();
  }

  function renderCommunityPlaylistDetail() {
    const detail = $("#hubCommunityPlaylistDetail");
    const playlist = state.communityPlaylists.find((item) => item.id === state.communityPlaylistDetailId);
    if (!detail || !playlist) {
      if (detail) { detail.hidden = true; detail.innerHTML = ""; }
      return;
    }
    const tracks = communityPlaylistTracks(playlist);
    detail.hidden = false;
    detail.innerHTML = `<header class="hub-community-playlist-detail-heading"><div><small>PLAYLIST</small><h3>${escapeHtml(playlist.name)}</h3><p>Par ${escapeHtml(playlist.ownerDisplayName || playlist.owner || "Membre de la kommu")}</p></div><button class="app-icon-button" type="button" data-hub-close-playlist-detail aria-label="Fermer la playlist">×</button></header><div class="hub-community-playlist-detail-summary"><img src="${escapeHtml(playlist.coverUrl || fallbackArtwork)}" alt="Pochette de ${escapeHtml(playlist.name)}" /><span><strong>${tracks.length} titre${tracks.length === 1 ? "" : "s"}</strong><small>Choisis un titre ou lance la playlist entière.</small><button class="hub-primary-button" type="button" data-hub-play-playlist="${escapeHtml(playlist.id)}">Lire la playlist</button></span></div><ol class="hub-community-playlist-detail-tracks">${tracks.length ? tracks.map((track, index) => `<li><button type="button" data-hub-play-playlist-track="${escapeHtml(playlist.id)}" data-hub-track-id="${escapeHtml(track.id)}" aria-label="Lire ${escapeHtml(track.title)}"><span class="hub-community-playlist-track-number">${index + 1}</span><img loading="lazy" decoding="async" src="${escapeHtml(track.artwork || fallbackArtwork)}" alt="" /><span><strong>${escapeHtml(track.title)}</strong><small>${escapeHtml(track.account || "Immigré Production")}</small></span><i aria-hidden="true">▶</i></button></li>`).join("") : `<li class="hub-community-playlist-detail-empty">Aucun titre disponible dans cette playlist.</li>`}</ol>`;
  }

  async function loadCommunityPlaylists() {
    const grid = $("#hubCommunityPlaylistGrid");
    if (!grid) return;
    if (state.communityRequest) return state.communityRequest;
    state.communityRequest = (async () => { try {
      const response = await fetchWithTimeout("/api/community?view=playlists", { cache: "no-store", credentials: "same-origin", headers: { Accept: "application/json" } });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Playlists indisponibles.");
      const playlists = Array.isArray(data.playlists) ? data.playlists : [];
      const fingerprint = JSON.stringify([playlists, data.user?.id || ""]);
      const changed = fingerprint !== state.communityFingerprint;
      state.communityPlaylists = playlists;
      state.communityUser = data.user || null;
      state.communityFingerprint = fingerprint;
      state.communityLoaded = true;
      if (changed || !grid.children.length) renderCommunityPlaylists();
    } catch (error) {
      if (!state.communityPlaylists.length && state.activeView === "music") grid.innerHTML = `<p class="hub-community-empty">${escapeHtml(error.message || "Playlists indisponibles.")}</p>`;
    } finally {
      state.communityRequest = null;
    } })();
    return state.communityRequest;
  }

  async function communityPlaylistAction(body) {
    const response = await fetchWithTimeout("/api/community", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Action impossible.");
    return data;
  }

  function resizeHubPlaylistCover(file) {
    return new Promise((resolve, reject) => {
      if (!file) return resolve("");
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Image impossible à lire."));
      reader.onload = () => {
        const image = new Image();
        image.onerror = () => reject(new Error("Image invalide."));
        image.onload = () => {
          const size = 640; const canvas = document.createElement("canvas"); canvas.width = size; canvas.height = size;
          const context = canvas.getContext("2d"); const scale = Math.max(size / image.width, size / image.height); const width = image.width * scale; const height = image.height * scale;
          context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
          resolve(canvas.toDataURL("image/jpeg", 0.82));
        };
        image.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function renderCommunityPlaylistEditor() {
    const editor = $("#hubPlaylistEditor");
    const playlist = state.communityPlaylists.find((item) => item.id === state.communityPlaylistEditorId);
    if (!editor || !playlist || state.communityUser?.id !== playlist.ownerId) {
      if (editor) { editor.hidden = true; editor.innerHTML = ""; }
      return;
    }
    const ids = JSON.parse(editor.dataset.trackIds || JSON.stringify(playlist.trackIds || []));
    const tracks = ids.map((id) => state.tracks.find((track) => track.id === id)).filter(Boolean);
    editor.hidden = false;
    editor.dataset.coverUrl = editor.dataset.coverUrl ?? playlist.coverUrl ?? "";
    editor.innerHTML = `<div class="hub-playlist-editor-heading"><div><small>TA PLAYLIST</small><h3>Modifier ${escapeHtml(playlist.name)}</h3></div><button class="app-icon-button" type="button" data-hub-close-playlist-editor aria-label="Fermer">×</button></div><label>Nom<input data-hub-playlist-name maxlength="80" value="${escapeHtml(playlist.name)}" /></label><div class="hub-playlist-cover-editor"><img data-hub-playlist-cover-preview src="${escapeHtml(editor.dataset.coverUrl || fallbackArtwork)}" alt="Aperçu de la pochette" /><label>Changer la pochette<input data-hub-playlist-cover type="file" accept="image/png,image/jpeg,image/webp" /></label></div><ol class="hub-playlist-track-list">${tracks.length ? tracks.map((track, index) => `<li><span>${index + 1}</span><strong>${escapeHtml(track.title)}</strong><button type="button" data-hub-remove-playlist-track="${escapeHtml(track.id)}" aria-label="Retirer ${escapeHtml(track.title)}">×</button></li>`).join("") : `<li>Aucun titre dans cette playlist.</li>`}</ol><div class="hub-playlist-editor-actions"><button class="hub-primary-button" type="button" data-hub-save-playlist="${escapeHtml(playlist.id)}">Sauvegarder</button><button class="app-text-button" type="button" data-hub-delete-playlist="${escapeHtml(playlist.id)}">Supprimer</button></div><p class="hub-playlist-editor-status" data-hub-playlist-status role="status"></p>`;
    const coverEditor = $(".hub-playlist-cover-editor", editor);
    coverEditor?.insertAdjacentHTML("beforebegin", `<div class="hub-playlist-add-track"><select data-hub-playlist-add-select><option value="">Ajouter un titre...</option>${state.tracks.filter((track) => !ids.includes(track.id)).map((track) => `<option value="${escapeHtml(track.id)}">${escapeHtml(track.title)}</option>`).join("")}</select><button class="app-text-button" type="button" data-hub-add-playlist-track>Ajouter</button></div>`);
  }

  function openCommunityPlaylistEditor(id) {
    const playlist = state.communityPlaylists.find((item) => item.id === id);
    if (!playlist) return;
    if (!state.communityUser || state.communityUser.id !== playlist.ownerId) return showToast("Seul le propriétaire peut modifier cette playlist.", "error");
    const editor = $("#hubPlaylistEditor"); state.communityPlaylistEditorId = id; editor.dataset.trackIds = JSON.stringify(playlist.trackIds || []); editor.dataset.coverUrl = playlist.coverUrl || ""; renderCommunityPlaylistEditor(); editor.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function playCommunityPlaylist(id) {
    const playlist = state.communityPlaylists.find((item) => item.id === id); const tracks = communityPlaylistTracks(playlist);
    if (!tracks.length) return showToast("Cette playlist ne contient aucun titre.", "error");
    state.queue.push(...tracks.slice(1)); localStorage.setItem("immigre-app-hub-queue", JSON.stringify(state.queue)); renderQueue(); playTrack(tracks[0], tracks, 0, { open: true });
  }

  function playCommunityPlaylistTrack(playlistId, trackId) {
    const playlist = state.communityPlaylists.find((item) => item.id === playlistId); const tracks = communityPlaylistTracks(playlist);
    const index = tracks.findIndex((track) => track.id === trackId);
    if (index < 0) return showToast("Ce titre n'est plus disponible.", "error");
    playTrack(tracks[index], tracks, index, { open: true });
  }

  function openCommunityPlaylistDetail(id) {
    if (!state.communityPlaylists.some((playlist) => playlist.id === id)) return;
    state.communityPlaylistDetailId = id;
    renderCommunityPlaylistDetail();
    $("#hubCommunityPlaylistDetail")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function closeCommunityPlaylistDetail() {
    state.communityPlaylistDetailId = "";
    renderCommunityPlaylistDetail();
  }

  async function saveCommunityPlaylist(id) {
    const playlist = state.communityPlaylists.find((item) => item.id === id); const editor = $("#hubPlaylistEditor");
    if (!playlist || !editor || state.communityUser?.id !== playlist.ownerId) return;
    const status = $("[data-hub-playlist-status]", editor); const button = $("[data-hub-save-playlist]", editor); button.disabled = true; status.textContent = "Sauvegarde...";
    try {
      const file = $("[data-hub-playlist-cover]", editor)?.files?.[0]; const coverUrl = file ? await resizeHubPlaylistCover(file) : (editor.dataset.coverUrl || "");
      const trackIds = JSON.parse(editor.dataset.trackIds || "[]");
      await communityPlaylistAction({ action: "update-playlist", playlistId: id, name: $("[data-hub-playlist-name]", editor).value.trim(), coverUrl, trackIds });
      await loadCommunityPlaylists(); state.communityPlaylistEditorId = ""; renderCommunityPlaylistEditor(); showToast("Playlist mise à jour.");
    } catch (error) { status.textContent = error.message; } finally { button.disabled = false; }
  }

  async function createCommunityPlaylist() {
    if (!state.communityUser) return showToast("Konnecte-toi pour kréer une playlist.", "error");
    const name = window.prompt("Nom de la nouvelle playlist");
    if (!name?.trim()) return;
    try { await communityPlaylistAction({ action: "create-playlist", name: name.trim() }); await loadCommunityPlaylists(); showToast("Playlist kréée."); }
    catch (error) { showToast(error.message, "error"); }
  }

  function albumTracks(album) {
    if (Array.isArray(album?.tracks) && album.tracks.length) return album.tracks;
    const order = new Map((album?.trackPermalinks || []).map((permalink, index) => [permalink, index]));
    return state.tracks.filter((track) => {
      const source = String(track.srcUrl || "");
      let permalink = "";
      try { permalink = decodeURIComponent(new URL(source).pathname.split("/").filter(Boolean).at(-1) || ""); } catch {}
      return order.has(permalink) || [...order.keys()].some((value) => String(track.id || "").endsWith(value));
    }).sort((left, right) => {
      const permalink = (track) => {
        try { return decodeURIComponent(new URL(track.srcUrl || "", location.origin).pathname.split("/").filter(Boolean).at(-1) || ""); }
        catch { return [...order.keys()].find((value) => String(track.id || "").endsWith(value)) || ""; }
      };
      return (order.get(permalink(left)) ?? 999) - (order.get(permalink(right)) ?? 999);
    });
  }

  function renderAlbums() {
    const grid = $("#hubAlbumGrid");
    if (!grid) return;
    const albumCatalog = state.albums?.length ? state.albums : fallbackAlbums;
    const selectedAlbum = albumCatalog.find((album) => album.id === state.activeAlbumId);
    const selectedTracks = albumTracks(selectedAlbum);
    const detail = selectedAlbum ? `<section class="hub-album-detail" id="hubAlbumDetail" aria-labelledby="hubAlbumDetailTitle">
      <header><img src="${escapeHtml(selectedAlbum.artwork)}" alt="" /><div><small>${escapeHtml(selectedAlbum.year)} · ${selectedTracks.length} titres</small><h2 id="hubAlbumDetailTitle">${escapeHtml(selectedAlbum.title)}</h2><p>Lecture avec le lecteur Immigré et validation des Kafpoints.</p></div><button type="button" data-hub-close-album aria-label="Fermer l’album">×</button></header>
      <div class="hub-album-detail-actions"><button class="hub-primary-button" type="button" data-hub-play-album ${selectedTracks.length ? "" : "disabled"}>▶ Tout lire</button><button type="button" data-hub-shuffle-album ${selectedTracks.length ? "" : "disabled"}>⤨ Aléatoire</button></div>
      <div class="hub-album-track-list">${selectedTracks.length ? selectedTracks.map((track, index) => `<article><button type="button" data-hub-album-play="${escapeHtml(track.id)}"><span>${String(index + 1).padStart(2, "0")}</span><img src="${escapeHtml(track.artwork || selectedAlbum.artwork)}" alt="" loading="lazy" /><span><strong>${escapeHtml(track.title)}</strong><small>${escapeHtml(track.account || "Immigré Production")}</small></span><b aria-hidden="true">▶</b></button><button type="button" data-hub-album-queue="${escapeHtml(track.id)}" aria-label="Ajouter ${escapeHtml(track.title)} à la file">＋</button></article>`).join("") : `<p class="app-empty-state">Les titres de cet album sont momentanément indisponibles.</p>`}</div>
    </section>` : "";
    grid.innerHTML = detail + albumCatalog.map((album) => `<button class="hub-album-card${album.id === state.activeAlbumId ? " is-active" : ""}" type="button" data-hub-album="${escapeHtml(album.id)}"><img loading="lazy" src="${escapeHtml(album.artwork)}" alt="${escapeHtml(album.title)}" /><span><small>${escapeHtml(album.year)}</small><strong>${escapeHtml(album.title)}</strong><em>${albumTracks(album).length} titres · Lecteur Immigré</em></span></button>`).join("");
    $$('[data-hub-album]', grid).forEach((button) => button.addEventListener("click", () => {
      state.activeAlbumId = button.dataset.hubAlbum || "";
      renderAlbums();
      $("#hubAlbumDetail")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }));
    $('[data-hub-close-album]', grid)?.addEventListener("click", () => { state.activeAlbumId = ""; renderAlbums(); });
    $('[data-hub-play-album]', grid)?.addEventListener("click", () => {
      if (selectedTracks.length) playTrack(selectedTracks[0], selectedTracks, 0, { open: true });
    });
    $('[data-hub-shuffle-album]', grid)?.addEventListener("click", () => {
      if (selectedTracks.length) enableShuffleAndPlay(selectedTracks, { open: true });
    });
    $$('[data-hub-album-play]', grid).forEach((button) => button.addEventListener("click", () => {
      const index = selectedTracks.findIndex((track) => String(track.id) === button.dataset.hubAlbumPlay);
      if (index >= 0) playTrack(selectedTracks[index], selectedTracks, index, { open: true });
    }));
    $$('[data-hub-album-queue]', grid).forEach((button) => button.addEventListener("click", () => {
      const track = selectedTracks.find((item) => String(item.id) === button.dataset.hubAlbumQueue);
      if (track) addToQueue(track);
    }));
  }

  async function loadAlbums() {
    if (state.albumsRequest) return state.albumsRequest;
    state.albumsRequest = fetchWithTimeout("/api/albums", { cache: "no-store", credentials: "same-origin", headers: { Accept: "application/json" } })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !Array.isArray(data.albums) || !data.albums.length) throw new Error(data.error || "Albums indisponibles.");
        state.albums = data.albums;
        if (state.activeAlbumId && !state.albums.some((album) => album.id === state.activeAlbumId)) state.activeAlbumId = "";
        renderAlbums();
        return data;
      })
      .catch((error) => {
        emitDiagnostic("albums:catalog", "Le catalogue complet des albums est indisponible", { message: error?.message || String(error) });
        return null;
      })
      .finally(() => { state.albumsRequest = null; });
    return state.albumsRequest;
  }

  function addToQueue(track) {
    nativeHaptic("LIGHT");
    state.queue.push(track);
    localStorage.setItem("immigre-app-hub-queue", JSON.stringify(state.queue));
    if (!navigator.onLine) window.ImmigreRuntime?.queueAction?.("music-queue", { id: track.id, position: state.queue.length - 1, updatedAt: new Date().toISOString() });
    renderQueue();
    showToast(`${track.title} ajouté à la file.`);
  }

  function renderQueue() {
    const list = $("#hubQueueList");
    list.innerHTML = state.queue.length ? state.queue.map((track, index) => `<div class="hub-queue-item"><span>${String(index + 1).padStart(2, "0")}</span><strong>${escapeHtml(track.title)}</strong><span class="hub-queue-order"><button type="button" data-hub-move-queue="${index}" data-direction="-1" aria-label="Monter ${escapeHtml(track.title)}" ${index === 0 ? "disabled" : ""}>↑</button><button type="button" data-hub-move-queue="${index}" data-direction="1" aria-label="Descendre ${escapeHtml(track.title)}" ${index === state.queue.length - 1 ? "disabled" : ""}>↓</button></span><button type="button" data-hub-remove-queue="${index}" aria-label="Retirer ${escapeHtml(track.title)}">×</button></div>`).join("") : `<span>Aucun titre en attente.</span>`;
    $$('[data-hub-move-queue]').forEach((button) => button.addEventListener("click", () => {
      const index = Number(button.dataset.hubMoveQueue); const target = index + Number(button.dataset.direction);
      if (index < 0 || target < 0 || target >= state.queue.length) return;
      [state.queue[index], state.queue[target]] = [state.queue[target], state.queue[index]];
      localStorage.setItem("immigre-app-hub-queue", JSON.stringify(state.queue));
      renderQueue();
    }));
    $$('[data-hub-remove-queue]').forEach((button) => button.addEventListener("click", () => {
      state.queue.splice(Number(button.dataset.hubRemoveQueue), 1);
      localStorage.setItem("immigre-app-hub-queue", JSON.stringify(state.queue));
      renderQueue();
    }));
    updateNextUpUi();
  }

  function loadHubYouTubeApi() {
    if (window.YT?.Player) return Promise.resolve(window.YT);
    if (hubYouTubeApiReady) return hubYouTubeApiReady;
    hubYouTubeApiReady = new Promise((resolve, reject) => {
      const previousReady = window.onYouTubeIframeAPIReady;
      const timeout = window.setTimeout(() => reject(new Error("YouTube API timeout")), 15000);
      window.onYouTubeIframeAPIReady = () => {
        try { previousReady?.(); } catch {}
        window.clearTimeout(timeout);
        if (window.YT?.Player) resolve(window.YT);
        else reject(new Error("YouTube API unavailable"));
      };
      if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
        const script = document.createElement("script");
        script.src = "https://www.youtube.com/iframe_api";
        script.async = true;
        script.onerror = () => { window.clearTimeout(timeout); reject(new Error("YouTube API failed to load")); };
        document.head.append(script);
      }
    }).catch((error) => { hubYouTubeApiReady = null; throw error; });
    return hubYouTubeApiReady;
  }

  function pauseAllHubKlips(exceptPlayer = null) {
    hubKlipPlayers.forEach((player) => {
      if (player === exceptPlayer) return;
      try { player.pauseVideo?.(); } catch {}
    });
  }

  async function setupHubKlipPlayer(target) {
    if (!target?.isConnected || hubKlipPlayers.has(target.dataset.klipId)) return;
    const card = target.closest(".hub-clip-card");
    card?.classList.add("is-loading-player");
    try {
      const YT = await loadHubYouTubeApi();
      if (!target.isConnected || hubKlipPlayers.has(target.dataset.klipId)) return;
      let player;
      player = new YT.Player(target, {
          width: "100%",
          height: "100%",
          videoId: target.dataset.youtubeId,
          host: "https://www.youtube-nocookie.com",
          playerVars: { autoplay: 0, controls: 1, playsinline: 1, rel: 0, fs: 1, hl: "fr", origin: window.location.origin },
          events: {
            onReady: () => { card?.classList.remove("is-loading-player"); card?.classList.add("is-ready"); },
            onStateChange: (event) => {
              if (event.data !== YT.PlayerState.PLAYING) return;
              pausePlayback();
              pauseAllHubKlips(player);
            },
            onError: () => { card?.classList.remove("is-loading-player"); card?.classList.add("is-error"); },
          },
        });
      hubKlipPlayers.set(target.dataset.klipId, player);
    } catch (error) {
      card?.classList.remove("is-loading-player");
      card?.classList.add("is-error");
      emitDiagnostic("video", "Chargement des Klips YouTube impossible", { message: error?.message || String(error) });
    }
  }

  function setupHubKlipPlayers() {
    if (!clips.length) return;
    hubKlipObserver?.disconnect();
    hubKlipObserver = null;
    const targets = $$('[data-hub-klip-player]');
    if (!("IntersectionObserver" in window)) {
      targets.forEach((target) => void setupHubKlipPlayer(target));
      return;
    }
    const rootMargin = window.ImmigreRuntime?.goodConnection?.() === false ? "0px" : "120px 0px";
    hubKlipObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        hubKlipObserver?.unobserve(entry.target);
        void setupHubKlipPlayer(entry.target);
      });
    }, { rootMargin, threshold: 0.01 });
    targets.forEach((target) => hubKlipObserver.observe(target));
  }

  function renderClips() {
    const grid = $("#hubClipGrid");
    hubKlipObserver?.disconnect();
    hubKlipObserver = null;
    hubKlipPlayers.forEach((player) => { try { player.destroy?.(); } catch {} });
    hubKlipPlayers.clear();
    grid.innerHTML = clips.length ? clips.map((clip) => `<article class="hub-clip-card" data-hub-klip-id="${escapeHtml(clip.id)}"><div class="hub-clip-youtube" aria-label="Lecteur YouTube : ${escapeHtml(clip.title)}"><div data-hub-klip-player data-klip-id="${escapeHtml(clip.id)}" data-youtube-id="${escapeHtml(clip.youtubeId)}"></div><span class="hub-clip-loading" aria-hidden="true">IMMIGRÉ KLIP</span></div><div class="hub-clip-copy"><small>${escapeHtml(clip.tag)}</small><h2>${escapeHtml(clip.title)}</h2><a href="https://www.youtube.com/watch?v=${encodeURIComponent(clip.youtubeId)}" target="_blank" rel="noreferrer">Voir sur YouTube</a></div></article>`).join("") : `<p class="hub-clips-empty">Les Klips arrivent bientôt.</p>`;
    setupHubKlipPlayers();
  }

  function productPrice(product) { return String(product.price || "0,00 EUR"); }
  function renderStore() {
    $("#hubStoreGrid").innerHTML = state.products.map((product, index) => `<article class="hub-store-card"><img loading="lazy" decoding="async" src="${escapeHtml(assetUrl(product.image))}" alt="${escapeHtml(product.name)}" /><div><small>${escapeHtml(product.kind || "MERCH")}</small><strong>${escapeHtml(product.name)}</strong><em>${escapeHtml(productPrice(product))}</em><button type="button" data-hub-add-cart="${index}">Ajouter au panier</button></div></article>`).join("");
    $$('[data-hub-add-cart]').forEach((button) => button.addEventListener("click", () => {
      state.cart.push(state.products[Number(button.dataset.hubAddCart)]);
      saveCart();
      showToast("Ajouté au panier.");
    }));
    updateCartCount();
  }

  function saveCart() { localStorage.setItem("immigre-app-hub-cart", JSON.stringify(state.cart)); renderCart(); updateCartCount(); }
  function updateCartCount() {
    $("#hubStoreCartCount").textContent = state.cart.length;
    $("#hubMenuCartCount").textContent = `${state.cart.length} article${state.cart.length > 1 ? "s" : ""}`;
  }
  function priceNumber(value) { return Number(String(value || "0").replace(/[^\d,.-]/g, "").replace(",", ".")) || 0; }
  function renderCart() {
    $("#hubCartList").innerHTML = state.cart.length ? state.cart.map((product, index) => `<article class="hub-cart-line"><img src="${escapeHtml(assetUrl(product.image))}" alt="" /><span><strong>${escapeHtml(product.name)}</strong><small>${escapeHtml(productPrice(product))}</small></span><button type="button" data-hub-remove-cart="${index}" aria-label="Retirer">×</button></article>`).join("") : `<p class="app-empty-state">Ton panier est vide.</p>`;
    $("#hubCartTotal").textContent = `${state.cart.reduce((sum, item) => sum + priceNumber(item.price), 0).toFixed(2).replace(".", ",")} EUR`;
    $$('[data-hub-remove-cart]').forEach((button) => button.addEventListener("click", () => { state.cart.splice(Number(button.dataset.hubRemoveCart), 1); saveCart(); }));
  }

  function nativeHaptic(style = "LIGHT") {
    if (document.documentElement.classList.contains("app-reduced-motion") || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const haptics = window.Capacitor?.Plugins?.Haptics;
    if (window.Capacitor?.isNativePlatform?.() && haptics?.impact) {
      haptics.impact({ style }).catch?.(() => {});
      return;
    }
    if (navigator.vibrate) navigator.vibrate(style === "HEAVY" ? 28 : style === "MEDIUM" ? 18 : 10);
  }

  let installerTarget = 0;
  let installerTimer = 0;
  let updateStartTimer = 0;
  let deferredBuild = 0;

  function resetInstaller() {
    installerTarget = 0;
    window.clearTimeout(installerTimer);
    const progress = $("#hubNativeUpdateProgress");
    progress.hidden = true;
    progress.classList.remove("is-indeterminate");
    $("#hubNativeUpdateProgressBar").style.width = "";
    $("#hubNativeUpdateInstall").disabled = false;
  }

  function closeAndroidUpdate() {
    window.clearTimeout(updateStartTimer);
    resetInstaller();
    $("#hubNativeUpdate").hidden = true;
    document.body.classList.remove("hub-native-update-open");
    delete document.documentElement.dataset.updateBlocked;
    releaseUpdateGate();
  }

  async function checkInstallerReturn() {
    const target = installerTarget;
    if (!target || document.visibilityState === "hidden") return;
    const installed = await currentAndroidVersionCode();
    if (installerTarget !== target) return;
    if (installed >= target) {
      try { localStorage.setItem("immigre-apk-check", JSON.stringify({ installed, required: target })); } catch {}
      closeAndroidUpdate();
      return;
    }
    resetInstaller();
    $("#hubNativeUpdateStatus").textContent = "Installation non terminée. Tu peux réessayer quand tu veux.";
    $("#hubNativeUpdateInstall").textContent = "Réessayer l’installation";
  }

  function setupAndroidShell() {
    if (!isAndroidNative) return;
    document.documentElement.classList.add("app-android-apk");
    window.Capacitor?.Plugins?.App?.addListener?.("appStateChange", ({ isActive }) => {
      if (isActive) void checkInstallerReturn();
    });
    document.addEventListener("visibilitychange", checkInstallerReturn);
    window.addEventListener("focus", checkInstallerReturn);
    androidUpdater?.addListener?.("updateState", (event) => {
      const status = $("#hubNativeUpdateStatus");
      const button = $("#hubNativeUpdateInstall");
      const progressElement = $("#hubNativeUpdateProgress");
      const progressBar = $("#hubNativeUpdateProgressBar");
      if (!status || !button || !progressElement || !progressBar || $("#hubNativeUpdate")?.hidden) return;
      if (event?.status === "downloading") {
        const total = Number(event.total || 0);
        const downloaded = Number(event.downloaded || 0);
        const progress = total > 0 ? Math.min(100, Math.round(downloaded / total * 100)) : 0;
        progressElement.hidden = false;
        progressElement.classList.toggle("is-indeterminate", total <= 0);
        progressBar.style.width = total > 0 ? `${progress}%` : "";
        status.textContent = progress ? `Téléchargement de la mise à jour : ${progress} %` : "Téléchargement de la mise à jour...";
        button.textContent = "Téléchargement en cours...";
      } else if (event?.status === "installing") {
        installerTarget = Number($("#hubNativeUpdate").dataset.versionCode);
        // Certains installateurs ne déclenchent pas de changement de visibilité.
        window.clearTimeout(installerTimer);
        installerTimer = window.setTimeout(checkInstallerReturn, 15_000);
        progressElement.hidden = false;
        progressElement.classList.remove("is-indeterminate");
        progressBar.style.width = "100%";
        status.textContent = "Téléchargement terminé. Ouverture de l’installateur Android...";
        button.textContent = "Ouverture de l’installateur...";
      } else if (event?.status === "failed") {
        resetInstaller();
        status.textContent = "Le téléchargement a échoué. Vérifie ta connexion puis réessaie.";
        button.disabled = false;
        button.textContent = "Réessayer";
      }
    });
    window.Capacitor?.Plugins?.App?.addListener?.("backButton", () => {
      if (!$("#hubNativeUpdate")?.hidden) {
        if (!$("#hubNativeUpdateLater").hidden) $("#hubNativeUpdateLater").click();
        return;
      }
      if (!$("#appInstallGuide")?.hidden) return $("#appInstallGuideClose")?.click();
      // Le Kafmonde ouvert par-dessus l'app : le retour le referme et revient dans l'app.
      if (window.ImmigreKafmonde?.isOpen?.()) return (window.ImmigreKafmonde.back || window.ImmigreKafmonde.close)();
      // Le Wrap plein écran : le retour le ferme.
      if (window.ImmigreWrap?.isOpen?.()) return window.ImmigreWrap.close();
      if (window.ImmigreKapsules?.close?.()) return;
      if (!$("#hubPlayerScreen").hidden) return closePlayer();
      if (!$("#hubMoreSheet").hidden) return closeMore();
      // Same logic as the swipe: back out of menus, then to the home tab, then leave the app.
      if (window.ImmigreNav?.back?.()) return;
      if (document.body.dataset.appScreen !== "home") { document.querySelector('.app-bottom-nav [data-app-view="home"]')?.click(); return; }
      window.Capacitor?.Plugins?.App?.minimizeApp?.();
    });
  }

  function buildAndroidQueue(track, list, index) {
    const context = (list?.length ? list : [track]).filter((item) => item?.streamUrl);
    let currentIndex = context.findIndex((item) => item.id === track.id);
    if (currentIndex < 0) { context.unshift(track); currentIndex = 0; }
    const queued = state.queue.filter((item) => item?.streamUrl);
    const ordered = [...context.slice(0, currentIndex + 1), ...queued, ...context.slice(currentIndex + 1)];
    state.androidQueueMap = new Map();
    state.androidQueue = ordered.map((item, queueIndex) => {
      const nativeId = `native-${state.token}-${queueIndex}-${item.id}`;
      const isQueued = queueIndex > currentIndex && queueIndex <= currentIndex + queued.length;
      state.androidQueueMap.set(nativeId, { track: item, queued: isQueued, index: queueIndex });
      return {
        id: nativeId,
        url: absoluteProductionUrl(item.streamUrl),
        title: item.title || "Titre Immigré Production",
        artist: item.account || "Immigré Production",
        artwork: absoluteProductionUrl(item.artwork || fallbackArtwork),
      };
    });
    return { tracks: state.androidQueue, startIndex: currentIndex };
  }

  async function startAndroidPlayback(track, list, index) {
    const nativeQueue = buildAndroidQueue(track, list, index);
    if (!nativeQueue.tracks.length) throw new Error("Aucun flux Android disponible");
    stopWidget();
    const audio = $("#hubAudio");
    audio.pause(); audio.removeAttribute("src"); audio.load();
    state.nativeAudio = false;
    state.androidCurrentNativeId = nativeQueue.tracks[nativeQueue.startIndex]?.id || "";
    document.documentElement.classList.add("app-android-native");
    $("#hubNativeBadge").hidden = false;
    let timeoutId;
    try {
      await Promise.race([
        androidAudio.setQueue({
          ...nativeQueue,
          autoplay: true,
          shuffle: state.shuffle,
          repeat: state.repeat,
          volume: state.muted ? 0 : 1,
        }),
        new Promise((_, reject) => { timeoutId = window.setTimeout(() => reject(new Error("Délai du lecteur Android dépassé")), 5000); }),
      ]);
    } finally {
      window.clearTimeout(timeoutId);
    }
  }

  function trackFromAndroidState(value) {
    const mapped = state.androidQueueMap.get(value.mediaId);
    if (mapped?.track) return mapped.track;
    const originalId = String(value.mediaId || "").replace(/^native-\d+-\d+-/, "");
    return state.tracks.find((track) => track.id === originalId) || {
      id: originalId || "android-current",
      title: value.title || "Titre Immigré Production",
      account: value.artist || "Immigré Production",
      artwork: value.artwork || fallbackArtwork,
      srcUrl: "android://current",
      streamUrl: "android://current",
    };
  }

  function applyAndroidPlaybackState(value = {}) {
    if (!state.androidNative || !value.ready) return;
    const previousNativeId = state.androidCurrentNativeId;
    const trackChanged = Boolean(value.mediaId && value.mediaId !== previousNativeId);
    if (trackChanged) {
      const previousTrack = state.currentTrack;
      const previousPosition = state.currentTime;
      const previousDuration = state.currentDuration;
      const transitionReason = String(value.transitionReason || value.reason || value.endReason || "").toLowerCase();
      const endedByNativePlayer = transitionReason === "ended" || transitionReason === "completion" || transitionReason === "completed";
      const endedAtBoundary = previousDuration > 0 && previousPosition >= Math.max(0, previousDuration - 2.5);
      if (previousTrack && previousDuration > 0 && (endedByNativePlayer || endedAtBoundary)) void syncVerifiedListen({ force: true });
      resetVerifiedListenSession();
      const mapped = state.androidQueueMap.get(value.mediaId);
      const nextTrack = trackFromAndroidState(value);
      if (state.currentTrack) animateTrackChange(Number(value.index) < Number(state.androidQueueMap.get(previousNativeId)?.index ?? value.index) ? "previous" : "next");
      state.currentTrack = nextTrack;
      recordRecentTrack(nextTrack);
      state.androidCurrentNativeId = value.mediaId;
      state.contextIndex = state.contextList.findIndex((item) => item.id === nextTrack.id);
      if (mapped?.queued) {
        const queuedIndex = state.queue.findIndex((item) => item.id === nextTrack.id);
        if (queuedIndex >= 0) {
          state.queue.splice(queuedIndex, 1);
          localStorage.setItem("immigre-app-hub-queue", JSON.stringify(state.queue));
          renderQueue();
        }
      }
    }
    const buffering = Number(value.playbackState) === 2;
    const playingChanged = state.isPlaying !== Boolean(value.playing);
    state.androidReady = true;
    state.androidDuration = Math.max(0, Number(value.duration || 0));
    state.isPlaying = Boolean(value.playing);
    state.playRequested = state.isPlaying || buffering;
    state.switching = buffering;
    $("#hubPlayerScreen").classList.toggle("is-buffering", buffering);
    setProgress(Number(value.position || 0) / 1000, Number(value.duration || 0) / 1000);
    if (trackChanged || playingChanged) updatePlayerUi();
  }

  async function setupAndroidAudio() {
    if (!androidAudio) return;
    try {
      const capabilities = await androidAudio.getCapabilities();
      const stableSystemSession = capabilities?.systemSessionStable === true
        && Number(capabilities?.engineVersion || 0) >= 6
        && Number(capabilities?.appVersionCode || 0) >= 11;
      if (stableSystemSession) {
        state.androidSystemSession = true;
        await androidAudio.initialize();
        await androidAudio.addListener("mediaCommand", ({ command, position }) => {
          if (command === "play" && !state.isPlaying) togglePlayback();
          else if (command === "pause" && (state.isPlaying || state.playRequested)) pausePlayback();
          else if (command === "next") playNext();
          else if (command === "previous") playPrevious();
          else if (command === "seek") seekPlayback(Number(position || 0) / 1000);
        });
        return;
      }
    } catch (error) {
      state.androidNative = false;
      document.documentElement.classList.remove("app-android-native");
      $("#hubNativeBadge").hidden = true;
      console.warn("Lecteur Android indisponible", error);
    }
  }

  function syncAndroidSystemSession(force = false) {
    if (!state.androidSystemSession || !state.currentTrack || !androidAudio?.updateSession) return;
    const now = Date.now();
    const duration = Math.round(Math.max(0, state.currentDuration) * 1000);
    const durationBecameAvailable = duration > 0 && state.androidSessionDuration <= 0;
    if (!force && !durationBecameAvailable && now - state.androidSessionSyncAt < 2000) return;
    state.androidSessionSyncAt = now;
    state.androidSessionDuration = duration;
    androidAudio.updateSession({
      title: state.currentTrack.title || "Titre Immigre Production",
      artist: state.currentTrack.account || "Immigre Production",
      artwork: absoluteProductionUrl(state.currentTrack.artwork || fallbackArtwork),
      playing: Boolean(state.isPlaying),
      position: Math.round(Math.max(0, state.currentTime) * 1000),
      duration,
    }).catch((error) => {
      console.warn("Session multimedia Android indisponible", error);
      state.androidSystemSession = false;
    });
  }

  function upcomingTrack() {
    if (state.queue.length) return state.queue[0];
    if (state.shuffle && state.shuffleHistoryIndex < state.shuffleHistory.length - 1) {
      return state.shuffleHistory[state.shuffleHistoryIndex + 1];
    }
    if (state.shuffle && state.contextList.length > 1) {
      const nextId = shuffleCycleApi?.peekNext(state.shuffleCycle, shuffleTrackIds(state.contextList), state.currentTrack?.id || "");
      const nextTrack = state.contextList.find((track) => track.id === nextId);
      if (nextTrack) return nextTrack;
      return { title: "Sélection aléatoire", account: `${state.contextList.length} titres disponibles` };
    }
    if (!state.contextList.length) return null;
    const nextIndex = state.contextIndex + 1 < state.contextList.length ? state.contextIndex + 1 : (state.repeat === "all" ? 0 : -1);
    return nextIndex >= 0 ? state.contextList[nextIndex] : null;
  }

  function updateNextUpUi() {
    const button = $("#hubPlayerNextUp");
    if (!button) return;
    const next = upcomingTrack();
    $("#hubPlayerNextTitle").textContent = next?.title || "Fin de la liste";
    $("#hubPlayerNextAccount").textContent = next?.account || "Ajoute un titre à la file";
    button.disabled = !next;
    if (next?.artwork) window.ImmigreRuntime?.preload?.(next.artwork, { as: "image" });
    if (next?.streamUrl) window.ImmigreRuntime?.preload?.(next.streamUrl, { as: "audio" });
  }

  function updatePlayerUi() {
    window.dispatchEvent(new CustomEvent("immigre:playerchange"));
    markCurrentTrack();
    const track = state.currentTrack;
    if (!track) return;
    const artwork = track.artwork || fallbackArtwork;
    const accent = trackAccent(track);
    loadCoverAccent(track);
    $("#hubPlayerScreen").style.setProperty("--hub-track-accent", accent);
    const mini = $("#hubMiniPlayer");
    mini.style.setProperty("--hub-track-accent", accent);
    mini.dataset.state = state.buffering ? "buffering" : state.isPlaying ? "playing" : "paused";
    if (state.miniTrackId && state.miniTrackId !== String(track.id)) {
      mini.classList.remove("is-track-changing");
      void mini.offsetWidth;
      mini.classList.add("is-track-changing");
      window.clearTimeout(state.miniTrackTimer);
      state.miniTrackTimer = window.setTimeout(() => mini.classList.remove("is-track-changing"), 280);
    }
    state.miniTrackId = String(track.id);
    syncMiniPlayerVisibility();
    for (const selector of ["#hubMiniArtwork", "#hubPlayerArtwork"]) {
      const image = $(selector);
      if (image.getAttribute("src") !== artwork) image.src = artwork;
    }
    $("#hubMiniTitle").textContent = track.title; $("#hubMiniAccount").textContent = track.account || "Immigré Production";
    $("#hubPlayerTitle").textContent = track.title; $("#hubPlayerAccount").textContent = track.account || "Immigré Production";
    if (!document.body.classList.contains("immigre-v4")) $("#hubPlayerBackground").style.backgroundImage = useIosPlayback ? "none" : `url("${artwork}")`;
    $("#hubPlayerStatus").textContent = state.buffering ? "Chargement..." : state.isPlaying ? (state.androidNative ? "Lecture Android haute fidélité" : "Lecture en cours") : "En pause";
    $("#hubPlayerScreen").classList.toggle("is-playing", state.isPlaying);
    $("#hubPlayerScreen").classList.toggle("is-buffering", state.buffering);
    mini.classList.toggle("is-playing", state.isPlaying);
    mini.classList.toggle("is-buffering", state.buffering);
    setPlayIcon($("#hubMiniToggle"), state.isPlaying); $("#hubMiniToggle").setAttribute("aria-label", state.isPlaying ? "Pause" : "Lecture");
    setPlayIcon($("#hubPlayerToggle"), state.isPlaying); $("#hubPlayerToggle").setAttribute("aria-label", state.isPlaying ? "Mettre en pause" : "Lire");
    $("#hubShuffle").setAttribute("aria-pressed", String(state.shuffle)); $("#hubRepeat").dataset.mode = state.repeat; $("#hubRepeat").setAttribute("aria-pressed", String(state.repeat !== "off"));
    const favorite = isFavoriteTrack(track);
    const favoriteButton = $("#hubPlayerFavorite");
    if (favoriteButton) { favoriteButton.textContent = favorite ? "♥" : "♡"; favoriteButton.classList.toggle("is-favorite", favorite); favoriteButton.setAttribute("aria-pressed", String(favorite)); favoriteButton.setAttribute("aria-label", favorite ? "Retirer des favoris" : "Ajouter aux favoris"); }
    updateNextUpUi();
    updateMediaSession();
    syncAndroidSystemSession(true);
  }

  function setPlayIcon(button, isPlaying) {
    const icon = $(".hub-icon-play", button);
    if (icon) icon.classList.toggle("is-pause", isPlaying);
    else button.textContent = isPlaying ? "Ⅱ" : "▶";
  }

  function updateMediaSession() {
    if (state.androidNative || state.androidSystemSession) return;
    if (!("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.metadata = state.currentTrack ? new MediaMetadata({ title: state.currentTrack.title, artist: state.currentTrack.account || "Immigré Production", album: "Immigré App", artwork: state.currentTrack.artwork ? [{ src: new URL(state.currentTrack.artwork, location.href).href }] : [] }) : null;
      navigator.mediaSession.playbackState = state.isPlaying ? "playing" : "paused";
    } catch {}
  }

  function catalogueDurationSeconds(track = state.currentTrack) {
    const milliseconds = Number(track?.durationMs || 0);
    if (Number.isFinite(milliseconds) && milliseconds > 0) return milliseconds / 1000;
    const legacy = Number(track?.duration || 0);
    if (!Number.isFinite(legacy) || legacy <= 0) return 0;
    return legacy > 1000 ? legacy / 1000 : legacy;
  }

  function playbackDurationSeconds(mediaDuration, track = state.currentTrack) {
    const media = Number(mediaDuration || 0);
    if (Number.isFinite(media) && media > 0) return media;
    return catalogueDurationSeconds(track);
  }

  function setProgress(currentSeconds, durationSeconds) {
    const rawCurrent = Number(currentSeconds || 0);
    const duration = playbackDurationSeconds(durationSeconds);
    const hasDuration = duration > 0;
    const current = clamp(Number.isFinite(rawCurrent) ? rawCurrent : 0, 0, hasDuration ? duration : Number.MAX_SAFE_INTEGER);
    state.currentTime = current;
    state.currentDuration = hasDuration ? duration : 0;
    if (hasDuration && state.isPlaying) scheduleVerifiedListenSync();
    const ratio = hasDuration ? clamp(current / duration, 0, 1) : 0;
    $("#hubPlayerSeek").value = Math.round(ratio * 1000); $("#hubPlayerSeek").style.setProperty("--hub-progress", `${ratio * 100}%`); $("#hubPlayerElapsed").textContent = formatTime(current); $("#hubPlayerDuration").textContent = hasDuration ? formatTime(duration) : "--:--"; $("#hubMiniProgress").style.width = `${ratio * 100}%`; $("#hubMiniPlayer").style.setProperty("--hub-mini-progress", `${ratio * 100}%`);
    if (navigator.mediaSession?.setPositionState && hasDuration && current <= duration) { try { navigator.mediaSession.setPositionState({ duration, playbackRate: 1, position: clamp(current, 0, duration) }); } catch {} }
    syncAndroidSystemSession(false);
    persistPlaybackSession();
    window.dispatchEvent(new CustomEvent("immigre:player-progress", { detail: { trackId: String(state.currentTrack?.id || ""), current, duration: hasDuration ? duration : 0, playing: state.isPlaying } }));
  }

  function animateTrackChange(direction) {
    const player = $("#hubPlayerScreen");
    player.dataset.direction = direction;
    player.classList.remove("is-changing"); void player.offsetWidth; player.classList.add("is-changing");
    clearTimeout(animateTrackChange.timer); animateTrackChange.timer = setTimeout(() => player.classList.remove("is-changing"), 440);
  }

  function stopWidget() {
    clearWidgetStartTimer();
    clearWidgetProgressTimer();
    try {
      if (useIosPlayback && state.widget?.unbind && window.SC?.Widget?.Events) {
        Object.values(window.SC.Widget.Events).forEach((eventName) => state.widget.unbind(eventName));
      }
      state.widget?.pause();
    } catch {}
    state.widget = null;
    state.widgetReady = false;
    state.widgetDuration = 0;
    const frame = $("#hubSoundCloud");
    if (useIosPlayback) {
      frame.hidden = true;
      frame.src = "about:blank";
    } else frame.removeAttribute("src");
  }
  function recordShuffleTrack(track) {
    if (!state.shuffle || !track?.id) return;
    markShuffleCycleTrack(track);
    const lookup = new Map([...state.tracks, ...state.contextList, ...state.shuffleHistory, track].map((item) => [String(item?.id || ""), item]));
    const history = shuffleCycleApi?.pushHistory
      ? shuffleCycleApi.pushHistory({ ids: state.shuffleHistory.map((item) => String(item?.id || "")), index: state.shuffleHistoryIndex }, track.id, shuffleHistoryMaxEntries)
      : null;
    if (history) {
      state.shuffleHistory = history.ids.map((id) => lookup.get(id)).filter(Boolean);
      state.shuffleHistoryIndex = history.index;
    } else {
      const current = state.shuffleHistory[state.shuffleHistoryIndex];
      if (current?.id === track.id) return;
      if (state.shuffleHistoryIndex < state.shuffleHistory.length - 1) state.shuffleHistory = state.shuffleHistory.slice(0, state.shuffleHistoryIndex + 1);
      state.shuffleHistory.push(track);
      if (state.shuffleHistory.length > shuffleHistoryMaxEntries) state.shuffleHistory = state.shuffleHistory.slice(-shuffleHistoryMaxEntries);
      state.shuffleHistoryIndex = state.shuffleHistory.length - 1;
    }
    persistShuffleHistory();
  }

  function moveShuffleHistory(offset) {
    const history = { ids: state.shuffleHistory.map((track) => String(track?.id || "")), index: state.shuffleHistoryIndex };
    const moved = shuffleCycleApi?.moveHistory?.(history, offset);
    const targetIndex = moved?.moved ? moved.state.index : state.shuffleHistoryIndex + offset;
    if (targetIndex < 0 || targetIndex >= state.shuffleHistory.length) return null;
    state.shuffleHistoryIndex = targetIndex;
    persistShuffleHistory();
    return state.shuffleHistory[targetIndex] || null;
  }

  function listenSource() {
    return state.androidNative ? "android-native" : useIosPlayback ? "ios-native" : state.nativeAudio ? "web-audio" : "soundcloud";
  }

  function resetVerifiedListenSession() {
    window.clearTimeout(state.listenSyncTimer);
    state.listenSyncTimer = null;
    state.listenSession = null;
    state.listenStartPromise = null;
  }

  async function beginVerifiedListenSession() {
    const track = state.currentTrack;
    const token = state.token;
    if (!track?.id || String(track.id).startsWith("fallback-")) return null;
    if (state.listenSession?.trackId === track.id) return state.listenSession;
    if (state.listenStartPromise) return state.listenStartPromise;
    const starting = fetchWithTimeout("/api/community", {
      method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ action: "listen-start", trackId: track.id, soundcloudId: track.soundcloudId, srcUrl: track.srcUrl, source: listenSource() }),
    }).then(async (response) => {
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.sessionId || token !== state.token || state.currentTrack?.id !== track.id) return null;
      state.listenSession = { id: data.sessionId, trackId: track.id, lastSentAt: 0, sending: false, invalidated: false, eligible: false };
      return state.listenSession;
    }).catch(() => null).finally(() => { if (state.listenStartPromise === starting) state.listenStartPromise = null; });
    state.listenStartPromise = starting;
    return starting;
  }

  function scheduleVerifiedListenSync(delay = 0) {
    window.clearTimeout(state.listenSyncTimer);
    state.listenSyncTimer = window.setTimeout(() => { state.listenSyncTimer = null; void syncVerifiedListen(); }, delay);
  }

  async function syncVerifiedListen({ force = false } = {}) {
    const track = state.currentTrack;
    const duration = Number(state.currentDuration || 0);
    const position = Number(state.currentTime || 0);
    if (!track?.id || !(duration > 0) || position < 0 || (!force && !state.isPlaying)) return;
    let session = state.listenSession;
    if (!session || session.trackId !== track.id) {
      session = await beginVerifiedListenSession();
      if (!session) return;
    }
    if (session.invalidated || session.sending) return;
    const now = Date.now();
    if (!force && now - Number(session.lastSentAt || 0) < 9_000) return;
    session.sending = true;
    try {
      const response = await fetchWithTimeout("/api/community", {
        method: "POST", credentials: "same-origin", keepalive: true, headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ action: "listen-progress", sessionId: session.id, position, duration }),
      });
      const data = await response.json().catch(() => ({}));
      session.lastSentAt = Date.now();
      if (!response.ok) return;
      session.invalidated = data.invalidated === true;
      session.eligible = data.eligible === true;
      if (session.invalidated) {
        if (track.id === state.dailyKafTrack?.id) showToast("Avance détectée : relance la Kafmusique depuis le début pour valider la mission.", "error");
        return;
      }
      if (session.eligible && !session.recorded) {
        session.recorded = true;
        window.dispatchEvent(new CustomEvent("immigre:activity-refresh"));
      }
      if (Number(data.kafpointsAwarded || 0) > 0) {
        window.dispatchEvent(new CustomEvent("immigre:kafpoints-refresh"));
      }
      if (session.eligible && track.id === state.dailyKafTrack?.id) void claimDailyKafmusic(track, session.id);
    } catch {} finally {
      session.sending = false;
    }
  }

  function flushPendingListenRecords() {
    // Old local records were based only on the cursor position. They must never
    // be replayed now that rewards require a server-verified listening session.
    if (!state.pendingListenRecords.length) return Promise.resolve();
    state.pendingListenRecords = [];
    try { localStorage.removeItem("immigre-pending-listens"); } catch {}
    return Promise.resolve();
  }

  function playTrack(track, list = state.tracks, index = list.indexOf(track), options = {}) {
    if (!track?.srcUrl) return;
    const direction = options.direction || "next";
    if (state.currentTrack) animateTrackChange(direction);
    resetVerifiedListenSession();
    state.miniDismissed = false; state.switching = true; state.token += 1; state.currentTrack = track; state.contextList = list.length ? [...list] : [track]; state.contextIndex = index >= 0 ? index : Math.max(0, state.contextList.findIndex((item) => item.id === track.id));
    renderResumeSession();
    if (state.shuffle && !options.historyNavigation) recordShuffleTrack(track);
    clearWidgetStartTimer(); clearWidgetProgressTimer(); state.widgetStartAttempts = 0; state.widgetResetToken = -1; state.widgetStartedToken = -1;
    state.pendingResumePosition = Math.max(0, Number(options.resumeAt || 0));
    state.playRequested = true; state.buffering = true; state.isPlaying = false;
    recordRecentTrack(track);
    setProgress(0, 0);
    updatePlayerUi();
    // Choosing a track keeps the member where they are: the mini player shows it, the full player
    // only opens when they tap the mini player (or when a caller explicitly forces it).
    if (options.open === "force") openPlayer();
    if (state.androidNative && track.streamUrl) {
      startAndroidPlayback(track, state.contextList, state.contextIndex).catch((error) => {
        console.warn("Lecture Android impossible, retour au lecteur web", error);
        emitDiagnostic("audio:android-fallback", "Le lecteur Android a basculé vers le lecteur web", { trackId: track.id || "", message: error?.message || String(error) });
        state.androidNative = false;
        document.documentElement.classList.remove("app-android-native");
        $("#hubNativeBadge").hidden = true;
        startWebPlayback(track);
      });
      return;
    }
    startWebPlayback(track);
  }

  function startWebPlayback(track) {
    const audio = $("#hubAudio");
    if (track.streamUrl) {
      stopWidget(); state.nativeAudio = true; state.buffering = true;
      if (window.ImmigreAudio) {
        const token = state.token;
        audio.pause(); audio.autoplay = false; audio.dataset.hubToken = String(token);
        audio.volume = state.volume / 100; audio.muted = state.muted;
        const attached = window.ImmigreAudio.attach(audio, track, () => fallbackFromDirectAudio(token), () => requestNativePlay(audio, token));
        if (attached) requestNativePlay(audio, token);
        return;
      }
      if (useIosPlayback) {
        audio.pause();
        audio.autoplay = false;
        audio.dataset.hubToken = String(state.token);
        audio.src = new URL(track.streamUrl, location.href).href;
        audio.volume = state.volume / 100;
        audio.muted = state.muted;
        audio.load();
      } else {
        audio.pause(); audio.src = track.streamUrl; audio.volume = state.volume / 100; audio.muted = state.muted; audio.autoplay = true; audio.load();
      }
      requestNativePlay(audio, state.token);
      return;
    }
    stopWidget(); state.nativeAudio = false; state.buffering = true; window.ImmigreAudio?.detach(audio); audio.pause(); audio.removeAttribute("src"); audio.load(); state.switching = false; loadSoundCloudFallback(track);
  }

  function fallbackFromDirectAudio(token) {
    if (token !== state.token || !state.nativeAudio || !state.currentTrack?.srcUrl) return;
    const audio = $("#hubAudio");
    state.nativeAudio = false; state.switching = false; state.buffering = true;
    window.ImmigreAudio?.detach(audio);
    audio.pause(); audio.removeAttribute("src"); audio.load();
    emitDiagnostic("audio:direct-fallback", "Le flux direct a basculé vers SoundCloud", { trackId: state.currentTrack.id, platform: isAndroidApp ? "android" : useIosPlayback ? "ios" : "web" });
    loadSoundCloudFallback(state.currentTrack);
  }

  function requestNativePlay(audio, token) {
    if (useIosPlayback) {
      let retriedAfterAbort = false;
      const fail = () => {
        if (token !== state.token) return;
        state.playRequested = false;
        state.buffering = false;
        state.isPlaying = false;
        state.switching = false;
        updatePlayerUi();
        emitDiagnostic("audio:ios-start", "Le démarrage audio iOS a échoué", { trackId: state.currentTrack?.id || "" });
        showToast("Lecture bloquée, appuie sur lecture.");
      };
      const attempt = () => {
        if (token !== state.token || !state.playRequested) return;
        let promise;
        try { promise = audio.play(); } catch { fail(); return; }
        promise?.catch((error) => {
          if (token !== state.token || !state.playRequested) return;
          if (error?.name === "AbortError" && !retriedAfterAbort) {
            retriedAfterAbort = true;
            audio.addEventListener("canplay", attempt, { once: true });
            return;
          }
          fail();
        });
      };
      attempt();
      return;
    }
    let attempted = false; let attempts = 0;
    const attempt = () => {
      if (attempted || attempts >= 12 || token !== state.token || !state.playRequested) return;
      attempts += 1;
      attempted = true;
      const promise = audio.play();
      promise?.catch(() => {
        attempted = false;
        if (token !== state.token || !state.playRequested) return;
        window.setTimeout(() => {
          if (attempts >= 12) { state.playRequested = false; state.buffering = false; state.isPlaying = false; updatePlayerUi(); emitDiagnostic("audio:web-start", "Le démarrage audio web a échoué", { trackId: state.currentTrack?.id || "", attempts }); return; }
          attempt();
        }, 180);
      });
    };
    audio.addEventListener("canplay", attempt, { once: true });
    attempt();
  }

  function clearWidgetStartTimer() {
    if (!state.widgetStartTimer) return;
    window.clearTimeout(state.widgetStartTimer);
    state.widgetStartTimer = null;
  }

  function clearWidgetProgressTimer() {
    if (!state.widgetProgressTimer) return;
    window.clearInterval(state.widgetProgressTimer);
    state.widgetProgressTimer = null;
  }

  function startWidgetProgressWatcher(widget, token) {
    if (state.widgetProgressTimer || token !== state.token || state.widget !== widget) return;
    const readProgress = () => {
      if (token !== state.token || state.widget !== widget || !state.playRequested) {
        clearWidgetProgressTimer();
        return;
      }
      widget.getDuration((duration) => {
        if (token !== state.token || state.widget !== widget) return;
        const durationSeconds = Number(duration || 0) / 1000;
        if (durationSeconds > 0) state.widgetDuration = durationSeconds;
      });
      widget.getPosition((position) => {
        if (token !== state.token || state.widget !== widget) return;
        const positionMs = Number(position || 0);
        setProgress(positionMs / 1000, state.widgetDuration);
        if (positionMs > 100) confirmWidgetPlayback(widget, token);
        if (state.widgetDuration > 0 && positionMs >= state.widgetDuration * 1000 - 150) handleEnded();
      });
    };
    readProgress();
    state.widgetProgressTimer = window.setInterval(readProgress, 500);
  }

  function confirmWidgetPlayback(widget, token) {
    if (token !== state.token || state.widget !== widget || !state.playRequested) return;
    clearWidgetStartTimer();
    startWidgetProgressWatcher(widget, token);
    if (state.widgetStartedToken === token && state.isPlaying && !state.buffering) return;
    state.widgetStartAttempts = 0;
    state.widgetStartedToken = token;
    state.buffering = false;
    state.switching = false;
    state.isPlaying = true;
    updatePlayerUi();
    void beginVerifiedListenSession();
  }

  function requestWidgetPlayback(widget, token) {
    if (token !== state.token || state.widget !== widget || !state.playRequested) return;
    clearWidgetStartTimer();
    widget.play();
    state.widgetStartTimer = window.setTimeout(() => {
      if (token !== state.token || state.widget !== widget || !state.playRequested || state.isPlaying) return;
      let checked = false;
      const finishCheck = (position = 0) => {
        if (checked) return;
        checked = true;
        if (token !== state.token || state.widget !== widget || !state.playRequested || state.isPlaying) return;
        if (Number(position || 0) > 100) {
          confirmWidgetPlayback(widget, token);
          return;
        }
        if (state.widgetStartAttempts < 1) {
          state.widgetStartAttempts += 1;
          widget.seekTo(0);
          requestWidgetPlayback(widget, token);
          return;
        }
        if (state.widgetResetToken !== token) {
          state.widgetResetToken = token;
          state.widgetStartAttempts = 0;
          state.widgetStartedToken = -1;
          stopWidget();
          state.playRequested = true;
          state.buffering = true;
          state.switching = true;
          updatePlayerUi();
          loadSoundCloudFallback(state.currentTrack);
          return;
        }
        state.playRequested = false;
        state.buffering = false;
        state.switching = false;
        state.isPlaying = false;
        state.widgetStartedToken = -1;
        updatePlayerUi();
        emitDiagnostic("audio:widget-stalled", "Le lecteur SoundCloud est resté bloqué à zéro", { trackId: state.currentTrack?.id || "", attempts: state.widgetStartAttempts + 1 });
        showToast("Lecture bloquée, appuie sur lecture.");
      };
      const callbackTimer = window.setTimeout(() => finishCheck(0), 500);
      widget.getPosition((position) => {
        window.clearTimeout(callbackTimer);
        finishCheck(position);
      });
    }, 1800);
  }

  function loadSoundCloudFallback(track) {
    const previousFrame = $("#hubSoundCloud"); const frame = useIosPlayback ? previousFrame : previousFrame.cloneNode(false); const token = state.token;
    frame.hidden = false;
    if (!useIosPlayback) previousFrame.replaceWith(frame);
    frame.src = soundCloudPlayerUrl(track.srcUrl, true);
    if (!window.SC?.Widget) return;
    const widget = window.SC.Widget(frame); state.widget = widget;
    widget.bind(window.SC.Widget.Events.READY, () => { if (token !== state.token) return; state.widgetReady = true; widget.getDuration((duration) => { if (token === state.token) state.widgetDuration = Number(duration || 0) / 1000; }); widget.setVolume(state.muted ? 0 : state.volume); if (state.pendingResumePosition > 0) { widget.seekTo(state.pendingResumePosition * 1000); state.pendingResumePosition = 0; } if (state.playRequested) requestWidgetPlayback(widget, token); else { state.buffering = false; updatePlayerUi(); } });
    widget.bind(window.SC.Widget.Events.PLAY, () => { if (token !== state.token) return; state.playRequested = true; widget.setVolume(state.muted ? 0 : state.volume); confirmWidgetPlayback(widget, token); });
    widget.bind(window.SC.Widget.Events.PAUSE, () => { if (token !== state.token || state.switching || state.playRequested) return; clearWidgetStartTimer(); clearWidgetProgressTimer(); state.widgetStartedToken = -1; state.buffering = false; state.isPlaying = false; updatePlayerUi(); });
    widget.bind(window.SC.Widget.Events.FINISH, () => {
      if (token !== state.token || state.widgetStartedToken !== token) return;
      widget.getPosition(position => {
        if (token !== state.token || state.widget !== widget) return;
        const current = Math.max(state.currentTime, Number(position || 0) / 1000);
        if (state.widgetDuration > 0 && current < Math.max(0, state.widgetDuration - 1.5)) return;
        setProgress(current, state.widgetDuration);
        handleEnded();
      });
    });
    widget.bind(window.SC.Widget.Events.PLAY_PROGRESS, (event) => { if (token === state.token) { setProgress((event.currentPosition || 0) / 1000, state.widgetDuration); if (Number(event.currentPosition || 0) > 100) confirmWidgetPlayback(widget, token); } });
  }

  function pausePlayback() {
    if (state.androidNative && state.androidCurrentNativeId) { androidAudio.pause().catch(() => {}); return; }
    clearWidgetStartTimer();
    clearWidgetProgressTimer();
    state.playRequested = false;
    state.buffering = false;
    if (state.nativeAudio) $("#hubAudio").pause(); else state.widget?.pause();
    state.isPlaying = false;
    updatePlayerUi();
  }
  function seekPlayback(positionSeconds) {
    const duration = playbackDurationSeconds(state.currentDuration || state.androidDuration / 1000 || 0);
    const target = duration > 0 ? clamp(Number(positionSeconds || 0), 0, duration) : Math.max(0, Number(positionSeconds || 0));
    if (state.androidNative && state.androidCurrentNativeId) {
      androidAudio.seek({ position: Math.round(target * 1000) }).catch(() => {});
    } else if (state.nativeAudio) {
      const audio = $("#hubAudio");
      if (duration > 0) audio.currentTime = Math.min(target, duration);
    } else if (state.widget) {
      state.widget.seekTo(target * 1000);
    }
    setProgress(target, duration);
    syncAndroidSystemSession(true);
  }
  function togglePlayback() {
    if (!state.currentTrack) return state.tracks[0] && playTrack(state.tracks[0], state.tracks, 0, { open: false });
    nativeHaptic();
    if (state.androidNative && state.androidCurrentNativeId) { androidAudio.toggle().catch(() => showToast("Commande audio indisponible.")); return; }
    const wantsPause = state.isPlaying || (state.buffering && state.playRequested);
    state.playRequested = !wantsPause;
    state.buffering = state.playRequested;
    if (state.nativeAudio) {
      const audio = $("#hubAudio");
      if (useIosPlayback) {
        if (state.playRequested) {
          if (!audio.paused) audio.pause();
          requestNativePlay(audio, state.token);
        } else audio.pause();
      } else if (audio.paused) audio.play().catch(() => { state.playRequested = false; state.buffering = false; updatePlayerUi(); showToast("Lecture bloquée, réessaie."); });
      else audio.pause();
    }
    else if (state.widget) {
      if (wantsPause) { clearWidgetStartTimer(); clearWidgetProgressTimer(); state.widget.pause(); state.isPlaying = false; }
      else requestWidgetPlayback(state.widget, state.token);
    }
    updatePlayerUi();
  }

  function nextContextIndex() {
    if (!state.contextList.length) return -1;
    if (state.shuffle && state.contextList.length > 1) return takeShuffleIndex(state.contextList, state.currentTrack);
    const next = state.contextIndex + 1;
    if (next < state.contextList.length) return next;
    return state.repeat === "all" ? 0 : -1;
  }
  function playNext({ automatic = false } = {}) {
    if (!automatic) nativeHaptic();
    if (state.androidNative && state.androidCurrentNativeId && !state.shuffle) { androidAudio.next().catch(() => showToast("Aucun titre suivant.")); return; }
    if (state.queue.length) {
      const queued = state.queue.shift(); localStorage.setItem("immigre-app-hub-queue", JSON.stringify(state.queue)); renderQueue();
      const index = state.tracks.findIndex((item) => item.id === queued.id); return playTrack(queued, state.tracks, index, { open: !$("#hubPlayerScreen").hidden, direction: "next" });
    }
    if (state.shuffle && state.shuffleHistoryIndex < state.shuffleHistory.length - 1) {
      const historyTrack = moveShuffleHistory(1);
      const contextIndex = state.contextList.findIndex((item) => item.id === historyTrack?.id);
      return playTrack(historyTrack, state.contextList.length ? state.contextList : [historyTrack], contextIndex >= 0 ? contextIndex : 0, { open: !$("#hubPlayerScreen").hidden, direction: "next", historyNavigation: true });
    }
    const index = nextContextIndex();
    if (index < 0) { if (automatic) { state.isPlaying = false; state.playRequested = false; state.buffering = false; updatePlayerUi(); } return; }
    playTrack(state.contextList[index], state.contextList, index, { open: !$("#hubPlayerScreen").hidden, direction: "next" });
  }
  function playPrevious() {
    nativeHaptic();
    const audio = $("#hubAudio");
    const position = state.androidNative ? state.currentTime : state.nativeAudio ? audio.currentTime : state.currentTime;
    if (position > 5) { seekPlayback(0); return; }
    if (state.androidNative && state.androidCurrentNativeId && !state.shuffle) { androidAudio.previous().catch(() => showToast("Aucun titre précédent.")); return; }
    if (state.shuffle && state.shuffleHistoryIndex > 0) {
      const historyTrack = moveShuffleHistory(-1);
      const contextIndex = state.contextList.findIndex((item) => item.id === historyTrack?.id);
      return playTrack(historyTrack, state.contextList.length ? state.contextList : [historyTrack], contextIndex >= 0 ? contextIndex : 0, { open: true, direction: "previous", historyNavigation: true });
    }
    if (!state.contextList.length) return;
    const index = (state.contextIndex - 1 + state.contextList.length) % state.contextList.length;
    playTrack(state.contextList[index], state.contextList, index, { open: true, direction: "previous" });
  }
  function handleEnded() {
    if (state.androidNative) return;
    const token = state.token;
    if (state.repeat !== "one" && state.endedToken === token) return;
    if (state.repeat !== "one") state.endedToken = token;
    void syncVerifiedListen({ force: true });
    if (state.repeat === "one") { if (state.nativeAudio) { const audio = $("#hubAudio"); audio.currentTime = 0; audio.play().catch(() => {}); } else if (state.widget) { state.isPlaying = false; state.buffering = true; state.playRequested = true; state.widget.seekTo(0); requestWidgetPlayback(state.widget, state.token); } return; }
    if (state.nativeAudio) {
      playNext({ automatic: true });
      return;
    }
    window.clearTimeout(handleEnded.timer);
    // Avoid reloading an iOS SoundCloud fallback from inside its FINISH event.
    handleEnded.timer = window.setTimeout(() => {
      if (token === state.token) playNext({ automatic: true });
    }, 120);
  }

  function recoverBackgroundCompletion() {
    const audio = $("#hubAudio");
    if (!audio || !state.nativeAudio || state.androidNative) return;
    const sourceIsCurrent = !useIosPlayback || Number(audio.dataset.hubToken || -1) === state.token;
    const duration = Number(audio.duration || state.currentDuration || 0);
    if (!sourceIsCurrent || !(duration > 0)) return;
    setProgress(Number(audio.currentTime || 0), duration);
    if (audio.ended || audio.currentTime >= duration - 0.75) handleEnded();
  }

  function reducedMotion() {
    return document.documentElement.classList.contains("app-reduced-motion") || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function captureArtworkTransition(event) {
    if (reducedMotion() || !runtimeEnabled("polishV2")) return;
    const trigger = event.target.closest?.('[data-hub-play],[data-hub-discovery-play],[data-hub-resume],[data-hub-play-playlist-track],[data-hub-play-playlist],#hubDailyKafmusicPlay,#hubFeaturedTrack,#hubMiniOpen');
    if (!trigger) return;
    nativeHaptic("MEDIUM");
    const image = trigger.querySelector("img") || trigger.closest("article,section")?.querySelector("img");
    if (!image) return;
    const rect = image.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    state.artworkTransition = { image, src: image.currentSrc || image.src, rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height }, capturedAt: Date.now() };
  }

  // La pochette vole du mini-lecteur au plein écran (et retour). Elle suit en direct la position de la vraie pochette,
  // qui glisse elle aussi : pas de saut à l'arrivée. Elle passe la main à la vraie en fondu, et en mode vinyle
  // son étiquette s'arrondit pendant le vol pour devenir le disque.
  function animateArtworkFlight(from, to, src, targetImage, sourceImage) {
    if (reducedMotion() || !src || !from?.width || !to?.width) return;
    animateArtworkFlight.cancel?.();
    const frame = (image) => image?.closest(".hub-player-art,.hub-mini-art") || image;
    const toVinyl = Boolean(targetImage?.closest(".hub-player-screen.is-vinyl"));
    const fromVinyl = Boolean(sourceImage?.closest(".hub-player-screen.is-vinyl"));
    // En vinyle, la pochette est l'étiquette du disque : 64 % du disque, au centre (voir player-v3.css).
    const labelBox = (box) => ({ left: box.left + box.width * .18, top: box.top + box.height * .18, width: box.width * .64, height: box.height * .64 });
    if (fromVinyl) from = labelBox(frame(sourceImage).getBoundingClientRect());
    const clone = document.createElement("img");
    clone.className = "hub-artwork-flight";
    clone.src = src;
    clone.alt = "";
    Object.assign(clone.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`, transformOrigin: "0 0" });
    const corner = (image) => image ? parseFloat(getComputedStyle(frame(image)).borderTopLeftRadius) || parseFloat(getComputedStyle(image).borderTopLeftRadius) || 0 : 10;
    const startRadius = fromVinyl ? 50 : corner(sourceImage) / from.width * 100;
    const endRadius = toVinyl ? 50 : corner(targetImage) / to.width * 100;
    const handoff = frame(targetImage);
    const duration = 380;
    let raf = 0, cancelled = false;
    const startedAt = Date.now();
    const cleanup = () => {
      cancelAnimationFrame(raf);
      clone.remove();
      handoff?.style.removeProperty("opacity");
      if (animateArtworkFlight.cancel === cancel) animateArtworkFlight.cancel = null;
    };
    const cancel = () => { cancelled = true; cleanup(); };
    animateArtworkFlight.cancel = cancel;
    const ease = (t) => 1 - (1 - t) ** 3;
    const start = () => {
      if (cancelled || Date.now() - startedAt > 200) return cleanup();
      document.body.append(clone);
      const began = performance.now();
      const step = (now) => {
        if (cancelled) return;
        const t = Math.min(1, (now - began) / duration);
        const e = ease(t);
        // La cible bouge (glissement du lecteur, pochette qui grandit) : on la relit à chaque image.
        const live = targetImage?.isConnected ? (toVinyl ? labelBox(frame(targetImage).getBoundingClientRect()) : targetImage.getBoundingClientRect()) : null;
        const target = live?.width ? live : to;
        const x = from.left + (target.left - from.left) * e;
        const y = from.top + (target.top - from.top) * e;
        const sx = (from.width + (target.width - from.width) * e) / from.width;
        const sy = (from.height + (target.height - from.height) * e) / from.height;
        clone.style.transform = `translate3d(${x - from.left}px,${y - from.top}px,0) scale(${sx},${sy})`;
        clone.style.borderRadius = `${startRadius + (endRadius - startRadius) * e}%`;
        // Dernier tiers : la vraie pochette apparaît sous le clone qui s'efface.
        const fade = Math.max(0, (t - .62) / .38);
        clone.style.opacity = String(1 - fade);
        if (handoff) handoff.style.opacity = String(fade);
        if (t < 1) raf = requestAnimationFrame(step); else cleanup();
      };
      if (handoff) handoff.style.opacity = "0";
      raf = requestAnimationFrame(step);
    };
    if (clone.complete && clone.naturalWidth) start();
    else if (clone.decode) clone.decode().then(start, cleanup);
    else cleanup();
  }

  function animateArtworkIntoPlayer() {
    const transition = state.artworkTransition;
    state.artworkTransition = null;
    if (!transition || Date.now() - transition.capturedAt > 1600) return;
    const targetImage = $("#hubPlayerArtwork");
    const target = targetImage?.getBoundingClientRect();
    if (target?.width) animateArtworkFlight(transition.rect, target, transition.src, targetImage, transition.image);
  }

  function openPlayer() {
    if (!state.currentTrack) return;
    animateArtworkFlight.cancel?.();
    const player = $("#hubPlayerScreen");
    window.clearTimeout(closePlayer.timer);
    state.miniDismissed = false;
    state.miniShortcutDismissed = false;
    localStorage.removeItem("immigre-mini-shortcut-dismissed");
    player.hidden = false;
    player.classList.remove("is-closing");
    document.body.classList.add("hub-player-open");
    requestAnimationFrame(() => {
      player.classList.add("is-visible");
      requestAnimationFrame(animateArtworkIntoPlayer);
    });
    syncMiniPlayerVisibility();
  }
  function closePlayer() {
    const player = $("#hubPlayerScreen");
    if (player.hidden || player.classList.contains("is-closing")) return;
    animateArtworkFlight.cancel?.();
    const finish = () => {
      player.hidden = true;
      player.classList.remove("is-visible", "is-closing", "is-dragging");
      player.style.removeProperty("--hub-player-drag");
      $("#hubPlayerArt").style.removeProperty("--hub-art-drag");
      document.body.classList.remove("hub-player-open");
      syncMiniPlayerVisibility();
    };
    const from = $("#hubPlayerArtwork")?.getBoundingClientRect();
    updateMiniPlayerPosition();
    const targetImage = $("#hubMiniArtwork");
    const to = targetImage?.getBoundingClientRect();
    if (from?.width && to?.width && !$("#hubMiniPlayer").hidden) animateArtworkFlight(from, to, $("#hubPlayerArtwork")?.currentSrc || $("#hubPlayerArtwork")?.src, targetImage, $("#hubPlayerArtwork"));
    if (!isAppPlayer || reducedMotion()) return finish();
    player.classList.remove("is-visible", "is-dragging");
    player.classList.add("is-closing");
    closePlayer.timer = window.setTimeout(finish, 260);
  }
  function syncMiniPlayerVisibility() {
    const hasTrack = Boolean(state.currentTrack); const onSocial = state.activeView === "feed"; const mini = $("#hubMiniPlayer"); const shortcut = $("#hubSocialMusicShortcut");
    mini.hidden = !hasTrack || onSocial || state.miniDismissed; shortcut.hidden = !hasTrack || state.miniShortcutDismissed || (!onSocial && !state.miniDismissed);
    document.body.classList.toggle("hub-has-player", !mini.hidden);
    requestAnimationFrame(updateMiniPlayerPosition);
  }

  function updateMiniPlayerPosition() {
    const nav = $(".app-bottom-nav");
    if (!nav) return;
    const rect = nav.getBoundingClientRect();
    if (rect.height < 1 || getComputedStyle(nav).display === "none") return;
    const clearance = Math.max(0, window.innerHeight - rect.top) + 4;
    document.documentElement.style.setProperty("--hub-nav-clearance", `${Math.ceil(clearance)}px`);
  }

  function observeBottomNavigation() {
    const nav = $(".app-bottom-nav");
    if (!nav) return;
    if (typeof ResizeObserver === "function") new ResizeObserver(updateMiniPlayerPosition).observe(nav);
    window.addEventListener("resize", updateMiniPlayerPosition, { passive: true });
    window.visualViewport?.addEventListener("resize", updateMiniPlayerPosition, { passive: true });
    updateMiniPlayerPosition();
  }
  function applyVolume(value) { state.volume = clamp(Number(value), 0, 100); state.muted = state.volume === 0; const audio = $("#hubAudio"); audio.volume = state.volume / 100; audio.muted = state.muted; state.widget?.setVolume(state.muted ? 0 : state.volume); if (state.androidNative && state.androidCurrentNativeId) androidAudio.setVolume({ volume: state.muted ? 0 : 1 }).catch(() => {}); localStorage.setItem("immigre-app-volume", state.volume); localStorage.setItem("immigre-app-muted", state.muted); updatePlayerUi(); }
  function toggleMute() { state.muted = !state.muted; $("#hubAudio").muted = state.muted; state.widget?.setVolume(state.muted ? 0 : state.volume); if (state.androidNative && state.androidCurrentNativeId) androidAudio.setVolume({ volume: state.muted ? 0 : 1 }).catch(() => {}); localStorage.setItem("immigre-app-muted", state.muted); updatePlayerUi(); }

  function bindNativeAudio() {
    const audio = $("#hubAudio");
    const isCurrentSource = () => !useIosPlayback || Number(audio.dataset.hubToken || -1) === state.token;
    const setBuffering = (value) => {
      if (!state.nativeAudio || !isCurrentSource() || state.buffering === value) return;
      state.buffering = value;
      updatePlayerUi();
    };
    audio.addEventListener("loadstart", () => { if (state.nativeAudio && isCurrentSource() && state.playRequested) setBuffering(true); });
    audio.addEventListener("waiting", () => { if (state.nativeAudio && isCurrentSource() && state.playRequested) setBuffering(true); });
    audio.addEventListener("stalled", () => { if (state.nativeAudio && isCurrentSource() && state.playRequested) setBuffering(true); });
    audio.addEventListener("canplay", () => { if (state.nativeAudio && isCurrentSource()) setBuffering(false); });
    audio.addEventListener("play", () => { if (!state.nativeAudio || !isCurrentSource()) return; state.playRequested = true; state.buffering = true; updatePlayerUi(); });
    audio.addEventListener("playing", () => { if (!state.nativeAudio || !isCurrentSource()) return; state.buffering = false; state.isPlaying = true; state.playRequested = true; state.switching = false; updatePlayerUi(); void beginVerifiedListenSession(); });
    audio.addEventListener("pause", () => { if (!state.nativeAudio || !isCurrentSource() || state.switching) return; state.buffering = false; state.isPlaying = false; state.playRequested = false; updatePlayerUi(); });
    audio.addEventListener("timeupdate", () => { if (state.nativeAudio && isCurrentSource()) setProgress(audio.currentTime, audio.duration); });
    audio.addEventListener("loadedmetadata", () => {
      if (!state.nativeAudio || !isCurrentSource()) return;
      const duration = playbackDurationSeconds(audio.duration);
      if (state.pendingResumePosition > 0 && duration > 0) {
        audio.currentTime = Math.min(state.pendingResumePosition, Math.max(0, duration - 2));
        state.pendingResumePosition = 0;
      }
      setProgress(audio.currentTime, duration);
    });
    audio.addEventListener("ended", () => { if (state.nativeAudio && isCurrentSource()) handleEnded(); });
    audio.addEventListener("error", () => {
      if (!state.nativeAudio || !isCurrentSource() || !state.currentTrack?.srcUrl) return;
      fallbackFromDirectAudio(state.token);
    });
  }

  function setupMediaSession() {
    if (!navigator.mediaSession?.setActionHandler) return;
    const handlers = {
      play: () => togglePlayback(), pause: () => pausePlayback(), nexttrack: () => playNext(), previoustrack: () => playPrevious(),
      seekbackward: (details) => seekPlayback(state.currentTime - Number(details?.seekOffset || 10)),
      seekforward: (details) => seekPlayback(state.currentTime + Number(details?.seekOffset || 10)),
      seekto: (details) => seekPlayback(Number(details?.seekTime || 0)),
    };
    Object.entries(handlers).forEach(([action, handler]) => { try { navigator.mediaSession.setActionHandler(action, handler); } catch {} });
  }

  async function loadRadioQueue() {
    const container = $("#hubRadioQueue");
    try {
      const response = await fetchWithTimeout("/api/radio-queue", { cache: "no-store" }); const data = await response.json(); const queue = Array.isArray(data.queue) ? data.queue : [];
      container.innerHTML = queue.length ? queue.map((item) => `<button type="button" data-hub-radio-url="${escapeHtml(item.url)}"><strong>${escapeHtml(item.title || "Demande Twitch")}</strong><small>${escapeHtml(item.pseudo || "Anonyme")}</small></button>`).join("") : `<small>Aucune demande en attente.</small>`;
      $$('[data-hub-radio-url]').forEach((button) => button.addEventListener("click", () => playRadioRequest(queue.find((item) => item.url === button.dataset.hubRadioUrl))));
    } catch { container.innerHTML = `<small>La file est momentanément indisponible.</small>`; }
  }

  function playRadioRequest(item) {
    if (!item?.url) return;
    const youtube = item.url.match(/(?:youtu\.be\/|[?&]v=|embed\/)([\w-]{11})/);
    if (youtube) {
      pausePlayback();
      const card = $("#hubRadioQueue").closest(".hub-radio-card");
      $(".hub-queue-embed", card)?.remove();
      const frame = document.createElement("iframe"); frame.className = "hub-queue-embed"; frame.title = item.title || "Twitch Queue"; frame.allow = "autoplay; encrypted-media; picture-in-picture"; frame.src = `https://www.youtube.com/embed/${youtube[1]}?autoplay=1&playsinline=1`; card.insertBefore(frame, $("#hubRadioQueue")); return;
    }
    playTrack({ id: `radio-${item.url}`, title: item.title || "Demande Twitch", account: item.pseudo || "Twitch Queue", artwork: fallbackArtwork, srcUrl: item.url }, [], 0, { open: true });
  }

  async function loadData() {
    if (state.dataRequest) return state.dataRequest;
    const startedAt = performance.now();
    const cached = readObject(catalogCacheStorageKey, {});
    if (!state.tracks.length && cached.tracks?.length) {
      state.tracks = cached.tracks;
      state.products = cached.products?.length ? cached.products : fallbackProducts;
      state.dataFingerprint = JSON.stringify([state.tracks, state.products]);
      restoreShuffleHistory();
      renderHome(); renderRecentActivity(); renderMusic(); renderAlbums(); renderCommunityPlaylistDetail(); renderStore(); renderCart();
      window.dispatchEvent(new CustomEvent("immigre:catalog-cache", { detail: { updatedAt: cached.updatedAt || "" } }));
    }
    state.dataRequest = (async () => { const [tracksResult, productsResult] = await Promise.allSettled([
      fetchWithTimeout("/api/tracks", { cache: "no-store" }).then((response) => response.ok ? response.json() : Promise.reject()),
      fetchWithTimeout("/api/products", { cache: "no-store" }).then((response) => response.ok ? response.json() : Promise.reject()),
    ]);
    const tracks = tracksResult.status === "fulfilled" && tracksResult.value.tracks?.length ? tracksResult.value.tracks : cached.tracks?.length ? cached.tracks : fallbackTracks;
    const products = productsResult.status === "fulfilled" && productsResult.value.products?.length ? productsResult.value.products : cached.products?.length ? cached.products : fallbackProducts;
    if (tracksResult.status === "fulfilled" || productsResult.status === "fulfilled") {
      try { localStorage.setItem(catalogCacheStorageKey, JSON.stringify({ tracks, products, updatedAt: new Date().toISOString() })); } catch {}
    } else {
      emitDiagnostic("catalog:offline-fallback", "Catalogue servi depuis le cache local", { cached: Boolean(cached.tracks?.length), tracks: tracks.length });
    }
    const fingerprint = JSON.stringify([tracks, products]);
    if (fingerprint !== state.dataFingerprint) {
      state.tracks = tracks;
      state.products = products;
      state.dataFingerprint = fingerprint;
      restoreShuffleHistory();
      renderHome(); renderRecentActivity(); renderMusic(); renderAlbums(); renderCommunityPlaylistDetail(); renderStore(); renderCart();
    }
    })().finally(() => { window.ImmigreRuntime?.measure?.("Chargement du catalogue", startedAt, { screen: state.activeView }); state.dataRequest = null; });
    return state.dataRequest;
  }

  async function submitContact(event) {
    event.preventDefault(); const form = event.currentTarget; const button = $("button[type='submit']", form); const result = $("#hubContactResult"); button.disabled = true; button.textContent = "Envoi en cours..."; result.hidden = true;
    try { const response = await fetchWithTimeout(form.action, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } }); if (!response.ok) throw new Error(); form.reset(); result.textContent = "Message envoyé à Immigré Production."; result.hidden = false; }
    catch { result.textContent = "Envoi impossible. Réessaie dans un instant."; result.hidden = false; }
    finally { button.disabled = false; button.textContent = "Envoyer le message"; }
  }

  function closeMore() { $("#hubMoreSheet").hidden = true; }

  function setMusicSpace(space = "music") {
    const nextSpace = space === "clips" ? "clips" : "music";
    state.musicSpace = nextSpace;
    $$('[data-hub-music-space]').forEach((button) => {
      const active = button.dataset.hubMusicSpace === nextSpace;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
    $$('[data-hub-music-panel]').forEach((panel) => {
      const active = panel.dataset.hubMusicPanel === nextSpace;
      panel.hidden = !active;
      panel.classList.toggle("is-active", active);
    });
    $("#hubMusicViewTitle").textContent = nextSpace === "clips" ? "Klips" : "Musique";
    $("#hubMusicViewKicker").textContent = nextSpace === "clips" ? "Immigré Production" : "Catalogue";
    $("#hubRandomTrack").hidden = nextSpace === "clips";
    if (nextSpace !== "clips") pauseAllHubKlips();
  }

  function setMusicCatalogTab(tab = "tracks") {
    const nextTab = ["tracks", "albums", "radio"].includes(tab) ? tab : "tracks";
    state.musicCatalogTab = nextTab;
    $$('[data-hub-music-tab]').forEach((button) => button.classList.toggle("is-active", button.dataset.hubMusicTab === nextTab));
    $("#hubTrackGrid").hidden = nextTab !== "tracks";
    $("#hubQueuePanel").hidden = nextTab !== "tracks";
    $("#hubAlbumGrid").hidden = nextTab !== "albums";
    $("#hubRadioGrid").hidden = nextTab !== "radio";
    $("#hubCommunityPlaylists").hidden = nextTab === "radio";
    $("#hubMusicSearch").closest("label").hidden = nextTab === "radio";
    const discovery = $("#hubMusicDiscovery");
    if (discovery) discovery.hidden = nextTab !== "tracks";
    if (nextTab === "radio") loadRadioQueue();
  }

  function bindMusicSpaceSwipe() {
    const view = $("#hubMusicView");
    if (!view) return;
    let startX = 0;
    let startY = 0;
    let tracking = false;
    view.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (event.target.closest("button,input,label,video,iframe,a")) return;
      startX = event.clientX;
      startY = event.clientY;
      tracking = true;
    });
    view.addEventListener("pointercancel", () => { tracking = false; });
    view.addEventListener("pointerup", (event) => {
      if (!tracking) return;
      tracking = false;
      const deltaX = event.clientX - startX;
      const deltaY = event.clientY - startY;
      if (Math.abs(deltaX) < 58 || Math.abs(deltaX) < Math.abs(deltaY) * 1.35) return;
      if (deltaX < 0 && state.musicSpace === "music") setMusicSpace("clips");
      if (deltaX > 0 && state.musicSpace === "clips") setMusicSpace("music");
    });
  }

  function onViewChange(view) {
    state.activeView = view; document.body.dataset.appScreen = view; document.body.dataset.immigreUniverse = runtimeEnabled("universeThemes") && ["music", "games", "feed", "live", "profile", "passport"].includes(view) ? view : "home"; closeMore(); closeHomeCustomize();
    placeDailyKafmusic(view);
    if (view !== "music" || state.musicSpace !== "clips") pauseAllHubKlips();
    if (view === "music" && !state.communityLoaded) loadCommunityPlaylists();
    if (view === "live") loadRecentActivity({ force: true });
    if (view === "cart") renderCart();
    syncMiniPlayerVisibility();
  }

  // Mode vinyle : on attrape le disque comme sur une platine. La main posée arrête la musique, tourner le disque
  // avance ou recule dans le titre (un tour = 6 s, la vitesse de sa rotation), avec un bruit de scratch qui suit la main.
  function bindVinylScratch() {
    const screen = $("#hubPlayerScreen"); const art = $("#hubPlayerArt"); const disc = $("#hubPlayerArtwork");
    if (!screen || !art || !disc) return;
    // The disc spins once every 6 s; under the hand one turn moves 12 s of music, so a small back and forth
    // is enough to scratch.
    const spinSeconds = 6;
    const secondsPerTurn = 12;
    // A quick downward flick is the swipe that closes the player; holding or turning the disc is a scratch.
    const decideAfterMs = 140;
    let pending = null;
    let drag = null;
    let frame = 0;
    let muted = false;
    const centre = () => { const box = art.getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; };
    const angleAt = (x, y, point) => Math.atan2(y - point.y, x - point.x);
    const discAngle = () => { try { const matrix = new DOMMatrixReadOnly(getComputedStyle(disc).transform); return Math.atan2(matrix.b, matrix.a); } catch { return 0; } };
    const limit = (seconds) => drag.duration > 0 ? clamp(seconds, 0, drag.duration) : Math.max(0, seconds);
    // Real deck (vinyl-scratch.js): while the hand holds the disc, the normal player is silent and the decoded
    // sound plays at the hand's speed and direction. If that piece of the song isn't ready yet, the music just
    // keeps playing and jumps to where the hand left the disc on release.
    const scratch = () => window.ImmigreScratch;
    const muteMain = (silent) => {
      muted = silent;
      if (state.androidNative && state.androidCurrentNativeId) androidAudio.setVolume({ volume: silent || state.muted ? 0 : 1 }).catch(() => {});
      else if (state.nativeAudio) { const audio = $("#hubAudio"); if (audio) audio.muted = silent || state.muted; }
      else state.widget?.setVolume(silent || state.muted ? 0 : state.volume);
    };
    const handOffset = () => drag.turned / (Math.PI * 2) * secondsPerTurn;
    const durationNow = () => playbackDurationSeconds(state.currentDuration || state.androidDuration / 1000 || 0);
    const warmNow = () => {
      if (drag || document.visibilityState !== "visible" || screen.hidden || !screen.classList.contains("is-vinyl") || !state.currentTrack) return;
      void scratch()?.warm(state.currentTrack, Number(state.currentTime || 0), durationNow());
    };
    setInterval(warmNow, 2000);
    screen.addEventListener("click", (event) => {
      if (!screen.classList.contains("is-vinyl") && !event.target.closest(".hub-vinyl-toggle")) return;
      scratch()?.unlock();
      setTimeout(warmNow, 60);
    });
    const paint = () => {
      frame = 0;
      if (!drag) return;
      disc.style.transform = `rotate(${drag.rotation + drag.turned}rad)`;
      const current = drag.deck ? limit(drag.deck.position()) : limit(Number(state.currentTime || 0) + handOffset());
      const ratio = drag.duration > 0 ? current / drag.duration : 0;
      const seek = $("#hubPlayerSeek");
      if (seek) { seek.value = Math.round(ratio * 1000); seek.style.setProperty("--hub-progress", `${ratio * 100}%`); }
      const elapsed = $("#hubPlayerElapsed");
      if (elapsed) elapsed.textContent = formatTime(current);
    };
    const beginScratch = () => {
      if (!pending) return;
      const { id, x, y } = pending;
      clearTimeout(pending.timer);
      pending = null;
      state.cancelPlayerSwipe?.();
      const point = centre();
      const duration = durationNow();
      const base = Number(state.currentTime || 0);
      const deck = scratch()?.start(state.currentTrack, base, state.muted ? 0 : state.volume / 100) || null;
      drag = { id, point, last: angleAt(x, y, point), rotation: discAngle(), turned: 0, duration, base, deck };
      try { art.setPointerCapture(id); } catch {}
      disc.style.transform = `rotate(${drag.rotation}rad)`;
      screen.classList.add("is-scratching");
      if (deck) muteMain(true);
      nativeHaptic();
    };
    art.addEventListener("pointerdown", (event) => {
      if (!screen.classList.contains("is-vinyl") || !state.currentTrack || event.button > 0 || drag || pending) return;
      event.preventDefault();
      scratch()?.unlock();
      pending = { id: event.pointerId, x: event.clientX, y: event.clientY, at: performance.now() };
      pending.timer = setTimeout(beginScratch, decideAfterMs);
    });
    art.addEventListener("pointermove", (event) => {
      if (pending && event.pointerId === pending.id) {
        const dx = event.clientX - pending.x; const dy = event.clientY - pending.y;
        if (Math.hypot(dx, dy) < 7) return;
        if (dy > 0 && dy > Math.abs(dx) * 1.3 && performance.now() - pending.at < decideAfterMs) {
          clearTimeout(pending.timer);
          pending = null;
          return;
        }
        beginScratch();
      }
      if (!drag || event.pointerId !== drag.id) return;
      const angle = angleAt(event.clientX, event.clientY, drag.point);
      let delta = angle - drag.last;
      if (delta > Math.PI) delta -= Math.PI * 2;
      if (delta < -Math.PI) delta += Math.PI * 2;
      drag.last = angle;
      drag.turned += delta;
      if (drag.deck) drag.deck.setTarget(limit(drag.base + handOffset()));
      if (!frame) frame = requestAnimationFrame(paint);
    });
    // Ends the scratch however it ends (finger up, gesture taken by the system, app sent to the background):
    // the normal player is never left silent.
    const finish = () => {
      if (pending) { clearTimeout(pending.timer); pending = null; }
      if (!drag) { if (muted) muteMain(false); return; }
      const { turned, rotation, deck } = drag;
      const target = deck ? limit(deck.stop()) : limit(Number(state.currentTime || 0) + handOffset());
      drag = null;
      cancelAnimationFrame(frame); frame = 0;
      screen.classList.remove("is-scratching");
      // Le disque repart de l'angle où la main l'a laissé.
      const degrees = (((rotation + turned) * 180 / Math.PI) % 360 + 360) % 360;
      disc.style.removeProperty("transform");
      disc.style.animationDelay = `${-degrees / 360 * spinSeconds}s`;
      if (deck || Math.abs(turned) > .02) seekPlayback(target);
      if (muted) muteMain(false);
    };
    const release = (event) => {
      if (pending && event.pointerId === pending.id) { clearTimeout(pending.timer); pending = null; return; }
      if (drag && event.pointerId === drag.id) finish();
    };
    art.addEventListener("pointerup", release);
    art.addEventListener("pointercancel", release);
    art.addEventListener("lostpointercapture", release);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState !== "visible") finish(); });
    window.addEventListener("pagehide", finish);
  }

  function bindSwipe() {
    const screen = $("#hubPlayerScreen"); const art = $("#hubPlayerArt");
    let startX = 0; let startY = 0; let currentX = 0; let currentY = 0; let tracking = false; let trackingArea = ""; let dragFrame = 0; let pointerId = null; let suppressGestureClick = false;
    const paintDrag = () => {
      dragFrame = 0;
      if (!tracking || !isAppPlayer) return;
      const dx = currentX - startX; const dy = currentY - startY;
      if (dy > 0 && Math.abs(dy) > Math.abs(dx) + 8) {
        screen.classList.add("is-dragging");
        screen.style.setProperty("--hub-player-drag", `${Math.min(dy, 220)}px`);
        art.style.removeProperty("--hub-art-drag");
      } else if (trackingArea === "art" && Math.abs(dx) > Math.abs(dy) + 8) {
        art.style.setProperty("--hub-art-drag", `${Math.max(-72, Math.min(72, dx * .42))}px`);
      }
    };
    const reset = () => {
      tracking = false;
      pointerId = null;
      cancelAnimationFrame(dragFrame);
      dragFrame = 0;
      screen.classList.remove("is-dragging");
      screen.style.removeProperty("--hub-player-drag");
      art.style.removeProperty("--hub-art-drag");
    };
    // The vinyl takes over the gesture once it becomes a scratch.
    state.cancelPlayerSwipe = reset;
    screen.addEventListener("pointerdown", (event) => {
      if (screen.hidden || tracking || !isAppPlayer) return;
      pointerId = event.pointerId;
      startX = currentX = event.clientX; startY = currentY = event.clientY; trackingArea = art.contains(event.target) ? "art" : "player"; tracking = true;
    });
    window.addEventListener("pointermove", (event) => {
      if (!tracking || event.pointerId !== pointerId || !isAppPlayer) return;
      currentX = event.clientX; currentY = event.clientY;
      if (!dragFrame) dragFrame = requestAnimationFrame(paintDrag);
    });
    window.addEventListener("pointerup", (event) => {
      if (!tracking || event.pointerId !== pointerId) return;
      const dx = event.clientX - startX; const dy = event.clientY - startY;
      reset();
      if (dy > 95 && Math.abs(dy) > Math.abs(dx)) {
        suppressGestureClick = true;
        setTimeout(() => { suppressGestureClick = false; }, 0);
        return closePlayer();
      }
      if (trackingArea === "art" && Math.abs(dx) > 78 && Math.abs(dx) > Math.abs(dy)) {
        suppressGestureClick = true;
        setTimeout(() => { suppressGestureClick = false; }, 0);
        return dx < 0 ? playNext() : playPrevious();
      }
    });
    window.addEventListener("pointercancel", (event) => { if (event.pointerId === pointerId) reset(); });
    screen.addEventListener("click", (event) => {
      if (!suppressGestureClick) return;
      event.preventDefault();
      event.stopPropagation();
      suppressGestureClick = false;
    }, true);
  }

  function showContentUpdate(config) {
    if (!config?.contentVersion) return;
    const version = String(config.contentVersion);
    const key = `immigre-app-content-update-${version}`;
    // Quelqu'un qui a déjà utilisé l'app (ancienne fenêtre vue, compte mémorisé, programme suivi) n'est pas une nouvelle installation.
    // Le marqueur est posé avant tout retour anticipé : sinon les anciens utilisateurs passaient pour des nouveaux et rataient la fenêtre.
    const knownDevice = localStorage.getItem("immigre-app-launched") === "1"
      || Object.keys(localStorage).some((name) => name.startsWith("immigre-app-content-update-") && name !== key)
      || Boolean(localStorage.getItem("immigre-v2-identity") || localStorage.getItem("immigre-daily-rhythm-v1"));
    if (knownDevice) localStorage.setItem("immigre-app-launched", "1");
    if (localStorage.getItem(key) === "1") return;
    if (version === "2.0.0-official.1" && new URLSearchParams(window.location.search).get("patch-notes") === "v2") {
      localStorage.setItem(key, "1");
      return;
    }
    localStorage.setItem("immigre-app-launched", "1");
    if (!knownDevice) { localStorage.setItem(key, "1"); return; }
    // Le Kafmonde sur téléphone (3.1) : qui n'a jamais vu la fenêtre de la V3 (APK pas mis à jour depuis) la voit
    // d'abord, puis celle du Kafmonde s'enchaîne. Les autres n'ont que celle du Kafmonde.
    if (version.startsWith("3.1") && window.ImmigreKafmondeWelcome) {
      localStorage.setItem(key, "1");
      document.body.classList.remove("app-intro-welcome-open");
      const v3Key = "immigre-app-content-update-3.0.0-welcome";
      const kafmonde = () => window.ImmigreKafmondeWelcome.open(config);
      if (localStorage.getItem(v3Key) !== "1" && window.ImmigreV3Welcome) {
        localStorage.setItem(v3Key, "1");
        window.ImmigreV3Welcome.open({}, () => setTimeout(kafmonde, 250));
      } else kafmonde();
      return;
    }
    if (version.startsWith("3") && window.ImmigreV3Welcome) {
      localStorage.setItem(key, "1");
      document.body.classList.remove("app-intro-welcome-open");
      window.ImmigreV3Welcome.open(config);
      return;
    }
    $("#hubUpgradeVersion").textContent = `MISE À JOUR ${config.contentLabel || version}`;
    $("#hubUpgradeTitle").textContent = config.contentTitle || "Immigré App évolue";
    $("#hubUpgradeMessage").textContent = config.contentMessage || "Les nouveautés sont déjà installées.";
    const image = $("#hubUpgradeImage");
    if (image) {
      image.src = assetUrl(config.contentImage || "/assets/logos/immigre-production-logo.png");
      image.alt = String(config.contentImageAlt || "");
      image.classList.toggle("hub-upgrade-celebration", Boolean(config.contentImage));
    }
    const notes = Array.isArray(config.contentNotes) ? config.contentNotes.filter(Boolean) : [];
    const noteList = $("#hubUpgradeNotes");
    noteList.replaceChildren(...notes.map((note) => {
      const item = document.createElement("li");
      item.textContent = String(note);
      return item;
    }));
    document.body.classList.remove("app-intro-welcome-open");
    document.body.classList.add("hub-upgrade-open");
    document.documentElement.dataset.launchPromptShown = "1";
    $("#hubUpgrade").hidden = false;
    $("#hubUpgradeClose").textContent = config.contentActionLabel || "Découvrir la mise à jour";
    $("#hubUpgradeClose").onclick = () => {
      localStorage.setItem(key, "1");
      $("#hubUpgrade").hidden = true;
      document.body.classList.remove("hub-upgrade-open");
      if (config.contentVersion === "2.0.0-official.1") {
        window.dispatchEvent(new CustomEvent("immigre:open-version-history"));
        return;
      }
      if (!version.startsWith("4.")) socialView("home");
    };
  }

  async function currentAndroidVersionCode() {
    try {
      const version = await androidUpdater?.getVersion?.();
      if (Number(version?.versionCode) > 0) return Number(version.versionCode);
    } catch {}
    try {
      const capabilities = await androidAudioBridge?.getCapabilities?.();
      if (Number(capabilities?.appVersionCode) > 0) return Number(capabilities.appVersionCode);
      if (Number(capabilities?.engineVersion) >= 2) return 4;
    } catch {}
    return 1;
  }

  function openAndroidUpdateDownload(url) {
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener external";
    link.download = "";
    document.body.append(link);
    link.click();
    link.remove();
  }

  async function installAndroidUpdate(config) {
    const button = $("#hubNativeUpdateInstall");
    const status = $("#hubNativeUpdateStatus");
    window.clearTimeout(updateStartTimer);
    if (button.disabled || $("#hubNativeUpdate").hidden) return;
    button.disabled = true;
    button.textContent = "Préparation de la mise à jour...";
    status.textContent = "L’APK va être téléchargé directement.";
    const progressElement = $("#hubNativeUpdateProgress");
    const progressBar = $("#hubNativeUpdateProgressBar");
    progressElement.hidden = false;
    progressElement.classList.add("is-indeterminate");
    progressBar.style.width = "";
    if (isAndroidNative && Number(config.currentVersionCode || 0) <= 7) {
      const legacyDownloadUrl = config.legacyApkUrl || new URL(config.apkUrl, productionOrigin).href;
      openAndroidUpdateDownload(new URL(legacyDownloadUrl, productionOrigin).href);
      status.textContent = "Téléchargement ouvert. Installe l’APK téléchargé pour appliquer ce correctif.";
      progressElement.hidden = true;
      button.disabled = false;
      button.textContent = "Relancer le téléchargement";
      return;
    }
    try {
      if (androidUpdater?.installUpdate) {
        const result = await androidUpdater.installUpdate({
          url: new URL(config.apkUrl, productionOrigin).href,
          filename: `Immigre-App-v${config.versionName || "latest"}.apk`,
        });
        if (installerTarget || !button.disabled) return;
        if (result?.requiresPermission) {
          progressElement.hidden = true;
          progressElement.classList.remove("is-indeterminate");
          status.textContent = "Autorise Immigré App à installer la mise à jour, reviens ici puis rappuie sur le bouton.";
          button.disabled = false;
          button.textContent = "Continuer l’installation";
          return;
        }
        status.textContent = "Téléchargement lancé. Android ouvrira automatiquement l’installateur.";
        button.textContent = "Téléchargement en cours...";
        return;
      }
    } catch (error) {
      console.warn("Mise à jour native indisponible, téléchargement direct", error);
    }
    const legacyDownloadUrl = config.legacyApkUrl || new URL(config.apkUrl, productionOrigin).href;
    progressElement.hidden = true;
    progressElement.classList.remove("is-indeterminate");
    openAndroidUpdateDownload(new URL(legacyDownloadUrl, productionOrigin).href);
    status.textContent = "Téléchargement lancé. Ouvre l’APK téléchargé pour confirmer la mise à jour Android.";
    button.disabled = false;
    button.textContent = "Relancer le téléchargement";
  }

  let appUpdateCheckAt = 0;
  let mandatoryAndroidUpdateStarted = false;
  async function checkAppUpdates(force = false) {
    if (!document.getElementById("hubUpgrade") && !androidUpdatePreview) { releaseUpdateGate(); return; }
    const now = Date.now();
    if (!force && now - appUpdateCheckAt < 60_000) return;
    appUpdateCheckAt = now;
    try {
      const response = await fetchWithTimeout("/app-update.json", { cache: "no-store" });
      if (!response.ok) { releaseUpdateGate(); return; }
      const config = await response.json();
      if (isAndroidNative || androidUpdatePreview) {
        const currentCode = await currentAndroidVersionCode();
        const outdated = Number(config.versionCode) > currentCode;
        try { localStorage.setItem("immigre-apk-check", JSON.stringify({ installed: currentCode, required: Number(config.versionCode) || 0 })); } catch {}
        if (!outdated || (!config.mandatory && deferredBuild === Number(config.versionCode))) {
          closeAndroidUpdate();
        } else {
          config.currentVersionCode = currentCode;
          const modal = $("#hubNativeUpdate");
          const sameUpdate = !modal.hidden && modal.dataset.versionCode === String(config.versionCode);
          if (!sameUpdate) {
            resetInstaller();
            $("#hubNativeUpdateInstall").textContent = "Installer la mise à jour";
            $("#hubNativeUpdateStatus").textContent = "Android te demandera de confirmer l’installation.";
          }
          if (config.mandatory) document.documentElement.dataset.updateBlocked = "1";
          else {
            delete document.documentElement.dataset.updateBlocked;
            releaseUpdateGate();
          }
          modal.dataset.versionCode = String(config.versionCode);
          modal.dataset.mandatory = String(Boolean(config.mandatory));
          $("#hubNativeUpdateVersion").textContent = `Android · Version ${config.versionName || config.versionCode}`;
          $("#hubNativeUpdateTitle").textContent = config.mandatory ? "Mets ton app à jour" : "Une mise à jour est prête";
          $("#hubNativeUpdateNotes").textContent = config.message || "Installe la dernière version pour profiter des nouveautés.";
          $("#hubNativeUpdateInstall").onclick = () => installAndroidUpdate(config);
          const later = $("#hubNativeUpdateLater");
          later.hidden = Boolean(config.mandatory);
          later.onclick = () => {
            if (config.mandatory) return;
            deferredBuild = Number(config.versionCode);
            closeAndroidUpdate();
          };
          modal.hidden = false;
          document.body.classList.add("hub-native-update-open");
          if (config.mandatory && isAndroidNative && !mandatoryAndroidUpdateStarted) {
            mandatoryAndroidUpdateStarted = true;
            updateStartTimer = window.setTimeout(() => installAndroidUpdate(config), 450);
          }
          return;
        }
      }
      showContentUpdate(config);
    } catch (error) {
      releaseUpdateGate();
      console.warn("Vérification de mise à jour impossible", error);
    }
  }

  // Retire le cache posé dans <head> sur Android, sauf si une mise à jour obligatoire bloque l'app.
  function releaseUpdateGate() {
    const root = document.documentElement;
    if (root.dataset.updateBlocked !== "1") root.classList.remove("app-update-gate");
  }

  function bindMiniPlayerSwipe() {
    const mini = $("#hubMiniPlayer");
    let gesture = null;
    let suppressClickUntil = 0;
    mini.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary || event.button !== 0) { gesture = null; return; }
      gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
    });
    window.addEventListener("pointerup", (event) => {
      if (!gesture || gesture.id !== event.pointerId) return;
      const dx = event.clientX - gesture.x;
      const dy = event.clientY - gesture.y;
      gesture = null;
      if (dy > -40 || -dy < Math.abs(dx) * 1.3 || mini.hidden) return;
      suppressClickUntil = performance.now() + 400;
      const image = $("#hubMiniArtwork");
      state.artworkTransition = { image, src: image.currentSrc || image.src, rect: image.getBoundingClientRect(), capturedAt: Date.now() };
      openPlayer();
    });
    window.addEventListener("pointercancel", () => { gesture = null; });
    mini.addEventListener("click", (event) => {
      if (performance.now() >= suppressClickUntil) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
  }

  function bindEvents() {
    bindMiniPlayerSwipe();
    document.addEventListener("pointerdown", captureArtworkTransition, true);
    $("#hubMoreButton")?.addEventListener("click", () => { $("#hubMoreSheet").hidden = false; }); $("#hubMoreClose").addEventListener("click", closeMore); $("#hubMoreBackdrop").addEventListener("click", closeMore);
    $$("#hubMoreSheet [data-app-view]").forEach((button) => button.addEventListener("click", closeMore));
    $("#hubMusicSearch").addEventListener("input", renderMusic);
    $("#hubCreatePlaylist").addEventListener("click", createCommunityPlaylist);
    $("#hubCommunityPlaylistGrid").addEventListener("click", (event) => {
      const open = event.target.closest("[data-hub-open-playlist]");
      if (open) return openCommunityPlaylistDetail(open.dataset.hubOpenPlaylist);
      const play = event.target.closest("[data-hub-play-playlist]");
      if (play) return playCommunityPlaylist(play.dataset.hubPlayPlaylist);
      const edit = event.target.closest("[data-hub-edit-playlist]");
      if (edit) return openCommunityPlaylistEditor(edit.dataset.hubEditPlaylist);
    });
    $("#hubCommunityPlaylistDetail").addEventListener("click", (event) => {
      if (event.target.closest("[data-hub-close-playlist-detail]")) return closeCommunityPlaylistDetail();
      const play = event.target.closest("[data-hub-play-playlist]");
      if (play) return playCommunityPlaylist(play.dataset.hubPlayPlaylist);
      const track = event.target.closest("[data-hub-play-playlist-track]");
      if (track) return playCommunityPlaylistTrack(track.dataset.hubPlayPlaylistTrack, track.dataset.hubTrackId);
    });
    $("#hubPlaylistEditor").addEventListener("click", async (event) => {
      const close = event.target.closest("[data-hub-close-playlist-editor]");
      if (close) { state.communityPlaylistEditorId = ""; return renderCommunityPlaylistEditor(); }
      const add = event.target.closest("[data-hub-add-playlist-track]");
      if (add) {
        const editor = $("#hubPlaylistEditor"); const select = $("[data-hub-playlist-add-select]", editor); const trackId = select.value; const ids = JSON.parse(editor.dataset.trackIds || "[]");
        if (trackId && !ids.includes(trackId)) { ids.push(trackId); editor.dataset.trackIds = JSON.stringify(ids); renderCommunityPlaylistEditor(); }
        return;
      }
      const remove = event.target.closest("[data-hub-remove-playlist-track]");
      if (remove) {
        const editor = $("#hubPlaylistEditor"); const ids = JSON.parse(editor.dataset.trackIds || "[]").filter((id) => id !== remove.dataset.hubRemovePlaylistTrack); editor.dataset.trackIds = JSON.stringify(ids); return renderCommunityPlaylistEditor();
      }
      const save = event.target.closest("[data-hub-save-playlist]");
      if (save) return saveCommunityPlaylist(save.dataset.hubSavePlaylist);
      const del = event.target.closest("[data-hub-delete-playlist]");
      if (del && window.confirm("Supprimer cette playlist ?")) {
        try { await communityPlaylistAction({ action: "delete-playlist", playlistId: del.dataset.hubDeletePlaylist }); await loadCommunityPlaylists(); state.communityPlaylistEditorId = ""; renderCommunityPlaylistEditor(); showToast("Playlist supprimee."); }
        catch (error) { showToast(error.message, "error"); }
      }
    });
    $("#hubPlaylistEditor").addEventListener("change", (event) => {
      if (!event.target.matches("[data-hub-playlist-cover]")) return;
      const file = event.target.files?.[0]; if (file) $("[data-hub-playlist-cover-preview]", $("#hubPlaylistEditor")).src = URL.createObjectURL(file);
    });
    window.addEventListener("immigre:authchange", () => {
      state.communityLoaded = false;
      state.communityFingerprint = "";
      if (state.activeView === "music") loadCommunityPlaylists();
      loadDailyKafmusicStatus();
    });
    $("#hubCustomizeHome").addEventListener("click", openHomeCustomize); $("#hubHomeCustomizeClose").addEventListener("click", closeHomeCustomize); $("#hubHomeCustomizeBackdrop").addEventListener("click", closeHomeCustomize);
    $("#hubHomeCustomizeReset").addEventListener("click", () => { state.homeLayout = [...defaultHomeLayout]; state.homeVisible = Object.fromEntries(homeModuleCatalog.map((module, index) => [module.id, index < 4])); saveHomeLayout(); showToast("Accueil réinitialisé."); });
    $("#hubHomeModuleList").addEventListener("change", (event) => { const id = event.target.dataset.homeModuleToggle; if (!id) return; state.homeVisible[id] = event.target.checked; saveHomeLayout(); });
    $("#hubHomeModuleList").addEventListener("click", (event) => { const button = event.target.closest("[data-home-move]"); if (!button) return; const index = state.homeLayout.indexOf(button.dataset.homeModule); const nextIndex = button.dataset.homeMove === "up" ? index - 1 : index + 1; if (index < 0 || nextIndex < 0 || nextIndex >= state.homeLayout.length) return; [state.homeLayout[index], state.homeLayout[nextIndex]] = [state.homeLayout[nextIndex], state.homeLayout[index]]; saveHomeLayout(); });
    $$('[data-hub-music-tab]').forEach((button) => button.addEventListener("click", () => setMusicCatalogTab(button.dataset.hubMusicTab)));
    $$('[data-hub-music-space]').forEach((button) => button.addEventListener("click", () => setMusicSpace(button.dataset.hubMusicSpace)));
    $("#hubRandomTrack").addEventListener("click", () => enableShuffleAndPlay(state.tracks, { open: true }));
    $("#hubDailyKafmusicPlay").addEventListener("click", () => { const track = state.dailyKafTrack; if (!track) return; const index = state.tracks.findIndex((item) => item.id === track.id); playTrack(track, state.tracks, index, { open: true }); });
    window.addEventListener("immigre:play-daily-kafmusic", (event) => {
      const track = state.dailyKafTrack;
      if (!track) return showToast("La Kafmusique du jour arrive bientôt.");
      const index = state.tracks.findIndex((item) => item.id === track.id);
      playTrack(track, state.tracks, index, { open: event.detail?.studio ? "force" : true });
    });
    $("#hubKommuDailyPlay")?.addEventListener("click", () => { const track = state.dailyKafTrack; if (!track) return; const index = state.tracks.findIndex((item) => item.id === track.id); playTrack(track, state.tracks, index, { open: true }); });
    $("#hubKommuCompose")?.addEventListener("click", () => window.dispatchEvent(new CustomEvent("immigre:open-compose")));
    $("#hubLiveView")?.addEventListener("click", (event) => { const target = event.target.closest("[data-hub-open-post]"); if (target) window.dispatchEvent(new CustomEvent("immigre:open-post", { detail: { postId: target.dataset.hubOpenPost } })); });
    $("#hubClearQueue").addEventListener("click", () => { state.queue = []; localStorage.removeItem("immigre-app-hub-queue"); renderQueue(); });
    $("#hubStartRadio").addEventListener("click", () => {
      if (!state.tracks.length) return showToast("La radio est indisponible pour le moment.");
      enableShuffleAndPlay(state.tracks, { open: "force" });
    });
    $("#hubClearCart").addEventListener("click", () => { state.cart = []; saveCart(); }); $("#hubFakeCheckout").addEventListener("click", () => showToast("J'ai pas de merch, t'es con ou quoi ?"));
    $("#hubContactForm").addEventListener("submit", submitContact);
    $("#hubLiveActivityRefresh")?.addEventListener("click", () => loadRecentActivity({ force: true }));
    $("#hubLiveView")?.addEventListener("click", (event) => { if (event.target.closest("[data-hub-retry-activity]")) void loadRecentActivity({ force: true }); });
    window.addEventListener("immigre:emotes-ready", () => { if (state.activityFetchedAt) renderRecentActivity(); });
    $$('[data-hub-activity-filter]').forEach((button) => button.addEventListener("click", () => { state.activityFilter = button.dataset.hubActivityFilter || "all"; $$('[data-hub-activity-filter]').forEach((item) => item.classList.toggle("is-active", item === button)); renderRecentActivity(); }));
    window.addEventListener("immigre:activity-refresh", () => { const active = state.activityRequest; if (active) active.finally(() => loadRecentActivity({ force: true })); else loadRecentActivity({ force: true }); });
    $("#hubMiniOpen").addEventListener("click", openPlayer); $("#hubMiniToggle").addEventListener("click", togglePlayback); $("#hubMiniNext").addEventListener("click", () => playNext()); $("#hubMiniClose").addEventListener("click", () => { state.miniDismissed = true; state.miniShortcutDismissed = false; localStorage.removeItem("immigre-mini-shortcut-dismissed"); syncMiniPlayerVisibility(); }); $("#hubSocialMusicButton").addEventListener("click", openPlayer); $("#hubSocialMusicClose").addEventListener("click", (event) => { event.stopPropagation(); pausePlayback(); state.miniShortcutDismissed = true; localStorage.setItem("immigre-mini-shortcut-dismissed", "1"); syncMiniPlayerVisibility(); });
    $("#hubPlayerClose").addEventListener("click", closePlayer); $("#hubPlayerToggle").addEventListener("click", togglePlayback); $("#hubNext").addEventListener("click", () => playNext()); $("#hubPrevious").addEventListener("click", playPrevious); $("#hubPlayerNextUp").addEventListener("click", () => playNext()); $("#hubPlayerFavorite")?.addEventListener("click", () => toggleFavoriteTrack(state.currentTrack));
    $("#hubShuffle").addEventListener("click", () => { nativeHaptic(); state.shuffle = !state.shuffle; state.shuffleHistory = state.currentTrack && state.shuffle ? [state.currentTrack] : []; state.shuffleHistoryIndex = state.shuffleHistory.length ? 0 : -1; if (state.shuffle) resetShuffleCycle(state.contextList.length ? state.contextList : state.tracks, state.currentTrack); else { state.shuffleCycle = null; persistShuffleCycle(); } localStorage.setItem("immigre-app-shuffle", state.shuffle); persistShuffleHistory(); if (state.androidNative && state.androidCurrentNativeId) androidAudio.setShuffle({ enabled: false }).catch(() => {}); updatePlayerUi(); });
    $("#hubRepeat").addEventListener("click", () => { nativeHaptic(); state.repeat = state.repeat === "off" ? "all" : state.repeat === "all" ? "one" : "off"; localStorage.setItem("immigre-app-repeat", state.repeat); if (state.androidNative && state.androidCurrentNativeId) androidAudio.setRepeat({ mode: state.repeat }).catch(() => {}); updatePlayerUi(); showToast(state.repeat === "one" ? "Titre en boucle" : state.repeat === "all" ? "Liste en boucle" : "Répétition désactivée"); });
    $("#hubPlayerSeek").addEventListener("input", (event) => { const ratio = Number(event.target.value) / 1000; const duration = state.currentDuration || state.androidDuration / 1000; if (duration > 0) seekPlayback(ratio * duration); });
    $("#hubPartyMode").addEventListener("click", () => { const active = $("#hubPlayerScreen").classList.toggle("is-party"); $("#hubPartyMode").setAttribute("aria-pressed", active); window.ImmigreFx?.haptic?.(active ? "success" : "light"); });
    window.addEventListener("immigre:viewchange", (event) => onViewChange(event.detail?.view || "home"));
    bindSwipe(); bindMusicSpaceSwipe(); bindVinylScratch();
  }

  function init() {
    if (!$("#hubHomeView")) return;
    observeBottomNavigation();
    const initialScreen = document.querySelector(".app-view.is-active")?.dataset.appScreen || "home";
    setupAndroidShell(); bindEvents(); bindNativeAudio(); setupMediaSession(); setupAndroidAudio(); renderAlbums(); renderClips(); renderMusicSkeleton(); renderQueue(); renderCart(); updateCartCount(); applyVolume(state.volume);
    setMusicSpace(document.body.dataset.musicStart === "clips" ? "clips" : "music");
    setMusicCatalogTab(document.body.dataset.musicStart === "radio" ? "radio" : "tracks");
    scheduleDailyKafmusicRefresh(); loadData().then(() => { void loadDailyKafmusicStatus(); void loadAlbums(); }); onViewChange(initialScreen); void flushPendingListenRecords();
    // Écran couvert sur Android : on vérifie tout de suite au lieu d'attendre.
    window.setTimeout(() => checkAppUpdates(true), document.documentElement.classList.contains("app-update-gate") ? 0 : 650);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        if (state.activeView === "live") void loadRecentActivity({ force: true });
        recoverBackgroundCompletion();
        void flushPendingListenRecords();
        checkAppUpdates();
      }
    });
    window.addEventListener("pageshow", () => { recoverBackgroundCompletion(); void flushPendingListenRecords(); });
    window.addEventListener("online", () => { if (state.activeView === "live") void loadRecentActivity({ force: true }); });
    window.Capacitor?.Plugins?.App?.addListener?.("appStateChange", ({ isActive }) => { if (isActive && state.activeView === "live") void loadRecentActivity({ force: true }); });
    window.addEventListener("focus", () => { recoverBackgroundCompletion(); void flushPendingListenRecords(); });
    window.addEventListener("pagehide", () => persistPlaybackSession(true));
    window.addEventListener("immigre:runtime-ready", () => { renderMusicDiscovery(); onViewChange(state.activeView); });
    window.setInterval(() => { if (document.visibilityState === "visible" && state.activeView === "music" && state.musicCatalogTab === "radio") loadRadioQueue(); }, 60_000);
    window.setInterval(() => { if (document.visibilityState === "visible" && state.activeView === "live") loadRecentActivity(); }, 60_000);
  }

  window.ImmigreHub = { handlesView: (view) => ["home", "live", "passport", "missions", "games", "music", "radio", "clips", "store", "cart", "contact", "calendar", "blindtest", "ideas"].includes(view), refresh: async () => { await Promise.allSettled([loadData(), loadRadioQueue(), loadCommunityPlaylists(), loadRecentActivity({ force: true }), window.ImmigreCommunitySuite?.refresh?.(state.activeView)]); showToast("Immigré App actualisée."); }, onViewChange, setMusicSpace, setMusicCatalogTab, pause: pausePlayback };
  // Sticky bars sit just under the app header, whatever its height (safe area, standalone…).
  const appHeader = document.querySelector(".app-header");
  // In the home-screen app the page scrolls inside .app-main, below the header: the offset is then 0.
  const syncHeaderHeight = () => {
    if (!appHeader?.offsetHeight) return;
    const main = document.querySelector(".app-main");
    const innerScroll = main && /auto|scroll/.test(getComputedStyle(main).overflowY);
    const offset = innerScroll ? Math.max(0, appHeader.getBoundingClientRect().bottom - main.getBoundingClientRect().top) : appHeader.offsetHeight;
    document.documentElement.style.setProperty("--app-header-height", `${Math.round(offset)}px`);
  };
  syncHeaderHeight();
  window.addEventListener("resize", syncHeaderHeight);
  window.addEventListener("immigre:viewchange", () => requestAnimationFrame(syncHeaderHeight));
  if (appHeader && typeof ResizeObserver === "function") new ResizeObserver(syncHeaderHeight).observe(appHeader);

  window.ImmigreExperienceBridge = {
    catalog: () => state.tracks,
    accent: (track) => trackAccent(track),
    current: () => ({ track: state.currentTrack, playing: state.isPlaying, position: state.currentTime || 0, duration: state.currentDuration || 0 }),
    toggle: togglePlayback,
    play: (id) => {
      const track = state.tracks.find((item) => String(item.id) === String(id));
      if (track) playTrack(track, state.tracks, state.tracks.indexOf(track), { open: false });
    },
    navigate: (destination) => window.dispatchEvent(new CustomEvent("immigre:navigate", { detail: { destination } })),
  };
  init();
})();
