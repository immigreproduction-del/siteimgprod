/* Kafmonde — ce qui me suit d'un appareil à l'autre : mon apparence, mon sac, ma faim et ma soif, l'endroit où
   j'étais, mes bonbons et chocolats de saison. Chaque module garde toujours sa part dans ce navigateur
   (localStorage) ; ici, on la recopie sur mon compte (/api/monde-save) toutes les 30 s si elle a changé, et en
   partant. En arrivant (app.js attend sync() avant de lire quoi que ce soit), la copie du compte remplace celle
   de l'appareil si elle est plus récente : sur un autre PC, on retrouve son perso. Sans compte, rien ne part. */
(() => {
  "use strict";

  const KEEP = /^(monde-look|monde-look-auto|monde-compagnon|monde-compagnon-choix|monde-place|monde-besoins-\S+|monde-sac-\S+|kafmonde-(bonbons|chocolats)-\d{4}|kafmonde-missions:\S{1,200})$/;
  const AT_KEY = "monde-compte-at";   // quand cet appareil a changé (ou repris) la sauvegarde pour la dernière fois
  const EVERY = 30_000;
  const ENDPOINT = "/api/monde-save";
  // Le sac tel que le compte le connaît : ce qui a changé ici depuis (un achat, un goûter) se retrouve en comparant.
  const BASE = "kafmonde-base-sac-";
  let linked = false;
  let sent = "";
  let userId = "";
  let merging = false;

  const get = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
  const set = (key, value) => { try { localStorage.setItem(key, value); } catch {} };
  function snapshot() {
    const data = {};
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (KEEP.test(key)) data[key] = localStorage.getItem(key);
      }
    } catch {}
    return data;
  }

  const read = (text) => { try { const value = JSON.parse(text || "{}"); return value && typeof value === "object" && !Array.isArray(value) ? value : {}; } catch { return {}; } };

  // Un autre appareil a changé le sac (un échange) : on garde le sien, plus ce qu'on a gagné ou consommé ici entre-temps.
  // Six par produit, vingt en tout, comme dans inventaire.js.
  function mergeBag(remote, local, base) {
    const bag = {};
    for (const id of new Set([...Object.keys(remote), ...Object.keys(local), ...Object.keys(base)])) {
      const n = Math.max(0, Math.min(6, (remote[id] || 0) + (local[id] || 0) - (base[id] || 0)));
      if (n) bag[id] = n;
    }
    let extra = Object.values(bag).reduce((sum, n) => sum + n, 0) - 20;
    for (const id of Object.keys(bag)) {
      while (extra > 0 && bag[id] > (remote[id] || 0)) { bag[id] -= 1; extra -= 1; }
      if (!bag[id]) delete bag[id];
    }
    return bag;
  }

  // Un échange est entré dans le sac d'ici : le compte l'a déjà, ce n'est pas un changement à lui renvoyer.
  function traded(out, incoming) {
    if (!userId || get(BASE + userId) === null) return;
    const base = read(get(BASE + userId));
    if (out && !(--base[out] > 0)) delete base[out];
    if (incoming) base[incoming] = (base[incoming] || 0) + 1;
    set(BASE + userId, JSON.stringify(base));
  }

  function takeBag(save) {
    const key = "monde-sac-" + userId;
    const rev = "monde-sac-rev-" + userId;
    if (!save.data?.[rev] || save.data[rev] === get(rev)) return;
    const remote = read(save.data[key]);
    const base = get(BASE + userId);
    set(key, JSON.stringify(base === null ? remote : mergeBag(remote, read(get(key)), read(base))));
    set(rev, save.data[rev]);
    set(BASE + userId, JSON.stringify(remote));
    window.WorldInventory?.reload?.();
  }

  // Les missions du jour avancent sur les deux appareils : on garde le plus avancé de chaque compteur.
  function mergeMissions(remote, local) {
    const a = read(remote);
    const b = read(local);
    const p = { ...(a.p || {}) };
    for (const [id, n] of Object.entries(b.p || {})) p[id] = Math.max(Number(p[id]) || 0, Number(n) || 0);
    return JSON.stringify({ p, maps: [...new Set([...(Array.isArray(a.maps) ? a.maps : []), ...(Array.isArray(b.maps) ? b.maps : [])])] });
  }

  // La copie du compte, posée sur cet appareil. Un appareil qui n'a jamais été relié garde son apparence choisie
  // si le compte n'a qu'une apparence tirée au hasard (l'autre appareil n'avait encore rien choisi).
  function adopt(save) {
    const data = save.data || {};
    const fresh = !(Number(get(AT_KEY)) > 0);
    const keepMine = fresh && data["monde-look-auto"] && get("monde-look") && !get("monde-look-auto");
    for (const [key, value] of Object.entries(data)) {
      if (!KEEP.test(key) || typeof value !== "string") continue;
      if (keepMine && (key === "monde-look" || key === "monde-look-auto")) continue;
      // Le sac a ses propres règles quand un échange est passé par là (takeBag).
      if (key === "monde-sac-" + userId || key === "monde-sac-rev-" + userId) {
        const rev = "monde-sac-rev-" + userId;
        if (data[rev] && data[rev] !== get(rev)) continue;
      }
      set(key, key.startsWith("kafmonde-missions:") ? mergeMissions(value, get(key)) : value);
      if (key === "monde-sac-" + userId) set(BASE + userId, value);
    }
    // L'apparence du compte a été choisie : celle d'ici n'est plus « au hasard ».
    if (!keepMine && !("monde-look-auto" in data)) { try { localStorage.removeItem("monde-look-auto"); } catch {} }
    set(AT_KEY, String(save.at));
  }

  // Refusée (409) : le compte a une copie plus récente. On la relit, on y ajoute ce qui a changé ici, et on renvoie.
  async function reconcile() {
    if (merging) return false;
    merging = true;
    try {
      const response = await fetch(ENDPOINT, { credentials: "same-origin", headers: { Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(8000) });
      if (!response.ok) return false;
      const save = await response.json();
      if (String(save.userId) !== userId) return false;
      takeBag(save);
      // L'horloge de l'autre appareil avance peut-être : on repart juste après elle.
      set(AT_KEY, String(Math.max(Date.now(), Number(save.at) + 1 || 0)));
      return await push(false, true);
    } catch { return false; } finally { merging = false; }
  }

  async function push(leaving = false, force = false) {
    if (!linked) return;
    const data = snapshot();
    const text = JSON.stringify(data);
    if (!force && text === sent) return;
    sent = text;
    const at = Math.max(Date.now(), merging ? Number(get(AT_KEY)) || 0 : 0);
    set(AT_KEY, String(at));
    const body = JSON.stringify({ at, data });
    if (leaving && navigator.sendBeacon?.(ENDPOINT, new Blob([body], { type: "application/json" }))) return;
    try {
      const response = await fetch(ENDPOINT, { method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" }, body, keepalive: leaving,
        ...(!leaving && { signal: AbortSignal.timeout(8000) }) });
      if (response.ok) {
        if (userId) set(BASE + userId, data["monde-sac-" + userId] || "{}");
        return true;
      }
      if (sent === text) sent = "";
      if (response.status === 409 && !leaving) return await reconcile();
    } catch {}
    if (sent === text) sent = "";
    return false;
  }

  // En arrivant : au plus 2,5 s d'attente, puis on joue avec ce qu'on a.
  async function sync() {
    try {
      const stop = new AbortController();
      const timer = setTimeout(() => stop.abort(), 2500);
      const response = await fetch(ENDPOINT, { credentials: "same-origin", headers: { Accept: "application/json" }, signal: stop.signal });
      clearTimeout(timer);
      if (!response.ok) return;
      const save = await response.json();
      linked = true;
      userId = String(save.userId || "");
      if (save.data && save.at > (Number(get(AT_KEY)) || 0)) {
        adopt(save);
        // Ce qui ne vient que de cet appareil (ou l'apparence qu'il garde) repart aussitôt vers le compte.
        const merged = snapshot();
        if (Object.keys(merged).every((key) => merged[key] === save.data[key])) sent = JSON.stringify(merged);
      }
      // Un échange a pu aboutir pendant une déconnexion, même si l'horloge locale est en avance.
      takeBag(save);
      push();
      setInterval(() => push(), EVERY);
      addEventListener("pagehide", () => push(true));
      document.addEventListener("visibilitychange", () => { if (document.hidden) push(true); });
    } catch {}
  }

  window.WorldCompte = { sync, push, traded };
})();
