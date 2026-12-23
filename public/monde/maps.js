/* Monde 2D — registre des cartes. Chaque lieu est dans son fichier (monde/maps/*.js) et s'y
   inscrit avec WorldMaps.define({...}). Une carte fait un écran (1280 × 720), vue de côté.

   Ce qu'une carte décrit (voir physics.js pour le détail) :
   - surfaces, climbs, waters, launchers : où l'on marche, grimpe, nage, est propulsé ;
   - wind(x, y, t) → px/s : le vent qui pousse les persos (physics.js), négatif vers la gauche, sur l'horloge commune ;
     une carte qui en a un peut pencher les persos en posant person.windLean (radians, + : la tête vers la droite),
     qu'elle remet à 0 dans leave() ; person.windPivot (px au-dessus des pieds) fait tourner autour d'un point plus haut ;
   - surfaces glide : la neige où l'on glisse si l'on porte body.gear ("ski" ou "luge", voir GEAR dans physics.js ; il voyage
     avec les drapeaux) : la pente accélère, ← / → freinent (body.braking), un rebord fait décoller, un atterrissage
     trop dur fait tomber (body.crash = body.time, CRASH_T secondes au sol) ; la carte pose et retire body.gear ;
   - surfaces slip : une pente qu'on ne remonte pas : à pied on y roule jusqu'en bas (body.rolling), équipé on ne pousse
     pas vers le haut ; surfaces hold : une plateforme où seule la carte nous pose (body.ground), jamais en tombant
     dessus (voir physics.js) ;
   - surfaces ice : la glace, où tout le monde glisse à pied (GEAR.glace de physics.js : élan, dérapage au demi-tour,
     chute si l'on fait demi-tour trop vite ou si l'on atterrit trop dur) ; rien à poser, la surface suffit ;
   - walls : [x min, x max], les bords que personne ne franchit (physics.js les impose à chaque pas, à toute hauteur,
     saut, glisse et rebond compris) ; un lieu peut resserrer le sien pour faire d'un objet du décor un bout du monde ;
   - exits : bords de l'écran (left/right/top/bottom) ou portes vers une autre carte ;
   - paintSky / paintBack / paintFront : décor dessiné une fois ;
   - animateSky / animate / animateFront : ce qui bouge, à chaque image (animate et animateFront
     reçoivent l'heure commune et la liste des personnages, pour que le décor réagisse) ;
   - animateLight(ctx, t, ciel) : lumières peintes après le voile de la nuit (lampadaires…) ;
   - hideFront(ctx, t) : le soir, ce qui passe devant les persos en bougeant (un train), dessiné en
     destination-out sur leur calque, pour qu'ils ne repassent pas devant en reprenant leurs couleurs ;
   - les gens du décor dorment la nuit : WorldSky.asleep(nom, t) dit si l'un d'eux dort (0 h–8 h, heures étalées par nom,
     pareilles chez tous), WorldSky.bustle(t) la part des gens debout (1 le jour, ~0,1 au cœur de la nuit) pour régler un flux ;
   - steps : le bruit des pas au sol, "snow" (neige qui craque), ou (body) => "snow" | null selon l'endroit ;
   - leave() : appelé quand on quitte la carte, pour ranger ce qu'elle a posé hors de la toile ;
   - screen : {x, y, w, h, fit}, l'écran géant où passe la vidéo de screen.js (trou laissé dans paintSky) ;
     fit: "cover" remplit l'écran quitte à rogner le haut et le bas de la vidéo ;
   - bar : {x1, x2, top, tap, nozzle?, slide: [x1, x2]}, le comptoir où l'on commande (de x1 à x2, sous
     top) ; le verre servi part de la tireuse (tap) et glisse sur le comptoir (top) ; serve(ctx, perso, verre, k)
     le dessine autrement (k de 0 à 1) et pour : le son du service à la place de « pour » ;
   - art : {clé: adresse}, les illustrations de la carte, chargées à la demande dans map.img. */
(() => {
  "use strict";

  const W = 1280;
  const H = 720;
  const SIGN = '"Monde Oswald", "Oswald", Impact, "Arial Narrow", sans-serif';

  // Visuels du site réutilisés dans le décor. Ceux de visuels/ sont des copies allégées (webp) de ceux du site : ils partent dès
  // l'ouverture, où qu'on soit.
  const SOURCES = {
    ip: "/assets/monde/immigre-logo.webp",
    plaque: "/assets/monde/immigre-plaque.webp",
    sky: "/assets/monde/visuels/10_double_pouce.webp",
    kafka: "/assets/monde/visuels/kafkalino.webp",
    omega: "/assets/monde/visuels/omegatron.webp",
    fafanou: "/assets/monde/visuels/fafanou.webp",
    frc: "/assets/monde/visuels/stephane-frc.webp",
    kommu: "/assets/monde/visuels/kommu.webp",
    keur: "/assets/daily-vote/keur-keur-160.webp",
    ouin: "/assets/daily-vote/ouin-ouin-160.webp",
    kebab: "/assets/juste-kafpoint/kebab.webp",
    qvgdk: "/assets/monde/visuels/kafmillion.webp",
    love: "/assets/monde/visuels/ampoule-love.webp",
    bonroi: "/assets/monde/visuels/kafkalBonroi.webp",
    kafky: "/assets/monde/visuels/kafkalKafky.webp",
    star: "/assets/monde/visuels/kafkalStar.webp",
    tchin: "/assets/monde/visuels/kafkalTchinetchine.webp",
    fete: "/assets/monde/kafkalino-fete.webp",
  };
  const IMG = {};
  // Safari (iPhone, iPad, Mac) dessine du VIDE, sans erreur, tant qu'une image reçue n'est pas décompressée. Un décor peint une
  // seule fois à l'arrivée restait donc vide jusqu'au changement de lieu. On attend toujours la décompression avant de s'en
  // servir ; jamais plus de 3 s (une page en arrière-plan peut ne pas répondre).
  // Un téléphone débordé qui met plus longtemps : on continue sans elle, et le décor est repeint quand elle arrive enfin.
  const decoded = (image) => new Promise((resolve) => {
    let late = false;
    const timer = setTimeout(() => { late = true; resolve(); }, 3000);
    Promise.resolve(image?.decode?.()).catch(() => {}).then(() => {
      clearTimeout(timer);
      resolve();
      if (late) window.dispatchEvent(new Event("monde:repaint"));
    });
  });
  // Prévenir quand l'image est vraiment prête à être dessinée (à la place de image.onload).
  const arrived = (image, then) => { image.onload = () => decoded(image).then(() => then(image)); };

  // Sur téléphone, les grandes illustrations existent en 2000 px de large (…-tel.webp, scripts/monde-images-tel.py) : 9 Mo une
  // fois décompressées au lieu de 25, plus vite reçues, et toujours plus fines que la toile. Même nom, « -noel » compris.
  const TEL = new Set([
    "armadillo-gare/devant", "armadillo-gare/gare", "armadillo/armadillo", "armadillo/devant", "armaville/decor",
    "chalet/etoile-halo-noel", "chalet/lumieres-noel", "chalet/salle-noel", "chalet/salle", "coffre/salle",
    "egouts/salle", "erg/erg", "foret/foret-noel", "foret/foret", "gare/gare-noel", "gare/gare",
    "gare/guirlandes-halo-noel", "gare/guirlandes-noel", "kafe/lumieres-noel", "kafe/salle-noel", "kafe/salle",
    "kafville/etoiles-halo-noel", "kafville/etoiles-noel", "kafville/place-noel", "kafville/place", "lac/lac",
    "oasis/place", "oubliettes/salle", "piste/piste", "pistes/guirlandes-noel", "pistes/lumieres-noel",
    "pistes/lumieres", "pistes/pistes-noel", "pistes/pistes", "plage/guirlandes-halo-noel", "plage/guirlandes-noel",
    "plage/plage-noel", "plateau/studio", "sahara/sahara", "saloon/devant-noel", "saloon/devant",
    "saloon/lumieres-noel", "saloon/salle-noel", "saloon/salle", "saloon/tables-noel", "saloon/tables",
    "sherif/salle", "sommet/sommet", "station/station", "studio/salle-noel", "studio/salle", "supermarche/salle-noel",
    "supermarche/salle", "toits/lumieres-noel", "toits/toits-noel", "toits/toits", "trone/salle",
  ]);
  const onPhone = () => document.documentElement.classList.contains("is-phone");
  function light(src) {
    const [, name, version = ""] = /^\/assets\/monde\/(.+)\.webp(\?.*)?$/.exec(src) || [];
    return name && TEL.has(name) && onPhone() ? `/assets/monde/${name}-tel.webp${version}` : src;
  }

  // Un calque de lumières (ampoules, étoile du sapin) : une image aussi grande que le décor, vide presque partout. On n'en garde
  // que la partie peinte (box : x1, y1, x2, y2, en parts de l'image), et l'image elle-même est rendue. Chargé au premier besoin,
  // rangé quand on est loin (keepArt). draw(ctx, x, y, l, h) : comme drawImage de l'image entière.
  const OVERLAY_IDLE = 60_000;
  const overlays = new Set();
  function overlay(src, [x1, y1, x2, y2]) {
    let surface = null;
    let loading = false;
    let used = 0;
    const it = {
      get ready() {
        used = performance.now();
        if (!surface && !loading) {
          loading = true;
          const image = new Image();
          arrived(image, () => {
            const [w, h] = [image.naturalWidth, image.naturalHeight];
            const [left, top] = [Math.floor(x1 * w), Math.floor(y1 * h)];
            const [right, bottom] = [Math.min(w, Math.ceil(x2 * w)), Math.min(h, Math.ceil(y2 * h))];
            const canvas = document.createElement("canvas");
            canvas.width = right - left;
            canvas.height = bottom - top;
            const c = canvas.getContext("2d");
            loading = false;
            if (!c) return;
            c.drawImage(image, -left, -top);
            surface = { canvas, x: left / w, y: top / h, w: canvas.width / w, h: canvas.height / h };
          });
          // Pas arrivé : on réessaiera, mais pas à chaque image.
          image.onerror = () => setTimeout(() => { loading = false; }, 15_000);
          image.src = light(src);
        }
        return Boolean(surface);
      },
      draw(ctx, x, y, w, h) {
        if (it.ready) ctx.drawImage(surface.canvas, x + surface.x * w, y + surface.y * h, surface.w * w, surface.h * h);
      },
      rest() {
        if (!surface || performance.now() - used < OVERLAY_IDLE) return;
        surface.canvas.width = surface.canvas.height = 0;
        surface = null;
      },
    };
    overlays.add(it);
    return it;
  }

  // Peindre un calque de travail de la taille de la toile seulement là où le téléphone regarde (window.kafView, app.js).
  function inView(ctx, paint) {
    const view = window.kafView;
    if (!view) return paint();
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.beginPath();
    ctx.rect(view.x0, 0, view.x1 - view.x0, ctx.canvas.height);
    ctx.clip();
    paint();
    ctx.restore();
  }

  // Ce que montre le téléphone tenu debout, en coordonnées du dessin en cours : [gauche, droite], avec une marge. Tout,
  // partout ailleurs (et sur un calque de travail). Sert à sauter ce qui tomberait hors de l'écran.
  function sight(ctx, margin = 0) {
    const view = window.kafView;
    const m = view?.layers.has(ctx.canvas) && ctx.getTransform();
    if (!m || !m.a || m.b) return [-Infinity, Infinity];
    const a = (view.x0 - m.e) / m.a, b = (view.x1 - m.e) / m.a;
    return [Math.min(a, b) - margin, Math.max(a, b) + margin];
  }

  const APPLE = /^Apple/.test(navigator.vendor || "");
  const BITMAPS = !APPLE && Boolean(window.MondeOuverture?.phone) && typeof createImageBitmap === "function";

  // decode : la décompresser tout de suite ; non pour les lieux voisins sur téléphone (voir loadArt).
  // Un réseau mobile qui hoquette : on redemande deux fois avant de s'en passer.
  const load = (key, src, into = IMG, decode = true, tries = 2) => new Promise((resolve) => {
    const image = new Image();
    image.decoding = "async";
    const keep = () => { into[key] = image; resolve(); };
    if (decode) arrived(image, keep);
    else image.onload = keep;
    image.onerror = () => {
      if (!tries) return resolve();
      setTimeout(() => load(key, src, into, decode, tries - 1).then(resolve), tries === 2 ? 400 : 1500);
    };
    // Dernier essai : l'image d'origine, au cas où la version téléphone manquerait.
    image.src = tries ? light(src) : src;
  });

  // Les grandes illustrations d'une carte (map.art → map.img) : chargées seulement quand on y va,
  // ou un peu avant (les lieux voisins). Une image manquante ne bloque rien.
  // decode false (les lieux voisins, sur téléphone) : l'image arrive mais reste compressée. Décompressées, celles de tous les
  // voisins prenaient jusqu'à 24 Mo chacune, et l'iPhone finit par fermer la page. Elle l'est au départ vers le lieu (leave).
  function loadArt(map, decode = true) {
    if (!map?.art) return Promise.resolve();
    if (!map.artReady) {
      map.img = {};
      map.artPacked = !decode;
      map.artReady = Promise.all(Object.entries(map.art).map(([key, src]) => load(key, src, map.img, decode && !BITMAPS)))
        .then(() => (decode && BITMAPS ? unpack(map) : null)).then(() => { map.artLoaded = true; });
    } else if (decode && map.artPacked) {
      map.artPacked = false;
      map.artLoaded = false;
      map.artReady = map.artReady.then(() => unpack(map)).then(() => { map.artLoaded = true; });
    }
    return map.artReady;
  }
  const unpack = (map) => Promise.all(Object.entries(map.img || {}).map(([key, image]) => (BITMAPS ? toBitmap(map, key, image) : decoded(image))));

  // Chrome et Android : decode() ne sert pas à une toile, l'image était décompressée une deuxième fois au moment de la peindre
  // (l'arrivée dans un lieu restait figée). createImageBitmap le fait à côté du jeu. Le lieu garde ces images-là tant qu'on y est
  // (packArt les rend) ; elles portent les mêmes champs qu'une <img>, les cartes ne voient pas la différence.
  function toBitmap(map, key, image) {
    if (!(image instanceof HTMLImageElement) || !image.src) return null;
    const { img } = map;
    const ready = fetch(image.src, { cache: "force-cache" })
      .then((response) => (response.ok ? response.blob() : Promise.reject(new Error("image"))))
      .then((blob) => createImageBitmap(blob))
      .then((bitmap) => {
        // Trop tard (l'image a changé de saison, le lieu a rendu la sienne) : on garde l'autre.
        if (map.img !== img || img[key] !== image || late) return bitmap.close();
        img[key] = Object.assign(bitmap, { src: image.src, naturalWidth: bitmap.width, naturalHeight: bitmap.height, complete: true, element: image });
      }).catch(() => decoded(image));
    let late = false;
    return Promise.race([ready, new Promise((resolve) => setTimeout(() => { late = true; resolve(); }, 3000))]);
  }
  function packArt(map) {
    for (const [key, image] of Object.entries(map.img || {})) {
      if (!image?.element) continue;
      map.img[key] = image.element;
      map.artPacked = true;
      image.close();
    }
  }

  // Le navigateur peut jeter une image décompressée pour gagner de la place : la repeindre donnerait du vide (Safari).
  // Un essai minuscule le dit ; rend la promesse qu'elles sont revenues, ou null si tout est prêt.
  let probe = null;
  function missingArt(map) {
    if (!APPLE || !map?.art || !map.artLoaded) return null;
    probe ||= Object.assign(document.createElement("canvas"), { width: 8, height: 8 }).getContext("2d", { willReadFrequently: true });
    if (!probe) return null;
    const blank = (image) => {
      if (!(image instanceof HTMLImageElement) || !image.naturalWidth) return false;
      probe.clearRect(0, 0, 8, 8);
      probe.drawImage(image, 0, 0, 8, 8);
      const px = probe.getImageData(0, 0, 8, 8).data;
      for (let i = 3; i < px.length; i += 4) if (px[i]) return false;
      return true;
    };
    try { return Object.values(map.img).some(blank) ? unpack(map) : null; } catch { return null; }
  }

  // Les illustrations des lieux loin d'ici (ni ce lieu ni ses voisins) rendent leur mémoire : une grande
  // image décodée pèse jusqu'à 24 Mo. Elles se rechargent si l'on y revient. Sans liste : la dernière donnée.
  let kept = new Set();
  function keepArt(ids) {
    if (ids) kept = new Set(ids);
    for (const it of overlays) it.rest();
    for (const map of Object.values(WorldMaps)) {
      if (BITMAPS && ids && map?.artLoaded && map.id !== ids[0]) packArt(map);
      // Seulement les images arrivées : une image en route remplirait l'ancien map.img.
      if (!map?.artLoaded || kept.has(map.id)) continue;
      map.img = {};
      map.artReady = null;
      map.artLoaded = false;
    }
  }

  // Image recadrée pour remplir un cadre (photo punaisée, affiche…).
  function imageCover(ctx, image, x, y, w, h, focusY = 0.5) {
    if (!image) return false;
    const scale = Math.max(w / image.width, h / image.height);
    const sw = w / scale;
    const sh = h / scale;
    ctx.drawImage(image, (image.width - sw) / 2, (image.height - sh) * focusY, sw, sh, x, y, w, h);
    return true;
  }

  // Image entière dans un cadre, posée en bas.
  function imageContain(ctx, image, x, y, w, h) {
    if (!image) return false;
    const scale = Math.min(w / image.width, h / image.height);
    const dw = image.width * scale;
    const dh = image.height * scale;
    ctx.drawImage(image, x + (w - dw) / 2, y + (h - dh), dw, dh);
    return true;
  }

  const WorldMaps = {};
  const hidden = (name, value) => Object.defineProperty(WorldMaps, name, { enumerable: false, value });
  hidden("define", (map) => { WorldMaps[map.id] = { height: H, walls: [14, W - 14], t: 0, ...map }; });
  hidden("W", W);
  hidden("H", H);
  hidden("SIGN", SIGN);
  hidden("IMG", IMG);
  hidden("imageCover", imageCover);
  hidden("imageContain", imageContain);
  hidden("loadArt", loadArt);
  hidden("keepArt", keepArt);
  hidden("arrived", arrived);
  hidden("light", light);
  hidden("overlay", overlay);
  hidden("inView", inView);
  hidden("sight", sight);
  hidden("missingArt", missingArt);
  // Les répliques de Noël des PNJ : noel(base, hiver) garde la liste de base, et lit hiver à sa place pendant Noël
  // (fete.js), relu à chaque lecture : le changement de saison se fait tout seul. Pour un objet de listes ({ id: [...] }),
  // chaque liste donnée dans hiver est remplacée de la même façon. Les deux listes n'ont pas besoin de la même longueur.
  const winter = () => window.WorldFete?.season?.() === "noel";
  function noel(base, xmas) {
    if (!xmas) return base;
    if (!Array.isArray(base)) {
      for (const key of Object.keys(xmas)) if (key in base) base[key] = noel(base[key], xmas[key]);
      return base;
    }
    // Un numéro au-delà de la liste de Noël (un ordre de passage calculé sur l'autre liste) retombe dedans.
    return new Proxy(base, {
      get: (target, prop) => {
        if (!winter()) return Reflect.get(target, prop);
        if (typeof prop === "string" && /^\d+$/.test(prop) && xmas.length) return xmas[Number(prop) % xmas.length];
        return Reflect.get(xmas, prop);
      },
      has: (target, prop) => Reflect.has(winter() ? xmas : target, prop),
    });
  }
  hidden("noel", noel);

  // Les visuels et la police des enseignes sont chargés avant le premier dessin.
  const fontReady = document.fonts?.load(`700 40px "Monde Oswald"`).catch(() => null) || Promise.resolve();
  hidden("ready", Promise.all([fontReady, ...Object.entries(SOURCES).map(([key, src]) => load(key, src))]));

  window.WorldMaps = WorldMaps;
})();
