/* Ce qu'apporte l'APK Android 2.1.0 : widget, raccourcis d'icône, « Partager vers Immigré », icône de Noël, vibrations fines.
   Dans un navigateur ou une APK plus ancienne, seul ?launch=… reste actif et le reste ne fait rien. */
(() => {
  "use strict";

  const capacitor = window.Capacitor;
  const available = Boolean(capacitor?.isNativePlatform?.() && capacitor.getPlatform?.() === "android" && capacitor.isPluginAvailable?.("ImmigreDevice"));
  const device = available ? capacitor.Plugins?.ImmigreDevice : null;
  const kit = () => window.ImmigreSocialKit;
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const emit = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }));

  async function until(check, limit = 12_000) {
    const end = Date.now() + limit;
    while (Date.now() < end) {
      const value = check();
      if (value) return value;
      await wait(120);
    }
    return null;
  }

  if (device) window.ImmigreNative = { haptic: (kind) => device.haptic({ kind }) };

  // ---------- Raccourcis, widget et liens ----------
  const ACTIONS = {
    async kafmusique() {
      const ready = await until(() => window.ImmigreHub?.dailyKafmusics?.(1).length);
      if (ready) emit("immigre:play-daily-kafmusic");
      else kit()?.toast?.("La Kafmusique du jour n'a pas pu être chargée.", "error");
    },
    async kafmonde() {
      // L'accès dépend du compte : le module répond une fois la session connue.
      await until(() => kit()?.user?.(), 6000);
      if (!window.ImmigreKafmonde?.isOpen?.()) window.ImmigreKafmonde?.open?.();
    },
    async post() { if (await member()) emit("immigre:open-compose"); },
    async kapsule() {
      if (!await member()) return;
      kit().go("feed");
      const button = await until(() => document.querySelector("[data-kapsule-create]"), 5000);
      button?.click();
    },
  };

  // Connecté ? On laisse le temps à la session de répondre, puis on propose la connexion.
  async function member() {
    const user = await until(() => kit()?.user?.(), 6000);
    if (!user) kit()?.openAuth?.("login");
    return user;
  }

  function closeWindows() {
    if (window.ImmigreKafmonde?.isOpen?.()) window.ImmigreKafmonde.close();
    window.ImmigreKapsules?.close?.();
    document.querySelector("#appPostDetail:not([hidden]) [data-app-post-detail-close]")?.click();
  }

  async function openPath(path) {
    const url = new URL(path, location.origin);
    if (url.origin !== location.origin || !url.pathname.startsWith("/social-app/")) return;
    const params = url.searchParams;
    const action = params.get("launch");
    if (action !== "kafmonde") closeWindows();
    if (action) return ACTIONS[action]?.();
    if (params.get("post")) return emit("immigre:open-post", { postId: params.get("post"), commentId: params.get("comment") || "" });
    const view = params.get("view");
    // Un profil précis, une page d'aide… : la page sait déjà les ouvrir à son chargement.
    if ([...params.keys()].some((key) => key !== "view")) { location.href = url.href; return; }
    kit()?.go?.(view || "home");
  }

  // ---------- Partage reçu ----------
  let sharing = false;
  async function readFile(info, index) {
    const parts = [];
    for (let offset = 0, done = false; !done;) {
      const chunk = await device.readShared({ index, offset });
      const binary = atob(chunk.data);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
      parts.push(bytes);
      offset = chunk.next;
      done = chunk.done;
    }
    return new File(parts, info.name || `partage-${index + 1}`, { type: info.type });
  }

  async function receiveShare(share) {
    if (sharing) return;
    sharing = true;
    try {
      closeWindows();
      if (!await until(() => kit()?.user?.(), 6000)) {
        kit()?.openAuth?.("login");
        kit()?.toast?.("Connecte-toi : ton partage t'attend.");
        // Le partage est gardé tant que la page reste ouverte.
        if (!await until(() => kit()?.user?.(), 300_000)) return;
      }
      emit("immigre:open-compose");
      const body = document.getElementById("appComposeBody");
      if (!await until(() => !document.getElementById("appComposeSheet")?.hidden, 4000)) return;
      await wait(150);
      if (share.text && !body.value.includes(share.text)) {
        const text = [body.value.trim(), share.text].filter(Boolean).join("\n").slice(0, body.maxLength > 0 ? body.maxLength : 700);
        body.value = text;
        body.dispatchEvent(new Event("input", { bubbles: true }));
      }
      if (share.files?.length) {
        kit()?.toast?.(share.files.length > 1 ? "Tes fichiers arrivent…" : "Ton fichier arrive…");
        const transfer = new DataTransfer();
        for (let index = 0; index < share.files.length; index += 1) transfer.items.add(await readFile(share.files[index], index));
        const input = document.getElementById("appMediaInput");
        input.files = transfer.files;
        input.dispatchEvent(new Event("change", { bubbles: true }));
      }
      if (share.refused) kit()?.toast?.("Un fichier n'a pas pu être repris : 4 photos ou vidéos, 50 Mo chacune au maximum.", "error");
    } catch {
      kit()?.toast?.("Le partage n'a pas pu être repris.", "error");
    } finally {
      sharing = false;
    }
  }

  async function takeLaunch() {
    const launch = await device.takeLaunch().catch(() => null);
    if (launch?.url) await openPath(launch.url);
    if (launch?.share) await receiveShare(launch.share);
  }

  // ---------- Widget ----------
  let widgetTimer = 0;
  let sent = "";
  function feedWidget() {
    clearTimeout(widgetTimer);
    widgetTimer = setTimeout(() => {
      const tracks = window.ImmigreHub?.dailyKafmusics?.(14) || [];
      if (!tracks.length) return;
      const user = kit()?.user?.();
      const summary = user ? window.ImmigreV2Polish?.daySummary?.() : null;
      if (user && !summary) return;   // connecté mais pas encore chargé : on garde l'affichage précédent
      const data = { day: tracks[0].day, tracks, member: Boolean(summary), ...(summary || {}) };
      const text = JSON.stringify(data);
      if (text === sent) return;
      sent = text;
      device.setWidget(data).catch(() => { sent = ""; });
    }, 1500);
  }

  // ---------- Réglages > Apparence ----------
  async function setupSettings() {
    const card = document.querySelector('[data-settings-panel="appearance"] .app-settings-card');
    const state = await device.getState().catch(() => null);
    if (!card || !state) return;
    if (state.canPinWidget) {
      const row = document.createElement("div");
      row.className = "app-settings-row";
      row.innerHTML = '<span><strong>Widget</strong><small>La Kafmusique du jour, tes KP et tes missions sur l’écran d’accueil.</small></span><button type="button" class="app-button app-button-small">Ajouter</button>';
      row.querySelector("button").addEventListener("click", () => {
        device.pinWidget().then((result) => { if (!result.asked) kit()?.toast?.("Ajoute-le depuis l'écran d'accueil : appui long, puis Widgets."); }).catch(() => {});
      });
      card.append(row);
    }
    if (state.noelSeason) {
      const row = document.createElement("label");
      row.className = "app-settings-row app-settings-toggle";
      row.innerHTML = '<span><strong>Icône de Noël</strong><small>Elle change quand tu quittes l’app et redevient normale après le 6 janvier.</small></span><input type="checkbox" /><i aria-hidden="true"></i>';
      const input = row.querySelector("input");
      input.checked = state.noelIcon;
      input.addEventListener("change", () => {
        device.setIcon({ noel: input.checked }).then(() => kit()?.toast?.("C'est noté : l'icône change quand tu quittes l'app.")).catch(() => { input.checked = !input.checked; });
      });
      card.append(row);
    }
  }

  // ---------- Démarrage ----------
  async function start() {
    const params = new URLSearchParams(location.search);
    const action = params.get("launch");
    if (action && ACTIONS[action]) {
      // Retirée de l'adresse : un rechargement ne doit pas relancer la musique ou rouvrir le composeur.
      params.delete("launch");
      history.replaceState(history.state, "", `${location.pathname}${params.size ? `?${params}` : ""}${location.hash}`);
      void ACTIONS[action]();
    }
    if (!device) return;
    device.addListener("launch", () => { void takeLaunch(); });
    void takeLaunch();
    for (const name of ["immigre:missions-rendered", "immigre:catalog-cache", "immigre:authchange", "immigre:viewchange"]) window.addEventListener(name, feedWidget);
    document.addEventListener("visibilitychange", feedWidget);
    feedWidget();
    void setupSettings();
  }

  if (document.readyState === "complete") void start();
  else window.addEventListener("load", () => { void start(); }, { once: true });
})();
