(() => {
  const view = document.querySelector("#appAdminView");
  if (!view) return;
  const $ = (selector) => view.querySelector(selector);
  const $$ = (selector) => [...view.querySelectorAll(selector)];
  const state = { dashboard: null, health: null, tab: "overview", epoch: 0, draftLoaded: false, previewSignature: "", moderation: [], moderationFilter: "all", member: null };
  const TABS = ["overview", "members", "moderation", "animation", "notifications", "health"];

  // Readable names for the journal.
  const AUDIT_LABELS = {
    "kafpoints-adjusted": "🎁 Kafpoints ajustés", "kafmillion-personal-bonus-granted": "🎮 Parties offertes",
    "notification-broadcast": "📣 Annonce + push", "announcement-created": "📣 Annonce publiée",
    "game-control-updated": "🕹️ Réglages des jeux", "daily-missions-updated": "🎯 Missions programmées",
    "operation-created": "⚡ Opération créée", "operation-active": "⚡ Opération reprise", "operation-paused": "⏸️ Opération en pause",
    "operation-cancelled": "✖️ Opération annulée", "member-notified": "✉️ Message envoyé", "member-muted": "🔇 Membre en sourdine",
    "member-unmuted": "🔊 Sourdine levée", "content-removed": "🛡️ Contenu supprimé", "monde-season-updated": "🎃 Saison du Kafmonde", "monde-meteo-updated": "⛈️ Météo du Kafmonde",
  };
  const SEASONS = { auto: "Automatique", normal: "Normal", halloween: "Halloween", noel: "Noël" };

  // La saison que le Kafmonde affiche (même calendrier que monde/fete.js) : Halloween du 20 octobre au
  // 2 novembre, Noël du 1er décembre au 6 janvier.
  function seasonNow(season, date = new Date()) {
    if (season !== "auto") return season;
    const month = date.getMonth();
    const day = date.getDate();
    if ((month === 9 && day >= 20) || (month === 10 && day <= 2)) return "halloween";
    if (month === 11 || (month === 0 && day <= 6)) return "noel";
    return "normal";
  }

  function timeAgo(value) {
    const elapsed = Date.now() - new Date(value || 0).getTime();
    if (!Number.isFinite(elapsed) || elapsed < 0) return "";
    if (elapsed < 5 * 60000) return "en ligne";
    if (elapsed < 3600000) return `il y a ${Math.round(elapsed / 60000)} min`;
    if (elapsed < 86400000) return `il y a ${Math.round(elapsed / 3600000)} h`;
    return `il y a ${Math.round(elapsed / 86400000)} j`;
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[character]);
  }

  function dateLabel(value) {
    const date = new Date(value || "");
    return Number.isFinite(date.getTime()) ? date.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "";
  }

  function setStatus(message, error = false) {
    const status = $("#appAdminStatus");
    status.textContent = message;
    status.dataset.state = error ? "error" : "ready";
  }

  async function adminApi(body) {
    const response = await fetch("/api/admin-control", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Contrôle admin indisponible.");
    return data;
  }

  function renderDashboard() {
    const dashboard = state.dashboard;
    if (!dashboard) return;
    const stats = dashboard.stats || {};
    const metrics = [
      ["🟢", "En ligne", stats.onlineNow, "is-live"], ["👥", "Membres", stats.users], ["✨", "Nouveaux (7 j)", stats.newMembersWeek],
      ["🔥", "Actifs aujourd’hui", stats.activeUsers], ["📝", "Posts aujourd’hui", stats.postsToday], ["💬", "Réponses", stats.commentsToday],
      ["🎧", "Écoutes aujourd’hui", stats.listensToday], ["🎮", "Parties aujourd’hui", stats.gamesToday], ["🪙", "KP gagnés", stats.kafpointsToday],
      ["📸", "Kapsules en ligne", stats.kapsulesLive], ["🔔", "Appareils push", stats.pushDevices],
    ];
    $("#appAdminKpis").innerHTML = metrics.map(([icon, label, value, extra]) =>
      `<article class="${extra || ""}"><span aria-hidden="true">${icon}</span><small>${escapeHtml(label)}</small><strong>${Number(value || 0).toLocaleString("fr-FR")}</strong></article>`).join("");

    const trend = Array.isArray(dashboard.trend) ? dashboard.trend : [];
    const series = [["posts", "Posts", "#ff6a3d"], ["listens", "Écoutes", "#5ec8ff"], ["games", "Parties", "#c86bff"], ["members", "Inscriptions", "#53e6a5"]];
    $("#appAdminTrend").innerHTML = trend.length ? series.map(([key, label, color]) => {
      const max = Math.max(1, ...trend.map((day) => Number(day[key] || 0)));
      const total = trend.reduce((sum, day) => sum + Number(day[key] || 0), 0);
      return `<article style="--trend-color:${color}"><header><strong>${label}</strong><small>${total.toLocaleString("fr-FR")} en 7 j</small></header><div>${trend.map((day) => {
        const value = Number(day[key] || 0);
        const weekday = new Date(`${day.day}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "narrow" });
        return `<span title="${escapeHtml(day.day)} : ${value}"><i style="height:${Math.max(4, Math.round(value / max * 100))}%"></i><b>${escapeHtml(weekday)}</b></span>`;
      }).join("")}</div></article>`;
    }).join("") : `<article><p>Pas encore de données.</p></article>`;

    const audits = (dashboard.audits || []).slice(0, 12);
    $("#appAdminAudit").innerHTML = audits.length ? audits.map((entry) => {
      const details = entry.details || {};
      const who = details.username || (Array.isArray(details.usernames) ? details.usernames.join(", ") : "") || details.title || "";
      const extra = details.points ? ` · ${details.points > 0 ? "+" : ""}${details.points} KP` : details.games ? ` · ${details.games} partie(s)` : SEASONS[details.season] ? ` · ${SEASONS[details.season]}` : "";
      return `<article><strong>${escapeHtml(AUDIT_LABELS[entry.action] || entry.action || "Action admin")}</strong><small>${escapeHtml(who)}${escapeHtml(extra)}${who || extra ? " · " : ""}${escapeHtml(dateLabel(entry.createdAt))}</small></article>`;
    }).join("") : `<article><p>Aucune action récente.</p></article>`;

    // Animation forms follow the stored settings.
    const games = $("#appAdminGamesForm");
    if (games?.elements?.kafmillionDailyLimit && dashboard.settings) games.elements.kafmillionDailyLimit.value = dashboard.settings.kafmillionDailyLimit || 3;
    renderMissionPicker();
    const season = SEASONS[dashboard.mondeSeason] ? dashboard.mondeSeason : "auto";
    $$("[data-monde-season]").forEach((button) => button.classList.toggle("is-active", button.dataset.mondeSeason === season));
    const shown = seasonNow(season);
    const weather = dashboard.mondeMeteo, weatherEnd = weather && new Date(weather.a * 1000);
    $("#appAdminMeteoNow").textContent = weather && weatherEnd > new Date()
      ? `Lancé : ${$(`#appAdminMeteoForm [name=k] option[value="${weather.k}"]`)?.textContent || weather.k}, jusqu’à ${weatherEnd.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}.`
      : "En ce moment : le climat décide.";
    $("#appAdminSeasonNow").textContent = `Dans le jeu en ce moment : ${SEASONS[shown]}${season === "auto" ? " (automatique)" : ""}.`;

    const operations = dashboard.operations || [];
    $("#appAdminOperations").innerHTML = operations.length ? operations.map((operation) => {
      const status = String(operation.status || "");
      const next = status === "active" ? "paused" : status === "paused" ? "active" : "";
      return `<article><strong>${escapeHtml(operation.title)}</strong><small>${escapeHtml(status)} · ${escapeHtml(dateLabel(operation.startsAt))} → ${escapeHtml(dateLabel(operation.endsAt))}</small><div class="app-admin-item-actions">${next ? `<button type="button" data-app-admin-operation-status="${next}" data-operation-id="${escapeHtml(operation.id)}">${next === "paused" ? "Mettre en pause" : "Reprendre"}</button><button type="button" data-app-admin-operation-status="cancelled" data-operation-id="${escapeHtml(operation.id)}">Annuler</button>` : ""}</div></article>`;
    }).join("") : `<article><p>Aucune opération programmée.</p></article>`;

    const members = dashboard.members || [];
    $("#appAdminMembers").innerHTML = members.length ? members.map((member) => {
      const seen = timeAgo(member.lastSeenAt);
      return `<article class="app-admin-member${seen === "en ligne" ? " is-online" : ""}"><button type="button" class="app-admin-member-open" data-app-admin-open-member="${escapeHtml(member.id)}"><img src="${escapeHtml(member.avatarUrl || "/assets/logos/immigre-production-logo.png")}" alt="" loading="lazy" /><span><strong>${escapeHtml(member.displayName || member.username)}</strong><small>@${escapeHtml(member.username)}${seen ? ` · ${escapeHtml(seen)}` : ""}</small></span><b>${Number(member.balance || 0).toLocaleString("fr-FR")} KP</b></button></article>`;
    }).join("") : `<article><p>Aucun membre trouvé.</p></article>`;
  }

  function renderHealth() {
    const health = state.health;
    if (!health) return;
    const services = health.services || [];
    const pill = $("#appAdminHealthPill");
    if (pill) {
      pill.textContent = `${health.overall?.status === "ok" ? "✅" : health.overall?.status === "error" ? "⛔" : "⚠️"} ${health.overall?.label || "État inconnu"}`;
      pill.dataset.status = health.overall?.status || "warning";
    }
    $("#appAdminHealth").innerHTML = `<article data-status="${escapeHtml(health.overall?.status || "warning")}"><strong>${escapeHtml(health.overall?.label || "État inconnu")}</strong><p>${escapeHtml(health.overall?.summary || "")}</p></article>`
      + services.map((service) => `<article data-status="${escapeHtml(service.status || "warning")}"><strong>${escapeHtml(service.label)}</strong><p>${escapeHtml(service.summary)}</p></article>`).join("");
  }

  async function loadDashboard(search = "", epoch = state.epoch) {
    const data = await adminApi({ action: "dashboard", search });
    if (epoch !== state.epoch) return;
    state.dashboard = data;
    renderDashboard();
  }

  async function loadHealth(epoch = state.epoch) {
    const data = await adminApi({ action: "health" });
    if (epoch !== state.epoch) return;
    state.health = data.health;
    renderHealth();
  }

  const announcementForm = $("#appAdminAnnouncementForm");
  function announcementPayload() {
    const fields = announcementForm.elements;
    return { title: fields.title.value.trim(), message: fields.message.value.trim(),
      audience: fields.audience.value, url: fields.url.value, sendPush: fields.sendPush.checked };
  }

  function clearPreview() {
    state.previewSignature = "";
    $("#appAdminAnnouncementPreview").hidden = true;
    $("#appAdminAnnouncementPublish").disabled = true;
  }

  async function loadDraft(epoch) {
    const data = await adminApi({ action: "load-announcement-draft" });
    if (epoch !== state.epoch) return;
    if (data.draft) {
      const fields = announcementForm.elements;
      fields.title.value = data.draft.title || "";
      fields.message.value = data.draft.message || "";
      fields.audience.value = data.draft.audience || "all";
      fields.url.value = data.draft.url || "/social-app/";
      fields.sendPush.checked = data.draft.sendPush === true;
      clearPreview();
    }
    state.draftLoaded = true;
  }

  async function checkAccess() {
    const epoch = ++state.epoch;
    $("#appAdminContent").hidden = true;
    setStatus("Vérification de l’accès…");
    try {
      const response = await fetch("/api/admin-session", { credentials: "same-origin", headers: { Accept: "application/json" } });
      const access = await response.json().catch(() => ({}));
      if (epoch !== state.epoch) return;
      if (!response.ok) throw new Error(access.error || "Session admin indisponible.");
      $("#appAdminSetup").hidden = !access.eligible || access.authorized;
      if (!access.eligible) return setStatus("Konnecte-toi au compte Luigi pour ouvrir ce centre.", true);
      if (!access.authorized) return setStatus("Association initiale requise.");
      await Promise.all([loadDashboard("", epoch), loadHealth(epoch), state.draftLoaded ? Promise.resolve() : loadDraft(epoch)]);
      if (epoch !== state.epoch) return;
      $("#appAdminContent").hidden = false;
      setStatus("Connexion sécurisée au compte Luigi.");
    } catch (error) {
      if (epoch !== state.epoch) return;
      $("#appAdminContent").hidden = true;
      $("#appAdminSetup").hidden = true;
      setStatus(error.message || "Centre de contrôle indisponible.", true);
    }
  }

  function showTab(tab) {
    if (!TABS.includes(tab)) return;
    state.tab = tab;
    $$("[data-app-admin-tab]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.appAdminTab === tab);
    });
    $$("[data-app-admin-panel]").forEach((panel) => {
      panel.hidden = panel.dataset.appAdminPanel !== tab;
    });
    if (tab === "moderation") void loadModeration();
  }

  // ---------- Missions du jour ----------
  function renderMissionPicker() {
    const picker = $("#appAdminMissionPicker");
    const form = $("#appAdminMissionsForm");
    const dashboard = state.dashboard;
    if (!picker || !dashboard?.missionCatalog) return;
    const control = dashboard.missionControl || {};
    const today = new Date().toISOString().slice(0, 10);
    if (form?.elements?.day && !form.elements.day.value) form.elements.day.value = control.day && control.day >= today ? control.day : today;
    const chosen = new Set(control.day === form?.elements?.day?.value && control.missionIds?.length ? control.missionIds : dashboard.suggestedMissions || []);
    picker.innerHTML = dashboard.missionCatalog.map((mission) => `<label class="app-admin-mission"><input type="checkbox" name="mission" value="${escapeHtml(mission.id)}" ${chosen.has(mission.id) ? "checked" : ""} /><span><strong>${escapeHtml(mission.label)}</strong><small>${escapeHtml(mission.hint || "")} · ${escapeHtml(mission.rewardLabel || "")}</small></span></label>`).join("");
  }

  // ---------- Modération ----------
  const MODERATION_TYPES = { post: "📝 Post", comment: "💬 Réponse", kapsule: "📸 Kapsule", kafmoment: "⏱️ Kafmoment" };
  async function loadModeration() {
    const list = $("#appAdminModeration");
    try {
      const data = await adminApi({ action: "moderation-feed" });
      state.moderation = Array.isArray(data.items) ? data.items : [];
      renderModeration();
    } catch (error) {
      if (list) list.innerHTML = `<article><p>${escapeHtml(error.message || "Modération indisponible.")}</p></article>`;
    }
  }
  function renderModeration() {
    const list = $("#appAdminModeration");
    if (!list) return;
    const items = state.moderation.filter((item) => state.moderationFilter === "all" || item.type === state.moderationFilter);
    list.innerHTML = items.length ? items.map((item) => {
      const media = item.type === "kapsule" && item.mediaType === "image" && item.mediaUrl ? `<img src="${escapeHtml(item.mediaUrl)}" alt="" loading="lazy" />` : item.mediaType && item.type !== "kafmoment" ? `<em>${escapeHtml(item.mediaType)}</em>` : "";
      return `<article class="app-admin-mod-item" data-type="${escapeHtml(item.type)}"><header><b>${MODERATION_TYPES[item.type] || item.type}</b><button type="button" data-app-admin-open-member="${escapeHtml(item.userId)}">@${escapeHtml(item.username)}</button><small>${escapeHtml(timeAgo(item.createdAt) || dateLabel(item.createdAt))}</small></header>${item.body ? `<p>${escapeHtml(item.body)}</p>` : ""}${media}<div class="app-admin-item-actions"><button type="button" class="is-danger" data-app-admin-remove="${escapeHtml(item.type)}" data-id="${escapeHtml(item.id)}">Supprimer</button></div></article>`;
    }).join("") : `<article><p>Rien à modérer ici.</p></article>`;
  }

  // ---------- Fiche membre ----------
  async function openMember(memberId) {
    showTab("members");
    const panel = $("#appAdminMemberDetail");
    if (!panel) return;
    panel.hidden = false;
    panel.innerHTML = `<p>Chargement de la fiche…</p>`;
    panel.scrollIntoView?.({ behavior: "smooth", block: "start" });
    try {
      const data = await adminApi({ action: "member-detail", memberId });
      state.member = data.member;
      renderMember();
    } catch (error) {
      panel.innerHTML = `<p>${escapeHtml(error.message || "Fiche indisponible.")}</p>`;
    }
  }
  function renderMember() {
    const member = state.member;
    const panel = $("#appAdminMemberDetail");
    if (!member || !panel) return;
    const stat = (label, value) => `<span><strong>${Number(value || 0).toLocaleString("fr-FR")}</strong><small>${label}</small></span>`;
    panel.innerHTML = `<header><img src="${escapeHtml(member.avatarUrl || "/assets/logos/immigre-production-logo.png")}" alt="" /><span><strong>${escapeHtml(member.displayName)}</strong><small>@${escapeHtml(member.username)} · ${escapeHtml(timeAgo(member.lastSeenAt) || "jamais vu")} · inscrit le ${escapeHtml(new Date(member.createdAt).toLocaleDateString("fr-FR"))}</small></span><button type="button" data-app-admin-close-member aria-label="Fermer">×</button></header>
      ${member.mutedUntil ? `<p class="app-admin-muted">🔇 En sourdine jusqu’au ${escapeHtml(dateLabel(member.mutedUntil))}${member.mutedReason ? ` · ${escapeHtml(member.mutedReason)}` : ""}</p>` : ""}
      <div class="app-admin-member-stats">${stat("KP dispo", member.balance)}${stat("KP gagnés", member.earned)}${stat("Posts", member.posts)}${stat("Réponses", member.comments)}${stat("Écoutes", member.listens)}${stat("Parties QVGDK", member.games)}${stat("Record QVGDK", member.bestCorrect)}${stat("Parties offertes", member.qvgdkBonus)}</div>
      <div class="app-admin-member-actions">
        <button type="button" data-app-admin-member-action="kp">🎁 Ajuster les KP</button>
        <button type="button" data-app-admin-member-action="gift">🎮 Offrir des parties</button>
        <button type="button" data-app-admin-member-action="profile">👤 Voir le profil</button>
      </div>
      <form class="app-admin-form app-admin-inline" data-app-admin-notify><strong>✉️ Envoyer une notification</strong><input name="title" maxlength="80" required placeholder="Titre" /><textarea name="message" maxlength="240" rows="2" required placeholder="Ton message pour ${escapeHtml(member.displayName)}"></textarea><button class="app-button app-button-small" type="submit">Envoyer</button></form>
      <div class="app-admin-inline"><strong>🔇 Sourdine</strong><small>Bloque posts, réponses, Kapsules et Kafmoments.</small><div class="app-admin-chips">${member.mutedUntil ? `<button type="button" data-app-admin-mute="0">Lever la sourdine</button>` : ""}<button type="button" data-app-admin-mute="1">1 h</button><button type="button" data-app-admin-mute="24">24 h</button><button type="button" data-app-admin-mute="168">7 jours</button></div></div>
      ${member.recentPosts?.length ? `<div class="app-admin-inline"><strong>Derniers posts</strong>${member.recentPosts.map((post) => `<p class="app-admin-post">${escapeHtml(post.body || `(${post.mediaType || "média"})`)}<button type="button" class="is-danger" data-app-admin-remove="post" data-id="${escapeHtml(post.id)}">Supprimer</button></p>`).join("")}</div>` : ""}`;
  }

  async function mutation(body, success, submit = null) {
    const epoch = state.epoch;
    if (submit) submit.disabled = true;
    try {
      const data = await adminApi(body);
      if (epoch !== state.epoch || $("#appAdminContent").hidden) return false;
      state.dashboard = data.dashboard || state.dashboard;
      renderDashboard();
      setStatus(success);
      return true;
    } catch (error) {
      if (epoch !== state.epoch) return false;
      setStatus(error.message || "Action impossible.", true);
      return false;
    } finally {
      if (submit) submit.disabled = false;
    }
  }

  function localDatetime(date) {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
  }

  const operationForm = $("#appAdminOperationForm");
  operationForm.elements.startsAt.value = localDatetime(new Date());
  operationForm.elements.endsAt.value = localDatetime(new Date(Date.now() + 86400000));
  operationForm.elements.type.addEventListener("change", () => {
    const multiplier = operationForm.elements.type.value === "kafpoints_multiplier";
    const value = operationForm.elements.value;
    value.min = multiplier ? "1.1" : "1";
    value.max = multiplier ? "5" : "20";
    value.step = multiplier ? "0.1" : "1";
    value.value = multiplier ? "2" : "3";
  });

  const enrollmentForm = $("#appAdminEnrollForm");
  enrollmentForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submit = enrollmentForm.querySelector("[type=submit]");
    submit.disabled = true;
    try {
      const response = await fetch("/api/admin-session", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ password: enrollmentForm.elements.password.value }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.authorized) throw new Error(data.error || "Association impossible.");
      $("#appAdminSetup").hidden = true;
      await checkAccess();
    } catch (error) {
      setStatus(error.message || "Association impossible.", true);
    } finally {
      enrollmentForm.elements.password.value = "";
      submit.disabled = false;
    }
  });

  view.addEventListener("click", async (event) => {
    const tab = event.target.closest("[data-app-admin-tab]");
    if (tab) return showTab(tab.dataset.appAdminTab);
    if (event.target.closest("#appAdminHealthRefresh")) {
      try { await loadHealth(); setStatus("Contrôles de santé actualisés."); }
      catch (error) { setStatus(error.message, true); }
      return;
    }
    const go = event.target.closest("[data-app-admin-go]");
    if (go) {
      showTab(go.dataset.appAdminGo);
      const target = go.dataset.focus ? view.querySelector(`#${go.dataset.focus}`) : null;
      target?.scrollIntoView?.({ behavior: "smooth", block: "start" });
      if (target?.matches?.("input")) setTimeout(() => target.focus(), 300);
      return;
    }
    const openMemberButton = event.target.closest("[data-app-admin-open-member]");
    if (openMemberButton) return openMember(openMemberButton.dataset.appAdminOpenMember);
    if (event.target.closest("[data-app-admin-close-member]")) { $("#appAdminMemberDetail").hidden = true; state.member = null; return; }
    const memberAction = event.target.closest("[data-app-admin-member-action]");
    if (memberAction && state.member) {
      const kind = memberAction.dataset.appAdminMemberAction;
      if (kind === "kp") { $("#appAdminKafpointsForm").elements.member.value = state.member.username; $("#appAdminKafpointsForm").scrollIntoView({ behavior: "smooth", block: "center" }); }
      if (kind === "gift") { showTab("animation"); $("#appAdminGiftForm").elements.members.value = state.member.username; $("#appAdminGiftForm").scrollIntoView({ behavior: "smooth", block: "start" }); }
      if (kind === "profile") {
        // The app opens a profile from any element carrying these attributes.
        const link = document.createElement("button");
        link.type = "button";
        link.hidden = true;
        link.dataset.appProfileId = state.member.id;
        link.dataset.appProfileUsername = state.member.username;
        document.body.append(link);
        link.click();
        link.remove();
      }
      return;
    }
    const mute = event.target.closest("[data-app-admin-mute]");
    if (mute && state.member) {
      const hours = Number(mute.dataset.appAdminMute);
      if (hours && !window.confirm(`Mettre @${state.member.username} en sourdine ${hours >= 24 ? `${hours / 24} jour(s)` : `${hours} h`} ?`)) return;
      try {
        await adminApi({ action: "mute-member", memberId: state.member.id, hours, reason: hours ? "Modération" : "" });
        setStatus(hours ? "Membre mis en sourdine." : "Sourdine levée.");
        await openMember(state.member.id);
      } catch (error) { setStatus(error.message, true); }
      return;
    }
    const remove = event.target.closest("[data-app-admin-remove]");
    if (remove) {
      if (!window.confirm("Supprimer définitivement ce contenu ?")) return;
      try {
        await adminApi({ action: "moderate-delete", type: remove.dataset.appAdminRemove, id: remove.dataset.id });
        state.moderation = state.moderation.filter((item) => item.id !== remove.dataset.id);
        renderModeration();
        if (state.member) state.member.recentPosts = (state.member.recentPosts || []).filter((post) => post.id !== remove.dataset.id), renderMember();
        setStatus("Contenu supprimé et journalisé.");
      } catch (error) { setStatus(error.message, true); }
      return;
    }
    const filter = event.target.closest("[data-moderation-filter]");
    if (filter) {
      state.moderationFilter = filter.dataset.moderationFilter;
      $$("[data-moderation-filter]").forEach((button) => button.classList.toggle("is-active", button === filter));
      return renderModeration();
    }
    const chip = event.target.closest("[data-points]");
    if (chip) { $("#appAdminKafpointsForm").elements.points.value = chip.dataset.points; return; }
    const selected = event.target.closest("[data-app-admin-select-member]");
    if (selected) {
      $("#appAdminKafpointsForm").elements.member.value = selected.dataset.appAdminSelectMember;
      $("#appAdminKafpointsForm").scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const operation = event.target.closest("[data-app-admin-operation-status]");
    if (operation) {
      const status = operation.dataset.appAdminOperationStatus;
      if (status === "cancelled" && !window.confirm("Annuler cette opération pour toute la Kommu ?")) return;
      await mutation({ action: "set-operation-status", operationId: operation.dataset.operationId, status }, "Opération mise à jour.", operation);
    }
  });

  operationForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const fields = operationForm.elements;
    const startsAt = new Date(fields.startsAt.value);
    const endsAt = new Date(fields.endsAt.value);
    if (!Number.isFinite(startsAt.getTime()) || !Number.isFinite(endsAt.getTime())) return setStatus("Choisis une période valide.", true);
    const ok = await mutation({ action: "create-operation", type: fields.type.value, title: fields.title.value.trim(), value: Number(fields.value.value), startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() }, "Opération créée.", operationForm.querySelector("[type=submit]"));
    if (ok) fields.title.value = "";
  });

  $("#appAdminMemberSearchForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    try { await loadDashboard($("#appAdminMemberSearch").value.trim()); setStatus("Recherche actualisée."); }
    catch (error) { setStatus(error.message, true); }
  });

  const kafpointsForm = $("#appAdminKafpointsForm");
  kafpointsForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const fields = kafpointsForm.elements;
    const member = fields.member.value.trim();
    const points = Number(fields.points.value);
    if (!window.confirm(`Appliquer ${points > 0 ? "+" : ""}${points} KP à @${member} ?`)) return;
    const ok = await mutation({ action: "adjust-kafpoints", member, points, reason: fields.reason.value.trim() }, "Kafpoints ajustés et action journalisée.", kafpointsForm.querySelector("[type=submit]"));
    if (ok) { fields.points.value = ""; fields.reason.value = ""; }
  });

  view.addEventListener("submit", async (event) => {
    const notify = event.target.closest?.("[data-app-admin-notify]");
    if (!notify || !state.member) return;
    event.preventDefault();
    try {
      const data = await adminApi({ action: "notify-member", memberId: state.member.id, title: notify.elements.title.value.trim(), message: notify.elements.message.value.trim() });
      setStatus(data.delivered ? `Notification envoyée sur ${data.delivered} appareil(s).` : "Message journalisé, mais aucun appareil n’a les notifications activées.");
      notify.reset();
    } catch (error) { setStatus(error.message, true); }
  });

  $("#appAdminMissionsForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = $("#appAdminMissionsForm");
    const missionIds = [...form.querySelectorAll("input[name=mission]:checked")].map((input) => input.value);
    if (missionIds.length !== 5) return setStatus(`Coche exactement 5 missions (${missionIds.length} cochée(s)).`, true);
    await mutation({ action: "set-daily-missions", day: form.elements.day.value, missionIds }, "Missions programmées.", form.querySelector("[type=submit]"));
  });

  $("#appAdminGiftForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = $("#appAdminGiftForm");
    const fields = form.elements;
    const endsAt = new Date(Date.now() + Number(fields.days.value || 7) * 86400000).toISOString();
    if (!window.confirm(`Offrir ${fields.games.value} partie(s) à ${fields.members.value} ?`)) return;
    const ok = await mutation({ action: "grant-kafmillion-personal-bonus", members: fields.members.value, games: Number(fields.games.value), reason: fields.reason.value.trim(), endsAt }, "Parties offertes.", form.querySelector("[type=submit]"));
    if (ok) { fields.members.value = ""; fields.reason.value = ""; }
  });

  $("#appAdminSeasonChoices").addEventListener("click", async (event) => {
    const button = event.target.closest("[data-monde-season]");
    if (!button || button.classList.contains("is-active")) return;
    const season = button.dataset.mondeSeason;
    await mutation({ action: "set-monde-season", season }, `Saison du Kafmonde : ${SEASONS[season]}. Le jeu suit en moins de 3 minutes.`, button);
  });

  $("#appAdminMeteoForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = $("#appAdminMeteoForm"), { k, region, minutes } = form.elements;
    await mutation({ action: "set-monde-meteo", k: k.value, region: region.value, minutes: Number(minutes.value) }, "C’est parti. Le temps change dans environ 3 minutes.", form.querySelector("[type=submit]"));
  });
  $("#appAdminMeteoAuto").addEventListener("click", (event) => mutation({ action: "set-monde-meteo", k: "" }, "Le climat reprend son cours.", event.currentTarget));

  $("#appAdminGamesForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = $("#appAdminGamesForm");
    await mutation({ action: "set-game-control", kafmillionDailyLimit: Number(form.elements.kafmillionDailyLimit.value) }, "Réglages des jeux enregistrés.", form.querySelector("[type=submit]"));
  });

  announcementForm.addEventListener("input", clearPreview);
  announcementForm.addEventListener("change", clearPreview);

  $("#appAdminDraftSave").addEventListener("click", async () => {
    const button = $("#appAdminDraftSave");
    button.disabled = true;
    try {
      await adminApi({ action: "save-announcement-draft", ...announcementPayload() });
      setStatus("Brouillon enregistré pour Luigi.");
    } catch (error) { setStatus(error.message || "Brouillon indisponible.", true); }
    finally { button.disabled = false; }
  });

  $("#appAdminAnnouncementPreviewButton").addEventListener("click", async () => {
    if (!announcementForm.reportValidity()) return;
    const button = $("#appAdminAnnouncementPreviewButton");
    button.disabled = true;
    const payload = announcementPayload();
    try {
      const data = await adminApi({ action: "preview-announcement", ...payload });
      if (JSON.stringify(announcementPayload()) !== JSON.stringify(payload)) return;
      const announcement = data.announcement;
      const audience = { all: "Toute la Kommu", members: "Membres connectés", guests: "Visiteurs" }[announcement.audience] || "Toute la Kommu";
      const reach = data.audienceCountKnown
        ? `${Number(data.registeredMembers || 0)} membre(s) enregistré(s) dans l’audience.`
        : `Audience ${audience.toLowerCase()} : nombre total non mesurable avant affichage.`;
      const push = data.sendPush
        ? `Push : jusqu’à ${Number(data.pushCandidates || 0)} compte(s) ciblé(s) ; les appareils notifiés seront connus après l’envoi.`
        : "Push désactivé.";
      $("#appAdminAnnouncementPreview").innerHTML = `<small>Aperçu avant publication · ${escapeHtml(audience)}</small><strong>${escapeHtml(announcement.title)}</strong><p>${escapeHtml(announcement.message)}</p><small>Destination : ${escapeHtml(announcement.url)}</small><small>${escapeHtml(reach)}</small><small>${escapeHtml(push)}</small>`;
      $("#appAdminAnnouncementPreview").hidden = false;
      state.previewSignature = JSON.stringify(payload);
      $("#appAdminAnnouncementPublish").disabled = false;
      setStatus("Aperçu prêt. Vérifie le contenu avant de publier.");
    } catch (error) { clearPreview(); setStatus(error.message || "Aperçu impossible.", true); }
    finally { button.disabled = false; }
  });

  announcementForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const payload = announcementPayload();
    if (!state.previewSignature || state.previewSignature !== JSON.stringify(payload)) return setStatus("Actualise l’aperçu avant de publier.", true);
    if (payload.sendPush && !window.confirm("Envoyer cette notification sur les appareils des membres ?")) return;
    const ok = await mutation({ action: "create-announcement", ...payload, inApp: true }, payload.sendPush ? "Annonce et push diffusés." : "Annonce publiée.", $("#appAdminAnnouncementPublish"));
    if (ok) {
      announcementForm.elements.title.value = "";
      announcementForm.elements.message.value = "";
      announcementForm.elements.sendPush.checked = false;
      clearPreview();
    }
  });

  window.addEventListener("immigre:viewchange", (event) => {
    if (event.detail?.view === "admin") checkAccess();
  });
  window.addEventListener("immigre:authchange", (event) => {
    if (!event.detail?.user) {
      state.epoch += 1;
      state.dashboard = null;
      state.health = null;
      state.draftLoaded = false;
      announcementForm.elements.title.value = "";
      announcementForm.elements.message.value = "";
      announcementForm.elements.sendPush.checked = false;
      clearPreview();
      $("#appAdminContent").hidden = true;
      $("#appAdminSetup").hidden = true;
      setStatus("Konnecte-toi au compte Luigi pour ouvrir ce centre.", true);
    } else if (document.body.dataset.appScreen === "admin") checkAccess();
  });
  if (document.body.dataset.appScreen === "admin") checkAccess();
})();
