/* Kafmonde — ce qui me suit d'un appareil à l'autre : mon apparence, mon sac, ma faim et ma soif, l'endroit où
   j'étais, mes bonbons et chocolats de saison. Chaque module garde toujours sa part dans ce navigateur
   (localStorage) ; ici, on la recopie sur mon compte (/api/monde-save) toutes les 30 s si elle a changé, et en
   partant. En arrivant (app.js attend sync() avant de lire quoi que ce soit), la copie du compte remplace celle
   de l'appareil si elle est plus récente : sur un autre PC, on retrouve son perso. Sans compte, rien ne part. */
(() => {
  "use strict";

  const KEEP = /^(monde-look|monde-look-auto|monde-place|monde-besoins-\S+|monde-sac-\S+|kafmonde-(bonbons|chocolats)-\d{4})$/;
  const AT_KEY = "monde-compte-at";   // quand cet appareil a changé (ou repris) la sauvegarde pour la dernière fois
  const EVERY = 30_000;
  const ENDPOINT = "/api/monde-save";
  let linked = false;
  let sent = "";
  let owner = "", sentBook = "";
  let bookState = "local";
  function report(state) {
    if (state === bookState) return;
    bookState = state;
    window.WorldCarnet?.refreshSave?.();
  }
  function bookStatus(id) {
    if (!owner || String(id) !== owner) return "local";
    if (bookState === "failed") return "failed";
    try {
      if (JSON.stringify(window.KafCarnetCompte.snapshot(owner).bits) !== sentBook) return "pending";
    } catch { return "local"; }
    return bookState;
  }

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

  // La copie du compte, posée sur cet appareil. Un appareil qui n'a jamais été relié garde son apparence choisie
  // si le compte n'a qu'une apparence tirée au hasard (l'autre appareil n'avait encore rien choisi).
  function adopt(save) {
    const data = save.data || {};
    const fresh = !(Number(get(AT_KEY)) > 0);
    const keepMine = fresh && data["monde-look-auto"] && get("monde-look") && !get("monde-look-auto");
    for (const [key, value] of Object.entries(data)) {
      if (!KEEP.test(key) || typeof value !== "string") continue;
      if (keepMine && (key === "monde-look" || key === "monde-look-auto")) continue;
      set(key, value);
    }
    // L'apparence du compte a été choisie : celle d'ici n'est plus « au hasard ».
    if (!keepMine && !("monde-look-auto" in data)) { try { localStorage.removeItem("monde-look-auto"); } catch {} }
    set(AT_KEY, String(save.at));
  }

  function push(leaving = false) {
    if (!linked) return;
    const data = snapshot();
    const text = JSON.stringify(data);
    const payload = {};
    let bookText = "";
    if (owner) {
      try {
        const carnet = window.KafCarnetCompte.snapshot(owner);
        bookText = JSON.stringify(carnet.bits);
        if (bookText !== sentBook) payload.carnet = carnet;
      } catch {} // Le personnage garde sa sauvegarde si le stockage local est indisponible.
    }
    if (text !== sent) {
      payload.data = data;
      payload.at = Date.now();
      sent = text;
      set(AT_KEY, String(payload.at));
    }
    if (!payload.data && !payload.carnet) return;
    if (payload.carnet) {
      sentBook = bookText;
      report("pending");
    }
    const body = JSON.stringify(payload);
    // Pour le carnet, attendre la réponse même après une réduction de fenêtre.
    // Un beacon accepté dans la file ne prouve pas que le compte a été mis à jour.
    if (leaving && !payload.carnet && navigator.sendBeacon?.(ENDPOINT, new Blob([body], { type: "application/json" }))) return;
    const retry = () => {
      if (payload.data && sent === text) sent = "";
      if (payload.carnet && sentBook === bookText) {
        sentBook = "";
        report("failed");
      }
    };
    fetch(ENDPOINT, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body, keepalive: leaving })
      .then(response => {
        if (!response.ok) retry();
        else if (payload.carnet && sentBook === bookText) report("saved");
      }, retry);
  }

  // En arrivant : au plus 2,5 s d'attente, puis on joue avec ce qu'on a.
  async function sync() {
    try {
      const stop = new AbortController();
      const timer = setTimeout(() => stop.abort(), 2500);
      const headers = { Accept: "application/json" };
      if (window.KafCarnetCompte) headers["X-Kaf-Carnet"] = "1";
      const response = await fetch(ENDPOINT, { credentials: "same-origin", headers, signal: stop.signal });
      clearTimeout(timer);
      if (!response.ok) return;
      const save = await response.json();
      linked = true;
      if (save.carnet && window.KafCarnetCompte) {
        try {
          if (window.KafCarnetCompte.restore(save.carnet)) {
            owner = save.carnet.owner;
            sentBook = JSON.stringify(save.carnet.bits);
            report("saved");
          }
        } catch {}
      }
      if (save.data && save.at > (Number(get(AT_KEY)) || 0)) {
        adopt(save);
        // Ce qui ne vient que de cet appareil (ou l'apparence qu'il garde) repart aussitôt vers le compte.
        const merged = snapshot();
        if (Object.keys(merged).every((key) => merged[key] === save.data[key])) sent = JSON.stringify(merged);
      }
      push();
      setInterval(push, EVERY);
      addEventListener("pagehide", () => push(true));
      document.addEventListener("visibilitychange", () => { if (document.hidden) push(true); });
    } catch {}
  }

  window.WorldCompte = { sync, push, bookStatus };
})();
