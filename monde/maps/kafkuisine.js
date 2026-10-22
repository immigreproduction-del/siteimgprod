/* La Kafkuisine — la deuxième pièce de l'Appartakaf, à droite du Kafkanap. Le décor est la vraie photo
   de la cuisine de Kafkalino, prise sur son stream, laissée telle quelle : on la recadre seulement pour
   faire sortir l'interface du stream (pseudo, SUBGOAL) par le haut. Les persos y sont minuscules et
   tout ce qu'on voit se piétine.
   Chemins : carrelage → paniers du chariot → poignée → couvercle de la poubelle (ou d'un bond sur sa
   pédale) → radiateur → rebord de la fenêtre de toit → son cadre ; radiateur → sac de courses → plan de
   travail. Le plan de travail se gagne aussi en grimpant au torchon (↑) : égouttoir → manche de la poêle
   → saladiers ; évier → planche à découper → cafetière (↓ pour s'y asseoir) → blender → hotte ; planche →
   bord du plan de travail → plaques de cuisson. Bord gauche : le Kafkanap. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const { W, H } = Maps;

  // La photo fait 1920 × 1080. On en garde une bande 16:9 sous l'interface du stream (y ≥ 120),
  // ramenée à la carte : 1 px de carte = 4/3 px de photo. Les positions ci-dessous sont en px de carte.
  const CROP = { x: 0, y: 120, w: (960 * 16) / 9, h: 960 };

  // Une ligne brisée (de gauche à droite) → ses segments de surface.
  const path = (points, extra = {}) => points.slice(1).map(([x2, y2], i) => {
    const [x1, y1] = points[i];
    return { x1, y1, x2, y2, ...extra };
  });

  // ---------- Géométrie ----------

  const FLOOR = 655;
  // Le carrelage s'arrête aux meubles bas : un mur invisible (un sol plein étroit, plus haut que le
  // sommet d'un saut) empêche de passer de là sur les plaques. Il reste sous le plan de travail, qu'on
  // gagne par le torchon. Derrière lui, au niveau des plaques, un sol rattrape ceux qui en tombent.
  const WALL = { x: 700, top: 470 };
  const HOB = 652;

  const surfaces = [
    { x1: -40, x2: WALL.x, y1: FLOOR, y2: FLOOR, solid: true },
    { x1: WALL.x, x2: WALL.x + 2, y1: WALL.top, y2: WALL.top, solid: true },
    { x1: WALL.x + 2, x2: W + 40, y1: HOB, y2: HOB, solid: true },
    // Le ventilateur.
    { x1: 22, x2: 78, y1: 451, y2: 451 },
    // Le chariot : trois paniers, le saladier du haut, la râpe et la poignée en bois.
    ...path([[115, 607], [275, 595]]),
    ...path([[105, 515], [260, 500]]),
    ...path([[90, 422], [250, 407]]),
    ...path([[95, 362], [190, 355]]),
    { x1: 196, x2: 242, y1: 372, y2: 372 },
    ...path([[85, 346], [243, 332]]),
    // La poubelle : couvercle bombé, et sa pédale qui fait rebondir jusque dessus.
    ...path([[280, 385], [305, 368], [330, 362], [355, 366], [383, 384]]),
    { x1: 362, x2: 382, y1: 599, y2: 599, bounce: 1180 },
    // Le radiateur, puis le sac de courses dans la caisse bleue.
    { x1: 386, x2: 495, y1: 348, y2: 348 },
    ...path([[468, 430], [572, 425]]),
    // La fenêtre de toit : le rebord de l'embrasure (on peut s'y asseoir), puis le bas du cadre.
    { x1: 262, x2: 510, y1: 262, y2: 262, seat: true },
    ...path([[262, 172], [490, 170]]),
    // Le plan de travail devant l'égouttoir, le manche de la poêle, les deux saladiers.
    { x1: 552, x2: 692, y1: 333, y2: 333 },
    ...path([[548, 273], [615, 272]]),
    ...path([[722, 232], [745, 219], [765, 216], [788, 222]]),
    ...path([[612, 152], [638, 139], [665, 134], [690, 137], [712, 150]]),
    // Le fond de l'évier, la planche à découper (son bord du fond, puis celui de droite qui descend).
    { x1: 694, x2: 888, y1: 425, y2: 425 },
    ...path([[707, 452], [860, 437], [968, 553]]),
    // La cafetière (on s'assoit dessus), le couvercle du blender, la hotte.
    { x1: 898, x2: 946, y1: 312, y2: 312, seat: true },
    ...path([[948, 326], [1030, 321]]),
    ...path([[896, 178], [W + 40, 312]]),
    // Le plan de travail sous le blender, puis son bord le long du mur jusqu'au-dessus des plaques.
    ...path([[972, 522], [1095, 522], [1225, 622]]),
  ];

  // Le torchon pendu au tiroir : on y grimpe (↑) jusqu'au plan de travail.
  const climbs = [{ x1: 628, x2: 678, y1: 333, y2: FLOOR + 2 }];

  // ---------- Décor ----------

  function paintSky(ctx) {
    const photo = Maps.kafkuisine?.img?.photo;
    if (!photo) {
      ctx.fillStyle = "#3a3d38";
      ctx.fillRect(0, 0, W, H);
      return;
    }
    ctx.drawImage(photo, CROP.x, CROP.y, CROP.w, CROP.h, 0, 0, W, H);
  }

  Maps.define({
    id: "kafkuisine",
    name: "La Kafkuisine",
    indoor: true,
    art: { photo: "/assets/monde/appartakaf/kafkuisine.webp?v=1" },
    spawn: { x: 40, y: FLOOR, d: 1 },
    surfaces,
    climbs,
    exits: [{ side: "left", to: "kafkanap", spawn: { x: 1240, y: 690, d: -1 } }],
    paintSky,
  });
})();
