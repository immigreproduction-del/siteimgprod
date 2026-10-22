/* Kafmonde — les amis et les chuchotements.
   Amis : on demande depuis la fiche de quelqu'un (il faut être au même endroit) ; l'autre accepte depuis
   le tchat ou sa liste. La liste dit où sont ses amis en ligne, sans raccourci pour les rejoindre : il
   faut y aller à pied. Un ami qui arrive dans le Kafmonde est annoncé dans le tchat.
   Chuchoter : à quelqu'un d'ici (sa fiche) ou à un ami où qu'il soit (la liste). Le champ du tchat passe
   en mode chuchotement (l'étiquette « À Bobette » devant) jusqu'à ce qu'on la ferme ; « /r message »
   répond au dernier qui a chuchoté. Le serveur ne garde rien. */
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const LIST_MS = 5000;       // la liste détaillée est redemandée au plus toutes les 5 s
  const state = {
    friends: new Set(),
    asks: new Map(),          // demandes reçues : id → nom
    sent: new Set(),          // demandes envoyées, pas encore acceptées
    list: [],                 // la dernière liste détaillée : [{ id, name, avatar, map }]
    listAt: 0,
    waiting: [],              // ceux qui attendent la prochaine liste
    target: null,             // { id, name } : à qui on chuchote
    last: null,               // le dernier qui m'a chuchoté
    greeted: false,           // les demandes en attente déjà signalées pour cette page
    removing: "",             // l'ami dont on confirme le retrait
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
        state.listAt = 0;
        break;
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
    const letter = () => { box.textContent = (person.name || "?").charAt(0).toUpperCase(); };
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

  function section(title, items) {
    const box = document.createElement("section");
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
      ]))));
    }
    const known = new Map(state.list.map((friend) => [friend.id, friend]));
    const friends = [...state.friends].map((id) => known.get(id) || { id, name: nameOf(id), avatar: "", map: "", unknown: true });
    friends.sort((a, b) => (b.map ? 1 : 0) - (a.map ? 1 : 0) || a.name.localeCompare(b.name, "fr"));
    if (friends.length) {
      parts.push(section(`Tes amis (${friends.length})`, friends.map((friend) => {
        const here = friend.map === options.mapId();
        const status = friend.unknown ? "…" : friend.map ? cap(`${here ? "ici, " : ""}${at(options.mapName(friend.map))}`) : "Hors ligne";
        const confirm = state.removing === friend.id;
        return row(friend, status, [
          ...(friend.map ? [button("🤫", `Chuchoter à ${friend.name}`, () => { close(); whisperTo(friend); })] : []),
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
      })));
    }
    if (state.sent.size) {
      parts.push(section("Demandes envoyées", [...state.sent].map((id) => row({ id, name: nameOf(id), avatar: options.people().get(id)?.avatar }, "En attente", [
        button("Annuler", `Annuler la demande à ${nameOf(id)}`, () => drop(id)),
      ]))));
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
    render();
    // Un nouvel ami pendant que la liste est ouverte : on va chercher où il est.
    if (isOpen() && !state.listAt) refresh().then(render);
    emit();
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
    $("#mondeWhisperClose").addEventListener("click", () => { stopWhisper(); $("#mondeInput").focus(); });
    $("#mondeInput").addEventListener("keydown", (event) => {
      // Échap dans un champ vide : on arrête de chuchoter.
      if (event.key === "Escape" && state.target && !event.target.value) { event.stopPropagation(); stopWhisper(); }
    });
    document.addEventListener("pointerdown", (event) => {
      if (isOpen() && !panel().contains(event.target) && !$("#mondeFriendsOpen").contains(event.target)) close();
    });
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") close(); });
  }

  window.WorldAmis = {
    build, welcome, receive, relation, refresh, ask, accept, drop, whisperTo, stopWhisper, submit, at,
    friends: () => state.list.filter((friend) => state.friends.has(friend.id)),
    isFriend: (id) => state.friends.has(id),
    on: (name, handler) => handlers[name]?.push(handler),
  };
})();
