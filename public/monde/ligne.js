/* La ligne de train du Kafmonde : la Gare Kafville (à gauche) et la gare d'Armadillo (à droite). Un seul train,
   un seul horaire, sur l'horloge commune (tout le monde voit le même train au même moment). Le tour :
   - l'aller : il arrive de nulle part par la gauche, s'arrête à Kafville, repart vers la droite ; 8 s après être
     sorti de l'écran, il entre à Armadillo par la droite (on y voit la voie de l'autre côté), s'arrête, repart vers
     la gauche, vers nulle part ;
   - une pause sans train ;
   - le retour : il arrive de nulle part par la gauche à Armadillo, s'arrête, repart vers la droite ; 8 s après,
     il entre à Kafville par la droite, s'arrête, repart vers la gauche, vers nulle part ;
   - une autre pause, et ça recommence.
   Le tour dure de 6 à 8 minutes, au hasard, mais le même hasard pour tout le monde : il est tiré de son numéro.
   Les tours se suivent depuis EPOCH, chacun avec sa durée (en secondes entières, pour que tout le monde tombe pile
   au même endroit) ; ce qui dépasse le tour le plus court va dans les pauses.
   Chaque gare décrit un passage dans son repère à elle (gare.js, armagare.js) : PERIOD s qui finissent au départ,
   phase = PERIOD - (temps jusqu'au départ), puis les T.leave s où il sort de l'écran (phase 0 → T.leave). Entre
   deux passages, phase attend à HOLD (personne ne bouge ni ne parle) plutôt que de sauter ; quand deux passages se
   suivent de près, elle saute directement, une fois le train sorti, à ce que le suivant demande (gap : leur écart). */
(() => {
  const PERIOD = 180;
  const HOLD = 48;
  // Pour chaque gare : de l'entrée du train (T.arrive) à son départ, et le temps qu'il met à sortir de l'écran.
  const STOPS = { gare: { dwell: 29, leave: 10 }, armagare: { dwell: 31, leave: 12 } };
  const TRAVEL = 8;            // d'une gare à l'autre, de l'écran quitté à l'entrée dans l'autre
  const PAUSE = 90;            // la pause la plus courte, sans train, après le dernier arrêt d'un sens
  const LONGEST = 480;         // le tour le plus long (le plus court, SHORTEST, fait 6 min avec ces réglages)
  const EPOCH = 1790812800;    // le début du tour 0 : le 1er octobre 2026, minuit UTC
  // dir : 1 vers la droite, -1 vers la gauche. null : la pause.
  const LEGS = [["gare", 1], ["armagare", -1], null, ["armagare", 1], ["gare", -1], null];

  // Le tour le plus court ; half : 0 avant la première pause, 1 après (le retour, décalé par sa rallonge).
  const visits = { gare: [], armagare: [] };
  let at = 0;
  let half = 0;
  LEGS.forEach((leg, i) => {
    if (!leg) {
      at += PAUSE - TRAVEL;
      half = 1;
      return;
    }
    const [id, dir] = leg;
    const departure = at + STOPS[id].dwell;
    // Où il emmène ceux qui montent : la gare suivante, s'il y en a une avant la pause.
    const to = LEGS[i + 1]?.[0] || null;
    visits[id].push({ at: departure, dir, to, half });
    at = departure + STOPS[id].leave + TRAVEL;
  });
  const SHORTEST = at;

  // Un nombre entre 0 et 1 tiré de k, toujours le même.
  function chance(k) {
    let x = Math.imul(k ^ 0x9e3779b9, 0x85ebca6b);
    x ^= x >>> 13;
    x = Math.imul(x, 0xc2b2ae35);
    x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
  }
  // La durée du tour k, et la part de sa rallonge qui va à la première pause (le reste va à la seconde).
  const length = (k) => SHORTEST + Math.floor(chance(2 * k) * (LONGEST - SHORTEST + 1));
  // Le début du tour k : on avance (ou recule) d'un tour à la fois depuis le dernier calculé.
  const cursor = { k: 0, from: EPOCH };
  function lap(k) {
    while (cursor.k < k) cursor.from += length(cursor.k++);
    while (cursor.k > k) cursor.from -= length(--cursor.k);
    return { from: cursor.from, first: (length(k) - SHORTEST) * chance(2 * k + 1) };
  }
  // Le tour en cours à t.
  function lapAt(t) {
    let k = cursor.k + Math.floor((t - cursor.from) / LONGEST);
    while (lap(k + 1).from <= t) k += 1;
    while (lap(k).from > t) k -= 1;
    return k;
  }

  // Les départs d'une gare autour de t : le dernier passé et le suivant. n compte les passages de cette gare.
  function around(id, t) {
    const list = visits[id];
    const k0 = lapAt(t);
    let prev = null;
    let next = null;
    for (let k = k0 - 1; k <= k0 + 1 && !next; k += 1) {
      const { from, first } = lap(k);
      list.forEach((v, i) => {
        const d = { at: from + v.at + v.half * first, dir: v.dir, to: v.to, n: k * list.length + i };
        if (d.at <= t) prev = d;
        else if (!next) next = d;
      });
    }
    return { prev, next };
  }

  // Le passage du moment dans une gare : celui qui sort de l'écran, sinon le prochain. phase dans son repère.
  function visit(id, t) {
    const { prev, next } = around(id, t);
    const since = t - prev.at;
    const gap = next.at - prev.at;
    if (since < STOPS[id].leave) return { phase: since, departure: prev.at, dir: prev.dir, to: prev.to, n: prev.n, gap };
    const phase = Math.max(Math.min(since, HOLD), PERIOD - (next.at - t));
    return { phase, departure: next.at, dir: next.dir, to: next.to, n: next.n, gap };
  }

  // Le prochain départ d'une gare (dans un sens donné, si dir).
  function next(id, t, dir) {
    let d = around(id, t).next;
    while (dir && d.dir !== dir) d = around(id, d.at).next;
    return d;
  }

  // Le départ le plus proche (passé ou à venir) : les voyageurs du décor vivent autour de lui.
  function nearest(id, t) {
    const { prev, next } = around(id, t);
    return t - prev.at < next.at - t ? prev : next;
  }

  // Le sens dans lequel arrive le train qui amène des voyageurs dans cette gare.
  const arriving = (id) => LEGS.find((leg, i) => leg?.[0] === id && LEGS[i - 1])?.[1] ?? 1;

  window.KafLine = { PERIOD, STOPS, TRAVEL, lapAt, visit, next, nearest, arriving };
})();
