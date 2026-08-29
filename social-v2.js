(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const localV2Preview = /^(?:localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has("previewV2");
  const state = {
    enabled: false,
    user: null,
    summary: {},
    recap: {},
    activity: [],
    request: null,
  };

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[character]));
  }

  function avatarUrl(value) {
    return String(value || "/assets/logos/immigre-production-logo.png");
  }

  function formatNumber(value) {
    return Number(value || 0).toLocaleString("fr-FR");
  }

  function relativeTime(value) {
    const elapsed = Math.max(0, Date.now() - new Date(value).getTime());
    if (!Number.isFinite(elapsed) || elapsed < 45_000) return "maintenant";
    const minutes = Math.floor(elapsed / 60_000);
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} h`;
    return `${Math.floor(hours / 24)} j`;
  }

  function activityCopy(entry) {
    if (entry.type === "listen") return "a écouté un titre";
    if (entry.type === "playlist") return `a créé ${entry.name || "une playlist"}`;
    if (entry.type === "blindtest") return `a atteint ${Number(entry.best_score || 0)}/10 au Kafblindtest`;
    if (entry.type === "kafmillion") return `a répondu juste à ${Number(entry.correct_answers || 0)} question${Number(entry.correct_answers || 0) > 1 ? "s" : ""}`;
    if (entry.type === "comment") return "a répondu à un tweet";
    return "vient de publier un tweet";
  }

  function activityGlyph(entry) {
    if (["listen", "playlist"].includes(entry.type)) return "♫";
    if (["blindtest", "kafmillion"].includes(entry.type)) return "◆";
    if (entry.type === "comment") return "↳";
    return "◎";
  }

  function destinationFor(entry) {
    if (entry.type === "post") return { postId: entry.id };
    if (entry.type === "comment") return { postId: entry.post_id };
    if (["listen", "playlist"].includes(entry.type)) return { view: "music" };
    if (["blindtest", "kafmillion"].includes(entry.type)) return { view: "games" };
    return { view: "live" };
  }

  function applyNavigation() {
    if (!state.enabled) return;
    const nav = $(".app-bottom-nav");
    const home = nav?.querySelector('[data-app-view="home"]');
    const music = nav?.querySelector('[data-app-view="music"]');
    const feed = nav?.querySelector('[data-app-view="feed"]');
    const games = $("#hubPrivateKommuNav");
    const profile = nav?.querySelector('[data-app-view="profile"]');
    if (home) home.innerHTML = `<span aria-hidden="true">⌂</span><small>Hub</small>`;
    if (music) music.innerHTML = `<span aria-hidden="true">♫</span><small>Musique</small>`;
    if (feed) feed.innerHTML = `<span aria-hidden="true">◎</span><small>Social</small>`;
    if (games) {
      games.dataset.appView = "games";
      games.innerHTML = `<span aria-hidden="true">◆</span><small>Jeux</small>`;
    }
    if (profile) profile.innerHTML = `<span aria-hidden="true">◉</span><small>Profil</small>`;
    const brand = $(".app-brand strong");
    const version = $("#appHeaderVersion");
    if (brand) brand.textContent = "Immigré App V2";
    if (version) version.textContent = "Aperçu privé";
  }

  function restoreNavigation() {
    const brand = $(".app-brand strong");
    const version = $("#appHeaderVersion");
    if (brand) brand.textContent = "Immigré App";
    if (version) version.textContent = "1.2.8 Kaflégende Beta";
  }

  function renderIdentity() {
    if (!state.user) return;
    const now = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
    const displayName = state.user.displayName || state.user.username || "Luigi";
    const points = state.user.kafpoints || {};
    $("#hubV2Date").textContent = now.toLocaleUpperCase("fr-FR");
    $("#hubV2Greeting").textContent = `Bonjour ${displayName}`;
    $("#hubV2Level").textContent = points.name ? `Niveau ${points.level} · ${points.name}` : "Ton univers est prêt.";
    $("#hubV2Kafpoints").textContent = `${formatNumber(points.lifetime)} KP`;
    $("#hubV2Avatar").src = avatarUrl(state.user.avatarUrl);
    const frame = $("#hubV2AvatarFrame");
    frame.src = state.user.kafFrameImage || "";
    frame.hidden = !state.user.kafFrameImage;
  }

  function renderMissions() {
    const missions = state.recap.missions || { app: true, music: false, post: false, game: false };
    const items = [
      { key: "app", glyph: "✓", title: "Passer sur l'app", copy: "Mission lancée", view: "live" },
      { key: "music", glyph: "♫", title: "Kafmusique", copy: "Écouter la moitié", view: "music" },
      { key: "post", glyph: "◎", title: "Partager", copy: "Publier un tweet", compose: true },
      { key: "game", glyph: "◆", title: "Jouer", copy: "Terminer une partie", view: "games" },
    ];
    const completed = items.filter((item) => Boolean(missions[item.key])).length;
    $("#hubV2MissionScore").textContent = `${completed} / ${items.length}`;
    $("#hubV2Missions").innerHTML = items.map((item) => `<button class="hub-v2-mission${missions[item.key] ? " is-done" : ""}" type="button"${item.compose ? " data-v2-compose" : ` data-app-view="${item.view}"`}><i aria-hidden="true">${item.glyph}</i><strong>${escapeHtml(item.title)}</strong><small>${missions[item.key] ? "Terminée" : escapeHtml(item.copy)}</small></button>`).join("");
  }

  function renderPulse() {
    const summary = state.summary || {};
    $("#hubV2Pulse").innerHTML = [
      [summary.online, "en ligne"],
      [summary.posts24h, "tweets"],
      [summary.comments24h, "réponses"],
      [summary.listens24h, "écoutes"],
    ].map(([value, label]) => `<span><strong>${formatNumber(value)}</strong><small>${label}</small></span>`).join("");
  }

  function renderActivity() {
    const entries = state.activity.slice(0, 4);
    $("#hubV2Activity").innerHTML = entries.length ? entries.map((entry) => {
      const destination = destinationFor(entry);
      const attributes = destination.postId ? `data-v2-post="${escapeHtml(destination.postId)}"` : `data-app-view="${escapeHtml(destination.view)}"`;
      return `<button type="button" ${attributes}><i aria-hidden="true">${activityGlyph(entry)}</i><span><strong>${escapeHtml(entry.displayName || entry.username || "La Kommu")}</strong><small>${escapeHtml(activityCopy(entry))}</small></span><time>${escapeHtml(relativeTime(entry.createdAt))}</time></button>`;
    }).join("") : `<p>La Kommu est calme pour le moment.</p>`;
  }

  function renderWeek() {
    const recap = state.recap || {};
    $("#hubV2WeekGrid").innerHTML = [
      [recap.posts, "tweets publiés"],
      [recap.comments, "réponses envoyées"],
      [recap.listens, "titres écoutés"],
      [recap.games, "parties terminées"],
    ].map(([value, label]) => `<article><strong>${formatNumber(value)}</strong><small>${label}</small></article>`).join("");
    $("#hubV2GameStats").innerHTML = [
      [recap.games, "parties cette semaine"],
      [recap.bestKafmillion, "meilleur score QVGDK"],
      [recap.bestBlindtest, "meilleur Kafblindtest"],
      [state.user?.kafpoints?.level || 1, "niveau Kafpoints"],
    ].map(([value, label]) => `<article><strong>${formatNumber(value)}</strong><small>${label}</small></article>`).join("");
  }

  function renderPassport() {
    const profile = $("#appProfile");
    if (!profile || !state.enabled || !state.user) return;
    const handle = $(".app-profile-name small", profile)?.textContent?.trim().toLowerCase();
    if (handle !== `@${String(state.user.username || "").toLowerCase()}`) return;
    if ($(".app-v2-passport", profile)) return;
    const summary = $(".app-profile-summary", profile);
    if (!summary) return;
    const passport = document.createElement("section");
    passport.className = "app-v2-passport";
    passport.innerHTML = `<div><small>PASSEPORT KOMMU · V2</small><h2>${escapeHtml(state.user.kafpoints?.name || "Membre de la Kommu")}</h2><p>${formatNumber(state.recap.posts)} tweets · ${formatNumber(state.recap.listens)} écoutes · ${formatNumber(state.recap.games)} parties cette semaine</p></div><strong>NIV. ${formatNumber(state.user.kafpoints?.level || 1)}</strong>`;
    summary.insertAdjacentElement("afterend", passport);
  }

  function render() {
    if (!state.enabled) return;
    renderIdentity();
    renderMissions();
    renderPulse();
    renderActivity();
    renderWeek();
    renderPassport();
  }

  async function loadV2Data() {
    if (!state.enabled || state.request) return state.request;
    state.request = fetch(`/api/community?view=recent-activity&v2=${Date.now()}`, { credentials: "same-origin", cache: "no-store" })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error("V2 indisponible")))
      .then((data) => {
        state.summary = data.summary || {};
        state.recap = data.personalRecap || {};
        state.activity = Array.isArray(data.activity) ? data.activity : [];
        render();
      })
      .catch(() => {
        state.summary = localV2Preview ? { online: 4, posts24h: 12, comments24h: 28, listens24h: 19 } : {};
        state.recap = localV2Preview ? { posts: 3, comments: 8, listens: 14, games: 4, bestKafmillion: 11, bestBlindtest: 8, missions: { app: true, music: true, post: true, game: false } } : {};
        state.activity = localV2Preview ? [
          { id: "preview-post", type: "post", displayName: "Kafkalino", createdAt: new Date(Date.now() - 120000).toISOString() },
          { type: "listen", displayName: "Elzen", createdAt: new Date(Date.now() - 420000).toISOString() },
          { type: "kafmillion", displayName: "Misty", correct_answers: 10, createdAt: new Date(Date.now() - 900000).toISOString() },
        ] : [];
        render();
      })
      .finally(() => { state.request = null; });
    return state.request;
  }

  function applyPreview(user) {
    state.user = user || null;
    const enabled = Boolean(user?.appV2Preview);
    state.enabled = enabled;
    document.body.classList.toggle("app-v2-preview", enabled);
    document.body.dataset.appEdition = enabled ? "v2-preview" : "v1";
    const dashboard = $("#hubV2Dashboard");
    if (dashboard) dashboard.hidden = !enabled;
    if (enabled) {
      applyNavigation();
      renderIdentity();
      loadV2Data();
    } else {
      restoreNavigation();
      if (document.body.dataset.appScreen === "games") $(".app-bottom-nav [data-app-view='home']")?.click();
    }
    window.dispatchEvent(new CustomEvent("immigre:notification-navigation-change"));
  }

  async function loadSession() {
    if (localV2Preview) {
      applyPreview({ id: "preview-luigi", username: "Luigi", displayName: "Luigi", appV2Preview: true, avatarUrl: "/assets/logos/immigre-production-logo.png", kafpoints: { lifetime: 18240, level: 6, name: "Kafconfirmé" } });
      return;
    }
    try {
      const response = await fetch("/api/community?view=session", { credentials: "same-origin", cache: "no-store" });
      const data = response.ok ? await response.json() : {};
      applyPreview(data.user || null);
    } catch {
      applyPreview(null);
    }
  }

  function bind() {
    window.addEventListener("immigre:authchange", (event) => applyPreview(event.detail?.user || null));
    window.addEventListener("immigre:notification-navigation-change", () => {
      if (state.enabled) queueMicrotask(applyNavigation);
    });
    window.addEventListener("immigre:activity-refresh", () => { if (state.enabled) loadV2Data(); });
    window.addEventListener("immigre:kafpoints-refresh", () => { if (state.enabled) loadSession().then(loadV2Data); });
    window.addEventListener("immigre:viewchange", (event) => {
      if (!state.enabled) return;
      if (["home", "games", "profile"].includes(event.detail?.view)) loadV2Data();
      if (event.detail?.view === "profile") window.setTimeout(renderPassport, 180);
    });
    $("#hubV2Refresh")?.addEventListener("click", loadV2Data);
    $("#hubV2Compose")?.addEventListener("click", () => window.dispatchEvent(new CustomEvent("immigre:open-compose")));
    $("#hubV2Dashboard")?.addEventListener("click", (event) => {
      const compose = event.target.closest("[data-v2-compose]");
      if (compose) return window.dispatchEvent(new CustomEvent("immigre:open-compose"));
      const post = event.target.closest("[data-v2-post]");
      if (post) window.dispatchEvent(new CustomEvent("immigre:open-post", { detail: { postId: post.dataset.v2Post } }));
    });
    const profile = $("#appProfile");
    if (profile) new MutationObserver(() => { if (state.enabled) renderPassport(); }).observe(profile, { childList: true, subtree: true });
  }

  bind();
  loadSession();
})();
