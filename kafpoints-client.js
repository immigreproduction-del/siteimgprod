(() => {
  "use strict";
  const buttons = [...document.querySelectorAll("[data-kafpoints-balance]")];
  if (!buttons.length) return;
  let dashboard = null;
  let loading = null;

  const escapeHtml = (value) => String(value ?? "").replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char]));
  const formatDate = (value) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
  const sheet = document.createElement("section");
  sheet.className = "kafpoints-sheet";
  sheet.hidden = true;
  sheet.innerHTML = `<div class="kafpoints-panel" role="dialog" aria-modal="true" aria-labelledby="kafpointsTitle"><header><div class="kafpoints-panel-brand"><img src="/assets/icons/kafpoints.png" alt="" /><span><small>KAFPOINTS</small><h2 id="kafpointsTitle">Le classement</h2></span></div><button class="kafpoints-close" type="button" aria-label="Fermer">×</button></header><div class="kafpoints-content"><p class="kafpoints-empty">Chargement...</p></div></div>`;
  document.body.appendChild(sheet);

  function updateButtons() {
    buttons.forEach((button) => { const value = button.querySelector("[data-kafpoints-value]"); if (value) value.textContent = dashboard ? dashboard.balance.toLocaleString("fr-FR") : "—"; button.hidden = !dashboard; });
  }

  function render() {
    if (!dashboard) return;
    const missions = dashboard.missions.map((mission) => `<article class="kafpoints-mission ${mission.complete ? "is-complete" : ""}"><span><strong>${escapeHtml(mission.label)}</strong><small>${mission.progress}/${mission.goal}${mission.complete ? " · Terminée" : ""}</small><i class="kafpoints-progress"><i style="width:${Math.round((mission.progress / mission.goal) * 100)}%"></i></i></span><b>+${mission.points}</b></article>`).join("");
    const ranking = dashboard.leaderboard.map((entry) => `<article class="kafpoints-rank ${entry.isMe ? "is-me" : ""}"><em>${entry.rank}</em><span><strong>${escapeHtml(entry.displayName)}</strong><small>@${escapeHtml(entry.username)}${entry.isMe ? " · Toi" : ""}</small></span><b>${entry.points.toLocaleString("fr-FR")} KP</b></article>`).join("");
    const podium = dashboard.leaderboard.slice(0, 3).map((entry, index) => `<article class="kafpoints-podium-place place-${index + 1}"><span class="kafpoints-medal">${["1", "2", "3"][index]}</span><strong>${escapeHtml(entry.displayName)}</strong><small>@${escapeHtml(entry.username)}</small><b>${entry.points.toLocaleString("fr-FR")} KP</b></article>`).join("");
    const history = dashboard.history.map((entry) => `<article class="kafpoints-history-item"><span><strong>${escapeHtml(entry.label)}</strong><small>${formatDate(entry.created_at)}</small></span><b>+${entry.points}</b></article>`).join("");
    sheet.querySelector(".kafpoints-content").innerHTML = `<section class="kafpoints-hero"><img src="/assets/icons/kafpoints.png" alt="Kafpoints" /><div><small>CLASSEMENT OFFICIEL</small><h2>Deviens une kaflégende.</h2><p>Gagne des Kafpoints, accomplis tes missions et atteins le sommet de la kommu.</p></div></section><div class="kafpoints-summary"><article><small>Ton solde</small><strong>${dashboard.balance.toLocaleString("fr-FR")} <em>KP</em></strong></article><article><small>Gagnés aujourd'hui</small><strong>+${dashboard.today.toLocaleString("fr-FR")}</strong></article></div><section class="kafpoints-section kafpoints-leaderboard-section"><div class="kafpoints-section-title"><span><small>LES KAFLEGENDES</small><h3>Classement des Kafpoints</h3></span><b>${dashboard.leaderboard.length} membre${dashboard.leaderboard.length > 1 ? "s" : ""}</b></div><div class="kafpoints-podium">${podium || '<p class="kafpoints-empty">Le trône attend sa première kaflégende.</p>'}</div><div class="kafpoints-ranking">${ranking || '<p class="kafpoints-empty">Aucun classement.</p>'}</div></section><section class="kafpoints-section"><h3>Missions du jour</h3><div class="kafpoints-missions">${missions}</div></section><section class="kafpoints-section"><h3>Ton historique</h3><div class="kafpoints-history">${history || '<p class="kafpoints-empty">Tes premiers Kafpoints arrivent.</p>'}</div></section>`;
  }

  async function load({ claim = false } = {}) {
    if (loading) return loading;
    loading = (async () => {
      const response = await fetch("/api/kafpoints", { method: claim ? "POST" : "GET", credentials: "same-origin", cache: "no-store", headers: claim ? { "Content-Type": "application/json" } : {}, body: claim ? JSON.stringify({ action: "claim-daily-app-open" }) : undefined });
      if (response.status === 401) { dashboard = null; updateButtons(); return null; }
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Kafpoints indisponibles.");
      dashboard = data; updateButtons(); render(); return data;
    })().catch(() => null).finally(() => { loading = null; });
    return loading;
  }

  buttons.forEach((button) => button.addEventListener("click", async () => { sheet.hidden = false; document.body.style.overflow = "hidden"; await load(); render(); }));
  sheet.addEventListener("click", (event) => { if (event.target === sheet || event.target.closest(".kafpoints-close")) { sheet.hidden = true; document.body.style.overflow = ""; } });
  window.addEventListener("immigre:kafpoints-refresh", () => load());
  window.addEventListener("immigre:authchange", () => load({ claim: location.pathname.startsWith("/social-app") }));
  load({ claim: location.pathname.startsWith("/social-app") });
})();
