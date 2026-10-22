/* Le Kafkanap — la première pièce de l'Appartakaf, dans le château du Bon Roi (on y entre par la
   grande porte de Kafville). Le décor est la vraie photo du canapé de Kafkalino, prise sur son stream,
   laissée telle quelle : on la recadre seulement pour faire sortir l'interface du stream (pseudo,
   SUBGOAL) par le haut. Les persos y sont minuscules et tout ce qu'on voit se piétine.
   Chemins : assise (↓ pour s'asseoir) → on grimpe aux coussins (↑) → dossier → clap (↓ pour s'y
   asseoir) ; coin du dossier → lampe boule ; dossier → accoudoir droit → parquet.
   Bord gauche : Kafville ; bord droit : la Kafkuisine. */
(() => {
  "use strict";

  const Maps = window.WorldMaps;
  const { W, H } = Maps;

  // La photo fait 1920 × 1080. On en garde une bande 16:9 sous l'interface du stream (y ≥ 120),
  // ramenée à la carte : 1 px de carte = 4/3 px de photo. Les positions ci-dessous sont en px de carte.
  const CROP = { x: 106, y: 120, w: (960 * 16) / 9, h: 960 };

  // Une ligne brisée (de gauche à droite) → ses segments de surface.
  const path = (points, extra = {}) => points.slice(1).map(([x2, y2], i) => {
    const [x1, y1] = points[i];
    return { x1, y1, x2, y2, ...extra };
  });

  // Le haut de la lampe boule : un arc de son cercle (centre 1215, 332 ; rayon 114).
  const LAMP = { x: 1215, y: 332, r: 114 };
  const lampTop = [1122, 1135, 1150, 1170, 1195, 1215, 1240, 1270, 1300]
    .map((x) => [x, Math.round(LAMP.y - Math.sqrt(LAMP.r ** 2 - (x - LAMP.x) ** 2))]);

  // ---------- Géométrie ----------

  const surfaces = [
    // L'assise, qui suit la courbe du canapé, puis le parquet à droite derrière l'accoudoir.
    ...path([[-40, 668], [150, 655], [330, 636], [520, 622], [760, 620], [960, 628], [1100, 645]], { solid: true, seat: true }),
    ...path([[1100, 645], [1217, 690], [W + 40, 690]], { solid: true }),
    // Le haut du dossier, son coin arrondi, puis l'arête de l'accoudoir droit jusqu'au-dessus du parquet.
    ...path([[-40, 337], [0, 330], [100, 312], [200, 302], [300, 295], [400, 288], [520, 280], [650, 274],
      [790, 269], [950, 266], [980, 283], [1000, 308], [1015, 345], [1060, 398], [1110, 450], [1160, 515],
      [1195, 580], [1217, 650]]),
    // Coussins de gauche : le velours rouge devant, le rayé derrière.
    ...path([[0, 465], [75, 455], [165, 455], [178, 460]]),
    ...path([[150, 421], [210, 415], [260, 402], [272, 400]]),
    // Coussins de droite : le rayé, puis le gros velours rouge qui rejoint l'accoudoir.
    ...path([[655, 363], [700, 368], [790, 383]]),
    ...path([[795, 352], [870, 372], [950, 393], [1058, 396]]),
    // Le clap, debout sur le dossier : on peut s'asseoir dessus.
    { x1: 795, x2: 962, y1: 131, y2: 131, seat: true },
    ...path(lampTop),
  ];

  // On grimpe aux coussins (↑ devant) : velours rouge à gauche, rayé et velours rouge à droite.
  const climbs = [
    { x1: 70, x2: 150, y1: 456, y2: 663 },
    { x1: 660, x2: 700, y1: 366, y2: 624 },
    { x1: 965, x2: 1045, y1: 395, y2: 642 },
  ];

  // ---------- Décor ----------

  function paintSky(ctx) {
    const photo = Maps.kafkanap?.img?.photo;
    if (!photo) {
      ctx.fillStyle = "#3a3733";
      ctx.fillRect(0, 0, W, H);
      return;
    }
    ctx.drawImage(photo, CROP.x, CROP.y, CROP.w, CROP.h, 0, 0, W, H);
  }

  Maps.define({
    id: "kafkanap",
    name: "Le Kafkanap",
    indoor: true,
    art: { photo: "/assets/monde/appartakaf/kafkanap.webp?v=1" },
    spawn: { x: 90, y: 659, d: 1 },
    surfaces,
    climbs,
    exits: [
      { side: "left", to: "kafville", spawn: { x: 165, y: 427, d: 1 } },
      { side: "right", to: "kafkuisine", spawn: { x: 40, y: 655, d: 1 } },
    ],
    paintSky,
  });
})();
