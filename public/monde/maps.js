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

  // Visuels du site réutilisés dans le décor.
  const SOURCES = {
    ip: "/assets/monde/immigre-logo.webp",
    plaque: "/assets/monde/immigre-plaque.webp",
    games: "/assets/app-preview/immigre-games.webp",
    sky: "/assets/games/kafmillion-media/presenter/10_double_pouce.png",
    skyWave: "/assets/games/kafmillion-media/presenter/12_coeur_mains.png",
    kafka: "/assets/games/kafmillion-callers/kafkalino.png",
    omega: "/assets/games/kafmillion-callers/omegatron.png",
    fafanou: "/assets/games/kafmillion-callers/fafanou.png",
    frc: "/assets/games/kafmillion-callers/stephane-frc.png",
    kommu: "/assets/logos/kommu-icon.png",
    keur: "/assets/daily-vote/keur-keur-160.webp",
    ouin: "/assets/daily-vote/ouin-ouin-160.webp",
    kebab: "/assets/juste-kafpoint/kebab.webp",
    qvgdk: "/assets/games/kafmillion-logo.jpg",
    love: "/assets/monde/ampoule-love.png",
    bonroi: "/assets/emotes/kafkalino/kafkalBonroi.png",
    kafky: "/assets/emotes/kafkalino/kafkalKafky.png",
    star: "/assets/emotes/kafkalino/kafkalStar.png",
    tchin: "/assets/emotes/kafkalino/kafkalTchinetchine.png",
    fete: "/assets/monde/kafkalino-fete.webp",
  };
  const IMG = {};
  const load = (key, src, into = IMG) => new Promise((resolve) => {
    const image = new Image();
    image.decoding = "async";
    // Prête dès qu'elle est arrivée ; et décodée en arrière-plan (sans l'attendre) : en arrivant sur un lieu préparé
    // d'avance, son premier dessin ne fige plus le jeu le temps de décompresser une grande illustration.
    image.onload = () => {
      into[key] = image;
      resolve();
      image.decode?.().catch(() => {});
    };
    image.onerror = () => resolve();
    image.src = src;
  });

  // Les grandes illustrations d'une carte (map.art → map.img) : chargées seulement quand on y va,
  // ou un peu avant (les lieux voisins). Une image manquante ne bloque rien.
  function loadArt(map, active = false) {
    if (!map?.art) return Promise.resolve();
    if (!map.artReady) {
      map.img = {};
      map.artReady = Promise.all(Object.entries(map.art).map(([key, src]) => load(key, src, map.img))).then(() => { map.artLoaded = true; });
    }
    if (!active || !WorldMaps.desktop) return map.artReady;
    // Un seul nouvel essai sur place après un préchargement incomplet.
    // Les voisins et les images déjà prêtes ne génèrent pas de requête.
    return map.artReady.then(async () => {
      if (map.artRetry) return map.artRetry;
      const missing = Object.entries(map.art).filter(([key]) => !map.img[key]);
      if (!missing.length || navigator.onLine === false) return;
      map.artRetry = Promise.all(missing.map(([key, src]) => load(key, src, map.img)));
      try { await map.artRetry; } finally { map.artRetry = null; }
    });
  }

  // Les illustrations des lieux loin d'ici (ni ce lieu ni ses voisins) rendent leur mémoire : une grande
  // image décodée pèse jusqu'à 24 Mo. Elles se rechargent si l'on y revient. Sans liste : la dernière donnée.
  let kept = new Set();
  function keepArt(ids) {
    if (ids) kept = new Set(ids);
    for (const map of Object.values(WorldMaps)) {
      // Seulement les images arrivées : une image en route remplirait l'ancien map.img.
      if (!map?.artLoaded || map.artRetry || kept.has(map.id)) continue;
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
  hidden("desktop", document.documentElement.classList.contains("kafapp"));
  hidden("W", W);
  hidden("H", H);
  hidden("SIGN", SIGN);
  hidden("IMG", IMG);
  hidden("imageCover", imageCover);
  hidden("imageContain", imageContain);
  hidden("loadArt", loadArt);
  hidden("keepArt", keepArt);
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
