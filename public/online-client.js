/* Mode online : connexion aux salons temps réel (serveur sur un autre compte Cloudflare).
   ImmigreOnline.join("nom", { onWelcome, onJoin, onLeave, onMessage, onStatus }) → salon générique.
   ImmigreOnline.open("/qvgdk/ABCD", { onMessage, onStatus }, { create: true }) → connexion brute d'un jeu.
   Un ticket signé par /api/online-ticket ouvre la connexion ; reconnexion douce en cas de coupure. */
(() => {
  "use strict";

  const SERVER = "wss://immigre-online.immigre-online.workers.dev";
  const PING_MS = 45_000;       // le serveur coupe une connexion muette au bout d'environ 100 s
  const HIDDEN_MS = 60_000;     // app en arrière-plan : on libère la place au bout d'une minute (sauf options.background)
  const RETRY_MS = [1000, 2000, 5000, 10_000, 30_000];
  // Codes de fermeture du serveur après lesquels on ne revient pas tout seul.
  const FINAL = { 4000: "Ouvert ailleurs.", 4001: "Retiré du salon.", 4008: "Trop de messages." };

  // Un ticket vaut 2 minutes et sert plusieurs fois : on le garde 90 s, pour qu'un changement de lieu ou
  // une reconnexion n'attende pas un aller-retour au site.
  const KEEP_MS = 90_000;
  let kept = null;              // { ticket, at } ou la promesse en cours
  async function ticket() {
    if (kept?.ticket && Date.now() - kept.at < KEEP_MS) return kept.ticket;
    if (kept?.pending) return kept.pending;
    const pending = (async () => {
      const response = await fetch("/api/online-ticket", { method: "POST", credentials: "same-origin" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw Object.assign(new Error(data.error || "Mode online indisponible."), { status: response.status });
      return data.ticket;
    })();
    kept = { pending };
    try {
      const value = await pending;
      kept = { ticket: value, at: Date.now() };
      return value;
    } catch (error) {
      kept = null;
      throw error;
    }
  }

  // Connexion qui se rétablit toute seule. « refused » (salon introuvable, complet…) arrête tout.
  // options.background : reste connecté (et se reconnecte) même quand la page est cachée.
  function open(path, handlers = {}, options = {}) {
    const call = (key, ...args) => { try { handlers[key]?.(...args); } catch (error) { console.error(error); } };
    let socket = null;
    let attempt = 0;
    let retry = 0;
    let ping = 0;
    let hiddenTimer = 0;
    let closed = false;
    let first = true;
    let opening = false, probe = 0;
    function resume() {
      if (closed || opening || (document.hidden && !options.background)) return;
      clearTimeout(retry);
      if (!socket) { attempt = 0; connect(); return; }
      if (socket.readyState !== WebSocket.OPEN || probe) return;
      pingAt = performance.now();
      socket.send("ping");
      probe = setTimeout(() => { drop(); connect(); }, 8000);
    }
    if (options.background) {
      window.addEventListener("online", resume);
      window.addEventListener("kafmonde-resume", resume);
    }
    let pingAt = 0;               // l'heure du dernier « ping » envoyé, pour mesurer l'aller-retour

    const status = (state, detail = "") => call("onStatus", state, detail);

    function stop(detail) {
      closed = true;
      window.removeEventListener("online", resume);
      window.removeEventListener("kafmonde-resume", resume);
      clearTimeout(hiddenTimer);
      document.removeEventListener("visibilitychange", visibility);
      drop();
      status("off", detail);
    }

    async function connect() {
      if (closed || socket || opening) return;
      opening = true;
      status("connecting");
      let pass;
      try {
        pass = await ticket();
      } catch (error) {
        // Pas connecté ou serveur coupé : inutile d'insister.
        if (error.status === 401 || error.status === 503) return stop(error.message);
        return later();
      } finally { opening = false; }
      if (closed) return;
      // Seule la toute première connexion crée le salon : une reconnexion le rejoint.
      const extra = (first && options.create ? "&create=1" : "") + (options.query ? `&${options.query}` : "");
      const current = new WebSocket(`${online.server}${path}?ticket=${encodeURIComponent(pass)}${extra}`);
      socket = current;
      current.onopen = () => {
        attempt = 0;
        first = false;
        status("online");
        clearInterval(ping);
        ping = setInterval(() => { if (current.readyState === WebSocket.OPEN) { pingAt = performance.now(); current.send("ping"); } }, PING_MS);
      };
      current.onmessage = (event) => {
        if (current !== socket) return;
        if (event.data === "pong") {
          clearTimeout(probe);
          probe = 0;
          if (pingAt) call("onPing", Math.round(performance.now() - pingAt));
          pingAt = 0;
          return;
        }
        let message;
        try { message = JSON.parse(event.data); } catch { return; }
        if (message.t === "refused") {
          call("onRefused", message);
          return stop(message.message);
        }
        call("onMessage", message);
      };
      current.onclose = (event) => {
        if (socket !== current) return;
        socket = null;
        clearTimeout(probe);
        probe = pingAt = 0;
        clearInterval(ping);
        if (closed) return;
        if (FINAL[event.code]) return stop(FINAL[event.code]);
        later();
      };
    }

    function later() {
      if (closed || (document.hidden && !options.background)) return;
      status("retry");
      clearTimeout(retry);
      retry = setTimeout(connect, RETRY_MS[Math.min(attempt, RETRY_MS.length - 1)]);
      attempt += 1;
    }

    function drop() {
      clearTimeout(probe);
      probe = pingAt = 0;
      clearTimeout(retry);
      clearInterval(ping);
      const current = socket;
      socket = null;
      try { current?.close(1000, "Bye"); } catch {}
    }

    function visibility() {
      clearTimeout(hiddenTimer);
      if (document.hidden) {
        if (options.background) return;
        hiddenTimer = setTimeout(() => { drop(); status("paused"); }, HIDDEN_MS);
      } else if (!socket && !closed) {
        attempt = 0;
        connect();
      }
    }
    document.addEventListener("visibilitychange", visibility);
    // Au tour suivant : l'appelant a le temps de ranger la connexion renvoyée avant le premier statut.
    queueMicrotask(connect);

    return {
      get online() { return socket?.readyState === WebSocket.OPEN; },
      send(message) {
        if (socket?.readyState !== WebSocket.OPEN) return false;
        socket.send(JSON.stringify(message));
        return true;
      },
      // Mesure l'aller-retour jusqu'au serveur (handlers.onPing reçoit les millisecondes).
      ping() {
        if (socket?.readyState !== WebSocket.OPEN || pingAt) return false;
        pingAt = performance.now();
        socket.send("ping");
        return true;
      },
      close() { if (!closed) stop(""); },
    };
  }

  function join(name, handlers = {}) {
    const call = (key, ...args) => { try { handlers[key]?.(...args); } catch (error) { console.error(error); } };
    const people = new Map();
    let me = null;
    const connection = open(`/room/${encodeURIComponent(name)}`, {
      onStatus: (state, detail) => { if (state !== "online") call("onStatus", state, detail); },
      onMessage(message) {
        if (message.t === "welcome") {
          me = message.me;
          people.clear();
          message.people.forEach((person) => people.set(person.id, person));
          call("onStatus", "online");
          call("onWelcome", message);
        } else if (message.t === "join") {
          people.set(message.player.id, message.player);
          call("onJoin", message.player);
        } else if (message.t === "leave") {
          const person = people.get(message.id);
          people.delete(message.id);
          call("onLeave", person || { id: message.id });
        } else {
          call("onMessage", message);
        }
      },
    });
    const room = {
      name,
      get me() { return me; },
      get people() { return [...people.values()]; },
      get online() { return connection.online; },
      send: connection.send,
      react(emoji) { return connection.send({ t: "react", e: emoji }); },
      leave() { connection.close(); },
    };
    return room;
  }

  const online = { server: SERVER, open, join };
  window.ImmigreOnline = online;
})();
