/* Les Pistes — les dessins des bêtes et des machines (le comportement est dans piste.js).
   Tous dessinés à l'encre, comme l'illustration : un aplat, une ombre et un reflet découpés dans la forme, un trait
   d'encre épais autour. Chaque fonction dessine à l'origine, les pieds (ou les chenilles) sur y = 0, tournée vers la
   droite : l'appelant place, retourne (scale(-1, 1)) et met à l'échelle.
   - marmot(c, pose) : la marmotte (pose.stand 0 accroupie → 1 debout, look, mouth, blink) ; burrowBack / burrowFront :
     son trou dans la neige (le corps passe entre les deux, pose.up la fait sortir).
   - crow(c, pose) : un corbeau posé (pose.open : le bec ouvert) ou en vol (pose.flap : la phase des ailes).
   - chamois(c, pose) : walk (phase des pattes), moving, look (tête tournée vers nous), jump (pattes repliées), graze.
   - fox(c, pose) : walk, moving, sniff (le nez dans la neige), look.
   - dog(c, pose) : le chien du secours, sa veste rouge : mode "lie" | "sit" | "trot", wag, bark, walk, look.
   - groomer(c, pose) : la dameuse (tread : la distance parcourue, light : la nuit, beacon : le gyrophare).
   - heli(c, pose) : l'hélico du secours (rotor : l'angle des pales).
   - board(c, colors) : une planche de snow ; torch(c, t, seed) : une torche allumée. */
(() => {
  "use strict";

  const TAU = Math.PI * 2;
  const INK = window.Ink?.INK || "#1f1226";
  const lerp = (a, b, k) => a + (b - a) * k;
  const mix = (p, q, k) => p.map((v, i) => lerp(v, q[i], k));

  // Remplit le tracé, puis l'ombre et le reflet découpés dedans, puis le cerne d'encre.
  function shade(c, shape, { fill, dark, light, width = 2.2, darkAt, lightAt }) {
    shape();
    c.fillStyle = fill;
    c.fill();
    if (dark || light) {
      c.save();
      c.clip();
      if (dark && darkAt) {
        c.fillStyle = dark;
        c.beginPath();
        darkAt();
        c.fill();
      }
      if (light && lightAt) {
        c.fillStyle = light;
        c.beginPath();
        lightAt();
        c.fill();
      }
      c.restore();
      shape();
    }
    c.lineWidth = width;
    c.strokeStyle = INK;
    c.stroke();
  }
  const ellipse = (c, x, y, rx, ry, r = 0) => c.ellipse(x, y, rx, ry, r, 0, TAU);
  function eye(c, x, y, r = 1.4) {
    c.fillStyle = INK;
    c.beginPath();
    ellipse(c, x, y, r, r * 1.12);
    c.fill();
    c.fillStyle = "#ffffff";
    c.beginPath();
    c.arc(x + r * 0.35, y - r * 0.4, r * 0.38, 0, TAU);
    c.fill();
  }
  function line(c, points, width, color = INK) {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  // Une patte en deux morceaux (épaule → genou → sabot), encre puis couleur.
  function leg(c, x, y, knee, foot, color, width = 3.4, tip = null) {
    c.lineCap = "round";
    c.lineJoin = "round";
    line(c, [[x, y], knee, foot], width + 2.2);
    line(c, [[x, y], knee, foot], width, color);
    if (tip) {
      const [fx, fy] = foot;
      const [kx, ky] = knee;
      const k = 0.62;
      line(c, [[kx + (fx - kx) * k, ky + (fy - ky) * k], foot], width, tip);
    }
  }

  // ---------- La marmotte ----------

  const MARMOT = { fur: "#a8784a", light: "#dcb47c", dark: "#7a5230", deep: "#4c301d", muzzle: "#eed6aa", nose: "#3a2218", tooth: "#fff3d6" };
  // Le corps : accroupi (le dos rond, la tête en avant) → debout (une poire, les pattes sur la poitrine).
  const CROUCH = [[-12, 0], [-15, -6], [-11, -14], [-3, -15.5], [4, -15], [9, -11], [11.5, -6], [11, -2], [9, 0]];
  const UPRIGHT = [[-9, 0], [-13.5, -7], [-12, -18], [-6, -24], [0, -26], [6, -22.5], [8.5, -14], [10, -6], [8, 0]];
  function marmotBody(c, k) {
    const p = CROUCH.map((q, i) => mix(q, UPRIGHT[i], k));
    c.beginPath();
    c.moveTo(...p[0]);
    c.bezierCurveTo(...p[1], ...p[2], ...p[3]);
    c.quadraticCurveTo(...p[4], ...p[5]);
    c.bezierCurveTo(...p[6], ...p[7], ...p[8]);
    c.closePath();
  }
  function marmot(c, pose = {}) {
    const { stand = 0, look = 0, mouth = 0, blink = false, breathe = 0 } = pose;
    const K = MARMOT;
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";
    // La queue, courte et touffue, derrière.
    shade(c, () => { c.beginPath(); ellipse(c, lerp(-14, -11, stand), -3.5, 6.5, 3.6, lerp(-0.5, -1.1, stand)); }, { fill: K.deep, width: 1.8 });
    // Le corps, qui respire un peu.
    c.save();
    c.translate(0, 0);
    c.scale(1 + breathe * 0.02, 1 - breathe * 0.015);
    shade(c, () => marmotBody(c, stand), {
      fill: K.fur, dark: K.dark, light: K.light,
      darkAt: () => ellipse(c, -11, -10, 7, 18, 0.25),
      lightAt: () => ellipse(c, lerp(8, 7, stand), lerp(-6, -12, stand), 6, lerp(6, 11, stand), 0.15),
    });
    // La cuisse repliée.
    c.beginPath();
    c.arc(-3, -4.5, 6.5, Math.PI * 1.05, Math.PI * 1.75);
    c.lineWidth = 1.4;
    c.strokeStyle = "rgba(31, 18, 38, .65)";
    c.stroke();
    c.restore();
    // Les pattes de devant : posées dans la neige (accroupie) ou serrées sur la poitrine (debout).
    const paws = [mix([7, -1.5], [6.5, -16.5], stand), mix([10, -1.5], [8.5, -14.8], stand)];
    for (const [x, y] of paws) {
      c.beginPath();
      ellipse(c, x, y, 2.6, 2);
      c.fillStyle = K.deep;
      c.fill();
      c.lineWidth = 1.3;
      c.strokeStyle = INK;
      c.stroke();
    }
    // La tête : en avant et basse accroupie, en haut debout ; elle tourne un peu (look).
    const [hx, hy] = mix([10, -15], [3.5, -28], stand);
    c.save();
    c.translate(hx, hy);
    c.rotate(lerp(0.25, 0, stand) + look * 0.12);
    // L'oreille, petite et ronde.
    shade(c, () => { c.beginPath(); c.arc(-3.2, -5.4, 2.4, 0, TAU); }, { fill: K.dark, width: 1.6 });
    // Le crâne.
    shade(c, () => { c.beginPath(); ellipse(c, 0, 0, 6.6, 6); }, {
      fill: K.fur, dark: K.dark, light: K.light,
      darkAt: () => ellipse(c, -5, 2, 4, 6),
      lightAt: () => ellipse(c, -0.5, -4.4, 4.2, 1.8, -0.1),
    });
    // Le museau clair et la truffe.
    shade(c, () => { c.beginPath(); ellipse(c, 5.4 + look, 1.5, 4.2, 3.4, 0.15); }, { fill: K.muzzle, width: 1.6 });
    c.fillStyle = K.nose;
    c.beginPath();
    ellipse(c, 9.2 + look, 0.6, 1.5, 1.1);
    c.fill();
    // La bouche : les incisives quand elle siffle.
    if (mouth > 0.05) {
      c.fillStyle = "#3a1a20";
      c.beginPath();
      ellipse(c, 7.4 + look, 4.1, 1.6, 1.4 * mouth);
      c.fill();
      c.fillStyle = K.tooth;
      c.strokeStyle = INK;
      c.lineWidth = 0.8;
      c.beginPath();
      c.rect(6.6 + look, 3.2, 1.7, 2.2);
      c.fill();
      c.stroke();
    }
    // L'œil, et le sourcil sombre du masque.
    if (blink) line(c, [[1.4 + look, -1.6], [4 + look, -1.4]], 1.3);
    else eye(c, 2.8 + look, -1.6, 1.35);
    // Les moustaches.
    c.lineWidth = 0.7;
    c.strokeStyle = "rgba(31, 18, 38, .6)";
    c.beginPath();
    c.moveTo(7 + look, 2);
    c.lineTo(12.5 + look, 1);
    c.moveTo(7 + look, 2.8);
    c.lineTo(12 + look, 3.6);
    c.stroke();
    c.restore();
    c.restore();
  }
  // Le trou dans la neige : le fond sombre (derrière la marmotte), puis le bourrelet de neige (devant).
  function burrowBack(c) {
    c.save();
    c.beginPath();
    ellipse(c, 0, 0, 13, 4.6);
    const g = c.createRadialGradient(0, 1, 1, 0, 0, 13);
    g.addColorStop(0, "#1d1830");
    g.addColorStop(1, "#4b4672");
    c.fillStyle = g;
    c.fill();
    c.restore();
  }
  function burrowFront(c) {
    c.save();
    c.beginPath();
    c.moveTo(-16, -0.5);
    c.bezierCurveTo(-15, 7, 15, 7, 16, -0.5);
    c.bezierCurveTo(12, 3, -12, 3, -16, -0.5);
    c.closePath();
    c.fillStyle = "#fbfdff";
    c.fill();
    c.lineWidth = 1.4;
    c.strokeStyle = "rgba(60, 70, 130, .75)";
    c.stroke();
    c.restore();
  }

  // ---------- Le corbeau ----------

  const CROW = { body: "#2a2d44", sheen: "#5a6496", wing: "#1d1f33", beak: "#3c3744", beakLight: "#77707f", leg: "#3a3540" };
  function crowWing(c, open, far) {
    // Une aile déployée vue de côté : le bord d'attaque jusqu'au poignet, cinq rémiges en doigts, le bord de fuite.
    // open : 1 tout en haut … -1 tout en bas (la hauteur visible suit l'ouverture).
    const k = Math.sign(open || 1) * Math.max(0.28, Math.abs(open));
    const P = (x, y) => [x, -10 + y * k];
    const outline = () => {
      c.beginPath();
      c.moveTo(...P(4, 0));
      c.quadraticCurveTo(...P(5, -9), ...P(1, -15));
      for (let i = 0; i < 5; i += 1) {
        const tipX = -0.5 - i * 3;
        const tipY = -22 + i * 2.2;
        c.lineTo(...P(tipX + 0.8, tipY + 4));
        c.quadraticCurveTo(...P(tipX + 0.4, tipY - 0.6), ...P(tipX - 1.4, tipY));
        c.lineTo(...P(tipX - 1.6, tipY + 3.2));
      }
      c.quadraticCurveTo(...P(-16, -6), ...P(-9, 0));
      c.closePath();
    };
    outline();
    c.fillStyle = far ? "#121426" : CROW.wing;
    c.fill();
    if (!far) {
      // Les couvertures, plus claires, le long du bord d'attaque.
      c.save();
      c.clip();
      c.fillStyle = "rgba(110, 122, 190, .35)";
      c.beginPath();
      c.moveTo(...P(4, 0));
      c.quadraticCurveTo(...P(5, -9), ...P(1, -15));
      c.lineTo(...P(-3, -13));
      c.quadraticCurveTo(...P(-1, -6), ...P(-2, 0));
      c.closePath();
      c.fill();
      c.restore();
      outline();
    }
    c.lineWidth = 1.5;
    c.strokeStyle = INK;
    c.stroke();
  }
  function crow(c, pose = {}) {
    const { flap = null, open = 0, bob = 0, tilt = 0 } = pose;
    const K = CROW;
    const flying = flap !== null;
    const beat = flying ? Math.sin(flap) : 0;
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";
    if (flying) c.translate(0, -8);
    c.rotate(tilt);
    if (flying) crowWing(c, -beat * 0.8, true);
    // Les pattes (posé) : deux tiges et les doigts serrés sur le perchoir.
    if (!flying) {
      for (const x of [-1, 2]) {
        line(c, [[x, -5], [x - 0.5, 0]], 1.4, K.leg);
        line(c, [[x - 2.5, 0], [x + 2.5, 0]], 1.2, K.leg);
      }
    }
    // La queue en éventail.
    shade(c, () => {
      c.beginPath();
      c.moveTo(-6, -8);
      c.lineTo(flying ? -18 : -16, flying ? -9 : -2.5);
      c.lineTo(flying ? -18.5 : -15.5, flying ? -5.5 : 0);
      c.lineTo(-5, -5);
      c.closePath();
    }, { fill: K.wing, width: 1.6 });
    // Le corps.
    shade(c, () => { c.beginPath(); ellipse(c, -1, -8.5 + bob * 0.4, 8.5, 5.4, flying ? 0 : -0.32); }, {
      fill: K.body, light: K.sheen,
      lightAt: () => ellipse(c, 1, -12.5, 6, 1.8, -0.3),
    });
    // L'aile repliée (posé), avec le bord des plumes.
    if (!flying) {
      shade(c, () => {
        c.beginPath();
        c.moveTo(4, -11);
        c.quadraticCurveTo(-4, -13, -12, -5);
        c.quadraticCurveTo(-4, -4, 3, -6.5);
        c.closePath();
      }, { fill: K.wing, width: 1.3 });
      c.lineWidth = 0.8;
      c.strokeStyle = "rgba(120, 130, 190, .45)";
      c.beginPath();
      c.moveTo(-2, -9.5);
      c.lineTo(-8, -6.2);
      c.stroke();
    } else crowWing(c, beat, false);
    // La tête et le bec.
    const hx = flying ? 8.5 : 6;
    const hy = (flying ? -10 : -13.5) + bob;
    shade(c, () => { c.beginPath(); c.arc(hx, hy, 4.4, 0, TAU); }, {
      fill: K.body, light: K.sheen,
      lightAt: () => ellipse(c, hx - 0.6, hy - 3, 2.6, 1.1),
    });
    const gape = open * 2.2;
    shade(c, () => {
      c.beginPath();
      c.moveTo(hx + 3, hy - 1.6);
      c.quadraticCurveTo(hx + 8, hy - 1.4 - gape * 0.3, hx + 10.5, hy + 0.2 - gape * 0.5);
      c.lineTo(hx + 3.5, hy + 0.6);
      c.closePath();
    }, { fill: K.beak, light: K.beakLight, lightAt: () => ellipse(c, hx + 6, hy - 1.4, 3, 0.6), width: 1.3 });
    shade(c, () => {
      c.beginPath();
      c.moveTo(hx + 3.5, hy + 0.6);
      c.lineTo(hx + 9.2, hy + 0.8 + gape);
      c.lineTo(hx + 3, hy + 2);
      c.closePath();
    }, { fill: K.beak, width: 1.2 });
    eye(c, hx + 1.4, hy - 1.2, 1.05);
    c.restore();
  }

  // ---------- Le chamois ----------

  const CHAMOIS = { coat: "#5d3f2d", light: "#8a6247", dark: "#3d281d", belly: "#a07a58", face: "#f2e7d2", stripe: "#2c1d16", horn: "#1f1418", leg: "#3a271c", hoof: "#1c120e", rump: "#efe2cb" };
  function chamois(c, pose = {}) {
    const { walk = 0, moving = 0, look = 0, jump = 0, graze = 0 } = pose;
    const K = CHAMOIS;
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";
    // Les pattes, fines : devant, l'épaule, le genou, le sabot ; derrière, la hanche, le grasset, le jarret (coudé vers
    // l'arrière), le sabot. Elles marchent à quatre temps ; en saut, celles de devant se replient, celles de derrière
    // s'allongent.
    const frontLeg = (x, ph, color) => {
      const a = Math.sin(walk + ph) * 0.45 * moving * (1 - jump);
      const lift = Math.max(0, Math.cos(walk + ph)) * 2.6 * moving * (1 - jump);
      const knee = [x + 1 + Math.sin(a) * 4 + jump * 6, -9 - lift * 0.6 - jump * 4];
      const hoof = [x + Math.sin(a) * 7 + jump * 1, -lift - jump * 8];
      leg(c, x, -19, knee, hoof, color, 2.4, K.hoof);
    };
    const hindLeg = (x, ph, color) => {
      const a = Math.sin(walk + ph) * 0.45 * moving * (1 - jump);
      const lift = Math.max(0, Math.cos(walk + ph)) * 2.6 * moving * (1 - jump);
      const stifle = [x + 3 + Math.sin(a) * 3 - jump * 2, -12 - jump * 1];
      const hock = [x - 2 + Math.sin(a) * 5 - jump * 8, -6 - lift * 0.5 - jump * 1];
      const hoof = [x + Math.sin(a) * 8 - jump * 13, -lift + jump * 1];
      c.lineCap = "round";
      c.lineJoin = "round";
      line(c, [[x, -21], stifle, hock, hoof], 4.8);
      line(c, [[x, -21], stifle, hock, hoof], 2.6, color);
      line(c, [[hock[0] + (hoof[0] - hock[0]) * 0.55, hock[1] + (hoof[1] - hock[1]) * 0.55], hoof], 2.6, K.hoof);
    };
    frontLeg(9, Math.PI, K.dark);
    hindLeg(-10, 0, K.dark);
    // La petite queue noire.
    line(c, [[-15.5, -27], [-18.5, -23]], 4.4);
    line(c, [[-15.5, -27], [-18.5, -23]], 2.4, K.dark);
    // Le cou (derrière le corps), épais, qui porte la tête haute (ou vers la neige quand il broute).
    const head = [lerp(18, 21, graze), lerp(-41, -12, graze)];
    shade(c, () => {
      c.beginPath();
      c.moveTo(4, -30);
      c.quadraticCurveTo(head[0] - 6, head[1] + 4, head[0] - 3, head[1] - 1);
      c.lineTo(head[0] + 4, head[1] + 3);
      c.quadraticCurveTo(head[0] + 1, head[1] + 13, 15, -21);
      c.closePath();
    }, { fill: K.coat, light: K.light, lightAt: () => ellipse(c, head[0] - 4, head[1] + 7, 2.2, 7, 0.45) });
    // Le corps : le poitrail profond devant, le ventre rentré, la croupe ronde.
    const body = () => {
      c.beginPath();
      c.moveTo(-15, -29);
      c.bezierCurveTo(-9, -32, 1, -31, 8, -32);
      c.bezierCurveTo(13, -32.5, 17, -28, 15.5, -22);
      c.quadraticCurveTo(14.5, -17.5, 10, -16.5);
      c.quadraticCurveTo(0, -19.5, -9, -17);
      c.bezierCurveTo(-14, -16.5, -18.5, -20, -17.5, -24.5);
      c.quadraticCurveTo(-17.2, -27.5, -15, -29);
      c.closePath();
    };
    shade(c, body, {
      fill: K.coat, dark: K.dark, light: K.light,
      darkAt: () => ellipse(c, -1, -15, 19, 4.6),
      lightAt: () => ellipse(c, 0, -31, 12, 2.2, -0.02),
    });
    // Le miroir clair des fesses, l'épaule et la cuisse esquissées, la raie sombre du flanc.
    c.save();
    body();
    c.clip();
    c.fillStyle = K.rump;
    c.beginPath();
    ellipse(c, -17, -23.5, 3, 5, 0.15);
    c.fill();
    c.restore();
    c.lineWidth = 1.2;
    c.strokeStyle = "rgba(31, 18, 38, .5)";
    c.beginPath();
    c.arc(-9, -21, 6.5, Math.PI * 1.15, Math.PI * 1.8);
    c.moveTo(13, -26);
    c.quadraticCurveTo(9, -22, 10.5, -17.5);
    c.moveTo(-5, -18.5);
    c.quadraticCurveTo(2, -20.5, 7, -18.5);
    c.stroke();
    // Les pattes qu'on voit (devant le corps).
    frontLeg(11, Math.PI * 1.5, K.leg);
    hindLeg(-8, Math.PI * 0.5, K.leg);
    // La tête : elle se tourne vers nous (look), ou broute.
    c.save();
    c.translate(head[0] + 1, head[1] - 1);
    c.rotate(lerp(0.12, 1.25, graze));
    const turn = look;
    // Les cornes en crochet, noires (derrière les oreilles).
    for (const [ox, k] of [[-1.8, 0.78], [0.6, 1]]) {
      c.beginPath();
      c.moveTo(ox, -5);
      c.bezierCurveTo(ox - 0.4, -12 * k, ox + 1.6, -15.5 * k, ox - 3.2 * (1 - turn * 0.6), -14.6 * k);
      c.lineWidth = 3.6;
      c.strokeStyle = INK;
      c.stroke();
      c.lineWidth = 1.8;
      c.strokeStyle = k < 1 ? "#120a0e" : K.horn;
      c.stroke();
    }
    // L'oreille, pointue, vers l'arrière.
    shade(c, () => {
      c.beginPath();
      c.moveTo(-3, -4);
      c.quadraticCurveTo(-9.5, -8.5, -10.5, -5);
      c.quadraticCurveTo(-7.5, -1.8, -2.5, -1.5);
      c.closePath();
    }, { fill: K.light, dark: K.dark, darkAt: () => ellipse(c, -7, -4.6, 2.4, 1), width: 1.4 });
    // La tête claire, le museau court, la bande sombre de l'œil au museau.
    shade(c, () => {
      c.beginPath();
      c.moveTo(-4, -4.5);
      c.quadraticCurveTo(2, -7.5, 6.5, -3.5);
      c.quadraticCurveTo(10.5 - turn * 3, 0.5, 10.5 - turn * 3.5, 4.2);
      c.quadraticCurveTo(7.5, 7, 3, 5.4);
      c.quadraticCurveTo(-3.5, 3.4, -4, -4.5);
      c.closePath();
    }, {
      fill: K.face, dark: K.stripe,
      darkAt: () => {
        c.moveTo(-1.5, -4.4);
        c.quadraticCurveTo(4, -3.2, 10 - turn * 3.2, 3.2);
        c.lineTo(8.4 - turn * 3, 4.9);
        c.quadraticCurveTo(3, -0.5, -3, -0.9);
        c.closePath();
      },
    });
    eye(c, 2.2 - turn * 0.8, -2.3, 1.2);
    c.fillStyle = INK;
    c.beginPath();
    c.arc(9.8 - turn * 3.3, 3.8, 1, 0, TAU);
    c.fill();
    c.restore();
    c.restore();
  }

  // ---------- Le renard ----------

  const FOX = { fur: "#e2772e", light: "#f7ad62", dark: "#b2531d", white: "#fdf3e4", sock: "#2a1a18", ear: "#3a2220" };
  function fox(c, pose = {}) {
    const { walk = 0, moving = 0, sniff = 0, look = 0 } = pose;
    const K = FOX;
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";
    const legAt = (hipX, ph, near) => {
      const a = Math.sin(walk + ph) * 0.55 * moving;
      const knee = [hipX + Math.sin(a) * 4, -6];
      const foot = [hipX + Math.sin(a) * 8, -Math.max(0, Math.cos(walk + ph)) * 2.2 * moving];
      leg(c, hipX, -12, knee, foot, near ? K.dark : "#8e3f17", 2.6, K.sock);
    };
    legAt(10, Math.PI, false);
    legAt(-10, 0, false);
    // La queue, énorme et touffue, qui ondule derrière ; le bout blanc.
    const wave = Math.sin(walk * 0.5) * 2 * moving;
    const tail = () => {
      c.beginPath();
      c.moveTo(-14, -16);
      c.bezierCurveTo(-24, -20 + wave, -34, -14 + wave, -38, -7 + wave);
      c.bezierCurveTo(-34, -2 + wave, -24, -6, -14, -10);
      c.closePath();
    };
    shade(c, tail, { fill: K.fur, dark: K.dark, light: K.white, darkAt: () => ellipse(c, -26, -7 + wave, 12, 3), lightAt: () => ellipse(c, -37, -7 + wave, 5, 5) });
    // Le corps.
    shade(c, () => {
      c.beginPath();
      c.moveTo(-15, -17);
      c.bezierCurveTo(-8, -22, 6, -22, 12, -19);
      c.quadraticCurveTo(16, -15, 13, -10);
      c.quadraticCurveTo(0, -8, -13, -10);
      c.quadraticCurveTo(-17, -13, -15, -17);
      c.closePath();
    }, {
      fill: K.fur, dark: K.white, light: K.light,
      darkAt: () => ellipse(c, 2, -7.5, 14, 3.4),
      lightAt: () => ellipse(c, -2, -20.5, 9, 1.8),
    });
    legAt(12, Math.PI * 1.5, true);
    legAt(-8, Math.PI * 0.5, true);
    // La tête : nez dans la neige (sniff), ou tournée vers nous (look).
    c.save();
    c.translate(lerp(13, 16, sniff), lerp(-20, -9, sniff));
    c.rotate(lerp(-0.05, 0.75, sniff));
    for (const [ox, far] of [[-3.5, true], [0.5, false]]) {
      shade(c, () => {
        c.beginPath();
        c.moveTo(ox - 2.4, -3);
        c.lineTo(ox - 1 - look, -11);
        c.lineTo(ox + 3, -3.5);
        c.closePath();
      }, { fill: far ? K.ear : K.fur, dark: K.ear, darkAt: () => ellipse(c, ox - 0.5 - look, -9.5, 2, 2.4), width: 1.5 });
    }
    shade(c, () => {
      c.beginPath();
      c.moveTo(-4, -3);
      c.quadraticCurveTo(0, -6, 4, -3.5);
      c.lineTo(11.5 - look * 2.5, 0.6);
      c.quadraticCurveTo(5, 5.5, -1, 4);
      c.quadraticCurveTo(-5, 2, -4, -3);
      c.closePath();
    }, {
      fill: K.fur, dark: K.white,
      darkAt: () => { c.moveTo(-1, 4.5); c.quadraticCurveTo(4, 0.5, 11.5 - look * 2.5, 0.8); c.lineTo(8, 6); c.closePath(); },
    });
    c.fillStyle = INK;
    c.beginPath();
    c.arc(11.3 - look * 2.5, 0.4, 1.3, 0, TAU);
    c.fill();
    // L'œil en amande, un peu plissé.
    c.save();
    c.translate(2.6 - look * 0.6, -1.2);
    c.rotate(-0.25);
    c.fillStyle = INK;
    c.beginPath();
    ellipse(c, 0, 0, 1.6, 1);
    c.fill();
    c.fillStyle = "#ffe9a8";
    c.beginPath();
    c.arc(0.5, -0.3, 0.4, 0, TAU);
    c.fill();
    c.restore();
    c.restore();
    c.restore();
  }

  // ---------- Le chien du secours ----------

  const DOG = { coat: "#c98a45", light: "#efc488", dark: "#8d5a2b", deep: "#5d3a1c", vest: "#d8323a", vestDark: "#9e1f2a", white: "#fff6ea", tongue: "#ff8fa5" };
  function dog(c, pose = {}) {
    const { mode = "lie", wag = 0, bark = 0, walk = 0, look = 0, headUp = 1 } = pose;
    const K = DOG;
    const lie = mode === "lie";
    const sit = mode === "sit";
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";
    const back = lie ? -13 : sit ? -20 : -24;
    // Les pattes du fond.
    if (mode === "trot") {
      const legAt = (hipX, ph, near) => {
        const a = Math.sin(walk + ph) * 0.6;
        leg(c, hipX, -13, [hipX + Math.sin(a) * 5, -6.5], [hipX + Math.sin(a) * 9, -Math.max(0, Math.cos(walk + ph)) * 2.6], near ? K.coat : K.dark, 3.4, near ? K.light : K.dark);
      };
      legAt(10, Math.PI, false);
      legAt(-10, 0, false);
      c.save();
      c.translate(0, 0);
      dogTail(c, wag, back, mode);
      dogBody(c, back, mode);
      legAt(12, Math.PI * 1.5, true);
      legAt(-8, Math.PI * 0.5, true);
    } else {
      c.save();
      dogTail(c, wag, back, mode);
      dogBody(c, back, mode);
      // Couché : les pattes de devant allongées ; assis : droites, et la cuisse ronde.
      if (lie) {
        for (const y of [-1.8, -0.6]) {
          shade(c, () => { c.beginPath(); c.roundRect(10, y - 2.8, 14, 5, 2.5); }, { fill: y < -1 ? K.dark : K.coat, light: K.light, lightAt: () => ellipse(c, 22, y - 1.5, 2.6, 1.4), width: 1.6 });
        }
      } else {
        leg(c, 9, -16, [10, -8], [10.5, 0], K.coat, 3.6, K.light);
        shade(c, () => { c.beginPath(); ellipse(c, -6, -7, 8, 7); }, { fill: K.coat, light: K.light, lightAt: () => ellipse(c, -6, -12, 5, 2) });
        shade(c, () => { c.beginPath(); ellipse(c, -2, -1.2, 5, 1.8); }, { fill: K.light, width: 1.4 });
      }
    }
    c.restore();
    // La tête : levée (et qui aboie), ou posée sur les pattes quand il somnole.
    const hx = lie ? lerp(19, 15, headUp) : sit ? 11 : 15;
    const hy = lie ? lerp(-5, -16, headUp) : sit ? -29 : -27;
    c.save();
    c.translate(hx, hy);
    c.rotate((lie ? lerp(0.15, -0.05, headUp) : 0) - bark * 0.12);
    // L'oreille tombante (derrière), le crâne, le museau.
    shade(c, () => { c.beginPath(); c.moveTo(-5, -5); c.quadraticCurveTo(-10, -3, -8.5, 4); c.quadraticCurveTo(-5, 4.5, -2.5, -1.5); c.closePath(); }, { fill: K.deep, width: 1.6 });
    shade(c, () => { c.beginPath(); ellipse(c, 0, -1, 7.4, 6.8); }, { fill: K.coat, dark: K.dark, light: K.light, darkAt: () => ellipse(c, -6, 3, 4, 6), lightAt: () => ellipse(c, 0.5, -6.2, 4.4, 1.6) });
    shade(c, () => {
      c.beginPath();
      c.moveTo(3, -3.5);
      c.quadraticCurveTo(11 - look * 2, -3, 12 - look * 2, 1);
      c.quadraticCurveTo(11.5, 4 + bark * 2.5, 4, 4.5 + bark);
      c.closePath();
    }, { fill: K.light, width: 1.6 });
    if (bark > 0.1) {
      c.fillStyle = "#4a1626";
      c.beginPath();
      c.moveTo(5, 2.2);
      c.lineTo(11.2 - look * 2, 1.8);
      c.lineTo(10, 3.5 + bark * 2.8);
      c.lineTo(5, 4);
      c.closePath();
      c.fill();
      c.fillStyle = K.tongue;
      c.beginPath();
      ellipse(c, 8.3 - look, 4 + bark * 2, 2, 1.1);
      c.fill();
    }
    c.fillStyle = INK;
    c.beginPath();
    ellipse(c, 12 - look * 2, -0.5, 1.7, 1.3);
    c.fill();
    // Les yeux : fermés quand il dort la tête posée.
    if (lie && headUp < 0.35) line(c, [[1, -2.6], [4, -2.2]], 1.3);
    else eye(c, 2.8 - look * 0.6, -2.4, 1.35);
    c.restore();
    c.restore();
  }
  function dogTail(c, wag, back, mode) {
    // La queue : posée dans la neige (couché, assis), relevée en panache (au trot) ; elle bat (wag).
    const path = mode === "trot" ? [[0, 0], [-7, -3], [-10, -11]] : mode === "sit" ? [[0, 0], [-5, 3.5], [-12, 3]] : [[0, 0], [-7, 1.5], [-12.5, -0.5]];
    const base = mode === "lie" ? [-16, -5] : mode === "sit" ? [-12, -2.5] : [-16.5, back + 4];
    c.save();
    c.translate(base[0], base[1]);
    c.rotate(Math.sin(wag) * (mode === "trot" ? 0.35 : 0.22));
    c.beginPath();
    c.moveTo(...path[0]);
    c.quadraticCurveTo(...path[1], ...path[2]);
    c.lineWidth = 8.6;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = 6;
    c.strokeStyle = DOG.coat;
    c.stroke();
    c.lineWidth = 1.6;
    c.strokeStyle = DOG.light;
    c.beginPath();
    c.moveTo(path[1][0] * 0.6, path[1][1] * 0.6 - 1);
    c.quadraticCurveTo(path[1][0], path[1][1] - 1, path[2][0] * 0.95, path[2][1] - 0.8);
    c.stroke();
    c.restore();
  }
  function dogBody(c, back, mode) {
    const K = DOG;
    const sit = mode === "sit";
    const shape = () => {
      c.beginPath();
      if (sit) {
        c.moveTo(-12, -4);
        c.bezierCurveTo(-13, -14, -4, -24, 6, -26);
        c.quadraticCurveTo(14, -25, 13, -16);
        c.quadraticCurveTo(10, -4, 4, -1);
        c.quadraticCurveTo(-6, 0, -12, -4);
      } else {
        c.moveTo(-17, back + 3);
        c.bezierCurveTo(-10, back - 3, 8, back - 3, 14, back + 1);
        c.quadraticCurveTo(19, back + 6, 15, (mode === "lie" ? -1 : -12));
        c.quadraticCurveTo(0, (mode === "lie" ? 1 : -10), -15, (mode === "lie" ? -1 : -12));
        c.quadraticCurveTo(-20, back + 8, -17, back + 3);
      }
      c.closePath();
    };
    shade(c, shape, { fill: K.coat, dark: K.dark, light: K.light, darkAt: () => ellipse(c, 0, sit ? 2 : (mode === "lie" ? 1 : -10), 18, 4), lightAt: () => ellipse(c, sit ? 4 : 0, sit ? -24 : back - 1, sit ? 5 : 11, 2) });
    // La veste rouge du secours, sa croix blanche et sa sangle.
    c.save();
    shape();
    c.clip();
    c.beginPath();
    if (sit) c.roundRect(-4, -26, 15, 16, 3);
    else c.roundRect(-8, back - 4, 20, mode === "lie" ? 10 : 12, 3);
    c.fillStyle = K.vest;
    c.fill();
    c.lineWidth = 1.6;
    c.strokeStyle = INK;
    c.stroke();
    const [cx, cy] = sit ? [3.5, -19] : [2, back + 1.5];
    c.fillStyle = K.white;
    c.fillRect(cx - 1.2, cy - 3.6, 2.4, 7.2);
    c.fillRect(cx - 3.6, cy - 1.2, 7.2, 2.4);
    c.restore();
    shape();
    c.lineWidth = 2.2;
    c.strokeStyle = INK;
    c.stroke();
  }

  // ---------- La dameuse ----------

  const GROOMER = { red: "#dd3b3a", redLight: "#ff7b6a", redDark: "#9d2230", track: "#2a2735", wheel: "#76738a", steel: "#cfd6e6", steelDark: "#8d95ad", glass: "#9fd2ff", glassNight: "#ffcf73" };
  function groomer(c, pose = {}) {
    const { tread = 0, light = 0, beacon = 0, blade = 0, driver = true } = pose;
    const K = GROOMER;
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";
    // La fraise à l'arrière, qui peigne la neige (ses dents bougent).
    shade(c, () => { c.beginPath(); c.roundRect(-96, -24, 30, 20, 5); }, { fill: K.steelDark, light: K.steel, lightAt: () => ellipse(c, -84, -22, 12, 2.5) });
    c.lineWidth = 1.2;
    c.strokeStyle = INK;
    for (let i = 0; i < 7; i += 1) {
      const x = -95 + i * 4.4 + ((tread * 0.5) % 4.4);
      if (x > -66) continue;
      c.beginPath();
      c.moveTo(x, -4);
      c.lineTo(x - 1, 1);
      c.stroke();
    }
    line(c, [[-66, -16], [-58, -18]], 4.5);
    line(c, [[-66, -16], [-58, -18]], 2.5, K.steelDark);
    // Les chenilles : une longue bande, ses crampons qui défilent, les galets.
    const trackShape = () => { c.beginPath(); c.roundRect(-62, -24, 118, 24, 12); };
    shade(c, trackShape, { fill: K.track, width: 2.4 });
    c.save();
    trackShape();
    c.clip();
    c.strokeStyle = "rgba(170, 170, 200, .4)";
    c.lineWidth = 2;
    for (let x = -66 + (tread % 9); x < 60; x += 9) {
      c.beginPath();
      c.moveTo(x, -24);
      c.lineTo(x, -21);
      c.moveTo(x - 1, 0);
      c.lineTo(x - 1, -3);
      c.stroke();
    }
    c.restore();
    for (let i = 0; i < 5; i += 1) {
      const x = -48 + i * 22;
      c.save();
      c.translate(x, -12);
      c.rotate(-tread / 8);
      c.beginPath();
      c.arc(0, 0, 7.4, 0, TAU);
      c.fillStyle = K.wheel;
      c.fill();
      c.lineWidth = 1.6;
      c.strokeStyle = INK;
      c.stroke();
      c.beginPath();
      c.moveTo(-4, 0);
      c.lineTo(4, 0);
      c.moveTo(0, -4);
      c.lineTo(0, 4);
      c.strokeStyle = "rgba(31, 18, 38, .5)";
      c.stroke();
      c.restore();
    }
    // Le châssis rouge au-dessus des chenilles.
    shade(c, () => { c.beginPath(); c.moveTo(-66, -24); c.lineTo(52, -24); c.lineTo(58, -36); c.lineTo(-62, -40); c.closePath(); }, {
      fill: K.red, dark: K.redDark, light: K.redLight,
      darkAt: () => c.rect(-70, -28, 130, 5),
      lightAt: () => c.rect(-60, -39, 112, 2.6),
    });
    // La cabine : vitres (le bleu du ciel le jour, chaude la nuit), le chauffeur, le gyrophare sur le toit.
    const cab = () => {
      c.beginPath();
      c.moveTo(-14, -38);
      c.lineTo(-12, -72);
      c.quadraticCurveTo(-11, -76, -6, -76);
      c.lineTo(22, -76);
      c.quadraticCurveTo(26, -76, 28, -72);
      c.lineTo(42, -40);
      c.closePath();
    };
    shade(c, cab, { fill: K.red, dark: K.redDark, light: K.redLight, darkAt: () => c.rect(-16, -44, 60, 7), lightAt: () => c.rect(-11, -75, 34, 2.6) });
    const pane = (points) => {
      c.beginPath();
      points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
    };
    const panes = [[[-8, -70], [8, -70], [8, -48], [-9, -48]], [[12, -70], [24, -70], [34, -48], [12, -48]]];
    for (const p of panes) {
      pane(p);
      const g = c.createLinearGradient(0, -70, 0, -48);
      g.addColorStop(0, light > 0.5 ? "#ffe6a4" : "#cfe9ff");
      g.addColorStop(1, light > 0.5 ? K.glassNight : K.glass);
      c.fillStyle = g;
      c.fill();
      c.save();
      c.clip();
      c.fillStyle = "rgba(255, 255, 255, .45)";
      c.beginPath();
      c.moveTo(p[0][0] + 2, -70);
      c.lineTo(p[0][0] + 7, -70);
      c.lineTo(p[0][0] - 2, -48);
      c.lineTo(p[0][0] - 7, -48);
      c.closePath();
      c.fill();
      if (driver) {
        // Le chauffeur : un bonnet et des épaules, en ombre.
        c.fillStyle = light > 0.5 ? "rgba(90, 40, 30, .7)" : "rgba(40, 40, 70, .55)";
        c.beginPath();
        c.arc(16, -57, 4.6, 0, TAU);
        c.fill();
        c.beginPath();
        ellipse(c, 16, -47, 9, 6);
        c.fill();
        c.beginPath();
        c.arc(16, -60, 4.4, Math.PI, 0);
        c.fill();
      }
      c.restore();
      pane(p);
      c.lineWidth = 1.8;
      c.strokeStyle = INK;
      c.stroke();
    }
    // La plaque « K » sur la portière.
    c.beginPath();
    c.arc(-1, -43, 3.6, 0, TAU);
    c.fillStyle = "#ffd23e";
    c.fill();
    c.lineWidth = 1.2;
    c.strokeStyle = INK;
    c.stroke();
    c.fillStyle = INK;
    c.font = "900 5.5px sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("K", -1, -42.8);
    // La rampe de toit et le gyrophare orange.
    shade(c, () => { c.beginPath(); c.roundRect(-6, -81, 30, 5, 2); }, { fill: "#3b3a4e", width: 1.6 });
    shade(c, () => { c.beginPath(); c.roundRect(5, -88, 8, 7, [3, 3, 1, 1]); }, { fill: beacon > 0.5 ? "#ffcf4a" : "#e58a1f", light: "#fff2b0", lightAt: () => c.rect(beacon > 0.5 ? 6 : 10, -87, 2.4, 5), width: 1.5 });
    // Les phares avant.
    shade(c, () => { c.beginPath(); c.roundRect(48, -38, 9, 6, 2); }, { fill: light > 0.3 ? "#fff3c0" : "#f1e6c2", width: 1.5 });
    // La lame devant, en U, qui pousse la neige.
    c.save();
    c.translate(0, -blade);
    shade(c, () => {
      c.beginPath();
      c.moveTo(60, -40);
      c.quadraticCurveTo(74, -36, 76, -20);
      c.quadraticCurveTo(76, -6, 70, 0);
      c.lineTo(62, 0);
      c.quadraticCurveTo(67, -12, 60, -30);
      c.closePath();
    }, { fill: K.steel, dark: K.steelDark, darkAt: () => ellipse(c, 64, -18, 4, 22) });
    line(c, [[52, -30], [62, -26]], 4.6);
    line(c, [[52, -30], [62, -26]], 2.6, K.steelDark);
    c.restore();
    c.restore();
  }

  // ---------- L'hélico du secours ----------

  function heli(c, pose = {}) {
    const { rotor = 0 } = pose;
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";
    // La queue et son rotor arrière.
    shade(c, () => { c.beginPath(); c.moveTo(-14, -24); c.lineTo(-58, -30); c.lineTo(-58, -26); c.lineTo(-14, -16); c.closePath(); }, { fill: "#d8323a", light: "#ff8a7c", lightAt: () => c.rect(-58, -30, 46, 1.6), width: 1.8 });
    shade(c, () => { c.beginPath(); c.moveTo(-56, -28); c.lineTo(-62, -40); c.lineTo(-56, -40); c.lineTo(-50, -28); c.closePath(); }, { fill: "#f4f1ea", width: 1.6 });
    c.save();
    c.translate(-60, -34);
    c.rotate(rotor * 2.3);
    c.globalAlpha = 0.75;
    line(c, [[-7, 0], [7, 0]], 1.6);
    c.globalAlpha = 0.25;
    c.beginPath();
    c.arc(0, 0, 7, 0, TAU);
    c.fillStyle = "#e8ecf8";
    c.fill();
    c.restore();
    // Les patins.
    line(c, [[-18, -2], [24, -2], [28, -6]], 2.2);
    line(c, [[-8, -2], [-8, -9]], 1.8);
    line(c, [[14, -2], [14, -9]], 1.8);
    // La cabine : rouge, une bande blanche et la croix, la bulle vitrée et le pilote.
    const body = () => {
      c.beginPath();
      c.moveTo(-18, -26);
      c.bezierCurveTo(-18, -38, 2, -40, 16, -36);
      c.bezierCurveTo(30, -32, 34, -18, 28, -12);
      c.quadraticCurveTo(10, -6, -14, -12);
      c.quadraticCurveTo(-20, -16, -18, -26);
      c.closePath();
    };
    shade(c, body, { fill: "#d8323a", dark: "#9e1f2a", light: "#ff8a7c", darkAt: () => ellipse(c, 4, -8, 30, 5), lightAt: () => ellipse(c, 0, -36, 14, 2.4) });
    c.save();
    body();
    c.clip();
    c.fillStyle = "#f7f3ea";
    c.fillRect(-22, -24, 60, 4);
    c.beginPath();
    c.moveTo(12, -38);
    c.bezierCurveTo(26, -34, 31, -24, 28, -14);
    c.lineTo(12, -16);
    c.closePath();
    const g = c.createLinearGradient(12, -38, 28, -14);
    g.addColorStop(0, "#e2f3ff");
    g.addColorStop(1, "#86c3ef");
    c.fillStyle = g;
    c.fill();
    c.fillStyle = "rgba(40, 40, 70, .55)";
    c.beginPath();
    c.arc(18, -27, 3.6, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(255, 255, 255, .6)";
    c.fillRect(22, -34, 2, 8);
    c.restore();
    body();
    c.lineWidth = 2;
    c.strokeStyle = INK;
    c.stroke();
    c.fillStyle = "#ffffff";
    c.fillRect(-6, -21, 3, 9);
    c.fillRect(-9, -18, 9, 3);
    // Le mât et les grandes pales qui tournent (un disque flou, deux pales).
    line(c, [[2, -38], [2, -44]], 2.6);
    c.save();
    c.translate(2, -45);
    c.globalAlpha = 0.18;
    c.beginPath();
    ellipse(c, 0, 0, 44, 3.2);
    c.fillStyle = "#e8ecf8";
    c.fill();
    c.globalAlpha = 0.85;
    for (const a of [rotor, rotor + Math.PI]) {
      const x = Math.cos(a) * 44;
      line(c, [[0, 0], [x, Math.sin(a) * 2.2]], 2);
    }
    c.globalAlpha = 1;
    c.beginPath();
    c.arc(0, 0, 2.6, 0, TAU);
    c.fillStyle = "#3b3a4e";
    c.fill();
    c.restore();
    c.restore();
  }

  // ---------- Une planche de snow, une torche ----------

  function board(c, colors) {
    c.save();
    c.beginPath();
    c.moveTo(-24, -1.5);
    c.quadraticCurveTo(-28, -2, -28, -5.5);
    c.quadraticCurveTo(-26, 2.5, -20, 2.5);
    c.lineTo(20, 2.5);
    c.quadraticCurveTo(26, 2.5, 28, -5.5);
    c.quadraticCurveTo(28, -2, 24, -1.5);
    c.closePath();
    c.fillStyle = colors[0];
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = colors[1];
    c.fillRect(-8, -4, 6, 8);
    c.fillRect(4, -4, 3, 8);
    c.restore();
    c.lineWidth = 1.5;
    c.strokeStyle = INK;
    c.stroke();
    c.fillStyle = "#2a2a3a";
    c.fillRect(-11, -4.5, 6, 3);
    c.fillRect(5, -4.5, 6, 3);
    c.restore();
  }
  function torch(c, t, seed = 0) {
    c.save();
    c.lineCap = "round";
    line(c, [[0, 0], [0, -16]], 3.4);
    line(c, [[0, 0], [0, -16]], 1.8, "#8a4e2a");
    const f = 1 + Math.sin(t * 17 + seed) * 0.12 + Math.sin(t * 29 + seed * 2) * 0.08;
    const lean = Math.sin(t * 5 + seed) * 1.2;
    c.beginPath();
    c.moveTo(-3.4, -16);
    c.quadraticCurveTo(-4.5, -22 * f, lean, -27 * f);
    c.quadraticCurveTo(4.5, -22 * f, 3.4, -16);
    c.closePath();
    c.fillStyle = "#ff7a1a";
    c.fill();
    c.lineWidth = 1.2;
    c.strokeStyle = "#7a2a10";
    c.stroke();
    c.beginPath();
    c.moveTo(-1.6, -16.5);
    c.quadraticCurveTo(-2, -20 * f, lean * 0.6, -23 * f);
    c.quadraticCurveTo(2, -20 * f, 1.6, -16.5);
    c.closePath();
    c.fillStyle = "#ffe066";
    c.fill();
    c.restore();
  }

  window.PisteFaune = { marmot, burrowBack, burrowFront, crow, chamois, fox, dog, groomer, heli, board, torch };
})();
