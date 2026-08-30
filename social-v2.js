(() => {
  "use strict";

  const $ = (selector, root = document) => root?.querySelector?.(selector) || null;
  const localPreview = /^(?:localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has("previewV2");
  const state = { enabled: true, user: null, recap: {}, request: null, passportSignature: "", passportObjectUrl: "", passportRequestId: 0 };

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

  function greeting() {
    const hour = new Date().getHours();
    return hour >= 5 && hour < 18 ? "Bonjour" : "Bonsoir";
  }

  function missionItems(includeVisit = false) {
    const missions = state.recap.missions || { app: true, music: false, post: false, game: false };
    const items = [
      { key: "music", icon: "♫", title: "Kafmusique du jour", copy: "Écouter au moins la moitié", view: "music" },
      { key: "post", icon: "+", title: "Partager avec la Kommu", copy: "Publier un tweet aujourd'hui", compose: true },
      { key: "game", icon: "◆", title: "Relever un défi", copy: "Terminer une partie", view: "games" },
    ];
    if (includeVisit) items.unshift({ key: "app", icon: "✓", title: "Passer sur Immigré App", copy: "Ouvrir l'application aujourd'hui", view: "home" });
    return items.map((item) => ({ ...item, done: Boolean(missions[item.key]) }));
  }

  function missionMarkup(items, className) {
    return items.map((item) => `<button class="${className}${item.done ? " is-done" : ""}" type="button"${item.compose ? " data-preview-compose" : ` data-app-view="${item.view}"`}><i aria-hidden="true">${item.done ? "✓" : item.icon}</i><span><strong>${escapeHtml(item.title)}</strong><small>${item.done ? "Mission terminée" : escapeHtml(item.copy)}</small></span><b aria-hidden="true">${item.done ? "FAIT" : "›"}</b></button>`).join("");
  }

  function renderIdentity() {
    if (!state.user) return;
    const user = state.user;
    const points = user.kafpoints || {};
    const displayName = user.displayName || user.username || "Membre";
    const date = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
    setText("#hubV2Date", date.toLocaleUpperCase("fr-FR"));
    setText("#hubV2Greeting", `${greeting()} ${displayName}`);
    setText("#hubV2Level", `Niveau ${points.level || 1} · ${points.name || "Nouveau dans la Kommu"}`);
    setText("#hubV2Kafpoints", `${formatNumber(points.lifetime)} KP`);
  }

  function renderMissions() {
    const homeItems = missionItems(true);
    const allItems = missionItems(true);
    const homeCompleted = homeItems.filter((item) => item.done).length;
    const homeMissions = $("#hubV2Missions");
    const allMissionsButton = $(".hub-preview-all-missions");
    if (homeMissions) homeMissions.classList.toggle("is-complete", homeCompleted === homeItems.length);
    if (homeMissions) homeMissions.innerHTML = missionMarkup(homeItems, "hub-preview-mission");
    if (allMissionsButton) allMissionsButton.hidden = true;
    setHtml("#hubAllMissions", missionMarkup(allItems, "hub-all-mission"));
    setText("#hubV2MissionScore", `${homeCompleted} / ${homeItems.length}`);
    setText("#hubAllMissionScore", `${allItems.filter((item) => item.done).length} / ${allItems.length}`);
  }

  function renderWeek() {
    const recap = state.recap || {};
    setHtml("#hubV2WeekGrid", [[recap.posts, "tweets publiés"], [recap.comments, "réponses envoyées"], [recap.listens, "titres écoutés"], [recap.games, "parties terminées"]]
      .map(([value, label]) => `<article><strong>${formatNumber(value)}</strong><small>${label}</small></article>`).join(""));
  }

  function renderPassport() {
    if (!state.user) return;
    const user = state.user;
    const points = user.kafpoints || {};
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
    void renderGeneratedPassport(user, points);
  }

  async function renderGeneratedPassport(user, points) {
    const image = $("#hubPassportGeneratedImage");
    const preview = $("#hubPassportPreview");
    const download = $("#hubPassportDownload");
    const status = $("#hubPassportGeneratedStatus");
    if (!image || !preview || !download || !window.ImmigrePassport?.generatePassport) return;
    const payload = {
      username: user.username || user.displayName || "Membre",
      createdAt: user.createdAt || "",
      memberId: user.id || "000000",
      level: { level: points.level || 1, name: points.name || "Nouveau dans la Kommu" },
      avatarUrl: avatarUrl(user.avatarUrl),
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
      state.passportObjectUrl = URL.createObjectURL(png);
      image.src = state.passportObjectUrl;
      preview.classList.add("is-ready");
      download.disabled = false;
    } catch {
      state.passportSignature = "";
      if (status) status.textContent = "Passeport indisponible · réessaie dans un instant";
    }
  }

  function render() {
    if (!state.enabled) return;
    renderIdentity();
    renderMissions();
    renderWeek();
    renderPassport();
  }

  async function loadPreviewData() {
    if (!state.enabled || state.request) return state.request;
    state.request = fetch(`/api/community?view=recent-activity&preview=${Date.now()}`, { credentials: "same-origin", cache: "no-store" })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("Aperçu indisponible")))
      .then((data) => { state.recap = data.personalRecap || {}; render(); })
      .catch(() => {
        state.recap = localPreview ? { posts: 3, comments: 8, listens: 14, games: 4, bestKafmillion: 11, bestBlindtest: 8, missions: { app: true, music: false, post: true, game: false } } : {};
        render();
      })
      .finally(() => { state.request = null; });
    return state.request;
  }

  function applyPreview(user) {
    state.user = user || null;
    state.enabled = true;
    if (!document.body) return;
    document.body.classList.add("app-v2-preview");
    document.body.classList.remove("app-v2-boot");
    document.body.dataset.appEdition = "classic-preview";
    const dashboard = $("#hubV2Dashboard");
    if (dashboard) dashboard.hidden = false;
    const version = $("#appHeaderVersion");
    if (version) version.textContent = "Nouvelle expérience";
    if (state.user) {
      renderIdentity();
      loadPreviewData();
    }
  }

  async function loadSession() {
    if (localPreview) {
      applyPreview({ id: "preview-luigi", username: "Luigi", displayName: "Luigi", createdAt: "2025-01-15T12:00:00.000Z", appV2Preview: true, avatarUrl: "/assets/logos/immigre-production-logo.png", kafpoints: { lifetime: 18240, level: 6, name: "Kafconfirmé", progress: 78, next: { min: 20000, name: "Kafexpert" } } });
      return;
    }
    try {
      const response = await fetch("/api/community?view=session", { credentials: "same-origin", cache: "no-store" });
      const data = response.ok ? await response.json() : {};
      applyPreview(data.user || null);
    } catch { applyPreview(null); }
  }

  function bind() {
    window.addEventListener("immigre:authchange", (event) => applyPreview(event.detail?.user || null));
    window.addEventListener("immigre:activity-refresh", () => { if (state.enabled) loadPreviewData(); });
    window.addEventListener("immigre:kafpoints-refresh", () => { if (state.enabled) loadSession().then(loadPreviewData); });
    window.addEventListener("immigre:viewchange", (event) => { if (state.enabled && ["home", "passport", "missions", "games"].includes(event.detail?.view)) loadPreviewData(); });
    $("#hubV2Refresh")?.addEventListener("click", loadPreviewData);
    $("#hubV2GameDaily")?.addEventListener("click", () => window.dispatchEvent(new CustomEvent("immigre:play-daily-kafmusic")));
    $("#hubPassportDownload")?.addEventListener("click", () => {
      if (!state.passportObjectUrl || !state.user) return;
      const anchor = document.createElement("a");
      anchor.href = state.passportObjectUrl;
      anchor.download = `passeport-immigre-${String(state.user.username || "membre").replace(/[^a-z0-9_-]/gi, "-").toLowerCase()}.png`;
      anchor.click();
    });
    $("#hubPassportPreview")?.addEventListener("click", () => {
      if (state.passportObjectUrl) window.open(state.passportObjectUrl, "_blank", "noopener");
    });
    document.addEventListener("click", (event) => { if (state.enabled && event.target.closest("[data-preview-compose]")) window.dispatchEvent(new CustomEvent("immigre:open-compose")); });
  }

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
