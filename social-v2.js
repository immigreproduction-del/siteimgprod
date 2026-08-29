(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const localPreview = /^(?:localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has("previewV2");
  const state = { enabled: false, user: null, recap: {}, request: null };

  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[character]));
  const formatNumber = (value) => Number(value || 0).toLocaleString("fr-FR");
  const avatarUrl = (value) => String(value || "/assets/logos/immigre-production-logo.png");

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
    $("#hubV2Date").textContent = date.toLocaleUpperCase("fr-FR");
    $("#hubV2Greeting").textContent = `${greeting()} ${displayName}`;
    $("#hubV2Level").textContent = `Niveau ${points.level || 1} · ${points.name || "Nouveau dans la Kommu"}`;
    $("#hubV2Kafpoints").textContent = `${formatNumber(points.lifetime)} KP`;
  }

  function renderMissions() {
    const homeItems = missionItems(false);
    const allItems = missionItems(true);
    const homeCompleted = homeItems.filter((item) => item.done).length;
    const homeMissions = $("#hubV2Missions");
    const allMissionsButton = $(".hub-preview-all-missions");
    homeMissions.classList.toggle("is-complete", homeCompleted === homeItems.length);
    homeMissions.innerHTML = homeCompleted === homeItems.length
      ? `<div class="hub-preview-missions-complete"><i aria-hidden="true">✓</i><span><strong>${homeCompleted}/${homeItems.length} · Tu as validé toutes tes missions du jour</strong><small>Reviens demain pour ton nouveau programme.</small></span></div>`
      : missionMarkup(homeItems, "hub-preview-mission");
    if (allMissionsButton) allMissionsButton.hidden = homeCompleted === homeItems.length;
    $("#hubAllMissions").innerHTML = missionMarkup(allItems, "hub-all-mission");
    $("#hubV2MissionScore").textContent = `${homeCompleted} / ${homeItems.length}`;
    $("#hubAllMissionScore").textContent = `${allItems.filter((item) => item.done).length} / ${allItems.length}`;
  }

  function renderWeek() {
    const recap = state.recap || {};
    $("#hubV2WeekGrid").innerHTML = [[recap.posts, "tweets publiés"], [recap.comments, "réponses envoyées"], [recap.listens, "titres écoutés"], [recap.games, "parties terminées"]]
      .map(([value, label]) => `<article><strong>${formatNumber(value)}</strong><small>${label}</small></article>`).join("");
  }

  function renderPassport() {
    if (!state.user) return;
    const user = state.user;
    const points = user.kafpoints || {};
    const frame = $("#hubPassportFrame");
    $("#hubPassportAvatar").src = avatarUrl(user.avatarUrl);
    frame.src = user.kafFrameImage || "";
    frame.hidden = !user.kafFrameImage;
    $("#hubPassportName").textContent = user.displayName || user.username || "Membre";
    $("#hubPassportHandle").textContent = `@${user.username || "membre"}`;
    $("#hubPassportMemberId").textContent = `IM-${String(user.id || "000000").replace(/[^a-z0-9]/gi, "").slice(0, 8).toUpperCase().padEnd(6, "0")}`;
    $("#hubPassportLevel").textContent = `Niveau ${points.level || 1}`;
    $("#hubPassportLevelName").textContent = points.name || "Nouveau dans la Kommu";
    $("#hubPassportPoints").textContent = `${formatNumber(points.lifetime)} KP`;
    $("#hubPassportNext").textContent = points.next ? `${formatNumber(Math.max(0, Number(points.next.min) - Number(points.lifetime || 0)))} KP avant ${points.next.name}` : "Niveau maximal atteint";
    $("#hubPassportProgress").style.width = `${Math.max(0, Math.min(100, Number(points.progress || 0)))}%`;
    $("#hubPassportEquipment").innerHTML = [["CADRE", user.kafFrame ? "Équipé" : "Aucun"], ["TITRE", user.kafTitle ? "Équipé" : "Aucun"], ["THÈME", user.kafTheme ? "Équipé" : "Standard"]]
      .map(([label, value]) => `<span><small>${label}</small><strong>${escapeHtml(value)}</strong></span>`).join("");
    $("#hubPassportStats").innerHTML = [[state.recap.posts, "tweets"], [state.recap.comments, "réponses"], [state.recap.listens, "écoutes"], [state.recap.games, "parties"]]
      .map(([value, label]) => `<article><strong>${formatNumber(value)}</strong><small>${label}</small></article>`).join("");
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
    state.enabled = Boolean(user?.appV2Preview);
    document.body.classList.toggle("app-v2-preview", state.enabled);
    document.body.dataset.appEdition = state.enabled ? "classic-preview" : "classic";
    const dashboard = $("#hubV2Dashboard");
    if (dashboard) dashboard.hidden = !state.enabled;
    const version = $("#appHeaderVersion");
    if (state.enabled) {
      if (version) version.textContent = "Aperçu privé · Nouvelle expérience";
      renderIdentity();
      loadPreviewData();
    } else {
      if (version) version.textContent = "1.2.8 Kaflégende Beta";
      if (["passport", "missions", "games"].includes(document.body.dataset.appScreen)) $("[data-app-view='home']")?.click();
    }
  }

  async function loadSession() {
    if (localPreview) {
      applyPreview({ id: "preview-luigi", username: "Luigi", displayName: "Luigi", appV2Preview: true, avatarUrl: "/assets/logos/immigre-production-logo.png", kafpoints: { lifetime: 18240, level: 6, name: "Kafconfirmé", progress: 78, next: { min: 20000, name: "Kafexpert" } } });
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
    document.addEventListener("click", (event) => { if (state.enabled && event.target.closest("[data-preview-compose]")) window.dispatchEvent(new CustomEvent("immigre:open-compose")); });
  }

  bind();
  loadSession();
})();
