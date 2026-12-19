(() => {
  "use strict";
  const buttons = [...document.querySelectorAll("[data-kafpoints-balance]")];
  if (!buttons.length) return;
  let dashboard = null;
  let loading = null;
  let activeTab = "overview";
  let rankingPeriod = "all";

  const escapeHtml = (value) => String(value ?? "").replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char]));
  const formatDate = (value) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
  const profileUrl = (entry) => `/social-app/?view=profile&userId=${encodeURIComponent(entry.userId)}`;
  const sheet = document.createElement("section");
  sheet.className = "kafpoints-sheet";
  sheet.hidden = true;
  sheet.innerHTML = `<div class="kafpoints-panel" role="dialog" aria-modal="true" aria-labelledby="kafpointsTitle"><header><div class="kafpoints-panel-brand"><img src="/assets/icons/kafpoints.png" alt="" /><span><small>KAFPOINTS</small><h2 id="kafpointsTitle">Kafcenter</h2></span></div><button class="kafpoints-close" type="button" aria-label="Fermer">×</button></header><nav class="kafpoints-tabs" aria-label="Sections Kafpoints"><button class="is-active" data-kaf-tab="overview">Aperçu</button><button data-kaf-tab="ranking">Classement</button><button data-kaf-tab="shop">Kafboutique</button></nav><div class="kafpoints-content"><p class="kafpoints-empty">Chargement...</p></div></div>`;
  document.body.appendChild(sheet);

  function showKafToast(amount, text = "Kafpoints gagnés") {
    if (!amount || amount < 1) return;
    const toast = document.createElement("div");
    toast.className = "kafpoints-reward-toast";
    toast.innerHTML = `<img src="/assets/icons/kafpoints.png" alt="" /><span><strong>+${amount} KP</strong><small>${escapeHtml(text)}</small></span>`;
    document.body.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add("is-visible"));
    setTimeout(() => { toast.classList.remove("is-visible"); setTimeout(() => toast.remove(), 350); }, 3000);
  }

  function rememberLifetime(data, { announce = true } = {}) {
    const key = "immigre-kafpoints-lifetime";
    const previous = Number(localStorage.getItem(key) || data.lifetime || 0);
    const gained = announce && data.lifetime > previous ? data.lifetime - previous : 0;
    if (gained) {
      showKafToast(gained);
      window.dispatchEvent(new CustomEvent("immigre:kafpoints-gained", { detail: { amount: gained } }));
    }
    localStorage.setItem(key, String(data.lifetime));
    return gained;
  }

  const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("app-reduced-motion");

  // After a gain the balance rolls up once the flying coins reach the badge (app-fx.js).
  function rollBalance(value, from, to) {
    const started = performance.now() + 650;
    const step = (now) => {
      if (value.dataset.rollTarget !== String(to)) return;
      const progress = Math.min(1, Math.max(0, (now - started) / 1100));
      const eased = 1 - Math.pow(1 - progress, 3);
      value.textContent = Math.round(from + (to - from) * eased).toLocaleString("fr-FR");
      if (progress < 1) requestAnimationFrame(step);
    };
    value.dataset.rollTarget = String(to);
    value.textContent = from.toLocaleString("fr-FR");
    requestAnimationFrame(step);
  }

  function updateButtons({ from = null } = {}) {
    buttons.forEach((button) => {
      const value = button.querySelector("[data-kafpoints-value]");
      const to = dashboard?.balance;
      if (value && Number.isFinite(from) && Number.isFinite(to) && to > from && !reducedMotion()) {
        rollBalance(value, from, to);
        button.classList.remove("is-gaining");
        void button.offsetWidth;
        button.classList.add("is-gaining");
        setTimeout(() => button.classList.remove("is-gaining"), 2200);
      } else if (value) {
        delete value.dataset.rollTarget;
        value.textContent = dashboard ? dashboard.balance.toLocaleString("fr-FR") : "—";
      }
      button.hidden = !dashboard;
      button.classList.toggle("has-points", Boolean(dashboard?.balance));
    });
  }

  function missionMarkup(mission, weekly = false) {
    const reward = weekly ? `+${mission.reward} KP` : (mission.rewardLabel || `+${mission.points || 0} KP`);
    const claimable = weekly && mission.complete && !mission.claimed;
    return `<article class="kafpoints-mission ${mission.complete ? "is-complete" : ""}"><span><strong>${escapeHtml(mission.label)}</strong><small>${mission.progress}/${mission.goal}${mission.claimed ? " · Récupéré" : mission.complete ? " · Terminé" : ""}</small><i class="kafpoints-progress"><i style="width:${Math.round((mission.progress / mission.goal) * 100)}%"></i></i></span>${claimable ? `<button data-kaf-action="claim" data-challenge-id="${escapeHtml(mission.id)}">${reward}</button>` : `<b>${escapeHtml(reward)}</b>`}</article>`;
  }

  function rankingMarkup() {
    const list = dashboard.leaderboards?.[rankingPeriod] || dashboard.leaderboard || [];
    const frameMarkup = (entry, className = "") => entry.kafFrameImage ? `<span class="kafpoints-avatar-frame ${className}"><img src="${escapeHtml(entry.avatarUrl || "/assets/logos/immigre-production-logo.png")}" alt="" /><img class="kafpoints-frame-art" src="${escapeHtml(entry.kafFrameImage)}" alt="" /></span>` : (entry.avatarUrl ? `<img src="${escapeHtml(entry.avatarUrl)}" alt="" />` : `<i>${escapeHtml(entry.displayName.slice(0, 1))}</i>`);
    const podium = list.slice(0, 3).map((entry, index) => `<a href="${profileUrl(entry)}" class="kafpoints-podium-place place-${index + 1}"><span class="kafpoints-medal">${index + 1}</span>${frameMarkup(entry)}<strong>${escapeHtml(entry.displayName)}</strong><small>@${escapeHtml(entry.username)}</small><b>${entry.points.toLocaleString("fr-FR")} KP</b></a>`).join("");
    const rows = list.slice(3).map((entry) => `<a href="${profileUrl(entry)}" class="kafpoints-rank ${entry.isMe ? "is-me" : ""}"><em>${entry.rank}</em>${frameMarkup(entry)}<span><strong>${escapeHtml(entry.displayName)}</strong><small>@${escapeHtml(entry.username)}${entry.isMe ? " · Toi" : ""}</small></span><b>${entry.points.toLocaleString("fr-FR")} KP</b></a>`).join("");
    return `<section class="kafpoints-section kafpoints-leaderboard-section"><div class="kafpoints-section-title"><span><small>LES KAFLÉGENDES</small><h3>Au sommet de la kommu</h3></span></div><div class="kafpoints-periods"><button class="${rankingPeriod === "daily" ? "is-active" : ""}" data-kaf-period="daily">Aujourd'hui</button><button class="${rankingPeriod === "weekly" ? "is-active" : ""}" data-kaf-period="weekly">Cette semaine</button><button class="${rankingPeriod === "all" ? "is-active" : ""}" data-kaf-period="all">Depuis toujours</button></div><div class="kafpoints-podium">${podium || '<p class="kafpoints-empty">Le trône attend sa première kaflégende.</p>'}</div>${rows ? `<div class="kafpoints-ranking">${rows}</div>` : ""}<p class="kafpoints-ranking-note">Les achats ne font jamais baisser ton rang : le classement utilise tous les Kafpoints gagnés depuis toujours.</p></section>`;
  }

  function overviewMarkup() {
    const next = dashboard.level.next;
    const history = dashboard.history.map((entry) => `<article class="kafpoints-history-item ${entry.kind === "purchase" ? "is-spent" : ""}"><span><strong>${escapeHtml(entry.label)}</strong><small>${formatDate(entry.created_at)}</small></span><b>${entry.kind === "purchase" ? "−" : "+"}${Number(entry.points).toLocaleString("fr-FR")}</b></article>`).join("");
    const comparison = dashboard.weeklyComparison || { current: 0, previous: 0, delta: 0, percent: 0 };
    const weeklyBonus = dashboard.weeklyBonus || { progress: 0, goal: 3, complete: false, claimed: false, reward: 100 };
    const bonusButton = weeklyBonus.complete && !weeklyBonus.claimed ? `<button class="kafpoints-weekly-claim" data-kaf-action="claim-bonus">Récupérer +${weeklyBonus.reward} KP</button>` : `<b>${weeklyBonus.claimed ? "Bonus récupéré" : `${weeklyBonus.progress}/${weeklyBonus.goal} objectifs`}</b>`;
    return `<section class="kafpoints-hero"><img src="/assets/icons/kafpoints.png" alt="Kafpoints" /><div><small>NIVEAU ${dashboard.level.level}</small><h2>${escapeHtml(dashboard.level.name)}</h2><p>Deviens une kaflégende en atteignant le sommet de la kommu.</p></div></section><div class="kafpoints-summary"><article><small>Solde disponible</small><strong>${dashboard.balance.toLocaleString("fr-FR")} <em>KP</em></strong><span>${dashboard.spent.toLocaleString("fr-FR")} dépensés</span></article><article><small>Total gagné</small><strong>${dashboard.lifetime.toLocaleString("fr-FR")}</strong><span>+${dashboard.today.toLocaleString("fr-FR")} aujourd'hui</span></article></div><section class="kafpoints-level"><div><span><small>Niveau ${dashboard.level.level}</small><strong>${escapeHtml(dashboard.level.name)}</strong></span><b>${next ? `${dashboard.lifetime}/${next.min} KP` : "Niveau maximum"}</b></div><i><i style="width:${dashboard.level.progress}%"></i></i></section><section class="kafpoints-section"><h3>Missions du jour</h3><div class="kafpoints-missions">${dashboard.missions.map((mission) => missionMarkup(mission)).join("")}</div></section><section class="kafpoints-section"><div class="kafpoints-section-title"><span><small>BONUS</small><h3>Défis de la semaine</h3></span></div><div class="kafpoints-missions">${dashboard.weeklyChallenges.map((mission) => missionMarkup(mission, true)).join("")}</div><article class="kafpoints-weekly-bonus"><span><strong>Bonus Kafsemaine</strong><small>Termine 3 objectifs pour gagner 100 KP.</small></span>${bonusButton}</article></section><section class="kafpoints-section kafpoints-week-comparison"><h3>Progression hebdomadaire</h3><div><strong>${comparison.current.toLocaleString("fr-FR")} KP</strong><span class="${comparison.delta >= 0 ? "is-up" : "is-down"}">${comparison.delta >= 0 ? "+" : ""}${comparison.delta} KP · ${comparison.percent}%</span><small>Semaine précédente : ${comparison.previous.toLocaleString("fr-FR")} KP</small></div></section><section class="kafpoints-section"><h3>Kafpoints obtenus</h3><div class="kafpoints-history">${history || '<p class="kafpoints-empty">Tes premiers Kafpoints arrivent.</p>'}</div></section>`;
  }

  function shopMarkup() {
    const items = dashboard.shop.map((item) => `<article class="kaf-shop-item ${item.type === "frame" ? "is-frame" : ""} ${item.owned ? "is-owned" : ""}" style="--item-accent:${escapeHtml(item.accent)}"><i>${item.image ? `<img src="${escapeHtml(item.image)}" alt="" />` : escapeHtml(item.icon)}</i><span><small>${escapeHtml(item.type === "frame" ? "Cadre de profil" : item.type)}</small><strong>${escapeHtml(item.name)}</strong><p>${escapeHtml(item.description)}</p></span><div><b>${item.cost} KP</b>${item.owned ? `<button data-kaf-action="equip" data-item-id="${escapeHtml(item.id)}" class="${item.equipped ? "is-equipped" : ""}">${item.equipped ? "Équipé" : "Équiper"}</button>` : `<button data-kaf-action="purchase" data-item-id="${escapeHtml(item.id)}" ${dashboard.balance < item.cost ? "disabled" : ""}>Acheter</button>`}</div></article>`).join("");
    return `<section class="kaf-shop-hero"><span><small>KAFBOUTIQUE</small><h2>Dépense ton solde.<br />Garde ta légende.</h2><p>Les objets sont permanents. Ton total historique et ton rang ne diminuent jamais.</p></span><strong>${dashboard.balance.toLocaleString("fr-FR")} <small>KP</small></strong></section><div class="kaf-shop-grid">${items}</div>`;
  }

  function render() {
    if (!dashboard) return;
    sheet.querySelectorAll("[data-kaf-tab]").forEach((button) => button.classList.toggle("is-active", button.dataset.kafTab === activeTab));
    sheet.dataset.tab = activeTab;
    sheet.style.setProperty("--kaf-progress", String(Math.max(0, Math.min(100, Number(dashboard.level?.progress) || 0))));
    sheet.querySelector(".kafpoints-content").innerHTML = activeTab === "ranking" ? rankingMarkup() : activeTab === "shop" ? shopMarkup() : overviewMarkup();
  }

  async function request(action, payload = {}) {
    const response = await fetch("/api/kafpoints", { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...payload }) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Action impossible.");
    const previous = dashboard?.lifetime || data.lifetime;
    dashboard = data; updateButtons(); render();
    if (action === "equip-item") window.dispatchEvent(new CustomEvent("immigre:outfit"));
    if (data.lifetime > previous) showKafToast(data.lifetime - previous);
    rememberLifetime(data, { announce: false });
    return data;
  }

  async function load({ claim = false, announce = true } = {}) {
    if (loading) return loading;
    loading = (async () => {
      const response = await fetch("/api/kafpoints", { method: claim ? "POST" : "GET", credentials: "same-origin", cache: "no-store", headers: claim ? { "Content-Type": "application/json" } : {}, body: claim ? JSON.stringify({ action: "claim-daily-app-open" }) : undefined });
      if (response.status === 401) { dashboard = null; updateButtons(); return null; }
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Kafpoints indisponibles.");
      const previousBalance = dashboard?.balance;
      dashboard = data;
      const gained = rememberLifetime(data, { announce });
      updateButtons({ from: gained ? previousBalance : null });
      render();
      return data;
    })().catch(() => null).finally(() => { loading = null; });
    return loading;
  }

  window.ImmigreKafcenter = { open: async (tab = "overview") => {
    activeTab = ["overview", "ranking", "shop"].includes(tab) ? tab : "overview";
    sheet.hidden = false; document.body.style.overflow = "hidden";
    const data = await load({ announce: false });
    if (data) render();
    else sheet.querySelector(".kafpoints-content").innerHTML = '<p class="kafpoints-empty">Le Kafcenter est momentanément indisponible. Ferme cette fenêtre puis réessaie.</p>';
  } };
  buttons.forEach((button) => button.addEventListener("click", () => window.ImmigreKafcenter.open()));
  sheet.addEventListener("click", async (event) => {
    if (event.target === sheet || event.target.closest(".kafpoints-close")) { sheet.hidden = true; document.body.style.overflow = ""; return; }
    const tab = event.target.closest("[data-kaf-tab]"); if (tab) { activeTab = tab.dataset.kafTab; render(); return; }
    const period = event.target.closest("[data-kaf-period]"); if (period) { rankingPeriod = period.dataset.kafPeriod; render(); return; }
    const action = event.target.closest("[data-kaf-action]"); if (!action || action.disabled) return;
    action.disabled = true;
    try {
      if (action.dataset.kafAction === "purchase") await request("purchase-item", { itemId: action.dataset.itemId });
      if (action.dataset.kafAction === "equip") await request("equip-item", { itemId: action.dataset.itemId });
      if (action.dataset.kafAction === "claim") await request("claim-weekly-challenge", { challengeId: action.dataset.challengeId });
      if (action.dataset.kafAction === "claim-bonus") await request("claim-weekly-bonus");
    } catch (error) { showKafToast(0); window.dispatchEvent(new CustomEvent("immigre:toast", { detail: { message: error.message, tone: "error" } })); }
  });
  window.addEventListener("immigre:kafpoints-refresh", () => load());
  window.addEventListener("immigre:authchange", () => load({ claim: location.pathname.startsWith("/social-app") }));
  load({ claim: location.pathname.startsWith("/social-app") });
})();
