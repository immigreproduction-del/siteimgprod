(() => {
  "use strict";

  const $ = (selector, root = document) => root?.querySelector?.(selector) || null;
  const $$ = (selector, root = document) => [...(root?.querySelectorAll?.(selector) || [])];
  const localPreview = /^(?:localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has("previewV2");
  const state = { enabled: true, user: null, recap: {}, request: null, lastPreviewRequestAt: 0, sessionRequest: null, passportSignature: "", passportBlob: null, passportObjectUrl: "", passportRequestId: 0, passportSignatureDataUrl: "", passportSignatureUserKey: "", passportSeries: "classic", passportSeriesOptions: [], passportSeriesUserKey: "", signatureHasStroke: false, signatureLocked: false, passportShareBusy: false, heroTimer: null, lastMissionCompleted: null, ambientFrame: 0 };
  const identityCacheKey = "immigre-v2-identity";
  const previewRefreshCooldown = 1_200;
  const passportSaveToastDuration = 5_500;
  const homeBanners = {
    morning: "/assets/app-preview/home-morning.webp?v=2",
    afternoon: "/assets/app-preview/home-afternoon-clear.webp?v=1",
    evening: "/assets/app-preview/home-evening.webp?v=2",
    night: "/assets/app-preview/home-night-clear.webp?v=1",
  };

  async function fetchWithTimeout(input, init = {}, timeoutMs = 10_000) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try { return await fetch(input, { ...init, signal: controller.signal }); }
    finally { window.clearTimeout(timer); }
  }

  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[character]));
  const formatNumber = (value) => Number(value || 0).toLocaleString("fr-FR");
  const avatarUrl = (value) => String(value || "/assets/logos/immigre-production-logo.png");
  const setText = (selector, value) => {
    const element = $(selector);
    if (element) element.textContent = String(value ?? "");
  };
  const setHtml = (selector, value) => {
    const element = $(selector);
    if (element) element.innerHTML = String(value ?? "");
  };

  function reducedMotion() {
    return document.documentElement.classList.contains("app-reduced-motion") || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function haptic(kind = "selection") {
    if (reducedMotion()) return;
    if (window.ImmigreNative?.haptic?.(kind === "warning" ? "error" : kind)) return;
    const styles = { selection: "LIGHT", success: "MEDIUM", warning: "HEAVY" };
    try { window.Capacitor?.Plugins?.Haptics?.impact?.({ style: styles[kind] || styles.selection }).catch?.(() => {}); } catch {}
    if (!window.Capacitor?.isNativePlatform?.() && /android/i.test(navigator.userAgent || "")) {
      try { navigator.vibrate?.(kind === "success" ? [10, 28, 16] : kind === "warning" ? [20, 30, 20] : 8); } catch {}
    }
  }

  function setupNewBadges() {
    $$('[data-v2-new]').forEach((badge) => {
      const key = `immigre-v2-seen:${badge.dataset.v2New}`;
      badge.hidden = localStorage.getItem(key) === "1";
      badge.closest("button,a")?.addEventListener("click", () => {
        localStorage.setItem(key, "1");
        badge.classList.add("is-leaving");
        window.setTimeout(() => { badge.hidden = true; }, reducedMotion() ? 0 : 180);
      }, { once: true });
    });
  }

  function setupAmbientHero() {
    const hero = $(".hub-preview-hero");
    if (!hero) return;
    const syncAmbientPreference = () => hero.classList.toggle("is-static", window.ImmigreRuntime?.enabled?.("ambientHome") === false);
    syncAmbientPreference();
    window.addEventListener("immigre:runtime-ready", syncAmbientPreference);
    hero.addEventListener("pointermove", (event) => {
      // Mouse only: on a phone, a tap would move the glow under the finger (a flash of light).
      if (event.pointerType !== "mouse") return;
      if (reducedMotion() || window.ImmigreRuntime?.enabled?.("ambientHome") === false) return;
      cancelAnimationFrame(state.ambientFrame);
      state.ambientFrame = requestAnimationFrame(() => {
        const rect = hero.getBoundingClientRect();
        hero.style.setProperty("--home-pointer-x", `${Math.round(((event.clientX - rect.left) / Math.max(1, rect.width)) * 100)}%`);
        hero.style.setProperty("--home-pointer-y", `${Math.round(((event.clientY - rect.top) / Math.max(1, rect.height)) * 100)}%`);
      });
    }, { passive: true });
    hero.addEventListener("pointerleave", () => {
      hero.style.removeProperty("--home-pointer-x");
      hero.style.removeProperty("--home-pointer-y");
    });
  }

  function readCachedIdentity() {
    try {
      const cached = JSON.parse(localStorage.getItem(identityCacheKey) || "null");
      return cached?.id && (cached.username || cached.displayName) ? cached : null;
    } catch { return null; }
  }

  function saveCachedIdentity(user) {
    try {
      if (!user) {
        localStorage.removeItem(identityCacheKey);
        return;
      }
      const identity = {
        id: user.id || "",
        username: user.username || "",
        displayName: user.displayName || "",
        createdAt: user.createdAt || "",
        avatarUrl: user.avatarUrl || "",
        kafpoints: user.kafpoints || {},
      };
      localStorage.setItem(identityCacheKey, JSON.stringify(identity));
    } catch {}
  }

  function revealDashboard() {
    if (!document.body) return;
    document.body.classList.add("app-v2-preview");
    document.body.classList.remove("app-v2-boot");
    $("#appV2Launch")?.setAttribute("hidden", "");
    const dashboard = $("#hubV2Dashboard");
    if (dashboard) dashboard.hidden = false;
  }

  function greeting() {
    const noel = window.ImmigreNoel?.greeting?.();
    if (noel) return noel;
    const hour = new Date().getHours();
    return hour >= 5 && hour < 18 ? "Bonjour" : "Bonsoir";
  }

  function homePeriod(date = new Date()) {
    // Real sunrise and sunset for the date (sun-times.js); fixed hours only as a fallback.
    if (window.ImmigreSun) return window.ImmigreSun.period(date);
    const hour = date.getHours();
    if (hour >= 5 && hour < 12) return "morning";
    if (hour >= 12 && hour < 18) return "afternoon";
    if (hour >= 18 && hour < 23) return "evening";
    return "night";
  }

  function timeTagline(period, date = new Date()) {
    const noel = window.ImmigreNoel?.tagline?.(period);
    if (noel) return noel;
    const taglines = {
      morning: ["Bon matin.", "Un café ce matin ?", "Bien dormi ?", "Prêt pour la journée ?", "Doucement ce matin.", "Bonne journée."],
      afternoon: ["Bon après-midi.", "Bonne pause ?", "Ça va cet après-midi ?", "On continue ?", "Un café ?", "Belle journée."],
      evening: ["Bonne soirée.", "Tu veilles ce soir ?", "Soirée tranquille ?", "Bien installé ?", "Encore debout ?", "Bonne fin de journée."],
      night: ["Nuit blanche ?", "Encore debout ?", "Toujours réveillé ?", "Nuit tranquille ?", "Tu ne dors pas ?", "Dernier tour ?"],
    };
    const options = taglines[period] || ["Bienvenue."];
    const dayIndex = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
    return options[dayIndex % options.length];
  }

  function renderTimeHero() {
    const now = new Date();
    const period = homePeriod(now);
    const image = $("#hubV2HeroImage");
    if (image && image.getAttribute("src") !== homeBanners[period]) image.src = homeBanners[period];
    if (document.body) document.body.dataset.homePeriod = period;
    const hero = $(".hub-preview-hero");
    if (hero) {
      const dayProgress = (now.getHours() * 60 + now.getMinutes()) / 1440;
      hero.style.setProperty("--home-day-progress", String(dayProgress));
      hero.style.setProperty("--home-ambient-x", `${Math.round(12 + dayProgress * 76)}%`);
      hero.dataset.ambient = period;
    }
    if (state.user) {
      const displayName = state.user.displayName || state.user.username || "Membre";
      setText("#hubV2Greeting", `${greeting()} ${displayName}`);
      setText("#hubV2TimeNote", timeTagline(period));
    }
  }

  function canUsePassport(user = state.user) {
    return Boolean(user);
  }

  function passportSignatureStorageKey(user = state.user) {
    return `immigre-passport-signature:${String(user?.id || user?.username || "member").trim()}`;
  }

  function passportSeriesStorageKey(user = state.user) {
    return `immigre-passport-series:${String(user?.id || user?.username || "member").trim()}`;
  }

  function selectedPassportSeries() {
    return state.passportSeriesOptions.find(({ id }) => id === state.passportSeries) || state.passportSeriesOptions[0] || {
      id: "classic",
      label: "Passeport officiel",
      templateUrl: "/assets/passport/member-passport-template.png",
    };
  }

  const dailyMissionFallback = [
    { action: "daily-app-open", destination: "home", label: "Lancer Immigré App", hint: "Ta présence du jour", goal: 1, points: 10, rewardLabel: "+10 KP" },
    { action: "daily-kafmusic", destination: "music", label: "Écouter la Kafmusique du jour", hint: "Écoute au moins la moitié", goal: 1, points: 20, rewardLabel: "+20 KP" },
    { action: "daily-vote", destination: "home", label: "Participer au vote du jour", hint: "Donne ton avis", goal: 1, points: 5, rewardLabel: "+5 KP" },
    { action: "social-post", destination: "social-post", label: "Publier sur le Social", hint: "Partage ce qui te passe par la tête", goal: 1, points: 30, rewardLabel: "+30 KP" },
    { action: "blindtest-play", destination: "games", label: "Jouer au Kafblindtest", hint: "Termine une partie", goal: 1, points: 10, rewardLabel: "+1 à +10 KP" },
  ];

  const dailyMissionPresentation = {
    home: { icon: "⌂", view: "home" },
    music: { icon: "♫", view: "music" },
    "daily-kafmusic": { icon: "♫", view: "music" },
    social: { icon: "◌", view: "feed" },
    games: { icon: "◆", view: "games" },
    "social-post": { icon: "+", compose: true },
  };

  function missionItems() {
    const missions = Array.isArray(state.recap.missions) && state.recap.missions.length
      ? state.recap.missions
      : dailyMissionFallback;
    return missions.map((mission) => {
      const presentation = dailyMissionPresentation[mission.destination || mission.action] || { icon: "◆" };
      const goal = Math.max(1, Number(mission.goal) || 1);
      const progress = Math.max(0, Math.min(goal, Number(mission.progress) || 0));
      return {
        ...presentation,
        key: mission.id || mission.action,
        title: mission.label || "Mission du jour",
        copy: goal > 1 ? `${progress} / ${goal} validés${mission.rewardLabel ? ` · ${mission.rewardLabel}` : ""}` : `${mission.hint || "À valider aujourd'hui"}${mission.rewardLabel ? ` · ${mission.rewardLabel}` : ""}`,
        done: mission.complete === true,
      };
    });
  }

  function missionMarkup(items, className) {
    return items.map((item) => {
      const action = item.compose ? " data-preview-compose" : item.view ? ` data-app-view="${item.view}"` : " disabled";
      return `<button class="${className}${item.done ? " is-done" : ""}" type="button"${action}><i aria-hidden="true">${item.done ? "✓" : item.icon}</i><span><strong>${escapeHtml(item.title)}</strong><small>${item.done ? "Mission terminée" : escapeHtml(item.copy)}</small></span><b aria-hidden="true">${item.done ? "FAIT" : "›"}</b></button>`;
    }).join("");
  }

  function renderIdentity() {
    if (!state.user) return;
    renderTimeHero();
    const user = state.user;
    const points = user.kafpoints || {};
    const displayName = user.displayName || user.username || "Membre";
    const date = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
    setText("#hubV2Date", date.toLocaleUpperCase("fr-FR"));
    setText("#hubV2Greeting", `${greeting()} ${displayName}`);
    setText("#hubV2TimeNote", timeTagline(homePeriod()));
    setText("#hubV2Level", `Niveau ${points.level || 1} · ${points.name || "Nouveau dans la Kommu"}`);
    setText("#hubV2Kafpoints", `${formatNumber(points.lifetime)} KP`);
  }

  function renderMissions() {
    const homeItems = missionItems();
    const allItems = missionItems();
    const homeCompleted = homeItems.filter((item) => item.done).length;
    const homeMissions = $("#hubV2Missions");
    const homeCompleteMessage = $("#hubV2MissionsComplete");
    const allMissionsButton = $(".hub-preview-all-missions");
    const allHomeMissionsDone = homeItems.length > 0 && homeCompleted === homeItems.length;
    $(".hub-preview-program")?.style.setProperty("--mission-progress", `${homeItems.length ? Math.round((homeCompleted / homeItems.length) * 100) : 0}%`);
    if (state.lastMissionCompleted !== null && homeCompleted > state.lastMissionCompleted) haptic("success");
    state.lastMissionCompleted = homeCompleted;
    if (homeMissions) {
      homeMissions.classList.toggle("is-complete", allHomeMissionsDone);
      homeMissions.hidden = allHomeMissionsDone;
    }
    if (homeCompleteMessage) homeCompleteMessage.hidden = !allHomeMissionsDone;
    if (homeMissions && !allHomeMissionsDone) homeMissions.innerHTML = missionMarkup(homeItems, "hub-preview-mission");
    if (allMissionsButton) allMissionsButton.hidden = true;
    setHtml("#hubAllMissions", missionMarkup(allItems, "hub-all-mission"));
    setText("#hubV2MissionScore", `${homeCompleted} / ${homeItems.length}`);
    setText("#hubAllMissionScore", `${allItems.filter((item) => item.done).length} / ${allItems.length}`);
    window.dispatchEvent(new CustomEvent("immigre:missions-rendered"));
  }

  function renderWeek() {
    const recap = state.recap || {};
    setHtml("#hubV2WeekGrid", [[recap.posts, "tweets publiés"], [recap.comments, "réponses envoyées"], [recap.listens, "titres écoutés"], [recap.games, "parties terminées"]]
      .map(([value, label]) => `<article><strong>${formatNumber(value)}</strong><small>${label}</small></article>`).join(""));
  }

  function resetGeneratedPassport(message = "Signe pour finaliser ton passeport") {
    state.passportRequestId += 1;
    state.passportSignature = "";
    state.passportBlob = null;
    if (state.passportObjectUrl) URL.revokeObjectURL(state.passportObjectUrl);
    state.passportObjectUrl = "";
    const image = $("#hubPassportGeneratedImage");
    const preview = $("#hubPassportPreview");
    const download = $("#hubPassportDownload");
    if (image) image.src = selectedPassportSeries().templateUrl;
    if (preview) preview.classList.remove("is-ready");
    if (download) download.disabled = true;
    setText("#hubPassportGeneratedStatus", message);
  }

  function updatePassportSeriesUi() {
    const list = $("#hubPassportSeriesList");
    const selected = selectedPassportSeries();
    if (list) {
      list.innerHTML = state.passportSeriesOptions.map((series) => `<button class="hub-passport-series-option${series.id === selected.id ? " is-selected" : ""}" type="button" role="option" aria-selected="${series.id === selected.id}" data-passport-series="${escapeHtml(series.id)}"><img src="${escapeHtml(series.templateUrl)}" alt="" loading="lazy" decoding="async" /><span>${escapeHtml(series.label)}</span><i aria-hidden="true">✓</i></button>`).join("");
    }
    setText("#hubPassportSeriesStatus", selected.label);
    const preview = $("#hubPassportPreview");
    if (preview && selected?.id) preview.dataset.passportSeries = selected.id;
  }

  function loadPassportSeriesForUser(user = state.user) {
    const key = passportSeriesStorageKey(user);
    if (state.passportSeriesUserKey === key) return;
    state.passportSeriesUserKey = key;
    let saved = "";
    try { saved = localStorage.getItem(key) || ""; } catch {}
    state.passportSeries = state.passportSeriesOptions.some(({ id }) => id === saved)
      ? saved
      : (state.passportSeriesOptions[0]?.id || "classic");
    updatePassportSeriesUi();
  }

  async function initializePassportSeries() {
    if (!window.ImmigrePassport?.getSeries) return;
    try {
      const catalog = await window.ImmigrePassport.getSeries();
      state.passportSeriesOptions = Array.isArray(catalog.series) ? catalog.series : [];
      if (!state.passportSeriesOptions.length) return;
      state.passportSeries = catalog.defaultSeries || state.passportSeriesOptions[0].id;
      state.passportSeriesUserKey = "";
      loadPassportSeriesForUser();
      resetGeneratedPassport(state.passportSignatureDataUrl ? "Préparation de ton passeport..." : undefined);
      if (state.user && state.passportSignatureDataUrl) void renderGeneratedPassport(state.user, state.user.kafpoints || {});
    } catch {
      setText("#hubPassportSeriesStatus", "Séries indisponibles");
    }
  }

  function selectPassportSeries(seriesId) {
    if (!state.passportSeriesOptions.some(({ id }) => id === seriesId) || state.passportSeries === seriesId) return;
    state.passportSeries = seriesId;
    try { localStorage.setItem(passportSeriesStorageKey(), seriesId); } catch {}
    updatePassportSeriesUi();
    resetGeneratedPassport(state.passportSignatureDataUrl ? "Préparation de ton passeport..." : undefined);
    if (state.user && state.passportSignatureDataUrl) void renderGeneratedPassport(state.user, state.user.kafpoints || {});
  }

  function closePassportLightbox() {
    const lightbox = $("#hubPassportLightbox");
    if (lightbox) lightbox.hidden = true;
    document.body?.classList.remove("passport-lightbox-open");
  }

  function openPassportLightbox() {
    if (!state.passportObjectUrl) return;
    const lightbox = $("#hubPassportLightbox");
    const image = $("#hubPassportLightboxImage");
    if (!lightbox || !image) return;
    image.src = state.passportObjectUrl;
    lightbox.hidden = false;
    document.body?.classList.add("passport-lightbox-open");
    lightbox.querySelector("[data-passport-lightbox-close]")?.focus();
  }

  function loadSignatureForUser(user) {
    const key = passportSignatureStorageKey(user);
    if (state.passportSignatureUserKey === key) return;
    state.passportSignatureUserKey = key;
    try { state.passportSignatureDataUrl = localStorage.getItem(key) || ""; }
    catch { state.passportSignatureDataUrl = ""; }
    state.signatureHasStroke = Boolean(state.passportSignatureDataUrl);
    setSignaturePadLocked(Boolean(state.passportSignatureDataUrl));
    drawSignatureOnPad(state.passportSignatureDataUrl);
    setText("#hubPassportSignatureStatus", state.passportSignatureDataUrl ? "Signature enregistrée" : "Signature requise");
    const save = $("#hubPassportSignatureSave");
    if (save) save.disabled = true;
  }

  function renderPassport() {
    if (!state.user) return;
    const user = state.user;
    const points = user.kafpoints || {};
    const allowed = canUsePassport(user);
    const privateContent = $("#hubPassportPrivateContent");
    const comingSoon = $("#hubPassportComingSoon");
    if (privateContent) privateContent.hidden = !allowed;
    if (comingSoon) comingSoon.hidden = allowed;
    if (!allowed) {
      resetGeneratedPassport("Passeport en cours de création");
      return;
    }
    loadPassportSeriesForUser(user);
    loadSignatureForUser(user);
    const frame = $("#hubPassportFrame");
    const avatar = $("#hubPassportAvatar");
    if (avatar) avatar.src = avatarUrl(user.avatarUrl);
    if (frame) {
      frame.src = user.kafFrameImage || "";
      frame.hidden = !user.kafFrameImage;
    }
    setText("#hubPassportName", user.displayName || user.username || "Membre");
    setText("#hubPassportHandle", `@${user.username || "membre"}`);
    const memberId = String(user.id || "000000").replace(/[^a-z0-9]/gi, "").slice(0, 8).toUpperCase();
    setText("#hubPassportMemberId", `IM-${(memberId + "000000").slice(0, 6)}`);
    setText("#hubPassportLevel", `Niveau ${points.level || 1}`);
    setText("#hubPassportLevelName", points.name || "Nouveau dans la Kommu");
    setText("#hubPassportPoints", `${formatNumber(points.lifetime)} KP`);
    setText("#hubPassportNext", points.next ? `${formatNumber(Math.max(0, Number(points.next.min) - Number(points.lifetime || 0)))} KP avant ${points.next.name}` : "Niveau maximal atteint");
    const progress = $("#hubPassportProgress");
    if (progress) progress.style.width = `${Math.max(0, Math.min(100, Number(points.progress || 0)))}%`;
    setHtml("#hubPassportEquipment", [["CADRE", user.kafFrame ? "Équipé" : "Aucun"], ["TITRE", user.kafTitle ? "Équipé" : "Aucun"], ["THÈME", user.kafTheme ? "Équipé" : "Standard"]]
      .map(([label, value]) => `<span><small>${label}</small><strong>${escapeHtml(value)}</strong></span>`).join(""));
    setHtml("#hubPassportStats", [[state.recap.posts, "tweets"], [state.recap.comments, "réponses"], [state.recap.listens, "écoutes"], [state.recap.games, "parties"]]
      .map(([value, label]) => `<article><strong>${formatNumber(value)}</strong><small>${label}</small></article>`).join(""));
    if (state.passportSignatureDataUrl) void renderGeneratedPassport(user, points);
    else resetGeneratedPassport();
  }

  async function renderGeneratedPassport(user, points) {
    const image = $("#hubPassportGeneratedImage");
    const preview = $("#hubPassportPreview");
    const download = $("#hubPassportDownload");
    const status = $("#hubPassportGeneratedStatus");
    if (!canUsePassport(user) || !state.passportSignatureDataUrl || !image || !preview || !download || !window.ImmigrePassport?.generatePassport) return;
    const payload = {
      username: user.username || user.displayName || "Membre",
      createdAt: user.createdAt || "",
      memberId: user.id || "000000",
      level: { level: points.level || 1, name: points.name || "Nouveau dans la Kommu" },
      avatarUrl: avatarUrl(user.avatarUrl),
      signatureDataUrl: state.passportSignatureDataUrl,
      series: state.passportSeries,
    };
    const signature = JSON.stringify(payload);
    if (signature === state.passportSignature && state.passportObjectUrl) return;
    state.passportSignature = signature;
    const requestId = ++state.passportRequestId;
    download.disabled = true;
    preview.classList.remove("is-ready");
    if (status) status.textContent = "Préparation de ton passeport...";
    try {
      const png = await window.ImmigrePassport.generatePassport(payload);
      if (requestId !== state.passportRequestId) return;
      if (state.passportObjectUrl) URL.revokeObjectURL(state.passportObjectUrl);
      state.passportBlob = png;
      state.passportObjectUrl = URL.createObjectURL(png);
      image.src = state.passportObjectUrl;
      preview.classList.add("is-ready");
      download.disabled = false;
    } catch {
      state.passportSignature = "";
      if (status) status.textContent = "Passeport indisponible · réessaie dans un instant";
    }
  }

  function passportFilename(extension = "png") {
    const username = String(state.user?.username || "membre").replace(/[^a-z0-9_-]/gi, "-").toLowerCase();
    return `passeport-immigre-${state.passportSeries}-${username}.${extension}`;
  }

  function isAndroidDevice() {
    return Boolean(window.Capacitor?.isNativePlatform?.() && window.Capacitor?.getPlatform?.() === "android")
      || (/^(?:localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has("previewAndroidUi"))
      || /android/i.test(navigator.userAgent || "");
  }

  function canSharePassportFile(file) {
    try {
      return Boolean(file && navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] })));
    } catch { return false; }
  }

  function closePassportSaveSheet() {
    if (state.passportShareBusy) return;
    const sheet = $("#hubPassportSaveSheet");
    if (!sheet) return;
    sheet.hidden = true;
    document.body?.classList.remove("passport-save-sheet-open");
  }

  function announcePassportSave(message) {
    setPassportShareState(message, false);
    setText("#hubPassportGeneratedStatus", message.replace(/\.$/, ""));
    window.dispatchEvent(new CustomEvent("immigre:toast", {
      detail: { message, duration: passportSaveToastDuration },
    }));
    window.setTimeout(closePassportSaveSheet, 900);
  }

  function openPassportSaveSheet() {
    if (!state.passportBlob) return;
    const sheet = $("#hubPassportSaveSheet");
    if (!sheet) return void downloadGeneratedPassport();
    setPassportShareState("", false);
    sheet.hidden = false;
    document.body?.classList.add("passport-save-sheet-open");
    sheet.querySelector("[data-passport-share-target]")?.focus();
  }

  function setPassportShareState(message = "", busy = false, isError = false) {
    state.passportShareBusy = busy;
    const sheet = $("#hubPassportSaveSheet");
    if (!sheet) return;
    sheet.classList.toggle("is-busy", busy);
    const status = $("#hubPassportSaveStatus");
    if (status) {
      status.hidden = !message;
      status.textContent = message;
      status.classList.toggle("is-error", isError);
    }
    sheet.querySelectorAll("[data-passport-share-target]").forEach((button) => { button.disabled = busy; });
    sheet.querySelectorAll("[data-passport-save-close]").forEach((button) => { button.disabled = busy; });
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || "").split(",")[1] || "");
      reader.onerror = () => reject(reader.error || new Error("Lecture du PNG impossible"));
      reader.readAsDataURL(blob);
    });
  }

  function showPassportSaveFallback(message) {
    setPassportShareState(message, false, true);
    setText("#hubPassportGeneratedStatus", message);
  }

  async function sharePassportToDestination(destination) {
    const png = state.passportBlob;
    if (!png || !state.user || state.passportShareBusy) return;
    if (destination === "preview") {
      closePassportSaveSheet();
      openPassportLightbox();
      setText("#hubPassportGeneratedStatus", "Maintiens l'image pour l'enregistrer sur ton téléphone");
      return;
    }
    const isPdf = destination === "pdf";
    const filename = passportFilename(isPdf ? "pdf" : "png");
    const nativeFiles = window.Capacitor?.Plugins?.ImmigreFiles;
    const isAndroidNative = Boolean(window.Capacitor?.isNativePlatform?.() && window.Capacitor?.getPlatform?.() === "android");
    setPassportShareState("Préparation du passeport...", true);

    if (isPdf && isAndroidNative && nativeFiles?.savePdf) {
      try {
        const data = await blobToBase64(png);
        await nativeFiles.savePdf({ filename, data });
        announcePassportSave("Passeport PDF enregistré dans Téléchargements/Immigré App.");
        return;
      } catch {
        showPassportSaveFallback("Le PDF n'a pas pu être généré. Réessaie dans un instant.");
        return;
      }
    }

    if (isPdf) {
      showPassportSaveFallback("Le PDF est disponible avec l’APK Android V2.0.0.");
      return;
    }

    if (isAndroidNative && nativeFiles?.savePng) {
      try {
        const data = await blobToBase64(png);
        await nativeFiles.savePng({ filename, data, destination });
        const location = destination === "gallery" ? "Galerie/Pictures/Immigré App" : "Téléchargements/Immigré App";
        announcePassportSave(`Passeport enregistré dans ${location}.`);
        return;
      } catch {
        showPassportSaveFallback("Android n'a pas pu enregistrer le fichier. Essaie la fenêtre de partage ci-dessous.");
      }
    }

    const file = typeof File === "function" ? new File([png], filename, { type: "image/png" }) : null;
    if (canSharePassportFile(file)) {
      try {
        setPassportShareState("Ouverture du menu Android...", true);
        await navigator.share({
          files: [file],
          title: "Passeport Immigré",
          text: destination === "gallery" ? "Choisis Galerie ou Photos pour enregistrer ton passeport." : "Choisis Fichiers pour enregistrer ton passeport.",
        });
        announcePassportSave("Passeport envoyé à l'application choisie.");
        return;
      } catch (error) {
        if (error?.name === "AbortError") {
          showPassportSaveFallback("Enregistrement annulé. Tu peux réessayer ou ouvrir l'image en grand.");
          return;
        }
      }
    }

    showPassportSaveFallback("Cette version Android ne permet pas le partage direct. Ouvre l'image en grand pour l'enregistrer, ou installe la prochaine APK.");
  }

  async function downloadGeneratedPassport() {
    const png = state.passportBlob;
    if (!png || !state.user) return;
    const filename = passportFilename();
    const isAndroidNative = Boolean(window.Capacitor?.isNativePlatform?.() && window.Capacitor?.getPlatform?.() === "android");
    const nativeFiles = window.Capacitor?.Plugins?.ImmigreFiles;
    if (isAndroidNative && nativeFiles?.savePng) {
      try {
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || "").split(",")[1] || "");
          reader.onerror = () => reject(reader.error || new Error("Lecture du PNG impossible"));
          reader.readAsDataURL(png);
        });
        await nativeFiles.savePng({ filename, data: dataUrl, destination: "files" });
        setText("#hubPassportGeneratedStatus", "Passeport enregistré dans tes téléchargements");
        return;
      } catch {}
    }

    const file = typeof File === "function" ? new File([png], filename, { type: "image/png" }) : null;
    const isMobile = /android|iphone|ipad|ipod/i.test(navigator.userAgent || "");
    const canShareFile = Boolean(isMobile && canSharePassportFile(file));

    if (canShareFile) {
      try {
        await navigator.share({ files: [file], title: "Passeport Immigré", text: "Mon passeport membre Immigré App" });
        return;
      } catch (error) {
        if (error?.name === "AbortError") return;
      }
    }

    const url = state.passportObjectUrl || URL.createObjectURL(png);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = "noopener";
    anchor.style.display = "none";
    document.body.append(anchor);
    try {
      anchor.click();
    } catch {
      window.open(url, "_blank", "noopener");
    } finally {
      window.setTimeout(() => anchor.remove(), 0);
    }
  }

  function render() {
    if (!state.enabled) return;
    renderIdentity();
    renderMissions();
    renderWeek();
    renderPassport();
  }

  async function loadPreviewData({ force = false } = {}) {
    if (!state.enabled || state.request) return state.request;
    const now = Date.now();
    if (!force && now - state.lastPreviewRequestAt < previewRefreshCooldown) return Promise.resolve();
    state.lastPreviewRequestAt = now;
    const recapRequest = window.ImmigreCommunityRecap?.load
      ? window.ImmigreCommunityRecap.load({ force })
      : fetchWithTimeout("/api/community?view=personal-recap", { credentials: "same-origin", cache: "no-cache" })
        .then((response) => response.ok ? response.json() : Promise.reject(new Error("Aperçu indisponible")));
    state.request = recapRequest
      .then((data) => { state.recap = data.personalRecap || {}; render(); })
      .catch(() => {
        state.recap = localPreview ? { posts: 3, comments: 8, listens: 14, games: 4, bestKafmillion: 11, bestBlindtest: 8, missions: dailyMissionFallback.map((mission, index) => ({ ...mission, progress: index === 0 || index === 3 ? 1 : 0, complete: index === 0 || index === 3 })) } : {};
        render();
      })
      .finally(() => { state.request = null; });
    return state.request;
  }

  function applyPreview(user, { persistIdentity = true } = {}) {
    state.user = user || null;
    state.enabled = true;
    if (!document.body) return;
    if (persistIdentity) saveCachedIdentity(state.user);
    revealDashboard();
    document.body.dataset.appEdition = "classic-preview";
    const version = $("#appHeaderVersion");
    if (version) version.textContent = "Nouvelle expérience";
    if (state.user) {
      renderIdentity();
      loadPreviewData();
    } else {
      setText("#hubV2Greeting", window.ImmigreNoel?.greeting?.() || "Bienvenue");
      setText("#hubV2Kafpoints", "0 KP");
      setText("#hubV2TimeNote", window.ImmigreNoel?.isActive?.() ? "Bonnes fêtes sur Immigré App." : "Bienvenue dans Immigré App.");
      setText("#hubV2Level", "Ton univers est prêt.");
      const privateContent = $("#hubPassportPrivateContent");
      const comingSoon = $("#hubPassportComingSoon");
      if (privateContent) privateContent.hidden = true;
      if (comingSoon) comingSoon.hidden = false;
      state.passportSignatureUserKey = "";
      state.passportSeriesUserKey = "";
      state.passportSignatureDataUrl = "";
      setSignaturePadLocked(false);
      drawSignatureOnPad();
      resetGeneratedPassport("Passeport en cours de création");
    }
  }

  async function loadSession() {
    if (state.sessionRequest) return state.sessionRequest;
    if (localPreview) {
      const previewUsername = new URLSearchParams(location.search).get("previewUser") || "Luigi";
      applyPreview({ id: `preview-${previewUsername.toLowerCase()}`, username: previewUsername, displayName: previewUsername, createdAt: "2025-01-15T12:00:00.000Z", appV2Preview: true, avatarUrl: "/assets/logos/immigre-production-logo.png", kafpoints: { lifetime: 18240, level: 6, name: "Kafconfirmé", progress: 78, next: { min: 20000, name: "Kafexpert" } } });
      return;
    }
    state.sessionRequest = fetchWithTimeout("/api/community?view=session", { credentials: "same-origin", cache: "no-store" })
      .then((response) => response.ok ? response.json() : {})
      .then((data) => applyPreview(data.user || null))
      .catch(() => { if (!state.user) applyPreview(null, { persistIdentity: false }); })
      .finally(() => { state.sessionRequest = null; });
    return state.sessionRequest;
  }

  function signatureContext() {
    const canvas = $("#hubPassportSignatureCanvas");
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return null;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.lineWidth = 10;
    context.strokeStyle = "#d8b469";
    return { canvas, context };
  }

  function drawSignatureOnPad(dataUrl = "") {
    const pad = signatureContext();
    if (!pad) return;
    pad.context.clearRect(0, 0, pad.canvas.width, pad.canvas.height);
    if (!dataUrl) return;
    const image = new Image();
    image.onload = () => {
      pad.context.clearRect(0, 0, pad.canvas.width, pad.canvas.height);
      pad.context.drawImage(image, 0, 0, pad.canvas.width, pad.canvas.height);
    };
    image.src = dataUrl;
  }

  function setSignaturePadLocked(locked) {
    state.signatureLocked = Boolean(locked);
    const canvas = $("#hubPassportSignatureCanvas");
    const wrapper = canvas?.closest(".hub-passport-signature-pad");
    wrapper?.classList.toggle("is-locked", state.signatureLocked);
    canvas?.setAttribute("aria-disabled", state.signatureLocked ? "true" : "false");
    if (canvas) canvas.style.pointerEvents = state.signatureLocked ? "none" : "auto";
  }

  function clearPassportSignature() {
    setSignaturePadLocked(false);
    drawSignatureOnPad();
    state.signatureHasStroke = false;
    state.passportSignatureDataUrl = "";
    try { localStorage.removeItem(passportSignatureStorageKey()); } catch {}
    const save = $("#hubPassportSignatureSave");
    if (save) save.disabled = true;
    setText("#hubPassportSignatureStatus", "Signature requise");
    resetGeneratedPassport();
  }

  function bindSignaturePad() {
    const pad = signatureContext();
    const save = $("#hubPassportSignatureSave");
    if (!pad || !save) return;
    let drawing = false;
    const point = (event) => {
      const bounds = pad.canvas.getBoundingClientRect();
      return {
        x: (event.clientX - bounds.left) * pad.canvas.width / bounds.width,
        y: (event.clientY - bounds.top) * pad.canvas.height / bounds.height,
      };
    };
    pad.canvas.addEventListener("pointerdown", (event) => {
      if (!canUsePassport() || state.signatureLocked) return;
      event.preventDefault();
      drawing = true;
      pad.canvas.setPointerCapture?.(event.pointerId);
      const current = point(event);
      pad.context.beginPath();
      pad.context.moveTo(current.x, current.y);
      pad.context.lineTo(current.x + 0.01, current.y + 0.01);
      pad.context.stroke();
      state.signatureHasStroke = true;
      save.disabled = false;
      setText("#hubPassportSignatureStatus", "Signature à valider");
    });
    pad.canvas.addEventListener("pointermove", (event) => {
      if (!drawing || state.signatureLocked) return;
      event.preventDefault();
      const current = point(event);
      pad.context.lineTo(current.x, current.y);
      pad.context.stroke();
    });
    const stopDrawing = (event) => {
      if (!drawing) return;
      drawing = false;
      pad.canvas.releasePointerCapture?.(event.pointerId);
    };
    pad.canvas.addEventListener("pointerup", stopDrawing);
    pad.canvas.addEventListener("pointercancel", stopDrawing);
    $("#hubPassportSignatureClear")?.addEventListener("click", clearPassportSignature);
    save.addEventListener("click", () => {
      if (!canUsePassport() || !state.signatureHasStroke || !state.user) return;
      state.passportSignatureDataUrl = pad.canvas.toDataURL("image/png");
      try { localStorage.setItem(passportSignatureStorageKey(), state.passportSignatureDataUrl); } catch {}
      state.passportSignature = "";
      setSignaturePadLocked(true);
      save.disabled = true;
      setText("#hubPassportSignatureStatus", "Signature enregistrée");
      void renderGeneratedPassport(state.user, state.user.kafpoints || {});
    });
  }

  function bind() {
    const cachedIdentity = readCachedIdentity();
    if (cachedIdentity) applyPreview(cachedIdentity, { persistIdentity: false });
    else renderTimeHero();
    setupNewBadges();
    setupAmbientHero();
    void initializePassportSeries();
    state.heroTimer = window.setInterval(renderTimeHero, 60_000);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") renderTimeHero(); });
    bindSignaturePad();
    window.addEventListener("immigre:authchange", (event) => applyPreview(event.detail?.user || null));
    window.addEventListener("immigre:activity-refresh", () => { if (state.enabled) loadPreviewData(); });
    window.addEventListener("immigre:kafpoints-refresh", () => { if (state.enabled) loadSession().then(() => loadPreviewData({ force: true })); });
    window.addEventListener("immigre:viewchange", (event) => { if (state.enabled && ["home", "passport", "missions", "games"].includes(event.detail?.view)) loadPreviewData(); });
    $("#hubV2Refresh")?.addEventListener("click", loadPreviewData);
    $("#hubV2GameDaily")?.addEventListener("click", () => window.dispatchEvent(new CustomEvent("immigre:play-daily-kafmusic")));
    $("#hubPassportDownload")?.addEventListener("click", () => {
      if (isAndroidDevice()) openPassportSaveSheet();
      else void downloadGeneratedPassport();
    });
    $("#hubPassportSeriesList")?.addEventListener("click", (event) => {
      const option = event.target.closest("[data-passport-series]");
      if (option) selectPassportSeries(option.dataset.passportSeries);
    });
    $("#hubPassportPreview")?.addEventListener("click", openPassportLightbox);
    $("#hubPassportLightbox")?.addEventListener("click", (event) => {
      if (event.target.closest("[data-passport-lightbox-close]")) closePassportLightbox();
    });
    $("#hubPassportSaveSheet")?.addEventListener("click", (event) => {
      if (event.target.closest("[data-passport-save-close]")) closePassportSaveSheet();
      const target = event.target.closest("[data-passport-share-target]")?.dataset.passportShareTarget;
      if (target) void sharePassportToDestination(target);
    });
    $("#hubPassportLightboxDownload")?.addEventListener("click", () => $("#hubPassportDownload")?.click());
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") closePassportLightbox(); });
    document.addEventListener("click", (event) => { if (state.enabled && event.target.closest("[data-preview-compose]")) window.dispatchEvent(new CustomEvent("immigre:open-compose")); });
  }

  // Pour le widget Android : KP et missions du membre connecté, null sinon.
  const daySummary = () => {
    if (!state.user || !Array.isArray(state.recap?.missions) || !state.recap.missions.length) return null;
    const missions = missionItems();
    return { points: `${formatNumber(state.user.kafpoints?.lifetime)} KP`, missionsDone: missions.filter((item) => item.done).length, missionsTotal: missions.length };
  };

  window.ImmigreV2Polish = Object.freeze({ haptic, reducedMotion, daySummary });

  try {
    bind();
    void loadSession();
  } catch {
    // Le tableau courant reste affiché même si la personnalisation échoue.
    state.enabled = true;
    document.body?.classList.add("app-v2-preview");
    document.body?.classList.remove("app-v2-boot");
    const dashboard = $("#hubV2Dashboard");
    if (dashboard) dashboard.hidden = false;
  }
})();
