/* Kafmonde — les habitants : quelques personnages du Kafmonde qui vivent leur journée, d'un lieu à l'autre selon
   l'heure de Paris. Mémé Biscotte prend son café le matin au Kafé, fait ses courses, passe l'après-midi sur la place ;
   le facteur commence sa tournée par la forêt ; Pépito file à la plage après l'école… La nuit, ils dorment (ils ne sont nulle part).

   Tout se déduit de l'horloge commune (t, en secondes) : chez chacun, le même habitant est au même endroit, marche vers
   la même place et dit la même phrase au même moment, sans rien demander au serveur. Ce ne sont pas des joueurs : on ne
   clique pas dessus, ils ne comptent pas dans le monde présent ; app.js les ajoute seulement à ceux qu'on dessine.

   Sur une carte, ils se promènent sur son sol principal (lane : le plus long sol continu du bas, plat ou en pente) : un but tiré au hasard toutes les STROLL secondes, ils y vont à pied puis restent là. */
(() => {
  "use strict";

  const STROLL = 13;
  const SPEED = 105;
  const TALK = 38;

  // Les lieux où ils vont : de plain-pied (pas de 2,5D, où il faudrait marcher en profondeur).
  const PLACES = new Set(["kafville", "kafe", "plage", "toits", "foret"]);

  // L'heure (de Paris) où chacun arrive quelque part ; null : il dort, ou il est ailleurs.
  const PEOPLE = [
    {
      id: "meme", perso: 5, name: "Mémé Biscotte", look: { c: 6, e: 1, h: 4, p: 0 },
      day: [[7.5, "kafe"], [9.5, "toits"], [11, "kafville"], [12.5, null], [14, "kafville"], [16.5, "plage"], [18.5, "kafville"], [20, null]],
      lines: ["Bonjour mon petit.", "De mon temps, c'était mieux.", "Tu manges assez, toi ?", "Quel temps !", "Je cherche mes lunettes."],
    },
    {
      id: "facteur", perso: 2, name: "Jean-Kaf le facteur", look: { c: 2, e: 0, h: 3, p: 0 },
      day: [[7, "foret"], [8.5, "kafville"], [10, "toits"], [11, "kafe"], [12, "foret"], [14, "kafville"], [16, "plage"], [17.5, "foret"], [19, null]],
      lines: ["Du courrier pour personne.", "Encore une lettre de Kafkalino.", "Signez ici. Non, là.", "Ma tournée n'en finit pas."],
    },
    {
      id: "pepito", perso: 9, name: "Pépito", look: { c: 10, e: 2, h: 7, p: 0 },
      day: [[8, null], [12, "kafville"], [13.5, "plage"], [16.5, "kafville"], [18, "toits"], [19, "plage"], [20.5, null]],
      lines: ["On fait la course ?", "J'ai trouvé un caillou !", "T'es qui toi ?", "Chat, c'est toi !", "J'ai faim."],
    },
    {
      id: "merguez", perso: 3, name: "Tonton Merguez", look: { c: 0, e: 1, h: 2, p: 0 },
      day: [[10, "toits"], [11.5, "kafville"], [13, "kafe"], [15, "plage"], [18, "kafe"], [20, "kafville"], [21.5, "kafe"], [23.5, null]],
      lines: ["Ça sent le barbecue, non ?", "Je connais un raccourci.", "On se fait une partie de pétanque ?", "Ah, la belle vie."],
    },
    {
      id: "josette", perso: 7, name: "Josette", look: { c: 4, e: 0, h: 6, p: 0 },
      day: [[9, null], [14, "kafville"], [15.5, "toits"], [17, "kafe"], [19, "foret"], [20, "kafville"], [22, "kafe"], [1, null]],
      lines: ["Tu as entendu la dernière ?", "Je ne dis rien, mais…", "Il paraît qu'il y a une fête à minuit.", "Moi, je sais tout."],
    },
  ];

  // Un peu plus de phrases selon le lieu et l'heure, mêlées aux leurs.
  const PLACE_LINES = {
    kafe: ["Un café serré, s'il vous plaît.", "Il est bon, ce matin."],
    kafville: ["Belle journée, hein.", "Les pommes sont mûres ?", "Le cochon flotte toujours."],
    plage: ["Elle est bonne ?", "J'ai oublié la crème."],
    toits: ["Belle vue d'ici.", "Un Kafé, ça te dit ?"],
    foret: ["Chut, écoute les oiseaux.", "Je ramasse des champignons."],
  };
  const hourLine = (h) => (h < 11 ? "Bonjour !" : h < 18 ? "Salut !" : "Bonsoir.");

  const hash = (text) => {
    let h = 2166136261;
    for (const ch of String(text)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return ((h >>> 0) % 10007) / 10007;
  };

  // Où est-il à cette heure ? Le dernier créneau commencé (la journée boucle sur minuit).
  function placeOf(who, hour) {
    let at = null;
    for (const slot of who.day) if (slot[0] <= hour && (!at || slot[0] > at[0])) at = slot;
    // Avant le premier créneau du jour : le dernier de la veille.
    if (!at) for (const slot of who.day) if (!at || slot[0] > at[0]) at = slot;
    return at[1];
  }

  // Le sol où se promener : le plus long sol continu du bas de la carte, plat (un plancher) ou fait de petits bouts en
  // pente (un terrain : la colline de l'Accueil), sans marche trop raide (la berge d'une mare coupe le chemin). Ni
  // plateforme spéciale, ni eau, ni glisse. { x1, x2, at(x) : y du sol, on(x) : la surface } ; gardé une fois trouvé.
  const plain = (s) => Number.isFinite(s.x1) && Number.isFinite(s.y1) && !(s.hold || s.keep || s.hidden || s.move || s.glide || s.slip || s.ice || s.bounce || s.stairs || s.seat);
  const lanes = new Map();
  // Tous les sols assez longs (les deux rives de la mare), le plus long d'abord ; lane : le plus long.
  function runs(map) {
    // Seulement dans leurs lieux (PLACES), et pas sur une carte qui dessine elle-même ses persos ou immobile.
    if (!map || !PLACES.has(map.id) || map.drawsPeople || map.still) return [];
    if (!lanes.has(map)) lanes.set(map, groundOf(map, 260));
    return lanes.get(map);
  }
  const lane = (map) => runs(map)[0] || null;
  function groundOf(map, least) {
    const parts = (map.surfaces || []).filter((s) => plain(s) && Math.max(s.y1, s.y2) > 720 * 0.5).sort((l, r) => l.x1 - r.x1);
    const found = [];
    const keep = (run) => { if (run[run.length - 1].x2 - run[0].x1 > least) found.push(run); };
    // Des bouts qui se suivent (le bout de l'un est le début de l'autre), sans pente de plus de 1 pour 1.
    const used = new Set();
    for (const first of parts) {
      if (used.has(first)) continue;
      const run = [first];
      used.add(first);
      for (;;) {
        const last = run[run.length - 1];
        const next = parts.find((o) => !used.has(o) && Math.abs(o.x1 - last.x2) < 3 && Math.abs(o.y1 - last.y2) < 4 && Math.abs(o.y2 - o.y1) <= (o.x2 - o.x1));
        if (!next) break;
        used.add(next);
        run.push(next);
      }
      if (Math.abs(first.y2 - first.y1) <= first.x2 - first.x1) keep(run);
    }
    const walls = map.walls || [14, 1266];
    return found.map((run) => {
      const on = (x) => run.find((o) => x >= o.x1 && x <= o.x2) || (x < run[0].x1 ? run[0] : run[run.length - 1]);
      const at = (x) => { const o = on(x); const u = clamp((x - o.x1) / Math.max(1, o.x2 - o.x1), 0, 1); return o.y1 + (o.y2 - o.y1) * u; };
      return { x1: Math.max(run[0].x1, walls[0]) + 50, x2: Math.min(run[run.length - 1].x2, walls[1]) - 50, at, on };
    }).filter((l) => l.x2 - l.x1 > 120)
      // Le sol, pas un meuble : seulement les sols à moins de 120 px du plus bas (une banquette, un comptoir sont plus haut).
      .filter((l, i, all) => l.at((l.x1 + l.x2) / 2) > Math.max(...all.map((o) => o.at((o.x1 + o.x2) / 2))) - 120)
      .sort((l, r) => (r.x2 - r.x1) - (l.x2 - l.x1));
  }
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  // Le sol sous x (pour ce qui tombe : la pluie de Kafky) : la plus haute surface ordinaire du bas de l'écran.
  function floorAt(map, x) {
    let y = null;
    for (const s of map?.surfaces || []) {
      if (!plain(s) || x < s.x1 || x > s.x2) continue;
      const sy = s.y1 + (s.y2 - s.y1) * ((x - s.x1) / Math.max(1, s.x2 - s.x1));
      if (sy > 720 * 0.45 && (y === null || sy < y)) y = sy;
    }
    return y ?? 690;
  }

  // Ce qu'il fait au temps t : sa place, son sens, s'il marche.
  function stroll(who, ln, t) {
    const seed = hash(who.id) * STROLL;
    const k = Math.floor((t + seed) / STROLL);
    const into = (t + seed) - k * STROLL;
    const spot = (n) => ln.x1 + hash(`${who.id}·${n}`) * (ln.x2 - ln.x1);
    const from = spot(k - 1);
    const to = spot(k);
    const walk = Math.abs(to - from) / SPEED;
    if (into < walk) {
      const u = into / walk;
      return { x: from + (to - from) * u, d: to >= from ? 1 : -1, moving: true };
    }
    // À l'arrêt, il regarde vers le milieu de la salle, ou vers là d'où il vient.
    return { x: to, d: hash(`${who.id}·d·${k}`) < 0.5 ? (to >= from ? 1 : -1) : to < (ln.x1 + ln.x2) / 2 ? 1 : -1, moving: false };
  }

  // Les personnages, faits une fois (corps et animation comme un joueur, pour Art.drawCharacter).
  const made = new Map();
  function personOf(who) {
    let person = made.get(who.id);
    if (person) return person;
    const body = window.WorldPhysics?.create ? window.WorldPhysics.create({ x: 0, y: 0, d: 1 }) : { x: 0, y: 0, vx: 0, vy: 0, d: 1 };
    body.time = 0;
    person = {
      id: `habitant-${who.id}`, name: who.name, look: who.look, habitant: true, body, offsetX: 0, offsetY: 0, bubbles: [], emote: null, xp: 0,
      anim: { walk: 0, climb: 0, blinkAt: 0, blinkUntil: 0, turn: 1, breath: hash(who.id) * 6, still: 0 },
    };
    made.set(who.id, person);
    return person;
  }

  // Ceux qui sont ici maintenant, placés et animés. now : performance.now() (clignements, bulles).
  let here = new Set();
  let shownMap = null;
  function list(mapId, map, t, dt, now) {
    const Sky = window.WorldSky;
    if (!map || !Sky?.parisHour) return [];
    const all = runs(map);
    if (!all.length) return [];
    const hour = Sky.parisHour(t);
    const out = [];
    const seen = new Set();
    for (const who of PEOPLE) {
      if (placeOf(who, hour) !== mapId) continue;
      const person = personOf(who);
      // Chacun son coin (une rive ou l'autre), le même chez tous.
      const ln = all[Math.floor(hash(`${who.id}·${mapId}`) * all.length)];
      const { x, d, moving } = stroll(who, ln, t);
      const body = person.body;
      // Il vient d'arriver (ou nous) : il apparaît comme un joueur qui entre.
      if (!here.has(who.id) || shownMap !== map) { person.appear = now; person.bubbles = []; }
      seen.add(who.id);
      if (!person.look.p && who.perso) {
        const kinds = window.WorldPersos?.LIST || [];
        if (kinds.length > 1) person.look = { ...who.look, p: kinds[1 + (who.perso % (kinds.length - 1))].value };
      }
      body.prevX = body.x = x;
      body.prevY = body.y = ln.at(x);
      body.vx = moving ? d * SPEED : 0;
      body.vy = 0;
      // Une carte peut les faire danser (la fête du Kafé) : elle le redit à chaque image.
      body.dance = false;
      body.d = d;
      body.ground = ln.on(x);
      const anim = person.anim;
      anim.walk += moving ? SPEED * dt * 0.052 : 0;
      if (!moving) anim.walk += (Math.round(anim.walk / Math.PI) * Math.PI - anim.walk) * Math.min(1, dt * 12);
      anim.turn += (d - anim.turn) * Math.min(1, dt * 14);
      anim.breath += dt;
      if (now > anim.blinkAt) { anim.blinkUntil = now + 130; anim.blinkAt = now + 1800 + hash(`${who.id}${Math.floor(now)}`) * 4200; }
      // Une phrase de temps en temps (pas toujours), la même chez tous.
      const beat = Math.floor((t + hash(`${who.id}·parle`) * TALK) / TALK);
      if (person.said !== beat) {
        const fresh = person.said !== undefined;
        person.said = beat;
        if (fresh && hash(`${who.id}·${beat}`) < 0.55) {
          const pool = [...who.lines, ...(PLACE_LINES[mapId] || []), hourLine(hour)];
          const text = pool[Math.floor(hash(`${who.id}·quoi·${beat}`) * pool.length)];
          person.bubbles = [{ text, at: now, until: now + 3600 + text.length * 40 }];
        }
      }
      person.bubbles = person.bubbles.filter((bubble) => bubble.until > now);
      out.push(person);
    }
    here = seen;
    shownMap = map;
    return out;
  }

  window.WorldHabitants = { list, lane, floorAt, placeOf, PEOPLE };
})();
