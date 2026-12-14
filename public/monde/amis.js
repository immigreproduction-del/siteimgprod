/* Kafmonde — les amis et les chuchotements.
   Amis : on demande depuis la fiche de quelqu'un (il faut être au même endroit) ; l'autre accepte depuis
   le tchat ou sa liste. La liste dit où sont ses amis en ligne, sans raccourci pour les rejoindre : il
   faut y aller à pied. Un ami qui arrive dans le Kafmonde est annoncé dans le tchat.
   En haut, « Amis » dit combien sont en ligne : la liste est demandée une fois en arrivant (puis si elle
   date de plus de 5 minutes en changeant de lieu), et le serveur prévient quand un ami arrive (fr-on) ou
   s'en va pour de bon (fr-off) ou change de lieu (fr-at). Rien n'est redemandé en continu.
   Chuchoter : à quelqu'un d'ici (sa fiche) ou à un ami où qu'il soit (la liste). Le champ du tchat passe
   en mode chuchotement (l'étiquette « À Bobette » devant) jusqu'à ce qu'on la ferme ; « /r message »
   répond au dernier qui a chuchoté. Le serveur ne garde rien. */
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const LIST_MS = 5000;       // la liste détaillée est redemandée au plus toutes les 5 s
  const STALE_MS = 5 * 60_000; // en changeant de lieu, une liste plus vieille que ça est redemandée
  const state = {
    friends: new Set(),
    asks: new Map(),          // demandes reçues : id → nom
    sent: new Set(),          // demandes envoyées, pas encore acceptées
    list: [],                 // la dernière liste détaillée : [{ id, name, avatar, map, seen }] (seen : dernière venue, en ms)
    listAt: 0,
    waiting: [],              // ceux qui attendent la prochaine liste
    target: null,             // { id, name } : à qui on chuchote
    last: null,               // le dernier qui m'a chuchoté
    greeted: false,           // les demandes en attente déjà signalées pour cette page
    removing: "",             // l'ami dont on confirme le retrait
    shown: -1,                // le nombre d'amis en ligne affiché en haut
  };
  let options = null;
  const handlers = { change: [] };
  const emit = () => handlers.change.forEach((handler) => handler());

  // « Kafville » → « à Kafville », « La Plage » → « à la Plage », « Les Toits » → « aux Toits ».
  function at(name) {
    if (/^Le /.test(name)) return `au ${name.slice(3)}`;
    if (/^Les /.test(name)) return `aux ${name.slice(4)}`;
    if (/^La /.test(name)) return `à la ${name.slice(3)}`;
    if (/^L'/.test(name)) return `à l'${name.slice(2)}`;
    return `à ${name}`;
  }
  const cap = (text) => text.charAt(0).toUpperCase() + text.slice(1);

  const nameOf = (id) => options.people().get(id)?.name || state.list.find((friend) => friend.id === id)?.name || state.asks.get(id) || "Quelqu'un";
  const who = (id, name) => ({ id, name: name || nameOf(id), color: options.colorOf(id) });

  // Ce que je suis pour lui : « friend », « sent » (j'ai demandé), « asking » (il a demandé) ou rien.
  function relation(id) {
    if (state.friends.has(id)) return "friend";
    if (state.asks.has(id)) return "asking";
    if (state.sent.has(id)) return "sent";
    return "";
  }

  // ---------- Serveur ----------

  // À chaque lieu : ses amis et ses demandes, lus par le serveur en entrant.
  function welcome(message) {
    state.friends = new Set(message.friends || []);
    state.asks = new Map((message.asks || []).map((ask) => [ask.id, ask.name]));
    state.sent = new Set(message.sent || []);
    if (!state.greeted && state.asks.size) {
      window.WorldChat.system([`${state.asks.size > 1 ? `${state.asks.size} personnes veulent` : "Quelqu'un veut"} être ton ami : regarde dans `, { action: "tes amis", onClick: () => { open(); return false; } }, "."], { icon: "🤝", tone: "friend", loud: true });
    }
    state.greeted = true;
    if (state.listAt && performance.now() - state.listAt > STALE_MS) state.listAt = 0;
    changed();
  }

  function receive(message) {
    const Chat = window.WorldChat;
    switch (message.t) {
      case "fr-ask":
        if (options.muted().has(message.id)) return true;
        state.asks.set(message.id, message.name);
        Chat.system([who(message.id, message.name), " veut être ton ami.", { action: "Accepter", onClick: () => accept(message.id) }], { icon: "🤝", tone: "friend", loud: true });
        options.flash(`${message.name} veut être ton ami.`);
        window.WorldSound?.play("pop");
        break;
      case "fr-sent":
        state.sent.add(message.id);
        options.flash(`Demande envoyée à ${nameOf(message.id)}.`);
        break;
      case "fr-yes": {
        const fresh = !state.friends.has(message.id);
        state.friends.add(message.id);
        state.asks.delete(message.id);
        state.sent.delete(message.id);
        if (fresh) {
          Chat.system([who(message.id, message.name), " et toi êtes maintenant amis."], { icon: "🤝", tone: "friend", loud: true });
          window.WorldSound?.play("clink");
          state.listAt = 0;
        }
        break;
      }
      case "fr-del":
        state.friends.delete(message.id);
        state.asks.delete(message.id);
        state.sent.delete(message.id);
        state.list = state.list.filter((friend) => friend.id !== message.id);
        break;
      case "fr-full":
        options.flash(message.other ? "Sa liste d'amis est pleine." : "Ta liste d'amis est pleine.");
        break;
      // Un ami vient d'arriver dans le Kafmonde (pas en changeant de lieu).
      case "fr-on":
        if (!state.friends.has(message.id)) return true;
        Chat.system([who(message.id, message.name), ` vient d'arriver dans le Kafmonde, ${at(options.mapName(message.map))}.`], { icon: "🟢", tone: "friend" });
        window.WorldSound?.play("blip");
        place(message.id, message.map || "", message.name);
        break;
      // Un ami a changé de lieu : la liste et le plan suivent en direct.
      case "fr-at":
        if (!state.friends.has(message.id)) return true;
        place(message.id, message.map || "", "", message.zone || "");
        break;
      // Un ami est parti du Kafmonde (depuis 2 minutes : pas un simple rechargement).
      case "fr-off": {
        const friend = state.list.find((item) => item.id === message.id);
        if (!state.friends.has(message.id) || !friend?.map) return true;
        place(message.id, "");
        Chat.system([who(message.id, friend.name), " a quitté le Kafmonde."], { icon: "⚪", tone: "friend" });
        break;
      }
      case "friends":
        state.list = message.friends || [];
        state.listAt = performance.now();
        state.friends = new Set(state.list.map((friend) => friend.id));
        state.asks = new Map((message.asks || []).map((ask) => [ask.id, ask.name]));
        state.sent = new Set(message.sent || []);
        for (const resolve of state.waiting.splice(0)) resolve(state.list);
        break;
      case "wsp": {
        if (options.muted().has(message.id)) return true;
        state.last = { id: message.id, name: message.name };
        Chat.whisper({ id: message.id, name: message.name, text: message.text }, { color: options.colorOf(message.id) });
        if (!Chat.isOpen()) options.flash(`🤫 ${message.name} : ${message.text.length > 60 ? `${message.text.slice(0, 58)}…` : message.text}`);
        window.WorldSound?.play("psst");
        break;
      }
      // Le perso du bureau d'un autre veut venir (ou sa réponse) : c'est l'appli qui s'en occupe (appli.js).
      case "pv":
        if (!message.k || (message.k === "ask" && options.muted().has(message.id))) return true;
        window.kafappVisit?.receive(message);
        return true;
      case "wsp-miss": {
        const name = nameOf(message.to);
        options.flash(state.friends.has(message.to) ? `${name} n'est pas en ligne.` : `${name} n'est plus là. Entre amis, on se chuchote de partout.`);
        break;
      }
      default:
        return false;
    }
    changed();
    return true;
  }

  // Un ami de la liste est maintenant là (map) ou hors ligne (""). zone : un ailleurs de ce lieu (« 3d » : la 3D d'Armadillo).
  function place(id, map, name = "", zone = "") {
    const friend = state.list.find((item) => item.id === id);
    if (friend) {
      // Parti à l'instant : sa dernière venue, c'est maintenant.
      if (friend.map && !map) friend.seen = Date.now();
      Object.assign(friend, { map, zone: map ? zone : "" });
    } else state.list.push({ id, name: name || nameOf(id), avatar: options.people().get(id)?.avatar || "", map, zone: map ? zone : "", seen: map ? 0 : Date.now() });
  }
  // Où il est, en mots : « À Armadillo 3D » quand il est parti dans la 3D depuis la gare.
  const ZONES = { "3d": "À Armadillo 3D" };

  // La dernière venue d'un ami hors ligne, en mots : « Vu il y a 5 min », « Vu hier à 21 h 14 », « Vu le 3 nov. ».
  const DAY_MS = 86_400_000;
  const startOfDay = (time) => { const d = new Date(time); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const clock = (d) => `${d.getHours()} h ${String(d.getMinutes()).padStart(2, "0")}`;
  function lastSeen(seen) {
    if (!seen) return "Hors ligne";
    const now = Date.now();
    const ago = Math.max(0, now - seen);
    if (ago < 60_000) return "Vu à l'instant";
    if (ago < 3_600_000) return `Vu il y a ${Math.floor(ago / 60_000)} min`;
    const d = new Date(seen);
    const days = Math.round((startOfDay(now) - startOfDay(seen)) / DAY_MS);
    if (days === 0) return ago < 6 * 3_600_000 ? `Vu il y a ${Math.floor(ago / 3_600_000)} h` : `Vu aujourd'hui à ${clock(d)}`;
    if (days === 1) return `Vu hier à ${clock(d)}`;
    if (days < 7) return `Vu ${d.toLocaleDateString("fr-FR", { weekday: "long" })} à ${clock(d)}`;
    const sameYear = d.getFullYear() === new Date(now).getFullYear();
    return `Vu le ${d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) })}`;
  }

  const online = () => state.list.filter((friend) => friend.map && state.friends.has(friend.id));

  // La liste détaillée (où sont mes amis), redemandée si elle date un peu.
  function refresh(force = false) {
    if (!force && state.listAt && performance.now() - state.listAt < LIST_MS) return Promise.resolve(state.list);
    return new Promise((resolve) => {
      state.waiting.push(resolve);
      if (state.waiting.length === 1 && !options.send({ t: "friends" })) {
        for (const done of state.waiting.splice(0)) done(state.list);
        return;
      }
      setTimeout(() => { const index = state.waiting.indexOf(resolve); if (index >= 0) { state.waiting.splice(index, 1); resolve(state.list); } }, 6000);
    });
  }

  function ask(person) {
    if (!options.online()) return options.flash("Pas de connexion pour l'instant.");
    if (state.asks.has(person.id)) return accept(person.id);
    options.send({ t: "fr-ask", id: person.id });
  }
  function accept(id) {
    if (!options.online()) { options.flash("Pas de connexion pour l'instant."); return false; }
    options.send({ t: "fr-yes", id });
    return true;
  }
  function drop(id) {
    if (!options.online()) { options.flash("Pas de connexion pour l'instant."); return false; }
    options.send({ t: "fr-del", id });
    state.friends.delete(id);
    state.asks.delete(id);
    state.sent.delete(id);
    state.list = state.list.filter((friend) => friend.id !== id);
    changed();
    return true;
  }

  // ---------- Chuchoter ----------

  function whisperTo(person) {
    if (!person?.id || person.id === options.me()?.id) return;
    state.target = { id: person.id, name: person.name };
    const chip = $("#mondeWhisper");
    $("#mondeWhisperName").textContent = person.name;
    chip.hidden = false;
    $("#mondeInput").placeholder = `Chuchoter à ${person.name}…`;
    $("#mondeInput").focus();
  }
  function stopWhisper() {
    state.target = null;
    $("#mondeWhisper").hidden = true;
    $("#mondeInput").placeholder = options.placeholder();
  }

  // Le texte du tchat : chuchoté (mode chuchotement, ou « /r ») ; faux si c'est une bulle normale.
  function submit(text) {
    let to = state.target;
    let body = text;
    const reply = /^\/r(?:\s+|$)/i.exec(text);
    if (reply) {
      if (!state.last) { options.flash("Personne ne t'a encore chuchoté."); return true; }
      to = state.last;
      body = text.slice(reply[0].length).trim();
      if (!body) { whisperTo(state.last); return true; }
    }
    if (!to) return false;
    if (!options.send({ t: "wsp", to: to.id, text: body })) return true;
    window.WorldChat.whisper({ id: to.id, name: to.name, text: body.slice(0, 140) }, { color: options.colorOf(to.id), mine: true });
    window.WorldSound?.play("send");
    return true;
  }

  // ---------- La liste ----------

  const panel = () => $("#mondeFriends");
  const isOpen = () => !panel().hidden;

  function avatar(person) {
    const box = document.createElement("span");
    box.className = "monde-friend-avatar";
    box.setAttribute("aria-hidden", "true");
    if (document.documentElement.classList.contains("kafapp") && window.WorldLook?.portraitOf) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 96;
      if (window.WorldLook.portraitOf(canvas, person.id, 0)) { box.append(canvas); return box; }
    }
    const letter = () => { box.textContent = Array.from((person.name || "?").trim())[0]?.toUpperCase() || "?"; };
    if (person.avatar) {
      const image = document.createElement("img");
      image.src = person.avatar;
      image.alt = "";
      image.addEventListener("error", letter);
      box.append(image);
    } else letter();
    return box;
  }

  function button(label, title, onClick, extra = "") {
    const item = document.createElement("button");
    item.type = "button";
    item.className = `monde-friend-act ${extra}`.trim();
    item.textContent = label;
    item.title = title;
    item.setAttribute("aria-label", title);
    item.addEventListener("click", onClick);
    return item;
  }

  function row(person, status, actions, online = false) {
    const item = document.createElement("li");
    item.className = "monde-friend";
    item.dataset.online = String(online);
    const text = document.createElement("span");
    text.className = "monde-friend-text";
    const name = document.createElement("strong");
    name.textContent = person.name || "Quelqu'un";
    const small = document.createElement("small");
    small.textContent = status;
    text.append(name, small);
    item.append(avatar(person), text, ...actions);
    return item;
  }

  function section(title, items, group) {
    const box = document.createElement("section");
    box.dataset.group = group;
    const heading = document.createElement("h3");
    heading.textContent = title;
    const list = document.createElement("ul");
    list.append(...items);
    box.append(heading, list);
    return box;
  }

  function render() {
    if (!isOpen()) return;
    const body = $("#mondeFriendsBody");
    const parts = [];
    if (state.asks.size) {
      parts.push(section("Demandes reçues", [...state.asks].map(([id, name]) => row({ id, name, avatar: options.people().get(id)?.avatar }, "Demande reçue", [
        button("Accepter", `Accepter ${name}`, () => accept(id), "is-yes"),
        button("✕", `Refuser ${name}`, () => drop(id)),
      ])), "incoming"));
    }
    const known = new Map(state.list.map((friend) => [friend.id, friend]));
    const friends = [...state.friends].map((id) => known.get(id) || { id, name: nameOf(id), avatar: "", map: "", unknown: true });
    // En ligne par nom ; hors ligne, les derniers venus d'abord.
    friends.sort((a, b) => (b.map ? 1 : 0) - (a.map ? 1 : 0) || (a.map ? 0 : (b.seen || 0) - (a.seen || 0)) || a.name.localeCompare(b.name, "fr"));
    const line = (friend) => {
      const here = friend.map === options.mapId() && !friend.zone;
      const status = friend.unknown ? "…" : friend.map ? (ZONES[friend.zone] || (here ? "Ici, avec toi" : cap(at(options.mapName(friend.map))))) : lastSeen(friend.seen);
      const confirm = state.removing === friend.id;
      return row(friend, status, [
        ...(friend.map ? [button("🤫", `Chuchoter à ${friend.name}`, () => { close(); whisperTo(friend); })] : []),
        // Dans l'appli : envoyer son perso se promener sur son bureau (s'il a l'appli réduite).
        ...(friend.map && window.kafappVisit ? [button("🚶", `Envoyer ton perso sur le bureau de ${friend.name}`, () => { close(); window.kafappVisit.send(friend); })] : []),
        button(confirm ? "Sûr ?" : "✕", confirm ? `Confirmer : retirer ${friend.name} de tes amis` : `Retirer ${friend.name} de tes amis`, () => {
          if (state.removing !== friend.id) {
            state.removing = friend.id;
            render();
            setTimeout(() => { if (state.removing === friend.id) { state.removing = ""; render(); } }, 3000);
            return;
          }
          state.removing = "";
          drop(friend.id);
        }, confirm ? "is-sure" : ""),
      ], Boolean(friend.map));
    };
    const on = friends.filter((friend) => friend.map);
    const off = friends.filter((friend) => !friend.map);
    if (on.length) parts.push(section(`En ligne (${on.length})`, on.map(line), "online"));
    if (off.length) parts.push(section(`Hors ligne (${off.length})`, off.map(line), "offline"));
    const sum = $("#mondeFriendsSum");
    sum.hidden = !friends.length;
    sum.replaceChildren(...(friends.length ? [Object.assign(document.createElement("b"), { textContent: `${on.length} en ligne` }), ` sur ${friends.length} ami${friends.length > 1 ? "s" : ""}`] : []));
    if (state.sent.size) {
      parts.push(section("Demandes envoyées", [...state.sent].map((id) => row({ id, name: nameOf(id), avatar: options.people().get(id)?.avatar }, "En attente", [
        button("Annuler", `Annuler la demande à ${nameOf(id)}`, () => drop(id)),
      ])), "outgoing"));
    }
    if (!parts.length) {
      const empty = document.createElement("p");
      empty.className = "monde-friends-empty";
      empty.textContent = "Pas encore d'amis. Clique sur quelqu'un dans le Kafmonde, puis « Ajouter en ami ».";
      parts.push(empty);
    }
    body.replaceChildren(...parts);
  }

  function changed() {
    const badge = $("#mondeFriendsBadge");
    badge.hidden = !state.asks.size;
    badge.textContent = String(state.asks.size);
    pill();
    render();
    // Pas encore de liste (arrivée, nouvel ami) : on va chercher où ils sont, juste après (en entrant dans un
    // lieu, le serveur n'écoute qu'après notre « hello »). La réponse (« friends ») repasse ici.
    if (!state.listAt && state.friends.size) setTimeout(() => { if (!state.listAt && !state.waiting.length) refresh(); }, 0);
    emit();
  }

  // « Amis · 3 en ligne », en haut. Le compteur s'allume quand un ami arrive.
  function pill() {
    const button = $("#mondeFriendsOpen");
    const known = Boolean(state.listAt) || !state.friends.size;
    const count = known ? online().length : -1;
    $("#mondeFriendsCount").textContent = count < 0 ? "…" : String(count);
    button.dataset.online = String(count > 0);
    const asks = state.asks.size ? `, ${state.asks.size} demande${state.asks.size > 1 ? "s" : ""} reçue${state.asks.size > 1 ? "s" : ""}` : "";
    button.setAttribute("aria-label", `Tes amis : ${count < 0 ? "…" : count} en ligne${asks}`);
    if (count > state.shown && state.shown >= 0) {
      button.classList.remove("is-pulse");
      void button.offsetWidth;
      button.classList.add("is-pulse");
    }
    if (count >= 0) state.shown = count;
  }

  function open() {
    panel().hidden = false;
    $("#mondeFriendsOpen").setAttribute("aria-expanded", "true");
    render();
    refresh().then(render);
  }
  function close() {
    panel().hidden = true;
    state.removing = "";
    $("#mondeFriendsOpen").setAttribute("aria-expanded", "false");
  }

  // options : send, flash, online, me, people (Map), muted (Set), colorOf(id), mapName(id), mapId(),
  // placeholder() (le texte du champ hors chuchotement).
  function build(config) {
    options = config;
    $("#mondeFriendsOpen").addEventListener("click", () => (isOpen() ? close() : open()));
    $("#mondeFriendsClose").addEventListener("click", close);
    $("#mondeFriendsPlan").addEventListener("click", () => { close(); window.WorldPlan?.open(); });
    $("#mondeFriendsOpen").addEventListener("animationend", (event) => { if (event.target === event.currentTarget) event.currentTarget.classList.remove("is-pulse"); });
    $("#mondeWhisperClose").addEventListener("click", () => { stopWhisper(); $("#mondeInput").focus(); });
    $("#mondeInput").addEventListener("keydown", (event) => {
      // Échap dans un champ vide : on arrête de chuchoter.
      if (event.key === "Escape" && state.target && !event.target.value) { event.stopPropagation(); stopWhisper(); }
    });
    document.addEventListener("pointerdown", (event) => {
      if (isOpen() && !panel().classList.contains("km-pinned") && !panel().contains(event.target) && !$("#mondeFriendsOpen").contains(event.target)) close();
    });
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") close(); });
  }

  window.WorldAmis = {
    build, welcome, receive, relation, refresh, ask, accept, drop, whisperTo, stopWhisper, submit, at, open, close,
    friends: () => state.list.filter((friend) => state.friends.has(friend.id)),
    isFriend: (id) => state.friends.has(id),
    send: (message) => Boolean(options?.send(message)),
    flash: (text) => options?.flash(text),
    on: (name, handler) => handlers[name]?.push(handler),
  };
})();
