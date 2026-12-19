(() => {
  "use strict";

  const systemMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const storedMotionPreference = localStorage.getItem("immigre-social-reduced-motion");

  const state = {
    user: null,
    posts: [],
    notifications: [],
    unreadCount: 0,
    screen: "home",
    search: "",
    hashtag: "",
    sharedTrack: null,
    authMode: "login",
    media: [],
    youtubeUrl: "",
    quotePost: null,
    typingPostId: "",
    typingPollTimer: null,
    lastTypingSentAt: 0,
    deferredInstallPrompt: null,
    mentionTimer: null,
    mentionRequestId: 0,
    mentionTarget: null,
    notificationTimer: null,
    feedTimer: null,
    pendingDeletePostId: "",
    profileAvatarData: "",
    pushSupported: false,
    pushConfigured: false,
    pushEnabled: false,
    pushBusy: false,
    loggingOut: false,
    pushStatus: "loading",
    nativePushSupported: false,
    nativePushEnabled: false,
    nativePushPermission: "prompt",
    nativeFcmToken: "",
    webPushSupported: false,
    vapidPublicKey: "",
    dailyVote: null,
    dailyVoteSubmitting: false,
    appUpdatePending: false,
    profileId: "",
    profileUsername: "",
    reducedMotion: storedMotionPreference === null ? systemMotionQuery.matches : storedMotionPreference === "1",
    notificationSound: localStorage.getItem("immigre-social-notification-sound") !== "0",
    notificationAudioContext: null,
    pullTracking: false,
    pullStartY: 0,
    pullDistance: 0,
    pullRefreshing: false,
    viewScroll: Object.create(null),
    notificationFilter: "all",
    profileTab: "posts",
    profilePayload: null,
    profileRequestId: 0,
    profileRequest: null,
    profileRequestKey: "",
    feedFingerprint: "",
    notificationFingerprint: "",
    feedRequest: null,
    notificationRequest: null,
    postDetailRequestId: 0,
    postDetailId: "",
    postDetailCommentId: "",
    postDetailPost: null,
    postDetailReturnFocus: null,
    resumeRequest: null,
    lastResumeRefreshAt: 0,
    searchRenderFrame: 0,
    emoteTarget: null,
    emoteCategory: "kafka",
    emoteSearch: "",
    emotes: [],
    emoteMap: new Map(),
    emotesLoaded: false,
    thanksPromptTimer: null,
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const app = $("#socialApp");
  const commentMediaByForm = new WeakMap();
  const commentYoutubeByForm = new WeakMap();
  const emoteCatalogs = [
    { key: "kafka", label: "Emote Kafka", manifest: "/assets/emotes/kafkalino/manifest.json" },
    { key: "elzen", label: "Elzen", manifest: "/assets/emotes/elzen_/manifest.json?v=2" },
    { key: "luigi", label: "Luigi", manifest: "/assets/emotes/louisdegigi/manifest.json" },
  ];
  const userAgent = navigator.userAgent || "";
  const previewParams = new URLSearchParams(window.location.search);
  const isLocalPreview = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  const previewIosApp = isLocalPreview && previewParams.has("previewIosUi");
  const previewAndroidApp = isLocalPreview && previewParams.has("previewAndroidUi");
  const VIEW_SESSION_KEY = "immigre-app-active-view-v1";
  const RESTORABLE_APP_VIEWS = new Set([
    "home", "music", "radio", "clips", "feed", "live", "games", "profile", "passport", "settings",
    "notifications", "members", "calendar", "ideas", "blindtest", "kafmillion", "store", "cart", "contact", "admin",
  ]);
  const isNativeApp = Boolean(window.Capacitor?.isNativePlatform?.() || previewAndroidApp);
  const platform = {
    isAndroid: previewAndroidApp || /android/i.test(userAgent),
    isIos: previewIosApp || /iphone|ipad|ipod/i.test(userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1),
    isIosSafari: /safari/i.test(userAgent) && !/(crios|fxios|edgios|opios)/i.test(userAgent),
    isNativeApp,
    isStandalone: Boolean(isNativeApp || previewIosApp || window.navigator.standalone || window.matchMedia("(display-mode: standalone)").matches),
  };

  function savedAppView() {
    try {
      const view = sessionStorage.getItem(VIEW_SESSION_KEY) || "";
      return RESTORABLE_APP_VIEWS.has(view) ? view : "";
    } catch {
      return "";
    }
  }

  function initialAppView() {
    const params = new URLSearchParams(window.location.search);
    if (params.get("post") || params.get("comment")) return "feed";
    const saved = savedAppView();
    const navigationType = performance.getEntriesByType?.("navigation")?.[0]?.type || "navigate";
    if (navigationType === "reload" && saved) return saved;
    const requested = params.get("view") || "";
    return RESTORABLE_APP_VIEWS.has(requested) ? requested : saved || "home";
  }

  function rememberAppView(view) {
    if (!RESTORABLE_APP_VIEWS.has(view)) return;
    try { sessionStorage.setItem(VIEW_SESSION_KEY, view); } catch {}
  }

  function nativeNotificationsPlugin() {
    if (!platform.isNativeApp || !platform.isAndroid) return null;
    return window.Capacitor?.Plugins?.ImmigreNotifications || null;
  }

  function pushPromptStorageKey() {
    return nativeNotificationsPlugin()
      ? "immigre-android-push-prompt-v1.2.8-fcm"
      : "immigre-social-push-prompt-dismissed";
  }

  document.documentElement.classList.toggle("app-android", platform.isAndroid);
  document.documentElement.classList.toggle("app-ios", platform.isIos);
  document.documentElement.classList.toggle("app-standalone", platform.isStandalone);
  document.documentElement.classList.toggle("app-browser", !platform.isStandalone);

  function appScrollRoot() {
    if ((platform.isIos || platform.isAndroid) && platform.isStandalone) return $(".app-main") || document.scrollingElement || document.documentElement;
    return document.scrollingElement || document.documentElement;
  }

  function appScrollTop() {
    const root = appScrollRoot();
    return root?.scrollTop || (!platform.isStandalone ? window.scrollY : 0) || 0;
  }

  function scrollAppTo(top, behavior = "auto") {
    const target = Math.max(0, Number(top) || 0);
    const root = appScrollRoot();
    if (root?.scrollTo) root.scrollTo({ top: target, behavior });
    else if (root) root.scrollTop = target;
    if (!platform.isStandalone) window.scrollTo({ top: target, behavior });
  }

  function focusWithoutScroll(target) {
    if (!target?.focus) return;
    const top = appScrollTop();
    try { target.focus({ preventScroll: true }); } catch { target.focus(); }
    window.setTimeout(() => {
      if (Math.abs(appScrollTop() - top) > 2) scrollAppTo(top);
    }, 80);
  }

  function setupIosExperience() {
    if (!platform.isIos) return;
    const root = document.documentElement;
    const syncViewport = () => {
      const viewport = window.visualViewport;
      const layoutHeight = Math.max(
        window.innerHeight || 0,
        document.documentElement.clientHeight || 0,
        Math.round((viewport?.height || 0) + (viewport?.offsetTop || 0)),
      );
      const visibleHeight = Math.round(viewport?.height || layoutHeight);
      const viewportTop = Math.max(0, Math.round(viewport?.offsetTop || 0));
      const keyboardInset = Math.max(0, layoutHeight - visibleHeight - viewportTop);
      const keyboardOpen = keyboardInset > 120;
      const appHeight = platform.isStandalone && !keyboardOpen
        ? layoutHeight
        : Math.max(320, visibleHeight + viewportTop);
      root.style.setProperty("--app-height", `${appHeight}px`);
      root.style.setProperty("--app-keyboard-inset", `${keyboardInset}px`);
      root.classList.toggle("app-keyboard-open", keyboardOpen);
    };
    syncViewport();
    window.visualViewport?.addEventListener("resize", syncViewport, { passive: true });
    window.visualViewport?.addEventListener("scroll", syncViewport, { passive: true });
    window.addEventListener("orientationchange", () => window.setTimeout(syncViewport, 180), { passive: true });
    window.addEventListener("pageshow", syncViewport, { passive: true });
    document.addEventListener("dragstart", (event) => {
      if (event.target.closest?.("img, video")) event.preventDefault();
    });
  }

  function setupAndroidExperience() {
    if (!platform.isAndroid || !platform.isStandalone) return;
    const root = document.documentElement;
    const syncKeyboard = () => {
      const active = document.activeElement;
      const keyboardOpen = Boolean(active?.matches?.("input, textarea, select, [contenteditable='true']"));
      root.classList.toggle("app-keyboard-open", keyboardOpen);
    };
    document.addEventListener("focusin", syncKeyboard);
    document.addEventListener("focusout", () => window.setTimeout(syncKeyboard, 120));
    document.addEventListener("dragstart", (event) => {
      if (event.target.closest?.("img, video")) event.preventDefault();
    });
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    }[character]));
  }

  function kafItemLabel(id) {
    return ({ "title-kafologue": "Kafologue officiel", "title-zouille": "Zouille certifiée" }[id] || "");
  }

  function kafTitleMarkup(profile) {
    if (!profile.kafTitle) return "";
    return profile.kafTitleImage
      ? `<img class="app-profile-kaftitle-image" src="${escapeHtml(profile.kafTitleImage)}" alt="${escapeHtml(kafItemLabel(profile.kafTitle))}" loading="lazy" decoding="async" />`
      : `<i class="app-profile-kaftitle">${escapeHtml(kafItemLabel(profile.kafTitle))}</i>`;
  }

  function avatarUrl(url) {
    const value = String(url || "").trim();
    return value ? compatibleCloudinaryImageUrl(value) : "/assets/logos/immigre-production-logo.png";
  }

  function avatarMarkup(url, label = "") {
    return `<img class="app-avatar" data-app-avatar src="${escapeHtml(avatarUrl(url))}" alt="${escapeHtml(label)}" loading="lazy" decoding="async" />`;
  }

  function frameAvatarMarkup(item, label = "") {
    const frame = String(item?.kafFrameImage || "").trim();
    return `<span class="app-avatar-frame-wrap">${avatarMarkup(item?.avatarUrl, label)}${frame ? `<img class="app-avatar-frame-art" src="${escapeHtml(frame)}" alt="" loading="lazy" decoding="async" />` : ""}</span>`;
  }

  function compatibleCloudinaryImageUrl(url) {
    const value = String(url || "");
    if (!value.includes("/image/upload/")) return value;
    const compatible = /\.webp(?:\?.*)?$/i.test(value)
      ? value.replace("/image/upload/", "/image/upload/f_jpg,q_auto:good/").replace(/\.webp(\?.*)?$/i, ".jpg$1")
      : value;
    try {
      const source = new URL(compatible);
      if (source.protocol !== "https:" || source.hostname !== "res.cloudinary.com") return compatible;
      return `/api/cloudinary-image?source=${encodeURIComponent(source.toString())}`;
    } catch {
      return compatible;
    }
  }

  function compatibleCloudinaryVideoUrl(url) {
    const value = String(url || "");
    if (!value.includes("/video/upload/") || /\/video\/upload\/[^/]*(?:f_mp4|vc_h264|ac_aac)/i.test(value)) {
      return value;
    }
    return value.replace("/video/upload/", "/video/upload/f_mp4,vc_h264,ac_aac,fl_progressive,q_auto/");
  }

  document.addEventListener("error", (event) => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement)) return;
    if (image.matches("[data-app-video-poster]")) {
      const fallback = image.dataset.appVideoPosterFallback || "";
      if (fallback && image.dataset.posterFallbackUsed !== "1") {
        image.dataset.posterFallbackUsed = "1";
        image.src = fallback;
      } else {
        image.closest(".app-video-preview")?.setAttribute("hidden", "");
      }
      return;
    }
    if (!image.matches("[data-app-avatar]") || image.dataset.avatarFallback === "1") return;
    image.dataset.avatarFallback = "1";
    image.src = "/assets/logos/immigre-production-logo.png";
  }, true);

  function directVideoPosterUrl(url) {
    const value = String(url || "");
    const marker = "/video/upload/";
    const markerIndex = value.indexOf(marker);
    if (markerIndex < 0) return "";
    const prefix = value.slice(0, markerIndex + marker.length);
    const sourcePath = value.slice(markerIndex + marker.length);
    const suffixMatch = sourcePath.match(/([?#].*)$/);
    const suffix = suffixMatch ? suffixMatch[1] : "";
    const path = suffix ? sourcePath.slice(0, -suffix.length) : sourcePath;
    const segments = path.split("/").filter(Boolean);
    if (!segments.length) return "";
    const versionIndex = segments.findIndex((segment) => /^v\d+$/i.test(segment));
    const assetSegments = versionIndex >= 0 ? segments.slice(versionIndex) : segments;
    const lastIndex = assetSegments.length - 1;
    const assetName = assetSegments[lastIndex].replace(/\.(mp4|webm|mov|m4v)$/i, "");
    assetSegments[lastIndex] = `${assetName}.jpg`;
    return `${prefix}so_0,f_jpg,q_auto/${assetSegments.join("/")}${suffix}`;
  }

  function videoPosterUrl(url) {
    const value = String(url || "");
    const directPoster = directVideoPosterUrl(value);
    if (!directPoster) return "";
    try {
      const source = new URL(value);
      if (source.protocol === "https:" && source.hostname === "res.cloudinary.com") {
        return `/api/cloudinary-video-poster?source=${encodeURIComponent(source.toString())}`;
      }
    } catch {
      // Keep the direct Cloudinary URL as a last-resort preview.
    }
    return directPoster;
  }

  function videoPreviewImage(url, label = "Aperçu de la vidéo") {
    const poster = videoPosterUrl(url);
    if (!poster) return "";
    const fallback = directVideoPosterUrl(url);
    return `<img class="app-video-preview-image" src="${escapeHtml(poster)}"${fallback && fallback !== poster ? ` data-app-video-poster-fallback="${escapeHtml(fallback)}"` : ""} data-app-video-poster alt="${escapeHtml(label)}" loading="lazy" decoding="async" />`;
  }

  function shortDate(value) {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return "maintenant";
    const elapsed = Date.now() - date.getTime();
    if (elapsed < 60_000) return "maintenant";
    if (elapsed < 3_600_000) return `${Math.floor(elapsed / 60_000)} min`;
    if (elapsed < 86_400_000) return `${Math.floor(elapsed / 3_600_000)} h`;
    return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(date);
  }

  function formatText(text) {
    const escaped = escapeHtml(text);
    return escaped.replace(/:([A-Za-z0-9_]{2,64}):/g, (match, code) => {
      const emote = state.emoteMap.get(code);
      return emote
        ? `<img class="app-inline-emote" src="${escapeHtml(emote.src)}" alt=":${escapeHtml(code)}:" title=":${escapeHtml(code)}:" loading="lazy" decoding="async" />`
        : match;
    }).replace(/(^|\s)@([\p{L}\p{N}_.-]{3,24})/gu, (match, prefix, username) =>
      `${prefix}<button type="button" class="app-mention" data-app-profile-username="${escapeHtml(username)}">@${escapeHtml(username)}</button>`
    ).replace(/(^|\s)#([\p{L}\p{N}_]{2,40})/gu, (match, prefix, tag) =>
      `${prefix}<button type="button" class="app-hashtag" data-app-hashtag="${escapeHtml(tag)}">#${escapeHtml(tag)}</button>`
    ).replace(/\n/g, "<br />");
  }

  function postHasHashtag(post, tag) {
    const wanted = String(tag || "").toLocaleLowerCase();
    const source = post.isRepost && post.original ? post.original : post;
    return [post.body, source.body].some((body) => (String(body || "").match(/(?:^|\s)#([\p{L}\p{N}_]{2,40})/gu) || [])
      .some((found) => found.trim().slice(1).toLocaleLowerCase() === wanted));
  }

  function renderQuickCompose() {
    const bar = $("#appQuickCompose");
    if (!bar) return;
    const avatar = $("img", bar);
    if (avatar) avatar.src = avatarUrl(state.user?.avatarUrl);
    bar.hidden = !state.user;
  }

  async function loadEmoteCatalogs() {
    try {
      const catalogs = await Promise.all(emoteCatalogs.map(async (catalog) => {
        const response = await fetch(catalog.manifest, { cache: "force-cache" });
        if (!response.ok) throw new Error(`Catalogue ${catalog.label} indisponible.`);
        const data = await response.json();
        return (Array.isArray(data.emotes) ? data.emotes : []).map((emote) => ({
          code: String(emote.code || "").trim(),
          src: `/${String(emote.file || "").replace(/^\/+/, "")}`,
          category: catalog.key,
          categoryLabel: catalog.label,
          animated: emote.animated === true,
        })).filter((emote) => /^[A-Za-z0-9_]{2,64}$/.test(emote.code) && emote.src !== "/");
      }));
      state.emotes = catalogs.flat();
      state.emoteMap = new Map(state.emotes.map((emote) => [emote.code, emote]));
      state.emotesLoaded = true;
      // Other screens (Hub) render emotes with the same catalogue.
      window.ImmigreEmotes = { format: (text) => escapeHtml(text).replace(/:([A-Za-z0-9_]{2,64}):/g, (match, code) => { const emote = state.emoteMap.get(code); return emote ? `<img class="app-inline-emote" src="${escapeHtml(emote.src)}" alt=":${escapeHtml(code)}:" loading="lazy" decoding="async" />` : match; }) };
      window.dispatchEvent(new CustomEvent("immigre:emotes-ready"));
      renderEmotePicker();
      renderEmoteInputPreview($("#appComposeBody"));
      renderFeed();
      if (state.profilePayload) renderProfileView();
    } catch (error) {
      state.emotesLoaded = false;
      const grid = $("#appEmoteGrid");
      if (grid) grid.innerHTML = `<p>${escapeHtml(error.message || "Emotes indisponibles.")}</p>`;
    }
  }

  function renderEmotePicker() {
    const grid = $("#appEmoteGrid");
    if (!grid) return;
    const query = state.emoteSearch.trim().toLocaleLowerCase("fr-FR");
    const emotes = state.emotes.filter((emote) => emote.category === state.emoteCategory && (!query || emote.code.toLocaleLowerCase("fr-FR").includes(query)));
    $$("[data-app-emote-category]").forEach((button) => button.classList.toggle("is-active", button.dataset.appEmoteCategory === state.emoteCategory));
    grid.innerHTML = emotes.length
      ? emotes.map((emote) => `<button type="button" class="app-emote-item" data-app-emote-code="${escapeHtml(emote.code)}" title=":${escapeHtml(emote.code)}:" aria-label="Ajouter ${escapeHtml(emote.code)}"><img src="${escapeHtml(emote.src)}" alt="" loading="lazy" decoding="async" /><small>${escapeHtml(emote.code)}</small></button>`).join("")
      : `<p>${state.emotesLoaded ? "Aucune emote trouvée." : "Chargement des emotes..."}</p>`;
  }

  function openEmotePicker(target) {
    if (!state.user) return openAuth("login");
    state.emoteTarget = target || $("#appComposeBody");
    state.emoteSearch = "";
    $("#appEmoteSearch").value = "";
    renderEmotePicker();
    $("#appEmotePicker").hidden = false;
    document.body.classList.add("app-emote-picker-open");
    if (!platform.isIos && !platform.isAndroid) window.setTimeout(() => $("#appEmoteSearch")?.focus(), 60);
  }

  function closeEmotePicker({ restoreFocus = true } = {}) {
    const picker = $("#appEmotePicker");
    if (picker) picker.hidden = true;
    document.body.classList.remove("app-emote-picker-open");
    if (restoreFocus && state.emoteTarget?.isConnected) focusWithoutScroll(state.emoteTarget);
  }

  function insertEmote(code) {
    const target = state.emoteTarget;
    const emote = state.emoteMap.get(code);
    if (!target?.isConnected || !emote) return;
    const start = Number.isInteger(target.selectionStart) ? target.selectionStart : target.value.length;
    const end = Number.isInteger(target.selectionEnd) ? target.selectionEnd : start;
    const before = target.value.slice(0, start);
    const after = target.value.slice(end);
    const prefix = before && !/\s$/.test(before) ? " " : "";
    const suffix = after && !/^\s/.test(after) ? " " : "";
    const token = `${prefix}:${emote.code}:${suffix}`;
    const nextValue = `${before}${token}${after}`;
    const maxLength = Number(target.maxLength || 0);
    if (maxLength > 0 && nextValue.length > maxLength) return showToast("Ce message est trop long pour ajouter cette emote.", "error");
    target.value = nextValue;
    const cursor = before.length + token.length;
    target.setSelectionRange(cursor, cursor);
    target.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function renderEmoteInputPreview(target) {
    if (!target?.matches?.("input[name=body], textarea")) return;
    const form = target.closest("form");
    const preview = target.id === "appComposeBody"
      ? $("#appComposeEmotePreview")
      : form?.querySelector("[data-app-emote-preview]") || form?.querySelector(".app-emote-input-preview") || (() => {
        if (!form) return null;
        const element = document.createElement("div");
        element.className = "app-emote-input-preview";
        element.hidden = true;
        const button = form.querySelector(".app-emote-open");
        if (button) form.insertBefore(element, button);
        return element;
      })();
    if (!preview) return;
    const emotes = [...String(target.value || "").matchAll(/:([A-Za-z0-9_]{2,64}):/g)]
      .map((match) => state.emoteMap.get(match[1]))
      .filter(Boolean);
    preview.hidden = !emotes.length;
    preview.innerHTML = emotes.length
      ? `<small>Aperçu</small>${emotes.map((emote) => `<img src="${escapeHtml(emote.src)}" alt=":${escapeHtml(emote.code)}:" title=":${escapeHtml(emote.code)}:" loading="lazy" decoding="async" />`).join("")}`
      : "";
  }

  function youtubeVideoIdFromUrl(rawUrl) {
    const cleaned = String(rawUrl || "").replace(/[),.;!?]+$/g, "");
    try {
      const url = new URL(cleaned);
      const host = url.hostname.toLowerCase().replace(/^www\./, "");
      if (host === "youtu.be") return (url.pathname.slice(1).match(/^[A-Za-z0-9_-]{6,}/) || [""])[0];
      if (!["youtube.com", "m.youtube.com", "youtube-nocookie.com"].includes(host)) return "";
      if (url.pathname === "/watch") return (url.searchParams.get("v") || "").match(/^[A-Za-z0-9_-]{6,}/)?.[0] || "";
      return (url.pathname.match(/^\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{6,})/) || ["", ""])[1];
    } catch {
      return "";
    }
  }

  function youtubeEmbedsMarkup(text) {
    const matches = String(text || "").match(/https?:\/\/(?:www\.)?(?:youtube\.com|youtu\.be)\/[^\s<]+/gi) || [];
    const ids = [...new Set(matches.map(youtubeVideoIdFromUrl).filter(Boolean))].slice(0, 2);
    return ids.length
      ? `<div class="app-post-youtube" data-youtube-count="${ids.length}">${ids.map((id) => `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?playsinline=1&rel=0" title="Vidéo YouTube" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`).join("")}</div>`
      : "";
  }

  function extractYoutubePreview(text) {
    const value = String(text || "");
    const matches = value.match(/https?:\/\/(?:www\.)?(?:youtube\.com|youtu\.be)\/[^\s<]+/gi) || [];
    const match = matches.find((url) => youtubeVideoIdFromUrl(url).length >= 10);
    if (!match) return { url: "", text: value };
    return { url: match.replace(/[),.;!?]+$/g, ""), text: value.replace(match, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim() };
  }

  const activeReadRequests = new Map();

  function waitFor(delay) {
    return new Promise((resolve) => window.setTimeout(resolve, delay));
  }

  async function fetchWithTimeout(url, options = {}, timeoutMs = 10_000) {
    const controller = new AbortController();
    const readOnly = !options.method || options.method === "GET";
    const startedAt = Date.now();
    if (readOnly) activeReadRequests.set(controller, startedAt);
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      // Keep the deadline active until the complete response body has arrived.
      await response.clone().arrayBuffer();
      return response;
    } catch (error) {
      if (error?.name === "AbortError") {
        const timeout = new Error("Le chargement a pris trop de temps. Réessaie dans quelques secondes.");
        timeout.name = "TimeoutError";
        throw timeout;
      }
      throw error;
    } finally {
      window.clearTimeout(timer);
      activeReadRequests.delete(controller);
    }
  }

  async function api(body = null, query = "") {
    const startedAt = performance.now();
    const operation = body?.action || new URLSearchParams(query.replace(/^\?/, "")).get("view") || "community";
    try {
      const attempts = body ? 1 : 2;
      for (let attempt = 0; attempt < attempts; attempt += 1) {
        try {
          const response = await fetchWithTimeout(`/api/community${query}`, {
            method: body ? "POST" : "GET",
            credentials: "same-origin",
            headers: body ? { "Content-Type": "application/json", Accept: "application/json" } : { Accept: "application/json" },
            body: body ? JSON.stringify(body) : undefined,
          }, body ? 12_000 : attempt === 0 ? 8_000 : 5_000);
          const data = await response.json().catch(() => {
            if (response.ok) throw new Error("La réponse reçue est incomplète. Réessaie dans quelques secondes.");
            return {};
          });
          if (!response.ok) {
            const error = new Error(data.error || (response.status === 401 ? "Ta session doit être renouvelée. Reconnecte-toi pour effectuer cette action." : response.status === 429 ? "Trop de demandes rapprochées. Patiente quelques instants puis réessaie." : "Le service ne répond pas correctement. Réessaie dans quelques instants."));
            error.status = response.status;
            throw error;
          }
          if (body?.action) window.dispatchEvent(new CustomEvent("immigre:kafpoints-refresh"));
          return data;
        } catch (error) {
          const retryable = !body && attempt === 0 && (!error?.status || error.status >= 500);
          if (!retryable) throw error;
          await waitFor(280);
        }
      }
      throw new Error("Chargement indisponible.");
    } finally {
      window.ImmigreRuntime?.measure?.(`API ${operation}`, startedAt, { screen: state.screen });
    }
  }

  function showToast(message, tone = "", duration = 3400) {
    const toast = $("#appToast");
    toast.textContent = message;
    toast.dataset.tone = tone;
    toast.hidden = false;
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => { toast.hidden = true; }, Math.max(1200, Number(duration) || 3400));
  }

  window.addEventListener("immigre:toast", (event) => {
    const detail = typeof event.detail === "string" ? { message: event.detail } : event.detail || {};
    if (detail.message) showToast(detail.message, detail.tone || "", detail.duration);
  });

  function playNotificationSound() {
    if (!state.notificationSound) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      state.notificationAudioContext ||= new AudioContext();
      const context = state.notificationAudioContext;
      const play = () => {
        const now = context.currentTime;
        [0, 0.13].forEach((offset, index) => {
          const oscillator = context.createOscillator();
          const gain = context.createGain();
          oscillator.type = "sine";
          oscillator.frequency.value = index ? 880 : 660;
          gain.gain.setValueAtTime(0.0001, now + offset);
          gain.gain.exponentialRampToValueAtTime(0.045, now + offset + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.11);
          oscillator.connect(gain).connect(context.destination);
          oscillator.start(now + offset);
          oscillator.stop(now + offset + 0.12);
        });
      };
      if (context.state === "suspended") {
        void context.resume().then(play).catch(() => {});
      } else {
        play();
      }
    } catch {
      // Le navigateur peut refuser l'audio tant qu'aucune interaction n'a eu lieu.
    }
  }

  const mediaZoom = {
    image: null,
    scale: 1,
    x: 0,
    y: 0,
    pointers: new Map(),
    pinchDistance: 0,
    pinchScale: 1,
    panPointerId: null,
    panStartX: 0,
    panStartY: 0,
    panOriginX: 0,
    panOriginY: 0,
  };

  function clampMediaZoomScale(value) {
    return Math.min(4, Math.max(1, Number(value) || 1));
  }

  function mediaPointerDistance() {
    const points = [...mediaZoom.pointers.values()];
    return points.length > 1 ? Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y) : 0;
  }

  function renderMediaZoom() {
    const image = mediaZoom.image;
    if (!image) return;
    const content = $(".app-media-lightbox-content");
    const maxX = Math.max(0, (image.offsetWidth * mediaZoom.scale - (content?.clientWidth || 0)) / 2 + 24);
    const maxY = Math.max(0, (image.offsetHeight * mediaZoom.scale - (content?.clientHeight || 0)) / 2 + 24);
    mediaZoom.x = Math.min(maxX, Math.max(-maxX, mediaZoom.x));
    mediaZoom.y = Math.min(maxY, Math.max(-maxY, mediaZoom.y));
    image.style.transform = `translate3d(${mediaZoom.x}px, ${mediaZoom.y}px, 0) scale(${mediaZoom.scale})`;
    image.classList.toggle("is-media-zoomed", mediaZoom.scale > 1 || mediaZoom.pointers.size > 0);
  }

  function resetMediaZoom() {
    mediaZoom.scale = 1;
    mediaZoom.x = 0;
    mediaZoom.y = 0;
    mediaZoom.pointers.clear();
    mediaZoom.pinchDistance = 0;
    mediaZoom.panPointerId = null;
    renderMediaZoom();
  }

  function bindMediaZoom(image) {
    mediaZoom.image = image;
    resetMediaZoom();
    let tap = null;
    image.draggable = false;
    image.addEventListener("pointerdown", (event) => {
      tap = mediaZoom.pointers.size === 0 ? { x: event.clientX, y: event.clientY, at: performance.now() } : null;
      image.setPointerCapture?.(event.pointerId);
      mediaZoom.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (mediaZoom.pointers.size === 2) {
        mediaZoom.pinchDistance = mediaPointerDistance();
        mediaZoom.pinchScale = mediaZoom.scale;
        mediaZoom.panPointerId = null;
      } else if (mediaZoom.scale > 1) {
        mediaZoom.panPointerId = event.pointerId;
        mediaZoom.panStartX = event.clientX;
        mediaZoom.panStartY = event.clientY;
        mediaZoom.panOriginX = mediaZoom.x;
        mediaZoom.panOriginY = mediaZoom.y;
      }
      renderMediaZoom();
    }, { passive: true });
    image.addEventListener("pointermove", (event) => {
      if (!mediaZoom.pointers.has(event.pointerId)) return;
      if (tap && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > 8) tap = null;
      mediaZoom.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (mediaZoom.pointers.size > 1 && mediaZoom.pinchDistance > 0) {
        mediaZoom.scale = clampMediaZoomScale(mediaZoom.pinchScale * mediaPointerDistance() / mediaZoom.pinchDistance);
      } else if (mediaZoom.panPointerId === event.pointerId) {
        mediaZoom.x = mediaZoom.panOriginX + event.clientX - mediaZoom.panStartX;
        mediaZoom.y = mediaZoom.panOriginY + event.clientY - mediaZoom.panStartY;
      }
      renderMediaZoom();
    }, { passive: true });
    const releasePointer = (event) => {
      const closeOnTap = event.type === "pointerup" && tap && mediaZoom.pointers.size === 1 && performance.now() - tap.at < 450 && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) <= 8;
      tap = null;
      mediaZoom.pointers.delete(event.pointerId);
      if (mediaZoom.pointers.size < 2) mediaZoom.pinchDistance = 0;
      if (mediaZoom.scale <= 1) resetMediaZoom();
      else renderMediaZoom();
      if (closeOnTap) closeMediaLightbox();
    };
    image.addEventListener("pointerup", releasePointer, { passive: true });
    image.addEventListener("pointercancel", releasePointer, { passive: true });
    image.addEventListener("wheel", (event) => {
      if (event.deltaY === 0) return;
      event.preventDefault();
      const direction = event.deltaY < 0 ? 0.25 : -0.25;
      mediaZoom.scale = clampMediaZoomScale(mediaZoom.scale + direction);
      if (mediaZoom.scale === 1) {
        mediaZoom.x = 0;
        mediaZoom.y = 0;
      }
      renderMediaZoom();
    }, { passive: false });
  }

  function openMediaLightbox(url, type = "image") {
    const lightbox = $("#appMediaLightbox");
    const body = $("#appMediaLightboxBody");
    if (!lightbox || !body || !url) return;
    const videoUrl = type === "video" ? compatibleCloudinaryVideoUrl(url) : url;
    const imageUrl = type === "image" ? compatibleCloudinaryImageUrl(url) : url;
    const poster = type === "video" ? videoPosterUrl(url) : "";
    body.innerHTML = type === "video"
      ? `<video src="${escapeHtml(videoUrl)}"${poster ? ` poster="${escapeHtml(poster)}"` : ""} controls autoplay playsinline webkit-playsinline preload="metadata"></video>`
      : `<img src="${escapeHtml(imageUrl)}" alt="Média en plein écran" />`;
    if (type === "image") bindMediaZoom($("#appMediaLightboxBody img"));
    lightbox.hidden = false;
    document.body.classList.add("app-media-lightbox-open");
  }

  function closeMediaLightbox() {
    const lightbox = $("#appMediaLightbox");
    if (!lightbox) return;
    lightbox.hidden = true;
    $("#appMediaLightboxBody").innerHTML = "";
    mediaZoom.image = null;
    mediaZoom.pointers.clear();
    document.body.classList.remove("app-media-lightbox-open");
  }

  function setStatus(selector, message, tone = "") {
    const element = $(selector);
    if (!element) return;
    element.textContent = message;
    element.dataset.tone = tone;
  }

  function setUser(user) {
    const userSignature = (value) => JSON.stringify([
      value?.id || "",
      value?.username || "",
      value?.displayName || "",
      value?.avatarUrl || "",
      Boolean(value?.activityConsent),
      Boolean(value?.appV2Preview),
    ]);
    const previousSignature = userSignature(state.user);
    const nextUser = user
      ? { ...user, appV2Preview: typeof user.appV2Preview === "boolean" ? user.appV2Preview : Boolean(state.user?.id === user.id && state.user?.appV2Preview), kafFrame: user.kafFrame || (state.user?.id === user.id ? state.user.kafFrame || "" : ""), kafFrameImage: user.kafFrameImage || (state.user?.id === user.id ? state.user.kafFrameImage || "" : "") }
      : null;
    state.user = nextUser;
    const adminShortcut = $("#appAdminShortcut");
    const luigiUsername = state.user?.username?.trim().toLowerCase() === "luigi";
    if (adminShortcut) adminShortcut.hidden = !luigiUsername;
    if (adminShortcut && state.user && !luigiUsername && previousSignature !== userSignature(state.user)) {
      const checkedUserId = state.user.id;
      fetch("/api/admin-session", { credentials: "same-origin", headers: { Accept: "application/json" } })
        .then((response) => response.ok ? response.json() : null)
        .then((access) => {
          if (state.user?.id === checkedUserId && access?.authorized) adminShortcut.hidden = false;
        }).catch(() => {});
    }
    $("#appPasswordSettingsCard").hidden = !state.user;
    $("#appCurrentSession").hidden = !state.user;
    const avatar = $("#v4Avatar");
    if (avatar) avatar.src = avatarUrl(state.user?.avatarUrl);
    if (!state.user && $("#v4Vote")) $("#v4Vote").hidden = true;
    $("#appAccountActions").hidden = !state.user;
    $("#appSessionName").textContent = state.user ? `@${state.user.username}` : "";
    $("#appSessionAvatar").src = avatarUrl(state.user?.avatarUrl);
    const guest = $("#appGuestBanner");
    guest.hidden = Boolean(state.user);
    const username = $("#appComposeUsername");
    const composeAvatar = $("#appComposeAvatar");
    const composeFrame = $("#appComposeFrame");
    if (state.user) {
      username.textContent = `@${state.user.username}`;
      composeAvatar.src = avatarUrl(state.user.avatarUrl);
      if (composeFrame) { composeFrame.src = state.user.kafFrameImage || ""; composeFrame.hidden = !state.user.kafFrameImage; }
    } else {
      username.textContent = "@toi";
      composeAvatar.src = avatarUrl();
      if (composeFrame) { composeFrame.src = ""; composeFrame.hidden = true; }
    }
    updatePushButton();
    updateActivityConsentSettings();
    updateActivityConsentPrompt();
    renderQuickCompose();
    if (previousSignature !== userSignature(state.user)) {
      window.dispatchEvent(new CustomEvent("immigre:authchange", { detail: { user: state.user } }));
    }
  }

  function updateActivityConsentSettings() {
    const button = $("#appActivityConsentSettings");
    if (!button) return;
    if (!state.user || state.user.activityConsent === null || typeof state.user.activityConsent === "undefined") {
      button.textContent = "Choisir";
      button.classList.remove("is-active");
      return;
    }
    button.textContent = state.user.activityConsent ? "Activité visible" : "Activité masquée";
    button.classList.toggle("is-active", Boolean(state.user.activityConsent));
  }

  function updateActivityConsentPrompt() {
    const popup = $("#appActivityConsent");
    if (!popup) return;
    const pending = Boolean(state.user) && (state.user.activityConsent === null || typeof state.user.activityConsent === "undefined");
    popup.hidden = !pending;
    document.body.classList.toggle("app-activity-consent-open", pending);
  }

  async function submitActivityConsent(consent) {
    const accept = $("#appActivityConsentAccept");
    const decline = $("#appActivityConsentDecline");
    accept.disabled = true;
    decline.disabled = true;
    try {
      const data = await api({ action: "set-activity-consent", consent });
      setUser(data.user || { ...state.user, activityConsent: consent });
      showToast(consent ? "Activité publique activée." : "Activité publique masquée.");
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      accept.disabled = false;
      decline.disabled = false;
    }
  }

  function updatePushButton() {
    const button = $("#appPushToggle");
    const nativeOnly = Boolean(state.nativePushSupported && !state.webPushSupported);
    const visible = Boolean(state.user && state.pushSupported && (state.pushConfigured || nativeOnly));
    const permission = state.nativePushSupported
      ? state.nativePushPermission
      : typeof Notification === "undefined" ? "unsupported" : Notification.permission;
    if (button) {
      button.hidden = !visible;
      button.disabled = state.pushBusy;
      button.classList.toggle("is-enabled", state.pushEnabled);
      button.classList.toggle("is-disabled", visible && !state.pushEnabled);
      button.textContent = "🔔";
      button.setAttribute("aria-label", state.pushEnabled ? "Désactiver les notifications" : "Activer les notifications");
      button.title = state.pushEnabled ? "Notifications activées" : "Activer les notifications";
    }
    const settingsButton = $("#appSettingsPush");
    const testButton = $("#appSettingsPushTest");
    const settingsStatus = $("#appSettingsPushStatus");
    if (settingsButton) {
      settingsButton.disabled = !visible || state.pushBusy;
      settingsButton.textContent = state.pushBusy
        ? "Patiente..."
        : state.nativePushSupported && state.pushEnabled
          ? "Réglages"
          : nativeOnly && state.nativePushEnabled && !state.pushConfigured
            ? "Vérifier"
          : state.pushEnabled ? "Désactiver" : "Activer";
      settingsButton.title = visible ? settingsButton.textContent : "Notifications indisponibles";
    }
    if (testButton) {
      testButton.hidden = !visible || !state.pushEnabled;
      testButton.disabled = state.pushBusy;
    }
    if (settingsStatus) {
      const loading = state.pushStatus === "loading";
      settingsStatus.dataset.state = state.pushEnabled ? "enabled" : permission === "denied" ? "blocked" : visible ? "ready" : loading ? "loading" : "unavailable";
      settingsStatus.textContent = state.pushEnabled
        ? "Activées sur cet appareil"
        : permission === "denied"
          ? "Bloquées dans les réglages de l’appareil"
              : loading
                ? "Vérification de cet appareil..."
                : nativeOnly && state.nativePushEnabled && !state.pushConfigured
                  ? "Autorisation Android accordée, canal distant à configurer"
                  : nativeOnly
                    ? "Autorisation Android à activer"
                : visible
                  ? "Prêtes à être activées"
              : state.pushSupported
                ? "Service temporairement indisponible"
                : platform.isNativeApp
                  ? "Mets l'application à jour pour les activer"
                  : platform.isIos && !platform.isStandalone
                    ? "Installe l’app sur l’écran d’accueil pour les activer"
                    : "Non disponibles sur ce navigateur";
    }
    updatePushWelcome();
  }

  function updateSettingsUi() {
    const reducedMotion = $("#appReducedMotion");
    if (reducedMotion) reducedMotion.checked = state.reducedMotion;
    const notificationSound = $("#appNotificationSound");
    if (notificationSound) notificationSound.checked = state.notificationSound;
    document.documentElement.classList.toggle("app-reduced-motion", state.reducedMotion);
  }

  function syncSystemMotionPreference() {
    const apply = (event) => {
      if (localStorage.getItem("immigre-social-reduced-motion") !== null) return;
      state.reducedMotion = event.matches;
      updateSettingsUi();
    };
    systemMotionQuery.addEventListener?.("change", apply);
  }

  async function updateAppVersionUi() {
    const versionElement = $("#appCurrentVersion");
    const platformElement = $("#appVersionPlatform");
    const headerElement = $("#appHeaderVersion");
    if (!versionElement || !platformElement) return;

    const setVersion = (version) => {
      versionElement.textContent = version;
      if (headerElement) headerElement.textContent = `Version ${version}`;
    };

    if (platform.isNativeApp && platform.isAndroid) {
      platformElement.textContent = "Android";
      try {
        const updater = window.Capacitor?.Plugins?.ImmigreUpdate;
        const installed = await updater?.getVersion?.();
        const versionName = String(installed?.versionName || "").trim();
        setVersion(`4.0 · La V4${versionName ? ` · build ${versionName}` : ""}`);
      } catch {
        setVersion("4.0 · La V4");
      }
      return;
    }

    if (platform.isIos) {
      platformElement.textContent = platform.isStandalone ? "iOS · PWA installée" : "iOS · Version web";
      setVersion("4.0 · La V4");
      return;
    }

    platformElement.textContent = platform.isStandalone ? "PWA installée" : "Version web";
    setVersion("4.0 · La V4");
  }

  function openVersionHistory() {
    setView("settings");
    showSettingsSection("about");
    window.setTimeout(() => {
      $("#appVersionHistory").open = true;
      $("#appV3PatchNotes").open = true;
      $(".app-settings-version-card")?.scrollIntoView({
        behavior: state.reducedMotion ? "auto" : "smooth",
        block: "start",
      });
    }, 80);
  }

  async function clearImageCache() {
    const status = $("#appSettingsStatus");
    try {
      const names = (await caches.keys()).filter((name) => name.startsWith("immigre-social-images-"));
      const counts = await Promise.all(names.map(async (name) => (await caches.open(name)).keys().then((keys) => keys.length)));
      const total = counts.reduce((sum, count) => sum + count, 0);
      await Promise.all(names.map((name) => caches.delete(name)));
      const message = total ? `${total} image${total > 1 ? "s" : ""} retirée${total > 1 ? "s" : ""} du cache.` : "Le cache des images était déjà vide.";
      if (status) status.textContent = message;
      showToast(message);
    } catch {
      if (status) status.textContent = "Le cache ne peut pas être vidé ici.";
      showToast("Impossible de vider le cache.", "error");
    }
  }

  function updatePushWelcome() {
    const welcome = $("#appPushWelcome");
    if (!welcome) return;
    const shouldShow = Boolean(
      state.user &&
      state.pushSupported &&
      state.pushConfigured &&
      !state.pushEnabled &&
      localStorage.getItem(pushPromptStorageKey()) !== "1"
    );
    if (shouldShow && welcome.hidden) {
      const waitMs = launchPromptDelayMs - performance.now();
      if (waitMs > 0) { clearTimeout(state.pushWelcomeTimer); state.pushWelcomeTimer = setTimeout(updatePushWelcome, waitMs + 50); return; }
      if (launchPromptAlreadyShown()) return;
      markLaunchPromptShown();
    }
    welcome.hidden = !shouldShow;
    document.body.classList.toggle("app-push-welcome-open", shouldShow);
  }

  // One welcome popup per launch: secondary popups wait for a later launch.
  const launchPromptDelayMs = 5000;
  const launchPromptSelector = "#appActivityConsent:not([hidden]), #appDailyVote:not([hidden]), #appPushWelcome:not([hidden]), #appInstallGuide:not([hidden]), #hubCalendarPushPrompt:not([hidden]), #hubUpgrade:not([hidden])";

  function markLaunchPromptShown() {
    document.documentElement.dataset.launchPromptShown = "1";
  }

  function launchPromptAlreadyShown() {
    if (document.body.classList.contains("kqm-immersive") || document.body.dataset.appScreen === "kafmillion") return true;
    return document.documentElement.dataset.launchPromptShown === "1" || Boolean($(launchPromptSelector));
  }

  function dismissPushWelcome() {
    localStorage.setItem(pushPromptStorageKey(), "1");
    const welcome = $("#appPushWelcome");
    if (welcome) welcome.hidden = true;
    document.body.classList.remove("app-push-welcome-open");
  }

  function showInstallGuide() {
    const guide = $("#appInstallGuide");
    if (!guide) return;
    if (platform.isNativeApp || platform.isStandalone) return;
    const iosSafari = platform.isIos && platform.isIosSafari;
    $("#appInstallGuideAndroid").hidden = !platform.isAndroid;
    $("#appInstallGuideIos").hidden = !iosSafari;
    $("#appInstallGuideIosBrowser").hidden = !platform.isIos || iosSafari;
    $("#appInstallGuideOther").hidden = platform.isAndroid || platform.isIos;
    $("#appInstallGuideTitle").textContent = platform.isIos
      ? "Ajoute l’app à ton écran d’accueil"
      : "Installe Immigré App sur ton téléphone";
    const nativeButton = $("#appInstallGuideNative");
    nativeButton.hidden = !platform.isAndroid && !state.deferredInstallPrompt;
    nativeButton.textContent = platform.isAndroid ? "Installer sur Android" : "Installer maintenant";
    guide.hidden = false;
    guide.querySelector(".app-install-guide-card").scrollTop = 0;
    $("#appInstallDismiss").focus({ preventScroll: true });
    document.body.classList.add("app-install-guide-open");
    markLaunchPromptShown();
  }

  function dismissInstallGuide() {
    localStorage.setItem("immigre-social-install-guide-seen", String(Date.now()));
    const url = new URL(window.location.href);
    if (url.searchParams.has("install")) {
      url.searchParams.delete("install");
      window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    }
    const guide = $("#appInstallGuide");
    if (guide) guide.hidden = true;
    document.body.classList.remove("app-install-guide-open");
  }

  async function copyInstallLink() {
    const installUrl = `${window.location.origin}/social-app/?install=1`;
    try {
      await navigator.clipboard.writeText(installUrl);
      showToast("Lien copié. Ouvre-le dans Safari.");
    } catch {
      window.prompt("Copie ce lien puis ouvre-le dans Safari :", installUrl);
    }
  }

  async function installFromGuide() {
    if (!state.deferredInstallPrompt) return showToast("Utilise les étapes affichées pour ajouter Immigré App à ton écran d'accueil.");
    state.deferredInstallPrompt.prompt();
    await state.deferredInstallPrompt.userChoice;
    state.deferredInstallPrompt = null;
    $("#appInstall").hidden = true;
    dismissInstallGuide();
  }

  function urlBase64ToUint8Array(value) {
    const normalized = String(value || "").replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
  }

  function withTimeout(promise, milliseconds, message) {
    let timeoutId = 0;
    return Promise.race([
      Promise.resolve(promise).finally(() => window.clearTimeout(timeoutId)),
      new Promise((_, reject) => { timeoutId = window.setTimeout(() => reject(new Error(message)), milliseconds); }),
    ]);
  }

  async function pushRegistration() {
    if (!("serviceWorker" in navigator)) throw new Error("Service de notifications indisponible.");
    return withTimeout(navigator.serviceWorker.ready, 8000, "Le service de notifications ne répond pas. Relance l’application.");
  }

  async function loadPushConfig() {
    state.pushCheckedAt = Date.now();
    const hasPushApis = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    const nativePlugin = nativeNotificationsPlugin();
    state.nativePushSupported = false;
    state.nativePushEnabled = false;
    state.nativePushPermission = "prompt";
    if (nativePlugin) {
      try {
        const nativeStatus = await nativePlugin.getStatus();
        state.nativePushSupported = nativeStatus?.supported !== false;
        state.nativePushEnabled = Boolean(nativeStatus?.granted);
        state.nativePushPermission = String(nativeStatus?.permission || (nativeStatus?.granted ? "granted" : "prompt"));
      } catch {
        state.nativePushSupported = false;
      }
    }
    state.webPushSupported = hasPushApis && (!platform.isIos || platform.isStandalone);
    state.pushSupported = state.nativePushSupported || state.webPushSupported;
    state.pushStatus = state.pushSupported ? "loading" : "unsupported";
    updatePushButton();
    if (!state.user || state.loggingOut || !state.pushSupported) {
      state.pushConfigured = false;
      state.pushEnabled = false;
      updatePushButton();
      return;
    }
    if (nativePlugin) {
      try {
        let token = "";
        if (state.nativePushEnabled) {
          const tokenResult = await nativePlugin.getToken();
          token = String(tokenResult?.token || "").trim();
        }
        state.nativeFcmToken = token;
        const tokenQuery = token ? `&fcmToken=${encodeURIComponent(token)}` : "";
        const data = await api(null, `?view=push-config${tokenQuery}`);
        state.pushConfigured = Boolean(data.nativeConfigured);
        let subscribed = Boolean(token && data.nativeSubscribed);
        if (!state.loggingOut && state.pushConfigured && state.nativePushEnabled && token && !subscribed) {
          await api({ action: "subscribe-fcm", token, device: userAgent.slice(0, 120) });
          subscribed = true;
        }
        state.pushEnabled = Boolean(state.pushConfigured && state.nativePushEnabled && subscribed);
        state.pushStatus = state.pushEnabled ? "enabled" : state.pushConfigured ? "ready" : "error";
        updatePushButton();
      } catch {
        state.pushConfigured = false;
        state.pushEnabled = false;
        state.pushStatus = "error";
        updatePushButton();
      }
      return;
    }
    if (!state.webPushSupported) {
      state.pushConfigured = false;
      state.pushEnabled = false;
      state.pushStatus = state.nativePushSupported ? "error" : "unsupported";
      updatePushButton();
      return;
    }
    try {
      const registration = await pushRegistration();
      let subscription = await registration.pushManager.getSubscription();
      const endpoint = subscription?.endpoint ? `&endpoint=${encodeURIComponent(subscription.endpoint)}` : "";
      const data = await api(null, `?view=push-config${endpoint}`);
      const webConfigured = Boolean(data.configured && data.publicKey);
      state.pushConfigured = webConfigured;
      state.vapidPublicKey = data.publicKey || "";
      if (webConfigured) {
        if (!subscription && state.nativePushSupported && state.nativePushEnabled) {
          subscription = await withTimeout(registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(state.vapidPublicKey),
          }), 8000, "Impossible de restaurer l'abonnement Android.");
        }
        let webEnabled = Boolean(subscription && data.subscribed);
        if (!state.loggingOut && subscription && !data.subscribed) {
          await api({ action: "subscribe-push", subscription: subscription.toJSON() });
          webEnabled = true;
        }
        state.pushEnabled = webEnabled && (!state.nativePushSupported || state.nativePushEnabled);
      } else {
        state.pushEnabled = false;
      }
      state.pushStatus = state.pushEnabled ? "enabled" : "ready";
      updatePushButton();
    } catch {
      state.pushConfigured = false;
      state.pushEnabled = false;
      state.pushStatus = "error";
      updatePushButton();
    }
  }

  async function togglePushNotifications(forceEnable = false) {
    if (!state.user) { openAuth("login"); return false; }
    if (!state.pushSupported) { showToast("Les notifications push ne sont pas disponibles sur cet appareil.", "error"); return false; }
    if (state.loggingOut) return false;
    if (forceEnable && state.pushEnabled) return true;
    if (state.pushBusy) return false;
    state.pushBusy = true;
    updatePushButton();
    try {
      const nativePlugin = nativeNotificationsPlugin();
      if (nativePlugin) {
        let nativeStatus = await nativePlugin.getStatus();
        if (nativeStatus?.granted && state.pushEnabled && !forceEnable) {
          await nativePlugin.openSettings();
          showToast("Règle les notifications dans Android.");
          return true;
        }
        dismissPushWelcome();
        if (!nativeStatus?.granted && nativeStatus?.permission === "denied") {
          await nativePlugin.openSettings();
          throw new Error("Autorise Immigré App dans les réglages Android.");
        }
        if (!nativeStatus?.granted) nativeStatus = await nativePlugin.requestPermission();
        state.nativePushSupported = nativeStatus?.supported !== false;
        state.nativePushEnabled = Boolean(nativeStatus?.granted);
        state.nativePushPermission = String(nativeStatus?.permission || (nativeStatus?.granted ? "granted" : "denied"));
        if (!state.nativePushEnabled) throw new Error("Permission de notification refusée.");
        const tokenResult = await nativePlugin.getToken();
        const token = String(tokenResult?.token || "").trim();
        if (!token) throw new Error("Firebase n'a pas fourni de jeton à cet Android.");
        await api({ action: "subscribe-fcm", token, device: userAgent.slice(0, 120) });
        state.nativeFcmToken = token;
        state.pushConfigured = true;
        state.pushEnabled = true;
        state.pushStatus = "enabled";
        localStorage.setItem(pushPromptStorageKey(), "1");
        showToast("Notifications Android activées.");
        updatePushButton();
        return true;
      }
      let subscription = null;
      let registration = null;
      if (!state.pushEnabled) {
        if (Notification.permission === "denied") throw new Error("Les notifications sont bloquées dans les réglages du navigateur.");
        if (Notification.permission !== "granted") {
          const permission = await Notification.requestPermission();
          if (permission !== "granted") throw new Error("Permission de notification refusée.");
        }
      }
      registration = await pushRegistration();
      subscription = await withTimeout(registration.pushManager.getSubscription(), 5000, "Impossible de vérifier les notifications.");
      if (state.pushEnabled && subscription && !forceEnable) {
        await api({ action: "unsubscribe-push", endpoint: subscription.endpoint });
        await subscription.unsubscribe();
        state.pushEnabled = false;
        showToast("Notifications désactivées.");
      } else {
        subscription = subscription || await withTimeout(registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(state.vapidPublicKey),
        }), 8000, "L’abonnement aux notifications a expiré. Réessaie.");
        await api({ action: "subscribe-push", subscription: subscription.toJSON() });
        state.pushEnabled = true;
        localStorage.setItem(pushPromptStorageKey(), "1");
        showToast("Notifications activées sur cet appareil.");
      }
      updatePushButton();
      if (state.pushEnabled) dismissPushWelcome();
      return state.pushEnabled;
    } catch (error) {
      showToast(error.message || "Impossible de modifier les notifications.", "error");
      return false;
    } finally {
      state.pushBusy = false;
      updatePushButton();
    }
  }

  async function sendPushTest() {
    if (!state.pushEnabled || state.pushBusy) return;
    const button = $("#appSettingsPushTest");
    button.disabled = true;
    try {
      const nativePlugin = nativeNotificationsPlugin();
      if (nativePlugin) {
        const tokenResult = state.nativeFcmToken ? { token: state.nativeFcmToken } : await nativePlugin.getToken();
        const token = String(tokenResult?.token || "").trim();
        if (!token) throw new Error("Jeton Firebase Android introuvable.");
        const nativeData = await api({ action: "test-push", fcmToken: token });
        if (!nativeData.delivered) throw new Error("La notification Android n’a pas pu être livrée.");
        showToast("Notification Firebase de test envoyée.");
        return;
      }
      const registration = await pushRegistration();
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) throw new Error("Cet appareil n'a pas d'abonnement push actif.");
      let data;
      try {
        data = await api({ action: "test-push", endpoint: subscription.endpoint });
      } catch (firstError) {
        if (!platform.isAndroid || !state.vapidPublicKey) throw firstError;
        await subscription.unsubscribe().catch(() => false);
        subscription = await withTimeout(registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(state.vapidPublicKey),
        }), 8000, "Impossible de recréer la liaison Android.");
        await api({ action: "subscribe-push", subscription: subscription.toJSON() });
        data = await api({ action: "test-push", endpoint: subscription.endpoint });
      }
      if (!data.delivered) throw new Error("La notification n’a pas pu être livrée à cet appareil.");
      showToast("Notification distante de test envoyée.");
    } catch (error) {
      showToast(error.message || "Test de notification impossible.", "error");
    } finally {
      button.disabled = false;
    }
  }

  async function loadSession() {
    try {
      const data = await api(null, "?view=session");
      if (!Object.prototype.hasOwnProperty.call(data, "user")) throw new Error("La session n’a pas pu être vérifiée. Réessaie dans quelques secondes.");
      setUser(data.user);
    } catch (error) {
      showToast(error.message, "error");
    }
  }

  async function loadFeed({ silent = false } = {}) {
    if (state.feedRequest) return state.feedRequest;
    const feed = $("#appFeed");
    const scrollTop = appScrollTop();
    if (!silent && !state.posts.length) feed.innerHTML = `<div class="app-feed-skeleton" aria-label="Chargement du fil" aria-busy="true">${Array.from({ length: 3 }, (_, index) => `<article style="--skeleton-index:${index}"><span></span><div><i></i><i></i></div><b></b><em></em></article>`).join("")}</div>`;
    state.feedRequest = (async () => { try {
      const data = await api(null, "?view=social-feed");
      if (!Array.isArray(data.posts)) throw new Error("La réponse du fil est incomplète.");
      const posts = Array.isArray(data.posts) ? data.posts : [];
      if (silent && state.posts.length && JSON.stringify(posts) !== state.feedFingerprint) {
        const known = new Set(state.posts.map(post => post.id));
        window.ImmigreSocialComfort.pending(feed, posts.filter(post => !known.has(post.id)).length, () => { syncPosts(posts); renderFeed(); scrollAppTo(0); });
        return;
      }
      const changed = syncPosts(posts);
      if (data.user) setUser(data.user);
      if (changed || !feed.querySelector(".app-post")) renderFeed();
      if (silent && changed && state.screen === "feed") {
        requestAnimationFrame(() => scrollAppTo(scrollTop));
      }
    } catch (error) {
      if (!state.posts.length) feed.innerHTML = `<div class="app-empty"><strong>Le fil n’a pas pu être chargé.</strong><span>${escapeHtml(error.message)}</span><button type="button" class="app-button app-button-small" data-app-retry-feed>Réessayer</button></div>`;
      else if (!silent) showToast("Actualisation impossible pour le moment. Tes publications restent affichées.", "error");
    } finally {
      state.feedRequest = null;
    } })();
    return state.feedRequest;
  }

  function syncPosts(posts) {
    window.ImmigreSocialComfort?.hidePending($("#appFeed"));
    const nextPosts = Array.isArray(posts) ? posts : state.posts;
    const fingerprint = JSON.stringify(nextPosts);
    const changed = fingerprint !== state.feedFingerprint;
    state.posts = nextPosts;
    state.feedFingerprint = fingerprint;
    if (state.postDetailId && !$("#appPostDetail")?.hidden) {
      const focusedPost = nextPosts.find((post) => String(post.id) === state.postDetailId);
      if (focusedPost) {
        state.postDetailPost = focusedPost;
        renderPostDetailContent();
      }
    }
    return changed;
  }

  function renderFeed() {
    const query = state.search.trim().toLocaleLowerCase();
    let posts = query
      ? state.posts.filter((post) => `${post.author} ${post.displayName} ${post.body}`.toLocaleLowerCase().includes(query))
      : state.posts;
    if (state.hashtag) posts = posts.filter((post) => postHasHashtag(post, state.hashtag));
    const hashtagBanner = state.hashtag
      ? `<div class="app-hashtag-banner"><span><small>Posts avec</small><strong>#${escapeHtml(state.hashtag)}</strong></span><button type="button" data-app-hashtag-clear aria-label="Retirer le filtre">×</button></div>`
      : "";
    renderQuickCompose();
    window.ImmigreSocialComfort.render($("#appFeed"), hashtagBanner + (posts.length
      ? posts.map(renderPost).join("")
      : `<div class="app-empty"><strong>${query || state.hashtag ? "Aucun résultat." : "Le fil est encore silencieux."}</strong><span>${state.hashtag ? "Aucun post récent avec ce hashtag." : "Publie quelque chose pour lancer la conversation."}</span></div>`));
    prioritizeFeedImages();
  }

  function prioritizeFeedImages() {
    $$("#appFeed img").slice(0, 6).forEach((image, index) => {
      image.loading = "eager";
      image.decoding = "async";
      if (index < 2) image.fetchPriority = "high";
    });
  }

  function postMediaItems(source) {
    if (Array.isArray(source.media)) return source.media.slice(0, 4);
    return source.mediaUrl ? [{ url: source.mediaUrl, type: source.mediaType || "image", publicId: source.mediaPublicId || "" }] : [];
  }

  function renderPostMediaItem(item, author) {
    if (item.type === "video") {
      const poster = videoPosterUrl(item.url);
      return `<div class="app-post-media-item app-post-video"><video src="${escapeHtml(compatibleCloudinaryVideoUrl(item.url))}"${poster ? ` poster="${escapeHtml(poster)}"` : ""} controls playsinline webkit-playsinline preload="none"></video>${poster ? `<button type="button" class="app-video-preview" data-app-video-start aria-label="Lire la vidéo">${videoPreviewImage(item.url, `Aperçu de la vidéo publiée par ${author}`)}<span aria-hidden="true">▶</span></button>` : ""}<button type="button" class="app-media-expand" data-app-media-open="${escapeHtml(item.url)}" data-app-media-type="video" aria-label="Agrandir la vidéo" title="Agrandir">⛶</button></div>`;
    }
    if (item.type === "voice") return `<div class="app-post-media-item app-post-audio">${window.ImmigreVoice.render(item.url, author)}</div>`;
    if (item.type === "audio") {
      return `<div class="app-post-media-item app-post-audio"><audio src="${escapeHtml(item.url)}" controls preload="none"></audio></div>`;
    }
    return `<button type="button" class="app-post-media-item app-media-open" data-app-media-open="${escapeHtml(item.url)}" data-app-media-type="image"><img src="${escapeHtml(compatibleCloudinaryImageUrl(item.url))}" alt="Média publié par ${escapeHtml(author)}" loading="lazy" decoding="async" /></button>`;
  }

  function renderPostMedia(source) {
    const items = postMediaItems(source);
    if (!items.length) return "";
    const markup = `<div class="app-post-media${items.length > 1 ? " app-post-gallery" : ""}" data-media-count="${items.length}">${items.map((item) => renderPostMediaItem(item, source.author)).join("")}</div>`;
    if (items.length < 2) return markup;
    return `<div class="app-carousel">${markup}<span class="app-carousel-count" aria-hidden="true">1/${items.length}</span><div class="app-carousel-dots" aria-hidden="true">${items.map((item, index) => `<i${index ? "" : ` class="is-active"`}></i>`).join("")}</div></div>`;
  }

  function renderCommentMedia(comment) {
    if (comment?.mediaUrl && comment.mediaType === "voice") return window.ImmigreVoice.render(comment.mediaUrl, comment.displayName || comment.username);
    if (!comment?.mediaUrl || !["image", "video"].includes(comment.mediaType)) return "";
    if (comment.mediaType === "video") {
      const poster = videoPosterUrl(comment.mediaUrl);
      return `<div class="app-comment-media is-video"><video src="${escapeHtml(compatibleCloudinaryVideoUrl(comment.mediaUrl))}"${poster ? ` poster="${escapeHtml(poster)}"` : ""} muted playsinline webkit-playsinline preload="none"></video>${poster ? `<button type="button" class="app-video-preview" data-app-media-open="${escapeHtml(comment.mediaUrl)}" data-app-media-type="video" aria-label="Ouvrir la vidéo">${videoPreviewImage(comment.mediaUrl)}<span aria-hidden="true">▶</span></button>` : ""}</div>`;
    }
    return `<button type="button" class="app-comment-media" data-app-media-open="${escapeHtml(comment.mediaUrl)}" data-app-media-type="image" aria-label="Agrandir l'image"><img src="${escapeHtml(compatibleCloudinaryImageUrl(comment.mediaUrl))}" alt="Média de la réponse" loading="lazy" decoding="async" /></button>`;
  }

  function renderCommentYoutube(comment) {
    const id = youtubeVideoIdFromUrl(comment?.linkPreviewUrl || "");
    if (!id) return "";
    return `<div class="app-comment-youtube"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?playsinline=1&rel=0" title="Vidéo YouTube partagée" loading="lazy" allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>`;
  }

  function sharedTrackMarkup(source) {
    const id = String(source?.sharedTrackId || "");
    if (!id) return "";
    const track = window.ImmigreExperienceBridge?.catalog?.()?.find((item) => String(item.id) === id);
    if (!track) return `<div class="app-post-track is-missing" data-app-shared-track="${escapeHtml(id)}"><span>♪</span><strong>Titre partagé</strong></div>`;
    const accent = window.ImmigreExperienceBridge?.accent?.(track) || "#ff6a3d";
    return `<button type="button" class="app-post-track" data-app-post-track="${escapeHtml(track.id)}" style="--track-accent:${escapeHtml(accent)}" aria-label="Écouter ${escapeHtml(track.title)}"><img src="${escapeHtml(track.artwork || "/assets/logos/immigre-production-logo.png")}" alt="" loading="lazy" decoding="async" /><span><small>EN ÉCOUTE</small><strong>${escapeHtml(track.title)}</strong><em>${escapeHtml(track.account || track.artist || "Immigré Production")}</em></span><b aria-hidden="true">▶</b></button>`;
  }

  // The most appreciated direct reply (then the latest one) is shown under the post, like on X.
  function replyPeekMarkup(post, comments) {
    const roots = comments.filter((comment) => !comment.parentId && String(comment.body || "").trim());
    if (!roots.length) return "";
    const score = (comment) => (Number(comment.reactionKeurCount) || 0) + (Number(comment.reactionOuinouinCount) || 0);
    const best = roots.reduce((top, comment) => score(comment) > score(top) || (score(comment) === score(top) && String(comment.createdAt) > String(top.createdAt)) ? comment : top);
    const more = comments.length > 1 ? `<em>Voir les ${comments.length} réponses</em>` : "";
    // A div, not a button: the reply can hold @mentions and #hashtags, which are buttons themselves.
    return `<div class="app-reply-peek" role="button" tabindex="0" data-app-reply-peek="${escapeHtml(post.id)}" data-comment-id="${escapeHtml(best.id)}">${avatarMarkup(best.avatarUrl, best.displayName || best.username)}<span><strong>${escapeHtml(best.displayName || best.username)}</strong><span class="app-reply-peek-body">${formatText(String(best.body).slice(0, 180))}</span>${more}</span></div>`;
  }

  function renderPost(post) {
    const source = post.isRepost && post.original ? post.original : post;
    const comments = Array.isArray(post.comments) ? post.comments : [];
    const poll = source.poll || post.poll;
    const media = renderPostMedia(source);
    const pollMarkup = poll ? renderPoll(source.id, poll) : "";
    const commentsMarkup = comments.length
      ? renderCommentTree(comments, post.id)
      : `<p class="app-comments-empty">Pas encore de réponse.</p>`;
    return `
      <article class="app-post" data-app-post="${escapeHtml(post.id)}" style="--post-accent:${post.reaction === "keur" ? "var(--app-pink)" : post.reaction === "ouinouin" ? "#ffc857" : "var(--app-orange)"}">
        ${post.isRepost ? `<div class="app-repost-label">${post.body ? "❝" : "↻"} ${escapeHtml(post.author)} ${post.body ? "a cité ce post" : "a repartagé"}</div>` : ""}
        <div class="app-post-head">
          <button type="button" class="app-avatar-button" data-app-profile-id="${escapeHtml(source.authorId)}" data-app-profile-username="${escapeHtml(source.author)}" aria-label="Ouvrir le profil de ${escapeHtml(source.author)}">${frameAvatarMarkup(source, source.author)}</button>
          <div class="app-post-meta">
            <button type="button" data-app-profile-id="${escapeHtml(source.authorId)}" data-app-profile-username="${escapeHtml(source.author)}"><strong>${escapeHtml(source.displayName || source.author)}</strong></button>
            <span>@${escapeHtml(source.author)} · ${escapeHtml(shortDate(source.createdAt))}</span>
            ${source.bio ? `<small class="app-post-bio">${escapeHtml(source.bio)}</small>` : ""}
          </div>
          ${state.user?.id === post.authorId ? `<button type="button" class="app-icon-button app-post-delete" data-action="delete-post" data-post-id="${escapeHtml(post.id)}" aria-label="Supprimer le post">⋯</button>` : ""}
        </div>
        ${post.isRepost && post.body ? `<p class="app-post-body">${formatText(post.body)}</p>` : ""}
        ${post.isRepost ? `<div class="app-embedded-post">` : ""}
        ${post.pinned ? `<div class="app-pinned-label">📌 Épinglé sur le profil</div>` : ""}
        ${source.body ? `<div class="app-post-body">${window.ImmigreSocialComfort.text(source.body, formatText(source.body))}</div>` : ""}
        ${youtubeEmbedsMarkup(source.linkPreviewUrl || source.body)}
        ${media}
        ${sharedTrackMarkup(source)}
        ${pollMarkup}
        ${post.isRepost ? `</div>` : ""}
        <div class="app-post-actions">
          ${actionButton("comment", postActionIcon("comment"), comments.length, false, post.id)}
          ${actionButton("repost", postActionIcon("repost"), post.repostCount, post.reposted, post.id)}
          <button type="button" class="app-action app-action-quote" data-app-quote-post="${escapeHtml(source.id)}" aria-label="Citer ce post" title="Citer ce post"><span>${postActionIcon("quote")}</span></button>
          ${actionButton("keur", `<img src="/assets/daily-vote/keur-keur.png" alt="" />`, post.reactionKeurCount, post.reaction === "keur", post.id, "keur")}
          ${actionButton("ouin", `<img src="/assets/daily-vote/ouin-ouin.jpg" alt="" />`, post.reactionOuinouinCount, post.reaction === "ouinouin", post.id, "ouinouin")}
          ${state.user?.id === post.authorId ? actionButton("pin", postActionIcon("pin"), "", post.pinned, post.id) : ""}
        </div>
        ${replyPeekMarkup(post, comments)}
        <details class="app-comments">
          <summary>Réponses${comments.length ? ` · ${comments.length}` : ""}</summary>
          <div class="app-comment-list">${commentsMarkup}</div>
          ${state.user ? `<form class="app-comment-form" data-post-id="${escapeHtml(post.id)}"><input name="body" maxlength="500" placeholder="Répondre..." /><div class="app-comment-mention-menu" hidden></div><button type="button" class="app-emote-open" data-app-emote-open aria-label="Ajouter une emote" title="Emotes">☺</button><label class="app-comment-media-picker" aria-label="Ajouter une image, un GIF ou une vidéo"><span aria-hidden="true">🖼️</span><input type="file" data-app-comment-media accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,.mov" /></label><span class="app-comment-media-preview" hidden></span><span class="app-comment-youtube-preview" hidden></span><button type="button" class="comment-voice-button" data-comment-voice aria-label="Enregistrer une réponse vocale" aria-expanded="false">🎙</button><button type="submit" aria-label="Envoyer">➤</button></form>` : `<button class="app-login-link" type="button" data-open-auth="login">Konnecte-toi pour répondre</button>`}
          <p class="app-typing" data-app-typing-post="${escapeHtml(post.id)}" hidden></p>
        </details>
      </article>`;
  }

  function replaceAppPost(postId, posts, pulseSelector = "", action = "") {
    const wantedId = String(postId || "");
    const nextPost = posts.find((post) => String(post.id) === wantedId)
      || posts.find((post) => post.comments?.some((comment) => String(comment.id) === wantedId));
    const currentPost = nextPost ? $(`[data-app-post="${CSS.escape(nextPost.id)}"]`) : null;
    if (!nextPost || !currentPost) return false;
    const template = document.createElement("template");
    template.innerHTML = renderPost(nextPost);
    const nextMarkup = template.content.firstElementChild;
    const source = nextPost.isRepost ? nextPost.original : nextPost;
    const sourceId = source?.id || nextPost.id;
    const pulse = (element) => {
      element?.classList.add("app-interaction-pulse");
      window.setTimeout(() => element?.classList.remove("app-interaction-pulse"), 700);
    };
    const copyButton = (currentButton, nextButton) => {
      if (!currentButton || !nextButton) return;
      currentButton.className = nextButton.className;
      currentButton.innerHTML = nextButton.innerHTML;
      currentButton.setAttribute("aria-label", nextButton.getAttribute("aria-label") || "");
      currentButton.setAttribute("title", nextButton.getAttribute("title") || "");
      pulse(currentButton);
    };

    if (action === "toggle-post-reaction") {
      ["keur", "ouinouin"].forEach((reaction) => {
        copyButton(
          currentPost.querySelector(`[data-action="toggle-post-reaction"][data-post-id="${CSS.escape(sourceId)}"][data-reaction="${reaction}"]`),
          nextMarkup?.querySelector(`[data-action="toggle-post-reaction"][data-post-id="${CSS.escape(sourceId)}"][data-reaction="${reaction}"]`),
        );
      });
      return true;
    }

    if (action === "vote-poll") {
      const currentPoll = $(".app-poll", currentPost);
      const nextPoll = nextMarkup?.querySelector(".app-poll");
      if (currentPoll && nextPoll) {
        currentPoll.replaceWith(nextPoll);
        pulse(nextPoll);
        return true;
      }
      return false;
    }

    if (action === "toggle-comment-reaction") {
      ["keur", "ouinouin"].forEach((reaction) => {
        copyButton(
          currentPost.querySelector(`[data-action="toggle-comment-reaction"][data-comment-id="${CSS.escape(pulseSelector)}"][data-reaction="${reaction}"]`),
          nextMarkup?.querySelector(`[data-action="toggle-comment-reaction"][data-comment-id="${CSS.escape(pulseSelector)}"][data-reaction="${reaction}"]`),
        );
      });
      return true;
    }

    if (["add-post-comment", "update-post-comment", "delete-post-comment"].includes(action)) {
      const currentComments = $(".app-comment-list", currentPost);
      const nextComments = nextMarkup?.querySelector(".app-comment-list");
      const currentSummary = $("details.app-comments > summary", currentPost);
      const nextSummary = nextMarkup?.querySelector("details.app-comments > summary");
      if (currentComments && nextComments) window.ImmigreSocialComfort.render(currentComments, nextComments.innerHTML);
      if (currentSummary && nextSummary) currentSummary.textContent = nextSummary.textContent;
      pulse(currentComments || currentPost);
      return true;
    }

    const currentActions = $(".app-post-actions", currentPost);
    const nextActions = nextMarkup?.querySelector(".app-post-actions");
    if (currentActions && nextActions) {
      currentActions.innerHTML = nextActions.innerHTML;
      pulse(currentActions);
      return true;
    }
    return false;
  }

  function postActionIcon(name) {
    const paths = {
      comment: '<path d="M20 11.5a7.5 7.5 0 0 1-10.9 6.7L4.5 19.5l1.3-4.2A7.5 7.5 0 1 1 20 11.5z"/>',
      repost: '<path d="M17 3.5 20 6.5l-3 3"/><path d="M4 11.5v-1a4 4 0 0 1 4-4h12"/><path d="M7 20.5 4 17.5l3-3"/><path d="M20 12.5v1a4 4 0 0 1-4 4H4"/>',
      quote: '<path fill="currentColor" stroke="none" d="M4.5 8.5A1.5 1.5 0 0 1 6 7h3a1.5 1.5 0 0 1 1.5 1.5V12c0 3.2-1.5 5.3-4.4 6.3l-.7-1.5c1.6-.7 2.5-1.8 2.7-3.3H6A1.5 1.5 0 0 1 4.5 12zm9 0A1.5 1.5 0 0 1 15 7h3a1.5 1.5 0 0 1 1.5 1.5V12c0 3.2-1.5 5.3-4.4 6.3l-.7-1.5c1.6-.7 2.5-1.8 2.7-3.3H15a1.5 1.5 0 0 1-1.5-1.5z"/>',
      pin: '<path d="M9 4.5h6l-1 5 3 3v1.5H7V12.5l3-3z"/><path d="M12 15v5"/>',
    }[name];
    return `<svg class="app-action-icon" viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
  }

  function actionButton(kind, icon, count, active, postId, reaction = "") {
    const label = kind === "comment" ? "Répondre" : kind === "repost" ? "Retweeter" : kind === "keur" ? "Réaction keur" : kind === "ouin" ? "Réaction ouin ouin" : kind === "pin" ? (active ? "Désépingler le post" : "Épingler sur le profil") : "Ajouter aux favoris";
    const action = kind === "comment" ? "" : kind === "keur" || kind === "ouin" ? "toggle-post-reaction" : kind === "pin" ? "toggle-pin-post" : `toggle-post-${kind}`;
    return `<button type="button" class="app-action app-action-${kind}${active ? " is-active" : ""}" ${action ? `data-action="${action}" data-post-id="${escapeHtml(postId)}"${reaction ? ` data-reaction="${reaction}"` : ""}` : `data-scroll-comments="${escapeHtml(postId)}"`} aria-label="${label}" title="${label}"><span>${icon}</span>${count ? `<b>${escapeHtml(count)}</b>` : ""}</button>`;
  }

  function renderCommentTree(comments, postId, parentId = "", depth = 0) {
    if (depth > 24) return "";
    return window.ImmigreSocialComfort.fold(comments
      .filter((comment) => (comment.parentId || "") === parentId)
      .map((comment) => `${renderComment(comment, postId, depth)}${renderCommentTree(comments, postId, comment.id, depth + 1)}`)
      , `${postId}:${parentId || "root"}`);
  }

  function renderComment(comment, postId, depth = 0) {
    const ownerTools = state.user?.id === comment.userId
      ? `<div class="app-comment-owner-tools"><button type="button" data-app-edit-comment="${escapeHtml(comment.id)}">Modifier</button><button type="button" data-app-delete-comment="${escapeHtml(comment.id)}">Supprimer</button></div>`
      : "";
    const editForm = state.user?.id === comment.userId
      ? `<form class="app-comment-edit-form" data-comment-id="${escapeHtml(comment.id)}" hidden><input name="body" maxlength="500" value="${escapeHtml(comment.body)}" required /><button type="button" class="app-emote-open" data-app-emote-open aria-label="Ajouter une emote" title="Emotes">☺</button><button type="submit">Enregistrer</button><button type="button" data-app-cancel-edit>Annuler</button></form>`
      : "";
    const reactionMarkup = `<div class="app-comment-reactions"><button type="button" class="app-comment-reaction${comment.reaction === "keur" ? " is-active" : ""}" data-action="toggle-comment-reaction" data-comment-id="${escapeHtml(comment.id)}" data-reaction="keur" aria-label="Réagir keur keur"><img src="/assets/daily-vote/keur-keur.png" alt="" />${comment.reactionKeurCount ? `<b>${escapeHtml(comment.reactionKeurCount)}</b>` : ""}</button><button type="button" class="app-comment-reaction${comment.reaction === "ouinouin" ? " is-active" : ""}" data-action="toggle-comment-reaction" data-comment-id="${escapeHtml(comment.id)}" data-reaction="ouinouin" aria-label="Réagir ouin ouin"><img src="/assets/daily-vote/ouin-ouin.jpg" alt="" />${comment.reactionOuinouinCount ? `<b>${escapeHtml(comment.reactionOuinouinCount)}</b>` : ""}</button></div>`;
    return `<div class="app-comment" data-app-comment-id="${escapeHtml(comment.id)}" style="--comment-depth:${Math.min(depth, 4)}"><button type="button" class="app-avatar-button" data-app-profile-id="${escapeHtml(comment.userId)}" data-app-profile-username="${escapeHtml(comment.username)}" aria-label="Ouvrir le profil de ${escapeHtml(comment.username)}">${frameAvatarMarkup(comment, comment.username)}</button><div><div class="app-comment-head"><button type="button" data-app-profile-id="${escapeHtml(comment.userId)}" data-app-profile-username="${escapeHtml(comment.username)}"><strong>${escapeHtml(comment.displayName)}</strong></button><small>@${escapeHtml(comment.username)} · ${escapeHtml(shortDate(comment.createdAt))}</small></div>${comment.body ? `<div class="app-comment-body" data-app-comment-body>${formatText(comment.body)}</div>` : ""}${renderCommentMedia(comment)}${renderCommentYoutube(comment)}${reactionMarkup}<div class="app-comment-tools">${ownerTools}<button type="button" class="app-comment-reply" data-app-reply-comment="${escapeHtml(comment.id)}">Répondre</button></div>${editForm}<form class="app-comment-form app-comment-reply-form" data-post-id="${escapeHtml(postId)}" data-parent-comment-id="${escapeHtml(comment.id)}" hidden><div class="social-reply-target"><span>Tu réponds à @${escapeHtml(comment.username)}</span><button type="button" data-cancel-comment-reply aria-label="Annuler la réponse ciblée">×</button></div><input name="body" maxlength="500" placeholder="Répondre à @${escapeHtml(comment.username)}..." /><div class="app-comment-mention-menu" hidden></div><button type="button" class="app-emote-open" data-app-emote-open aria-label="Ajouter une emote" title="Emotes">☺</button><label class="app-comment-media-picker" aria-label="Ajouter une image, un GIF ou une vidéo"><span aria-hidden="true">🖼️</span><input type="file" data-app-comment-media accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,.mov" /></label><span class="app-comment-media-preview" hidden></span><span class="app-comment-youtube-preview" hidden></span><button type="button" class="comment-voice-button" data-comment-voice aria-label="Enregistrer une réponse vocale" aria-expanded="false">🎙</button><button type="submit" aria-label="Envoyer la réponse">➤</button></form></div></div>`;
  }

  function pollResults(poll) {
    const options = Array.isArray(poll?.options) ? poll.options : [];
    const voterCounts = Array.from({ length: options.length }, () => 0);
    (Array.isArray(poll?.voters) ? poll.voters : []).forEach((voter) => {
      const optionIndex = Number(voter.optionIndex);
      if (Number.isInteger(optionIndex) && optionIndex >= 0 && optionIndex < voterCounts.length) {
        voterCounts[optionIndex] += 1;
      }
    });
    const counts = options.map((option, index) => {
      const declaredCount = Number(option?.count);
      const count = Number.isFinite(declaredCount) && declaredCount > 0 ? declaredCount : 0;
      return Math.max(count, voterCounts[index]);
    });
    const total = counts.reduce((sum, count) => sum + count, 0);
    const percentages = counts.map((count) => total ? Math.round((count / total) * 100) : 0);
    return { counts, percentages, total };
  }

  function renderPoll(postId, poll) {
    const { counts, percentages, total } = pollResults(poll);
    const voters = Array.isArray(poll.voters) ? poll.voters : [];
    const voterMarkup = voters.length
      ? poll.options.map((option, optionIndex) => {
        const names = voters.filter((voter) => Number(voter.optionIndex) === optionIndex).map((voter) => `@${escapeHtml(voter.username)}`);
        return `<div class="app-poll-voter-group"><strong>${escapeHtml(option.label)}</strong><span>${names.length ? names.join(", ") : "Aucun vote"}</span></div>`;
      }).join("")
      : `<span class="app-poll-no-voters">Aucun vote pour le moment.</span>`;
    return `<div class="app-poll"><strong>${escapeHtml(poll.question)}</strong>${poll.options.map((option, index) => {
      const percent = percentages[index];
      const count = counts[index];
      return `<button type="button" class="app-poll-option${poll.choice === index ? " is-selected" : ""}" data-action="vote-poll" data-post-id="${escapeHtml(postId)}" data-option-index="${index}" ${Number.isInteger(poll.choice) ? "disabled" : ""}><i style="width:${percent}%"></i><span>${escapeHtml(option.label)}</span><small>${count} vote${count > 1 ? "s" : ""} · ${percent}%</small></button>`;
    }).join("")}<button type="button" class="app-poll-voters-toggle" data-poll-voters="${escapeHtml(postId)}">Voir qui a voté</button><div class="app-poll-voters" data-poll-voters-panel="${escapeHtml(postId)}" hidden>${voterMarkup}</div></div>`;
  }

  function dailyVoteChoiceLabel(choice) {
    return choice === "keur" ? "team keur keur" : "team ouin ouin";
  }

  function renderDailyVoteSummary(data) {
    const counts = data?.counts || {};
    $("#appDailyVoteKeur").textContent = String(Number(counts.keur) || 0);
    $("#appDailyVoteOuin").textContent = String(Number(counts.ouin) || 0);
    $("#appDailyVoteChoice").textContent = data?.userChoice
      ? `Ton choix : ${dailyVoteChoiceLabel(data.userChoice)}.`
      : "";
    const voters = Array.isArray(data?.voters) ? data.voters : [];
    $("#appDailyVoteVoters").innerHTML = voters.length
      ? voters.map((voter) => `<span class="app-daily-vote-voter"><strong>@${escapeHtml(voter.username)}</strong> : ${escapeHtml(dailyVoteChoiceLabel(voter.choice))}</span>`).join("")
      : `<span class="app-daily-vote-voter">Aucun vote pour le moment.</span>`;
  }

  function openDailyVotePopup(mode = "prompt") {
    const modal = $("#appDailyVote");
    if (!modal) return;
    const isPrompt = mode === "prompt";
    modal.hidden = false;
    $("#appDailyVotePrompt").hidden = !isPrompt;
    $("#appDailyVoteResults").hidden = isPrompt;
    if (!isPrompt) renderDailyVoteSummary(state.dailyVote || { counts: {}, voters: [] });
    document.body.classList.add("app-daily-vote-open");
    if (isPrompt) markLaunchPromptShown();
  }

  function closeDailyVotePopup() {
    const modal = $("#appDailyVote");
    const wasOpen = Boolean(modal && !modal.hidden);
    if (modal) modal.hidden = true;
    document.body.classList.remove("app-daily-vote-open");
    // Le Wrap de fin d'année se lance une fois le vote du jour fait (wrap-immigre.js).
    if (wasOpen && state.dailyVote?.userChoice) document.dispatchEvent(new CustomEvent("immigre:daily-vote-closed"));
  }

  function renderKommuVote() {
    const card = $("#v4Vote");
    if (!card) return;
    const choice = state.dailyVote?.userChoice;
    card.hidden = !state.user || !state.dailyVote;
    card.querySelector(".v4-vote-options").hidden = Boolean(choice);
    card.querySelector("strong").textContent = choice ? (choice === "keur" ? "Team Keur keur" : "Team Ouin ouin") : "Ton humeur aujourd’hui ?";
    $("#v4Results").hidden = !choice;
  }

  async function loadDailyVoteData() {
    if (!state.user) {
      closeDailyVotePopup();
      return;
    }
    try {
      state.dailyVote = await api(null, "?view=daily-votes");
      renderKommuVote();
      document.dispatchEvent(new CustomEvent("immigre:daily-vote-state", { detail: { voted: Boolean(state.dailyVote?.userChoice) } }));
      if (Number(state.dailyVote?.kafpointsAwarded || 0) > 0) {
        window.dispatchEvent(new CustomEvent("immigre:kafpoints-refresh"));
      }
      const voteDay = new Date().toISOString().slice(0, 10);
      if (!state.dailyVote.userChoice && localStorage.getItem("immigre-daily-vote-prompted") !== voteDay && !launchPromptAlreadyShown()) {
        localStorage.setItem("immigre-daily-vote-prompted", voteDay);
        markLaunchPromptShown();
        openDailyVotePopup("prompt");
      }
    } catch (error) {
      showToast(error.message, "error");
    }
  }

  async function submitDailyVote(choice) {
    if (!state.user) return openAuth("login");
    if (state.dailyVote?.userChoice) return openDailyVotePopup("results");
    if (state.dailyVoteSubmitting) return;
    state.dailyVoteSubmitting = true;
    $$(`[data-app-daily-vote-choice]`).forEach((button) => { button.disabled = true; });
    try {
      state.dailyVote = await api({ action: "daily-vote", choice });
      renderKommuVote();
      renderDailyVoteSummary(state.dailyVote);
      openDailyVotePopup("results");
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      state.dailyVoteSubmitting = false;
      $$(`[data-app-daily-vote-choice]`).forEach((button) => { button.disabled = false; });
    }
  }

  function applyOptimisticReaction(button, body) {
    if (!["toggle-post-reaction", "toggle-comment-reaction"].includes(body.action)) return null;
    const post = button.closest("[data-app-post]");
    if (!post) return null;
    const isComment = body.action === "toggle-comment-reaction";
    const idAttribute = isComment ? "data-comment-id" : "data-post-id";
    const id = isComment ? body.commentId : body.postId;
    const selector = '[data-action="' + body.action + '"][' + idAttribute + '="' + CSS.escape(String(id || "")) + '"]';
    const buttons = $$(selector, post);
    if (buttons.length < 2) return null;
    const snapshot = buttons.map((item) => ({ item, className: item.className, innerHTML: item.innerHTML }));
    const clicked = buttons.find((item) => item.dataset.reaction === body.reaction);
    const other = buttons.find((item) => item !== clicked);
    if (!clicked || !other) return null;
    const countValue = (item) => Number(item.querySelector("b")?.textContent || 0);
    const setCount = (item, value) => {
      const next = Math.max(0, value);
      let count = item.querySelector("b");
      if (!count && next > 0) {
        count = document.createElement("b");
        item.append(count);
      }
      if (count) count.textContent = next ? String(next) : "";
    };
    const wasActive = clicked.classList.contains("is-active");
    const otherWasActive = other.classList.contains("is-active");
    if (wasActive) {
      clicked.classList.remove("is-active");
      setCount(clicked, countValue(clicked) - 1);
    } else {
      clicked.classList.add("is-active");
      setCount(clicked, countValue(clicked) + 1);
      if (otherWasActive) {
        other.classList.remove("is-active");
        setCount(other, countValue(other) - 1);
      }
    }
    buttons.forEach((item) => {
      item.classList.add("app-interaction-pulse");
      window.setTimeout(() => item.classList.remove("app-interaction-pulse"), 700);
    });
    return () => snapshot.forEach(({ item, className, innerHTML }) => {
      item.className = className;
      item.innerHTML = innerHTML;
    });
  }

  async function performAction(button) {
    if (!state.user) {
      openAuth("login");
      return;
    }
    if (button.dataset.action === "delete-post") {
      openDeleteConfirm(button.dataset.postId);
      return;
    }
    const body = { action: button.dataset.action, postId: button.dataset.postId };
    if (button.dataset.commentId) body.commentId = button.dataset.commentId;
    if (button.dataset.reaction) body.reaction = button.dataset.reaction;
    if (button.dataset.optionIndex != null) body.optionIndex = Number(button.dataset.optionIndex);
    const feedAnchor = captureFeedAnchor(button);
    const rollbackReaction = applyOptimisticReaction(button, body);
    button.disabled = true;
    try {
      const data = await api(body);
      if (data.user) setUser(data.user);
      if (Array.isArray(data.posts)) {
        syncPosts(data.posts);
        const displayedPostId = feedAnchor.postId || body.postId;
        const changedInPlace = replaceAppPost(displayedPostId, data.posts, body.commentId || "", body.action);
        if (!changedInPlace) renderFeed();
        restoreFeedAnchor(feedAnchor);
      }
    } catch (error) {
      rollbackReaction?.();
      showToast(error.message, "error");
    } finally {
      button.disabled = false;
    }
  }

  function captureFeedAnchor(element) {
    const post = element?.closest?.("[data-app-post]");
    return {
      postId: post?.dataset.appPost || "",
      postTop: post?.getBoundingClientRect().top || 0,
      scrollTop: appScrollTop(),
    };
  }

  function restoreFeedAnchor(anchor) {
    if (!anchor) return;
    const restore = () => {
      const post = anchor.postId ? $(`[data-app-post="${CSS.escape(anchor.postId)}"]`) : null;
      const currentTop = post?.getBoundingClientRect().top;
      const target = Number.isFinite(currentTop)
        ? appScrollTop() + currentTop - anchor.postTop
        : anchor.scrollTop;
      scrollAppTo(target);
    };
    requestAnimationFrame(() => requestAnimationFrame(restore));
  }

  function openDeleteConfirm(postId) {
    state.pendingDeletePostId = postId || "";
    openSheet($("#appDeleteConfirm"));
  }

  async function confirmDeletePost() {
    if (!state.pendingDeletePostId || !state.user) return;
    const submit = $("#appDeleteConfirmButton");
    const post = $(`[data-app-post="${CSS.escape(state.pendingDeletePostId)}"]`);
    const feedAnchor = captureFeedAnchor(post);
    submit.disabled = true;
    try {
      const data = await api({ action: "delete-post", postId: state.pendingDeletePostId });
      syncPosts(data.posts);
      closeSheets();
      state.pendingDeletePostId = "";
      renderFeed();
      restoreFeedAnchor(feedAnchor);
      showToast("Post supprimé.");
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      submit.disabled = false;
    }
  }

  async function submitComment(form) {
    if (form.querySelector("button[type=submit]")?.disabled) return;
    if (!state.user) return openAuth("login");
    const input = $("input[name=body]", form);
    const body = input.value.trim();
    let media = commentMediaByForm.get(form) || null;
    const linkPreviewUrl = commentYoutubeByForm.get(form) || "";
    if (!body && !media && !linkPreviewUrl && !window.ImmigreVoice?.pendingComment(form)) return;
    const button = $("button[type=submit]", form);
    const feedAnchor = captureFeedAnchor(form);
    button.disabled = true;
    window.ImmigreSocialComfort.status(form, "sending", "Envoi de la réponse…");
    try {
      await window.ImmigreVoice?.prepareComment(form);
      media = commentMediaByForm.get(form) || null;
      const data = await api({ action: "add-post-comment", postId: form.dataset.postId, parentCommentId: form.dataset.parentCommentId || "", body, media, linkPreviewUrl });
      syncPosts(data.posts);
      input.value = "";
      renderEmoteInputPreview(input);
      const emotePreview = form.querySelector(".app-emote-input-preview");
      if (emotePreview) {
        emotePreview.hidden = true;
        emotePreview.replaceChildren();
      }
      commentMediaByForm.delete(form);
      commentYoutubeByForm.delete(form);
      window.ImmigreVoice?.cancelComment(form);
      window.ImmigreSocialComfort.clear(form);
      const changedInPlace = replaceAppPost(form.dataset.postId, state.posts, form.dataset.parentCommentId || "", "add-post-comment");
      if (!changedInPlace) renderFeed();
      restoreFeedAnchor(feedAnchor);
    } catch (error) {
      window.ImmigreSocialComfort.status(form, "error", error.message);
      showToast(error.message, "error");
    } finally {
      button.disabled = false;
    }
  }

  async function submitCommentEdit(form) {
    if (!state.user) return openAuth("login");
    const body = $("input[name=body]", form).value.trim();
    if (!body) return;
    const button = $("button[type=submit]", form);
    const feedAnchor = captureFeedAnchor(form);
    button.disabled = true;
    try {
      const data = await api({ action: "update-post-comment", commentId: form.dataset.commentId, body });
      syncPosts(data.posts);
      const changedInPlace = replaceAppPost(feedAnchor.postId || form.dataset.commentId, state.posts, form.dataset.commentId, "update-post-comment");
      if (!changedInPlace) renderFeed();
      restoreFeedAnchor(feedAnchor);
      showToast("Commentaire modifié.");
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      button.disabled = false;
    }
  }

  async function deleteComment(commentId, element) {
    if (!state.user || !commentId) return;
    if (!window.confirm("Supprimer ce commentaire ?")) return;
    const feedAnchor = captureFeedAnchor(element);
    try {
      const data = await api({ action: "delete-post-comment", commentId });
      syncPosts(data.posts);
      const changedInPlace = replaceAppPost(feedAnchor.postId || commentId, state.posts, commentId, "delete-post-comment");
      if (!changedInPlace) renderFeed();
      restoreFeedAnchor(feedAnchor);
      showToast("Commentaire supprimé.");
    } catch (error) {
      showToast(error.message, "error");
    }
  }

  function openSheet(element) {
    $("#appSheetBackdrop").hidden = false;
    element.hidden = false;
    document.body.classList.add("app-sheet-open");
  }

  function closeSheets() {
    window.ImmigreVoice?.cancel();
    $("#appSheetBackdrop").hidden = true;
    $("#appComposeSheet").hidden = true;
    $("#appAuthSheet").hidden = true;
    $("#appDeleteConfirm").hidden = true;
    $("#appProfileEditForm").hidden = true;
    document.body.classList.remove("app-sheet-open");
  }

  function openAuth(mode = "login") {
    state.authMode = mode;
    const register = mode === "register";
    $("#appAuthTitle").textContent = register ? "Krée un kompte" : "Se konnecter";
    $("#appAuthSubmit").textContent = register ? "Krée mon kompte" : "Se konnecter";
    $("#appAuthSwitch").textContent = register ? "J'ai déjà un kompte" : "Krée un kompte";
    $("#appAuthPassword").autocomplete = register ? "new-password" : "current-password";
    $("#appAuthNote").textContent = register ? "Utilise un mot de passe réservé à Immigré Production, différent de tes autres sites." : "Retrouve ton espace personnel et tes fonctions Social.";
    setStatus("#appAuthStatus", "");
    openSheet($("#appAuthSheet"));
    setTimeout(() => $("#appAuthUsername").focus(), 80);
  }

  async function submitAuth(event) {
    event.preventDefault();
    const username = $("#appAuthUsername").value.trim();
    const password = $("#appAuthPassword").value;
    const submit = $("#appAuthSubmit");
    submit.disabled = true;
    setStatus("#appAuthStatus", "Connexion en cours...");
    try {
      const data = await api({ action: state.authMode, username, password });
      setUser(data.user);
      await loadPushConfig();
      closeSheets();
      if (state.authMode === "register") showToast("Kompte créé.");
      await loadFeed();
      await loadDailyVoteData();
      if (state.screen === "profile") await loadProfile();
    } catch (error) {
      setStatus("#appAuthStatus", error.message, "error");
    } finally {
      submit.disabled = false;
    }
  }

  function openCompose() {
    if (!state.user) return openAuth("login");
    const draft = loadComposeDraft();
    if (!$("#appComposeBody").value && draft.body) $("#appComposeBody").value = draft.body;
    if (!state.youtubeUrl && draft.youtubeUrl) state.youtubeUrl = draft.youtubeUrl;
    if (!state.media.length && Array.isArray(draft.media)) state.media = draft.media.slice(0, 4);
    if (!state.quotePost && draft.quotePostId) state.quotePost = state.posts.find((post) => post.id === draft.quotePostId || post.original?.id === draft.quotePostId) || null;
    renderQuotePreview();
    renderTrackAttachment();
    renderUploadPreview();
    $("#appComposeCount").textContent = `${$("#appComposeBody").value.length} / 700`;
    renderEmoteInputPreview($("#appComposeBody"));
    setStatus("#appComposeStatus", "");
    openSheet($("#appComposeSheet"));
    setTimeout(() => $("#appComposeBody").focus(), 80);
  }

  function renderPostDetailContent() {
    const body = $("#appPostDetailBody");
    const post = state.postDetailPost;
    if (!body || !post) return;
    window.ImmigreSocialComfort.render(body, renderPost(post));
    const postElement = $("[data-app-post]", body);
    postElement?.classList.add("app-post-highlight");
    window.setTimeout(() => postElement?.classList.remove("app-post-highlight"), 1400);
    if (!state.postDetailCommentId) return;
    const comments = $("details.app-comments", body);
    if (comments) comments.open = true;
    const revealComment = () => {
      const comment = $(`[data-app-comment-id="${CSS.escape(state.postDetailCommentId)}"]`, body);
      if (!comment) return;
      for (let parent = comment.parentElement; parent && parent !== body; parent = parent.parentElement) { if (parent.tagName === "DETAILS") parent.open = true; }
      comment.scrollIntoView({ behavior: state.reducedMotion ? "auto" : "smooth", block: "center" });
      comment.classList.add("app-comment-highlight");
      window.setTimeout(() => comment.classList.remove("app-comment-highlight"), 1800);
    };
    requestAnimationFrame(() => requestAnimationFrame(revealComment));
  }

  function closePostDetail({ restoreFocus = true } = {}) {
    const detail = $("#appPostDetail");
    if (!detail || detail.hidden) return;
    const closingPostId = state.postDetailId;
    const closingCommentId = state.postDetailCommentId;
    state.postDetailRequestId += 1;
    detail.hidden = true;
    $("#appPostDetailBody").innerHTML = "";
    document.body.classList.remove("app-post-detail-open");
    const returnFocus = state.postDetailReturnFocus;
    state.postDetailId = "";
    state.postDetailCommentId = "";
    state.postDetailPost = null;
    state.postDetailReturnFocus = null;
    const currentUrl = new URL(window.location.href);
    if ((closingPostId && currentUrl.searchParams.get("post") === closingPostId)
      || (closingCommentId && currentUrl.searchParams.get("comment") === closingCommentId)) {
      currentUrl.searchParams.delete("post");
      currentUrl.searchParams.delete("comment");
      window.history.replaceState({}, "", `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`);
    }
    if (restoreFocus && returnFocus?.isConnected) focusWithoutScroll(returnFocus);
  }

  async function openFeedPost(postId, { commentId = "", returnFocus = null } = {}) {
    const wantedId = String(postId || "").trim();
    const wantedCommentId = String(commentId || "").trim();
    if (!wantedId && !wantedCommentId) return;
    state.search = "";
    const searchInput = $("#appSearchInput");
    if (searchInput) searchInput.value = "";
    const detail = $("#appPostDetail");
    const body = $("#appPostDetailBody");
    if (!detail || !body) return;
    const requestId = ++state.postDetailRequestId;
    state.postDetailId = wantedId;
    state.postDetailCommentId = wantedCommentId;
    state.postDetailReturnFocus = returnFocus || document.activeElement;
    state.postDetailPost = wantedId
      ? state.posts.find((post) => String(post.id) === wantedId) || null
      : null;
    detail.hidden = false;
    document.body.classList.add("app-post-detail-open");
    if (state.postDetailPost) renderPostDetailContent();
    else body.innerHTML = `<div class="app-post-detail-loading">Ouverture de la publication…</div>`;

    try {
      const query = new URLSearchParams({ view: "social-post" });
      if (wantedId) query.set("postId", wantedId);
      if (wantedCommentId) query.set("commentId", wantedCommentId);
      const data = await api(null, `?${query.toString()}`);
      if (requestId !== state.postDetailRequestId || detail.hidden) return;
      if (!data.post) {
        state.postDetailPost = null;
        body.innerHTML = `<div class="app-empty"><strong>Publication indisponible.</strong><span>Cette publication a peut-être été supprimée.</span><button class="app-button app-button-small" type="button" data-app-post-detail-close>Retour</button></div>`;
        return;
      }
      state.postDetailId = String(data.post.id);
      state.postDetailPost = data.post;
      syncPosts([data.post, ...state.posts.filter((post) => String(post.id) !== String(data.post.id))]);
      renderPostDetailContent();
    } catch (error) {
      if (requestId !== state.postDetailRequestId || detail.hidden || state.postDetailPost) return;
      body.innerHTML = `<div class="app-empty"><strong>Publication indisponible.</strong><span>${escapeHtml(error.message)}</span><button class="app-button app-button-small" type="button" data-app-post-detail-close>Retour</button></div>`;
    }
  }

  function composeDraftKey() { return `immigre-social-draft:${state.user?.id || "guest"}`; }
  function loadComposeDraft() {
    try { return JSON.parse(localStorage.getItem(composeDraftKey()) || "{}") || {}; } catch { return {}; }
  }
  function saveComposeDraft() {
    if (!state.user) return;
    const draft = { body: $("#appComposeBody")?.value || "", youtubeUrl: state.youtubeUrl || "", quotePostId: state.quotePost?.id || state.quotePost?.original?.id || "", media: state.media.slice(0, 4) };
    if (draft.body || draft.youtubeUrl || draft.quotePostId || draft.media.length) {
      localStorage.setItem(composeDraftKey(), JSON.stringify(draft));
      if (!navigator.onLine) window.ImmigreRuntime?.queueAction?.("social-draft", { id: state.user?.id || "guest", updatedAt: new Date().toISOString() });
    } else localStorage.removeItem(composeDraftKey());
  }
  function renderTrackAttachment() {
    const target = $("#appComposeTrack"); if (!target) return;
    const track = state.sharedTrack;
    target.hidden = !track;
    target.innerHTML = track ? `<img src="${escapeHtml(track.artwork || "/assets/logos/immigre-production-logo.png")}" alt="" /><span><small>Titre partagé</small><strong>${escapeHtml(track.title)}</strong></span><button type="button" data-remove-shared-track aria-label="Retirer le titre">×</button>` : "";
  }

  function shareTrack(id) {
    const track = window.ImmigreExperienceBridge?.catalog?.()?.find((item) => String(item.id) === String(id));
    if (!track) return;
    if (!state.user) return openAuth("login");
    state.sharedTrack = track;
    renderTrackAttachment();
    openCompose();
  }

  function renderQuotePreview() {
    const target = $("#appQuotePreview"); if (!target) return;
    const post = state.quotePost?.original || state.quotePost;
    target.hidden = !post;
    target.innerHTML = post ? `<button type="button" data-remove-quote aria-label="Retirer la citation">×</button><strong>@${escapeHtml(post.author)}</strong><p>${escapeHtml((post.body || "Post avec média").slice(0, 180))}</p>` : "";
  }

  async function refreshTypingStatus(postId) {
    if (!postId || state.typingPostId !== postId) return;
    try {
      const response = await fetch(`/api/community?view=typing-status&postId=${encodeURIComponent(postId)}`, { credentials: "same-origin", cache: "no-store" });
      const data = await response.json();
      const target = $(`[data-app-typing-post="${CSS.escape(postId)}"]`);
      const names = (data.users || []).map((entry) => entry.displayName || entry.username);
      if (target) { target.hidden = !names.length; target.textContent = names.length ? `${names.join(", ")} ${names.length > 1 ? "écrivent" : "écrit"}…` : ""; }
    } catch {}
  }
  function startTyping(postId) {
    if (!state.user || !postId) return;
    state.typingPostId = postId;
    if (Date.now() - state.lastTypingSentAt > 2500) {
      state.lastTypingSentAt = Date.now();
      api({ action: "comment-typing", postId }).catch(() => {});
    }
    clearInterval(state.typingPollTimer);
    refreshTypingStatus(postId);
    state.typingPollTimer = setInterval(() => refreshTypingStatus(postId), 3000);
  }
  function stopTyping() { clearInterval(state.typingPollTimer); state.typingPollTimer = null; state.typingPostId = ""; }

  function cloudinaryUploadError(message, stage, status = 0) {
    const error = new Error(message || "Upload Cloudinary impossible.");
    error.cloudinaryStage = stage;
    error.cloudinaryStatus = Number(status || 0);
    return error;
  }

  function canFallbackImageUpload(error) {
    if (error?.cloudinaryStage === "configuration") return true;
    if (error?.cloudinaryStage === "signature" && error.cloudinaryStatus === 503) return true;
    if (error?.cloudinaryStage !== "upload" || ![400, 401, 403].includes(error.cloudinaryStatus)) return false;
    const message = String(error.message || "").toLowerCase();
    return /invalid signature/i.test(message)
      || /account.{0,30}(?:disabled|suspended|blocked)/i.test(message)
      || /(?:quota|storage|credits?|usage).{0,45}(?:exceed|limit|full|reach|maximum|disabled)/i.test(message)
      || /(?:exceed|reach|maximum).{0,45}(?:quota|storage|credits?|usage)/i.test(message);
  }

  async function uploadToCloudinaryProvider(file, { config, provider, mediaKind, isAudio }) {
    if (!config?.configured || !config.signed || !config.cloudName || !config.uploadPreset) {
      throw cloudinaryUploadError("L'upload sécurisé Cloudinary n'est pas configuré.", "configuration");
    }
    const timestamp = Math.floor(Date.now() / 1000);
    const signatureResponse = await fetch("/api/cloudinary-signature", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ timestamp, folder: "immigre-social", provider, media_kind: mediaKind }),
    });
    const signed = await signatureResponse.json().catch(() => ({}));
    if (!signatureResponse.ok || !signed.signature || !signed.apiKey) {
      throw cloudinaryUploadError(signed.error || "Signature Cloudinary indisponible.", "signature", signatureResponse.status);
    }
    const form = new FormData();
    form.append("file", file);
    form.append("folder", signed.folder);
    form.append("api_key", signed.apiKey);
    form.append("timestamp", String(signed.timestamp));
    form.append("backup", signed.backup);
    form.append("format", signed.format);
    form.append("transformation", signed.transformation);
    form.append("signature", signed.signature);
    const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(signed.cloudName || config.cloudName)}/auto/upload`, { method: "POST", body: form });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.secure_url) {
      const cloudinaryMessage = data.error?.message || response.headers.get("X-Cld-Error") || "Upload impossible.";
      throw cloudinaryUploadError(cloudinaryMessage, "upload", response.status);
    }
    return { asset: { url: data.secure_url, type: isAudio ? "audio" : data.resource_type === "video" ? "video" : "image", publicId: data.public_id || "" }, bytes: Number(data.bytes || 0) };
  }

  async function uploadMediaAsset(file, { allowAudio = true, voice = false } = {}) {
    if (!file) return;
    if ((!file.type || file.type === "application/octet-stream") && /\.mov$/i.test(file.name)) {
      file = new File([file], file.name, { type: "video/quicktime", lastModified: file.lastModified });
    }
    if (file.size > 50 * 1024 * 1024) throw new Error("Le média doit faire moins de 50 Mo.");
    const mimeType = file.type.split(";")[0];
    const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "video/mp4", "video/webm", "video/quicktime", "audio/mpeg", "audio/mp3", "audio/mp4", "audio/x-m4a", "audio/aac", "audio/ogg", "audio/webm", "audio/wav", "audio/x-wav", "audio/wave"]);
    const namedAudio = /\.(mp3|wav|m4a|aac|ogg)$/i.test(file.name) || (voice && /\.webm$/i.test(file.name));
    const isAudio = mimeType.startsWith("audio/") || namedAudio;
    if (voice && (!isAudio || file.size > 10 * 1024 * 1024)) throw new Error("Choisis un enregistrement audio de moins de 10 Mo.");
    const mediaKind = isAudio ? voice ? "voice" : "audio" : file.type.startsWith("video/") ? "video" : file.type === "image/gif" ? "gif" : "image";
    const provider = isAudio || file.type.startsWith("video/") ? "rich-media" : "image";
    if ((!allowedTypes.has(mimeType) && !namedAudio) || (!allowAudio && isAudio)) throw new Error("Format de média non pris en charge.");
    const configResponse = await fetch("/api/cloudinary-config", { credentials: "same-origin", headers: { Accept: "application/json" } });
    const configRoot = await configResponse.json().catch(() => ({}));
    const config = configRoot.providers?.[provider] || configRoot;
    if (!configResponse.ok) throw new Error(configRoot.error || "L'upload sécurisé Cloudinary n'est pas configuré.");
    showToast("Optimisation du média en cours...");
    let uploaded;
    try {
      uploaded = await uploadToCloudinaryProvider(file, { config, provider, mediaKind, isAudio });
    } catch (error) {
      const fallback = configRoot.providers?.imageFallback;
      if (!["image", "gif"].includes(mediaKind) || !fallback?.configured || !canFallbackImageUpload(error)) throw error;
      uploaded = await uploadToCloudinaryProvider(file, { config: fallback, provider: "image-fallback", mediaKind, isAudio: false });
    }
    return uploaded.asset;
  }

  async function uploadMedia(file) {
    const asset = await uploadMediaAsset(file);
    state.media.push(asset);
    renderUploadPreview();
    saveComposeDraft();
  }

  function renderUploadPreview() {
    const preview = $("#appUploadPreview");
    const mediaLabel = $("#appMediaButtonLabel");
    if (mediaLabel) mediaLabel.textContent = state.media.length ? `＋ Médias (${state.media.length}/4)` : "＋ Médias";
    if (!state.media.length && !state.youtubeUrl) {
      preview.hidden = true;
      preview.innerHTML = "";
      return;
    }
    preview.hidden = false;
    preview.innerHTML = `${state.youtubeUrl ? `<div class="app-upload-preview-item app-youtube-preview"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeVideoIdFromUrl(state.youtubeUrl))}?playsinline=1&rel=0" title="Aperçu YouTube"></iframe><button type="button" data-remove-youtube aria-label="Retirer l'aperçu YouTube">×</button></div>` : ""}${state.media.map((item, index) => `<div class="app-upload-preview-item${item.type === "voice" ? " is-voice" : ""}">${item.type === "video" ? `<video src="${escapeHtml(compatibleCloudinaryVideoUrl(item.url))}"${videoPosterUrl(item.url) ? ` poster="${escapeHtml(videoPosterUrl(item.url))}"` : ""} playsinline webkit-playsinline preload="metadata"></video>` : item.type === "voice" ? window.ImmigreVoice.render(item.url, "", true) : item.type === "audio" ? `<div class="app-upload-audio"><span>♫</span><small>${item.type === "voice" ? "Message vocal" : `Audio ${index + 1}`}</small></div>` : `<img src="${escapeHtml(compatibleCloudinaryImageUrl(item.url))}" alt="Aperçu du média ${index + 1}" />`}<button type="button" data-remove-media="${index}" aria-label="Retirer ce média">×</button></div>`).join("")}`;
  }

  async function submitPost(event) {
    event.preventDefault();
    if (!state.user) return openAuth("login");
    const body = $("#appComposeBody").value.trim();
    if (!body && !state.media.length && !state.youtubeUrl && !state.quotePost && !state.sharedTrack && !window.ImmigreVoice?.pending()) return setStatus("#appComposeStatus", "Ajoute un message, un média ou une citation.", "error");
    const submit = $("#appComposeSubmit");
    submit.disabled = true;
    setStatus("#appComposeStatus", "Publication en cours...");
    try {
      await window.ImmigreVoice?.prepare();
      const data = await api({ action: "create-post", body, media: state.media, linkPreviewUrl: state.youtubeUrl, quotePostId: state.quotePost?.id || state.quotePost?.original?.id || "", sharedTrackId: state.sharedTrack?.id || "" });
      syncPosts(data.posts);
      setUser(data.user || state.user);
      $("#appComposeForm").reset();
      state.media = [];
      state.youtubeUrl = "";
      state.quotePost = null;
      state.sharedTrack = null;
      localStorage.removeItem(composeDraftKey());
      renderQuotePreview();
      renderTrackAttachment();
      renderUploadPreview();
      $("#appComposeCount").textContent = "0 / 700";
      closeSheets();
      renderFeed();
      showToast("Post publié.");
    } catch (error) {
      setStatus("#appComposeStatus", error.message, "error");
    } finally {
      submit.disabled = false;
    }
  }

  async function loadNotifications({ notify = false } = {}) {
    if (state.notificationRequest) return state.notificationRequest;
    if (!state.user) {
      state.notifications = [];
      state.unreadCount = 0;
      renderNotifications();
      return;
    }
    state.notificationRequest = (async () => { try {
      const previousIds = new Set(state.notifications.map((notification) => notification.id));
      const data = await api(null, "?view=notifications");
      const notifications = data.notifications || [];
      const unreadCount = Number(data.unreadCount) || 0;
      const fingerprint = JSON.stringify([unreadCount, notifications]);
      const changed = fingerprint !== state.notificationFingerprint;
      state.notifications = notifications;
      state.unreadCount = unreadCount;
      state.notificationFingerprint = fingerprint;
      if (changed) renderNotifications();
      const fresh = notify && state.notifications.find((notification) => !previousIds.has(notification.id) && !notification.readAt);
      if (fresh) {
        playNotificationSound();
        showToast(`${fresh.actorDisplayName || fresh.actorUsername || "Quelqu’un"} a une nouvelle notification.`);
      }
    } catch (error) {
      if (!state.notifications.length) $("#appNotificationList").innerHTML = `<div class="app-empty"><strong>Notifications indisponibles.</strong><span>${escapeHtml(error.message)}</span></div>`;
    } finally {
      state.notificationRequest = null;
    } })();
    return state.notificationRequest;
  }

  function renderNotifications() {
    const badge = $("#appNotificationBadge");
    if (badge) {
      badge.textContent = state.unreadCount > 99 ? "99+" : String(state.unreadCount);
      badge.hidden = !state.unreadCount;
    }
    renderNotificationBeacon();
    $("#appNotificationTotal").textContent = String(state.notifications.length);
    $("#appNotificationUnread").textContent = String(state.unreadCount);
    $("#appReadNotifications").hidden = !state.user;
    $("#appReadNotifications").disabled = !state.unreadCount;
    $(".app-notification-filters").hidden = !state.user;
    $$('[data-notification-filter]').forEach((button) => {
      const active = button.dataset.notificationFilter === state.notificationFilter;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
    const list = $("#appNotificationList");
    if (!state.user) {
      list.innerHTML = `<div class="app-empty"><strong>Konnecte-toi pour voir tes alertes.</strong><button class="app-button app-button-small" type="button" data-open-auth="login">Se konnecter</button></div>`;
      return;
    }
    if (!state.notifications.length) {
      list.innerHTML = `<div class="app-empty"><strong>Rien de nouveau.</strong><span>Les likes, réponses, repartages et mentions apparaîtront ici.</span></div>`;
      return;
    }
    const visible = state.notificationFilter === "unread"
      ? state.notifications.filter((notification) => !notification.readAt)
      : state.notifications;
    if (!visible.length) {
      list.innerHTML = `<div class="app-empty app-notification-empty"><strong>Tout est lu.</strong><span>Aucune notification ne t'attend.</span></div>`;
      return;
    }
    const groups = new Map();
    visible.forEach((notification) => {
      const label = notificationGroupLabel(notification.createdAt);
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(notification);
    });
    list.innerHTML = [...groups.entries()].map(([label, notifications]) => `
      <section class="app-notification-group">
        <h2>${escapeHtml(label)}</h2>
        <div>${notifications.map(notificationMarkup).join("")}</div>
      </section>`).join("");
  }

  function renderNotificationBeacon() {
    const beacon = $("#appNotificationBeacon"), count = $("#appNotificationBeaconCount");
    if (!beacon || !count) return;
    const visible = Boolean(state.user && state.screen === "feed");
    count.textContent = state.unreadCount > 99 ? "99+" : String(state.unreadCount);
    count.hidden = !state.unreadCount;
    beacon.setAttribute("aria-label", state.unreadCount ? `Ouvrir ${state.unreadCount} notification${state.unreadCount > 1 ? "s" : ""} non lue${state.unreadCount > 1 ? "s" : ""}` : "Ouvrir les notifications");
    const topBell = $(".v4-bell");
    if (topBell) {
      topBell.hidden = !state.user;
      topBell.classList.toggle("has-unread", Boolean(state.unreadCount));
      topBell.setAttribute("aria-label", beacon.getAttribute("aria-label"));
    }
    beacon.hidden = !visible;
    beacon.classList.toggle("is-ringing", Boolean(visible && state.unreadCount));
  }

  function notificationGroupLabel(value) {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return "Plus tôt";
    const today = new Date();
    const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const startDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const days = Math.floor((startToday - startDate) / 86_400_000);
    if (days <= 0) return "Aujourd'hui";
    if (days === 1) return "Hier";
    if (days < 7) return "Cette semaine";
    return "Plus tôt";
  }

  function notificationPresentation(type = "") {
    type = String(type || "");
    if (type === "repost") return { text: "a repartagé ton post", icon: "↻", tone: "repost" };
    if (type === "quote") return { text: "a cité ton post", icon: "❝", tone: "repost" };
    if (type === "comment-reply") return { text: "a répondu à ton commentaire", icon: "↩", tone: "comment" };
    if (type === "comment") return { text: "a commenté ton post", icon: "💬", tone: "comment" };
    if (type === "comment-reaction-keur") return { text: "a réagi à ton commentaire", image: "/assets/daily-vote/keur-keur.png", tone: "keur" };
    if (type === "comment-reaction-ouinouin") return { text: "a réagi à ton commentaire", image: "/assets/daily-vote/ouin-ouin.jpg", tone: "ouin" };
    if (type.startsWith("reaction-")) {
      const keur = type.endsWith("keur");
      return { text: "a réagi à ton post", image: keur ? "/assets/daily-vote/keur-keur.png" : "/assets/daily-vote/ouin-ouin.jpg", tone: keur ? "keur" : "ouin" };
    }
    if (type === "like") return { text: "a aimé ton post", icon: "♥", tone: "like" };
    return { text: "t'a mentionné dans un post", icon: "@", tone: "mention" };
  }

  function notificationMarkup(notification) {
    const presentation = notificationPresentation(notification.type);
    const preview = String(notification.preview || notification.postBody || "").trim();
    const icon = presentation.image
      ? `<img src="${presentation.image}" alt="" />`
      : `<span aria-hidden="true">${presentation.icon}</span>`;
    return `<button type="button" class="app-notification${notification.readAt ? "" : " is-unread"}" data-app-notification-post="${escapeHtml(notification.postId)}" data-app-notification-comment="${escapeHtml(notification.commentId)}" data-app-notification-id="${escapeHtml(notification.id)}"><span class="app-notification-avatar">${frameAvatarMarkup({ avatarUrl: notification.actorAvatarUrl, kafFrameImage: notification.kafFrameImage }, notification.actorUsername)}<i class="is-${presentation.tone}">${icon}</i></span><span class="app-notification-copy"><span><strong>${escapeHtml(notification.actorDisplayName || notification.actorUsername)}</strong> ${escapeHtml(presentation.text)}</span>${preview ? `<em class="app-notification-preview">${escapeHtml(preview.slice(0, 150))}${preview.length > 150 ? "…" : ""}</em>` : ""}<small>${escapeHtml(shortDate(notification.createdAt))}</small></span>${notification.readAt ? "" : `<b class="app-notification-dot" aria-label="Non lue"></b>`}</button>`;
  }

  async function markNotificationsRead(id = "") {
    if (!state.user) return;
    try {
      await api({ action: "mark-notifications-read", notificationId: id });
      await loadNotifications();
    } catch (error) {
      showToast(error.message, "error");
    }
  }

  async function showProfile(userId = "") {
    state.profileId = String(userId || state.user?.id || "").trim();
    state.profileUsername = "";
    setView("profile", { preserveProfile: true, loadProfile: false });
    await loadProfile(state.profileId);
  }

  async function showProfileByUsername(username) {
    state.profileId = "";
    state.profileUsername = String(username || "").trim();
    setView("profile", { preserveProfile: true, loadProfile: false });
    await loadProfile("", state.profileUsername);
  }

  function dashboardLastSeen(value) {
    const date = new Date(value);
    if (!value || !Number.isFinite(date.getTime())) return "Jamais ouvert";
    const label = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" }).format(date);
    return Date.now() - date.getTime() < 5 * 60 * 1000 ? `Actif maintenant · ${label}` : `Dernière ouverture : ${label}`;
  }

  function profileActivityLabel(profile, ownProfile) {
    if (!profile.lastSeenAt) {
      if (ownProfile && profile.activityConsent === false) return "Activité masquée · modifiable dans les réglages";
      if (!ownProfile) return "Activité masquée par ce membre";
      return "Choisis si ton activité peut être affichée";
    }
    const date = new Date(profile.lastSeenAt);
    if (!Number.isFinite(date.getTime())) return "Activité indisponible";
    const label = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" }).format(date);
    return Date.now() - date.getTime() < 5 * 60 * 1000 ? `Actif maintenant · ${label}` : `Dernière connexion · ${label}`;
  }

  async function loadCommunityDashboard() {
    const list = $("#appMemberList");
    if (!list) return;
    list.innerHTML = `<div class="app-loading">Chargement des membres...</div>`;
    try {
      const data = await api(null, "?view=community-dashboard");
      const members = Array.isArray(data.members) ? data.members : [];
      list.innerHTML = members.length
        ? members.map((member) => `<button type="button" class="app-member-row" data-app-profile-id="${escapeHtml(member.id)}" data-app-profile-username="${escapeHtml(member.username)}"><span class="app-member-avatar">${frameAvatarMarkup(member, member.username)}</span><span class="app-member-copy"><strong>${escapeHtml(member.displayName || member.username)}</strong><small>@${escapeHtml(member.username)}</small></span><span class="app-member-seen${member.lastSeenAt && Date.now() - new Date(member.lastSeenAt).getTime() < 5 * 60 * 1000 ? " is-online" : ""}">${escapeHtml(dashboardLastSeen(member.lastSeenAt))}</span></button>`).join("")
        : `<div class="app-empty"><strong>Aucun membre pour le moment.</strong></div>`;
    } catch (error) {
      list.innerHTML = `<div class="app-empty"><strong>Tableau de bord indisponible.</strong><span>${escapeHtml(error.message)}</span></div>`;
    }
  }

  function loadProfile(userId = "", username = "") {
    const targetId = String(userId || state.profileId || (!username && !state.profileUsername ? state.user?.id : "") || "").trim();
    const targetUsername = String(username || state.profileUsername || "").trim();
    const key = `${targetId}:${targetUsername}`;
    if (state.profileRequest && state.profileRequestKey === key) return state.profileRequest;
    const requestId = ++state.profileRequestId;
    state.profileRequestKey = key;
    const request = loadProfileData(targetId, targetUsername, requestId).finally(() => {
      if (state.profileRequest === request) state.profileRequest = null;
    });
    state.profileRequest = request;
    return request;
  }

  async function loadProfileData(targetId, targetUsername, requestId) {
    const profileView = $("#appProfile");
    const previous = state.profilePayload?.profile;
    const sameProfile = previous && (targetId ? String(previous.id) === targetId : String(previous.username).toLowerCase() === targetUsername.toLowerCase());
    if (!sameProfile) {
      state.profilePayload = null;
      profileView.innerHTML = `<div class="app-profile-skeleton" aria-hidden="true"><span></span><div><i></i><i></i><i></i></div><section><b></b><b></b><b></b></section></div>`;
    }
    if (!targetId && !targetUsername) {
      state.profilePayload = null;
      profileView.innerHTML = `<div class="app-empty"><strong>Ton espace personnel</strong><span>Konnecte-toi pour voir ton profil.</span><button class="app-button app-button-small" type="button" data-open-auth="login">Se konnecter</button></div>`;
      return;
    }
    try {
      const query = targetId ? `?view=profile&userId=${encodeURIComponent(targetId)}` : `?view=profile&username=${encodeURIComponent(targetUsername)}`;
      const data = await api(null, query);
      if (requestId !== state.profileRequestId) return;
      const profile = data.profile;
      if (!profile?.id) throw new Error("La réponse du profil est incomplète.");
      const playlists = Array.isArray(data.playlists) ? data.playlists : [];
      const profilePosts = Array.isArray(data.posts) ? data.posts : [];
      const ownProfile = state.user?.id === profile.id;
      if (state.profilePayload?.profile?.id !== profile.id) state.profileTab = "posts";
      state.profilePayload = { profile, playlists, posts: profilePosts, ownProfile, nextCursor: data.nextCursor };
      renderProfileView();
    } catch (error) {
      if (requestId !== state.profileRequestId) return;
      if (sameProfile && error.status !== 404) {
        showToast("Le profil n’a pas pu être actualisé. Réessaie dans quelques secondes.", "error");
        return;
      }
      state.profilePayload = null;
      profileView.innerHTML = `<div class="app-empty"><strong>${error.status === 404 ? "Profil introuvable." : "Le profil n’a pas pu être chargé."}</strong><span>${escapeHtml(error.message)}</span><button type="button" class="app-button app-button-small" data-app-retry-profile>Réessayer</button></div>`;
    }
  }

  function renderProfileView() {
    const payload = state.profilePayload;
    const profileView = $("#appProfile");
    if (!payload || !profileView) return;
    const { profile, playlists, posts, ownProfile } = payload;
    const activity = profileActivityLabel(profile, ownProfile);
    const online = activity.startsWith("Actif maintenant");
    const activityHidden = /masquée|Choisis/i.test(activity);
    const summaryActivity = activityHidden ? "Activité masquée" : online ? "Actif maintenant" : "Hors ligne";
    const statusText = ({ online: "En ligne", listening: "En écoute", available: "Disponible", keur: "Team keur keur", ouin: "Team ouin ouin" }[profile.status] || profile.status || "");
    const memberDate = new Date(profile.createdAt);
    const memberLabel = Number.isFinite(memberDate.getTime())
      ? new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(memberDate)
      : "date inconnue";
    const tabs = [
      { id: "posts", label: "Posts", count: posts.length },
      { id: "playlists", label: "Playlists", count: playlists.length },
      { id: "about", label: "Infos", count: "" },
    ];
    const panel = state.profileTab === "playlists"
      ? profilePlaylistsMarkup(playlists)
      : state.profileTab === "about"
        ? null
        : profilePostsMarkup(posts);
    const showcase = Array.isArray(profile.kafShowcase) ? profile.kafShowcase : [];
    // Minimal profile: the header keeps the essentials; the rest lives in the "Infos" tab.
    const kafProgress = profile.kafpoints ? `<div class="app-profile-kafprogress"><span><small>Progression Kafpoints</small><strong>${profile.kafpoints.next ? `${Number(profile.kafpoints.lifetime).toLocaleString("fr-FR")} / ${Number(profile.kafpoints.next.min).toLocaleString("fr-FR")} KP` : "Niveau maximum"}</strong></span><i><i style="width:${Math.max(0, Math.min(100, Number(profile.kafpoints.progress) || 0))}%"></i></i></div>` : "";
    const panelMarkup = panel ?? `${kafTitleMarkup(profile)}${kafProgress}${profileShowcaseMarkup(showcase)}${profileAboutMarkup(profile, activity, memberLabel)}`;
    const title = showcase.find(item => item.type === "title" && item.equipped);
    const badges = [
      profile.kafpoints && `<span class="v4-level">Niv. ${Number(profile.kafpoints.level) || 1} · ${escapeHtml(profile.kafpoints.name || "Kommu")}</span>`,
      title && `<span class="v4-title">${title.image ? `<img alt="" src="${escapeHtml(title.image)}">` : "✦ "}${escapeHtml(title.name)}</span>`,
    ].filter(Boolean).join("");
    const accent = showcase.find((item) => item.type === "frame" && item.equipped)?.accent || "#ffd32e";
    profileView.innerHTML = `
      <section class="app-profile-summary has-banner ${profile.kafFrame ? `has-${escapeHtml(profile.kafFrame)}` : ""}" style="--profile-accent:${escapeHtml(accent)}">
        <div class="app-profile-banner${profile.bannerUrl ? " has-image" : ""}" aria-hidden="true">${profile.bannerUrl ? `<img src="${escapeHtml(profile.bannerUrl)}" alt="" decoding="async" />` : ""}</div>
        <div class="app-profile-identity">
          <span class="app-profile-avatar-wrap">${avatarMarkup(profile.avatarUrl, profile.username).replace("class=\"app-avatar\"", "class=\"app-profile-avatar\"")}${profile.kafFrameImage ? `<img class="app-profile-frame-art" src="${escapeHtml(profile.kafFrameImage)}" alt="" loading="eager" decoding="async" />` : ""}${online ? `<i aria-label="Actif maintenant"></i>` : ""}</span>
          <span class="app-profile-name"><strong>${escapeHtml(profile.displayName || profile.username)}</strong><small>@${escapeHtml(profile.username)}</small><em class="app-profile-line${online ? " is-online" : ""}">${[statusText ? escapeHtml(statusText) : "", escapeHtml(summaryActivity)].filter(Boolean).join(" · ")}</em></span>
          ${badges ? `<div class="v4-badges">${badges}</div>` : ""}
          ${ownProfile ? `<div class="app-profile-actions"><button class="app-profile-edit-button" type="button" id="appProfileEditButton" aria-haspopup="dialog">Modifier le profil</button><button class="app-profile-edit-button is-icon" type="button" id="appProfileSettingsButton" aria-label="Réglages">⚙</button><button type="button" class="app-profile-edit-button" data-v4-shop>Badges et cadres</button></div>` : ""}
        </div>
        <div class="app-profile-metrics"><span><strong>${posts.length}</strong><small>${posts.length === 1 ? "post" : "posts"}</small></span><span><strong>${playlists.length}</strong><small>${playlists.length === 1 ? "playlist" : "playlists"}</small></span>${profile.kafpoints ? `<span><strong>${Number(profile.kafpoints.lifetime || 0).toLocaleString("fr-FR")}</strong><small>KP</small></span>` : ""}</div>
        ${profileTrackMarkup(profile)}
        <button type="button" class="v4-world" data-v4-world><span>Le Kafmonde</span><strong>Entrer ↗</strong></button>
      </section>
      <nav class="app-profile-tabs" aria-label="Contenu du profil">${tabs.map((tab) => `<button class="${state.profileTab === tab.id ? "is-active" : ""}" type="button" data-profile-tab="${tab.id}" aria-pressed="${state.profileTab === tab.id}">${tab.label}${tab.count === "" ? "" : `<span>${tab.count}</span>`}</button>`).join("")}</nav>
      <section class="app-profile-panel" data-profile-panel="${state.profileTab}">${panelMarkup}</section>`;
  }

  function profileTrack(profile) {
    const id = String(profile?.profileTrackId || "");
    if (!id) return null;
    return window.ImmigreExperienceBridge?.catalog?.()?.find((track) => String(track.id) === id) || null;
  }

  function profileTrackMarkup(profile) {
    const track = profileTrack(profile);
    if (!track) return "";
    return `<button type="button" class="app-profile-track" data-profile-play-track="${escapeHtml(track.id)}" aria-label="Écouter ${escapeHtml(track.title)}"><img src="${escapeHtml(track.artwork || "/assets/logos/immigre-production-logo.png")}" alt="" loading="lazy" decoding="async" /><span><small>TITRE DU MOMENT</small><strong>${escapeHtml(track.title)}</strong><em>${escapeHtml(track.account || "Immigré Production")}</em></span><b aria-hidden="true">▶</b></button>`;
  }

  function profileShowcaseMarkup(showcase) {
    if (!showcase.length) return "";
    return `<div class="app-profile-showcase" aria-label="Vitrine Kafboutique">${showcase.map((item) => `<span class="${item.equipped ? "is-equipped" : ""}" style="--item-accent:${escapeHtml(item.accent || "#ffd32e")}" title="${escapeHtml(item.name)}${item.equipped ? " · porté" : ""}">${item.image ? `<img src="${escapeHtml(item.image)}" alt="" loading="lazy" decoding="async" />` : `<i>${escapeHtml(item.icon || "★")}</i>`}<small>${escapeHtml(item.name)}</small></span>`).join("")}</div>`;
  }

  function profilePostsMarkup(posts) {
    return posts.length
      ? `<div class="app-profile-feed">${posts.map(renderPost).join("")}</div>${state.profilePayload?.nextCursor ? '<button type="button" class="app-button" data-profile-more>Voir les publications précédentes</button>' : ''}`
      : `<div class="app-profile-panel-empty"><span aria-hidden="true">◎</span><strong>Aucun post</strong><small>Les publications apparaîtront ici.</small></div>`;
  }

  function profilePlaylistsMarkup(playlists) {
    if (!playlists.length) return `<div class="app-profile-panel-empty"><span aria-hidden="true">♫</span><strong>Aucune playlist</strong><small>Les playlists publiques apparaîtront ici.</small></div>`;
    return `<div class="app-profile-playlist-list">${playlists.map((playlist) => {
      const cover = playlist.coverUrl || "/assets/logos/immigre-production-logo.png";
      return `<article><img src="${escapeHtml(cover)}" alt="" loading="lazy" decoding="async" /><span><strong>${escapeHtml(playlist.name)}</strong><small>${playlist.trackIds?.length || 0} titre${playlist.trackIds?.length === 1 ? "" : "s"}</small></span></article>`;
    }).join("")}</div>`;
  }

  function profileAboutMarkup(profile, activity, memberLabel) {
    const own = state.user?.id === profile.id;
    const labels = { online: "En ligne", listening: "En écoute", available: "Disponible", keur: "Team keur keur", ouin: "Team ouin ouin" };
    const status = labels[profile.status] || profile.status || "Aucun statut";
    const controls = own ? `<form class="app-status-form" id="appStatusForm"><strong>Statut pendant 24 h</strong><div>${Object.entries(labels).map(([value,label]) => `<button type="button" data-app-status="${value}" class="${profile.status === value ? "is-active" : ""}">${label}</button>`).join("")}</div><label><input name="custom" maxlength="32" placeholder="Statut personnalisé" /><button type="submit">Publier</button></label><button type="button" data-app-status="">Effacer le statut</button></form>` : "";
    return `<div class="app-profile-about">${profile.bio ? `<p>${escapeHtml(profile.bio)}</p>` : `<p class="is-empty">Aucune bio pour le moment.</p>`}<dl><div><dt>Pseudo</dt><dd>@${escapeHtml(profile.username)}</dd></div><div><dt>Membre depuis</dt><dd>${escapeHtml(memberLabel)}</dd></div><div><dt>Activité</dt><dd>${escapeHtml(activity)}</dd></div><div><dt>Humeur</dt><dd>${escapeHtml(status)}</dd></div></dl>${controls}</div>`;
  }

  async function submitCommunityStatus(status = "custom", custom = "") {
    try {
      const data = await api({ action: "set-community-status", status, custom });
      setUser(data.user || state.user); await loadProfile(state.user?.id); showToast(status || custom ? "Statut publié pour 24 h." : "Statut effacé.");
    } catch (error) { showToast(error.message, "error"); }
  }

  function openProfileEditor() {
    if (!state.user) return openAuth("login");
    const form = $("#appProfileEditForm");
    $("#appProfileDisplayName").value = state.user.displayName || state.user.username || "";
    $("#appProfileBio").value = state.user.bio || "";
    state.profileAvatarData = state.user.avatarUrl || "";
    $("#appProfileEditPreview").innerHTML = state.profileAvatarData ? `<img src="${escapeHtml(state.profileAvatarData)}" alt="Aperçu de l'avatar" />` : "";
    const own = state.profilePayload?.ownProfile ? state.profilePayload.profile : null;
    state.profileBannerData = null;
    renderProfileBannerPreview(own?.bannerUrl || "");
    state.profileTrackInitial = String(own?.profileTrackId || "");
    renderProfileTrackOptions(state.profileTrackInitial);
    setStatus("#appProfileEditStatus", "");
    openSheet(form);
  }

  function renderProfileBannerPreview(source) {
    const preview = $("#appProfileBannerPreview");
    if (!preview) return;
    preview.innerHTML = source ? `<img src="${escapeHtml(source)}" alt="Aperçu de la bannière" />` : "<span>Aucune bannière : un dégradé à tes couleurs s'affiche.</span>";
    const remove = $("#appProfileBannerRemove");
    if (remove) remove.hidden = !source;
  }

  function renderProfileTrackOptions(selected) {
    const select = $("#appProfileTrack");
    if (!select) return;
    const tracks = [...(window.ImmigreExperienceBridge?.catalog?.() || [])].sort((a, b) => String(a.title).localeCompare(String(b.title), "fr"));
    select.innerHTML = `<option value="">Aucun titre</option>${tracks.map((track) => `<option value="${escapeHtml(track.id)}"${String(track.id) === selected ? " selected" : ""}>${escapeHtml(track.title)}</option>`).join("")}`;
    if (selected && !tracks.some((track) => String(track.id) === selected)) select.insertAdjacentHTML("beforeend", `<option value="${escapeHtml(selected)}" selected>Titre actuel</option>`);
  }

  function readProfileBanner(file, { crop = true } = {}) {
    if (!file || !file.type.startsWith("image/")) return Promise.reject(new Error("Choisis une image valide."));
    if (file.size > 12 * 1024 * 1024) return Promise.reject(new Error("La bannière doit faire moins de 12 Mo."));
    if (crop && window.ImmigreCropper) return window.ImmigreCropper.open(file, { aspect: 3, width: 1200, height: 400, title: "Recadre ta bannière", maxLength: 440000 });
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Impossible de lire cette image."));
      reader.onload = () => {
        const image = new Image();
        image.onerror = () => reject(new Error("Cette image ne peut pas être utilisée."));
        image.onload = () => {
          // 3:1 banner, centre crop, then lighter JPEG steps until it fits the server limit.
          const width = 1200, height = 400;
          const ratio = width / height;
          const sourceRatio = image.naturalWidth / image.naturalHeight;
          const cropWidth = sourceRatio > ratio ? image.naturalHeight * ratio : image.naturalWidth;
          const cropHeight = sourceRatio > ratio ? image.naturalHeight : image.naturalWidth / ratio;
          const canvas = document.createElement("canvas");
          canvas.width = width; canvas.height = height;
          canvas.getContext("2d").drawImage(image, (image.naturalWidth - cropWidth) / 2, (image.naturalHeight - cropHeight) / 2, cropWidth, cropHeight, 0, 0, width, height);
          for (const quality of [0.82, 0.72, 0.6, 0.5]) {
            const result = canvas.toDataURL("image/jpeg", quality);
            if (result.length <= 440000) return resolve(result);
          }
          reject(new Error("Cette image reste trop lourde après compression."));
        };
        image.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function closeProfileEditor() {
    $("#appProfileEditForm").hidden = true;
    $("#appSheetBackdrop").hidden = true;
    document.body.classList.remove("app-sheet-open");
    state.profileAvatarData = "";
    state.profileBannerData = null;
  }

  function readProfileAvatar(file) {
    if (!file || !file.type.startsWith("image/")) return Promise.reject(new Error("Choisis une image valide."));
    if (file.size > 8 * 1024 * 1024) return Promise.reject(new Error("L'avatar doit faire moins de 8 Mo."));
    if (window.ImmigreCropper) return window.ImmigreCropper.open(file, { aspect: 1, round: true, width: 640, height: 640, title: "Recadre ta photo", maxLength: 900000 });
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Impossible de lire cette image."));
      reader.onload = () => {
        const image = new Image();
        image.onerror = () => reject(new Error("Cette image ne peut pas être utilisée."));
        image.onload = () => {
          const canvas = document.createElement("canvas");
          const size = 640;
          const cropSize = Math.min(image.naturalWidth, image.naturalHeight);
          canvas.width = size;
          canvas.height = size;
          canvas.getContext("2d").drawImage(image, (image.naturalWidth - cropSize) / 2, (image.naturalHeight - cropSize) / 2, cropSize, cropSize, 0, 0, size, size);
          const result = canvas.toDataURL("image/jpeg", 0.82);
          if (result.length > 900000) return reject(new Error("Cette image reste trop lourde après compression."));
          resolve(result);
        };
        image.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function submitProfileEdit(event) {
    event.preventDefault();
    if (!state.user) return openAuth("login");
    const submit = $("#appProfileEditSubmit");
    submit.disabled = true;
    setStatus("#appProfileEditStatus", "Enregistrement...");
    try {
      const update = { action: "update-profile", displayName: $("#appProfileDisplayName").value.trim(), bio: $("#appProfileBio").value.trim(), avatarUrl: state.profileAvatarData };
      if (state.profileBannerData !== null) update.bannerUrl = state.profileBannerData;
      const track = $("#appProfileTrack")?.value ?? state.profileTrackInitial;
      if (track !== state.profileTrackInitial) update.profileTrackId = track;
      const data = await api(update);
      setUser(data.user);
      closeProfileEditor();
      await loadFeed();
      await loadProfile();
      showToast("Profil mis à jour.");
    } catch (error) {
      setStatus("#appProfileEditStatus", error.message, "error");
    } finally {
      submit.disabled = false;
    }
  }

  async function submitPasswordChange(event) {
    event.preventDefault();
    if (!state.user) return openAuth("login");
    const currentPassword = $("#appCurrentPassword").value;
    const newPassword = $("#appNewPassword").value;
    const confirmPassword = $("#appConfirmPassword").value;
    if (newPassword !== confirmPassword) {
      return setStatus("#appPasswordStatus", "Les deux nouveaux mots de passe ne correspondent pas.", "error");
    }
    const submit = $("#appPasswordSubmit");
    submit.disabled = true;
    setStatus("#appPasswordStatus", "Modification en cours...");
    try {
      const data = await api({ action: "change-password", currentPassword, newPassword });
      setUser(data.user || state.user);
      $("#appPasswordForm").reset();
      setStatus("#appPasswordStatus", "Mot de passe modifié.");
      showToast("Mot de passe modifié.");
    } catch (error) {
      setStatus("#appPasswordStatus", error.message, "error");
    } finally {
      submit.disabled = false;
    }
  }

  async function logoutDevice() {
    if (!state.user || state.loggingOut) return;
    if (state.pushBusy) return showToast("Attends la fin du réglage des notifications.");
    if (!window.confirm("Se déconnecter sur cet appareil ? Tes autres sessions resteront ouvertes.")) return;
    state.loggingOut = true;
    const button = $("#appLogout");
    button.disabled = true;
    button.querySelector("span").textContent = "Déconnexion…";
    try {
      const plugin = nativeNotificationsPlugin();
      let fcmToken = state.nativeFcmToken || "";
      let subscription = null;
      // Aucun identifiant ne doit supprimer les abonnements des autres appareils.
      if (plugin?.getToken && !fcmToken) {
        const result = await withTimeout(plugin.getToken(), 3000, "Firebase indisponible").catch(() => null);
        fcmToken = result?.token || "";
      } else if (!plugin && navigator.serviceWorker?.getRegistration) {
        const lookup = navigator.serviceWorker.getRegistration("/social-app/")
          .then(registration => registration?.pushManager?.getSubscription());
        subscription = await withTimeout(lookup, 3000, "Notifications indisponibles").catch(() => null);
      }
      await api({ action: "logout", fcmToken, endpoint: subscription?.endpoint || "" });
      if (subscription) await withTimeout(subscription.unsubscribe(), 2000, "").catch(() => {});
      for (const controller of activeReadRequests.keys()) controller.abort();
      $("#appPasswordForm").reset();
      try {
        sessionStorage.removeItem(VIEW_SESSION_KEY);
        localStorage.removeItem("immigre-v2-identity");
        localStorage.removeItem("immigre-daily-vote-prompted");
      } catch {}
      setUser(null);
      // Isoler les états en mémoire des modules sociaux, admin et lecteur.
      window.location.replace("/social-app/");
    } catch (error) {
      state.loggingOut = false;
      button.disabled = false;
      button.querySelector("span").textContent = "Se déconnecter";
      showToast(error.message || "Déconnexion impossible. Réessaie.", "error");
    }
  }

  async function closeOtherSessions() {
    if (!state.user) return openAuth("login");
    try {
      await api({ action: "close-other-sessions" });
      showToast("Les autres sessions ont été fermées.");
    } catch (error) {
      showToast(error.message, "error");
    }
  }

  async function exportAccountData() {
    if (!state.user) return openAuth("login");
    try {
      const data = await api({ action: "export-account" });
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `immigre-app-${state.user.username}-donnees.json`;
      link.click();
      URL.revokeObjectURL(url);
      showToast("Tes données ont été téléchargées.");
    } catch (error) {
      showToast(error.message, "error");
    }
  }

  async function deleteAccount() {
    if (!state.user) return openAuth("login");
    if (!window.confirm("Supprimer définitivement ton compte, tes posts et tes playlists ?")) return;
    const confirmation = window.prompt(`Tape ${state.user.username} pour confirmer la suppression.`);
    if (confirmation !== state.user.username) return showToast("Suppression annulée.");
    try {
      await api({ action: "delete-account" });
      state.posts = [];
      state.feedFingerprint = "[]";
      state.notifications = [];
      state.notificationFingerprint = "";
      setUser(null);
      renderFeed();
      renderNotifications();
      setView("feed");
      showToast("Compte supprimé.");
    } catch (error) {
      showToast(error.message, "error");
    }
  }

  function showSettingsSection(section = "") {
    const home = $("#appSettingsHome");
    if (!home) return;
    const selected = String(section || "").trim();
    home.hidden = Boolean(selected);
    $$("[data-settings-panel]").forEach((panel) => {
      panel.hidden = panel.dataset.settingsPanel !== selected;
    });
    $("#appSettingsView")?.classList.toggle("is-section-open", Boolean(selected));
    requestAnimationFrame(() => scrollAppTo(0, "auto"));
  }

  function runViewTransition(update, previousView, nextView) {
    const order = ["home", "music", "feed", "live", "games", "profile", "passport", "settings"];
    const previousIndex = order.indexOf(previousView);
    const nextIndex = order.indexOf(nextView);
    const direction = state.navDirection || (previousIndex >= 0 && nextIndex >= 0 && nextIndex < previousIndex ? "back" : "forward");
    state.navDirection = "";
    // Une seule animation : l'écran entrant glisse dans le sens de la navigation. Pas de capture de toute la page
    // (startViewTransition), qui donnait sur iOS l'impression d'une page web qui se recharge.
    document.documentElement.dataset.appTransition = direction;
    if (document.body.dataset.navDirection !== direction) document.body.dataset.navDirection = direction;
    update();
  }

  let navigationRevision = 0;
  function setView(view, { preserveProfile = false, loadProfile: shouldLoadProfile = true } = {}) {
    const requestedMusicSpace = view === "clips" ? "clips" : ["music", "radio"].includes(view) ? "music" : "";
    const requestedMusicTab = view === "radio" ? "radio" : view === "music" ? "tracks" : "";
    navigationRevision++;
    if (requestedMusicSpace && !window.ImmigreHub) document.body.dataset.musicStart = view;
    if (["clips", "radio"].includes(view)) view = "music";
    rememberAppView(view);
    const previousView = state.screen;
    const initialized = Boolean(document.body.dataset.appScreen);
    if (initialized && previousView === view) {
      if (requestedMusicSpace) window.ImmigreHub?.setMusicSpace?.(requestedMusicSpace);
      if (requestedMusicTab) window.ImmigreHub?.setMusicCatalogTab?.(requestedMusicTab);
      if (view === "profile" && !preserveProfile) {
        state.profileId = "";
        state.profileUsername = "";
        if (shouldLoadProfile) loadProfile();
      }
      if (view === "notifications") loadNotifications();
      scrollAppTo(0, state.reducedMotion ? "auto" : "smooth");
      return;
    }
    if (initialized && previousView) state.viewScroll[previousView] = appScrollTop();
    if (previousView === "feed" && view !== "feed") {
      $$("#appFeed video, #appFeed audio").forEach((media) => media.pause());
    }
    if (view === "profile" && !preserveProfile) {
      state.profileId = "";
      state.profileUsername = "";
    }
    runViewTransition(() => {
      state.screen = view;
      document.body.dataset.appScreen = view;
      $$('[data-app-screen]').forEach((section) => section.classList.toggle("is-active", section.dataset.appScreen === view));
      $$('[data-app-view]').forEach((button) => button.classList.toggle("is-active", button.dataset.appView === view));
      $("#appKommuNav")?.classList.toggle("is-active", view === "feed" || view === "live");
      if (view === "settings") showSettingsSection();
      if (view === "notifications") loadNotifications();
      if (view === "members") loadCommunityDashboard();
      if (view === "profile" && shouldLoadProfile) loadProfile();
      if (view === "feed" && previousView !== "feed") loadFeed({ silent: true });
      renderNotificationBeacon();
      window.dispatchEvent(new CustomEvent("immigre:viewchange", { detail: { view } }));
      if (requestedMusicSpace) window.ImmigreHub?.setMusicSpace?.(requestedMusicSpace);
      if (requestedMusicTab) window.ImmigreHub?.setMusicCatalogTab?.(requestedMusicTab);
      scrollAppTo(state.viewScroll[view] || 0);
    }, previousView, view);
  }

  async function refreshAll() {
    await loadFeed({ silent: true });
    if (state.user) await loadNotifications();
    if (state.screen === "profile") await loadProfile();
  }

  function setPullDistance(distance) {
    state.pullDistance = distance;
    const indicator = $("#appPullRefresh");
    if (!indicator) return;
    const ready = distance >= 64;
    indicator.style.setProperty("--pull-distance", distance + "px");
    indicator.style.setProperty("--pull-progress", Math.min(1, distance / 64).toFixed(3));
    indicator.classList.toggle("is-ready", ready);
    const label = $("#appPullRefreshLabel");
    if (label && !state.pullRefreshing) label.textContent = ready ? "Relâche pour actualiser" : "Tire pour actualiser";
  }

  async function triggerPullRefresh() {
    if (state.pullRefreshing) return;
    state.pullRefreshing = true;
    const indicator = $("#appPullRefresh");
    indicator?.classList.add("is-refreshing");
    const label = $("#appPullRefreshLabel");
    if (label) label.textContent = "Actualisation...";
    setPullDistance(76);
    try {
      await refreshAll();
    } finally {
      state.pullRefreshing = false;
      indicator?.classList.remove("is-refreshing");
      setPullDistance(0);
    }
  }

  function bindPullToRefresh() {
    document.addEventListener("touchstart", (event) => {
      const scrollTop = appScrollTop();
      const blocked = state.screen !== "feed"
        || state.pullRefreshing
        || document.body.classList.contains("app-sheet-open")
        || document.body.classList.contains("app-media-lightbox-open")
        || scrollTop > 2;
      if (blocked || !event.target.closest("#appFeedView")) {
        state.pullTracking = false;
        return;
      }
      state.pullTracking = true;
      state.pullStartY = event.touches[0]?.clientY || 0;
      setPullDistance(0);
    }, { passive: true });

    document.addEventListener("touchmove", (event) => {
      if (!state.pullTracking) return;
      const distance = (event.touches[0]?.clientY || 0) - state.pullStartY;
      if (distance <= 0) {
        state.pullTracking = false;
        setPullDistance(0);
        return;
      }
      event.preventDefault();
      setPullDistance(Math.min(92, distance * 0.55));
    }, { passive: false });

    const finishPull = () => {
      if (!state.pullTracking) return;
      const shouldRefresh = state.pullDistance >= 64;
      state.pullTracking = false;
      if (shouldRefresh) {
        void triggerPullRefresh();
      } else {
        setPullDistance(0);
      }
    };
    document.addEventListener("touchend", finishPull, { passive: true });
    document.addEventListener("touchcancel", finishPull, { passive: true });
  }

  async function refreshAfterResume() {
    if (document.visibilityState !== "visible") return;
    repairInteractiveState({ resetGesture: true });
    if (state.resumeRequest) return state.resumeRequest;
    const now = Date.now();
    // Coming back to the app often: one refresh every 15 s is enough.
    if (now - state.lastResumeRefreshAt < 15_000) return;
    state.lastResumeRefreshAt = now;
    state.resumeRequest = (async () => {
      if (!state.user && !state.loggingOut) await loadSession();
      return Promise.allSettled([
      state.screen === "feed" ? loadFeed({ silent: true }) : Promise.resolve(),
      state.screen === "profile" ? loadProfile() : Promise.resolve(),
      state.user ? loadNotifications() : Promise.resolve(),
      state.user && now - (state.pushCheckedAt || 0) > 600_000 ? loadPushConfig() : Promise.resolve(),
      loadDailyVoteData(),
      ]);
    })().finally(() => { state.resumeRequest = null; });
    return state.resumeRequest;
  }

  function repairInteractiveState({ resetGesture = false } = {}) {
    const staleBefore = Date.now() - 10_000;
    for (const [controller, startedAt] of activeReadRequests) {
      if (startedAt <= staleBefore) controller.abort();
    }
    const blockers = [
      ["app-sheet-open", "#appComposeSheet:not([hidden]), #appAuthSheet:not([hidden]), #appDeleteConfirm:not([hidden]), #appProfileEditForm:not([hidden])"],
      ["app-emote-picker-open", "#appEmotePicker:not([hidden])"],
      ["app-media-lightbox-open", "#appMediaLightbox:not([hidden])"],
      ["app-post-detail-open", "#appPostDetail:not([hidden])"],
      ["app-daily-vote-open", "#appDailyVote:not([hidden])"],
      ["app-push-welcome-open", "#appPushWelcome:not([hidden])"],
      ["app-activity-consent-open", "#appActivityConsent:not([hidden])"],
      ["app-install-guide-open", "#appInstallGuide:not([hidden])"],
    ];
    for (const [className, selector] of blockers) {
      if (document.body.classList.contains(className) && !document.querySelector(selector)) document.body.classList.remove(className);
    }
    const sheetOpen = document.querySelector(blockers[0][1]);
    const sheetBackdrop = $("#appSheetBackdrop");
    if (!sheetOpen && sheetBackdrop && !sheetBackdrop.hidden) sheetBackdrop.hidden = true;
    document.documentElement.classList.remove("app-view-transitioning");
    if (resetGesture) {
      state.pullTracking = false;
      setPullDistance(0);
    }
  }

  function setupAppUpdates() {
    if (!("serviceWorker" in navigator)) return;
    const hadController = Boolean(navigator.serviceWorker.controller);

    navigator.serviceWorker.addEventListener("message", (event) => {
      if (event.data?.type === "social-refresh") refreshAfterResume();
      if (event.data?.type === "immigre-cache-ready") window.dispatchEvent(new CustomEvent("immigre:cache-ready", { detail: { version: event.data.version } }));
    });

    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadController || state.appUpdatePending) return;
      state.appUpdatePending = true;
    });

    const check = async () => {
      try {
        const registration = await navigator.serviceWorker.ready;
        await registration.update();
      } catch {
        // Le navigateur réessaiera lors du prochain retour au premier plan.
      }
    };

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        check();
        refreshAfterResume();
      }
    });
    // pageshow also fires on the first load: only a page restored from memory needs a refresh.
    window.addEventListener("pageshow", (event) => {
      if (!event.persisted) return;
      check();
      refreshAfterResume();
    });
    window.setTimeout(check, 2500);
  }

  function mentionContext(textarea) {
    const before = textarea.value.slice(0, textarea.selectionStart);
    const match = before.match(/(?:^|\s)@([\p{L}\p{N}_.-]*)$/u);
    return match ? { query: match[1], start: before.length - match[1].length - 1 } : null;
  }

  async function loadMentionSuggestions(textarea) {
    const context = mentionContext(textarea);
    const menu = textarea.closest(".app-comment-form")?.querySelector(".app-comment-mention-menu") || $("#appMentionMenu");
    if (!context) {
      menu.hidden = true;
      return;
    }
    state.mentionTarget = textarea;
    const requestId = ++state.mentionRequestId;
    try {
      const data = await api(null, `?view=members&search=${encodeURIComponent(context.query)}`);
      if (requestId !== state.mentionRequestId) return;
      const members = data.members || [];
      menu.innerHTML = members.length ? members.map((member) => `<button type="button" class="app-mention-option" data-mention-username="${escapeHtml(member.username)}">${frameAvatarMarkup(member, member.username)}<span><strong>@${escapeHtml(member.username)}</strong><small>${escapeHtml(member.displayName)}</small></span></button>`).join("") : "";
      menu.hidden = !members.length;
    } catch {
      menu.hidden = true;
    }
  }

  function insertMention(username) {
    const textarea = state.mentionTarget || $("#appComposeBody");
    const context = mentionContext(textarea);
    if (!context) return;
    const before = textarea.value.slice(0, context.start);
    const after = textarea.value.slice(textarea.selectionStart);
    textarea.value = `${before}@${username} ${after}`;
    const cursor = before.length + username.length + 2;
    textarea.setSelectionRange(cursor, cursor);
    textarea.focus();
    const menu = textarea.closest(".app-comment-form")?.querySelector(".app-comment-mention-menu") || $("#appMentionMenu");
    menu.hidden = true;
    $("#appComposeCount").textContent = `${textarea.value.length} / 700`;
  }

  function initInstallPrompt() {
    const installButton = $("#appInstall");
    if (platform.isNativeApp) {
      installButton.hidden = true;
      dismissInstallGuide();
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.register("/social-app-sw.js?v=112", { scope: "/social-app/", updateViaCache: "none" }).catch(() => {});
      }
      return;
    }
    window.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault();
      state.deferredInstallPrompt = event;
      installButton.hidden = false;
      const guideButton = $("#appInstallGuideNative");
      if (guideButton && platform.isAndroid) {
        guideButton.hidden = false;
        guideButton.textContent = "Installer sur Android";
      }
    });
    installButton.addEventListener("click", showInstallGuide);
    if (platform.isIos && !platform.isStandalone) {
      installButton.hidden = false;
      installButton.title = "Ajouter à l'écran d'accueil";
      installButton.addEventListener("click", (event) => {
        event.stopImmediatePropagation();
        showInstallGuide();
      }, true);
    }
    window.addEventListener("appinstalled", () => {
      dismissInstallGuide();
      installButton.hidden = true;
    });
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/social-app-sw.js?v=112", { scope: "/social-app/", updateViaCache: "none" }).catch(() => {});
    }
  }

  function bindEvents() {
    window.ImmigreSocialComfort.init({ owner: () => state.user?.id });
    window.ImmigreVoice?.comments({
      selector: ".app-comment-form", owner: () => state.user?.id,
      media: form => commentMediaByForm.get(form),
      upload: file => uploadMediaAsset(file, { voice: true }),
      add: (form, asset) => {
        if (commentMediaByForm.has(form)) throw new Error("Retire le média déjà joint avant d’ajouter un vocal.");
        commentMediaByForm.set(form, asset);
        const preview = form.querySelector(".app-comment-media-preview");
        preview.hidden = false;
        preview.innerHTML = `${window.ImmigreVoice.render(asset.url, "", true)}<button type="button" data-remove-comment-media aria-label="Retirer le vocal">×</button>`;
      },
      toast: message => showToast(message),
    });
    window.ImmigreVoice?.mount({
      owner: () => state.user?.id,
      canAttach: () => !!state.user && state.media.length < 4,
      upload: (file) => uploadMediaAsset(file, { voice: true }),
      add: (asset) => {
        if (state.media.length >= 4) throw new Error("Maximum 4 médias par post. Retire un média pour ajouter le vocal.");
        state.media.push(asset); renderUploadPreview(); saveComposeDraft();
      },
      toast: (message) => showToast(message),
    });
    $("#appSettingsPush").addEventListener("click", () => togglePushNotifications());
    $("#appSettingsPushTest").addEventListener("click", sendPushTest);
    $("#appSettingsClearCache").addEventListener("click", clearImageCache);
    $("#appActivityConsentSettings").addEventListener("click", () => {
      if (!state.user) return openAuth("login");
      submitActivityConsent(!Boolean(state.user.activityConsent));
    });
    $("#appNotificationSound").addEventListener("change", (event) => {
      state.notificationSound = event.target.checked;
      localStorage.setItem("immigre-social-notification-sound", state.notificationSound ? "1" : "0");
      if (state.notificationSound) playNotificationSound();
    });
    $("#appReducedMotion").addEventListener("change", (event) => {
      state.reducedMotion = event.target.checked;
      localStorage.setItem("immigre-social-reduced-motion", state.reducedMotion ? "1" : "0");
      updateSettingsUi();
    });
    $("#appPushWelcomeEnable").addEventListener("click", () => togglePushNotifications());
    $("#appPushWelcomeLater").addEventListener("click", dismissPushWelcome);
    $("#appActivityConsentAccept").addEventListener("click", () => submitActivityConsent(true));
    $("#appActivityConsentDecline").addEventListener("click", () => submitActivityConsent(false));
    $("#appInstallDismiss").addEventListener("click", dismissInstallGuide);
    $("#appInstallGuideClose").addEventListener("click", dismissInstallGuide);
    $("#appInstallGuideNative").addEventListener("click", installFromGuide);
    $("#appInstallCopyLink")?.addEventListener("click", copyInstallLink);
    $$(`[data-app-daily-vote-choice]`).forEach((button) => {
      button.addEventListener("click", () => submitDailyVote(button.dataset.appDailyVoteChoice));
    });
    $("#appDailyVoteClose").addEventListener("click", closeDailyVotePopup);
    $("#v4Results")?.addEventListener("click", () => openDailyVotePopup("results"));
    $("#appProfileEditForm").addEventListener("submit", submitProfileEdit);
    $("#appPasswordForm").addEventListener("submit", submitPasswordChange);
    $("#appLogout").addEventListener("click", logoutDevice);
    $("#appCloseSessions").addEventListener("click", closeOtherSessions);
    $("#appExportAccount").addEventListener("click", exportAccountData);
    $("#appDeleteAccount").addEventListener("click", deleteAccount);
    $("#appProfileEditClose").addEventListener("click", closeProfileEditor);
    $("#appProfileAvatarInput").addEventListener("change", async (event) => {
      try {
        state.profileAvatarData = await readProfileAvatar(event.target.files[0]);
        $("#appProfileEditPreview").innerHTML = `<img src="${escapeHtml(state.profileAvatarData)}" alt="Aperçu de l'avatar" />`;
        setStatus("#appProfileEditStatus", "Avatar prêt.");
      } catch (error) {
        setStatus("#appProfileEditStatus", error.name === "AbortError" ? "" : error.message, error.name === "AbortError" ? "" : "error");
      }
      event.target.value = "";
    });
    window.addEventListener("immigre:outfit", () => {
      if (state.screen === "profile" && state.profilePayload?.ownProfile) void loadProfile();
    });
    $$("[data-v4-banner]").forEach(button => button.addEventListener("click", async () => {
      const picker = button.parentElement;
      const submit = $("#appProfileEditSubmit");
      if (submit.disabled) return;
      submit.disabled = true;
      picker.setAttribute("aria-busy", "true");
      setStatus("#appProfileEditStatus", "Préparation de la bannière…");
      try {
        const response = await fetch(`/assets/app-preview/${button.dataset.v4Banner}.webp`);
        if (!response.ok) throw new Error("Bannière indisponible.");
        const image = await readProfileBanner(await response.blob(), { crop: false });
        if ($("#appProfileEditForm").hidden) return;
        state.profileBannerData = image;
        renderProfileBannerPreview(image);
        setStatus("#appProfileEditStatus", "Bannière prête.");
      } catch {
        setStatus("#appProfileEditStatus", "Bannière indisponible. Réessaie en ligne.", "error");
      } finally {
        submit.disabled = false;
        picker.removeAttribute("aria-busy");
      }
    }));
    $("#appProfileBannerInput")?.addEventListener("change", async (event) => {
      try {
        state.profileBannerData = await readProfileBanner(event.target.files[0]);
        renderProfileBannerPreview(state.profileBannerData);
        setStatus("#appProfileEditStatus", "Bannière prête.");
      } catch (error) {
        setStatus("#appProfileEditStatus", error.name === "AbortError" ? "" : error.message, error.name === "AbortError" ? "" : "error");
      }
      event.target.value = "";
    });
    $("#appProfileBannerRemove")?.addEventListener("click", () => {
      state.profileBannerData = "";
      renderProfileBannerPreview("");
    });
    window.addEventListener("immigre:catalog", () => {
      if (state.profilePayload?.profile?.profileTrackId) renderProfileView();
      if ($("#appFeed .app-post-track.is-missing")) renderFeed();
      if (!$("#appProfileEditForm")?.hidden) renderProfileTrackOptions($("#appProfileTrack")?.value ?? state.profileTrackInitial ?? "");
    });
    $("#appComposeButton")?.addEventListener("click", openCompose);
    window.addEventListener("immigre:open-compose", () => { setView("feed"); window.setTimeout(openCompose, 40); });
    window.addEventListener("immigre:open-post", (event) => { void openFeedPost(event.detail?.postId, { commentId: event.detail?.commentId }); });
    window.addEventListener("immigre:notification-navigation-change", renderNotificationBeacon);
    $("#appVersionShortcut")?.addEventListener("click", openVersionHistory);
    window.addEventListener("immigre:open-version-history", openVersionHistory);
    $("#appAuthForm").addEventListener("submit", submitAuth);
    $("#appComposeForm").addEventListener("submit", submitPost);
    $("#appAuthSwitch").addEventListener("click", () => openAuth(state.authMode === "login" ? "register" : "login"));
    $("#appSheetBackdrop").addEventListener("click", closeSheets);
    $("#appEmoteSearch").addEventListener("input", (event) => { state.emoteSearch = event.target.value; renderEmotePicker(); });
    $("#appSearchToggle").addEventListener("click", () => { $("#appSearch").hidden = false; $("#appSearchInput").focus(); });
    $("#appSearchClose").addEventListener("click", () => { $("#appSearch").hidden = true; state.search = ""; $("#appSearchInput").value = ""; renderFeed(); });
    $("#appSearchInput").addEventListener("input", (event) => {
      state.search = event.target.value;
      cancelAnimationFrame(state.searchRenderFrame);
      state.searchRenderFrame = requestAnimationFrame(renderFeed);
    });
    $("#appMediaInput").addEventListener("change", async (event) => {
      const files = [...event.target.files];
      const available = 4 - state.media.length;
      if (available <= 0) {
        showToast("Maximum 4 médias par post.", "error");
        event.target.value = "";
        return;
      }
      if (files.length > available) showToast(`Seulement ${available} média${available > 1 ? "s" : ""} ajouté${available > 1 ? "s" : ""}.`, "error");
      for (const file of files.slice(0, available)) {
        try { await uploadMedia(file); } catch (error) { showToast(error.message, "error"); }
      }
      event.target.value = "";
    });
    $("#appComposeBody").addEventListener("input", (event) => {
      const youtube = extractYoutubePreview(event.target.value);
      if (youtube.url) {
        state.youtubeUrl = youtube.url;
        event.target.value = youtube.text;
        renderUploadPreview();
      }
      $("#appComposeCount").textContent = `${event.target.value.length} / 700`;
      renderEmoteInputPreview(event.target);
      clearTimeout(state.mentionTimer);
      state.mentionTimer = setTimeout(() => loadMentionSuggestions(event.target), 130);
      saveComposeDraft();
    });
    document.addEventListener("input", (event) => {
      const input = event.target.closest(".app-comment-form input[name=body], .app-comment-edit-form input[name=body]");
      if (!input) return;
      const form = input.closest(".app-comment-form");
      if (!form) {
        renderEmoteInputPreview(input);
        return;
      }
      const youtube = extractYoutubePreview(input.value);
      if (youtube.url) {
        commentYoutubeByForm.set(form, youtube.url);
        input.value = youtube.text;
        const preview = $(".app-comment-youtube-preview", form);
        if (preview) { preview.hidden = false; preview.innerHTML = `▶ Aperçu YouTube prêt <button type="button" data-remove-comment-youtube aria-label="Retirer">×</button>`; }
      }
      clearTimeout(state.mentionTimer);
      state.mentionTimer = setTimeout(() => loadMentionSuggestions(input), 130);
      renderEmoteInputPreview(input);
      startTyping(form.dataset.postId);
    });
    document.addEventListener("focusout", (event) => { if (event.target.matches?.(".app-comment-form input[name=body]")) window.setTimeout(stopTyping, 200); });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !$("#appEmotePicker")?.hidden) {
        event.preventDefault();
        closeEmotePicker();
      } else if (event.key === "Escape" && !$("#appPostDetail")?.hidden) {
        event.preventDefault();
        closePostDetail();
      }
    });
    document.addEventListener("click", async (event) => {
      const postDetailClose = event.target.closest("[data-app-post-detail-close]");
      if (postDetailClose) return closePostDetail();
      const notification = event.target.closest("[data-app-notification-id]");
      if (notification) {
        event.preventDefault();
        const postId = notification.dataset.appNotificationPost;
        const commentId = notification.dataset.appNotificationComment;
        void markNotificationsRead(notification.dataset.appNotificationId);
        await openFeedPost(postId, { commentId, returnFocus: notification });
        return;
      }
      const emoteClose = event.target.closest("[data-app-emote-close]");
      if (emoteClose) return closeEmotePicker();
      const emoteOpen = event.target.closest("[data-app-emote-open]");
      if (emoteOpen) {
        const form = emoteOpen.closest("form");
        return openEmotePicker(form?.querySelector("textarea, input[name=body]") || $("#appComposeBody"));
      }
      const emoteCategory = event.target.closest("[data-app-emote-category]");
      if (emoteCategory) { state.emoteCategory = emoteCategory.dataset.appEmoteCategory; state.emoteSearch = ""; $("#appEmoteSearch").value = ""; renderEmotePicker(); return; }
      const emoteCode = event.target.closest("[data-app-emote-code]");
      if (emoteCode) { insertEmote(emoteCode.dataset.appEmoteCode); closeEmotePicker(); return; }
      const close = event.target.closest("[data-close-sheet]");
      if (close) return closeSheets();
      const mediaClose = event.target.closest("[data-app-media-close]");
      if (mediaClose) return closeMediaLightbox();
      if (event.target.closest("[data-app-retry-feed]")) return loadFeed();
      if (event.target.closest("[data-app-retry-profile]")) return loadProfile();
      if (!$("#appMediaLightbox")?.hidden && (event.target === $(".app-media-lightbox-content") || event.target === $("#appMediaLightboxBody"))) return closeMediaLightbox();
      const videoStart = event.target.closest("[data-app-video-start]");
      if (videoStart) {
        const video = videoStart.closest(".app-post-video")?.querySelector("video");
        if (!video) return;
        videoStart.hidden = true;
        video.preload = "metadata";
        video.play().catch(() => { videoStart.hidden = false; });
        return;
      }
      const mediaOpen = event.target.closest("[data-app-media-open]");
      if (mediaOpen) {
        return openMediaLightbox(mediaOpen.dataset.appMediaOpen, mediaOpen.dataset.appMediaType);
      }
      const auth = event.target.closest("[data-open-auth]");
      if (auth) return openAuth(auth.dataset.openAuth);
      const settingsSection = event.target.closest("[data-settings-section]");
      if (settingsSection) return showSettingsSection(settingsSection.dataset.settingsSection);
      if (event.target.closest("[data-settings-root]")) return showSettingsSection();
      if (event.target.closest("#appAdminShortcut")) {
        if (!state.user || $("#appAdminShortcut")?.hidden) return;
        setView("admin");
        return;
      }
      const view = event.target.closest("[data-app-view]");
      if (view) { window.ImmigreV2Polish?.haptic?.("selection"); return setView(view.dataset.appView); }
      const profileId = event.target.closest("[data-app-profile-id]");
      if (profileId) {
        const targetId = String(profileId.dataset.appProfileId || "").trim();
        return targetId ? showProfile(targetId) : showProfileByUsername(profileId.dataset.appProfileUsername || "");
      }
      const profileUsername = event.target.closest("[data-app-profile-username]");
      if (profileUsername) return showProfileByUsername(profileUsername.dataset.appProfileUsername);
      const pollVotersToggle = event.target.closest("[data-poll-voters]");
      if (pollVotersToggle) {
        const poll = pollVotersToggle.closest(".app-poll");
        const panel = $("[data-poll-voters-panel]", poll);
        if (panel) {
          panel.hidden = !panel.hidden;
          pollVotersToggle.textContent = panel.hidden ? "Voir qui a voté" : "Masquer les votants";
        }
        return;
      }
      const replyButton = event.target.closest("[data-app-reply-comment]");
      if (replyButton) {
        if (!state.user) return openAuth("login");
        const form = replyButton.closest(".app-comment")?.querySelector(".app-comment-reply-form");
        if (form) {
          form.hidden = !form.hidden;
          if (!form.hidden) $("input", form)?.focus();
        }
        return;
      }
      const quoteButton = event.target.closest("[data-app-quote-post]");
      if (quoteButton) {
        if (!state.user) return openAuth("login");
        state.quotePost = state.posts.find((post) => post.id === quoteButton.dataset.appQuotePost || post.original?.id === quoteButton.dataset.appQuotePost) || null;
        saveComposeDraft(); openCompose(); return;
      }
      const editButton = event.target.closest("[data-app-edit-comment]");
      if (editButton) {
        const comment = editButton.closest(".app-comment");
        const body = $("[data-app-comment-body]", comment);
        const form = $(".app-comment-edit-form", comment);
        if (body && form) {
          body.hidden = true;
          form.hidden = false;
          $("input", form)?.focus();
        }
        return;
      }
      const cancelEdit = event.target.closest("[data-app-cancel-edit]");
      if (cancelEdit) {
        const comment = cancelEdit.closest(".app-comment");
        const body = $("[data-app-comment-body]", comment);
        const form = $(".app-comment-edit-form", comment);
        if (body && form) {
          body.hidden = false;
          form.hidden = true;
        }
        return;
      }
      const deleteCommentButton = event.target.closest("[data-app-delete-comment]");
      if (deleteCommentButton) {
        deleteComment(deleteCommentButton.dataset.appDeleteComment, deleteCommentButton.closest(".app-comment"));
        return;
      }
      const mention = event.target.closest("[data-mention-username]");
      if (mention) return insertMention(mention.dataset.mentionUsername);
      const notificationFilter = event.target.closest("[data-notification-filter]");
      if (notificationFilter) {
        state.notificationFilter = notificationFilter.dataset.notificationFilter === "unread" ? "unread" : "all";
        renderNotifications();
        return;
      }
      const moreProfile = event.target.closest("[data-profile-more]");
      if (moreProfile) {
        const payload = state.profilePayload;
        if (!payload?.nextCursor) return;
        moreProfile.disabled = true;
        try {
          const data = await api(null, `?view=profile&userId=${encodeURIComponent(payload.profile.id)}&before=${encodeURIComponent(payload.nextCursor)}`);
          if (state.profilePayload !== payload) return;
          payload.posts = [...new Map([...payload.posts, ...data.posts].map((post) => [post.id, post])).values()];
          payload.nextCursor = data.nextCursor;
          renderProfileView();
        } catch (error) { showToast(error.message, "error"); moreProfile.disabled = false; }
        return;
      }
      const profileTrackButton = event.target.closest("[data-profile-play-track]");
      if (profileTrackButton) {
        window.ImmigreExperienceBridge?.play?.(profileTrackButton.dataset.profilePlayTrack);
        return;
      }
      const profileTab = event.target.closest("[data-profile-tab]");
      if (profileTab) {
        state.profileTab = ["posts", "playlists", "about"].includes(profileTab.dataset.profileTab) ? profileTab.dataset.profileTab : "posts";
        renderProfileView();
        return;
      }
      const statusButton = event.target.closest("[data-app-status]");
      if (statusButton) return submitCommunityStatus(statusButton.dataset.appStatus || "");
      const editProfile = event.target.closest("#appProfileEditButton");
      if (editProfile) return openProfileEditor();
      const openSettings = event.target.closest("#appProfileSettingsButton");
      if (openSettings) {
        setView("settings");
        return;
      }
      const removeMedia = event.target.closest("[data-remove-media]");
      if (removeMedia) { state.media.splice(Number(removeMedia.dataset.removeMedia), 1); renderUploadPreview(); saveComposeDraft(); return; }
      const removeYoutube = event.target.closest("[data-remove-youtube]");
      if (removeYoutube) { state.youtubeUrl = ""; renderUploadPreview(); saveComposeDraft(); return; }
      const removeQuote = event.target.closest("[data-remove-quote]");
      if (removeQuote) { state.quotePost = null; renderQuotePreview(); saveComposeDraft(); return; }
      const removeCommentYoutube = event.target.closest("[data-remove-comment-youtube]");
      if (removeCommentYoutube) {
        const form = removeCommentYoutube.closest(".app-comment-form"); commentYoutubeByForm.delete(form);
        const preview = $(".app-comment-youtube-preview", form); if (preview) { preview.hidden = true; preview.innerHTML = ""; }
        return;
      }
      const removeCommentMedia = event.target.closest("[data-remove-comment-media]");
      if (removeCommentMedia) {
        const form = removeCommentMedia.closest(".app-comment-form");
        commentMediaByForm.delete(form);
        const preview = $(".app-comment-media-preview", form);
        preview.hidden = true;
        preview.innerHTML = "";
        return;
      }
      const hashtag = event.target.closest("[data-app-hashtag]");
      if (hashtag) {
        event.preventDefault();
        event.stopPropagation();
        state.hashtag = hashtag.dataset.appHashtag;
        if (state.postDetailId) closePostDetail({ restoreFocus: false });
        if (state.screen !== "feed") setView("feed");
        renderFeed();
        scrollAppTo(0);
        return;
      }
      if (event.target.closest("[data-app-hashtag-clear]")) { state.hashtag = ""; renderFeed(); return; }
      const peek = event.target.closest("[data-app-reply-peek]");
      if (peek) {
        const post = peek.closest("[data-app-post]");
        const details = post && $("details.app-comments", post);
        if (details) {
          details.open = true;
          const comment = $(`[data-app-comment-id="${CSS.escape(peek.dataset.commentId)}"]`, details);
          (comment || details).scrollIntoView({ behavior: state.reducedMotion ? "auto" : "smooth", block: "nearest" });
        }
        return;
      }
      const postTrack = event.target.closest("[data-app-post-track]");
      if (postTrack) { window.ImmigreExperienceBridge?.play?.(postTrack.dataset.appPostTrack); window.ImmigreFx?.haptic?.("light"); return; }
      if (event.target.closest("[data-remove-shared-track]")) { state.sharedTrack = null; renderTrackAttachment(); return; }
      if (event.target.closest("#appQuickCompose")) { openCompose(); return; }
      const action = event.target.closest("[data-action]");
      if (action) {
        window.ImmigreFx?.reactionBurst?.(action);
        return performAction(action);
      }
      const comments = event.target.closest("[data-scroll-comments]");
      if (comments) { const details = $(`[data-app-post="${CSS.escape(comments.dataset.scrollComments)}"] details`); if (details) details.open = true; }
    });
    document.addEventListener("submit", (event) => {
      const statusForm = event.target.closest("#appStatusForm");
      if (statusForm) { event.preventDefault(); submitCommunityStatus("custom", statusForm.elements.custom.value.trim()); return; }
      const editComment = event.target.closest(".app-comment-edit-form");
      if (editComment) { event.preventDefault(); submitCommentEdit(editComment); return; }
      const comment = event.target.closest(".app-comment-form");
      if (comment) { event.preventDefault(); submitComment(comment); }
    });
    document.addEventListener("change", async (event) => {
      const input = event.target.closest("[data-app-comment-media]");
      if (!input) return;
      const form = input.closest(".app-comment-form");
      const preview = $(".app-comment-media-preview", form);
      try {
        preview.hidden = false;
        preview.textContent = "Envoi...";
        const media = await uploadMediaAsset(input.files?.[0], { allowAudio: false });
        commentMediaByForm.set(form, media);
        preview.innerHTML = `${media.type === "video" ? "▶" : "🖼️"} Média prêt <button type="button" data-remove-comment-media aria-label="Retirer">×</button>`;
      } catch (error) {
        preview.hidden = true;
        showToast(error.message, "error");
      }
      input.value = "";
    });
    $("#appReadNotifications").addEventListener("click", () => markNotificationsRead());
    $("#appDeleteCancel").addEventListener("click", closeSheets);
    $("#appDeleteConfirmButton").addEventListener("click", confirmDeletePost);
  }

  function init() {
    if (!app) return;
    setupIosExperience();
    setupAndroidExperience();
    bindEvents();
    bindPullToRefresh();
    loadEmoteCatalogs();
    const initialView = initialAppView();
    setView(initialView, { loadProfile: false });
    const initialRevision = navigationRevision;
    updateSettingsUi();
    syncSystemMotionPreference();
    updateAppVersionUi();
    setupAppUpdates();
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        $$("#appFeed video, #appFeed audio").forEach((media) => media.pause());
        return;
      }
      void refreshAfterResume();
    });
    window.addEventListener("online", () => { void refreshAfterResume(); });
    window.Capacitor?.Plugins?.App?.addListener?.("appStateChange", ({ isActive }) => { if (isActive) void refreshAfterResume(); });
    initInstallPrompt();
    const forceInstallGuide = new URLSearchParams(window.location.search).get("install") === "1";
    const isMobile = platform.isAndroid || platform.isIos;
    if (!platform.isStandalone && ((forceInstallGuide && platform.isIos) || (isMobile && Date.now() - Number(localStorage.getItem("immigre-social-install-guide-seen") || 0) > 14 * 86_400_000))) {
      if (forceInstallGuide) window.setTimeout(showInstallGuide, 40);
      else window.setTimeout(() => { if (!launchPromptAlreadyShown()) showInstallGuide(); }, launchPromptDelayMs);
    } else if (platform.isStandalone && forceInstallGuide) {
      const url = new URL(window.location.href);
      url.searchParams.delete("install");
      window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    }
    loadSession().then(async () => {
      const feedRequest = loadFeed();
      const secondaryRequests = Promise.allSettled([
        loadPushConfig(),
        loadNotifications(),
        loadDailyVoteData(),
      ]);
      // Les liens ciblés ne doivent pas reprendre la main après une navigation manuelle.
      if (navigationRevision !== initialRevision) return;
      const params = new URLSearchParams(window.location.search);
      const postId = params.get("post");
      const commentId = params.get("comment");
      const requestedView = params.get("view");
      const requestedUserId = params.get("userId");
      const requestedPatchNotes = params.get("patch-notes");
      if (requestedPatchNotes === "v2") {
        openVersionHistory();
      } else if (postId || commentId) {
        await openFeedPost(postId, { commentId });
      } else if (initialView === "profile") {
        if (requestedView === "profile" && requestedUserId && performance.getEntriesByType?.("navigation")?.[0]?.type !== "reload") {
          await showProfile(requestedUserId);
        } else await loadProfile();
      }
      await feedRequest;
      await secondaryRequests;
    });
    state.notificationTimer = setInterval(() => {
      if (state.user && document.visibilityState === "visible") loadNotifications({ notify: true });
    }, 90_000);
    state.feedTimer = setInterval(() => {
      if (document.visibilityState === "visible" && state.screen === "feed") loadFeed({ silent: true });
    }, 120_000);
    window.setInterval(() => {
      if (document.visibilityState === "visible") repairInteractiveState();
    }, 15_000);
    window.addEventListener("pageshow", () => repairInteractiveState({ resetGesture: true }));
  }

  window.addEventListener("immigre:navigate", (event) => {
    const destination = event.detail?.destination;
    if (destination === "account") { if (state.user) setView("profile"); else openAuth("login"); return; }
    if (destination === "daily-kafmusic") { window.dispatchEvent(new CustomEvent("immigre:play-daily-kafmusic")); return; }
    if (destination === "social-post") { setView("feed"); openCompose(); return; }
    if (destination === "vote") { setView("home"); openDailyVotePopup(state.dailyVote?.userChoice ? "results" : "prompt"); return; }
    const view = destination === "social" ? "feed" : destination;
    if (["home", "music", "feed", "games", "passport", "calendar", "ideas", "blindtest", "kafmillion", "contact"].includes(view)) setView(view);
  });
  init();
  // Small surface for the other Social modules (Kapsules, player share button).
  window.ImmigreSocialKit = {
    api,
    upload: (file, options) => uploadMediaAsset(file, options),
    user: () => state.user,
    openAuth,
    toast: showToast,
    escape: escapeHtml,
    avatar: avatarUrl,
    image: compatibleCloudinaryImageUrl,
    shareTrack,
    // Navigation gestures (app-gestures.js): where we are, and a way to move with a direction.
    navState: () => {
      const own = !state.profileId && !state.profileUsername
        || (state.user && (String(state.profileId) === String(state.user.id) || state.profileUsername === state.user.username));
      return { screen: document.body.dataset.appScreen || state.screen, ownProfile: Boolean(own), postDetailOpen: !$("#appPostDetail")?.hidden };
    },
    go: (view, direction = "") => {
      state.navDirection = direction;
      setView(view, { preserveProfile: true, loadProfile: view === "profile" });
    },
  };

  window.ImmigrePush = {
    ensureEnabled: () => togglePushNotifications(true),
    isEnabled: () => Boolean(state.pushEnabled),
  };
})();
