/* La ligne de train du Kafmonde : la Gare Kafville (à gauche) et la gare d'Armadillo (à droite). Un seul train,
   un seul horaire, sur l'horloge commune (tout le monde voit le même train au même moment). Le tour :
   - l'aller : il arrive de nulle part par la gauche, s'arrête à Kafville, repart vers la droite ; 23 s après être
     sorti de l'écran, il entre à Armadillo par la gauche, s'arrête, repart vers la droite, vers nulle part ;
   - 1 min 15 sans train ;
   - le retour : il arrive de nulle part par la droite à Armadillo, s'arrête, repart vers la gauche ; 23 s après,
     il entre à Kafville par la droite, s'arrête, repart vers la gauche, vers nulle part ;
   - 1 min 15 sans train, et ça recommence.
   Chaque gare décrit un passage dans son repère à elle (gare.js, armagare.js) : PERIOD s qui finissent au départ,
   phase = PERIOD - (temps jusqu'au départ), puis les T.leave s où il sort de l'écran (phase 0 → T.leave). Entre
   deux passages, phase attend à HOLD (personne ne bouge ni ne parle) plutôt que de sauter ; quand deux passages se
   suivent de près, elle saute directement, une fois le train sorti, à ce que le suivant demande (gap : leur écart). */
(() => {
  const PERIOD = 180;
  const HOLD = 48;
  // Pour chaque gare : de l'entrée du train (T.arrive) à son départ, et le temps qu'il met à sortir de l'écran.
  const STOPS = { gare: { dwell: 29, leave: 10 }, armagare: { dwell: 31, leave: 12 } };
  const TRAVEL = 23;           // d'une gare à l'autre, de l'écran quitté à l'entrée dans l'autre
  const PAUSE = 75;            // sans train, après le dernier arrêt d'un sens
  // dir : 1 vers la droite, -1 vers la gauche. null : la pause.
  const LEGS = [["gare", 1], ["armagare", 1], null, ["armagare", -1], ["gare", -1], null];

  const visits = { gare: [], armagare: [] };
  let at = 0;
  LEGS.forEach((leg, i) => {
    if (!leg) {
      at += PAUSE - TRAVEL;
      return;
    }
    const [id, dir] = leg;
    const departure = at + STOPS[id].dwell;
    // Où il emmène ceux qui montent : la gare suivante, s'il y en a une avant la pause.
    const to = LEGS[i + 1]?.[0] || null;
    visits[id].push({ at: departure, dir, to });
    at = departure + STOPS[id].leave + TRAVEL;
  });
  const LOOP = at;

  // Les départs d'une gare autour de t : le dernier passé et le suivant. n compte les passages de cette gare.
  function around(id, t) {
    const list = visits[id];
    const lap = Math.floor(t / LOOP);
    let prev = null;
    let next = null;
    for (let l = lap - 1; l <= lap + 1 && !next; l += 1) {
      list.forEach((v, k) => {
        const d = { at: l * LOOP + v.at, dir: v.dir, to: v.to, n: l * list.length + k };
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

  window.KafLine = { PERIOD, LOOP, STOPS, visit, next, nearest, arriving };
})();
