/* Invitations de groupe du Kafmonde. Le relais d'objets transmet une seule clé
   éphémère. Le client ne réhydrate jamais ce message depuis l'état du décor. */
(() => {
  "use strict";

  const KEY = "groupe";
  const OFFER_MS = 14000;
  const COUNT_MS = 5200;
  const MAX_INVITES = 5;
  const MODES = {
    photo: { label: "Photo de groupe", icon: "📷", text: "Choisissez votre pose avant le flash." },
    poignee: { label: "Poignée de main", icon: "🤝", text: "Placez-vous à portée de bras avant de lancer.", duration: 2400, pair: true },
    chenille: { label: "Chenille dansante", icon: "🐛", text: "Placez-vous en file derrière la personne qui invite.", duration: 8500, step: 380 },
    choregraphie: { label: "Chorégraphie", icon: "🎭", text: "Robot, disco, guitare et saut final sur quatre mesures.", duration: 8500 },
    ola: { label: "Ola", icon: "🌊", text: "Le salut passe de personne en personne.", duration: 1900, step: 500 },
    bravo: { label: "Applaudissements", icon: "👏", text: "Applaudissez ensemble au dernier temps.", duration: 2300 },
    cercle: { label: "Cercle de danse", icon: "🪩", text: "Prenez place autour du cercle lumineux.", duration: 8500 },
    concert: { label: "Concert improvisé", icon: "♫", text: "Chacun joue à son tour, du premier au dernier.", duration: 2600, step: 650 },
  };
  const idOk = (id) => typeof id === "string" && id.length > 0 && id.length <= 64;
  const listOk = (items) => Array.isArray(items) && items.length > 0 && items.length <= MAX_INVITES && items.every(idOk) && new Set(items).size === items.length;

  // Les danseurs partagent l'horloge du départ, y compris si une image a été sautée.
  // Le décalage graphique ne change ni les collisions ni le style du vestiaire.
  function dancePose(group, id, now) {
    if (!group?.members?.includes(id) || now < group.startAt || now >= group.until ||
        !["chenille","cercle","choregraphie"].includes(group.mode)) return null;
    const index = group.order.indexOf(id);
    const ms = now - group.startAt - (MODES[group.mode].step || 0) * index;
    if (ms < 0 || ms >= MODES[group.mode].duration) return null;
    const fade = Math.min(1, ms / 200, (MODES[group.mode].duration - ms) / 300);
    const beat = ms * Math.PI / 500;
    const side = index % 2 ? -1 : 1;
    if (group.mode === "chenille") {
      const step = Math.max(0, Math.sin(beat * 2));
      return {style:1,clock:ms,dx:6*Math.sin(beat)*fade,dy:-7*step*step*fade,rot:.12*Math.cos(beat)*fade};
    }
    if (group.mode === "cercle") {
      const angle = 2 * Math.PI * index / group.order.length;
      const wave = beat - angle;
      return {style:2,clock:ms+index*1000/group.order.length,dx:7*Math.sin(wave)*fade,
        dy:-9*Math.max(0,Math.cos(wave))**2*fade,rot:.14*Math.sin(wave)*fade};
    }
    const bar = Math.min(3, Math.floor(ms / 2000));
    const leap = Math.max(0, 1 - ((ms - 7980) / 330) ** 2);
    return {style:[1,2,6,3][bar],clock:ms,dx:side*5*Math.sin(beat)*fade,
      dy:-23*leap,rot:side*(.08*Math.sin(beat)+.2*leap)*fade};
  }

  function create(game) {
    let current = null, nextOffer = 0;
    const set = (next, message = "") => {
      current = next;
      game.changed(current, message);
    };
    const reset = (message) => {
      if (!current) return;
      if (current.mode === "photo" && current.members && !current.played) game.cancelPhoto?.();
      if (current.startedDance) game.finishDance?.();
      set(null, message);
    };
    const signal = (s) => game.send({ t: "prop", o: KEY, s });
    const envelope = (type, group = current) => ({ a: type, key: group.key, host: group.host });
    const allowed = (id) => game.near(id);
    const stop = (message = "Tu as quitté le groupe.") => {
      if (!current) return;
      signal(envelope("leave"));
      reset(message);
    };

    function invite(mode, targets) {
      const me = game.me();
      const now = game.now();
      if (!game.available() || !me || current || now < nextOffer || !Object.hasOwn(MODES, mode) ||
          !listOk(targets) || !targets.every(allowed) || MODES[mode].pair && targets.length !== 1) return false;
      const key = game.token();
      const group = { key, host: me, mode, targets, agreed: new Set(), stage: "lobby", until: now + OFFER_MS };
      if (!signal({ ...envelope("invite", group), mode, targets })) return false;
      nextOffer = now + 3000;
      set(group);
      return true;
    }

    function answer(yes) {
      const group = current, me = game.me();
      if (group?.stage !== "offer" || !game.available() || game.now() >= group.until || !allowed(group.host)) return false;
      if (!signal(envelope(yes ? "accept" : "leave"))) return false;
      if (yes) {
        group.agreed.add(me);
        set({ ...group, stage: "ready" });
      } else reset();
      return true;
    }

    function launch() {
      const group = current;
      if (group?.stage !== "lobby" || group.launching || group.host !== game.me() ||
          !game.available() || game.now() >= group.until) return false;
      const members = group.targets.filter((id) => group.agreed.has(id) && allowed(id));
      if (MODES[group.mode].pair && !game.contact?.([game.position(group.host), game.position(members[0])])) return false;
      if (!listOk(members) || !signal({ ...envelope("start"), members })) return false;
      set({ ...group, launching: true });
      return true;
    }

    function receive(message) {
      if (message.o !== KEY) return false;
      const { id: sender, s: data, at } = message, now = game.now(), me = game.me();
      if (!me || !data || !idOk(sender) || !idOk(data.host) ||
          typeof data.key !== "string" || !/^[a-z0-9-]{8,40}$/.test(data.key) || !Number.isFinite(at) || at > now + 2000 ||
          now - at > OFFER_MS || !game.available()) return true;
      if (data.a === "invite") {
        if (current || sender !== data.host || !allowed(sender) || !Object.hasOwn(MODES, data.mode) ||
            !listOk(data.targets) || !data.targets.includes(me) || data.targets.includes(sender) || MODES[data.mode].pair && data.targets.length !== 1) return true;
        set({ key: data.key, host: sender, mode: data.mode, targets: data.targets, agreed: new Set(), stage: "offer", until: at + OFFER_MS });
        return true;
      }
      const group = current;
      if (!group || group.key !== data.key || group.host !== data.host || now >= group.until) return true;
      if (data.a === "accept" && !group.members && group.targets.includes(sender) && allowed(sender)) {
        group.agreed.add(sender);
        set({ ...group });
      } else if (data.a === "leave") {
        if (sender === group.host && sender !== me) reset("La personne qui invite a fermé le groupe.");
        else if (sender !== me && group.targets.includes(sender)) {
          group.agreed.delete(sender);
          group.declined = new Set([...(group.declined || []), sender]);
          if (group.members) group.members = group.members.filter((id) => id !== sender);
          if (group.members?.length === 1 && (!group.played || group.mode !== "photo")) reset("La séance a besoin de deux participants.");
          else set({ ...group });
        }
      } else if (data.a === "start" && sender === group.host && now < at + COUNT_MS - 300 &&
          (group.stage === "ready" || group.stage === "lobby") && listOk(data.members) &&
          data.members.every((id) => group.targets.includes(id) && group.agreed.has(id))) {
        if (sender !== me && !data.members.includes(me)) { reset("La séance a commencé avec d’autres participants."); return true; }
        const mode = MODES[group.mode], startAt = at + COUNT_MS;
        const order = [sender, ...data.members];
        const when = startAt + Math.max(0, order.indexOf(me)) * (mode.step || 0);
        const until = startAt + (mode.duration || 2200) + (order.length - 1) * (mode.step || 0);
        set({ ...group, stage: "countdown", members: order, order, startAt, when, until, notes: new Set() });
        if (group.mode === "photo") game.photo(current);
      }
      return true;
    }

    function step() {
      const group = current;
      if (!group) return;
      const now = game.now();
      if (!game.available()) { reset(); return; }
      if (now >= group.until) { reset(group.members ? "" : "L’invitation a expiré."); return; }
      if (group.host !== game.me() && !allowed(group.host)) { stop("La personne qui invite est trop loin."); return; }
      if (group.startedDance && game.isDancing && !game.isDancing()) group.startedDance = false;
      if (group.mode === "concert" && group.members) {
        group.order.forEach((id, index) => {
          const noteAt = group.startAt + index * MODES.concert.step;
          if (!group.members.includes(id) || group.notes.has(id) || now < noteAt) return;
          group.notes.add(id);
          if (now - noteAt < 500) game.note(id, index);
        });
      }
      if (group.members && !group.played && now >= group.when) {
        group.played = true;
        if (group.mode !== "photo" && now - group.when < 1500) {
          const wasDancing = game.isDancing?.();
          game.play(group, group.order.indexOf(game.me()));
          group.startedDance = !wasDancing && game.isDancing?.() && !!dancePose(group, game.me(), now);
        }
        set({ ...group, stage: "active" });
      }
    }

    return Object.freeze({ invite, answer, launch, receive, step, stop, reset, state: () => current });
  }

  function mount(game) {
    const tools = document.createElement("section");
    const notice = document.createElement("section");
    const message = document.createElement("p");
    let selection = new Set(), mode = "photo";
    let returnFocus, headline;
    tools.className = "kaf-groupe-picker";
    tools.setAttribute("role", "dialog");
    tools.setAttribute("aria-label", "Former un groupe");
    tools.hidden = true;
    notice.className = "kaf-groupe-notice";
    notice.hidden = true;
    notice.setAttribute("aria-label", "Groupe");
    message.className = "kaf-groupe-live";
    message.setAttribute("role", "status");
    document.body.append(tools, notice, message);

    function element(tag, label, parent) {
      const el = document.createElement(tag);
      if (label) el.textContent = label;
      parent.append(el);
      return el;
    }
    function action(label, parent, run, primary = false) {
      const button = element("button", label, parent);
      button.type = "button";
      if (primary) button.className = "kaf-groupe-primary";
      button.addEventListener("click", run);
      return button;
    }
    function closePicker(restore = true) {
      tools.hidden = true;
      if (restore && returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    }
    function open(preferred = "photo", selected = "") {
      if (controller.state()) {
        notice.querySelector("button")?.focus({ preventScroll: true });
        return;
      }
      returnFocus = document.activeElement;
      mode = Object.hasOwn(MODES, preferred) ? preferred : "photo";
      selection = new Set(selected ? [selected] : []);
      tools.hidden = false;
      renderPicker();
      tools.querySelector(".kaf-groupe-close").focus({ preventScroll: true });
    }
    function renderPicker() {
      tools.replaceChildren();
      const bar = element("header", "", tools);
      element("h2", "Former un groupe", bar);
      const close = action("×", bar, () => closePicker());
      close.className = "kaf-groupe-close";
      close.setAttribute("aria-label", "Fermer le groupe");
      const modes = element("div", "", tools);
      modes.className = "kaf-groupe-modes";
      let detail;
      for (const [id, info] of Object.entries(MODES)) {
        const button = action(info.icon + " " + info.label, modes, () => {
          mode = id;
          modes.querySelectorAll("button").forEach((choice) => choice.setAttribute("aria-pressed", String(choice === button)));
          detail.textContent = info.text;
        });
        button.setAttribute("aria-pressed", String(mode === id));
      }
      detail = element("p", MODES[mode].text, tools);
      const people = game.people();
      const list = element("fieldset", "", tools);
      element("legend", "Joueurs proches", list);
      if (!people.length) element("p", "Approche-toi de quelqu’un en ligne pour l’inviter.", list);
      selection = new Set([...selection].filter((id) => people.some((person) => person.id === id)));
      for (const person of people) {
        const label = element("label", "", list);
        const box = element("input", "", label);
        box.type = "checkbox";
        box.checked = selection.has(person.id);
        element("span", person.name, label);
        box.addEventListener("change", () => {
          if (box.checked && selection.size >= MAX_INVITES) {
            box.checked = false;
            result.textContent = "Cinq invitations maximum.";
            return;
          }
          if (box.checked) selection.add(person.id); else selection.delete(person.id);
          result.textContent = "";
          invite.disabled = selection.size === 0;
        });
      }
      const foot = element("footer", "", tools);
      action("Actualiser", foot, () => {
        renderPicker();
        tools.querySelector(".kaf-groupe-close").focus();
      });
      const invite = action("Envoyer les invitations", foot, () => {
        if (MODES[mode].pair && selection.size !== 1) result.textContent = "Choisis une personne pour la poignée de main.";
        else if (controller.invite(mode, [...selection])) closePicker(false);
        else result.textContent = "Vérifie la connexion et la présence des joueurs choisis.";
      }, true);
      invite.disabled = selection.size === 0;
      const result = element("p", "", tools);
      result.setAttribute("role", "status");
    }

    function changed(group, note) {
      if (note) {
        message.textContent = note;
        game.flash(note);
      }
      const previous = document.activeElement;
      const keepFocus = notice.contains(previous) ? previous.textContent : null;
      notice.replaceChildren();
      notice.hidden = !group || group.mode === "photo" && !!group.members;
      if (notice.hidden) return;
      closePicker(false);
      const info = MODES[group.mode], host = group.host === game.me();
      notice.dataset.stage = group.stage;
      headline = element("h2", info.icon + " " + info.label, notice);
      if (group.stage === "offer") {
        const description = game.name(group.host) + " t’invite. " + info.text;
        if (!keepFocus) message.textContent = description;
        element("p", description, notice);
        action("Accepter", notice, () => controller.answer(true), true);
        action("Décliner", notice, () => controller.answer(false));
      } else if (group.stage === "lobby") {
        const list = element("ul", "", notice);
        for (const id of group.targets) element("li", game.name(id) + " · " + (group.agreed.has(id) ? "Prêt" : group.declined?.has(id) ? "Décliné" : "En attente"), list);
        const start = action("Lancer", notice, () => {
          if (!controller.launch()) game.flash(info.pair ? "Placez-vous à portée de bras." : "Il faut au moins un participant prêt à proximité.");
        }, true);
        start.disabled = !group.agreed.size || group.launching;
        action("Annuler", notice, () => controller.stop());
      } else {
        const line = group.members ? info.text : "Prêt. " + game.name(group.host) + " va donner le départ.";
        element("p", line, notice);
        action(host ? "Terminer" : "Quitter", notice, () => controller.stop());
      }
      if (keepFocus) [...notice.querySelectorAll("button")].find((button) => button.textContent === keepFocus)?.focus({ preventScroll: true });
    }

    const controller = create({
      ...game,
      changed,
      photo: (group) => {
        closePicker(false);
        game.photo(group, () => {
          if (controller.state()?.key === group.key && game.now() < group.startAt) controller.stop();
        });
      },
    });

    document.addEventListener("keydown", (event) => {
      if (tools.hidden) {
        if (event.key === "Enter" && notice.contains(event.target)) event.stopImmediatePropagation();
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        closePicker();
        return;
      }
      if (!tools.contains(event.target)) return;
      event.stopImmediatePropagation();
      if (event.key !== "Tab") return;
      const controls = [...tools.querySelectorAll("button:enabled,input:enabled")];
      if (!controls.length) return;
      const at = controls.indexOf(document.activeElement);
      const next = controls[(at + (event.shiftKey ? -1 : 1) + controls.length) % controls.length];
      event.preventDefault();
      next.focus();
    }, true);

    function step() {
      controller.step();
      const group = controller.state();
      if (group?.stage === "countdown" && !notice.hidden) {
        const title = MODES[group.mode].label, seconds = Math.max(0, Math.ceil((group.when - game.now()) / 1000));
        const text = seconds ? title + " · " + seconds : title;
        if (headline.textContent !== text) headline.textContent = text;
      }
    }

    function draw(ctx) {
      const group = controller.state(), now = game.now();
      if (!group?.members || group.mode === "photo") return;
      const marked = group.members.map((id) => game.position(id)).filter(Boolean);
      if (marked.length < 2) return;
      const lead = game.position(group.host);
      if (!lead) return;
      ctx.save();
      ctx.strokeStyle = "#ffda79";
      ctx.fillStyle = "#ffedb2";
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = window.kafMotionReduced ? 0.9 : 0.72 + Math.sin(now / 310) * 0.17;
      if (group.mode === "poignee" && group.stage === "active" && game.contact?.(marked)) {
        const [a, b] = marked;
        const age = Math.max(0, now - group.startAt);
        const reach = Math.min(1, age / 300, (group.until - now) / 300);
        const gripX = (a.x + b.x) / 2;
        const gripY = Math.min(a.y - a.height * .45, b.y - b.height * .45)
          + (window.kafMotionReduced ? 0 : Math.sin(age / 55) * 4);
        for (const [person, other] of [[a, b], [b, a]]) {
          const direction = Math.sign(other.x - person.x) || 1;
          const shoulderX = person.x + direction * 13, shoulderY = person.y - person.height * .42;
          const handX = shoulderX + (gripX - shoulderX) * reach;
          const handY = shoulderY + (gripY - shoulderY) * reach;
          ctx.beginPath(); ctx.moveTo(shoulderX, shoulderY);
          ctx.quadraticCurveTo((shoulderX + handX) / 2, handY + 10, handX, handY);
          ctx.lineCap = "round";
          ctx.strokeStyle = "#201321"; ctx.lineWidth = 9; ctx.stroke();
          ctx.strokeStyle = person.color; ctx.lineWidth = 5; ctx.stroke();
          ctx.beginPath(); ctx.arc(handX, handY, 5, 0, Math.PI * 2);
          ctx.fillStyle = person.color; ctx.fill();
          ctx.strokeStyle = "#201321"; ctx.lineWidth = 1.3; ctx.stroke();
        }
        ctx.strokeStyle = "#ffda79"; ctx.lineWidth = 2.5;
      }
      if (group.mode === "cercle" || group.mode === "chenille") {
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        if (group.mode === "cercle") ctx.ellipse(lead.x, lead.y + 2, 92, 24, 0, 0, Math.PI * 2);
        else {
          ctx.moveTo(lead.x, lead.y + 5);
          ctx.lineTo(lead.x - 34 * (marked.length - 1) * lead.facing, lead.y + 5);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }
      for (const person of marked) {
        ctx.beginPath();
        ctx.ellipse(person.x, person.y + 1, person.id === group.host ? 20 : 14, 5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    return Object.freeze({ ...controller, open, step, draw });
  }

  window.WorldGroupe = Object.freeze({ create, mount, dancePose, modes: MODES });
})();
