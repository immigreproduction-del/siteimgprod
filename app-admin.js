(() => {
  const view = document.querySelector("#appAdminView");
  if (!view) return;
  const $ = (selector) => view.querySelector(selector);
  const $$ = (selector) => [...view.querySelectorAll(selector)];
  const state = { dashboard: null, health: null, tab: "overview", epoch: 0, draftLoaded: false, previewSignature: "" };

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
      ["Membres", stats.users], ["Actifs aujourd’hui", stats.activeUsers],
      ["Posts aujourd’hui", stats.postsToday], ["Écoutes aujourd’hui", stats.listensToday],
      ["Parties aujourd’hui", stats.gamesToday], ["KP gagnés", stats.kafpointsToday],
    ];
    $("#appAdminKpis").innerHTML = metrics.map(([label, value]) =>
      `<article><small>${escapeHtml(label)}</small><strong>${Number(value || 0).toLocaleString("fr-FR")}</strong></article>`).join("");

    const audits = (dashboard.audits || []).slice(0, 8);
    $("#appAdminAudit").innerHTML = audits.length ? audits.map((entry) =>
      `<article><strong>${escapeHtml(entry.action || "Action admin")}</strong><small>${escapeHtml(entry.actor || "admin")} · ${escapeHtml(dateLabel(entry.createdAt))}</small></article>`).join("")
      : `<article><p>Aucune action récente.</p></article>`;

    const operations = dashboard.operations || [];
    $("#appAdminOperations").innerHTML = operations.length ? operations.map((operation) => {
      const status = String(operation.status || "");
      const next = status === "active" ? "paused" : status === "paused" ? "active" : "";
      return `<article><strong>${escapeHtml(operation.title)}</strong><small>${escapeHtml(status)} · ${escapeHtml(dateLabel(operation.startsAt))} → ${escapeHtml(dateLabel(operation.endsAt))}</small><div class="app-admin-item-actions">${next ? `<button type="button" data-app-admin-operation-status="${next}" data-operation-id="${escapeHtml(operation.id)}">${next === "paused" ? "Mettre en pause" : "Reprendre"}</button><button type="button" data-app-admin-operation-status="cancelled" data-operation-id="${escapeHtml(operation.id)}">Annuler</button>` : ""}</div></article>`;
    }).join("") : `<article><p>Aucune opération programmée.</p></article>`;

    const members = dashboard.members || [];
    $("#appAdminMembers").innerHTML = members.length ? members.map((member) =>
      `<article><strong>@${escapeHtml(member.username)}</strong><small>${escapeHtml(member.displayName || member.username)} · ${Number(member.balance || 0).toLocaleString("fr-FR")} KP</small><div class="app-admin-item-actions"><button type="button" data-app-admin-select-member="${escapeHtml(member.username)}">Ajuster les KP</button></div></article>`).join("")
      : `<article><p>Aucun membre trouvé.</p></article>`;
  }

  function renderHealth() {
    const health = state.health;
    if (!health) return;
    const services = health.services || [];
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
    if (!["overview", "health", "operations", "members", "notifications"].includes(tab)) return;
    state.tab = tab;
    $$("[data-app-admin-tab]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.appAdminTab === tab);
    });
    $$("[data-app-admin-panel]").forEach((panel) => {
      panel.hidden = panel.dataset.appAdminPanel !== tab;
    });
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
        body: JSON.stringify({ username: enrollmentForm.elements.username.value.trim(), password: enrollmentForm.elements.password.value }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.authorized) throw new Error(data.error || "Association impossible.");
      enrollmentForm.elements.password.value = "";
      enrollmentForm.elements.username.value = "";
      $("#appAdminSetup").hidden = true;
      await checkAccess();
    } catch (error) {
      setStatus(error.message || "Association impossible.", true);
    } finally {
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
