// Relais du mode visite. Les comptes, scènes et échanges vivent dans le processus Electron local.
const { ipcMain } = require("electron");
const { visitBook } = require("./monde-visite-carnet.cjs");

const PERSONS = {
  principale: { id: "test-local", name: "Explorateur", avatar: "", xp: 236 },
  compagnon: { id: "test-compagnon", name: "Compagnon", avatar: "", xp: 236 },
};
const SIGNALS = new Set(["emo", "ges", "snd", "typing"]);

function createVisitRelay(base, directory) {
  const origin = new URL(base).origin;
  const windows = new Map();
  const rooms = new Map();
  const sends = (link, kind, value) => {
    if (!link.wc.isDestroyed()) link.wc.send("kaf-visite:reponse", link.key, kind, value);
  };
  const emit = (link, message) => sends(link, "message", message);
  const peers = (link) => [...link.room.links].filter(other => other !== link && other.player);
  const broadcast = (link, message) => peers(link).forEach(other => emit(other, message));

  function detach(link) {
    link.room.links.delete(link);
    if (link.player) broadcast(link, { t: "leave", id: link.player.id });
    if (!link.room.links.size) rooms.delete(link.room.id);
  }

  function register(wc, slot) {
    const window = { person: PERSONS[slot], links: new Map() };
    const reset = () => {
      for (const link of window.links.values()) detach(link);
      window.links.clear();
    };
    windows.set(wc.id, window);
    wc.on("did-start-navigation", (event) => {
      if (event.isMainFrame && !event.isSameDocument) reset();
    });
    wc.on("render-process-gone", reset);
    const id = wc.id;
    wc.once("destroyed", () => { windows.delete(id); reset(); });
  }

  function open(wc, window, key, route, url) {
    const map = typeof route === "string" && route.match(/^\/world\/([a-z0-9-]+)$/)?.[1];
    if (!map || window.links.has(key)) return;
    const id = [map, url.searchParams.get("fete"), url.searchParams.get("heure")].join("/");
    const room = rooms.get(id) || { id, links: new Set(), props: Object.create(null) };
    rooms.set(id, room);
    const link = { wc, key, room, person: window.person };
    window.links.set(key, link);
    room.links.add(link);
    sends(link, "status", "online");
    emit(link, {
      t: "welcome", me: link.person, people: peers(link).map(other => other.player),
      props: room.props, history: [], habits: ["wh1","wt1"], now: Date.now(),
    });
  }

  function duo(link, message, at) {
    if (!["photo", "seat"].includes(message.kind)) return;
    const other = peers(link).find(peer => peer.player.id === message.to);
    if (!other) return;
    if (message.reply === true) {
      const offer = other.offer;
      if (!offer || offer.to !== link || offer.kind !== message.kind || offer.at !== message.at || at - offer.at > 6000) return;
      other.offer = null;
      const ready = { t: "duo-ready", kind: message.kind, at: at + 1200 };
      emit(other, { ...ready, id: link.player.id });
      emit(link, { ...ready, id: other.player.id });
    } else {
      link.offer = { to: other, kind: message.kind, at };
      emit(other, { t: "duo", id: link.player.id, kind: message.kind, at });
    }
  }

  function message(link, mark) {
    if (!mark || typeof mark !== "object") return;
    const t = mark.t, at = Date.now(), id = link.person.id;
    if (t === "hello" && Number.isFinite(mark.s?.x) && Number.isFinite(mark.s?.y)) {
      link.player = {
        ...link.person, s: mark.s, look: mark.look, status: mark.status, idle: mark.idle, spell: mark.spell,
      };
      broadcast(link, { t: "join", player: link.player });
      return;
    }
    if (!link.player) return;
    if (t === "m" && Number.isFinite(mark.x) && Number.isFinite(mark.y)) {
      const { x, y, d, k, vx, vy } = mark;
      link.player.s = { x, y, d, k, vx, vy };
      broadcast(link, { t, ...link.player.s, id, sv: at, l: 0 });
    } else if (t === "look" || t === "status") {
      if (t === "look") link.player.look = mark.look;
      else link.player.status = mark.text;
      broadcast(link, { ...mark, id });
    } else if (SIGNALS.has(t)) {
      broadcast(link, { ...mark, id });
    } else if (t === "say" && typeof mark.text === "string") {
      const line = { t, id, name: link.player.name, text: mark.text.slice(0, 240), at };
      emit(link, line);
      broadcast(link, line);
    } else if (t === "duo") {
      duo(link, mark, at);
    } else if (t === "prop" && /^[a-z][a-z0-9-]{0,15}$/.test(mark.o || "") && mark.s && typeof mark.s === "object") {
      const { o, s } = mark;
      if (o !== "groupe") link.room.props[o] = { s, at };
      const packet = { t, id, o, s, at };
      emit(link, packet);
      broadcast(link, packet);
    }
  }

  function receive(event, key, action, value) {
    const window = windows.get(event.sender.id), frame = event.senderFrame;
    if (!window || !frame || frame.parent || !Number.isSafeInteger(key)) return;
    const url = new URL(frame.url);
    if (url.origin !== origin || url.pathname !== "/monde/") return;
    if (action === "open") {
      open(event.sender, window, key, value, url);
      return;
    }
    const link = window.links.get(key);
    if (!link) return;
    if (action === "send") message(link, value);
    else if (action === "close") {
      window.links.delete(key);
      detach(link);
    }
  }

  function book(event, bits) {
    const visitor = windows.get(event.sender.id), frame = event.senderFrame;
    let result = null;
    try {
      if (visitor && frame && !frame.parent && frame.url.startsWith(base + "monde/")) {
        result = visitBook(directory, visitor.person.id, bits);
      }
    } catch (error) { console.error("Carnet de visite", error.message); }
    event.returnValue = result;
  }
  ipcMain.on("kaf-visite:carnet", book);
  ipcMain.on("kaf-visite:message", receive);
  return { register, dispose() {
    ipcMain.off("kaf-visite:message", receive);
    ipcMain.off("kaf-visite:carnet", book);
  } };
}

module.exports = { createVisitRelay };
