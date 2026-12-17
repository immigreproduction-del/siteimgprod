/* La même carte, le même tchat et la même session, dans les deux tailles. */
(() => {
  const app = window.kafmondeApp;
  if (!app?.mini || !document.documentElement.classList.contains("kafapp")) return;
  const $ = s => document.querySelector(s);
  const html = document.documentElement;
  const root = $("#monde");
  const controls = document.createElement("section");
  controls.className = "desktop-settings";
  controls.innerHTML = `
    <p class="monde-sound-head">Fenêtre et bureau</p>
    <button type="button" class="mini-launch"><span>Mini-Kafmonde</span><kbd></kbd></button>
    <label class="mini-strength">Opacité <input type="range" min="45" max="100" step="5"><output></output></label>
    <label class="app-pet-row"><input type="checkbox">Lancer le personnage sur le bureau à l’ouverture de session</label>
    <details><summary>Application et dépannage</summary>
      <button type="button" data-do="check">Vérifier les mises à jour</button>
      <button type="button" data-do="report">Exporter le diagnostic</button>
      <button type="button" data-do="repair">Réparer le cache</button>
      <small role="status"></small>
    </details>`;
  $("#mondeSound").append(controls);
  const strip = document.createElement("div");
  strip.className = "mini-controls";
  strip.innerHTML = `<span aria-hidden="true">⠿</span><strong></strong>
    <button type="button" title="Revenir au jeu" aria-label="Revenir au jeu">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10V4h6M14 4h6v6M20 14v6h-6M10 20H4v-6"/></svg></button>`;
  root.append(strip);
  $(".mini-launch kbd").textContent = html.classList.contains("kafapp-mac") ? "⌘ ⇧ M" : "Ctrl ⇧ M";
  const alpha = $(".mini-strength input"), output = $(".mini-strength output");
  const boot = $(".desktop-settings input[type=checkbox]");
  const closePanel = () => { if (!$("#mondeSound").hidden) $("#mondeSoundOpen").click(); };
  let small = false, change;
  function show(state) {
    if (!state) return;
    if (small !== state.mini) {
      if (state.mini) document.activeElement?.blur();
      small = state.mini;
      if (small) closePanel();
      html.classList.toggle("kaf-mini", small);
      window.dispatchEvent(new Event("resize"));
    }
    if (!alpha.matches(":active")) alpha.value = Math.round(state.opacity * 100);
    output.textContent = alpha.value + " %";
    boot.disabled = !state.installed;
    boot.checked = state.startup;
  }
  app.state().then(show);
  app.onState(show);
  $(".mini-launch").onclick = () => app.mini(true).then(show);
  $(".mini-controls button").onclick = () => app.mini(false).then(show);
  root.addEventListener("dblclick", event => {
    if (!small || event.target.closest("button, input, form, .monde-history")) return;
    app.mini(false).then(show);
  });
  alpha.oninput = () => {
    output.textContent = alpha.value + " %";
    clearTimeout(change);
    change = setTimeout(() => app.desktop("opacity", Number(alpha.value) / 100), 120);
  };
  boot.onchange = async () => {
    const wanted = boot.checked;
    const state = await app.desktop("startup", wanted);
    show(await app.state());
    if (state?.startup !== wanted) window.WorldAmis?.flash("Vérifie les réglages de démarrage de ton ordinateur.");
  };
  for (const button of controls.querySelectorAll("[data-do]")) button.onclick = async () => {
    const line = controls.querySelector("small");
    button.disabled = true;
    line.textContent = "Un instant…";
    try { line.textContent = await app.desktop(button.dataset.do) || ""; }
    catch { line.textContent = "Action indisponible pour le moment."; }
    finally { button.disabled = false; }
  };
  // Afficher le jeu en grand pour une action qui demande de lire ou de confirmer.
  const expand = new MutationObserver(records => {
    if (small && records.some(({target}) => target.matches(".monde-panel,.trade-banner") && !target.hidden)) app.mini(false).then(show);
  });
  expand.observe(root, {attributes:true, subtree:true, attributeFilter:["hidden"]});
  let unread = 0, avatar = "", nextAvatar = true;
  function profile() {
    const needs = window.WorldNeeds?.state;
    const name = $(".head-name")?.textContent;
    if (!needs || !name) return;
    if (name !== profile.name) { profile.name = name; nextAvatar = true; }
    if (nextAvatar) {
      const canvas = $("#mondeMe canvas");
      if (canvas) {
        try {
          const image = document.createElement("canvas");
          image.width = image.height = 48;
          image.getContext("2d").drawImage(canvas, 0, 0, 48, 48);
          avatar = image.toDataURL();
          nextAvatar = false;
        } catch {}
      }
    }
    const online = window.WorldAmis?.friends?.()?.filter(p => p.map).length || 0;
    app.profile({ name, food: Math.round(needs.food), thirst: Math.round(needs.thirst), online, unread,
      quiet: window.kafappDnd?.get(), avatar, fps: window.kafRate?.(), ping: window.kafPing });
    avatar = "";
    $(".mini-controls strong").textContent = $("#mondeMapName")?.textContent || "Kafmonde";
  }
  for (const event of ["monde:look","monde:repaint"]) window.addEventListener(event, () => { nextAvatar = true; });
  window.addEventListener("focus", () => { unread = 0; profile(); });
  window.kafClearUnread = () => { unread = 0; profile(); };
  const letters = new Map();
  window.kafLetter = person => {
    if (window.kafappDnd?.get() || (document.hasFocus() && !document.hidden)) return;
    const key = crypto.randomUUID();
    letters.set(key, { id: person.id, name: person.name });
    if (letters.size > 12) letters.delete(letters.keys().next().value);
    unread++;
    profile();
    app.petEvent("letter", { key, name: person.name, text: person.text });
  };
  app.onPetAsk((type, data) => {
    if (type !== "reply") return;
    const who = letters.get(data.key);
    const text = String(data.text || "").trim().slice(0, 140);
    const ok = !!(who && text && window.WorldAmis?.reply(who, text));
    if (ok) { letters.delete(data.key); unread = Math.max(0, unread - 1); profile(); }
    app.petEvent("replied", { ok, key: data.key });
  });
  app.onOpen(tag => {
    if (tag === "quiet") { window.kafappDnd.set(!window.kafappDnd.get()); profile(); }
    if (tag === "settings" && $("#mondeSound").hidden) $("#mondeSoundOpen").click();
    if (tag === "inbox" && $("#mondeHistory").hidden) $("#mondeLogOpen").click();
  });
  setInterval(profile, 3000);
  profile();
})();
