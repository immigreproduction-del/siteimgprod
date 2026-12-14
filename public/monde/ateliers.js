/* Les fenêtres du bureau habillent les commandes existantes du Kafmonde. */
(() => {
  "use strict";

  const html = document.documentElement;
  if (!html.classList.contains("kafapp")) return;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root) => [...root.querySelectorAll(selector)];
  const el = (tag, className = "", content = "") => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = content;
    return node;
  };
  const button = (label, className = "monde-button") => {
    const node = el("button", className, label);
    node.type = "button";
    return node;
  };
  const watch = (node, options, sync) => new MutationObserver(sync).observe(node, options);
  const fold = (text) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

  function whenThere(root, selector, ready) {
    const node = $(selector, root);
    if (node) { ready(node); return; }
    const observer = new MutationObserver(() => {
      const current = $(selector, root);
      if (!current) return;
      observer.disconnect();
      ready(current);
    });
    observer.observe(root, { childList: true, subtree: true });
  }

  function bag() {
    const panel = $("#mondeBag");
    const food = $("#mondeBagList");
    const contents = el("div", "at-bag-contents");
    const pocket = (label, type, list) => {
      const box = el("section", `at-pocket at-pocket-${type}`);
      box.append(el("h3", "", label), ...list);
      contents.append(box);
      return box;
    };
    const hero = el("div", "at-bag-cover");
    hero.setAttribute("aria-hidden", "true");
    hero.append(el("i", "at-bag-handle"), el("i", "at-bag-top"), el("i", "at-bag-buckle"));
    food.before(hero, contents);
    const drinks = el("ul", "monde-bar-menu");
    drinks.id = "atBagDrinks";
    const foodBox = pocket("À manger", "food", [food, el("p", "at-pocket-empty", "Aucun aliment")]);
    const drinkBox = pocket("À boire", "drinks", [drinks, el("p", "at-pocket-empty", "Aucune boisson")]);
    pocket("Équipement", "gear", ["#mondeBagWear", "#mondeBagUfo", "#mondeBagSlice"].map((id) => $(id)));
    const fit = () => {
      foodBox.classList.toggle("at-empty", !food.childElementCount);
      drinkBox.classList.toggle("at-empty", !drinks.childElementCount);
    };
    watch(food, { childList: true }, fit);
    watch(drinks, { childList: true }, fit);
    fit();
    if (!panel.hidden) window.WorldInventory?.openBag();
  }

  function friends() {
    const body = $("#mondeFriendsBody");
    const toolbar = el("div", "at-friend-tools");
    const search = el("input");
    search.type = "search";
    search.placeholder = "Rechercher un pseudo";
    search.setAttribute("aria-label", "Rechercher dans les amis");
    toolbar.append(search);
    body.before(toolbar);
    const empty = el("p", "at-friends-empty", "Aucun ami ou aucune demande ne correspond.");
    empty.setAttribute("role", "status");
    empty.hidden = true;
    body.after(empty);
    const filter = () => {
      const query = fold(search.value.trim());
      let found = false;
      for (const section of $$(":scope > section", body)) {
        let visible = false;
        for (const row of $$(".monde-friend", section)) {
          row.hidden = !fold($(".monde-friend-text strong", row).textContent).includes(query);
          visible ||= !row.hidden;
        }
        section.hidden = !visible;
        found ||= visible;
      }
      empty.hidden = !query || found;
    };
    search.addEventListener("input", filter);
    watch(body, { childList: true }, filter);
  }

  function settings() {
    const panel = $("#mondeSound");
    const grip = $(".km-grip", panel);
    if (!grip) return;
    const rail = el("div", "at-console-rail");
    rail.setAttribute("role", "tablist");
    rail.setAttribute("aria-label", "Catégories de réglages");
    grip.after(rail);

    const consoles = new Map();
    for (const [id, label] of [["audio", "Son"], ["display", "Image"], ["controls", "Commandes"], ["desktop", "Bureau"]]) {
      const tab = button(label, "at-console-tab");
      tab.id = `at-tab-${id}`;
      tab.setAttribute("role", "tab");
      const page = el("section", "at-console-page");
      page.id = `at-console-${id}`;
      page.setAttribute("role", "tabpanel");
      page.setAttribute("aria-labelledby", tab.id);
      page.tabIndex = 0;
      tab.setAttribute("aria-controls", page.id);
      rail.append(tab);
      panel.append(page);
      consoles.set(id, { tab, page });
    }

    // On déplace les contrôles d'origine, avec leurs valeurs, écouteurs et libellés accessibles.
    let category = "audio";
    for (const child of [...panel.children]) {
      if (child === rail || child === grip || child.matches(".monde-close, .at-console-page")) continue;
      if (child.matches(".monde-sound-head") && child.textContent === "Affichage") category = "display";
      const unlabeledToggle = child.matches(".monde-sound-row:not([for]):has(input)");
      const target = child.textContent.trim() === "Météo du monde" || child.matches(".km-display, .app-accessibility, .app-hz") ? "display"
        : child.matches(".app-dnd, .app-pet:not(.app-accessibility)") || (unlabeledToggle && child.textContent.trim() !== "Bruits de pas") ? "desktop"
          : child.matches(".app-keys-row") ? "controls" : category;
      consoles.get(target).page.append(child);
    }
    const audio = consoles.get("audio").page;
    const mixes = $$('input[id^="mixKaf"]', audio);
    if (mixes.length) {
      const box = el("details", "at-console-mix");
      const rows = el("div", "at-console-mix-rows");
      box.append(el("summary", "", "Mixage détaillé"), rows);
      mixes[0].previousElementSibling.before(box);
      for (const mix of mixes) rows.append($(`label[for="${mix.id}"]`, audio), mix);
    }
    const audioHead = $(":scope > h3", audio);
    if (audioHead) audioHead.classList.add("at-sr");
    const displayHead = $(":scope > h3", consoles.get("display").page);
    if (displayHead) displayHead.classList.add("at-sr");
    $(".app-accessibility .monde-sound-head", panel)?.classList.add("at-sr");

    const select = (name, focus) => {
      for (const [id, { tab, page }] of consoles) {
        const selected = id === name;
        tab.setAttribute("aria-selected", String(selected));
        tab.tabIndex = selected ? 0 : -1;
        page.hidden = !selected;
        if (selected && focus) tab.focus();
      }
      panel.scrollTop = 0;
    };
    const order = [...consoles.keys()];
    for (const [id, { tab }] of consoles) {
      tab.addEventListener("click", () => select(id));
      tab.addEventListener("keydown", (event) => {
        const index = order.indexOf(id);
        const next = ({ ArrowLeft: (index + order.length - 1) % order.length, ArrowRight: (index + 1) % order.length, Home: 0, End: order.length - 1 })[event.key];
        if (next === undefined) return;
        event.preventDefault();
        event.stopPropagation();
        select(order[next], true);
      });
    }
    select("audio");
  }

  function profile() {
    const header = $(".monde-profile-head");
    const canvas = el("canvas", "at-id-face");
    canvas.width = canvas.height = 192;
    canvas.setAttribute("aria-hidden", "true");
    const name = el("strong", "at-id-name");
    const details = el("div");
    const head = $("#mondeProfileTitle");
    details.append(name, head);
    header.replaceChildren(canvas, details);
    const sync = () => {
      if ($("#mondeProfile").hidden) return;
      const nick = $(".km-name")?.textContent.trim();
      name.textContent = nick || "Mon identité";
      window.WorldLook?.portrait?.(canvas, 0);
    };
    watch($("#mondeProfile"), { attributes: true, attributeFilter: ["hidden"] }, sync);
    const nick = $(".km-name");
    if (nick) watch(nick, { childList: true }, sync);
    window.addEventListener("monde:look", sync);
  }

  function fitting() {
    const panel = $("#mondeLook");
    const tabs = $(".monde-look-tabs", panel);
    if (!tabs) return;
    const preview = $("#mondeLookPreview");
    const mirror = el("div", "at-mirror");
    preview.before(mirror);
    mirror.append(preview);

    const rack = el("div", "monde-look-page at-wardrobe");
    rack.dataset.page = "Vitrine";
    rack.id = "at-vitrine";
    rack.hidden = true;
    rack.tabIndex = 0;
    rack.setAttribute("role", "tabpanel");
    const tab = button("Vitrine", "at-wardrobe-tab");
    tab.id = "at-vitrine-tab";
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-selected", "false");
    tab.setAttribute("aria-controls", rack.id);
    rack.setAttribute("aria-labelledby", tab.id);
    tabs.prepend(tab);
    tabs.after(rack);
    const status = el("p", "at-wardrobe-status", "Choisis une pièce pour l’essayer.");
    status.setAttribute("role", "status");
    const display = el("div", "at-wardrobe-items");
    rack.append(display, status);
    const choices = [
      ["Chapeaux", "h", "hats"],
      ["Accessoires", "a", "accessories"],
      ["Bonnets d’hiver", "wh", "winter-hats"],
      ["Cols d’hiver", "ws", "winter-necks"],
    ].map(([label, key, kind]) => {
      const source = $$(`button[data-look="${key}"]`, panel).filter((item) => Number(item.dataset.value) !== 0);
      const row = el("section", "at-wardrobe-shelf");
      row.dataset.kind = kind;
      const heading = el("h3", "", label);
      row.append(heading);
      const items = source.map((original) => {
        const piece = button("");
        const icon = el("span", "at-wardrobe-icon", original.textContent.trim());
        icon.setAttribute("aria-hidden", "true");
        const name = el("span", "at-wardrobe-piece");
        piece.append(icon, name);
        piece.addEventListener("click", () => {
          original.click();
          status.textContent = `${original.title} · en cours d’essai.`;
          refresh();
        });
        row.append(piece);
        return { original, piece, name };
      });
      display.append(row);
      return { row, items, winter: kind.startsWith("winter") };
    });
    function refresh() {
      const winter = window.WorldFete?.season() === "noel";
      const query = fold($(".km-filter", panel).value.trim());
      const favorites = $(".km-only", panel).getAttribute("aria-pressed") === "true";
      let visible = false;
      for (const { row, items, winter: seasonal } of choices) {
        row.hidden = seasonal && !winter;
        for (const { original, piece, name } of items) {
          name.textContent = original.title;
          piece.hidden = original.hidden || (favorites && !original.classList.contains("km-kept")) || !fold(original.title).includes(query);
          piece.disabled = original.disabled;
          piece.setAttribute("aria-pressed", original.getAttribute("aria-pressed") || "false");
        }
        row.hidden ||= items.every(({ piece }) => piece.hidden);
        visible ||= !row.hidden;
      }
      if (rack.hidden) return;
      panel.classList.remove("km-no-items");
      if (!visible) status.textContent = "Aucun article dans cette sélection.";
      else if (status.textContent === "Aucun article dans cette sélection.") status.textContent = "Choisis une pièce pour l’essayer.";
    }
    tab.addEventListener("click", () => {
      for (const other of tabs.children) other.setAttribute("aria-selected", String(other === tab));
      for (const page of $$(".monde-look-page", panel)) page.hidden = page !== rack;
    });
    const queueRefresh = () => { if (!rack.hidden) queueMicrotask(refresh); };
    panel.addEventListener("click", queueRefresh);
    panel.addEventListener("input", queueRefresh);
    window.addEventListener("monde:habits", queueRefresh);
    watch(panel, { attributes: true, attributeFilter: ["hidden"] }, () => {
      if (!panel.hidden) status.textContent = "Choisis une pièce pour l’essayer.";
      queueRefresh();
    });
  }

  function playerCard() {
    for (const [id, name, rule, icon] of [
      ["#mondeCardMorpion", "Morpion", "Trois en ligne", "at-morpion"],
      ["#mondeCardChifoumi", "Chifoumi", "Deux manches gagnantes", "at-chifoumi"],
    ]) {
      const node = $(id);
      const picture = el("span", `at-challenge-art ${icon}`);
      picture.setAttribute("aria-hidden", "true");
      const label = el("span", "at-challenge-label", name);
      node.replaceChildren(picture, label, el("small", "", rule));
    }
  }

  function chat(frame) {
    const grip = $(".echanges-entete", frame);
    frame.classList.add("at-chat-window");
    grip.classList.add("at-chat-grip");
    const key = "kaf-ui-position-tchat";
    let saved;
    try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
    let drag;
    const place = (left, top) => {
      frame.style.left = `${Math.max(4, Math.min(innerWidth - frame.offsetWidth - 4, left))}px`;
      frame.style.top = `${Math.max(4, Math.min(innerHeight - frame.offsetHeight - 4, top))}px`;
      frame.style.bottom = "auto";
    };
    const restore = () => {
      if (!frame.hidden && Number.isFinite(saved?.left) && Number.isFinite(saved?.top)) place(saved.left, saved.top);
    };
    grip.title = "Déplacer · Double-clic pour réinitialiser";
    grip.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || event.target.closest("button, select")) return;
      const rect = frame.getBoundingClientRect();
      drag = [event.clientX - rect.x, event.clientY - rect.y];
      grip.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    grip.addEventListener("pointermove", (event) => { if (drag) place(event.clientX - drag[0], event.clientY - drag[1]); });
    grip.addEventListener("lostpointercapture", () => {
      if (!drag) return;
      drag = null;
      const { left, top } = frame.getBoundingClientRect();
      saved = { left, top };
      try { localStorage.setItem(key, JSON.stringify(saved)); } catch {}
    });
    const reset = () => {
      saved = null;
      frame.removeAttribute("style");
      try { localStorage.removeItem(key); } catch {}
    };
    grip.addEventListener("dblclick", (event) => { if (!event.target.closest("button, select")) reset(); });
    $(".km-display button")?.addEventListener("click", reset);
    window.addEventListener("resize", restore);
    watch(frame, { attributes: true, attributeFilter: ["hidden"] }, restore);
    restore();
  }

  function start() {
    bag();
    friends();
    settings();
    profile();
    whenThere($("#mondeLook"), ".km-look-tools", fitting);
    playerCard();
    whenThere($("#monde"), "#kafEchanges", chat);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(start), { once: true });
  else setTimeout(start);
})();
