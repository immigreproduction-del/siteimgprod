/* Kafmonde — l’atlas des lieux, des amis et des sorties jouables. */
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const Maps = window.WorldMaps;
  // Le Kafmonde vu de loin : la grande rue dans l'ordre où on y marche (de gauche à droite), le Plateau
  // au-dessus des Toits, puis ce qui se visite à l'intérieur. Un lieu pas encore placé ici va avec
  // les intérieurs.
  const STREET = ["pistes", "gare", "toits", "foret", "kafville", "plage", "oasis", "erg", "sahara", "armadillo", "armaville", "armagare"];
  const ABOVE = { plateau: "toits" };
  // La montagne, en haut du télésiège (de gauche à droite) : une rangée à part, au-dessus de la rue.
  const MOUNTAIN = ["lac", "piste", "station", "chalet", "sommet"];
  const INSIDE = ["qg", "boite", "vieilleboite", "kafkanap", "kafkuisine", "oubliettes", "coffre", "trone", "studio", "supermarche", "kafe", "egouts", "saloon", "sherif"];
  const ATLAS_WIDTH = 1100;
  const ATLAS_HEIGHT = 490;
  const mod = (value, divisor) => ((value % divisor) + divisor) % divisor;
  const atlasTime = () => {
    const time = Number(window.KafAgenda?.now?.());
    return Number.isFinite(time) ? time : Date.now() / 1000;
  };
  const LANDMARKS = {
    sommet: [90, 77], chalet: [222, 113], station: [341, 108], piste: [226, 218],
    lac: [88, 247], pistes: [109, 372], gare: [235, 423], toits: [360, 378],
    plateau: [437, 239], foret: [471, 343], kafville: [594, 306], plage: [680, 422],
    oasis: [816, 396], erg: [830, 285], sahara: [943, 274], armadillo: [1017, 186],
    armaville: [992, 95], armagare: [845, 106],
  };
  const SCENES = {
    pistes: "ski", gare: "train", toits: "roof", foret: "tree", kafville: "town",
    plage: "beach", oasis: "palm", erg: "dune", sahara: "dune", armadillo: "clinic",
    armaville: "western", armagare: "train", plateau: "stage", lac: "lake", piste: "ski",
    station: "lift", chalet: "chalet", sommet: "peak", qg: "radio", boite: "disco",
    vieilleboite: "record", kafkanap: "couch", kafkuisine: "stove", kafsetup: "radio",
    oubliettes: "cave", coffre: "vault", trone: "crown", studio: "piano",
    supermarche: "shop", kafe: "cup", egouts: "sewer", saloon: "western", sherif: "badge",
  };
  const PINE = '<path class="atlas-trunk" d="M-2 0v7h4V0"/><path class="atlas-pine" d="M0-29 8-16H5l8 13Q0 3-13-3l8-13H-8Z"/><path class="atlas-frost" d="M0-29 8-16H4l4 7-8-4-7 3 3-6h-4Z"/>';
  const PEAK = '<path fill="var(--atlas-rock)" d="M3 47 29 9l18 25L58 17l19 30Z"/><path fill="var(--atlas-snow)" d="m18 25 11-16 13 18-11-3-7 7Zm32 4 8-12 9 15-8-4-4 5Z"/>';
  const CABIN = '<path fill="var(--atlas-wall)" d="M19 48V27l21-17 21 17v21Z"/><path fill="var(--atlas-roof)" d="m13 29 27-23 27 23-5 5-22-17-22 17Z"/><path fill="var(--atlas-light)" d="M28 34h10v9H28zm19 0h8v14h-8z"/>';
  const RAILWAY = '<path fill="var(--atlas-roof)" d="M11 37h43V20h13v23H11Z"/><path fill="var(--atlas-dark)" d="M18 18h20v7H18zm28 3h7v16h-7zM11 43h57v4H11z"/><path fill="var(--atlas-wall)" d="M20 24h15v14H20z"/><path fill="var(--atlas-light)" d="M24 26h8v8h-8z"/><circle fill="var(--atlas-dark)" cx="23" cy="46" r="6"/><circle fill="var(--atlas-dark)" cx="52" cy="46" r="6"/><circle fill="var(--atlas-dark)" cx="64" cy="46" r="5"/><path class="atlas-detail" d="M47 16q-8-3-5-8t12 2q2-9 10-6"/>';
  const WESTERN = '<path fill="var(--atlas-wall)" d="M12 47V27h16V17h25v7h13v23Z"/><path fill="var(--atlas-roof)" d="M9 29h19V16h26v8h14v8H53V22H29v14H9Z"/><path fill="var(--atlas-dark)" d="M25 47V35h7v12m10 0V30h8v17m8 0V36h6v11"/>';
  const VIGNETTES = {
    peak: PEAK + '<path class="atlas-detail" d="M29 9V2h19l-5 4 5 4H29"/><path fill="var(--atlas-roof)" d="M30 2h17l-5 4 5 4H30Z"/>',
    ski: PEAK + '<path class="atlas-detail" d="M34 28 15 46m49-17L47 46m-9-9 13-9"/><path fill="var(--atlas-roof)" d="m46 32 8-8 4 4-9 8Z"/>',
    chalet: CABIN + '<path fill="var(--atlas-snow)" d="M18 26 40 7l21 18-12-2-9-7-10 8Z"/><path class="atlas-detail" d="M54 15V8m4-4q8-1 5-5"/>',
    lift: '<path class="atlas-detail" d="m7 20 67-14M22 18v31m38-39v39m-9-25v-9"/><path fill="var(--atlas-roof)" d="M39 24h25v12H39Z"/><path fill="var(--atlas-light)" d="M43 27h17v5H43Z"/>',
    lake: '<path fill="var(--atlas-water)" d="M8 36q2-13 25-16 11-5 30 3 18 9 3 19-16 12-45 5Q8 44 8 36Z"/><path class="atlas-detail" d="m24 37 10-6 10 5 12-7m-12 7-5 9m15-22 9 6m-50 9h8"/><g transform="translate(67 22) scale(.54)">' + PINE + '</g>',
    train: RAILWAY,
    roof: '<path fill="var(--atlas-wall)" d="M8 47V27h23V15h20v13h19v19Z"/><path fill="var(--atlas-roof)" d="m4 30 11-16 16 13 10-20 15 19 14-9 7 12Z"/><path fill="var(--atlas-light)" d="M17 33h6v8h-6zm21-9h7v8h-7zm19 9h6v8h-6z"/><path class="atlas-detail" d="M57 9q6-5 9 0 4-5 10-2"/>',
    tree: '<g transform="translate(20 43) scale(.86)">' + PINE + '</g><g transform="translate(57 45) scale(.91)">' + PINE + '</g><g transform="translate(40 43) scale(1.33)">' + PINE + '</g>',
    stage: '<path fill="var(--atlas-dark)" d="M12 47V19h56v28Z"/><path fill="var(--atlas-roof)" d="M9 19q31-23 62 0l-7 5H16Z"/><path fill="var(--atlas-light)" d="m23 24-5 19h12Zm34 0-7 19h12Z"/><path class="atlas-detail" d="M39 29v15m-4-12h8"/>',
    town: '<path fill="var(--atlas-wall)" d="M8 47V28h16v6h6V18h20v16h6v-6h16v19Z"/><path fill="var(--atlas-roof)" d="m6 29 9-14 11 14m2-10L40 3l12 16m2 10 11-14 9 14"/><path fill="var(--atlas-light)" d="M12 33h7v6h-7zm49 0h7v6h-7zM35 21h10v8H35zM35 47V36q5-7 10 0v11Z"/>',
    beach: '<path fill="var(--atlas-water)" d="M3 43q12-8 30-4t44-8v13q-19 10-36 6T3 52Z"/><path class="atlas-detail" d="m42 45 4-26m-24 23 10-1m27 3 11-4"/><path fill="var(--atlas-roof)" d="M20 25q20-33 42 0-10-4-16-1-12-4-26 1Z"/><path fill="var(--atlas-snow)" d="M34 23q4-14 10-13 6 4 9 13l-7 1Z"/>',
    palm: '<path fill="var(--atlas-water)" d="M5 45q10-14 32-9 20-5 37 9-8 9-34 7T5 45Z"/><path fill="var(--atlas-wall)" d="M31 43q0-12 8-22l4 1q-6 12-5 22Z"/><path fill="var(--atlas-pine)" d="M40 23q-12-11-23 0 2-17 22-8-4-10-14-10 19-5 20 11 12-10 23 2-14-3-21 4 12-2 16 9-13-8-23-8Z"/>',
    dune: '<path fill="var(--atlas-wall)" d="M2 42q22-7 32-24 10-13 21 2l23 24v7H2Z"/><path fill="var(--atlas-roof)" d="M2 43q22-7 32-24L27 36l-9 12H2Z"/><path class="atlas-detail" d="M29 44q16-10 32-5m-20 8q18-6 32-2"/>',
    clinic: CABIN + '<path fill="var(--atlas-light)" d="M35 30h13v13H35z"/><path fill="var(--atlas-roof)" d="M40 32h3v9h-3zm-3 3h9v3h-9z"/>',
    western: WESTERN,
    radio: '<rect x="17" y="21" width="46" height="27" rx="5" fill="var(--atlas-roof)"/><path class="atlas-detail" d="M25 20 52 7m-4 25h10m-9 6h7"/><circle fill="var(--atlas-light)" cx="33" cy="34" r="8"/>',
    disco: '<path class="atlas-detail" d="M40 4v9m-19 4-8-4m46 4 8-4m-48 21-9 5m50-5 9 5"/><circle fill="var(--atlas-roof)" cx="40" cy="29" r="17"/><path fill="var(--atlas-light)" d="M39 14h6v7h-6zm8 7h8v7h-8zm-17 8h7v7h-7zm9 7h8v8h-8zm-1-14h7v6h-7z"/>',
    record: '<circle fill="var(--atlas-dark)" cx="38" cy="29" r="20"/><circle fill="var(--atlas-roof)" cx="38" cy="29" r="10"/><circle fill="var(--atlas-light)" cx="38" cy="29" r="3"/><path class="atlas-detail" d="M26 17q-9 9-5 18m41-18 7-3v20l-8 4"/>',
    couch: '<path fill="var(--atlas-roof)" d="M17 39V23q0-8 7-8h32q7 0 7 8v16Z"/><path fill="var(--atlas-wall)" d="M13 44 10 32q0-8 8-6 5 1 5 9h34q0-8 5-9 8-2 8 6l-3 12Z"/><path class="atlas-detail" d="M21 45v4m38-4v4M40 17v16"/>',
    stove: '<path fill="var(--atlas-wall)" d="M21 47V16h38v31Z"/><path fill="var(--atlas-dark)" d="M26 30h28v13H26Z"/><path class="atlas-detail" d="M27 22h2m5 0h2m5 0h2m5 0h2M27 12h26"/>',
    cave: '<path fill="var(--atlas-rock)" d="M9 49 15 31l9-4 3-12 17-6 13 8 3 11 11 8v13Z"/><path fill="var(--atlas-dark)" d="M23 49V35q15-24 33 0v14Z"/><path class="atlas-detail" d="M29 30v19m10-26v26m10-21v21M23 39h33"/>',
    vault: '<path fill="var(--atlas-dark)" d="M16 45V15h48v30Z"/><path fill="var(--atlas-wall)" d="M23 40V20h34v20Z"/><circle fill="var(--atlas-roof)" cx="40" cy="30" r="8"/><path class="atlas-detail" d="M40 25v10m-5-5h10M15 49h50"/>',
    crown: '<path fill="var(--atlas-light)" d="m16 18 12 9L40 11l12 16 12-9-8 23H24Z"/><path fill="var(--atlas-roof)" d="M24 37h32v6H24zm13-6 3-5 3 5-3 4Z"/>',
    piano: '<path fill="var(--atlas-dark)" d="M12 16h56v31H12Z"/><path fill="var(--atlas-snow)" d="M17 23h46v18H17Z"/><path class="atlas-detail" d="M23 24v16m7-16v16m7-16v16m7-16v16m7-16v16m7-16v16"/><path fill="var(--atlas-dark)" d="M21 23h4v11h-4zm7 0h4v11h-4zm14 0h4v11h-4zm7 0h4v11h-4zm7 0h4v11h-4z"/>',
    shop: '<path fill="var(--atlas-wall)" d="M14 48V23h52v25Z"/><path fill="var(--atlas-dark)" d="M20 33h18v10H20zm28 0h10v15H48Z"/><path fill="var(--atlas-roof)" d="M12 16h56l5 13H7Z"/><path fill="var(--atlas-snow)" d="M20 16h8l-1 13H17zm16 0h8l1 13H35zm16 0h8l3 13H53z"/>',
    cup: '<path fill="var(--atlas-wall)" d="M14 24h40v9q-5 15-20 15T14 33Z"/><path class="atlas-detail" d="M55 27q24-2 8 11l-13 1M9 49h63M29 20q-6-4 4-9m9 9q-6-3 3-12"/>',
    sewer: '<path fill="var(--atlas-rock)" d="M14 48V30q2-20 26-20t26 20v18Z"/><path fill="var(--atlas-dark)" d="M22 48V33q1-15 18-15t18 15v15Z"/><path fill="var(--atlas-water)" d="M13 43q17-7 31-2t25-2v12H13Z"/><path class="atlas-detail" d="M32 29v16m8-19v19m8-16v16"/>',
    badge: '<path fill="var(--atlas-light)" d="m40 8 8 12 14-1-6 13 7 12-15 1-8 10-8-10-15-1 7-12-6-13 14 1Z"/><circle fill="var(--atlas-roof)" cx="40" cy="32" r="8"/>',
  };

  function landmark(scene) {
    return `<svg viewBox="0 0 80 55" focusable="false"><g class="atlas-ink">${VIGNETTES[scene] || CABIN}</g></svg>`;
  }

  function terrain() {
    return `<svg class="monde-atlas-terrain" viewBox="0 0 ${ATLAS_WIDTH} ${ATLAS_HEIGHT}" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="atlas-paper" width="26" height="26" patternUnits="userSpaceOnUse">
          <path d="M2 5h1m8 15h1m9-8h1m2 12h1m-21 0h1" fill="none" stroke="var(--atlas-dark)" opacity=".18" stroke-linecap="round"/>
        </pattern>
        <g id="atlas-fir">${PINE}</g>
        <g id="atlas-cactus">
          <path d="M0 5v-37m0 16h-9v-10m9 15H9v-13" fill="none" stroke="var(--atlas-pine)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
        </g>
        <path id="atlas-shore" d="M0 0H415q-32 31-19 55 15 22 70 27 46 5 44 41-2 37 57 42 42 4 58 40 20 32 69 36 48 4 57 36 9 18 37 15 15-44 6-84-17-34-4-71 15-42-9-67Q762 36 789 0h311v490H795q-36-46-76-20-20 15-53-5-23-15-67 3-30 15-68 1-29-12-66 6-45 26-112 4-31-10-68 11H0Z"/>
        <clipPath id="atlas-land-cut"><use href="#atlas-shore"/></clipPath>
      </defs>
      <path fill="var(--atlas-water)" d="M0 0h1100v490H0z"/>
      <path class="atlas-waves" d="M432 44q12-5 23 0m47 38q12-5 23 0m58 46q12-5 23 0m37 32q12-5 23 0m28 42q12-5 23 0m28 40q12-5 23 0m-52-197q12-5 23 0m-21 10q8-4 16 0m-155 2q15-5 29 0m-19 12q9-4 20 0m44 40q14-5 28 0m-10 11q9-4 18 0m-139 23q9-4 18 0m142 291q13-5 26 0m-2 12q7-4 15 0m-272 16q12-4 22 0"/>
      <use href="#atlas-shore" class="atlas-coast"/>
      <g clip-path="url(#atlas-land-cut)">
        <use href="#atlas-shore" fill="var(--atlas-meadow)"/>
        <path fill="var(--atlas-sand)" d="M1110-8H772q-47 62-4 93 23 30-4 68-34 41-9 80 22 41 2 75-12 18-3 35-5 24-34 26-22 5-27 21-10 20 18 43 23 20 33 61h366Z"/>
        <path fill="var(--atlas-beach)" d="M606 196q24 33 96 37 49 10 74 53l24 16q-10 24-28 32-35 3-42-27-15-19-47-21-76-10-77-90ZM594 470q34-50 85-22 24 11 36 0 31-12 55 18l31 33H520Z"/>
        <path fill="var(--atlas-forest)" d="M-30 316q95 14 158-28 103-64 203-21 40 27 76 8 38-20 76 8 35 33 84 19 43-14 67 34 3 29-34 44-50 19-92 53-32 25-90 4-39-17-90 21-28 17-94 1-71-14-148 16L-30 490Z"/>
        <path fill="var(--atlas-rock)" d="M-44 324 21 190 96 18l40 57 31-45 37 49 74-69 82 88 60 41 70 108-65 31-73-53-47 73-43-48-76 70-56-24-87 55Z"/>
        <path fill="var(--atlas-glacier)" d="m-20 239 70-90L96 18l40 57 31-45 37 49 74-69 82 88 60 41 70 108-73-22-45-49-33 28-68-89-17 76-61-32-53 93-38-32-72 70Z"/>
        <path fill="var(--atlas-snow)" d="M60 106 96 18l40 57 31-45 37 49 74-69 82 88 60 41 32 54-63-48-34 7-29-48-22 10-25-37-37 33-15 30-54-29-37 38-7-43-31 13-14-24Z"/>
        <path class="atlas-contour" d="m3 232 46-37 52-52 36 47 37-48m-166 120 31-26 23-11 38 3m46 51 35-22 27-32 28 19 31-29 31 16 36-32 41 32m-31-101 26 24 29-12 43 28m-432 210q85 10 125-18 72-40 118-24m27 89q53-40 107-20 45 20 80-10m-33-97q24 23 51 10 46-24 71 8m-146-98q41-26 78 7 26 25 65 7m30 166q52-45 106-39 42 6 64-9"/>
        <path class="atlas-pond" d="M26 274q13-30 58-43 50-16 66 8 12 21-14 36-19 12-54 9-41 19-56-10ZM776 390q36-29 66-11 20 10 8 27-19 21-57 14-27-4-17-30Z"/>
        <path class="atlas-waves" d="M42 266q16-7 44-5m-36 12q19-3 30-5m22-15q13-6 26-5m668 146q14-5 27 0m-18 11q16-5 31-3"/>
        <path class="atlas-dunes" d="M793 67q39-29 92-17t118-12q60-22 110 0M786 79q38-19 84-17m85 59q65-47 157-30m-333 94q34 9 61-5 49-30 97-12m-128 36q31-1 44-10m-79 121q50 14 85-15 67-40 142-18 50 10 109-21M809 328q38-4 64-22 39-24 83-19m-109 63q34-17 70-18 44 9 88-10t94-19m-260 72q64-31 103-17 47 14 101-3m-186 67q46-14 91 0 56 18 95-10m-126 31q42 19 85 1m11-273q38-28 79-19m-51 26q33-15 51-13"/>
        <path fill="url(#atlas-paper)" d="M0 0h1100v490H0z"/>
      </g>
      <g class="atlas-woods">
        <use href="#atlas-fir" transform="translate(40 282) scale(.83)"/><use href="#atlas-fir" transform="translate(15 300) scale(1.08)"/><use href="#atlas-fir" transform="translate(36 329) scale(.66)"/><use href="#atlas-fir" transform="translate(77 322) scale(.72)"/><use href="#atlas-fir" transform="translate(148 289) scale(.73)"/>
        <use href="#atlas-fir" transform="translate(268 312) scale(.62)"/><use href="#atlas-fir" transform="translate(283 319) scale(.76)"/><use href="#atlas-fir" transform="translate(316 308) scale(.96)"/><use href="#atlas-fir" transform="translate(343 298) scale(.8)"/>
        <use href="#atlas-fir" transform="translate(425 302) scale(.77)"/><use href="#atlas-fir" transform="translate(457 301) scale(.94)"/><use href="#atlas-fir" transform="translate(494 302) scale(.7)"/><use href="#atlas-fir" transform="translate(512 330) scale(.92)"/><use href="#atlas-fir" transform="translate(492 405) scale(1.03)"/><use href="#atlas-fir" transform="translate(520 419) scale(.79)"/><use href="#atlas-fir" transform="translate(463 428) scale(.7)"/><use href="#atlas-fir" transform="translate(420 429) scale(.82)"/>
        <use href="#atlas-cactus" transform="translate(880 214) scale(.59)"/><use href="#atlas-cactus" transform="translate(957 224) scale(.88)"/><use href="#atlas-cactus" transform="translate(1004 306) scale(.66)"/><use href="#atlas-cactus" transform="translate(1046 332) scale(1.01)"/><use href="#atlas-cactus" transform="translate(1073 240) scale(.72)"/><use href="#atlas-cactus" transform="translate(864 448) scale(.8)"/>
      </g>
      <g class="atlas-region">
        <text x="104" y="177">LE MASSIF</text>
        <text x="651" y="157">BAIE DU KAFMONDE</text>
        <text x="452" y="465">VALLÉE DE KAFVILLE</text>
        <text x="955" y="373">LES TERRES OCRE</text>
      </g>
      <g class="atlas-compass" transform="translate(629 80)">
        <circle r="28"/><circle r="21"/>
        <path d="M0-33 6-6 33 0 6 6 0 33-6 6-33 0-6-6Z"/>
        <path class="atlas-compass-north" d="M0-33 6-6 0 0-6-6Z"/>
        <text y="-41">N</text>
      </g>
      <path class="atlas-stars" d="M451 46h3m-1.5-1.5v3m76-15h5m-2.5-2.5v5m157 12h6m-3-3v6m52 70h4m-2-2v4m-45 40h5m-2.5-2.5v5m-141 11h4m-2-2v4"/>
      <g class="atlas-holiday">
        <path fill="#356a58" stroke="#f8f3d9" stroke-width="2" d="m536 242 11 14h-6l12 13h-14v6h-6v-6h-14l12-13h-6Z"/>
        <circle cx="536" cy="242" r="3" fill="#ffca59"/><circle cx="535" cy="255" r="2" fill="#e87764"/><circle cx="543" cy="265" r="2.5" fill="#ffca59"/><circle cx="529" cy="266" r="2" fill="#e87764"/>
        <path d="M71 201v10m-5-5h10m231-33v10m-5-5h10m117 21v10m-5-5h10m131 181v10m-5-5h10m292 26v10m-5-5h10" stroke="var(--atlas-snow)" stroke-linecap="round" stroke-width="2.5"/>
      </g>
    </svg>`;
  }
  let options = null;
  let destination = "";
  let routePath = [];
  let guidedMap = "";
  let activeEventId = "";

  // Le trajet suit les sorties effectivement jouables, y compris les portes. Il ne
  // fabrique aucun raccourci : le guidage indique une sortie à la fois.
  function findRoute(from, to) {
    if (!from || !to || !Maps[from] || !Maps[to]) return [];
    const queue = [[from]], seen = new Set([from]);
    while (queue.length) {
      const path = queue.shift();
      if (path[path.length - 1] === to) return path;
      for (const exit of Maps[path[path.length - 1]]?.exits || []) {
        if (Maps[exit.to]?.name && !seen.has(exit.to)) {
          seen.add(exit.to);
          queue.push([...path, exit.to]);
        }
      }
    }
    return [];
  }

  function choose(id) {
    if (!Maps[id]?.name) return;
    destination = id;
    guidedMap = options?.mapId();
    routePath = findRoute(guidedMap, destination);
    if (isOpen()) updateRoute();
  }

  const rail = (a,b) => (a === "gare" && b === "armagare") || (a === "armagare" && b === "gare");
  function routeMessage(mapId) {
    if (!destination) return "Choisis un lieu pour préparer ton trajet à pied.";
    if (mapId === destination) return `Destination atteinte · ${Maps[destination].name}`;
    if (routePath.length < 2) return `Aucun chemin praticable trouvé vers ${Maps[destination].name}.`;
    const next = routePath[1];
    const via = rail(mapId,next) ? "En train" : [mapId,next].includes("telesiege") ? "En télésiège" : "À pied";
    return `${via} : ${Maps[next]?.name || next} · ${routePath.length - 1} sortie${routePath.length > 2 ? "s" : ""} · Destination : ${Maps[destination].name}.`;
  }

  function routePanel(mapId = options?.mapId()) {
    let panel = $("#mondeRouteStatus");
    if (!panel) {
      panel = document.createElement("div");
      panel.id = "mondeRouteStatus";
      panel.className = "monde-route-status";
      $("#mondePlanSum").after(panel);
    }
    const current = mapId;
    if (!guidedMap || guidedMap !== current || panel.dataset.target !== destination) {
      guidedMap = current;
      panel.dataset.target = destination;
      routePath = destination ? findRoute(current, destination) : [];
    }
    const path = routePath;
    panel.replaceChildren();
    const summary = document.createElement("p");
    summary.className = "monde-route-summary";
    summary.textContent = routeMessage(current);
    panel.append(summary);
    if (path.length > 1) {
      const steps = document.createElement("ol");
      steps.className = "monde-route-steps";
      steps.setAttribute("aria-label", "Étapes du trajet");
      for (const id of path.slice(1)) {
        const step = document.createElement("li");
        step.textContent = Maps[id]?.name || id;
        if (id === destination) step.dataset.arrival = "true";
        steps.append(step);
      }
      panel.append(steps);
    }
    if (destination) {
      const stop = document.createElement("button");
      stop.type = "button";
      stop.className = "monde-button";
      stop.textContent = current === destination ? "Terminer" : "Arrêter le guidage";
      stop.onclick = () => window.WorldRoute.clear();
      panel.append(stop);
    }
    panel.dataset.active = String(Boolean(destination));
  }

  function updateRoute() {
    routePanel();
    const visited = new Set(routePath);
    const body = $("#mondePlanBody");
    for (const item of body.querySelectorAll("[data-map]")) {
      const id = item.dataset.map;
      item.dataset.destination = String(id === destination);
      item.dataset.onRoute = String(visited.has(id));
      item.setAttribute("aria-pressed", String(id === destination));
    }
    requestAnimationFrame(drawConnections);
  }

  function face(friend) {
    const dot = document.createElement("span");
    dot.className = "monde-plan-face";
    dot.title = friend.name;
    const letter = () => { dot.textContent = (friend.name || "?").charAt(0).toUpperCase(); };
    if (friend.avatar) {
      const image = document.createElement("img");
      image.src = friend.avatar;
      image.alt = "";
      image.addEventListener("error", letter);
      dot.append(image);
    } else letter();
    return dot;
  }

  // Un lieu : son nom, combien y sont, les amis qui y sont, et « Tu es ici ».
  function place(id, counts, friends) {
    const map = Maps[id];
    const item = document.createElement("li");
    item.className = "monde-plan-place";
    if (Maps.desktop) {
      item.dataset.map = id;
      item.tabIndex = 0;
      item.setAttribute("role", "button");
    }
    const here = id === options.mapId();
    const count = here ? Math.max(counts[id] || 0, options.hereCount()) : counts[id] || 0;
    item.dataset.here = String(here);
    item.dataset.empty = String(!count);
    item.dataset.scene = SCENES[id] || "town";
    if (activeEventId === id) item.dataset.eventActive = "true";
    const mates = friends.filter((friend) => friend.map === id);
    item.title = `${map.name} : ${count ? `${count} présent${count > 1 ? "s" : ""}` : "personne"}${mates.length ? ` (${mates.map((friend) => friend.name).join(", ")})` : ""}`;
    if (Maps.desktop) item.setAttribute("aria-label", `${item.title}${here ? ". Tu es ici" : ""}`);
    const name = document.createElement("span");
    name.className = "monde-plan-name";
    name.textContent = map.name;
    if (Maps.desktop) {
      const art = document.createElement("span");
      art.className = "monde-plan-art";
      art.setAttribute("aria-hidden", "true");
      art.innerHTML = landmark(item.dataset.scene);
      item.append(art);
    }
    item.append(name);
    if (destination === id) item.dataset.destination = "true";
    if (count && !here) {
      const badge = document.createElement("span");
      badge.className = "monde-plan-count";
      badge.textContent = String(count);
      badge.setAttribute("aria-label", `${count} présent${count > 1 ? "s" : ""}`);
      item.append(badge);
    }
    // Kafkalino en direct : son live passe sur le panneau de l'Accueil.
    if (id === "kafville" && options.live?.()) {
      const tag = document.createElement("span");
      tag.className = "monde-plan-live";
      tag.textContent = "En direct";
      item.title += " — Kafkalino en direct sur le panneau";
      item.append(tag);
    }
    if (mates.length) {
      const faces = document.createElement("span");
      faces.className = "monde-plan-faces";
      faces.append(...mates.slice(0, 3).map(face));
      if (mates.length > 3) {
        const more = document.createElement("span");
        more.className = "monde-plan-face is-more";
        more.textContent = `+${mates.length - 3}`;
        faces.append(more);
      }
      item.append(faces);
    }
    if (here) {
      const you = document.createElement("span");
      you.className = "monde-plan-you";
      you.textContent = count > 1 ? `Tu es ici · ${count}` : "Tu es ici";
      item.append(you);
    }
    return item;
  }

  const isOpen = () => !$("#mondePlan").hidden;

  function atlas(outdoors, indoors, counts, friends) {
    const body = $("#mondePlanBody");
    const world = document.createElement("section");
    world.className = "monde-atlas-world";
    world.setAttribute("aria-label", "Carte du Kafmonde");
    world.insertAdjacentHTML("beforeend", terrain());
    world.insertAdjacentHTML("beforeend", '<svg class="atlas-motion" viewBox="0 0 1100 490" aria-hidden="true" focusable="false"><path class="atlas-lift-cable" d="M109 372 Q218 266 341 108"/><path class="atlas-rail-path" d="M235 423 Q548 456 845 106"/><g class="atlas-clouds"><path d="M408 122q-8-13 9-17 1-19 20-16 9-16 25-2 17-4 18 12 20 1 11 18z"/><path d="M710 174q-8-13 9-17 1-19 20-16 9-16 25-2 17-4 18 12 20 1 11 18z"/></g><g class="atlas-lights"><circle cx="596" cy="306" r="3"/><circle cx="680" cy="422" r="3"/><circle cx="816" cy="396" r="3"/><circle cx="943" cy="274" r="3"/><circle cx="992" cy="95" r="3"/></g><g class="atlas-chairs"></g><g class="atlas-train"></g></svg>');
    const pins = document.createElement("ul");
    pins.className = "monde-atlas-pins";
    for (const id of outdoors) {
      const [x, y] = LANDMARKS[id];
      const item = place(id, counts, friends);
      item.style.setProperty("--atlas-x", `${100 * x / ATLAS_WIDTH}%`);
      item.style.setProperty("--atlas-y", `${100 * y / ATLAS_HEIGHT}%`);
      pins.append(item);
    }
    world.append(pins);
    const legend = document.createElement("ul");
    legend.className = "monde-atlas-legend";
    legend.innerHTML = '<li data-key="road">À pied</li><li data-key="rail">Train</li><li data-key="lift">Télésiège</li><li data-key="route">Ton trajet</li>';
    world.append(legend);
    const event = window.KafAgenda?.eventAt?.(atlasTime());
    if (event?.active && LANDMARKS[event.id]) {
      const marker = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      marker.classList.add("atlas-event-marker");
      marker.setAttribute("cx", String(LANDMARKS[event.id][0]));
      marker.setAttribute("cy", String(LANDMARKS[event.id][1] - 25));
      marker.setAttribute("r", "9");
      marker.setAttribute("aria-hidden", "true");
      world.querySelector(".atlas-motion").append(marker);
    }
    if (event?.active && Maps[event.id]?.name) {
      const notice = document.createElement("p");
      notice.className = "atlas-event";
      notice.textContent = `En ce moment · ${event.title} · ${Maps[event.id].name}`;
      world.append(notice);
      if (LANDMARKS[event.id]) {
        notice.dataset.map = event.id;
        notice.style.setProperty("--event-x", `${100 * LANDMARKS[event.id][0] / ATLAS_WIDTH}%`);
        notice.style.setProperty("--event-y", `${100 * LANDMARKS[event.id][1] / ATLAS_HEIGHT}%`);
      }
    }
    const time = atlasTime();
    const line = window.KafLine;
    const departures = line ? [
      { station: "gare", value: line.next("gare", time, 1) },
      { station: "armagare", value: line.next("armagare", time, 1) },
    ] : [];
    const departure = departures.filter((item) => item.value).sort((a, b) => a.value.at - b.value.at)[0];
    const parisClock = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" });
    const railNote = document.createElement("p");
    railNote.className = "atlas-rail-note";
    railNote.textContent = departure
      ? `Prochain train · ${departure.station === "gare" ? "vers Armadillo" : "vers Kafville"} · ${parisClock.format(new Date(departure.value.at * 1000))}`
      : "Train · horaire indisponible";
    world.append(railNote);
    for (const id of outdoors) {
      const landmarkPoint = LANDMARKS[id];
      const mates = friends.filter((friend) => friend.map === id && friend.id);
      if (!landmarkPoint || !mates.length) continue;
      const group = document.createElement("span");
      group.className = "atlas-presence";
      group.style.setProperty("--atlas-x", `${100 * landmarkPoint[0] / ATLAS_WIDTH}%`);
      group.style.setProperty("--atlas-y", `${100 * landmarkPoint[1] / ATLAS_HEIGHT}%`);
      group.setAttribute("aria-label", `${mates.length} ami${mates.length > 1 ? "s" : ""} à ${Maps[id].name}`);
      for (const friend of mates.slice(0, 3)) {
        const canvas = document.createElement("canvas");
        canvas.width = 48; canvas.height = 56;
        canvas.className = "atlas-friend";
        canvas.title = friend.name || "Ami présent";
        canvas.setAttribute("aria-hidden", "true");
        const drawn = window.WorldLook?.portraitOf?.(canvas, friend.id, performance.now());
        if (drawn) group.append(canvas);
        else {
          const silhouette = document.createElement("span");
          silhouette.className = "atlas-friend atlas-friend-silhouette";
          silhouette.title = friend.name || "Ami présent";
          silhouette.setAttribute("aria-hidden", "true");
          group.append(silhouette);
        }
      }
      if (mates.length > 3) {
        const more = document.createElement("span");
        more.className = "atlas-friend-more";
        more.textContent = `+${mates.length - 3}`;
        group.append(more);
      }
      world.append(group);
    }
    const interiors = document.createElement("section");
    interiors.className = "monde-atlas-interiors";
    const heading = document.createElement("h3");
    heading.textContent = "Les lieux à visiter";
    const rooms = document.createElement("ul");
    rooms.className = "monde-plan-row is-inside";
    rooms.append(...indoors.map((id) => place(id, counts, friends)));
    interiors.append(heading, rooms);
    body.replaceChildren(world, interiors);
    body.dataset.dark = String((window.WorldSky?.state()?.light ?? 1) < .45);
    body.dataset.season = window.WorldFete?.season?.() || "normal";
    body.dataset.reduced = String(Boolean(window.kafMotionReduced ?? matchMedia("(prefers-reduced-motion: reduce)").matches));
    let lite = false;
    try { lite = window.KafRendu?.current?.() === "lite" || localStorage.getItem("monde-leger") === "1"; } catch {}
    body.dataset.lite = String(lite);
    updateAtlasMotion(world, time);
  }

  function updateAtlasMotion(world, time = atlasTime()) {
    const body = $("#mondePlanBody");
    if (!world?.isConnected || !body) return;
    const reduced = body.dataset.reduced === "true" || body.dataset.lite === "true";
    const motion = world.querySelector(".atlas-motion");
    if (!motion) return;
    const reducedValue = reduced ? 0 : 1;
    const addTrain = (station, direction) => {
      const line = window.KafLine;
      if (!line) return;
      const departure = line.next(station, time - 18, direction);
      let x, y;
      if (departure && departure.at <= time && time - departure.at < 18 && departure.to) {
        const progress = reduced ? 0.5 : Math.max(0, (time - departure.at) / 18);
        const [x0, y0] = LANDMARKS[station];
        const dest = station === "gare" ? "armagare" : "gare";
        const [x1, y1] = LANDMARKS[dest];
        x = x0 + (x1 - x0) * progress;
        y = y0 + (y1 - y0) * progress;
      } else {
        const visit = line.visit(station, time);
        if (visit.phase < 151 || visit.phase > 180) return;
        const incoming = station === "gare" ? "armagare" : "gare";
        const [x0, y0] = LANDMARKS[incoming], [x1, y1] = LANDMARKS[station];
        const arrival = reduced ? 1 : Math.max(0, Math.min(1, (visit.phase - 151) / 9));
        x = x0 + (x1 - x0) * arrival;
        y = y0 + (y1 - y0) * arrival;
      }
      const symbol = document.createElementNS("http://www.w3.org/2000/svg", "g");
      symbol.setAttribute("transform", `translate(${x} ${y})`);
      symbol.classList.add("atlas-train-symbol");
      symbol.innerHTML = '<path d="M-12 3h23v-9H6v-5H-8v5h-4z"/><circle cx="-6" cy="5" r="2.5"/><circle cx="7" cy="5" r="2.5"/><path class="atlas-train-steam" d="M-5-13q-4-5 1-8m5 7q-3-5 2-8"/>';
      motion.querySelector(".atlas-train").append(symbol);
    };
    motion.querySelector(".atlas-train").replaceChildren();
    addTrain("gare", 1);
    addTrain("armagare", 1);
    const chairs = motion.querySelector(".atlas-chairs");
    chairs.replaceChildren();
    const LOOP = 84, RIDE = 36, GAP = LOOP / 14;
    for (let k = 0; k < (reduced ? 1 : 5); k += 1) {
      const phase = reduced ? 18 : mod(time + k * GAP, LOOP);
      if (phase >= RIDE && phase < RIDE + 6 || phase >= 2 * RIDE + 6) continue;
      const up = phase < RIDE;
      const progress = up ? 1 - phase / RIDE : (phase - RIDE - 6) / RIDE;
      const p0 = up ? LANDMARKS.station : LANDMARKS.pistes;
      const p1 = up ? LANDMARKS.pistes : LANDMARKS.station;
      const x = p0[0] + (p1[0] - p0[0]) * progress;
      const y = p0[1] + (p1[1] - p0[1]) * progress;
      const chair = document.createElementNS("http://www.w3.org/2000/svg", "g");
      chair.setAttribute("transform", `translate(${x} ${y})`);
      chair.classList.add("atlas-chair");
      chair.innerHTML = '<path d="M0-4v8m-5-1h10m-9 0v5h8v-5"/>';
      chairs.append(chair);
    }
    motion.style.setProperty("--atlas-motion", reducedValue);
  }

  // Le voyage en télésiège relie ses deux terminus par la carte intermédiaire.
  function hasExit(from, to) {
    return Maps[from]?.exits?.some((exit) => exit.to === to);
  }

  function edgeId(a, b) { return [a, b].sort().join("|"); }

  function drawConnections() {
    if (!Maps.desktop || !isOpen()) return;
    const body = $("#mondePlanBody");
    const nodes = new Map([...body.querySelectorAll("[data-map]")].map((node) => [node.dataset.map, node]));
    let svg = body.querySelector(".monde-plan-connections");
    if (!svg) {
      svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.classList.add("monde-plan-connections");
      svg.setAttribute("aria-hidden", "true");
      body.prepend(svg);
    }
    const bounds = body.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    svg.setAttribute("viewBox", `0 0 ${bounds.width} ${bounds.height}`);
    svg.setAttribute("width", String(bounds.width));
    svg.setAttribute("height", String(bounds.height));
    const active = new Set();
    const visibleRoute = routePath.filter((id) => id !== "telesiege");
    for (let i = 1; i < visibleRoute.length; i++) {
      active.add(edgeId(visibleRoute[i - 1], visibleRoute[i]));
    }
    const edges = new Map();
    for (const from of nodes.keys()) {
      for (const exit of Maps[from]?.exits || []) {
        if (!nodes.has(exit.to) || from === exit.to) continue;
        const key = edgeId(from, exit.to);
        if (!(LANDMARKS[from] && LANDMARKS[exit.to]) && !active.has(key)) continue;
        if (!edges.has(key)) edges.set(key, [from, exit.to]);
      }
    }
    if (nodes.has("pistes") && nodes.has("station") && hasExit("pistes", "telesiege") && hasExit("telesiege", "station")) {
      edges.set(edgeId("pistes", "station"), ["pistes", "station", "lift"]);
    }
    const lines = [];
    for (const [key, [from, to, mode]] of edges) {
      const a = nodes.get(from).getBoundingClientRect(), b = nodes.get(to).getBoundingClientRect();
      const x1 = a.left + a.width / 2 - bounds.left, y1 = a.top + a.height / 2 - bounds.top;
      const x2 = b.left + b.width / 2 - bounds.left, y2 = b.top + b.height / 2 - bounds.top;
      const isRail = rail(from, to);
      const bend = Math.min(26, Math.abs(x2 - x1) * .19);
      const d = isRail
        ? `M${x1},${y1} C${bounds.width * .42},${bounds.width * .44} ${bounds.width * .82},${bounds.width * .45} ${bounds.width * .91},${bounds.width * .37} S${bounds.width * .95},${y2} ${x2},${y2}`
        : `M${x1},${y1} Q${(x1 + x2) / 2},${(y1 + y2) / 2 + bend} ${x2},${y2}`;
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", d);
      path.dataset.from = from; path.dataset.to = to;
      path.dataset.mode = mode || (isRail ? "rail" : LANDMARKS[from] && LANDMARKS[to] ? "road" : "door");
      path.dataset.onRoute = String(active.has(key));
      lines.push(path);
    }
    lines.sort((a, b) => Number(a.dataset.onRoute === "true") - Number(b.dataset.onRoute === "true"));
    svg.replaceChildren(...lines);
    svg.dataset.connections = String(lines.length);
  }
  function listPlaces(known, counts, friends) {
    const street = STREET.filter(known);
    const mountain = MOUNTAIN.filter(known);
    const placed = new Set([...street, ...Object.keys(ABOVE), ...MOUNTAIN, ...INSIDE]);
    const inside = [...INSIDE.filter(known), ...Object.keys(Maps).filter((id) => known(id) && !placed.has(id))];

    const top = document.createElement("ul");
    top.className = "monde-plan-row is-above";
    top.style.setProperty("--n", street.length);
    for (const [id, below] of Object.entries(ABOVE)) {
      if (!known(id) || !street.includes(below)) continue;
      const item = place(id, counts, friends);
      item.style.gridColumn = String(street.indexOf(below) + 1);
      top.append(item);
    }
    const road = document.createElement("ul");
    road.className = "monde-plan-row is-street";
    road.style.setProperty("--n", street.length);
    road.append(...street.map((id) => place(id, counts, friends)));
    const title = document.createElement("h3");
    title.textContent = "À l'intérieur";
    const rooms = document.createElement("ul");
    rooms.className = "monde-plan-row is-inside";
    rooms.style.setProperty("--n", 6);
    rooms.append(...inside.map((id) => place(id, counts, friends)));
    const peaks = [];
    if (mountain.length) {
      const heading = document.createElement("h3");
      heading.textContent = "Montagne";
      const row = document.createElement("ul");
      row.className = "monde-plan-row is-street";
      row.style.setProperty("--n", mountain.length);
      row.append(...mountain.map((id) => place(id, counts, friends)));
      peaks.push(heading, row);
    }
    $("#mondePlanBody").replaceChildren(...peaks, top, road, title, rooms);
  }

  function render() {
    if (!isOpen()) return;
    const counts = options.counts();
    const friends = options.friends();
    const activeEvent = window.KafAgenda?.eventAt?.(atlasTime());
    activeEventId = activeEvent?.active && Maps[activeEvent.id]?.name ? activeEvent.id : "";
    const known = (id) => Boolean(Maps[id]?.name) && !Maps[id].trip;
    if (Maps.desktop) {
      const outdoors = Object.keys(LANDMARKS).filter(known);
      const indoor = new Set([...INSIDE, ...Object.keys(Maps)]);
      const indoors = [...indoor].filter((id) => known(id) && !LANDMARKS[id]);
      const focused = document.activeElement?.closest("#mondePlanBody [data-map]")?.dataset.map;
      atlas(outdoors, indoors, counts, friends);
      if (focused && Maps[focused]) $("#mondePlanBody").querySelector(`[data-map="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
      updateRoute();
    } else {
      listPlaces(known, counts, friends);
    }

    const total = Math.max(options.total(), 1);
    const online = friends.filter((friend) => friend.map).length;
    $("#mondePlanSum").textContent = `${total} présent${total > 1 ? "s" : ""} dans le Kafmonde${online ? `, dont ${online} ami${online > 1 ? "s" : ""}` : ""}.`;
  }

  function open() {
    $("#mondePlan").hidden = false;
    $("#mondeCount").setAttribute("aria-expanded", "true");
    render();
    options.refreshFriends().then(render);
  }
  function close() {
    $("#mondePlan").hidden = true;
    $("#mondeCount").setAttribute("aria-expanded", "false");
  }
  const toggle = () => (isOpen() ? close() : open());

  // options : counts() (id → présents), total(), mapId(), hereCount(), friends() ([{ id, name, avatar, map }]),
  // refreshFriends() (promesse), live() (Kafkalino en direct).
  function build(config) {
    options = config;
    if (Maps.desktop && !document.querySelector('link[data-monde-itineraire]')) {
      const style = document.createElement("link");
      style.rel = "stylesheet";
      style.href = "/monde/itineraire.css?v=4";
      style.onload = drawConnections;
      let pending = 0;
      window.addEventListener("resize", () => {
        if (isOpen() && !pending) pending = requestAnimationFrame(() => { pending = 0; drawConnections(); });
      });
      style.dataset.mondeItineraire = "";
      document.head.append(style);
      const title = $("#mondePlanTitle");
      if (title) title.textContent = "Atlas du Kafmonde";
      const note = $("#mondePlan .monde-panel-note");
      if (note) note.textContent = "Sélectionne un lieu pour afficher le chemin et ses correspondances.";
    }
    $("#mondeCount").addEventListener("click", toggle);
    $("#mondePlanClose").addEventListener("click", close);
    $("#mondePlanFriends")?.addEventListener("click", () => { close(); window.WorldAmis?.open(); });
    $("#mondePlanBody").addEventListener("click", (event) => {
      const item = event.target.closest("[data-map]");
      if (item) choose(item.dataset.map);
    });
    $("#mondePlanBody").addEventListener("keydown", (event) => {
      if ((event.key === "Enter" || event.key === " ") && event.target.matches("[data-map]")) {
        event.preventDefault(); choose(event.target.dataset.map);
      }
    });
    if (Maps.desktop) window.setInterval(() => { if (isOpen()) render(); }, 1000);
    document.addEventListener("pointerdown", (event) => {
      if (isOpen() && !$("#mondePlan").contains(event.target) && !$("#mondeCount").contains(event.target)) close();
    });
    document.addEventListener("keydown", (event) => { if (event.key === "Escape") close(); });

  }

  // Combien de monde dans chaque lieu (le tableau des départs de la Gare l'affiche), ici compris.
  function counts() {
    if (!options) return {};
    const all = { ...options.counts() };
    const here = options.mapId();
    all[here] = Math.max(all[here] || 0, options.hereCount());
    return all;
  }

  window.WorldPlan = { build, open, close, toggle, update: render, isOpen, counts };

  // À appeler en fin de dessin du monde : WorldRoute.draw(ctx, map, t, me).
  // Dessine un repère discret vers la prochaine sortie réelle de la carte.
  window.WorldRoute = {
    select: choose,
    between: findRoute,
    clear() {
      destination = "";
      guidedMap = "";
      routePath = [];
      if (isOpen()) updateRoute();
    },
    path() { return routePath.slice(); },
    draw(ctx, map, t, me) {
      if (!destination || !map?.id) return;
      if (guidedMap !== map.id) {
        routePanel(map.id);
      }
      if (!ctx || map.id === destination) return;
      const path = routePath;
      if (path.length < 2) return;
      const exit = (map.exits || []).find((item) => item.to === path[1]);
      if (!exit) return;
      const person = me?.body || me || {};
      const px = Number(person.x ?? 640), py = Number(person.y ?? 620);
      let x = px, y = py;
      const train = rail(map.id, exit.to), lift = exit.to === "telesiege";
      if (map.id === "telesiege") return;
      if (train) {
        const quai = map.trainDoor?.(1);
        x = quai?.x ?? 640; y = (quai?.y ?? 540) - 48;
      } else if (lift) {
        x = map.id === "pistes" ? 337 : 1040;
        y = map.id === "pistes" ? 380 : 465;
      } else if (exit.door) { x = exit.door.x; y = exit.door.y ?? 650; }
      else if (exit.side === "left") { x = 56; y = 360; }
      else if (exit.side === "right") { x = 1224; y = 360; }
      else if (exit.side === "top") { x = ((exit.x1 || 0) + (exit.x2 || 1280)) / 2; y = Math.max(32, Math.min(650, (exit.y ?? 85) - 33)); }
      else if (exit.side === "bottom") { x = ((exit.x1 || 0) + (exit.x2 || 1280)) / 2; y = 668; }
      ctx.save();
      const dx = x - px, dy = y - py;
      const angle = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? Math.PI : 0) : (dy < 0 ? -Math.PI / 2 : Math.PI / 2);
      ctx.globalAlpha = 0.78 + Math.sin((Number(t) || 0) * 4) * 0.14;
      ctx.fillStyle = "#ffd23e";
      ctx.strokeStyle = "#241632";
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.save();
      ctx.translate(x, y);
      if (!exit.door && !train && !lift) ctx.rotate(angle);
      ctx.fillStyle = "#241632";
      ctx.font = 'bold 21px "Monde Oswald", sans-serif';
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(train ? "🚂" : lift ? "🚡" : exit.door ? "↓" : "➜", 0, 1);
      ctx.restore();
      ctx.restore();
    },
  };
})();
