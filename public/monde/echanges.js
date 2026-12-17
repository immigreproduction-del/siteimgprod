/* Sac de l'appli. La carte transmet un signal, les comptes valident le transfert. */
(() => {
  "use strict";
  if (!window.WorldHeader) return;
  const inv = window.WorldInventory;
  const $ = selector => document.querySelector(selector);
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    node.className = cls;
    if (text) node.textContent = text;
    return node;
  };
  const button = (label, run, cls = "") => {
    const b = el("button", cls, label);
    b.type = "button";
    b.onclick = run;
    return b;
  };
  const symbols = {
    gift: "M3 9h18v4H3z M5 13v8h14v-8 M12 9v12 M12 9C-1 9 7-4 12 9C17-4 25 9 12 9",
    swap: "M3 7h17m-4-4 4 4-4 4 M21 17H4m4-4-4 4 4 4",
    trash: "M4 6h16M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7m4-7v7",
    back: "M19 12H5m6-6-6 6 6 6",
    close: "M6 6l12 12M6 18 18 6"
  };
  const glyph = name => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + symbols[name] + '"/></svg>';
  const modal = el("dialog", "bag-dialog");
  const content = el("div", "trade-body");
  const banner = el("div", "trade-banner");
  const close = button("", () => modal.close(), "trade-close");
  close.innerHTML = glyph("close");
  close.setAttribute("aria-label", "Fermer");
  modal.append(close, content);
  modal.setAttribute("aria-labelledby", "tradeTitle");
  banner.hidden = true;
  banner.setAttribute("role", "status");
  let game, pending, working = false, manage = false, lastRequest = 0;
  const other = id => game.others().find(p => p.id === id);
  const quiet = () => window.kafappDnd?.get() || (document.hidden && !window.kafPetVisible?.());
  const product = id => inv.products[id].name;
  const icon = id => inv.icon(id, 112);
  const now = () => Date.now();

  function screen(title, back) {
    const bar = el("div", "trade-head");
    if (back) {
      const prev = button("", back, "trade-back");
      prev.innerHTML = glyph("back");
      prev.setAttribute("aria-label", "Retour");
      bar.append(prev);
    }
    const label = el("h2", "", title);
    label.id = "tradeTitle";
    bar.append(label);
    content.replaceChildren(bar);
    if (!modal.open) modal.showModal();
  }
  function actions(label, run, destructive = false) {
    const row = el("div", "trade-actions");
    row.append(button("Annuler", () => modal.close()), button(label, run, destructive ? "danger" : "primary"));
    content.append(row);
  }
  function tile(id, label) {
    const box = el("div", "trade-tile");
    box.append(el("small", "", label), icon(id), el("strong", "", product(id)));
    return box;
  }
  function summary(out, incoming) {
    const line = el("div", "trade-summary");
    if (out) line.append(tile(out, "Tu donnes"));
    if (out && incoming) {
      const arrows = el("span", "trade-arrows");
      arrows.innerHTML = glyph("swap");
      line.append(arrows);
    }
    if (incoming) line.append(tile(incoming, "Tu reçois"));
    content.append(line);
  }
  function options(id) {
    if (pending || working) return game.flash("Une proposition est déjà en cours.");
    screen("Que veux-tu faire ?");
    const chosen = el("div", "trade-chosen");
    const text = el("div", "");
    text.append(el("strong", "", product(id)), el("small", "", inv.count(id) + " dans ton sac"));
    chosen.append(icon(id), text);
    content.append(chosen);
    for (const [key, title, run] of [
      ["gift", "Donner", () => players(id, false)],
      ["swap", "Échanger", () => players(id, true)],
      ["trash", "Jeter", () => discard(id)]
    ]) {
      const b = button(title, run, "trade-option " + key);
      b.insertAdjacentHTML("afterbegin", glyph(key));
      b.append(el("span", "", "›"));
      content.append(b);
    }
  }
  function discard(id, direct = false) {
    if (pending || working) return game.flash("Une proposition est déjà en cours.");
    screen("Jeter un produit ?", direct ? null : () => options(id));
    content.append(tile(id, "Dans le sac ×" + inv.count(id)));
    let n = 1;
    const step = el("div", "trade-step");
    const amount = el("b", "");
    const minus = button("−", () => update(n - 1));
    const plus = button("+", () => update(n + 1));
    minus.setAttribute("aria-label", "En retirer un");
    plus.setAttribute("aria-label", "En ajouter un");
    const update = value => {
      n = Math.min(inv.count(id), Math.max(1, value));
      amount.textContent = n;
      minus.disabled = n <= 1;
      plus.disabled = n >= inv.count(id);
    };
    update(n);
    step.append(minus, amount, plus);
    if (inv.count(id) > 1) content.append(step);
    content.append(el("p", "", "Cette suppression est définitive."));
    actions("Jeter", () => {
      const ok = inv.discard(id, n);
      modal.close();
      game.flash(ok ? "Retiré du sac · " + product(id) + " ×" + n : "Le contenu de ton sac a changé.");
    }, true);
  }
  function players(id, swap) {
    screen(swap ? "Échanger avec…" : "Donner à…", () => options(id));
    const list = el("div", "trade-list");
    for (const person of game.others()) {
      const b = button(person.name, () => swap ? choose(id, person) : confirm(id, person, ""), "trade-option");
      b.prepend(el("i", "trade-dot"));
      b.append(el("span", "", "›"));
      list.append(b);
    }
    if (list.childElementCount) content.append(el("small", "", "Dans ce lieu"), list);
    else content.append(el("p", "", "Aucun autre joueur disponible dans ce lieu."));
  }
  function choose(id, person) {
    screen("En échange de…", () => players(id, true));
    content.append(el("p", "", "Choisis ce que tu demandes à " + person.name + " contre " + product(id) + "."));
    const list = el("div", "trade-list catalog");
    for (const key of Object.keys(inv.products)) {
      if (key === id) continue;
      const b = button(product(key), () => confirm(id, person, key), "trade-option");
      b.prepend(icon(key));
      list.append(b);
    }
    const search = el("input", "trade-search");
    search.type = "search";
    search.placeholder = "Rechercher un produit";
    search.setAttribute("aria-label", search.placeholder);
    const empty = el("p", "", "Aucun produit trouvé.");
    empty.hidden = true;
    const normalize = text => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
    search.oninput = () => {
      const term = normalize(search.value.trim());
      for (const b of list.querySelectorAll("button")) b.hidden = !normalize(b.textContent).includes(term);
      empty.hidden = !!list.querySelector("button:not([hidden])");
    };
    list.append(empty);
    content.append(search, list);
  }
  function confirm(id, person, want) {
    screen(want ? "Proposer un échange" : "Faire un cadeau", () => want ? choose(id, person) : players(id, false));
    summary(id, want);
    content.append(el("p", "", person.name + " aura 45 s pour accepter ou refuser."));
    actions(want ? "Proposer" : "Offrir", () => offer(id, person, want));
  }

  async function api(action, data) {
    const response = await fetch("/api/monde-echange", {
      method: "POST", headers: { "Content-Type": "application/json" },
      credentials: "same-origin", signal: AbortSignal.timeout(8000), body: JSON.stringify({ action, ...data })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Échanges indisponibles.");
    return result;
  }
  function signal(p) { return game.share("sac-offre", { to: p.peer, id: p.id }); }
  function finish(p, state) {
    if (pending !== p) return;
    if (p.held) inv.settle(state === "done" ? p.id : null);
    pending = null;
    banner.hidden = true;
    modal.close();
    const gift = !p.want;
    if (gift && !p.mine) window.kafmondeApp?.petEvent?.("gift-end", { id: p.id });
    const done = gift ? (p.mine ? "Cadeau remis à " : "Cadeau reçu de ") : "Échange effectué avec ";
    game.flash(({ done: done + p.name + ".", expired: "Proposition expirée.", cancelled: "Proposition annulée.",
      declined: "Proposition refusée." })[state] || "Proposition terminée.");
  }
  function showBanner(p) {
    const info = el("div", "");
    const label = p.mine ? "En attente de " + p.name : p.name + (p.want ? " propose un échange" : " t’offre un cadeau");
    p.timer = el("small", "");
    info.append(el("strong", "", label), p.timer);
    banner.replaceChildren(icon(p.item), info);
    if (p.mine) banner.append(button("Annuler", () => answer(p, "cancel")));
    else {
      const no = button("×", () => answer(p, "cancel"));
      no.setAttribute("aria-label", "Refuser");
      banner.append(button("Voir", () => review(p), "primary"), no);
    }
    banner.hidden = false;
    p.check = now() + 4000;
    p.timer.textContent = product(p.item) + " · " + Math.ceil((p.until - now()) / 1000) + " s";
  }
  function review(p) {
    if (p !== pending || working) return;
    screen(p.want ? "Offre de " + p.name : "Cadeau de " + p.name);
    summary(p.want, p.item);
    const row = el("div", "trade-actions");
    const accept = button("Accepter", () => answer(p, "accept"), "primary");
    const reason = inv.checkTransfer(p.want, p.item);
    if (reason) {
      content.append(el("p", "trash", reason));
      accept.disabled = true;
    }
    row.append(button("Refuser", () => answer(p, "cancel")), accept);
    content.append(row);
  }
  async function hold(out, incoming) {
    const problem = inv.reserve(out, incoming);
    if (problem) throw new Error(problem);
    if (!await window.WorldCompte.push(false, true)) {
      inv.settle(null);
      throw new Error("Impossible de synchroniser ton sac. Réessaie.");
    }
  }
  function busy(value) {
    working = value;
    modal.toggleAttribute("inert", value);
    banner.toggleAttribute("inert", value);
  }
  const problem = e => game.flash(e.name === "Error" ? e.message : "Connexion interrompue. Réessaie.");
  async function offer(item, person, want) {
    if (working || pending) return;
    busy(true);
    let held = false;
    try {
      await hold(item, want);
      held = true;
      if (!other(person.id)) throw new Error("Ce joueur a quitté le lieu.");
      const data = await api("offer", { to: person.id, item, want });
      const p = pending = { id: data.id, item, want, peer: person.id, name: person.name, mine: true, held, until: now() + data.remaining };
      modal.close();
      inv.openBag(false);
      signal(p);
      showBanner(p);
    } catch (e) {
      if (held) inv.settle(null);
      modal.close();
      problem(e);
    } finally { busy(false); }
  }
  async function answer(p, action) {
    if (working || p !== pending) return;
    const checking = action === "status";
    if (checking) {
      if (p.checking) return;
      p.checking = true;
    } else busy(true);
    try {
      if (action === "accept") {
        if (!other(p.peer) || now() >= p.until) throw new Error("Cette offre n’est plus disponible.");
        await hold(p.want, p.item);
        p.held = true;
      }
      const result = await api(action, { id: p.id });
      if (p !== pending || (checking && working)) return;
      if (result.state !== "pending") {
        finish(p, result.state);
        if (action !== "status") signal(p);
      } else if (!p.mine && p.held) {
        inv.settle(null);
        p.held = false;
      }
    } catch (e) {
      if (p !== pending || (checking && working)) return;
      if (!checking) {
        modal.close();
        problem(e);
      }
      // Si la réponse s'est perdue, relire le reçu avant de libérer l'objet.
      if (now() > p.until + 10000) finish(p, "expired");
    } finally {
      if (checking) p.checking = false;
      else busy(false);
    }
  }
  function tick() {
    const p = pending;
    if (!p || working) return;
    const seconds = Math.max(0, Math.ceil((p.until - now()) / 1000));
    p.timer.textContent = product(p.item) + " · " + seconds + " s";
    if (now() < (p.check || 0)) return;
    p.check = now() + 4000;
    if (!other(p.peer) || (!p.mine && quiet())) answer(p, "cancel");
    else if (!seconds || p.mine || p.held) answer(p, "status");
  }
  async function receive(from, data) {
    if (!game || data?.to !== game.me() || typeof data.id !== "string" || data.id.length !== 36 || working) return;
    if (pending) {
      if (from === pending.peer && data.id === pending.id) answer(pending, "status");
      return;
    }
    if (!other(from) || quiet() || modal.open || now() - lastRequest < 1500) return;
    lastRequest = now();
    try {
      const result = await api("status", { id: data.id });
      const sender = other(from);
      if (!sender || pending || working || modal.open || quiet() || result.from !== from ||
          result.to !== game.me() || result.state !== "pending") return;
      pending = { ...result, name: sender.name, peer: from, until: now() + result.remaining };
      showBanner(pending);
      if (!pending.want && window.kafPetVisible?.()) {
        window.kafmondeApp.petEvent("gift", { id: pending.id, name: pending.name, item: product(pending.item), ms: result.remaining });
      }
    } catch {}
  }

  function build(config) {
    game = config;
    const bag = $("#mondeBag");
    const list = $("#mondeBagList");
    const more = button("•••", () => toggle(!manage), "trade-more");
    more.title = "Donner, échanger ou jeter";
    more.setAttribute("aria-label", more.title);
    $("#mondeBagClose").before(more);
    function toggle(on) {
      manage = on;
      more.setAttribute("aria-pressed", String(on));
      bag.classList.toggle("managing", on);
    }
    toggle(false);
    new MutationObserver(() => { if (bag.hidden) toggle(false); }).observe(bag, { attributes: true, attributeFilter: ["hidden"] });
    const select = event => {
      const b = event.target.closest("[data-product]");
      if (!b) return;
      event.preventDefault();
      event.stopPropagation();
      toggle(false);
      options(b.dataset.product);
    };
    list.addEventListener("contextmenu", select);
    list.addEventListener("click", event => {
      const cross = event.target.closest("[data-discard]");
      if (cross) {
        event.stopPropagation();
        toggle(false);
        discard(cross.dataset.discard, true);
      } else if (manage) select(event);
    }, true);
    modal.addEventListener("cancel", e => { if (working) e.preventDefault(); });
    modal.addEventListener("keydown", e => e.stopPropagation());
    modal.addEventListener("click", e => { if (!working && e.target === modal) modal.close(); });
    $("#monde").append(banner, modal);
    setInterval(tick, 1000);
  }
  window.WorldTrades = { build, receive, review(id) {
    if (pending && !pending.mine && pending.id === id) review(pending);
  } };
})();
