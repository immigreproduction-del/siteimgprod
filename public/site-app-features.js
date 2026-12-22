(() => {
  "use strict";

  const $ = (selector, root = document) => root?.querySelector?.(selector) || null;
  const localPreview = /^(?:localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has("previewSite");
  const homeBanners = {
    morning: "/assets/app-preview/home-morning.webp?v=2",
    afternoon: "/assets/app-preview/home-afternoon-clear.webp?v=1",
    evening: "/assets/app-preview/home-evening.webp?v=2",
    night: "/assets/app-preview/home-night-clear.webp?v=1",
  };
  const state = { user: null, recap: {}, series: [], selectedSeries: "classic", signature: "", signatureSaved: "", generatedKey: "", objectUrl: "", requestId: 0, drawing: false };

  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[character]));
  const canUsePassport = (user = state.user) => Boolean(user);
  const userKey = (kind) => `immigre-passport-${kind}:${String(state.user?.id || state.user?.username || "member").trim()}`;

  function homePeriod(date = new Date()) {
    // Real sunrise and sunset for the date (sun-times.js); fixed hours only as a fallback.
    if (window.ImmigreSun) return window.ImmigreSun.period(date);
    const hour = date.getHours();
    if (hour >= 5 && hour < 12) return "morning";
    if (hour >= 12 && hour < 18) return "afternoon";
    if (hour >= 18 && hour < 23) return "evening";
    return "night";
  }

  function greeting(date = new Date()) {
    return date.getHours() >= 5 && date.getHours() < 18 ? "Bonjour" : "Bonsoir";
  }

  function timeTagline(period, date = new Date()) {
    const choices = {
      morning: ["Bon matin.", "Un café ce matin ?", "Bien dormi ?", "Prêt pour la journée ?", "Doucement ce matin.", "Bonne journée."],
      afternoon: ["Bon après-midi.", "Bonne pause ?", "Ça va cet après-midi ?", "On continue ?", "Un café ?", "Belle journée."],
      evening: ["Bonne soirée.", "Tu veilles ce soir ?", "Soirée tranquille ?", "Bien installé ?", "Encore debout ?", "Bonne fin de journée."],
      night: ["Nuit blanche ?", "Encore debout ?", "Toujours réveillé ?", "Nuit tranquille ?", "Tu ne dors pas ?", "Dernier tour ?"],
    };
    const options = choices[period];
    const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
    return options[day % options.length];
  }

  function renderDashboard() {
    const dashboard = $("#webAppDashboard");
    const genericHero = $(".home-simple-hero");
    const user = state.user;
    if (dashboard) dashboard.hidden = !user;
    if (genericHero) genericHero.hidden = Boolean(user);
    const now = new Date();
    const period = homePeriod(now);
    if (!user) {
      // Visitors get the same living picture as members, behind the "Rejoindre la kommu" invitation.
      const guestImage = $("#homeGuestHeroImage");
      if (guestImage && guestImage.getAttribute("src") !== homeBanners[period]) guestImage.src = homeBanners[period];
      if (genericHero) renderHeroSky(period, now, genericHero);
      return;
    }
    if (!dashboard) return;
    const points = user.kafpoints || {};
    const heroImage = $("#webAppHeroImage");
    if (heroImage.getAttribute("src") !== homeBanners[period]) heroImage.src = homeBanners[period];
    renderHeroSky(period, now, $(".web-app-member-hero"));
    $("#webAppDate").textContent = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(now).toUpperCase();
    $("#webAppGreeting").textContent = `${greeting(now)} ${user.displayName || user.username}`;
    $("#webAppTimeNote").textContent = timeTagline(period, now);
    $("#webAppLevel").textContent = `Niveau ${points.level || 1} · ${points.name || "Nouveau dans la Kommu"}`;
    renderMissions();
  }

  // Living sky on the home picture, like the app: stars, shooting star, clouds, birds,
  // and a sun (afternoon) or moon (night) placed from the real sunrise and sunset.
  const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function renderHeroSky(period, now = new Date(), hero = $(".web-app-member-hero")) {
    if (!hero) return;
    hero.dataset.period = period;
    let celestial = $(".web-hero-body", hero);
    if (!$(".web-hero-sky", hero)) {
      const sky = document.createElement("div");
      sky.className = "web-hero-sky";
      sky.setAttribute("aria-hidden", "true");
      const stars = Array.from({ length: 30 }, () => {
        const size = Math.random() < 0.18 ? 2.4 : 1.4;
        return `<i class="web-hero-star" style="left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 58).toFixed(1)}%;width:${size}px;height:${size}px;animation-delay:${(Math.random() * 4).toFixed(2)}s;animation-duration:${(2.4 + Math.random() * 2.6).toFixed(2)}s"></i>`;
      }).join("");
      const bird = '<svg viewBox="0 0 24 10"><path d="M1 6c3-3 6-3 11 1 5-4 8-4 11-1"/></svg>';
      sky.innerHTML = `${stars}<i class="web-hero-shooting"></i><i class="web-hero-cloud is-one"></i><i class="web-hero-cloud is-two"></i><i class="web-hero-cloud is-three"></i><i class="web-hero-birds">${bird}${bird}${bird}</i><i class="web-hero-glow"></i>`;
      $(".web-living-hero-image", hero)?.after(sky);
      celestial = document.createElement("i");
      celestial.className = "web-hero-body";
      celestial.setAttribute("aria-hidden", "true");
      $(".web-app-member-copy, .home-simple-copy", hero)?.before(celestial);

      // Animations stop while the picture is off screen.
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(([entry]) => hero.classList.toggle("is-offscreen", !entry.isIntersecting)).observe(hero);
      }
      let frame = 0;
      hero.addEventListener("pointermove", (event) => {
        if (event.pointerType !== "mouse" || reducedMotion() || frame) return;
        frame = requestAnimationFrame(() => {
          frame = 0;
          const rect = hero.getBoundingClientRect();
          hero.style.setProperty("--hero-pointer-x", `${Math.round(((event.clientX - rect.left) / Math.max(1, rect.width)) * 100)}%`);
          hero.style.setProperty("--hero-pointer-y", `${Math.round(((event.clientY - rect.top) / Math.max(1, rect.height)) * 100)}%`);
        });
      }, { passive: true });
      hero.addEventListener("pointerleave", () => {
        hero.style.removeProperty("--hero-pointer-x");
        hero.style.removeProperty("--hero-pointer-y");
      });
    }
    const hours = now.getHours() + now.getMinutes() / 60;
    const sunProgress = window.ImmigreSun?.progress?.(now);
    let kind = "";
    let x = 0;
    let y = 0;
    if (period === "afternoon") {
      const progress = sunProgress ?? Math.min(1, Math.max(0, (hours - 12) / 6));
      x = 60 + progress * 28;
      y = 13 + Math.pow(progress, 1.6) * 36;
      kind = "sun";
    } else if (period === "night") {
      const since = hours >= 23 ? hours - 23 : hours + 1;
      const progress = sunProgress ?? Math.min(1, Math.max(0, since / 6));
      x = 56 + progress * 34;
      y = 13 + (1 - Math.sin(progress * Math.PI)) * 28;
      kind = "moon";
    }
    if (!celestial) return;
    celestial.className = `web-hero-body${kind ? ` is-${kind}` : ""}`;
    if (kind) {
      celestial.style.left = `${x.toFixed(2)}%`;
      celestial.style.top = `${y.toFixed(2)}%`;
    }
  }

  function renderMissions() {
    const fallback = [
      { action: "daily-app-open", destination: "home", icon: "✓", label: "Lancer Immigré App", hint: "Présence validée", rewardLabel: "+10 KP", goal: 1 },
      { action: "daily-kafmusic", destination: "daily-kafmusic", icon: "♫", label: "Kafmusique du jour", hint: "Écouter au moins la moitié", rewardLabel: "+20 KP", goal: 1 },
      { action: "daily-vote", destination: "home", icon: "●", label: "Participer au vote du jour", hint: "Donner ton avis", rewardLabel: "+5 KP", goal: 1 },
      { action: "social-post", destination: "social-post", icon: "+", label: "Publier un tweet", hint: "Partager avec la Kommu", rewardLabel: "+30 KP", goal: 1 },
      { action: "blindtest-play", destination: "games", icon: "◆", label: "Jouer au Kafblindtest", hint: "Terminer une partie", rewardLabel: "+1 à +10 KP", goal: 1 },
    ];
    const targetByAction = {
      "daily-app-open": "home",
      "daily-vote": "home",
      "daily-kafmusic": "daily-kafmusic",
      "social-post": "social-post",
    };
    const source = Array.isArray(state.recap.missions) && state.recap.missions.length ? state.recap.missions : fallback;
    const items = source.map((mission) => {
      const progress = Number(mission.progress || 0);
      const goal = Math.max(1, Number(mission.goal || 1));
      return {
        icon: mission.icon || (mission.destination === "games" ? "◆" : mission.destination === "music" || mission.destination === "daily-kafmusic" ? "♫" : mission.destination === "social" ? "◌" : mission.destination === "social-post" ? "+" : "✓"),
        title: mission.label || mission.title,
        copy: `${mission.hint || mission.copy || "À valider aujourd'hui"}${mission.rewardLabel ? ` · ${mission.rewardLabel}` : ""}`,
        action: (mission.action === "daily-vote" && "daily-vote") || mission.destination || mission.target || targetByAction[mission.action] || mission.action || "home",
        done: mission.complete === true || progress >= goal,
        progress,
        goal,
      };
    });
    const completed = items.filter(({ done }) => done).length;
    $("#webAppMissionScore").textContent = `${completed} / ${items.length}`;
    $("#webAppMissions").innerHTML = items.map((item) => `<button type="button" class="${item.done ? "is-done" : ""}" data-web-mission="${escapeHtml(item.action)}"><i aria-hidden="true">${item.done ? "✓" : item.icon}</i><span><strong>${escapeHtml(item.title)}</strong><small>${item.done ? "Mission terminée" : `${escapeHtml(item.copy)}${item.goal > 1 ? ` · ${item.progress}/${item.goal}` : ""}`}</small></span><b aria-hidden="true">${item.done ? "FAIT" : "›"}</b></button>`).join("");
  }

  function navigateTo(page) {
    const target = document.querySelector(`.main-nav [data-page="${page}"], .nav-button[data-page="${page}"]`);
    target?.click();
  }

  function runMission(action) {
    if (action === "daily-kafmusic") {
      window.location.href = "/kafgames-web/?game=daily-kafmusic";
      return;
    }
    if (action === "music") {
      navigateTo("music");
      return;
    }
    if (action === "social-post") {
      navigateTo("social");
      window.setTimeout(() => $("#socialPostBody")?.focus(), 300);
      return;
    }
    if (action === "daily-vote") {
      navigateTo("game");
      window.setTimeout(() => $("#dailyVoteCard")?.scrollIntoView({ behavior: "smooth", block: "center" }), 450);
      return;
    }
    if (action === "social") {
      navigateTo("social");
      return;
    }
    navigateTo(action === "games" || action === "game" ? "game" : "home");
  }

  async function loadRecap() {
    if (!state.user) { state.recap = {}; renderDashboard(); return; }
    if (localPreview) { renderDashboard(); return; }
    try {
      const data = window.ImmigreCommunityRecap?.load
        ? await window.ImmigreCommunityRecap.load()
        : await fetch("/api/community?view=personal-recap", { credentials: "same-origin", cache: "no-cache" }).then((response) => response.ok ? response.json() : {});
      state.recap = data.personalRecap || {};
    } catch { state.recap = {}; }
    renderDashboard();
  }

  function selectedSeries() {
    return state.series.find(({ id }) => id === state.selectedSeries) || state.series[0] || { id: "classic", label: "Passeport officiel", templateUrl: "/assets/passport/member-passport-template.png" };
  }

  function renderSeries() {
    const list = $("#webPassportSeriesList");
    const selected = selectedSeries();
    if (list) list.innerHTML = state.series.map((series) => `<button type="button" role="option" aria-selected="${series.id === selected.id}" class="${series.id === selected.id ? "is-selected" : ""}" data-web-passport-series="${escapeHtml(series.id)}"><img src="${escapeHtml(series.templateUrl)}" alt="" loading="lazy" /><span>${escapeHtml(series.label)}</span><i aria-hidden="true">✓</i></button>`).join("");
    if ($("#webPassportSeriesStatus")) $("#webPassportSeriesStatus").textContent = selected.label;
  }

  function signaturePad() {
    const canvas = $("#webPassportSignatureCanvas");
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return null;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.lineWidth = 10;
    context.strokeStyle = "#d8b469";
    return { canvas, context };
  }

  function drawSavedSignature(dataUrl = "") {
    const pad = signaturePad();
    if (!pad) return;
    pad.context.clearRect(0, 0, pad.canvas.width, pad.canvas.height);
    if (!dataUrl) return;
    const image = new Image();
    image.onload = () => pad.context.drawImage(image, 0, 0, pad.canvas.width, pad.canvas.height);
    image.src = dataUrl;
  }

  function resetPassport(message = "Signe pour finaliser ton passeport") {
    state.requestId += 1;
    state.generatedKey = "";
    if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
    state.objectUrl = "";
    const image = $("#webPassportImage");
    if (image) image.src = selectedSeries().templateUrl;
    if ($("#webPassportStatus")) $("#webPassportStatus").textContent = message;
    if ($("#webPassportDownload")) $("#webPassportDownload").disabled = true;
  }

  async function generatePassport() {
    if (!canUsePassport() || !state.signatureSaved || !window.ImmigrePassport?.generatePassport) return;
    const points = state.user.kafpoints || {};
    const payload = {
      username: state.user.username || state.user.displayName || "Membre",
      createdAt: state.user.createdAt || "",
      memberId: state.user.id || "000000",
      level: { level: points.level || 1, name: points.name || "Nouveau dans la Kommu" },
      avatarUrl: state.user.avatarUrl || "/assets/logos/immigre-production-logo.png",
      signatureDataUrl: state.signatureSaved,
      series: state.selectedSeries,
    };
    const key = JSON.stringify(payload);
    if (key === state.generatedKey && state.objectUrl) return;
    state.generatedKey = key;
    const requestId = ++state.requestId;
    $("#webPassportDownload").disabled = true;
    $("#webPassportStatus").textContent = "Préparation de ton passeport...";
    try {
      const blob = await window.ImmigrePassport.generatePassport(payload);
      if (requestId !== state.requestId) return;
      if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
      state.objectUrl = URL.createObjectURL(blob);
      $("#webPassportImage").src = state.objectUrl;
      $("#webPassportStatus").textContent = "Cliquer pour afficher en grand";
      $("#webPassportDownload").disabled = false;
    } catch {
      state.generatedKey = "";
      $("#webPassportStatus").textContent = "Passeport indisponible · réessaie dans un instant";
    }
  }

  function loadPassportPreferences() {
    try {
      state.selectedSeries = localStorage.getItem(userKey("series")) || "classic";
      state.signatureSaved = localStorage.getItem(userKey("signature")) || "";
    } catch {
      state.selectedSeries = "classic";
      state.signatureSaved = "";
    }
    state.signature = state.signatureSaved;
    drawSavedSignature(state.signatureSaved);
    $("#webPassportSignatureStatus").textContent = state.signatureSaved ? "Signature enregistrée" : "Signature requise";
    $("#webPassportSignatureSave").disabled = true;
    renderSeries();
    if (state.signatureSaved) void generatePassport(); else resetPassport();
  }

  function renderPassportAccess() {
    const allowed = canUsePassport();
    if ($("#webPassportComingSoon")) $("#webPassportComingSoon").hidden = allowed;
    if ($("#webPassportPrivate")) $("#webPassportPrivate").hidden = !allowed;
    if (!allowed) { resetPassport("Passeport en cours de création"); return; }
    loadPassportPreferences();
  }

  async function loadSeries() {
    if (!window.ImmigrePassport?.getSeries) return;
    try {
      const catalog = await window.ImmigrePassport.getSeries();
      state.series = Array.isArray(catalog.series) ? catalog.series : [];
      if (!state.series.some(({ id }) => id === state.selectedSeries)) state.selectedSeries = catalog.defaultSeries || "classic";
      renderSeries();
      renderPassportAccess();
    } catch {}
  }

  function openPassportLightbox() {
    if (!state.objectUrl) return;
    $("#webPassportLightboxImage").src = state.objectUrl;
    $("#webPassportLightbox").hidden = false;
    document.body.classList.add("web-passport-open");
  }

  function closePassportLightbox() {
    $("#webPassportLightbox").hidden = true;
    document.body.classList.remove("web-passport-open");
  }

  function downloadPassport() {
    if (!state.objectUrl || !state.user) return;
    const link = document.createElement("a");
    link.href = state.objectUrl;
    link.download = `passeport-immigre-${state.selectedSeries}-${String(state.user.username || "membre").replace(/[^a-z0-9_-]/gi, "-").toLowerCase()}.png`;
    link.click();
  }

  function setUser(user) {
    const changed = String(state.user?.id || "") !== String(user?.id || "");
    state.user = user || null;
    renderDashboard();
    renderPassportAccess();
    if (changed) void loadRecap();
    document.documentElement.classList.remove("web-home-boot");
  }

  function bindSignature() {
    const pad = signaturePad();
    const save = $("#webPassportSignatureSave");
    if (!pad || !save) return;
    const point = (event) => {
      const bounds = pad.canvas.getBoundingClientRect();
      return { x: (event.clientX - bounds.left) * pad.canvas.width / bounds.width, y: (event.clientY - bounds.top) * pad.canvas.height / bounds.height };
    };
    pad.canvas.addEventListener("pointerdown", (event) => {
      if (!canUsePassport()) return;
      state.drawing = true;
      pad.canvas.setPointerCapture?.(event.pointerId);
      const current = point(event);
      pad.context.beginPath();
      pad.context.moveTo(current.x, current.y);
      pad.context.lineTo(current.x + 0.01, current.y + 0.01);
      pad.context.stroke();
      save.disabled = false;
      $("#webPassportSignatureStatus").textContent = "Signature à valider";
    });
    pad.canvas.addEventListener("pointermove", (event) => {
      if (!state.drawing) return;
      const current = point(event);
      pad.context.lineTo(current.x, current.y);
      pad.context.stroke();
    });
    const stop = (event) => { state.drawing = false; pad.canvas.releasePointerCapture?.(event.pointerId); };
    pad.canvas.addEventListener("pointerup", stop);
    pad.canvas.addEventListener("pointercancel", stop);
    $("#webPassportSignatureClear")?.addEventListener("click", () => {
      drawSavedSignature();
      state.signatureSaved = "";
      try { localStorage.removeItem(userKey("signature")); } catch {}
      save.disabled = true;
      $("#webPassportSignatureStatus").textContent = "Signature requise";
      resetPassport();
    });
    save.addEventListener("click", () => {
      state.signatureSaved = pad.canvas.toDataURL("image/png");
      try { localStorage.setItem(userKey("signature"), state.signatureSaved); } catch {}
      save.disabled = true;
      $("#webPassportSignatureStatus").textContent = "Signature enregistrée";
      state.generatedKey = "";
      void generatePassport();
    });
  }

  function bind() {
    bindSignature();
    $("#webAppMissions")?.addEventListener("click", (event) => { const button = event.target.closest("[data-web-mission]"); if (button) runMission(button.dataset.webMission); });
    document.addEventListener("click", (event) => {
      if (event.target.closest("[data-web-passport-open]")) {
        navigateTo("account");
        window.setTimeout(() => $("#webPassportSection")?.scrollIntoView({ behavior: "smooth", block: "start" }), 220);
      }
    });
    $("#webPassportSeriesList")?.addEventListener("click", (event) => {
      const button = event.target.closest("[data-web-passport-series]");
      if (!button || state.selectedSeries === button.dataset.webPassportSeries) return;
      state.selectedSeries = button.dataset.webPassportSeries;
      try { localStorage.setItem(userKey("series"), state.selectedSeries); } catch {}
      renderSeries();
      resetPassport(state.signatureSaved ? "Préparation de ton passeport..." : undefined);
      if (state.signatureSaved) void generatePassport();
    });
    $("#webPassportPreview")?.addEventListener("click", openPassportLightbox);
    $("#webPassportDownload")?.addEventListener("click", downloadPassport);
    $("#webPassportLightboxDownload")?.addEventListener("click", downloadPassport);
    $("#webPassportLightbox")?.addEventListener("click", (event) => { if (event.target.closest("[data-web-passport-close]")) closePassportLightbox(); });
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") closePassportLightbox(); });
    window.addEventListener("immigre:site-user", (event) => {
      if (!localPreview) setUser(event.detail?.user || null);
    });
    window.setInterval(renderDashboard, 60_000);
  }

  async function loadSession() {
    if (localPreview) {
      state.recap = { missions: [
        { action: "daily-app-open", destination: "home", label: "Lancer Immigré App", hint: "Ta présence du jour", rewardLabel: "+10 KP", progress: 1, goal: 1, complete: true },
        { action: "daily-kafmusic", destination: "daily-kafmusic", label: "Kafmusique du jour", hint: "Écoute au moins la moitié", rewardLabel: "+20 KP", progress: 0, goal: 1, complete: false },
        { action: "listen-three", destination: "music", label: "Découvrir 3 titres", hint: "Écoute 3 titres différents", rewardLabel: "+6 KP", progress: 1, goal: 3, complete: false },
        { action: "social-reactions", destination: "social", label: "Réagir à 3 tweets", hint: "Keur keur ou ouin ouin", rewardLabel: "+5 KP bonus", progress: 0, goal: 3, complete: false },
        { action: "blindtest-five", destination: "games", label: "Faire 5/10 au Kafblindtest", hint: "Trouve au moins 5 titres", rewardLabel: "+5 à +10 KP", progress: 0, goal: 1, complete: false },
      ] };
      setUser({ id: "preview-luigi", username: "Luigi", displayName: "Luigi", createdAt: "2025-01-15T12:00:00.000Z", avatarUrl: "/assets/logos/immigre-production-logo.png", kafpoints: { lifetime: 18240, level: 6, name: "Kafconfirmé" } });
      const revealPreview = () => {
        ["accountWelcomeModal", "socialAppAnnouncement", "dailyVoteModal", "activityConsentModal"].forEach((id) => {
          const modal = document.getElementById(id);
          if (modal) modal.hidden = true;
        });
        document.querySelectorAll(".release-128-modal").forEach((modal) => modal.remove());
        const auth = document.getElementById("accountGuestView");
        const member = document.getElementById("accountMemberView");
        if (auth) auth.hidden = true;
        if (member) member.hidden = false;
        renderDashboard();
        renderPassportAccess();
        if (location.hash === "#webPassportSection" && !document.documentElement.dataset.passportPreviewScrolled) {
          document.documentElement.dataset.passportPreviewScrolled = "1";
          document.getElementById("webPassportSection")?.scrollIntoView({ block: "start" });
        }
      };
      window.setTimeout(revealPreview, 900);
      const previewTimer = window.setInterval(revealPreview, 500);
      window.setTimeout(() => window.clearInterval(previewTimer), 8_000);
      return;
    }
    try {
      const data = window.ImmigreSessionOnce
        ? await window.ImmigreSessionOnce()
        : await fetch("/api/community?view=session", { credentials: "same-origin", cache: "no-store" }).then((response) => (response.ok ? response.json() : {}));
      setUser(data.user || null);
    } catch { setUser(null); }
  }

  // While the page scrolls, the cursor sweeping over cards would restart their hover effects
  // (shadows, artwork zoom) on every frame: hovers are paused until scrolling stops.
  function pauseHoverWhileScrolling() {
    let timer = 0;
    window.addEventListener("scroll", () => {
      if (!timer) document.documentElement.classList.add("is-scrolling");
      else window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = 0;
        document.documentElement.classList.remove("is-scrolling");
      }, 140);
    }, { passive: true });
  }

  bind();
  pauseHoverWhileScrolling();
  void loadSeries();
  void loadSession();
})();
