/* Monde 2D — le son. Tout est fabriqué dans le navigateur (WebAudio) : aucun fichier à charger.
   - Bruitages : saut, atterrissage, rebond, plouf, vapeur, clong, klaxon, hibou, pièces…
     Placés à gauche ou à droite selon où ça se passe, moins forts quand c'est loin.
   - Ambiance de chaque lieu : la mer, la forêt et son ruisseau, la ville au crépuscule. Étouffée sous l'eau.
   - Immigré FM : le lecteur SoundCloud joue les sons d'Immigré Prod (servis par SoundCloud, pas par le site),
     de plus en plus fort à mesure qu'on s'approche d'une antenne, en pause quand on s'éloigne.
   - Soundboard : de vrais petits fichiers (assets/monde/soundboard), avec leur propre volume.
   Volume, coupure et volume de la radio réglables ; le choix reste dans le navigateur.
   Le son démarre dès le chargement quand le navigateur l'autorise, sinon au premier clic ou à la première touche. */
(() => {
  "use strict";

  const STORE = "monde-sound";
  const W = 1280;
  const RADIO_URL = "https://soundcloud.com/immigreproduction2";
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const desktopSound = () => Boolean(window.WorldMaps?.desktop);
  const level = (value, fallback) => Number.isFinite(value) ? clamp(value, 0, 1) : fallback;

  const settings = (() => {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(STORE) || "null"); } catch {}
    const oldSlider = (index) => {
      try {
        const value = localStorage.getItem(`mixKaf${index}`);
        if (value !== null) return level(Number(value) / 100, 1);
      } catch {}
      return 1;
    };
    const mix = {
      music: level(saved?.mix?.music, level(saved?.radioVolume, saved?.radio === false ? 0 : .8)),
      ambience: level(saved?.mix?.ambience, oldSlider(0)),
      interactions: level(saved?.mix?.interactions, oldSlider(1)),
      players: level(saved?.mix?.players, oldSlider(2)),
      soundboard: level(saved?.mix?.soundboard, level(saved?.boardVolume, .7)),
      instruments: level(saved?.mix?.instruments, oldSlider(3)),
    };
    return {
      volume: level(saved?.volume, .6), muted: Boolean(saved?.muted), alerts: saved?.alerts !== false, mix,
      get radioVolume() { return mix.music; },
      get boardVolume() { return mix.soundboard; },
    };
  })();
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch {} };

  let audio = null;
  let master = null;
  let muffle = null;
  let otherBus = null;
  let instrumentBus = null;
  let musicBus = null;
  let sfxBus = null;
  let ambBus = null;
  let boardBus = null;
  let alertBus = null;
  let noise = null;
  let wantedAmbience = null;
  let room = null;
  let roomPlace = null;
  // Deux réflexions par lieu, sans rétroaction. Le son reste lisible et le nombre
  // de nœuds audio reste fixe, même après de nombreux trajets.
  function roomResponse(place) {
    roomPlace = place;
    const response = desktopSound() && window.WorldSoundscape?.room(place);
    if (!room && response) {
      const send = audio.createGain();
      const damp = audio.createBiquadFilter();
      send.gain.value = 0;
      damp.type = "lowpass";
      damp.frequency.value = response[0];
      for (const bus of [sfxBus, otherBus, ambBus]) bus.connect(damp);
      damp.connect(send);
      const taps = [[1, -.28], [.48, .33]].map(([amount, side], i) => {
        const delay = audio.createDelay(.35);
        const reflection = audio.createGain();
        const pan = audio.createStereoPanner?.();
        delay.delayTime.value = response[i + 2];
        reflection.gain.value = amount;
        send.connect(delay);
        delay.connect(reflection);
        if (pan) { reflection.connect(pan); pan.pan.value = side; pan.connect(master); }
        else reflection.connect(master);
        return delay;
      });
      room = { send, damp, taps };
    }
    if (!room) return;
    const at = audio.currentTime;
    room.send.gain.setTargetAtTime(response ? response[1] * (underwater ? .55 : 1) : 0, at, .15);
    if (!response) return;
    room.damp.frequency.setTargetAtTime(response[0], at, .16);
    room.taps.forEach((tap, i) => tap.delayTime.setTargetAtTime(response[i + 2], at, .15));
  }
  let ambience = null;
  let departingAmbience = null;
  const lastPlayed = {};

  // ---------- Démarrage ----------
  // Les navigateurs bloquent le son tant que la page n'a reçu ni clic ni touche, sauf s'ils l'autorisent
  // d'avance (arrivé d'un clic sur le site, appli installée, site autorisé dans Firefox). On tente donc
  // dès le chargement, puis à chaque geste tant que c'est bloqué.
  const lockWatchers = new Set();
  const locked = () => !audio || audio.state !== "running";
  const notifyLock = () => {
    if (!locked()) radio.unlocked = true;
    for (const watcher of lockWatchers) watcher(locked());
  };

  // iPhone : un lecteur mp3 créé hors d'un geste reste muet (la fête du Kafé, le phonographe, les thèmes…). Au premier
  // vrai geste, on lance donc en silence quelques lecteurs ; track() les réutilise ensuite, sans geste.
  const players = [];
  const PLAYER_POOL = 6;
  let blessing = false;
  let silentUrl = "";
  function blessPlayers(event) {
    if (blessing || players.length || !/^(touchend|click|keydown|pointerup)$/.test(event.type)) return;
    if (!silentUrl) {
      const samples = 800;
      const view = new DataView(new ArrayBuffer(44 + samples * 2));
      const text = (at, value) => [...value].forEach((char, i) => view.setUint8(at + i, char.charCodeAt(0)));
      text(0, "RIFF"); view.setUint32(4, 36 + samples * 2, true); text(8, "WAVEfmt "); view.setUint32(16, 16, true);
      view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, 8000, true); view.setUint32(28, 16000, true);
      view.setUint16(32, 2, true); view.setUint16(34, 16, true); text(36, "data"); view.setUint32(40, samples * 2, true);
      silentUrl = URL.createObjectURL(new Blob([view], { type: "audio/wav" }));
    }
    blessing = true;
    const tries = Array.from({ length: PLAYER_POOL }, () => {
      const element = new Audio(silentUrl);
      return element.play().then(() => { element.pause(); players.push({ element, source: null, blessed: true }); });
    });
    // Et les deux d'Immigré FM (voir radio) : l'un pour le mixage (crossOrigin), l'autre joué tel quel.
    for (const kind of ["graph", "direct"]) {
      if (radioPlayers[kind]) continue;
      const element = new Audio();
      if (kind === "graph") element.crossOrigin = "anonymous";
      element.src = silentUrl;
      tries.push(element.play().then(() => { element.pause(); radioPlayers[kind] ||= { element, source: null, gain: null }; }));
    }
    // Refusé (ce geste ne comptait pas pour le navigateur) : on réessaiera au suivant.
    Promise.allSettled(tries).then(() => { blessing = false; });
  }

  // Ouvert depuis l'app Immigré Prod (kafmonde-app.js) : l'app a démarré le son pendant le toucher qui a ouvert le
  // Kafmonde (un toucher dans l'app ne compte pas pour cette page, sur iPhone). On prend son contexte et ses lecteurs :
  // tout joue dès l'arrivée, sans devoir d'abord bouger ou sauter.
  const radioPlayers = { graph: null, direct: null };
  let hostContext = null;
  try {
    const host = window.parent !== window ? window.parent.ImmigreKafmondeAudio?.take?.(window) : null;
    if (host) {
      hostContext = host.context;
      host.players.forEach((element) => players.push({ element, source: null, blessed: true }));
      if (host.radio.graph) radioPlayers.graph = { element: host.radio.graph, source: null, gain: null };
      if (host.radio.direct) radioPlayers.direct = { element: host.radio.direct, source: null, gain: null };
    }
  } catch {}

  function unlock(event) {
    // iPhone en mode silencieux : sans ça, tout le son du web est coupé (Safari 16.4+).
    try { if (navigator.audioSession && navigator.audioSession.type !== "playback") navigator.audioSession.type = "playback"; } catch {}
    if (event) blessPlayers(event);
    if (!audio) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      audio = hostContext && hostContext.state !== "closed" ? hostContext : new Context();
      muffle = audio.createBiquadFilter();
      muffle.type = "lowpass";
      muffle.frequency.value = underwater ? 520 : 20000;
      muffle.connect(audio.destination);
      master = audio.createGain();
      master.connect(muffle);
      sfxBus = audio.createGain();
      sfxBus.connect(master);
      otherBus = audio.createGain();
      otherBus.connect(master);
      instrumentBus = audio.createGain();
      instrumentBus.connect(master);
      musicBus = audio.createGain();
      musicBus.connect(master);
      ambBus = audio.createGain();
      ambBus.connect(master);
      // Le volume général du web simple reste indépendant de la soundboard.
      boardBus = audio.createGain();
      boardBus.connect(muffle);
      // Les sons de messages (clochette, chuchotement) ont leur propre sortie : le son coupé ne les touche pas.
      alertBus = audio.createGain();
      alertBus.connect(audio.destination);
      noise = { white: makeNoise(false), brown: makeNoise(true) };
      // Les sons des gestes, prêts avant le premier (après le chargement de tout ce fichier).
      setTimeout(preloadClips, 0);
      audio.onstatechange = notifyLock;
      applyVolume();
      applyMix(true);
      if (wantedAmbience) startAmbience(wantedAmbience);
    }
    if (audio.state === "suspended") audio.resume().catch(() => {});
    if (event) radio.unlocked = true;
    notifyLock();
  }
  for (const type of ["keydown", "pointerdown", "pointerup", "touchend", "click"]) window.addEventListener(type, unlock, { capture: true, passive: true });

  // Onglet caché : le son continue (ambiance, musiques, radio). Le jeu, lui, est en pause, donc la
  // radio n'est plus recalée à chaque image : on le fait ici, pour passer au titre suivant à l'heure.
  document.addEventListener("visibilitychange", () => {
    if (audio && !document.hidden && audio.state === "suspended") audio.resume();
  });
  setInterval(() => { if (document.hidden && radio.level > 0.01) radio.set(radio.level); }, 2000);

  function makeNoise(brown) {
    const length = audio.sampleRate * 3;
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.5;
      } else data[i] = white;
    }
    return buffer;
  }

  // « Ne pas déranger » (l'appli, appli.js) : plus aucun son, alertes comprises, sans toucher aux réglages gardés.
  let dndQuiet = false;
  const silent = () => settings.muted || dndQuiet;
  const masterLevel = () => silent() ? 0 : settings.volume ** 1.6;
  const desktopMasterLevel = () => desktopSound() ? masterLevel() : 1;

  function applyVolume() {
    if (master) {
      const at = audio.currentTime;
      master.gain.setTargetAtTime(masterLevel(), at, .05);
      boardBus.gain.setTargetAtTime(silent() ? 0 : settings.boardVolume ** 1.6 * desktopMasterLevel(), at, .05);
      const alertLevel = dndQuiet ? 0 : masterLevel() || (settings.alerts ? 1 : 0);
      alertBus.gain.setTargetAtTime(alertLevel, at, .05);
    }
    radio.refresh();
  }

  // ---------- Briques ----------

  const now = () => audio.currentTime;
  // Les mesures d'un air calé sur l'horloge commune sont programmées un peu à l'avance (shifted) : tone et hiss partent alors
  // « shift » secondes plus tard. Une note qui tomberait déjà dans le passé (on arrive au milieu d'une mesure) est sautée.
  let shift = 0;
  function shifted(lead, fn) {
    shift = lead;
    try { fn(); } finally { shift = 0; }
  }

  // Sur le bureau, la scène est entendue depuis le personnage. Le web simple
  // garde son panoramique par rapport à l'écran.
  function voice(x, gain, bus = sfxBus) {
    const out = audio.createGain();
    out.gain.value = gain;
    if (audio.createStereoPanner) {
      const pan = audio.createStereoPanner();
      const center = desktopSound() ? listener.x : W / 2;
      pan.pan.value = clamp(((x ?? center) - center) / (W / 2), -1, 1) * .78;
      out.connect(pan);
      pan.connect(bus);
      return { input: out, dispose() { out.disconnect(); pan.disconnect(); } };
    } else out.connect(bus);
    return { input: out, dispose() { out.disconnect(); } };
  }

  function tone(out, { type = "sine", f0, f1 = f0, t0 = 0, dur, vol = 0.2, attack = 0.005, filter }) {
    const start = now() + shift + t0;
    if (shift && start < now() - 0.04) return null;
    const osc = audio.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, start);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, start + dur);
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(vol, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    let node = osc;
    if (filter) {
      const biquad = audio.createBiquadFilter();
      biquad.type = filter.type || "lowpass";
      biquad.frequency.value = filter.freq;
      biquad.Q.value = filter.q || 1;
      osc.connect(biquad);
      node = biquad;
    }
    node.connect(gain);
    gain.connect(out);
    osc.start(start);
    osc.stop(start + dur + 0.05);
    return osc;
  }

  // Vibrato / trémolo : un oscillateur lent branché sur un réglage.
  function wobble(param, rate, depth, t0, dur) {
    const lfo = audio.createOscillator();
    const amount = audio.createGain();
    lfo.frequency.value = rate;
    amount.gain.value = depth;
    lfo.connect(amount);
    amount.connect(param);
    lfo.start(now() + t0);
    lfo.stop(now() + t0 + dur + 0.05);
  }

  function hiss(out, { t0 = 0, dur, vol = 0.2, type = "bandpass", freq = 1000, f1, q = 1, attack = 0.01, brown = false }) {
    const start = now() + shift + t0;
    if (shift && start < now() - 0.04) return;
    const src = audio.createBufferSource();
    src.buffer = brown ? noise.brown : noise.white;
    src.loop = true;
    const biquad = audio.createBiquadFilter();
    biquad.type = type;
    biquad.Q.value = q;
    biquad.frequency.setValueAtTime(freq, start);
    if (f1) biquad.frequency.exponentialRampToValueAtTime(f1, start + dur);
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(vol, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(biquad);
    biquad.connect(gain);
    gain.connect(out);
    src.start(start, Math.random() * 2);
    src.stop(start + dur + 0.05);
  }

  // Une petite voix : des dents de scie passées dans trois filtres de voyelle (formants) qui glissent
  // d'une voyelle à l'autre (from → to : [F1, F2, F3]).
  function vocal(out, { t0 = 0, dur, f0, f1 = f0, from, to = from, vol = 0.14 }) {
    const start = now() + t0;
    const osc = audio.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(f0, start);
    osc.frequency.exponentialRampToValueAtTime(f1, start + dur);
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(vol, start + 0.03);
    gain.gain.setValueAtTime(vol, start + dur * 0.55);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    [[7, 1], [11, 0.7], [12, 0.4]].forEach(([q, level], k) => {
      const formant = audio.createBiquadFilter();
      formant.type = "bandpass";
      formant.Q.value = q;
      formant.frequency.setValueAtTime(from[k], start);
      formant.frequency.linearRampToValueAtTime(to[k], start + dur);
      const amount = audio.createGain();
      amount.gain.value = level;
      osc.connect(formant);
      formant.connect(amount);
      amount.connect(gain);
    });
    gain.connect(out);
    osc.start(start);
    osc.stop(start + dur + 0.05);
    return osc;
  }

  /* Les joints des rails, sous les roues de tous les trains (ceux des gares 2D et de leurs trajets, celui d'Armadillo 3D). Joués secs, une
     claque par essieu, ils tombaient en rafales de quatre : dans la voiture, on est assis au-dessus de deux bogies voisins (le sien et celui
     de la voiture d'après), dont les quatre essieux passent le même joint à 0,1 s d'écart, puis plus rien pendant 0,3 s. Désagréable à la
     longue. Par défaut, un battement sourd et lointain, sans attaque, où les coups se fondent au lieu de se compter (« sourd »). Pour
     comparer : ?joints=sec rend l'ancienne claque, ?joints=aucun les retire ; WorldSound.joints les change en direct. */
  const JOINTS = ["sourd", "sec", "aucun"];
  let joints = (() => { try { const j = new URLSearchParams(location.search).get("joints"); return JOINTS.includes(j) ? j : "sourd"; } catch { return "sourd"; } })();
  // Le battement sourd : un bruit brun très grave et une note basse, qui montent sans claquer et s'éteignent lentement, pour se fondre
  // avec le suivant. (Le moteur du train 3D a le sien, sur son contexte : battement() dans moteurTrain3D.)
  function battement(out, { t0 = 0, vol = 0.1 }) {
    const start = now() + t0, monte = 0.03 + Math.random() * 0.02, tient = 0.11, fin = start + monte + tient * 5;
    const enveloppe = (g, v) => {
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(v, start + monte);
      g.gain.setTargetAtTime(0, start + monte, tient);
    };
    const src = audio.createBufferSource();
    src.buffer = noise.brown;
    src.loop = true;
    const biquad = audio.createBiquadFilter();
    biquad.type = "lowpass";
    biquad.frequency.value = 210;
    biquad.Q.value = 0.6;
    const gain = audio.createGain();
    enveloppe(gain, vol);
    src.connect(biquad);
    biquad.connect(gain);
    gain.connect(out);
    src.start(start, Math.random() * 2);
    src.stop(fin);
    const osc = audio.createOscillator();
    osc.frequency.setValueAtTime(72, start);
    osc.frequency.exponentialRampToValueAtTime(52, start + monte + tient * 3);
    const g2 = audio.createGain();
    enveloppe(g2, vol * 0.44);
    osc.connect(g2);
    g2.connect(out);
    osc.start(start);
    osc.stop(fin);
  }

  // ---------- Bruitages ----------

  const SFX = {
    thunder(out){
      hiss(out,{type:"lowpass",freq:370,f1:80,dur:2.7,brown:true,vol:.47,attack:.16});
      hiss(out,{type:"lowpass",freq:550,f1:100,t0:.38,dur:1.55,brown:true,vol:.28,attack:.14});
      tone(out,{f0:82,f1:42,t0:.16,dur:1.22,vol:.085,attack:.15});
    },
    footSoft: (o, k) => hiss(o, { dur: 0.095, vol: 0.065, freq: 880 + 520 * k + Math.random() * 260, q: 0.6, attack: 0.009 }),
    footWood: (o, k) => tone(o, { f0: 160 + k * 28 + Math.random() * 32, f1: 82, dur: 0.095, vol: 0.095 }),
    footGrass: (o, k) => {
      hiss(o, { dur: .1, vol: .073, freq: 1350 + Math.random() * 650 + k * 200, q: .69, attack: .028 });
      hiss(o, { dur: .045, vol: .058, freq: 280, attack: .006, brown: true });
    },
    footSand: (o, k) => hiss(o, { dur: .14, vol: .083, freq: 1500 + Math.random() * 430 + k * 440, f1: 750, q: .75, attack: .031 }),
    footSnow: (o, k) => {
      hiss(o, { dur: .098, vol: .095, freq: 1850 + Math.random() * 750 + k * 450, f1: 1090, q: 1.4, attack: .013 });
      hiss(o, { t0: .044, dur: .050, vol: .040, freq: 3700 + Math.random() * 800, q: 1.3, attack: .009 });
    },
    footHard: (o, k) => {
      tone(o, { f0: 224 + 42 * k + Math.random() * 38, f1: 110, dur: 0.07, vol: 0.085 });
      hiss(o, { dur: 0.044, vol: 0.04, freq: 1710 + Math.random() * 820, q: 1 });
    },
    footStreet: (o, k) => {
      tone(o, { f0: 152 + 40 * k + Math.random() * 22, f1: 96, dur: .071, vol: .082 });
      hiss(o, { dur: .063, vol: .039, freq: 2300 + Math.random() * 710, q: .68, attack: .006 });
    },
    footIce: (o, k) => {
      const base = 2050 + Math.random() * 1400;
      tone(o, { f0: base, f1: base * .69, dur: .065, vol: .048 });
      hiss(o, { dur: .11, vol: .058, freq: base * (1.2 + k * .5), q: 1.5, attack: .021 });
    },
    footWet: (o, k) => hiss(o, { dur: 0.13, vol: 0.07, freq: 590 + Math.random() * 250, f1: 1950 + Math.random() * 500 + 500 * k, q: 2 }),
    // Les gestes : un « hey ! » tout mignon (un vrai fichier), le bip de censure, un bisou, des
    // applaudissements, un prout.
    hey: (o) => clip(o, `${CLIPS}hey.mp3`, 0.9),
    bleep: (o) => tone(o, { f0: 1000, dur: 0.5, vol: 0.07, attack: 0.004 }),
    mwah: (o) => {
      tone(o, { f0: 1900, f1: 500, dur: 0.035, vol: 0.12 });
      hiss(o, { dur: 0.03, vol: 0.06, freq: 3000, q: 1 });
      vocal(o, { t0: 0.07, dur: 0.3, f0: 430, f1: 370, from: [320, 760, 2300], to: [760, 1220, 2600], vol: 0.16 });
    },
    clap: (o) => clip(o, `${CLIPS}bravo.mp3`, 0.9, { from: 0.25, max: 2 }),
    // Un des deux prouts, au hasard.
    // Le vrai départ d'une loco à vapeur : les premiers coups de piston et le sifflet.
    depart: (o) => clip(o, "/assets/monde/sons/train-depart.m4a", 0.9),
    prout: (o) => (Math.random() < 0.5 ? clip(o, `${CLIPS}prout1.mp3`) : clip(o, `${CLIPS}prout2.mp3`, 1, { from: 0.45, max: 2 })),
    jump: (o) => tone(o, { type: "triangle", f0: 250, f1: 500, dur: 0.12, vol: 0.09 }),
    land: (o, k) => hiss(o, { dur: 0.09, vol: 0.05 + 0.2 * k, type: "lowpass", freq: 420, brown: true }),
    bounce: (o) => {
      const osc = tone(o, { f0: 130, f1: 620, dur: 0.42, vol: 0.3 });
      wobble(osc.frequency, 22, 40, 0, 0.42);
    },
    launch: (o) => {
      hiss(o, { dur: 0.6, vol: 0.18, type: "highpass", freq: 1800, attack: 0.02 });
      tone(o, { f0: 180, f1: 760, dur: 0.45, vol: 0.1 });
    },
    splash: (o) => {
      hiss(o, { dur: 0.55, vol: 0.3, freq: 1500, f1: 420, q: 0.7 });
      for (let i = 0; i < 5; i += 1) tone(o, { f0: 700 + Math.random() * 900, f1: 1500 + Math.random() * 1200, t0: 0.06 + i * 0.06 + Math.random() * 0.05, dur: 0.05, vol: 0.05 });
    },
    plop: (o) => tone(o, { f0: 380, f1: 900, dur: 0.09, vol: 0.12 }),
    steam: (o) => hiss(o, { dur: 1.1, vol: 0.14, type: "highpass", freq: 2600, attack: 0.1 }),
    clong: (o) => [310, 467, 812, 1153, 1620].forEach((f, i) => tone(o, { f0: f, dur: 0.9 - i * 0.12, vol: 0.12 / (1 + i * 0.5) })),
    honk: (o) => {
      tone(o, { type: "square", f0: 440, dur: 0.15, vol: 0.05, filter: { freq: 1800 } });
      tone(o, { type: "square", f0: 349, t0: 0.2, dur: 0.22, vol: 0.05, filter: { freq: 1800 } });
    },
    hoot: (o) => {
      tone(o, { f0: 410, f1: 340, dur: 0.38, vol: 0.16, attack: 0.08 });
      tone(o, { f0: 400, f1: 320, t0: 0.5, dur: 0.55, vol: 0.16, attack: 0.08 });
    },
    coin: (o) => {
      tone(o, { type: "square", f0: 988, dur: 0.08, vol: 0.05, filter: { freq: 3000 } });
      tone(o, { type: "square", f0: 1319, t0: 0.08, dur: 0.28, vol: 0.05, filter: { freq: 3000 } });
    },
    buzzer: (o) => tone(o, { type: "sawtooth", f0: 112, dur: 0.6, vol: 0.1, filter: { freq: 900 } }),
    jackpot: (o) => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(o, { type: "triangle", f0: f, t0: i * 0.09, dur: 0.32, vol: 0.11 })),
    thunk: (o) => {
      tone(o, { f0: 520, f1: 240, dur: 0.13, vol: 0.22 });
      hiss(o, { dur: 0.05, vol: 0.08, freq: 2200 });
    },
    gull: (o) => {
      for (let i = 0; i < 2; i += 1) {
        const osc = tone(o, { type: "sawtooth", f0: 1700, f1: 1000, t0: i * 0.24, dur: 0.2, vol: 0.05, attack: 0.02, filter: { type: "bandpass", freq: 1500, q: 2 } });
        wobble(osc.frequency, 30, 90, i * 0.24, 0.2);
      }
    },
    flap: (o) => { for (let i = 0; i < 6; i += 1) hiss(o, { t0: i * 0.065, dur: 0.05, vol: 0.09, freq: 900, q: 0.8 }); },
    croak: (o) => {
      for (let i = 0; i < 2; i += 1) {
        const osc = tone(o, { type: "sawtooth", f0: 150, f1: 110, t0: i * 0.24, dur: 0.17, vol: 0.09, filter: { freq: 700, q: 4 } });
        wobble(osc.frequency, 38, 30, i * 0.24, 0.17);
      }
    },
    laugh: (o) => { for (let i = 0; i < 6; i += 1) tone(o, { type: "triangle", f0: 420 - i * 14, f1: 330 - i * 14, t0: i * 0.11, dur: 0.08, vol: 0.08, filter: { type: "bandpass", freq: 900, q: 1.5 } }); },
    gasp: (o) => tone(o, { type: "triangle", f0: 300, f1: 760, dur: 0.18, vol: 0.08 }),
    pop: (o) => tone(o, { f0: 600, f1: 1250, dur: 0.07, vol: 0.09 }),
    // Le public du plateau qui applaudit : une pluie de petits claquements.
    applause: (o) => {
      for (let i = 0; i < 90; i += 1) {
        const at = Math.random() * 2.2;
        hiss(o, { t0: at, dur: 0.025, vol: 0.07 * (1 - at / 2.6), freq: 1200 + Math.random() * 2600, q: 1.3 });
      }
    },
    // La mouche qui tourne autour d'une grenouille, puis le coup de langue.
    fly: (o) => {
      const osc = tone(o, { type: "sawtooth", f0: 205, f1: 240, dur: 1.8, vol: 0.028, attack: 0.25, filter: { type: "bandpass", freq: 900, q: 3 } });
      wobble(osc.frequency, 17, 22, 0, 1.8);
    },
    slurp: (o) => {
      tone(o, { f0: 1100, f1: 170, dur: 0.15, vol: 0.12 });
      hiss(o, { dur: 0.08, vol: 0.05, freq: 3200 });
    },
    // Une bulle qui apparaît chez quelqu'un d'autre : petit « bloup ».
    blip: (o) => {
      tone(o, { type: "triangle", f0: 480, f1: 900, dur: 0.07, vol: 0.09 });
      tone(o, { type: "sine", f0: 900, f1: 1100, t0: 0.06, dur: 0.05, vol: 0.05 });
    },
    // Un message de quelqu'un d'autre : deux notes de clochette, bien audibles (le « blip » se perdait).
    chime: (o) => {
      tone(o, { type: "sine", f0: 784, dur: 0.32, vol: 0.2, attack: 0.004 });
      tone(o, { type: "sine", f0: 1568, dur: 0.22, vol: 0.06, attack: 0.004 });
      tone(o, { type: "sine", f0: 1175, t0: 0.11, dur: 0.5, vol: 0.22, attack: 0.004 });
      tone(o, { type: "sine", f0: 2350, t0: 0.11, dur: 0.3, vol: 0.06, attack: 0.004 });
    },
    // Mon message part : un « fwip » qui monte.
    send: (o) => {
      hiss(o, { dur: 0.12, vol: 0.06, freq: 1400, f1: 4200, q: 1.2, attack: 0.03 });
      tone(o, { type: "triangle", f0: 520, f1: 1040, dur: 0.09, vol: 0.1 });
      tone(o, { type: "triangle", f0: 1040, f1: 1560, t0: 0.08, dur: 0.08, vol: 0.07 });
    },
    whoosh: (o) => hiss(o, { dur: 0.7, vol: 0.16, freq: 380, f1: 2600, q: 0.8, attack: 0.2 }),
    // Deux verres qui se touchent : un « ting » clair, et son écho un poil plus grave.
    // Le saloon : des jetons qu'on empile, un poing, un coup de feu en l'air.
    jetons: (o) => {
      for (let i = 0; i < 3 + Math.floor(Math.random() * 3); i += 1) tone(o, { type: "triangle", f0: 2300 + Math.random() * 900, t0: i * 0.055, dur: 0.05, vol: 0.05 });
    },
    coup: (o) => {
      tone(o, { f0: 150, f1: 55, dur: 0.14, vol: 0.34 });
      hiss(o, { dur: 0.07, vol: 0.12, type: "bandpass", freq: 900, q: 0.8 });
    },
    coupdefeu: (o) => {
      hiss(o, { dur: 0.1, vol: 0.5, type: "lowpass", freq: 3800, f1: 300 });
      tone(o, { f0: 170, f1: 38, dur: 0.32, vol: 0.45 });
      hiss(o, { t0: 0.06, dur: 0.9, vol: 0.07, type: "bandpass", freq: 600, f1: 240, q: 0.7, attack: 0.05 });
    },
    clink: (o) => {
      [2637, 3951, 5274].forEach((f, i) => tone(o, { f0: f, dur: 0.5 - i * 0.12, vol: 0.07 / (1 + i) }));
      [2489, 3729].forEach((f, i) => tone(o, { f0: f, t0: 0.07, dur: 0.38 - i * 0.1, vol: 0.05 / (1 + i) }));
    },
    // La tireuse : un jet qui monte en se remplissant.
    pour: (o) => {
      hiss(o, { dur: 0.9, vol: 0.09, freq: 700, f1: 1700, q: 2.2, attack: 0.08 });
      tone(o, { type: "triangle", f0: 180, f1: 260, dur: 0.85, vol: 0.03, attack: 0.1, filter: { freq: 500 } });
    },
    // Niveau gagné : un petit arpège qui monte, et des paillettes.
    levelup: (o) => {
      [523, 659, 784, 1047].forEach((f, i) => tone(o, { type: "triangle", f0: f, t0: i * 0.085, dur: 0.3 + (i === 3 ? 0.35 : 0), vol: 0.1 }));
      [2093, 2637, 3136].forEach((f, i) => tone(o, { f0: f, t0: 0.34 + i * 0.06, dur: 0.25, vol: 0.035 }));
    },
    snore: (o) => {
      hiss(o, { dur: 0.9, vol: 0.05, type: "lowpass", freq: 300, brown: true, attack: 0.4 });
      tone(o, { f0: 90, f1: 70, dur: 0.9, vol: 0.03, attack: 0.4, filter: { freq: 300 } });
    },
    // Le ventre qui gargouille : un grondement grave qui roule, deux fois.
    gurgle: (o) => {
      tone(o, { f0: 110, f1: 62, dur: 0.5, vol: 0.09, attack: 0.08, filter: { freq: 260 } });
      tone(o, { f0: 84, f1: 140, t0: 0.38, dur: 0.45, vol: 0.08, attack: 0.1, filter: { freq: 240 } });
      hiss(o, { dur: 0.7, vol: 0.035, type: "lowpass", freq: 420, brown: true, attack: 0.2 });
    },
    // Un chuchotement reçu : un « pssst » et une petite note.
    psst: (o) => {
      hiss(o, { dur: 0.08, vol: 0.05, type: "highpass", freq: 4200, attack: 0.02 });
      hiss(o, { t0: 0.11, dur: 0.32, vol: 0.06, type: "highpass", freq: 3800, attack: 0.08 });
      tone(o, { type: "triangle", f0: 1320, t0: 0.42, dur: 0.18, vol: 0.05 });
    },
    // Halloween : le rire de la citrouille, les chauves-souris, le bonbon croqué, le sort, le fantôme.
    cackle: (o) => { for (let i = 0; i < 7; i += 1) vocal(o, { t0: i * 0.12, dur: 0.1, f0: 620 - i * 18, f1: 540 - i * 18, from: [700, 1200, 2600], to: [640, 1100, 2500], vol: 0.11 }); },
    // La gare : l'annonce (trois notes puis une voix qu'on ne comprend pas), la cloche du quai, le sifflet du chef
    // de gare, le klaxon du train, ses freins, ses portes, le tchou de la loco, le roulement et les joints des
    // rails, le flash du photomaton, la canette du distributeur, un pigeon, le billet imprimé au guichet.
    annonce: (o) => {
      const radio = audio.createBiquadFilter();
      radio.type = "bandpass";
      radio.frequency.value = 1300;
      radio.Q.value = 0.6;
      radio.connect(o);
      [523, 659, 784].forEach((f, i) => tone(o, { f0: f, t0: i * 0.3, dur: 0.75, vol: 0.12, attack: 0.004 }));
      const vowels = [[700, 1200, 2600], [400, 2000, 2700], [300, 900, 2300], [600, 1000, 2400], [350, 1700, 2500]];
      let at = 1.35;
      for (let i = 0; i < 18; i += 1) {
        const dur = 0.08 + Math.random() * 0.12;
        const f = 175 + Math.random() * 45 - i * 1.5;
        vocal(radio, { t0: at, dur, f0: f, f1: f * 0.93, from: vowels[i % 5], to: vowels[(i * 3 + 2) % 5], vol: 0.2 });
        at += dur + (i % 5 === 4 ? 0.2 : 0.03);
      }
      hiss(radio, { t0: 1.3, dur: at - 1.2, vol: 0.015, freq: 2000, q: 0.5, attack: 0.05 });
    },
    // L'arrivée d'un train en gare : le jingle à trois notes, puis la vraie annonce (fichier de Luigi).
    sncf: (o) => {
      [[659, 0], [523, 0.42], [784, 0.84]].forEach(([f, at]) => {
        tone(o, { f0: f, t0: at, dur: 1.1, vol: 0.13, attack: 0.004 });
        tone(o, { f0: f * 2, t0: at, dur: 0.5, vol: 0.04, attack: 0.004 });
      });
      clip(o, "/assets/monde/gare/annonce.mp3", 0.8, { delay: 2.3 });
    },
    cloche: (o) => [196, 392, 523, 784, 1046].forEach((f, i) => tone(o, { f0: f * (1 + (i % 2) * 0.004), dur: 2.4 - i * 0.3, vol: 0.14 / (1 + i * 0.6), attack: 0.003 })),
    sifflet: (o) => {
      const osc = tone(o, { f0: 2900, dur: 0.75, vol: 0.06, attack: 0.02 });
      wobble(osc.frequency, 32, 180, 0, 0.75);
      hiss(o, { dur: 0.75, vol: 0.03, type: "highpass", freq: 3000 });
    },
    klaxon: (o) => [311, 392, 466].forEach((f) => tone(o, { type: "sawtooth", f0: f, dur: 1.1, vol: 0.045, attack: 0.06, filter: { freq: 1400 } })),
    freins: (o) => {
      const osc = tone(o, { f0: 3400, f1: 2600, dur: 2.2, vol: 0.03, attack: 0.2 });
      wobble(osc.frequency, 13, 60, 0, 2.2);
      hiss(o, { dur: 2.2, vol: 0.05, type: "highpass", freq: 2400, attack: 0.3 });
    },
    portes: (o) => {
      hiss(o, { dur: 0.5, vol: 0.09, type: "highpass", freq: 1800, attack: 0.02 });
      tone(o, { f0: 140, f1: 90, t0: 0.45, dur: 0.15, vol: 0.12 });
    },
    tchou: (o) => hiss(o, { dur: 0.32, vol: 0.12, type: "bandpass", freq: 900, f1: 500, q: 0.8, attack: 0.015 }),
    // Les trains 2D, calés sur ce qu'on voit (maps/armagare.js) : un coup d'échappement (k : la force du régulateur), les purgeurs
    // qui crachent au démarrage, une roue sur un joint des rails (sourde par défaut, voir JOINTS), et dans le compartiment, le cahot
    // de la voiture sur un joint (ses deux bogies, l'un après l'autre).
    coup: (o, k) => {
      hiss(o, { dur: 0.1 + 0.16 * k, vol: 0.06 + 0.12 * k, freq: 480 + 360 * k, q: 0.85, attack: 0.006 });
      tone(o, { f0: 92, f1: 50, dur: 0.12, vol: 0.12 * k });
    },
    purge: (o) => hiss(o, { dur: 0.4, vol: 0.07, type: "highpass", freq: 3200, attack: 0.03 }),
    joint: (o) => {
      if (joints === "sourd") battement(o, { vol: 0.04 });
      else if (joints === "sec") {
        hiss(o, { dur: 0.03, vol: 0.12, freq: 1900, q: 1.1, attack: 0.0015 });
        tone(o, { type: "triangle", f0: 150, f1: 72, dur: 0.07, vol: 0.12 });
      }
    },
    cahot: (o) => {
      if (joints === "sourd") { battement(o, { vol: 0.035 }); battement(o, { t0: 0.11, vol: 0.028 }); }
      else if (joints === "sec") SFX.clac(o);
    },
    roulement: (o) => hiss(o, { dur: 1.6, vol: 0.2, type: "lowpass", freq: 260, brown: true, attack: 0.3 }),
    clac: (o) => {
      tone(o, { type: "triangle", f0: 180, f1: 90, dur: 0.07, vol: 0.12 });
      tone(o, { type: "triangle", f0: 170, f1: 85, t0: 0.11, dur: 0.07, vol: 0.1 });
    },
    flash: (o) => {
      tone(o, { f0: 1800, f1: 5200, dur: 0.35, vol: 0.025, attack: 0.25 });
      hiss(o, { t0: 0.36, dur: 0.06, vol: 0.12, type: "highpass", freq: 3000, attack: 0.002 });
    },
    canette: (o) => {
      tone(o, { f0: 220, f1: 160, dur: 0.12, vol: 0.14 });
      tone(o, { f0: 240, f1: 170, t0: 0.18, dur: 0.1, vol: 0.1 });
      [1900, 2600].forEach((f, i) => tone(o, { f0: f, t0: 0.32 + i * 0.05, dur: 0.18, vol: 0.03 }));
      hiss(o, { t0: 0.6, dur: 0.25, vol: 0.06, type: "highpass", freq: 3500 });
    },
    roucou: (o) => {
      tone(o, { f0: 330, f1: 280, dur: 0.32, vol: 0.06, attack: 0.08 });
      tone(o, { f0: 300, f1: 250, t0: 0.38, dur: 0.42, vol: 0.06, attack: 0.08 });
    },
    ticket: (o) => {
      for (let i = 0; i < 8; i += 1) tone(o, { type: "square", f0: 1400 + (i % 2) * 300, t0: i * 0.05, dur: 0.03, vol: 0.02, filter: { freq: 2400 } });
      tone(o, { f0: 160, f1: 90, t0: 0.45, dur: 0.12, vol: 0.14 });
    },
    // Le supermarché : le bip du scanner de caisse, un chariot qui cahote, le haut-parleur (ding-dong puis une
    // voix nasillarde qu'on ne comprend jamais), un client qui marmonne.
    beep: (o) => tone(o, { type: "square", f0: 1960, dur: 0.09, vol: 0.05, attack: 0.002, filter: { freq: 3200 } }),
    cart: (o) => {
      hiss(o, { dur: 0.9, vol: 0.05, freq: 900, f1: 600, q: 0.7, attack: 0.08, brown: true });
      for (let i = 0; i < 6; i += 1) tone(o, { type: "square", f0: 900 + Math.random() * 1400, t0: i * 0.12 + Math.random() * 0.05, dur: 0.03, vol: 0.025, filter: { freq: 2600 } });
    },
    pa: (o) => {
      const radio = audio.createBiquadFilter();
      radio.type = "bandpass";
      radio.frequency.value = 1400;
      radio.Q.value = 0.6;
      radio.connect(o);
      tone(o, { f0: 659, dur: 0.6, vol: 0.13, attack: 0.004 });
      tone(o, { f0: 523, t0: 0.42, dur: 0.9, vol: 0.13, attack: 0.004 });
      const vowels = [[700, 1200, 2600], [400, 2000, 2700], [300, 900, 2300], [600, 1000, 2400], [350, 1700, 2500]];
      let at = 1.25;
      for (let i = 0; i < 14; i += 1) {
        const dur = 0.09 + Math.random() * 0.12;
        const f = 190 + Math.random() * 50 - i * 2;
        vocal(radio, { t0: at, dur, f0: f, f1: f * 0.94, from: vowels[i % 5], to: vowels[(i * 3 + 1) % 5], vol: 0.2 });
        at += dur + (i % 4 === 3 ? 0.18 : 0.03);
      }
      hiss(radio, { t0: 1.2, dur: at - 1.1, vol: 0.015, freq: 2000, q: 0.5, attack: 0.05 });
    },
    chatter: (o, k = 1) => {
      const base = (k > 1 ? 330 : 210) + Math.random() * 60;
      const vowels = [[700, 1200, 2600], [400, 2000, 2700], [300, 900, 2300], [600, 1000, 2400]];
      let at = 0;
      for (let i = 0; i < 3 + Math.floor(Math.random() * 3); i += 1) {
        const dur = 0.08 + Math.random() * 0.1;
        vocal(o, { t0: at, dur, f0: base, f1: base * (0.9 + Math.random() * 0.2), from: vowels[i % 4], to: vowels[(i + 2) % 4], vol: 0.06 });
        at += dur + 0.03;
      }
    },
    squeak: (o) => { for (let i = 0; i < 3; i += 1) tone(o, { f0: 3200 + Math.random() * 900, f1: 2400, t0: i * 0.09 + Math.random() * 0.03, dur: 0.04, vol: 0.04 }); },
    // Le canard en caoutchouc qu'on presse : l'air qui rentre, puis qui ressort.
    pouet: (o) => {
      tone(o, { type: "square", f0: 1350, f1: 1750, dur: 0.11, vol: 0.05, attack: 0.01, filter: { type: "bandpass", freq: 1600, q: 3 } });
      tone(o, { type: "square", f0: 1650, f1: 1150, t0: 0.13, dur: 0.16, vol: 0.05, attack: 0.01, filter: { type: "bandpass", freq: 1400, q: 3 } });
    },
    // Une vanne rouillée qu'on tourne : trois grincements.
    creak: (o) => { for (let i = 0; i < 3; i += 1) tone(o, { type: "sawtooth", f0: 190 + i * 35, f1: 150 + i * 50, t0: i * 0.22, dur: 0.2, vol: 0.05, attack: 0.03, filter: { type: "bandpass", freq: 900, q: 4 } }); },
    // Les Pistes : un virage à skis (la neige qui chuinte sous les carres), un freinage qui racle, et la perche du
    // tire-fesse qui se déroule d'un coup (son ressort).
    carve: (o) => hiss(o, { dur: 0.38, vol: 0.13, freq: 900, f1: 2300, q: 1.1, attack: 0.06 }),
    scrape: (o) => {
      hiss(o, { dur: 0.45, vol: 0.14, type: "highpass", freq: 2200, attack: 0.02 });
      hiss(o, { dur: 0.3, vol: 0.08, type: "bandpass", freq: 700, q: 0.8, attack: 0.01, brown: true });
    },
    perche: (o) => {
      const osc = tone(o, { type: "triangle", f0: 220, f1: 140, dur: 0.5, vol: 0.07 });
      wobble(osc.frequency, 18, 30, 0, 0.5);
    },
    crunch: (o) => { for (let i = 0; i < 4; i += 1) hiss(o, { t0: i * 0.07, dur: 0.05, vol: 0.12, freq: 1800 + Math.random() * 1500, q: 0.9 }); },
    // Un pas dans la neige, le « crouch » : la botte écrase la neige tassée en centaines de petits
    // craquements serrés, talon puis plante, sur un souffle sourd. Chaque pas est tiré au sort ;
    // k (0 à 1) : plus on va vite, plus le pas est court et sec.
    snowstep: (o, k = 0.5) => {
      const rate = audio.sampleRate;
      const len = (0.24 - k * 0.06) * (0.9 + Math.random() * 0.2);
      const buffer = audio.createBuffer(1, Math.ceil(len * rate), rate);
      const data = buffer.getChannelData(0);
      const heel = 0.3 + Math.random() * 0.08;
      const decay = Math.exp(-1 / (0.0025 * rate));
      let click = 0;
      for (let i = 0; i < data.length; i += 1) {
        const t = i / data.length;
        const env = t < heel ? 0.75 * Math.sin((t / heel) * Math.PI) : Math.sin(((t - heel) / (1 - heel)) * Math.PI) ** 0.6;
        if (Math.random() < env * 900 / rate) click = Math.max(click, 0.35 + Math.random() * 0.65);
        click *= decay;
        data[i] = (Math.random() * 2 - 1) * (click + env * 0.12);
      }
      const src = audio.createBufferSource();
      src.buffer = buffer;
      const band = audio.createBiquadFilter();
      band.type = "bandpass";
      band.frequency.value = 1500 + Math.random() * 700;
      band.Q.value = 0.6;
      const gain = audio.createGain();
      gain.gain.value = 0.32;
      src.connect(band);
      band.connect(gain);
      gain.connect(o);
      src.start(now());
      hiss(o, { dur: len * 0.7, vol: 0.06, type: "lowpass", freq: 260 + Math.random() * 80, q: 0.7, attack: 0.01, brown: true });
    },
    spell: (o) => {
      [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(o, { type: "triangle", f0: f, t0: i * 0.06, dur: 0.35, vol: 0.06 }));
      hiss(o, { dur: 0.6, vol: 0.06, type: "highpass", freq: 5000, attack: 0.05 });
    },
    boo: (o) => {
      const osc = vocal(o, { dur: 1.1, f0: 300, f1: 220, from: [300, 700, 2400], to: [350, 650, 2300], vol: 0.14 });
      wobble(osc.frequency, 6, 18, 0, 1.1);
    },
    // Une feuille qu'on prend, qu'on tourne, qu'on repose.
    papier: (o) => {
      hiss(o, { dur: 0.14, vol: 0.09, freq: 3200, f1: 5200, q: 0.7, attack: 0.01 });
      hiss(o, { t0: 0.09, dur: 0.12, vol: 0.05, freq: 2400, f1: 1500, q: 0.6, attack: 0.01 });
    },
    // Noël : le papier du paquet qu'on déchire, les grelots, le frisson, la boule de neige qui s'écrase.
    unwrap: (o) => {
      hiss(o, { dur: 0.22, vol: 0.12, freq: 2600, f1: 4200, q: 0.7, attack: 0.02 });
      for (let i = 0; i < 4; i += 1) hiss(o, { t0: 0.05 + i * 0.05 + Math.random() * 0.02, dur: 0.04, vol: 0.08, freq: 3000 + Math.random() * 2000, q: 1.4 });
      [1568, 2093].forEach((f, i) => tone(o, { type: "triangle", f0: f, t0: 0.26 + i * 0.07, dur: 0.22, vol: 0.05 }));
    },
    jingle: (o) => {
      for (let i = 0; i < 8; i += 1) {
        const f = [2637, 3136, 2794, 3520][i % 4] * (1 + (Math.random() - 0.5) * 0.02);
        tone(o, { type: "triangle", f0: f, t0: i * 0.055 + Math.random() * 0.015, dur: 0.16, vol: 0.045 });
        tone(o, { f0: f * 2.01, t0: i * 0.055, dur: 0.08, vol: 0.015 });
      }
    },
    brr: (o) => {
      const osc = vocal(o, { dur: 0.75, f0: 240, f1: 210, from: [400, 1000, 2400], to: [320, 900, 2300], vol: 0.1 });
      wobble(osc.frequency, 24, 26, 0, 0.75);
    },
    splat: (o) => {
      hiss(o, { dur: 0.2, vol: 0.18, type: "lowpass", freq: 1400, f1: 300, brown: true, attack: 0.005 });
      tone(o, { f0: 170, f1: 60, dur: 0.13, vol: 0.12 });
    },
    // La glace du Lac gelé qui craque : un claquement sec, puis le « piou » qui file sous la glace.
    craque: (o) => {
      hiss(o, { dur: 0.05, vol: 0.2, type: "highpass", freq: 2400, attack: 0.002 });
      hiss(o, { t0: 0.03, dur: 0.12, vol: 0.08, type: "bandpass", freq: 900, q: 2, attack: 0.003 });
      tone(o, { f0: 2600, f1: 380, t0: 0.02, dur: 0.32, vol: 0.06, attack: 0.004 });
    },
    // La glace fine qui cède : un claquement en rafale, le coup sourd de la plaque qui tombe, le plouf, puis les
    // éclats qui tintent en retombant sur la glace et le glouglou de l'eau qui remonte.
    debacle: (o) => {
      for (let i = 0; i < 4; i += 1) hiss(o, { t0: i * 0.035 + Math.random() * 0.02, dur: 0.05, vol: 0.2 - i * 0.03, type: "highpass", freq: 2200 + i * 300, attack: 0.002 });
      tone(o, { f0: 3000, f1: 300, t0: 0.02, dur: 0.4, vol: 0.07, attack: 0.003 });
      tone(o, { f0: 120, f1: 38, t0: 0.08, dur: 0.5, vol: 0.32, attack: 0.004 });
      hiss(o, { t0: 0.1, dur: 0.3, vol: 0.18, type: "lowpass", freq: 600, f1: 140, brown: true, attack: 0.01 });
      hiss(o, { t0: 0.16, dur: 0.7, vol: 0.3, freq: 1400, f1: 380, q: 0.7, attack: 0.01 });
      for (let i = 0; i < 7; i += 1) {
        const f = 1800 + Math.random() * 2600;
        tone(o, { type: "triangle", f0: f, f1: f * 0.98, t0: 0.35 + i * 0.07 + Math.random() * 0.06, dur: 0.18, vol: 0.035, attack: 0.002 });
      }
      for (let i = 0; i < 4; i += 1) tone(o, { f0: 260 + Math.random() * 200, f1: 700 + Math.random() * 500, t0: 0.6 + i * 0.13 + Math.random() * 0.05, dur: 0.07, vol: 0.06 });
    },
    // La glace fine qui ploie sous les pas : un gémissement grave qui glisse, comme un ventre qui grogne sous le lac.
    grogne: (o) => {
      const f = 70 + Math.random() * 25;
      tone(o, { type: "sawtooth", f0: f, f1: f * 0.7, dur: 0.9, vol: 0.07, attack: 0.15, filter: { type: "lowpass", freq: 420 } });
      tone(o, { f0: f * 3.1, f1: f * 2.2, t0: 0.1, dur: 0.7, vol: 0.03, attack: 0.1 });
      hiss(o, { t0: 0.05, dur: 0.6, vol: 0.05, type: "bandpass", freq: 260, q: 3, attack: 0.1 });
    },
    // Le studio Immigré : la batterie des pads et du beatmaker (k choisit le pad), le scratch des platines,
    // la voix de la cabine (k : la hauteur de la note), le clavier sous les pieds (k : la touche), le
    // caisson de basse, la canette du frigo, le larsen du rack et l'écho.
    kick: (o) => {
      tone(o, { f0: 150, f1: 42, dur: 0.32, vol: 0.34, attack: 0.002 });
      hiss(o, { dur: 0.02, vol: 0.05, type: "highpass", freq: 3000 });
    },
    snare: (o) => {
      hiss(o, { dur: 0.16, vol: 0.16, freq: 1900, q: 0.7, attack: 0.002 });
      tone(o, { type: "triangle", f0: 230, f1: 170, dur: 0.1, vol: 0.1, attack: 0.002 });
    },
    hat: (o) => hiss(o, { dur: 0.05, vol: 0.07, type: "highpass", freq: 7500, attack: 0.002 }),
    pad: (o, k) => {
      const which = Math.floor(clamp(k, 0, 0.999) * 8);
      if (which === 0) SFX.kick(o);
      else if (which === 1) SFX.snare(o);
      else if (which === 2) SFX.hat(o);
      else if (which === 3) { for (let i = 0; i < 3; i += 1) hiss(o, { t0: i * 0.012, dur: 0.09, vol: 0.12, freq: 1300, q: 1.2, attack: 0.002 }); }
      else if (which === 4) tone(o, { type: "sawtooth", f0: 55, dur: 0.4, vol: 0.13, attack: 0.004, filter: { freq: 320 } });
      else if (which === 5) [262, 330, 392].forEach((f) => tone(o, { type: "square", f0: f, dur: 0.22, vol: 0.035, attack: 0.004, filter: { freq: 1800 } }));
      else if (which === 6) vocal(o, { dur: 0.18, f0: 300, f1: 250, from: [700, 1200, 2600], to: [600, 1000, 2500], vol: 0.12 });
      else tone(o, { type: "square", f0: 560, f1: 545, dur: 0.16, vol: 0.05, filter: { type: "bandpass", freq: 800, q: 3 } });
    },
    scratch: (o) => {
      hiss(o, { dur: 0.11, vol: 0.14, freq: 500, f1: 2600, q: 2.5, attack: 0.005 });
      hiss(o, { t0: 0.12, dur: 0.09, vol: 0.12, freq: 2400, f1: 450, q: 2.5, attack: 0.005 });
      hiss(o, { t0: 0.24, dur: 0.07, vol: 0.1, freq: 600, f1: 2000, q: 2.5, attack: 0.005 });
    },
    note: (o, k) => {
      const f = 196 * 2 ** (Math.round(clamp(k, 0, 1) * 19) / 12);
      const voiced = vocal(o, { dur: 0.42, f0: f, f1: f * 1.01, from: [800, 1150, 2900], to: [700, 1100, 2800], vol: 0.13 });
      wobble(voiced.frequency, 5.5, f * 0.018, 0.14, 0.28);
    },
    key: (o, k) => {
      const f = 262 * 2 ** (Math.round(clamp(k, 0, 1) * 36) / 12);
      tone(o, { type: "triangle", f0: f, dur: 0.7, vol: 0.1, attack: 0.004 });
      tone(o, { f0: f * 2, dur: 0.25, vol: 0.025, attack: 0.004 });
    },
    boom: (o) => {
      tone(o, { f0: 92, f1: 30, dur: 0.95, vol: 0.5, attack: 0.004 });
      hiss(o, { dur: 0.5, vol: 0.12, type: "lowpass", freq: 260, brown: true, attack: 0.004 });
    },
    pschitt: (o) => {
      tone(o, { f0: 900, f1: 1700, dur: 0.05, vol: 0.08 });
      hiss(o, { t0: 0.03, dur: 0.5, vol: 0.16, type: "highpass", freq: 3200, attack: 0.01 });
    },
    larsen: (o) => {
      tone(o, { f0: 2300, f1: 3400, dur: 1.1, vol: 0.05, attack: 0.35 });
      tone(o, { f0: 1150, f1: 1700, dur: 1.1, vol: 0.02, attack: 0.4 });
    },
    // Le Kafé Chez Kaf : la clochette de la porte, le moulin à café, la caisse enregistreuse.
    doorbell: (o) => {
      for (let i = 0; i < 3; i += 1) [1568, 2093, 3136].forEach((f, j) => tone(o, { f0: f * (1 + i * 0.003), t0: i * 0.09, dur: 0.6 - j * 0.15, vol: 0.06 / (1 + j) / (1 + i * 0.5), attack: 0.002 }));
    },
    grind: (o) => {
      const osc = tone(o, { type: "sawtooth", f0: 95, f1: 110, dur: 2.4, vol: 0.035, attack: 0.08, filter: { type: "bandpass", freq: 700, q: 2 } });
      wobble(osc.frequency, 31, 6, 0, 2.4);
      hiss(o, { dur: 2.4, vol: 0.05, type: "bandpass", freq: 2600, q: 1.4, attack: 0.08 });
    },
    kaching: (o) => {
      hiss(o, { dur: 0.08, vol: 0.12, type: "highpass", freq: 2500, attack: 0.002 });
      tone(o, { f0: 1760, t0: 0.12, dur: 0.7, vol: 0.09, attack: 0.002 });
      tone(o, { f0: 2637, t0: 0.12, dur: 0.5, vol: 0.05, attack: 0.002 });
      tone(o, { type: "triangle", f0: 180, f1: 120, t0: 0.18, dur: 0.12, vol: 0.12 });
    },
    echo: (o) => {
      for (let i = 0; i < 4; i += 1) vocal(o, { t0: i * 0.32, dur: 0.24, f0: 260, f1: 230, from: [650, 1100, 2500], to: [400, 800, 2400], vol: 0.13 * 0.55 ** i });
    },
    // Le Grand Erg : le treuil du puits qui grince (du bois), le vautour, la pelle dans le sable, le feu de camp qui
    // crépite, le serpent de la jarre, les clochettes de la caravane, tout au loin.
    grince: (o) => {
      const osc = tone(o, { type: "sawtooth", f0: 120, f1: 84, dur: 0.7, vol: 0.05, attack: 0.08, filter: { type: "bandpass", freq: 620, q: 6 } });
      wobble(osc.frequency, 13, 18, 0, 0.7);
    },
    caw: (o) => {
      for (let i = 0; i < 2; i += 1) {
        const osc = tone(o, { type: "sawtooth", f0: 520, f1: 260, t0: i * 0.32, dur: 0.26, vol: 0.06, attack: 0.02, filter: { type: "bandpass", freq: 900, q: 1.6 } });
        wobble(osc.frequency, 45, 60, i * 0.32, 0.26);
      }
    },
    dig: (o) => {
      hiss(o, { dur: 0.16, vol: 0.16, type: "lowpass", freq: 1600, f1: 500, brown: true, attack: 0.01 });
      hiss(o, { t0: 0.05, dur: 0.22, vol: 0.06, type: "highpass", freq: 3000, attack: 0.02 });
    },
    crackle: (o) => { for (let i = 0; i < 5; i += 1) hiss(o, { t0: Math.random() * 0.5, dur: 0.02 + Math.random() * 0.03, vol: 0.05 + Math.random() * 0.05, type: "highpass", freq: 1800 + Math.random() * 2500, attack: 0.002 }); },
    sss: (o) => hiss(o, { dur: 0.9, vol: 0.07, type: "highpass", freq: 4200, attack: 0.15 }),
    bell: (o) => [523, 784, 1046].forEach((f, i) => tone(o, { type: "triangle", f0: f, dur: 1.1 - i * 0.25, vol: 0.05 / (1 + i) })),
    // Armadillo : la cloche du poteau, l'enseigne qui grince, l'harmonica, le coyote, le patient, les éperons, la porte,
    // les corbeaux de la citerne.
    // La cloche du chalet : un seul « ding » clair, qui s'éteint vite.
    sonnaille: (o) => [[1318, 0.09, 1.4], [2637, 0.025, 0.5], [3950, 0.012, 0.25]].forEach(([f, vol, dur]) => tone(o, { f0: f, dur, vol, attack: 0.002 })),
    tintement: (o) => [740, 1110, 1480, 2220].forEach((f, i) => tone(o, { type: i ? "sine" : "triangle", f0: f * (1 + i * 0.003), dur: 1.6 - i * 0.3, vol: 0.09 / (1 + i * 0.7), attack: 0.002 })),
    grincement: (o) => {
      for (let i = 0; i < 2; i += 1) {
        const osc = tone(o, { type: "sawtooth", f0: 340 - i * 60, f1: 260 - i * 40, t0: i * 0.42, dur: 0.38, vol: 0.04, attack: 0.06, filter: { type: "bandpass", freq: 1100, q: 7 } });
        wobble(osc.frequency, 9, 22, i * 0.42, 0.38);
      }
    },
    harmonica: (o) => {
      [[392, 494], [440, 523], [392, 494], [330, 392], [294, 370]].forEach(([a, b], i) => {
        const t0 = i * 0.34 + (i === 4 ? 0.2 : 0);
        const dur = i === 4 ? 0.9 : 0.3;
        for (const f of [a, b]) {
          const osc = tone(o, { type: "sawtooth", f0: f, t0, dur, vol: 0.022, attack: 0.05, filter: { type: "bandpass", freq: 1300, q: 1.1 } });
          wobble(osc.frequency, 5.5, f * 0.012, t0, dur);
        }
      });
    },
    hurlement: (o) => {
      const osc = tone(o, { type: "triangle", f0: 420, f1: 820, dur: 0.7, vol: 0.06, attack: 0.15 });
      wobble(osc.frequency, 6, 14, 0, 0.7);
      const tail = tone(o, { type: "triangle", f0: 820, f1: 560, t0: 0.68, dur: 1.3, vol: 0.06, attack: 0.02 });
      wobble(tail.frequency, 6, 18, 0.68, 1.3);
      for (let i = 0; i < 3; i += 1) tone(o, { type: "triangle", f0: 900 + i * 60, f1: 700, t0: 2.1 + i * 0.16, dur: 0.1, vol: 0.035 });
    },
    gemissement: (o) => vocal(o, { dur: 0.9, f0: 150, f1: 112, from: [520, 900, 2400], to: [420, 760, 2300], vol: 0.1 }),
    eperons: (o) => [3800, 5200].forEach((f, i) => tone(o, { type: "triangle", f0: f, t0: i * 0.05, dur: 0.18, vol: 0.025, attack: 0.002 })),
    toctoc: (o) => {
      for (let i = 0; i < 3; i += 1) {
        tone(o, { type: "triangle", f0: 190, f1: 120, t0: i * 0.16, dur: 0.08, vol: 0.16 });
        hiss(o, { t0: i * 0.16, dur: 0.04, vol: 0.08, type: "lowpass", freq: 900, brown: true, attack: 0.002 });
      }
    },
    // Le sifflet à vapeur de la loco d'Armadillo : trois notes qui frottent, un souffle dessous.
    vapeur: (o) => {
      [440, 554, 659].forEach((f) => {
        const osc = tone(o, { type: "sawtooth", f0: f * 0.94, f1: f, dur: 1.5, vol: 0.035, attack: 0.08, filter: { type: "bandpass", freq: f * 2, q: 2 } });
        wobble(osc.frequency, 5, 6, 0, 1.5);
      });
      hiss(o, { dur: 1.6, vol: 0.08, type: "bandpass", freq: 2200, q: 1.2, attack: 0.05 });
    },
    // La marmotte des Pistes : un sifflet perçant et très court, qui retombe à peine.
    marmotte: (o) => {
      const osc = tone(o, { type: "sine", f0: 2950, f1: 2450, dur: 0.34, vol: 0.055, attack: 0.012 });
      wobble(osc.frequency, 28, 45, 0, 0.34);
      tone(o, { type: "sine", f0: 5900, f1: 4900, dur: 0.22, vol: 0.01, attack: 0.012 });
    },
    // Le chien du secours : un « wouf » grave et rond, une bouffée de souffle dessous.
    wouf: (o) => {
      vocal(o, { dur: 0.17, f0: 220, f1: 150, from: [720, 1250, 2500], to: [520, 1000, 2300], vol: 0.15 });
      hiss(o, { dur: 0.11, vol: 0.045, type: "lowpass", freq: 900, brown: true, attack: 0.004 });
    },
    corbeau: (o) => {
      for (let i = 0; i < 3; i += 1) {
        const osc = tone(o, { type: "sawtooth", f0: 480, f1: 300, t0: i * 0.24, dur: 0.18, vol: 0.05, attack: 0.015, filter: { type: "bandpass", freq: 850, q: 1.8 } });
        wobble(osc.frequency, 50, 70, i * 0.24, 0.18);
      }
    },
  };

  // Où j'ai les oreilles (mis à jour par app.js) : un bruit du décor placé en (x, y) baisse avec la distance.
  const listener = { x: W / 2, y: 400 };
  const HEAR = 900;

  // Joue un bruitage : x pour la gauche/droite, y en plus pour atténuer avec la distance, vol de 0 à 1.
  // Les sons d'un message reçu (message, chuchotement) : gardés, si on le veut, quand le son est coupé ou à 0.
  let scene3D = false;
  const ALERTS = new Set(["chime", "psst"]);
  const INSTRUMENTS = new Set(["kick", "snare", "hat", "pad", "key", "note", "scratch"]);
  function hearingFrom(x, y, range = HEAR) {
    if (!Number.isFinite(x)) return 1;
    if (y === undefined && !desktopSound()) return 1;
    return clamp(1 - Math.hypot(x - listener.x, (y ?? listener.y) - listener.y) / range, 0, 1) ** .8;
  }
  function play(name, { x, y, vol = 1, k = 1, other = false } = {}) {
    // Pendant qu'Armadillo 3D joue (train3d), on n'est plus dans la carte 2D : ses bruits se taisent, sauf les messages.
    if (scene3D && !ALERTS.has(name)) return;
    const make = SFX[name];
    if (!make) return;
    vol *= hearingFrom(x, y);
    const alert = ALERTS.has(name);
    const alertOverride = alert && settings.alerts && !dndQuiet;
    if (!audio || (silent() && !alertOverride) || vol < 0.02 || audio.state !== "running") return;
    const at = performance.now();
    const alertChannel = alert && (desktopSound() || (alertOverride && (settings.muted || settings.volume === 0)));
    const channel = alertChannel ? alertBus : name === "thunder" ? ambBus : desktopSound() && INSTRUMENTS.has(name) ? instrumentBus : other ? otherBus : sfxBus;
    const key = other ? "other-" + name : name;
    if (at - (lastPlayed[key] ?? -Infinity) < 45) return;
    lastPlayed[key] = at;
    const p = voice(x, vol, channel);
    make(p.input, k);
    setTimeout(p.dispose, name.startsWith("foot") ? 280 : 7000);
  }

  // ---------- Soundboard ----------
  // files : Ogg Opus d'abord (léger), puis la copie AAC pour les iPhone qui ne lisent pas l'Ogg.
  const samples = new Map();
  let boardVoices = 0;

  function loadSample(files) {
    const key = files[0];
    if (!samples.has(key)) {
      samples.set(key, (async () => {
        for (const url of files) {
          try {
            const response = await fetch(url);
            if (!response.ok) continue;
            const data = await response.arrayBuffer();
            return await new Promise((resolve, reject) => audio.decodeAudioData(data, resolve, reject));
          } catch {}
        }
        return null;
      })());
    }
    return samples.get(key);
  }

  // De vrais petits fichiers son joués comme des bruitages (les gestes : hey, bravo, prouts) : volume
  // et côté de celui qui le fait. from : où commencer dans le fichier ; max : durée gardée (fondu à la fin).
  const CLIPS = "/assets/monde/gestes/";
  const CLIP_FILES = ["hey", "bravo", "prout1", "prout2"];
  function preloadClips() { for (const name of CLIP_FILES) loadSample([`${CLIPS}${name}.mp3`]); }
  function clip(out, url, vol = 1, { from = 0, max = 0, delay = 0 } = {}) {
    loadSample([url]).then((buffer) => {
      if (!buffer || audio.state !== "running") return;
      const source = audio.createBufferSource();
      source.buffer = buffer;
      const gain = audio.createGain();
      const start = now() + delay;
      const length = max || buffer.duration - from;
      gain.gain.setValueAtTime(vol, start);
      if (max) {
        gain.gain.setValueAtTime(vol, start + Math.max(0, length - 0.25));
        gain.gain.linearRampToValueAtTime(0.0001, start + length);
      }
      source.connect(gain);
      gain.connect(out);
      source.start(start, from, length);
    }, () => {});
  }

  // Six voix à la fois au plus. Sur le bureau, un pad lointain est audible en retrait.
  function sample(files, { x, y } = {}) {
    if (!audio || silent() || settings.boardVolume <= 0 || audio.state !== "running" || boardVoices >= 6) return;
    const place = wantedAmbience;
    boardVoices += 1;
    loadSample(files).then((buffer) => {
      if (!buffer || audio.state !== "running" || scene3D || (desktopSound() && place !== wantedAmbience)) { boardVoices -= 1; return; }
      const source = audio.createBufferSource();
      const vol = desktopSound() ? .12 + .78 * hearingFrom(x, y, 1220) : .9;
      const p = voice(x, vol, boardBus);
      source.buffer = buffer;
      source.connect(p.input);
      source.onended = () => { boardVoices -= 1; p.dispose(); };
      source.start();
    }, () => { boardVoices -= 1; });
  }

  // ---------- Ambiances ----------

  function loop(out, { brown = true, type = "lowpass", freq = 600, q = 0.7, vol = 0.2 }) {
    const src = audio.createBufferSource();
    src.buffer = brown ? noise.brown : noise.white;
    src.loop = true;
    const biquad = audio.createBiquadFilter();
    biquad.type = type;
    biquad.frequency.value = freq;
    biquad.Q.value = q;
    const gain = audio.createGain();
    gain.gain.value = vol;
    src.connect(biquad);
    biquad.connect(gain);
    gain.connect(out);
    src.start(0, Math.random() * 2);
    return { src, filter: biquad, gain, stop: () => src.stop() };
  }

  // La réponse d'une petite salle (pour un ConvolverNode) : un bruit stéréo qui s'éteint en seconds.
  function roomImpulse(seconds) {
    const length = Math.floor(audio.sampleRate * seconds);
    const buffer = audio.createBuffer(2, length, audio.sampleRate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
    }
    return buffer;
  }
  function lfo(param, rate, depth) {
    const osc = audio.createOscillator();
    const amount = audio.createGain();
    osc.frequency.value = rate;
    amount.gain.value = depth;
    osc.connect(amount);
    amount.connect(param);
    osc.start();
    return { stop: () => osc.stop() };
  }

  // La part des gens debout (WorldSky.bustle : 1 le jour, ~0,1 entre 1 h et 8 h) : la nuit, les bruits de foule
  // (bavardages, rires, caddies…) se font rares et la rumeur baisse.
  const awake = () => window.WorldSky?.bustle?.(sharedNow() / 1000) ?? 1;
  const lively = (fn) => () => { if (Math.random() < awake()) fn(); };
  const hush = (loopNode, vol) => every(5, 5, () => loopNode.gain.gain.setTargetAtTime(vol * (0.2 + 0.8 * awake()), now(), 2));

  // Un événement qui revient au hasard (mouette, oiseau, voiture…), onglet visible ou non.
  function every(min, max, fn) {
    let timer = 0;
    let alive = true;
    const next = () => {
      timer = setTimeout(() => {
        if (!alive) return;
        if (audio.state === "running") fn();
        next();
      }, (min + Math.random() * (max - min)) * 1000);
    };
    next();
    return { stop: () => { alive = false; clearTimeout(timer); } };
  }

  // ---------- Plateau QVGDK : les vraies musiques du jeu ----------

  const MEDIA = "/assets/games/kafmillion-media/";
  const THEMES = ["theme-1", "theme-2", "theme-3", "theme-4", "theme-5"];
  // Durée de chaque thème (mesurée, en secondes) et pause entre deux : le cycle revient toutes les CYCLE secondes.
  const THEME_LENGTH = [60.0, 35.0, 24.0, 38.5, 24.2];
  const THEME_GAP = 1.2;
  const CYCLE = THEME_LENGTH.reduce((sum, length) => sum + length + THEME_GAP, 0);
  let music = null;
  let jingles = 0;
  // La musique de la partie en cours (WorldSound.gameMusic) : { name, at }, at = départ de la partie (ms, horloge commune).
  let gameWant = null;
  let themeCtl = null;

  // Un fichier du jeu joué dans le graphe (volume général, coupure, onglet caché).
  // seek(durée) : où commencer (secondes), calculé quand la durée est connue ; loop : en boucle ; fade : montée en secondes.
  // rate : la vitesse de lecture ; la hauteur suit (un disque ralenti descend), et le lecteur repart à 1 après.
  function track(out, name, { vol = 1, onEnd, seek, loop = false, fade = 0, rate = 1 } = {}) {
    // Un nom qui commence par « / » est une adresse entière (un fichier d'une autre carte).
    const url = name.startsWith("/") ? name : `${MEDIA}${name}.mp3`;
    // Sur iPhone, un lecteur ne joue que s'il a déjà été lancé pendant un geste : on prend un lecteur « béni » (blessPlayers).
    const player = players.pop() || { element: new Audio(), source: null };
    const { element } = player;
    const listen = new AbortController();
    element.src = url;
    element.preload = "auto";
    element.loop = loop;
    const pitch = (keep) => { for (const key of ["preservesPitch", "mozPreservesPitch", "webkitPreservesPitch"]) if (key in element) element[key] = keep; };
    if (rate !== 1) pitch(false);
    if (seek) element.addEventListener("loadedmetadata", () => { try { element.currentTime = Math.max(0, seek(element.duration)); } catch {} }, { once: true, signal: listen.signal });
    player.source ||= audio.createMediaElementSource(element);
    const { source } = player;
    const gain = audio.createGain();
    if (fade) {
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(vol, now(), fade / 3);
    } else gain.gain.value = vol;
    source.connect(gain);
    gain.connect(out);
    let done = false;
    const stop = () => {
      if (done) return;
      done = true;
      listen.abort();
      element.pause();
      element.removeAttribute("src");
      element.load();
      element.playbackRate = element.defaultPlaybackRate = 1;
      pitch(true);
      source.disconnect();
      gain.disconnect();
      // Le lecteur resservira (sa source dans le graphe ne peut pas être recréée).
      if (player.blessed && players.length < PLAYER_POOL) players.push(player);
    };
    element.addEventListener("ended", () => { stop(); onEnd?.(); }, { signal: listen.signal });
    element.addEventListener("error", () => { stop(); onEnd?.(); }, { signal: listen.signal });
    element.defaultPlaybackRate = element.playbackRate = rate;
    element.play().catch(() => {});
    return { element, gain, stop };
  }

  // ---------- Les musiques calées sur l'horloge commune ----------
  // Le serveur du site ne sert pas les fichiers par morceaux (pas de « Range ») : un lecteur audio ne sait pas sauter au
  // milieu d'un morceau qu'il n'a pas fini de charger (il repart d'ailleurs, souvent du début, puis saute). Les morceaux
  // partagés (disques, fêtes, veillée, thèmes) sont donc chargés et décodés en entier, puis lancés dans le graphe à
  // l'échantillon près, à l'endroit exact que donne l'horloge commune : tout le monde au même endroit, sans à-coup.
  // Les derniers décodés restent en mémoire (CLIP_CACHE), pour repartir sans attendre.
  const CLIP_CACHE = 2;
  const clips = new Map();
  function loadClip(name) {
    const url = name.startsWith("/") ? name : `${MEDIA}${name}.mp3`;
    let job = clips.get(url);
    if (job) clips.delete(url);
    else {
      job = fetch(url)
        .then((response) => (response.ok ? response.arrayBuffer() : null))
        .then((data) => data && new Promise((resolve, reject) => audio.decodeAudioData(data, resolve, reject)))
        .catch(() => null)
        .then((buffer) => { if (!buffer && clips.get(url) === job) clips.delete(url); return buffer; });
    }
    clips.set(url, job);
    while (clips.size > CLIP_CACHE) clips.delete(clips.keys().next().value);
    return job;
  }
  // fn dès que le son tourne (débloqué, onglet revenu).
  function whenRunning(fn) {
    if (audio.state === "running") { fn(); return; }
    const go = () => {
      if (audio.state !== "running") return;
      audio.removeEventListener("statechange", go);
      fn();
    };
    audio.addEventListener("statechange", go);
  }
  // Un morceau entier, décodé, joué dans le graphe. offset(durée, avance) : où en est le morceau (en secondes du fichier)
  // dans « avance » secondes, quand il part ; loop : en boucle ; fade : montée quand on arrive en cours de route (au tout
  // début, il part net) ; rate : la vitesse (la hauteur suit, comme un disque ralenti). Rend { gain, stop }.
  function clip(out, name, { vol = 1, onEnd, offset, loop = false, fade = 0.3, rate = 1 } = {}) {
    const gain = audio.createGain();
    gain.gain.value = 0;
    gain.connect(out);
    let source = null;
    let done = false;
    function stop(release = 0.15) {
      if (done) return;
      done = true;
      const t = now();
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(gain.gain.value, t);
      gain.gain.linearRampToValueAtTime(0, t + release);
      const playing = source;
      setTimeout(() => {
        try { playing?.stop(); } catch {}
        playing?.disconnect();
        gain.disconnect();
      }, release * 1000 + 120);
    }
    const finish = () => {
      if (done) return;
      stop(0.02);
      onEnd?.();
    };
    loadClip(name).then((buffer) => whenRunning(() => {
      if (done) return;
      if (!buffer) { finish(); return; }
      const LEAD = 0.06;
      const length = buffer.duration;
      let from = offset ? offset(length, LEAD) : 0;
      if (loop) from = ((from % length) + length) % length;
      else if (from >= length - 0.05) { finish(); return; }
      from = Math.max(0, from);
      const at = now() + LEAD;
      source = audio.createBufferSource();
      source.buffer = buffer;
      source.loop = loop;
      source.playbackRate.value = rate;
      source.connect(gain);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(vol, at + (from < 0.2 ? 0.01 : fade || 0.01));
      source.onended = finish;
      source.start(at, from);
      musicLog.clip = { name, from, clock: sharedNow() / 1000 + LEAD };
    }));
    return { gain, stop };
  }

  // En arrivant dans un lieu, ses musiques attendent son accueil (l'heure du serveur, le disque posé, la fête en cours) :
  // sinon on entendrait quelques secondes le disque d'avant, ou un autre endroit du morceau, avant le bon. placeReady()
  // (app.js, à l'accueil) les lance ; au plus HOLD_MS après l'arrivée, elles partent quand même (hors ligne).
  const HOLD_MS = 3000;
  let held = false;
  let holdTimer = 0;
  const heldKicks = new Set();
  function holdMusic() {
    held = true;
    clearTimeout(holdTimer);
    holdTimer = setTimeout(placeReady, HOLD_MS);
  }
  function placeReady() {
    clearTimeout(holdTimer);
    if (!held) return;
    held = false;
    for (const kick of [...heldKicks]) kick();
  }

  // Une piste par air posé : quand on en change, l'ancienne se coupe en douceur (ce qui était déjà programmé ne déborde
  // pas sur le suivant).
  function laneOf(out) {
    const lane = audio.createGain();
    lane.connect(out);
    return lane;
  }
  function dropLane(lane, release = 0.15) {
    if (!lane) return;
    const t = now();
    lane.gain.cancelScheduledValues(t);
    lane.gain.setValueAtTime(lane.gain.value, t);
    lane.gain.linearRampToValueAtTime(0, t + release);
    setTimeout(() => { try { lane.disconnect(); } catch {} }, (release + 5) * 1000);
  }

  // Un air joué mesure après mesure sur l'horloge commune. place(s) : ce qui joue à l'instant s, { key, start, length }
  // (key null : un silence), ou null (rien) ; play(spot, lead) : le joue, lead = dans combien de secondes il commence
  // (négatif quand on arrive en cours de route). Chaque mesure (key) ne part qu'une fois. Programmé à l'avance, assez pour
  // que rien ne manque onglet caché (les minuteurs n'y passent plus qu'une fois par seconde).
  // Ce qui vient de partir, par air (name) et pour les morceaux (clip) : de quoi comparer deux joueurs pendant les essais.
  const musicLog = {};
  function clockBars(place, play, name = "") {
    let alive = true;
    let timer = 0;
    const done = new Map();
    const tick = () => {
      clearTimeout(timer);
      if (!alive) return;
      timer = setTimeout(tick, document.hidden ? 1000 : 250);
      if (held || audio.state !== "running") return;
      const seconds = sharedNow() / 1000;
      const ahead = document.hidden ? 2.6 : 0.8;
      let at = seconds;
      for (let i = 0; i < 32; i += 1) {
        const spot = place(at);
        if (!spot || spot.start >= seconds + ahead) break;
        const end = spot.start + spot.length;
        if (spot.key !== null && !done.has(spot.key) && end > seconds) {
          done.set(spot.key, end);
          if (name) musicLog[name] = { key: spot.key, start: spot.start };
          play(spot, spot.start - seconds);
        }
        if (!Number.isFinite(end) || end <= at) break;
        at = end + 1e-4;
      }
      for (const [key, end] of done) if (end < seconds - 10) done.delete(key);
    };
    tick();
    return {
      kick: tick,
      reset: () => done.clear(),
      stop: () => { alive = false; clearTimeout(timer); },
    };
  }

  // Les thèmes du jeu, l'un après l'autre, en boucle, calés sur l'horloge commune : à chaque instant tout le monde
  // entend le même morceau au même endroit (comme Immigré FM). Pendant une partie (gameMusic), c'est son morceau à elle,
  // lui aussi calé sur le départ de la partie, qui joue à la place.
  function themes(out) {
    const bed = audio.createGain();
    bed.gain.value = 0.42;
    bed.connect(out);
    let current = null;
    let game = null;
    let timer = 0;
    let ended = -1;
    let alive = true;
    const clearTimer = () => { clearTimeout(timer); timer = 0; };
    const nextTheme = () => {
      timer = 0;
      if (!alive || gameWant || current || held) return;
      const seconds = sharedNow() / 1000;
      const cycleStart = Math.floor(seconds / CYCLE) * CYCLE;
      let start = cycleStart;
      let index = 0;
      while (index < THEMES.length - 1 && seconds >= start + THEME_LENGTH[index] + THEME_GAP) { start += THEME_LENGTH[index] + THEME_GAP; index += 1; }
      const into = seconds - start;
      const slotEnd = start + THEME_LENGTH[index] + THEME_GAP;
      // Dans la pause entre deux thèmes (ou thème déjà fini, plus court que prévu) : on attend le suivant.
      if (into >= THEME_LENGTH[index] || index === ended) {
        timer = setTimeout(nextTheme, Math.max(50, (slotEnd - seconds) * 1000 + 30));
        return;
      }
      const handle = clip(bed, THEMES[index], {
        offset: (length, ahead) => sharedNow() / 1000 + ahead - start,
        onEnd: () => { if (current === handle) current = null; ended = index; if (alive) nextTheme(); },
      });
      current = handle;
    };
    const stopThemes = () => { clearTimer(); const handle = current; current = null; handle?.stop(); };
    // La partie démarre ou finit : on passe de ses thèmes à son morceau, ou l'inverse, en fondu.
    const apply = () => {
      if (!alive || held) return;
      if (gameWant && (!game || game.name !== gameWant.name || game.at !== gameWant.at)) {
        stopGame();
        stopThemes();
        const { name, at } = gameWant;
        const handle = clip(bed, name, { loop: true, fade: 0.8, offset: (length, ahead) => Math.max(0, (sharedNow() - at) / 1000 + ahead) });
        game = { name, at, handle };
      } else if (!gameWant) {
        stopGame();
        ended = -1;
        if (!current && !timer) nextTheme();
      }
    };
    const stopGame = () => {
      if (!game) return;
      const { handle } = game;
      game = null;
      handle.gain.gain.setTargetAtTime(0, now(), 0.25);
      setTimeout(handle.stop, 1200);
    };
    themeCtl = { apply };
    music = bed;
    heldKicks.add(apply);
    apply();
    return {
      stop: () => {
        alive = false;
        clearTimer();
        current?.stop();
        game?.handle.stop();
        game = null;
        heldKicks.delete(apply);
        if (themeCtl?.apply === apply) themeCtl = null;
        if (music === bed) music = null;
      },
    };
  }

  // Un jingle du jeu (bonne réponse, 50/50, palier…) : la musique de fond baisse le temps qu'il passe.
  // Ceux en cours s'arrêtent quand on change de lieu (stopJingles) : ils ne suivent pas le joueur.
  const playing = new Set();
  function jingle(name) {
    if (!audio || silent() || audio.state !== "running") return;
    jingles += 1;
    music?.gain.setTargetAtTime(0.1, now(), 0.15);
    const handle = track(desktopSound() ? musicBus : sfxBus, name, {
      vol: 0.8,
      onEnd: () => {
        playing.delete(handle);
        jingles = Math.max(0, jingles - 1);
        if (!jingles) music?.gain.setTargetAtTime(0.42, now(), 0.6);
      },
    });
    playing.add(handle);
  }
  function stopJingles() {
    for (const handle of playing) {
      handle.gain.gain.setTargetAtTime(0, now(), 0.08);
      setTimeout(handle.stop, 400);
    }
    playing.clear();
    jingles = 0;
  }

  // Petit son d'ambiance placé au hasard dans l'espace.
  const placed = (out, gain) => {
    const node = audio.createGain();
    node.gain.value = gain;
    if (audio.createStereoPanner) {
      const pan = audio.createStereoPanner();
      pan.pan.value = Math.random() * 1.6 - 0.8;
      node.connect(pan);
      pan.connect(out);
    } else node.connect(out);
    return node;
  };

  function birdSong(out, gain = 1) {
    chirp(placed(out, gain));
  }

  function chirp(o) {
    const base = 2200 + Math.random() * 1800;
    const notes = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < notes; i += 1) {
      const up = Math.random() < 0.5;
      tone(o, { f0: base * (up ? 0.85 : 1.2), f1: base * (up ? 1.25 : 0.8), t0: i * (0.09 + Math.random() * 0.05), dur: 0.07, vol: 0.05 });
    }
  }

  const soundscapeCues = {
    bird: chirp,
    surf(out) {
      const length = 1.8 + Math.random() * 1.35;
      hiss(out, { dur: length, freq: 500, f1: 140, vol: .29, attack: length * .31, type: "lowpass", brown: true });
      hiss(out, { t0: length * .28, dur: length * .68, freq: 1100, f1: 2850, vol: .14, attack: length * .12, q: .62 });
    },
    drip(out) {
      const start = 470 + Math.random() * 580;
      tone(out, { f0: start, f1: start * 2.45, dur: .081, vol: .16, attack: .005 });
      hiss(out, { t0: .023, dur: .11, freq: start * 2.3, f1: 540, vol: .055, q: 1.8 });
    },
    crack(out) {
      const f = 2300 + Math.random() * 1300;
      tone(out, { f0: f, f1: f * .16, dur: .39 + Math.random() * .52, vol: .061, attack: .006 });
      hiss(out, { dur: .15, freq: 1900, f1: 550, vol: .21, q: 1.7, attack: .004 });
      hiss(out, { t0: .18 + Math.random() * .24, dur: .11, freq: 2740, f1: 880, vol: .13, q: 1.2, attack: .003 });
    },
    snowGust(out) {
      hiss(out, { dur: 1.4 + Math.random(), freq: 1260, f1: 790, vol: .067, q: .67, attack: .57 });
      hiss(out, { t0: .36, dur: 1.1, freq: 2820, f1: 1720, vol: .048, q: .73, attack: .20 });
    },
    dust(out) {
      hiss(out, { dur: 2 + Math.random(), freq: 2900, f1: 1550, vol: .082, q: .62, attack: .66 });
      hiss(out, { t0: .30, dur: .77, freq: 4100, f1: 2700, vol: .077, q: .86, attack: .21 });
    },
    lift(out) {
      const f = 690 + Math.random() * 260;
      hiss(out, { dur: .79, freq: f, f1: f * .72, vol: .13, attack: .089, q: 3.2, brown: true });
      for (let i = 0; i < 3; i += 1) {
        tone(out, { f0: 288 + i * 95, f1: 165 + i * 50, dur: .14, vol: .093, t0: i * .12 });
      }
    },
    relay(out) {
      for (const t0 of [0, .13 + Math.random() * .19]) {
        hiss(out, { t0, dur: .035, freq: 4300 + Math.random() * 880, vol: .125, q: 2.1, attack: .003 });
        tone(out, { t0, f0: 465, f1: 277, dur: .044, vol: .062, attack: .002 });
      }
    },
    metronome(out) {
      const beat = .39 + Math.random() * .12;
      for (let i = 0; i < 4; i += 1) {
        tone(out, { f0: i ? 1150 : 1770, f1: i ? 750 : 1180, dur: .041, vol: .113, t0: i * beat, attack: .002 });
      }
    },
    dish(out) {
      const base = 1930 + Math.random() * 450;
      for (let i = 0; i < 3; i += 1) {
        tone(out, { f0: base * (1 + i * .17), dur: .31 - i * .035, vol: .104, t0: i * .12, attack: .002 });
      }
      hiss(out, { t0: .14, dur: .11, freq: 940, vol: .098, q: 1.13, attack: .02 });
    },
    typing(out) {
      const count = 4 + Math.floor(Math.random() * 6);
      let t0 = 0;
      for (let i = 0; i < count; i += 1) {
        hiss(out, { t0, dur: .033, freq: 1660 + Math.random() * 2070, vol: .12, q: 1.3, attack: .002 });
        t0 += .045 + Math.random() * .17;
      }
    },
    switch(out) {
      hiss(out, { dur: .035, freq: 1900, f1: 860, vol: .14, attack: .002, q: 1.5 });
    },
    paper(out) {
      hiss(out, { dur: .26, freq: 3580, f1: 1900, vol: .13, attack: .029, q: .93 });
      hiss(out, { t0: .33, dur: .25 + Math.random() * .27, freq: 2400, f1: 5800, vol: .097, attack: .08, q: 1.22 });
    },
    click(out) {
      const start = 1450 + Math.random() * 520;
      [0, .11, .33].forEach((t0, i) => tone(out, { f0: start * (1 + i * .09), t0, dur: .083, vol: .065, attack: .002 }));
    },
  };

  function emitSoundscape(name, x, _y, vol, out) {
    const make = soundscapeCues[name] ?? SFX[name];
    const p = voice(x, vol, out);
    make(p.input, Math.random() < .35 ? 2 : 1);
    setTimeout(p.dispose, 4000);
  }

  // La musique d'ascenseur du supermarché : quatre accords (Do, La mineur, Ré mineur, Sol), une basse, des
  // accords au clavier sur les contretemps et une petite mélodie, joués mesure après mesure, comme sortis du plafond.
  const midi = (m) => 440 * 2 ** ((m - 69) / 12);
  const MUZAK = {
    beat: 60 / 92,
    chords: [[36, [60, 64, 67, 71]], [33, [57, 60, 64, 67]], [38, [57, 60, 62, 65]], [31, [59, 62, 65, 67]]],
    melody: [
      [[0, 76, 1], [1, 79, 1], [2, 76, 0.5], [2.5, 74, 0.5], [3, 72, 1]], [[0, 71, 2], [2, 72, 1], [3, 74, 1]],
      [[0, 76, 1.5], [1.5, 72, 0.5], [2, 69, 2]], [[0, 67, 1], [1, 69, 1], [2, 72, 2]],
      [[0, 74, 1], [1, 77, 1], [2, 76, 1], [3, 74, 1]], [[0, 72, 2], [2, 69, 2]],
      [[0, 71, 1], [1, 74, 1], [2, 77, 1], [3, 76, 0.5], [3.5, 74, 0.5]], [[0, 71, 3], [3, 74, 1]],
    ],
  };
  function muzak(out) {
    const speaker = audio.createBiquadFilter();
    speaker.type = "bandpass";
    speaker.frequency.value = 1100;
    speaker.Q.value = 0.35;
    const gain = audio.createGain();
    gain.gain.value = 0.9;
    speaker.connect(gain);
    gain.connect(out);
    const { beat } = MUZAK;
    let bar = 0;
    let alive = true;
    let timer = 0;
    const play = () => {
      if (!alive) return;
      if (audio.state === "running") {
        const [bass, chord] = MUZAK.chords[Math.floor(bar / 2) % 4];
        for (const b of [0, 2]) tone(speaker, { f0: midi(bass + (b ? 7 : 0) + 12), t0: b * beat, dur: beat * 0.9, vol: 0.07, attack: 0.01 });
        for (const b of [1, 3]) chord.forEach((m) => tone(speaker, { type: "triangle", f0: midi(m), t0: b * beat + 0.02, dur: beat * 0.55, vol: 0.016, attack: 0.008, filter: { freq: 1800 } }));
        for (const [b, m, d] of MUZAK.melody[bar % 8]) {
          tone(speaker, { f0: midi(m), t0: b * beat, dur: d * beat * 0.95, vol: 0.04, attack: 0.02 });
          tone(speaker, { type: "triangle", f0: midi(m + 12), t0: b * beat, dur: d * beat * 0.6, vol: 0.006, attack: 0.02 });
        }
      }
      bar += 1;
      timer = setTimeout(play, beat * 4 * 1000);
    };
    play();
    return { stop: () => { alive = false; clearTimeout(timer); gain.gain.setTargetAtTime(0, now(), 0.2); } };
  }

  // Les petites pièces partagent le même synthétiseur, avec leurs propres matériaux et échos.
  function roomTone(freq, rate, effect, delay) {
    return out => {
      if (!window.WorldMaps?.desktop) return [];
      const bed = loop(out, { type:"bandpass", freq, q:1.6, vol:0.018 });
      return [bed, lfo(bed.gain.gain, rate, 0.005), every(delay, delay*2, () => {
        if (!document.hidden) SFX[effect](placed(out, 0.055));
      })];
    };
  }
  const AMBIENCES = {
    oubliettes: roomTone(220, 0.08, "plop", 7),
    trone: roomTone(410, 0.05, "coin", 24),
    kafkanap: roomTone(180, 0.12, "squeak", 32),
    kafkuisine: roomTone(305, 0.2, "clink", 16),
    kafsetup: roomTone(640, 0.14, "clac", 21),
    vieilleboite: roomTone(135, 0.09, "clong", 27),
    boite: roomTone(98, 0.5, "hat", 18),
    // Le Koffre : le torrent sous les arcades (un grondement qui enfle, le courant qui siffle, l'écume, des
    // glouglous et des gouttes), la goulotte qui déverse ses pièces, une pièce qui tinte, la voûte qui résonne.
    coffre: (out) => {
      const roar = loop(out, { freq: 380, vol: 0.34 });
      const rush = loop(out, { brown: false, type: "bandpass", freq: 1100, q: 0.6, vol: 0.07 });
      const spray = loop(out, { brown: false, type: "highpass", freq: 3600, vol: 0.016 });
      const gurgle = loop(out, { brown: false, type: "bandpass", freq: 620, q: 4, vol: 0.05 });
      const pour = loop(out, { brown: false, type: "bandpass", freq: 5200, q: 5, vol: 0.022 });
      return [roar, rush, spray, gurgle, pour,
        lfo(roar.gain.gain, 0.11, 0.09), lfo(rush.filter.frequency, 0.23, 320), lfo(spray.gain.gain, 7.3, 0.008),
        lfo(gurgle.filter.frequency, 3.1, 260), lfo(gurgle.gain.gain, 1.7, 0.03), lfo(pour.gain.gain, 11, 0.012),
        every(0.5, 1.8, () => {
          const f = 300 + Math.random() * 500;
          tone(placed(out, 0.5), { f0: f, f1: f * (1.8 + Math.random()), dur: 0.06 + Math.random() * 0.05, vol: 0.05 });
        }),
        every(3, 8, () => {
          const o = placed(out, 0.22);
          for (let i = 0; i < 2 + Math.floor(Math.random() * 4); i += 1) tone(o, { f0: 2600 + Math.random() * 2400, t0: i * (0.05 + Math.random() * 0.09), dur: 0.16, vol: 0.04 });
        }),
        every(9, 20, () => SFX.coin(placed(out, 0.14))),
        every(16, 34, () => SFX.clong(placed(out, 0.08)))];
    },
    // Les Égouts : le canal qui file, les trois cascades, leur bruine, le clapotis, les gouttes qui tombent dans
    // l'eau, un tuyau qui gémit, un rat, un tuyau qui sonne, une voiture qui passe sur la grille, là-haut.
    egouts: (out) => {
      const flow = loop(out, { freq: 260, vol: 0.3 });
      const falls = loop(out, { brown: false, type: "bandpass", freq: 900, q: 0.6, vol: 0.06 });
      const spray = loop(out, { brown: false, type: "highpass", freq: 3200, vol: 0.012 });
      const lap = loop(out, { brown: false, type: "bandpass", freq: 520, q: 3, vol: 0.04 });
      return [flow, falls, spray, lap,
        lfo(flow.gain.gain, 0.07, 0.06), lfo(falls.filter.frequency, 0.19, 220), lfo(lap.filter.frequency, 1.3, 180), lfo(lap.gain.gain, 0.9, 0.02),
        every(0.6, 2.2, () => {
          const f = 500 + Math.random() * 700;
          tone(placed(out, 0.4), { f0: f, f1: f * 2.2, dur: 0.07, vol: 0.05 });
        }),
        every(14, 30, () => tone(placed(out, 0.5), { type: "sawtooth", f0: 70 + Math.random() * 30, f1: 55, dur: 1.8, vol: 0.03, attack: 0.5, filter: { freq: 240 } })),
        every(10, 24, () => SFX.squeak(placed(out, 0.4))),
        every(18, 40, () => SFX.clong(placed(out, 0.1))),
        every(12, 28, () => hiss(placed(out, 0.3), { dur: 1.6, vol: 0.06, type: "lowpass", freq: 220, attack: 0.6, brown: true }))];
    },
    // Le supermarché : le ronron des frigos, le grésillement des néons, la musique d'ascenseur, la rumeur des
    // clients, les bips des caisses, un chariot, une roue qui grince, le compresseur qui se relance, une boîte qui tombe.
    supermarche: (bus, channels) => {
      // Tout un peu plus fort que les autres ambiances : un magasin, ça s'entend.
      const out = audio.createGain();
      out.gain.value = 1.8;
      out.connect(bus);
      const fridge = loop(out, { freq: 115, vol: 0.2 });
      const air = loop(out, { type: "bandpass", freq: 850, q: 0.5, vol: 0.022 });
      const crowd = loop(out, { type: "bandpass", freq: 470, q: 0.7, vol: 0.05 });
      const neon = audio.createOscillator();
      neon.type = "sawtooth";
      neon.frequency.value = 100;
      const neonFilter = audio.createBiquadFilter();
      neonFilter.type = "bandpass";
      neonFilter.frequency.value = 400;
      neonFilter.Q.value = 3;
      const neonGain = audio.createGain();
      neonGain.gain.value = 0.004;
      neon.connect(neonFilter);
      neonFilter.connect(neonGain);
      neonGain.connect(out);
      neon.start();
      return [fridge, air, crowd, { stop: () => neon.stop() }, muzak(channels?.music ?? out), lfo(crowd.gain.gain, 0.09, 0.025), lfo(fridge.gain.gain, 0.03, 0.05),
        every(2, 5.5, () => {
          const o = placed(out, 0.45);
          for (let i = 0; i < 1 + Math.floor(Math.random() * 3); i += 1) tone(o, { type: "square", f0: 1960, t0: i * (0.5 + Math.random() * 0.4), dur: 0.09, vol: 0.05, attack: 0.002, filter: { freq: 3200 } });
        }),
        every(6, 14, lively(() => SFX.cart(placed(out, 0.5)))),
        every(3, 8, lively(() => SFX.chatter(placed(out, 0.4), Math.random() < 0.3 ? 2 : 1))), hush(crowd, 0.05),
        every(9, 20, () => SFX.squeak(placed(out, 0.35))),
        every(18, 36, () => tone(placed(out, 0.7), { type: "square", f0: 52, f1: 55, dur: 2.4, vol: 0.02, attack: 0.4, filter: { freq: 160 } })),
        every(25, 50, () => SFX.clong(placed(out, 0.25))),
        every(11, 24, () => {
          const o = placed(out, 0.3);
          for (let i = 0; i < 6; i += 1) hiss(o, { t0: i * 0.28, dur: 0.03, vol: 0.05, type: "highpass", freq: 2500 });
        })];
    },
    // La mer : un grondement qui monte et descend comme les vagues, l'écume, les mouettes.
    plage: (out) => {
      const waves = loop(out, { freq: 650, vol: 0.32 });
      const foam = loop(out, { brown: false, type: "bandpass", freq: 1900, q: 0.6, vol: 0.035 });
      return [waves, foam, lfo(waves.gain.gain, 0.13, 0.2), lfo(foam.gain.gain, 0.13, 0.03), loop(out, { type: "bandpass", freq: 300, vol: 0.06 }),
        every(5, 12, () => SFX.gull(placed(out, 0.6)))];
    },
    // L'Oasis : bassin paisible, palmes dans l'air chaud, quelques bulles et oiseaux au loin.
    // Les niveaux restent bas pour laisser entendre les interactions du Kebab des Sables.
    oasis: (out) => {
      if (!window.WorldMaps?.desktop) return [];
      const water = loop(out, { brown: false, type: "bandpass", freq: 720, q: 0.7, vol: 0.026 });
      const palms = loop(out, { type: "bandpass", freq: 520, q: 0.5, vol: 0.025 });
      const trickle = loop(out, { brown: false, type: "highpass", freq: 2600, vol: 0.006 });
      return [water, palms, trickle, lfo(water.filter.frequency, 0.09, 110), lfo(water.gain.gain, 0.12, 0.009), lfo(palms.filter.frequency, 0.07, 90),
        every(5, 12, () => SFX.plop(placed(out, 0.14))),
        every(9, 20, () => birdSong(out, 0.28))];
    },
    // Le Sahara : la tempête de vent. Un souffle de fond qui enfle à chaque rafale (la même pour tous : sahara.js
    // la calcule sur l'horloge commune), un sifflement aigu qui monte avec elle et ne tient jamais la même note,
    // le sable qui crépite contre soi, et dans les accalmies, presque rien.
    sahara: (out) => {
      const wind = loop(out, { type: "bandpass", freq: 340, q: 0.6, vol: 0.06 });
      const whistle = loop(out, { brown: false, type: "bandpass", freq: 900, q: 9, vol: 0 });
      const grit = loop(out, { brown: false, type: "bandpass", freq: 2800, q: 0.7, vol: 0 });
      let pitch = 900;
      return [wind, whistle, grit, lfo(wind.filter.frequency, 0.07, 90),
        every(0.35, 0.6, () => {
          const air = window.WorldMaps?.sahara?.weather?.(sharedNow() / 1000);
          if (!air) return;
          const g = air.gust;
          wind.gain.gain.setTargetAtTime(0.05 + 0.2 * g, now(), 0.35);
          wind.filter.frequency.setTargetAtTime(300 + 260 * g, now(), 0.5);
          grit.gain.gain.setTargetAtTime(0.035 * g * g, now(), 0.4);
          // Le sifflement erre d'une note à l'autre, plus haut et plus fort au cœur de la rafale.
          pitch += (700 + 1100 * g + (Math.random() - 0.5) * 500 - pitch) * 0.35;
          whistle.filter.frequency.setTargetAtTime(pitch, now(), 0.25);
          whistle.gain.gain.setTargetAtTime(0.022 * Math.max(0, g - 0.25) * (0.6 + Math.random() * 0.4), now(), 0.3);
        }),
        every(4, 11, () => {
          const g = window.WorldMaps?.sahara?.weather?.(sharedNow() / 1000)?.gust || 0;
          if (g > 0.3) hiss(placed(out, 0.5), { dur: 1.2 + Math.random(), vol: 0.02 * g, type: "bandpass", freq: 1200 + Math.random() * 900, f1: 1800 + Math.random() * 1200, q: 6, attack: 0.4 });
        })];
    },
    // Le Télésiège : le vent en altitude, qui enfle et retombe, un sifflement dans les câbles, le câble qui grince
    // de temps en temps et, très loin, le ronron de la poulie motrice.
    telesiege: (out) => {
      const wind = loop(out, { type: "bandpass", freq: 420, q: 0.5, vol: 0.08 });
      const whistle = loop(out, { brown: false, type: "bandpass", freq: 1500, q: 12, vol: 0.006 });
      const hum = loop(out, { type: "lowpass", freq: 120, vol: 0.05 });
      return [wind, whistle, hum, lfo(wind.gain.gain, 0.09, 0.05), lfo(wind.filter.frequency, 0.13, 140),
        lfo(whistle.filter.frequency, 0.21, 300), lfo(whistle.gain.gain, 0.17, 0.005),
        every(5, 11, () => SFX.creak(placed(out, 0.35))),
        every(8, 18, () => hiss(placed(out, 0.4), { dur: 1.6, vol: 0.04, type: "bandpass", freq: 700, f1: 1300, q: 2, attack: 0.6 }))];
    },
    // Le Grand Erg : le vent sur le sable, qui enfle à chaque rafale et rugit dans la tempête de sable (la même pour
    // tous : erg.js la calcule sur l'horloge commune), le sable qui crépite, un sifflement au loin, et la nuit,
    // les grillons.
    erg: (out) => {
      const wind = loop(out, { type: "bandpass", freq: 380, q: 0.6, vol: 0.09 });
      const high = loop(out, { brown: false, type: "highpass", freq: 4200, vol: 0.006 });
      const roar = loop(out, { type: "bandpass", freq: 520, q: 0.5, vol: 0 });
      const grit = loop(out, { brown: false, type: "bandpass", freq: 2600, q: 0.7, vol: 0 });
      return [wind, high, roar, grit, lfo(wind.filter.frequency, 0.09, 120),
        every(0.4, 0.4, () => {
          const air = window.WorldMaps?.erg?.weather?.(sharedNow() / 1000);
          if (!air) return;
          wind.gain.gain.setTargetAtTime(0.09 + 0.08 * air.gust, now(), 0.3);
          roar.gain.gain.setTargetAtTime(0.32 * air.storm, now(), 0.6);
          grit.gain.gain.setTargetAtTime(0.06 * air.storm + 0.02 * air.gust, now(), 0.4);
        }),
        every(1.5, 4, () => {
          if ((window.WorldSky?.state?.().light ?? 1) > 0.35) return;
          const o = placed(out, 0.5);
          const f = 4300 + Math.random() * 500;
          for (let i = 0; i < 3; i += 1) tone(o, { f0: f, t0: i * 0.07, dur: 0.035, vol: 0.02 });
        }),
        every(9, 22, () => hiss(placed(out, 0.4), { dur: 1.8, vol: 0.03, type: "bandpass", freq: 1500, f1: 2200, q: 4, attack: 0.6 }))];
    },
    // Le bureau du shérif : une pièce calme, le vent sous la porte, le plancher, les clés.
    sherif: (bus) => {
      const out = audio.createGain();
      out.gain.value = 1.1;
      out.connect(bus);
      const room = loop(out, { type: "bandpass", freq: 360, q: 0.6, vol: 0.04 });
      return [room, lfo(room.gain.gain, 0.07, 0.015), hush(room, 0.04),
        every(10, 24, () => SFX.grincement(placed(out, 0.14))),
        every(14, 34, lively(() => SFX.clink(placed(out, 0.1))))];
    },
    // Le saloon : la salle pleine, les verres, les jetons, le plancher, et le piano mécanique (dans Armadillo 3D, le piano est celui des pianistes : piano3d).
    saloon: (bus, channels) => {
      const out = audio.createGain();
      out.gain.value = 1.2;
      out.connect(bus);
      const room = loop(out, { type: "bandpass", freq: 520, q: 0.7, vol: 0.055 });
      return [room, ...(scene3D ? [] : [saloonPiano(channels?.instruments ?? out)]), lfo(room.gain.gain, 0.09, 0.02), hush(room, 0.055),
        every(2.5, 7, lively(() => SFX.chatter(placed(out, 0.4), Math.random() < 0.4 ? 2 : 1))),
        every(3, 8, lively(() => SFX.clink(placed(out, 0.2)))),
        every(6, 15, lively(() => SFX.jetons(placed(out, 0.3)))),
        every(12, 26, () => SFX.grincement(placed(out, 0.22)))];
    },
    // Armadillo : le vent chaud, les cigales le jour et les grillons la nuit, un harmonica au loin, une planche qui
    // craque, un corbeau, et la nuit le coyote.
    armadillo: (out) => {
      const wind = loop(out, { type: "bandpass", freq: 420, q: 0.6, vol: 0.07 });
      const cicadas = loop(out, { brown: false, type: "bandpass", freq: 5200, q: 6, vol: 0 });
      const isNight = () => (window.WorldSky?.state?.().light ?? 1) < 0.35;
      return [wind, cicadas, lfo(wind.filter.frequency, 0.08, 140), lfo(wind.gain.gain, 0.05, 0.03),
        every(0.5, 0.5, () => cicadas.gain.gain.setTargetAtTime(isNight() ? 0 : 0.012, now(), 0.8)),
        every(1.5, 4, () => {
          if (!isNight()) return;
          const o = placed(out, 0.5);
          const f = 4100 + Math.random() * 400;
          for (let i = 0; i < 3; i += 1) tone(o, { f0: f, t0: i * 0.08, dur: 0.04, vol: 0.018 });
        }),
        every(28, 60, () => SFX.harmonica(placed(out, 0.25))),
        every(14, 30, () => SFX.grincement(placed(out, 0.3))),
        every(16, 34, () => { if (!isNight()) SFX.corbeau(placed(out, 0.3)); }),
        every(30, 55, () => { if (isNight()) SFX.hurlement(placed(out, 0.2)); }),
        every(10, 22, () => hiss(placed(out, 0.4), { dur: 2.2, vol: 0.03, type: "bandpass", freq: 900, f1: 1400, q: 2, attack: 0.9 }))];
    },
    // Le centre d'Armadillo : le vent, les cigales, et le saloon : son piano mal accordé, des rires, des verres.
    armaville: (out) => {
      const wind = loop(out, { type: "bandpass", freq: 400, q: 0.6, vol: 0.06 });
      const cicadas = loop(out, { brown: false, type: "bandpass", freq: 5100, q: 6, vol: 0 });
      const isNight = () => (window.WorldSky?.state?.().light ?? 1) < 0.35;
      const SCALE = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3];
      return [wind, cicadas, lfo(wind.filter.frequency, 0.08, 140), lfo(wind.gain.gain, 0.05, 0.03),
        every(0.5, 0.5, () => cicadas.gain.gain.setTargetAtTime(isNight() ? 0 : 0.01, now(), 0.8)),
        // Quelques mesures de piano, derrière les battants : une basse, deux notes, légèrement fausses.
        every(9, 22, lively(() => {
          const o = placed(out, 0.22);
          let at = 0;
          let step = Math.floor(Math.random() * SCALE.length);
          for (let i = 0; i < 10 + Math.random() * 8; i += 1) {
            step = (step + [1, 2, -1, -2, 3][Math.floor(Math.random() * 5)] + SCALE.length) % SCALE.length;
            const f = SCALE[step] * (1 + (Math.random() - 0.5) * 0.012);
            tone(o, { type: "triangle", f0: f, t0: at, dur: 0.26, vol: 0.05 });
            tone(o, { type: "triangle", f0: f * 1.006, t0: at, dur: 0.2, vol: 0.022 });
            if (i % 2 === 0) tone(o, { type: "triangle", f0: SCALE[i % 4 ? 0 : 3] / 2, t0: at, dur: 0.3, vol: 0.05 });
            at += 0.19 + (i % 3 === 2 ? 0.08 : 0);
          }
        })),
        every(18, 40, lively(() => SFX.laugh(placed(out, 0.16)))),
        every(12, 28, lively(() => SFX.clink(placed(out, 0.14)))),
        every(16, 34, () => { if (!isNight()) SFX.corbeau(placed(out, 0.25)); }),
        every(30, 55, () => { if (isNight()) SFX.hurlement(placed(out, 0.18)); }),
        every(10, 22, () => hiss(placed(out, 0.35), { dur: 2.2, vol: 0.03, type: "bandpass", freq: 900, f1: 1400, q: 2, attack: 0.9 }))];
    },
    // La gare d'Armadillo : le vent, les cigales, le télégraphe qui cliquette, la vapeur au loin, un corbeau.
    armagare: (out) => {
      const wind = loop(out, { type: "bandpass", freq: 380, q: 0.6, vol: 0.07 });
      const cicadas = loop(out, { brown: false, type: "bandpass", freq: 5000, q: 6, vol: 0 });
      const isNight = () => (window.WorldSky?.state?.().light ?? 1) < 0.35;
      return [wind, cicadas, lfo(wind.filter.frequency, 0.09, 140), lfo(wind.gain.gain, 0.05, 0.03),
        every(0.5, 0.5, () => cicadas.gain.gain.setTargetAtTime(isNight() ? 0 : 0.011, now(), 0.8)),
        every(7, 16, lively(() => {
          const o = placed(out, 0.4);
          for (let i = 0; i < 7; i += 1) tone(o, { type: "square", f0: 900, t0: i * 0.11 + (i % 3 ? 0 : 0.05), dur: i % 2 ? 0.05 : 0.12, vol: 0.008 });
        })),
        every(18, 40, () => { if (!isNight()) SFX.corbeau(placed(out, 0.25)); }),
        every(26, 50, () => { if (isNight()) SFX.hurlement(placed(out, 0.15)); }),
        every(10, 22, () => hiss(placed(out, 0.4), { dur: 2.2, vol: 0.03, type: "bandpass", freq: 900, f1: 1400, q: 2, attack: 0.9 }))];
    },
    // La Station : un vent plus doux, le ronron de la grande roue du télésiège, le clac d'une pince quand un siège
    // quitte le câble (le même pour tous : station.js le calcule sur l'horloge commune), les tasses et les voix de
    // la terrasse au loin. La nuit, le vent seul et la roue.
    station: (out) => {
      const wind = loop(out, { type: "bandpass", freq: 340, q: 0.6, vol: 0.06 });
      const drive = loop(out, { freq: 58, vol: 0.18 });
      const map = () => window.WorldMaps?.station;
      const isNight = () => (window.WorldSky?.state?.().light ?? 1) < 0.35;
      let last = "";
      return [wind, drive, lfo(wind.filter.frequency, 0.05, 110), lfo(wind.gain.gain, 0.035, 0.025), lfo(drive.gain.gain, 0.4, 0.04),
        every(0.4, 0.4, () => {
          const s = sharedNow() / 1000;
          const grip = map()?.chairs?.(s)?.find((c) => c.part === "front" && c.u - 10 < 0.4);
          const key = grip ? `${grip.k}-${Math.floor(s / 36)}` : "";
          if (key && key !== last) {
            last = key;
            SFX.clac(placed(out, 0.18));
          }
        }),
        every(12, 26, () => { if (!isNight()) SFX.clink(placed(out, 0.12)); }),
        every(9, 20, lively(() => { if (!isNight()) SFX.chatter(placed(out, 0.18), 1); })),
        every(10, 24, () => hiss(placed(out, 0.4), { dur: 2.4, vol: 0.035, type: "bandpass", freq: 650, f1: 1200, q: 1.5, attack: 1 }))];
    },
    // Le Pied des pistes : le vent froid qui siffle par moments, le câble du télésiège qui grince quand le siège
    // roule (le même pour tous : pistes.js le calcule sur l'horloge commune), et la nuit, plus rien que le vent.
    pistes: (out) => {
      const wind = loop(out, { type: "bandpass", freq: 300, q: 0.7, vol: 0.08 });
      const whistle = loop(out, { brown: false, type: "bandpass", freq: 1900, q: 9, vol: 0 });
      const map = () => window.WorldMaps?.pistes;
      return [wind, whistle, lfo(wind.filter.frequency, 0.06, 120), lfo(wind.gain.gain, 0.04, 0.03), lfo(whistle.filter.frequency, 0.13, 260),
        every(0.5, 0.5, () => {
          const s = sharedNow() / 1000;
          whistle.gain.gain.setTargetAtTime(Math.sin(s * 0.21) > 0.6 ? 0.006 : 0, now(), 1.2);
        }),
        every(3, 6, () => { if (map()?.lift?.(sharedNow() / 1000)?.moving) SFX.grincement(placed(out, 0.12)); }),
        every(10, 24, () => hiss(placed(out, 0.4), { dur: 2.6, vol: 0.04, type: "bandpass", freq: 700, f1: 1300, q: 1.5, attack: 1.1 }))];
    },
    // Le Lac gelé : le vent qui descend de la cascade, la glace qui chante au loin (des « piou » qui filent), le
    // crépitement du poêle près de la cabane, et le chuintement de ma glisse, qui crisse quand je dérape.
    lac: (out) => {
      const wind = loop(out, { type: "bandpass", freq: 280, q: 0.6, vol: 0.06 });
      const swish = loop(out, { brown: false, type: "bandpass", freq: 2200, q: 1.2, vol: 0 });
      const map = () => window.WorldMaps?.lac;
      return [wind, swish, lfo(wind.filter.frequency, 0.06, 110), lfo(wind.gain.gain, 0.05, 0.025),
        every(0.08, 0.08, () => {
          const g = map()?.glide?.() || {};
          const speed = g.air ? 0 : Math.min(1, (g.speed || 0) / 500);
          swish.gain.gain.setTargetAtTime((g.braking ? 0.08 : 0.03) * speed, now(), 0.06);
          swish.filter.frequency.setTargetAtTime(g.braking ? 4200 : 1800 + speed * 1200, now(), 0.08);
        }),
        every(6, 16, () => {
          const o = placed(out, 0.25);
          const f = 1800 + Math.random() * 1600;
          tone(o, { f0: f, f1: f * 0.18, dur: 0.6 + Math.random() * 0.5, vol: 0.025, attack: 0.01 });
          if (Math.random() < 0.4) tone(o, { f0: f * 0.8, f1: f * 0.12, t0: 0.25, dur: 0.7, vol: 0.018, attack: 0.01 });
        }),
        every(2, 5, () => SFX.crackle(placed(out, 0.08))),
        every(14, 30, () => { if ((window.WorldSky?.state?.().light ?? 1) < 0.4) SFX.hoot(placed(out, 0.25)); })];
    },
    // Le Sommet : rien que le vent, discret. Un souffle de fond qui enfle avec les rafales (les mêmes pour tous :
    // sommet.js les calcule sur l'horloge commune), un sifflement fin sur la corniche qui ne tient jamais la même
    // note, et de loin en loin une bouffée qui passe.
    sommet: (out) => {
      const wind = loop(out, { type: "bandpass", freq: 280, q: 0.6, vol: 0.04 });
      const whistle = loop(out, { brown: false, type: "bandpass", freq: 1500, q: 11, vol: 0 });
      let pitch = 1500;
      return [wind, whistle, lfo(wind.filter.frequency, 0.05, 70),
        every(0.35, 0.5, () => {
          const g = window.WorldMaps?.sommet?.gust?.(sharedNow() / 1000) ?? 0.4;
          wind.gain.gain.setTargetAtTime(0.03 + 0.07 * g, now(), 0.4);
          wind.filter.frequency.setTargetAtTime(240 + 200 * g, now(), 0.6);
          pitch += (1200 + 900 * g + (Math.random() - 0.5) * 300 - pitch) * 0.3;
          whistle.filter.frequency.setTargetAtTime(pitch, now(), 0.5);
          whistle.gain.gain.setTargetAtTime(g > 0.6 ? 0.006 * (g - 0.6) / 0.4 : 0, now(), 0.6);
        }),
        every(12, 26, () => hiss(placed(out, 0.3), { dur: 2.4, vol: 0.03, type: "bandpass", freq: 600, f1: 1100, q: 1.4, attack: 1 }))];
    },
    // Les Pistes : le vent sur la pente, le moteur du tire-fesse qui ronronne et ses perches qui claquent au départ
    // (sur l'horloge commune : piste.js donne l'écart entre deux perches), et le chuintement de ma glisse, plus fort
    // avec la vitesse, qui râpe quand je freine et se tait quand je décolle. La météo (piste.js, la même pour tous) :
    // la tempête hurle ; le soir, la dameuse gronde de plus en plus fort en approchant ; de jour, l'hélico bat l'air.
    piste: (out) => {
      const wind = loop(out, { type: "bandpass", freq: 320, q: 0.6, vol: 0.07 });
      const motor = loop(out, { type: "lowpass", freq: 110, vol: 0.06 });
      const swish = loop(out, { brown: false, type: "bandpass", freq: 1400, q: 0.9, vol: 0 });
      const storm = loop(out, { brown: false, type: "bandpass", freq: 900, q: 0.5, vol: 0 });
      const engine = loop(out, { type: "lowpass", freq: 95, q: 3, vol: 0 });
      const map = () => window.WorldMaps?.piste;
      let lastPerch = -1;
      return [wind, motor, swish, storm, engine, lfo(wind.filter.frequency, 0.07, 130), lfo(wind.gain.gain, 0.05, 0.03),
        lfo(storm.filter.frequency, 0.13, 380),
        every(0.08, 0.08, () => {
          const w = map()?.weather?.() || {};
          storm.gain.gain.setTargetAtTime(0.11 * (w.storm || 0), now(), 0.6);
          const m = map()?.machines?.() || {};
          const near = (x) => clamp(1 - Math.abs(x - listener.x) / 1100, 0, 1);
          const gr = m.groomer;
          engine.gain.gain.setTargetAtTime(gr ? 0.22 * near(gr.x) ** 1.5 : 0, now(), 0.35);
          engine.filter.frequency.setTargetAtTime(gr?.climb ? 150 : 95, now(), 0.5);
          if (m.heli) hiss(placed(out, 0.5 * near(m.heli.x)), { dur: 0.07, vol: 0.05, type: "lowpass", freq: 210, brown: true, attack: 0.006 });
          const g = map()?.glide?.() || {};
          const speed = g.air ? 0 : Math.min(1, (g.speed || 0) / 700);
          swish.gain.gain.setTargetAtTime((g.braking ? 0.16 : 0.1) * Math.sqrt(speed) * (g.gear === "luge" ? 0.75 : 1), now(), 0.06);
          swish.filter.frequency.setTargetAtTime(g.braking ? 2600 : 900 + speed * 900, now(), 0.08);
          const tow = map()?.tow;
          if (!tow) return;
          const n = Math.floor(sharedNow() / 1000 / tow.interval);
          if (n !== lastPerch) {
            if (lastPerch >= 0) SFX.clac(placed(out, 0.08));
            lastPerch = n;
          }
        }),
        every(9, 22, () => hiss(placed(out, 0.4), { dur: 2.4, vol: 0.04, type: "bandpass", freq: 650, f1: 1250, q: 1.5, attack: 1 })),
        // La vie au loin : un skieur qui passe sur une autre piste, des enfants qui rient, un fanion qui claque.
        every(7, 16, lively(() => { const o = placed(out, 0.25); for (let i = 0; i < 3; i += 1) hiss(o, { t0: i * 0.45, dur: 0.4, vol: 0.06, freq: 1000, f1: 2000, q: 1, attack: 0.08 }); })),
        every(18, 40, lively(() => SFX.laugh(placed(out, 0.12)))),
        every(6, 14, () => SFX.flap(placed(out, 0.12)))];
    },
    // La forêt : le vent dans les feuilles, le ruisseau qui babille, les oiseaux.
    foret: (out) => {
      const wind = loop(out, { type: "bandpass", freq: 520, q: 0.5, vol: 0.12 });
      const stream = loop(out, { brown: false, type: "bandpass", freq: 2400, q: 2.2, vol: 0.035 });
      const babble = loop(out, { brown: false, type: "bandpass", freq: 1500, q: 3, vol: 0.025 });
      return [wind, stream, babble, lfo(wind.filter.frequency, 0.07, 160), lfo(stream.gain.gain, 6.5, 0.014), lfo(babble.gain.gain, 4.3, 0.012),
        every(1.4, 4, () => birdSong(out)), every(14, 30, () => SFX.hoot(placed(out, 0.35)))];
    },
    // Le QG de la Kommu, dans la cabane : la forêt étouffée par les planches (le vent, les oiseaux le jour, la
    // chouette la nuit), et le bois de la cabane qui craque de temps en temps.
    qg: (out) => {
      const walls = audio.createBiquadFilter();
      walls.type = "lowpass";
      walls.frequency.value = 900;
      walls.connect(out);
      const wind = loop(walls, { type: "bandpass", freq: 420, q: 0.5, vol: 0.09 });
      const dark = () => 1 - (window.WorldSky?.state().light ?? 1) > 0.6;
      return [wind, lfo(wind.filter.frequency, 0.06, 120),
        every(2.5, 7, () => { if (!dark()) birdSong(walls, 0.45); }),
        every(14, 32, () => { if (dark()) SFX.hoot(placed(walls, 0.3)); }),
        every(12, 28, () => SFX.creak(placed(out, 0.12)))];
    },
    // Les toits au crépuscule : la rumeur de la ville, une voiture qui passe, les pigeons.
    toits: (out) => {
      const hum = loop(out, { freq: 170, vol: 0.3 });
      const air = loop(out, { type: "bandpass", freq: 700, q: 0.4, vol: 0.04 });
      return [hum, air, lfo(air.filter.frequency, 0.05, 200),
        every(5, 13, () => {
          const o = audio.createGain();
          o.gain.value = 1;
          if (audio.createStereoPanner) {
            const pan = audio.createStereoPanner();
            const dir = Math.random() < 0.5 ? -1 : 1;
            pan.pan.setValueAtTime(-dir * 0.9, now());
            pan.pan.linearRampToValueAtTime(dir * 0.9, now() + 3);
            o.connect(pan);
            pan.connect(out);
          } else o.connect(out);
          hiss(o, { dur: 3, vol: 0.09, freq: 380, f1: 520, q: 0.8, attack: 1.4, brown: true });
        }),
        every(8, 18, () => {
          const o = placed(out, 0.7);
          tone(o, { f0: 330, f1: 280, dur: 0.32, vol: 0.06, attack: 0.08 });
          tone(o, { f0: 300, f1: 250, t0: 0.38, dur: 0.42, vol: 0.06, attack: 0.08 });
        })];
    },
    // La gare : la rumeur de la ville derrière l'arche, les voyageurs, une valise qui roule sur le quai, les
    // pigeons, un train au loin, le haut-parleur qui grésille.
    gare: (out) => {
      const hum = loop(out, { freq: 160, vol: 0.24 });
      const crowd = loop(out, { type: "bandpass", freq: 480, q: 0.7, vol: 0.035 });
      return [hum, crowd, lfo(crowd.gain.gain, 0.08, 0.015), hush(crowd, 0.035),
        every(4, 10, lively(() => SFX.chatter(placed(out, 0.35), Math.random() < 0.3 ? 2 : 1))),
        every(7, 16, () => SFX.roucou(placed(out, 0.6))),
        every(9, 20, () => {
          const o = placed(out, 0.4);
          for (let i = 0; i < 10; i += 1) tone(o, { type: "triangle", f0: 120 + Math.random() * 30, t0: i * 0.16, dur: 0.05, vol: 0.03 });
        }),
        every(25, 50, () => {
          const o = placed(out, 0.18);
          [233, 294].forEach((f) => tone(o, { type: "sawtooth", f0: f, dur: 1.4, vol: 0.03, attack: 0.3, filter: { freq: 700 } }));
        }),
        every(14, 30, () => hiss(placed(out, 0.3), { dur: 0.4, vol: 0.02, type: "bandpass", freq: 2200, q: 2 }))];
    },
    // Le plateau : les thèmes du jeu et la rumeur du public.
    plateau: (out, channels) => {
      const murmur = loop(out, { type: "bandpass", freq: 480, q: 0.6, vol: 0.045 });
      return [themes(channels?.music ?? out), murmur, lfo(murmur.gain.gain, 0.15, 0.02)];
    },
    // Kafville : le vent tranquille et quelques oiseaux.
    // La place de Kafville : le vent, les oiseaux. À Noël (kafvilleNoel), le carillon du marché, les grelots, les cloches
    // et la neige sous les pas ; les oiseaux se font rares (quelques rouges-gorges).
    kafville: (out, channels) => {
      const wind = loop(out, { type: "bandpass", freq: 450, q: 0.5, vol: 0.08 });
      if (!window.WorldMaps?.desktop) return [wind, lfo(wind.filter.frequency, 0.06, 140), every(2.5, 6, () => { if (!isNoel() || Math.random() < 0.15) birdSong(out, 0.6); }), kafvilleNoel(out)];
      const pond = loop(out, { brown: false, type: "bandpass", freq: 980, q: 1.2, vol: 0.009 });
      return [wind, pond, lfo(wind.filter.frequency, 0.06, 140), lfo(pond.gain.gain, 0.11, 0.004),
        every(2.5, 6, () => { if (!isNoel() || Math.random() < 0.15) birdSong(out, 0.6); }),
        every(12, 25, () => SFX.plop(placed(out, 0.11))), kafvilleNoel(out, channels?.music)];
    },
    // Le studio Immigré : le ronron des machines et de la clim, le frigo qui se relance, un relais qui
    // claque dans un rack, le métronome oublié dans la cabine.
    studio: (out) => {
      const hum = loop(out, { freq: 130, vol: 0.07 });
      const air = loop(out, { type: "bandpass", freq: 950, q: 0.5, vol: 0.014 });
      return [hum, air, lfo(air.gain.gain, 0.07, 0.006),
        every(16, 34, () => tone(placed(out, 0.6), { type: "square", f0: 58, f1: 61, dur: 2.6, vol: 0.018, attack: 0.5, filter: { freq: 180 } })),
        every(7, 18, () => hiss(placed(out, 0.5), { dur: 0.025, vol: 0.05, type: "highpass", freq: 2600 })),
        every(24, 50, () => {
          const o = placed(out, 0.25);
          for (let i = 0; i < 4; i += 1) tone(o, { f0: i ? 1500 : 2000, t0: i * 0.5, dur: 0.03, vol: 0.05 });
        })];
    },
    // Le Kafé Chez Kaf : la salle qui papote, les tasses et les cuillères, la machine qui siffle,
    // et le disque de la platine (kafeDeck).
    kafe: (bus, channels) => {
      const out = audio.createGain();
      out.gain.value = 1.3;
      out.connect(bus);
      // Pas de souffle continu (le ventilateur grondait comme un vent sourd) : la salle vit de ses bruits à elle.
      return [kafeDeck(channels?.music ?? out),
        every(3, 8, lively(() => SFX.chatter(placed(out, 0.35), Math.random() < 0.3 ? 2 : 1))),
        every(4, 10, lively(() => SFX.clink(placed(out, 0.18)))),
        every(6, 14, () => {
          const o = placed(out, 0.3);
          for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i += 1) tone(o, { f0: 3400 + Math.random() * 900, t0: i * 0.11, dur: 0.12, vol: 0.02 });
        }),
        every(20, 40, () => SFX.steam(placed(out, 0.25)))];
    },
    // Le chalet : le feu qui crépite sans cesse, les couverts, les voix basses autour de la fondue, le vent dehors,
    // une bûche qui craque. La nuit, il ne reste que le feu et le vent.
    chalet: (bus, channels) => {
      const out = audio.createGain();
      out.gain.value = 1.1;
      out.connect(bus);
      const room = loop(out, { type: "bandpass", freq: 430, q: 0.7, vol: 0.035 });
      const fire = loop(out, { type: "lowpass", freq: 260, vol: 0.05 });
      const wind = loop(out, { type: "bandpass", freq: 320, q: 0.8, vol: 0.025 });
      return [room, fire, wind, lfo(fire.gain.gain, 0.6, 0.015), lfo(wind.filter.frequency, 0.06, 90), lfo(wind.gain.gain, 0.04, 0.015), hush(room, 0.035),
        every(0.3, 1.1, () => SFX.crackle(placed(out, 0.3))),
        every(7, 16, () => SFX.thunk(placed(out, 0.08))),
        every(3, 8, lively(() => SFX.chatter(placed(out, 0.22), 1))),
        every(4, 10, lively(() => SFX.clink(placed(out, 0.14)))),
        every(12, 26, () => hiss(placed(out, 0.35), { dur: 2.6, vol: 0.03, type: "bandpass", freq: 600, f1: 1100, q: 1.5, attack: 1 })),
        chaletPhono(channels?.music ?? out), chaletSong(channels?.music ?? out)];
    },
  };

  // ---------- La platine du Kafé Chez Kaf ----------
  // Le disque posé (maps/kafe.js le choisit, setRecord) : un jazz contrebasse et balais, une bossa, un lo-fi
  // feutré, puis le silence (le bras tourne dans le sillon de fin). Joué mesure après mesure, avec le souffle
  // et les craquements du vinyle par-dessus.
  // Le disque posé : n (RECORDS de maps/kafe.js), depuis since (secondes de l'horloge commune).
  let kafeRecord = { n: 0, since: 0 };
  let kafeKick = null;
  // La fête de minuit du Kafé (maps/kafe.js) : son départ en ms sur l'horloge commune, ou null.
  const KAFE_PARTY = { file: "/assets/monde/kafe/fete-minuit.mp3?v=1", seconds: 172 };
  let kafeParty = null;
  let kafePartyKick = null;
  function setKafeParty(at) {
    kafeParty = Number.isFinite(at) ? at : null;
    kafePartyKick?.();
  }
  const DISCS = [
    // Jazz : ii-V-I-VI en fa, une ligne de basse qui marche, la ride en swing, le piano en Charleston.
    {
      bpm: 96,
      chords: [[43, [58, 62, 65, 69], 3], [48, [58, 62, 64, 69], 4], [41, [57, 60, 64, 67], 4], [50, [54, 60, 64, 69], 4]],
      melody: [[[0, 72, 1], [1.66, 74, 0.34], [2, 77, 1.5]], [[0.66, 76, 0.34], [1, 74, 1], [2, 72, 2]], [[0, 69, 1.5], [2, 72, 0.66], [2.66, 74, 1.34]], [[0, 72, 3]],
        [[0, 77, 0.66], [0.66, 79, 0.34], [1, 81, 2]], [[0, 79, 1], [1, 77, 1], [2, 74, 2]], [[0, 76, 1], [1.66, 72, 2.34]], []],
      bar(o, bar, beat) {
        const [root, chord, third] = this.chords[bar % 4];
        const next = this.chords[(bar + 1) % 4][0];
        [root, root + third, root + 7, next + (bar % 2 ? 1 : -1)].forEach((m, b) => tone(o, { type: "triangle", f0: midi(m + 12), t0: b * beat, dur: beat * 0.9, vol: 0.075, attack: 0.01, filter: { freq: 650 } }));
        for (const b of [0, 1, 1.66, 2, 3, 3.66]) hiss(o, { t0: b * beat, dur: 0.18, vol: b % 1 ? 0.012 : 0.02, type: "highpass", freq: 6500, attack: 0.002 });
        for (const b of [0, 1.5]) chord.forEach((m) => tone(o, { type: "triangle", f0: midi(m), t0: b * beat + 0.02, dur: beat * 0.45, vol: 0.013, attack: 0.006, filter: { freq: 1600 } }));
        for (const [b, m, d] of this.melody[bar % 8]) tone(o, { f0: midi(m), t0: b * beat, dur: d * beat * 0.92, vol: 0.032, attack: 0.03 });
      },
    },
    // Bossa : la basse fondamentale-quinte, la guitare qui syncope, le cercle de baguette sur le bord, le shaker.
    {
      bpm: 120,
      chords: [[45, [55, 60, 64, 67]], [50, [54, 60, 64, 69]], [43, [54, 59, 62, 67]], [40, [56, 59, 62, 65]]],
      melody: [[[0, 76, 1.5], [1.5, 74, 0.5], [2, 72, 2]], [[0.5, 74, 1], [1.5, 72, 0.5], [2, 69, 2]], [[0, 71, 1], [1, 74, 1], [2, 79, 2]], [[0, 76, 4]]],
      bar(o, bar, beat) {
        const [root, chord] = this.chords[Math.floor(bar / 2) % 4];
        for (const [b, m, d] of [[0, root, 1.4], [1.5, root + 7, 0.45], [2, root, 1.4], [3.5, root + 7, 0.45]]) tone(o, { f0: midi(m + 12), t0: b * beat, dur: d * beat, vol: 0.08, attack: 0.01, filter: { freq: 500 } });
        for (const b of bar % 2 ? [0.5, 1, 2, 2.75, 3.5] : [0, 0.75, 1.5, 2.5, 3]) chord.forEach((m) => tone(o, { type: "triangle", f0: midi(m), t0: b * beat + 0.01, dur: beat * 0.32, vol: 0.011, attack: 0.004, filter: { freq: 2200 } }));
        for (const b of [0, 0.75, 1.5, 2.5, 3]) hiss(o, { t0: b * beat, dur: 0.03, vol: 0.035, freq: 2100, q: 4, attack: 0.002 });
        for (let b = 0; b < 4; b += 0.5) hiss(o, { t0: b * beat, dur: 0.06, vol: b % 1 ? 0.013 : 0.007, type: "highpass", freq: 6000, attack: 0.01 });
        if (bar % 2 === 0) for (const [b, m, d] of this.melody[(bar / 2) % 4]) tone(o, { f0: midi(m), t0: b * beat, dur: d * beat * 0.9, vol: 0.03, attack: 0.03 });
      },
    },
    // Lo-fi : des accords feutrés qui traînent, une basse ronde, la grosse caisse et la caisse claire au ralenti.
    {
      bpm: 74,
      chords: [[41, [52, 57, 60, 64]], [40, [52, 55, 59, 62]], [38, [53, 57, 60, 64]], [36, [52, 55, 59, 62]]],
      bar(o, bar, beat) {
        const [root, chord] = this.chords[bar % 4];
        chord.forEach((m, i) => tone(o, { type: "triangle", f0: midi(m), t0: i * 0.03, dur: beat * 3.8, vol: 0.013, attack: 0.25, filter: { freq: 900 } }));
        for (const [b, d] of [[0, 1.8], [2.5, 1.2]]) tone(o, { f0: midi(root + 12), t0: b * beat, dur: d * beat, vol: 0.085, attack: 0.02, filter: { freq: 380 } });
        for (const b of bar % 2 ? [0, 1.75, 2.5] : [0, 2.5]) tone(o, { f0: 120, f1: 45, t0: b * beat, dur: 0.28, vol: 0.12, attack: 0.002 });
        for (const b of [1, 3]) hiss(o, { t0: b * beat, dur: 0.13, vol: 0.05, freq: 1400, q: 0.8, attack: 0.003 });
        for (let b = 0; b < 4; b += 0.5) hiss(o, { t0: (b + (b % 1 ? 0.08 : 0)) * beat, dur: 0.035, vol: 0.011, type: "highpass", freq: 7000, attack: 0.002 });
        if (bar % 4 === 3) [0, 0.5, 1.5].forEach((b, i) => tone(o, { f0: midi(chord[(i + bar) % 4] + 12), t0: b * beat, dur: beat * 0.9, vol: 0.022, attack: 0.01 }));
      },
    },
    // Le silence : le bras tourne dans le sillon de fin, un petit choc à chaque tour.
    {
      bpm: 33,
      beats: 1,
      bar(o) { tone(o, { f0: 75, f1: 60, dur: 0.07, vol: 0.05, attack: 0.002 }); hiss(o, { dur: 0.04, vol: 0.02, type: "lowpass", freq: 900, brown: true }); },
    },
  ];
  // Quatre autres disques (après le silence, qui garde son numéro) : une bossa du matin, un lo-fi sous la pluie,
  // une rêverie de boîte à musique et un jazz lent de fin de nuit.
  DISCS.push(
    // Bossa du matin : la même danse que la bossa, en majeur, plus claire et plus vive.
    {
      ...DISCS[1],
      bpm: 112,
      chords: [[48, [55, 59, 64, 67]], [45, [55, 60, 64, 67]], [50, [53, 57, 60, 65]], [43, [53, 59, 62, 65]]],
      melody: [[[0, 79, 1], [1, 83, 1.5], [2.5, 81, 1.5]], [[0, 84, 1.5], [1.5, 81, 0.5], [2, 79, 2]], [[0.5, 77, 1], [1.5, 81, 1], [2.5, 84, 1.5]], [[0, 83, 2], [2, 79, 2]]],
    },
    // Lo-fi sous la pluie : le lo-fi feutré, avec l'eau qui tombe en continu.
    {
      ...DISCS[2],
      bpm: 68,
      chords: [[45, [52, 55, 59, 64]], [41, [53, 57, 60, 64]], [48, [52, 55, 60, 64]], [43, [50, 55, 59, 62]]],
      bar(o, bar, beat) {
        DISCS[2].bar.call(this, o, bar, beat);
        hiss(o, { dur: beat * 4, vol: 0.022, type: "highpass", freq: 3800, attack: 0.4 });
        for (let i = 0; i < 6; i += 1) hiss(o, { t0: Math.random() * beat * 4, dur: 0.03, vol: 0.018, type: "highpass", freq: 5000 + Math.random() * 2500, attack: 0.002 });
      },
    },
    // Rêverie : des nappes qui flottent, une boîte à musique dans l'aigu, presque pas de basse, aucun tambour.
    {
      bpm: 60,
      chords: [[41, [57, 60, 64, 69]], [40, [55, 59, 64, 67]], [38, [57, 62, 65, 69]], [36, [55, 59, 64, 71]]],
      bar(o, bar, beat) {
        const [root, chord] = this.chords[bar % 4];
        chord.forEach((m, i) => tone(o, { type: "triangle", f0: midi(m), t0: i * 0.12, dur: beat * 4.4, vol: 0.012, attack: 1.1, filter: { freq: 1100 } }));
        tone(o, { f0: midi(root + 12), dur: beat * 3.6, vol: 0.06, attack: 0.3, filter: { freq: 320 } });
        const notes = [...chord, chord[1] + 12, chord[2] + 12];
        [0, 0.5, 1.5, 2, 3, 3.5].forEach((b, i) => {
          if ((bar * 3 + i) % 4 === 3) return;
          tone(o, { f0: midi(notes[(i * 2 + bar) % notes.length] + 12), t0: b * beat, dur: beat * 1.4, vol: 0.022, attack: 0.004, filter: { freq: 3200 } });
        });
      },
    },
    // Nuit bleue : un jazz de fin de nuit, la basse lente, les balais à peine posés, quelques notes de piano.
    {
      bpm: 62,
      chords: [[38, [53, 57, 60, 64]], [43, [53, 57, 59, 64]], [36, [55, 59, 62, 64]], [45, [55, 60, 64, 67]]],
      melody: [[[0, 72, 2], [2.5, 69, 1.5]], [[0.5, 71, 1.5], [2, 67, 2]], [[0, 71, 1], [1, 74, 3]], [[1, 72, 1], [2, 69, 2]]],
      bar(o, bar, beat) {
        const [root, chord] = this.chords[bar % 4];
        const next = this.chords[(bar + 1) % 4][0];
        [root, root + 4, root + 7, next + 1].forEach((m, b) => tone(o, { type: "triangle", f0: midi(m + 12), t0: b * beat, dur: beat * 0.95, vol: 0.07, attack: 0.012, filter: { freq: 520 } }));
        for (let b = 0; b < 4; b += 1) hiss(o, { t0: b * beat, dur: 0.5, vol: 0.01, type: "highpass", freq: 6500, attack: 0.08 });
        for (const b of [0, 2.5]) chord.forEach((m) => tone(o, { type: "triangle", f0: midi(m), t0: b * beat + 0.02, dur: beat * 1.3, vol: 0.014, attack: 0.01, filter: { freq: 1500 } }));
        for (const [b, m, d] of this.melody[bar % 4]) tone(o, { f0: midi(m), t0: b * beat, dur: d * beat * 0.9, vol: 0.03, attack: 0.04 });
      },
    },
  );
  function kafeDeck(out) {
    const speaker = audio.createBiquadFilter();
    speaker.type = "lowpass";
    speaker.frequency.value = 4200;
    const gain = audio.createGain();
    gain.gain.value = 0.85;
    speaker.connect(gain);
    gain.connect(out);
    const surface = loop(gain, { brown: false, type: "highpass", freq: 5200, vol: 0.005 });
    // Un disque qui est un vrai morceau (file) : le lo-fi du Kafé. Les basses arrondies, les aigus coupés, la salle autour
    // (une petite réverbération).
    const warm = audio.createBiquadFilter();
    warm.type = "lowshelf";
    warm.frequency.value = 220;
    warm.gain.value = 4;
    const muffle = audio.createBiquadFilter();
    muffle.type = "lowpass";
    muffle.frequency.value = 2600;
    muffle.Q.value = 0.4;
    const room = audio.createConvolver();
    room.buffer = roomImpulse(2.2);
    const wet = audio.createGain();
    wet.gain.value = 0.22;
    warm.connect(muffle);
    muffle.connect(speaker);
    muffle.connect(room);
    room.connect(wet);
    wet.connect(speaker);
    // Tout le Kafé entend le même disque à la même mesure : elles se comptent depuis que le disque est posé (since),
    // sur l'horloge commune. Un vrai morceau (file) part de ce moment-là, une fois. Le disque à l'instant s vient de
    // la carte elle-même (maps/kafe.js, record) : il change à l'heure même onglet caché, quand la carte ne se dessine plus.
    let feast = null;
    let lane = null;
    let laneKey = "";
    let spin = null;
    let bars = null;
    const recordOf = (s) => window.WorldMaps?.kafe?.record?.(s) || kafeRecord;
    const recordKey = (s = sharedNow() / 1000) => { const { n, since } = recordOf(s); return `${n}@${since}`; };
    const cut = () => {
      dropLane(lane);
      lane = null;
      laneKey = "";
      spin?.stop();
      spin = null;
    };
    const place = (s) => {
      if (feast) return null;
      const { n, since } = recordOf(s);
      const style = DISCS[n] || DISCS[3];
      const record = `${n}@${since}`;
      // Un vrai morceau passe une fois (maps/kafe.js passe ensuite au disque suivant).
      if (style.file) return { key: record, record, start: since, length: discLength(n), style, since };
      const length = (style.beats || 4) * 60 / style.bpm;
      const bar = Math.max(0, Math.floor((s - since) / length));
      return { key: `${record}#${bar}`, record, start: since + bar * length, length, style, since, bar };
    };
    bars = clockBars(place, (spot, lead) => {
      const { style } = spot;
      if (laneKey !== spot.record) {
        cut();
        lane = laneOf(style.file ? warm : speaker);
        laneKey = spot.record;
      }
      if (style.file) {
        const rate = style.rate || 1;
        spin = clip(lane, style.file, { vol: 0.75, fade: 0.6, rate, offset: (length, ahead) => (sharedNow() / 1000 + ahead - spot.since) * rate });
        return;
      }
      shifted(lead, () => style.bar(lane, spot.bar, 60 / style.bpm));
    }, "kafe");
    // Le disque a changé (ou la fête l'a remplacé) : l'ancien se tait tout de suite, le nouveau part à sa mesure.
    const kick = () => {
      const want = feast || held ? "" : recordKey();
      if (laneKey !== want) {
        cut();
        bars.reset();
      }
      bars.kick();
    };
    // La fête de minuit (setKafeParty) : le vrai morceau à la place du disque, calé sur l'horloge commune (qui entre
    // en cours de route le prend là où il en est). Fini, le disque reprend.
    const party = () => {
      if (held) return;
      const at = kafeParty;
      if (at === null || sharedNow() - at > KAFE_PARTY.seconds * 1000) {
        if (feast) {
          feast.handle.stop();
          feast = null;
          kick();
        }
        return;
      }
      if (feast?.at === at) return;
      feast?.handle.stop();
      cut();
      const handle = clip(out, KAFE_PARTY.file, { vol: 0.85, fade: 0.3, offset: (length, ahead) => (sharedNow() - at) / 1000 + ahead, onEnd: () => { if (feast?.handle === handle) { feast = null; if (kafeParty === at) kafeParty = null; kick(); } } });
      feast = { at, handle };
    };
    const wake = () => { party(); kick(); };
    kafePartyKick = party;
    kafeKick = kick;
    heldKicks.add(wake);
    wake();
    const crackle = every(0.2, 1.1, () => hiss(gain, { dur: 0.008 + Math.random() * 0.014, vol: 0.012 + Math.random() * 0.025, type: "highpass", freq: 1800 + Math.random() * 3200, attack: 0.001 }));
    return {
      stop: () => {
        bars.stop();
        heldKicks.delete(wake);
        if (kafeKick === kick) kafeKick = null;
        if (kafePartyKick === party) kafePartyKick = null;
        feast?.handle.stop();
        feast = null;
        cut();
        surface.stop();
        crackle.stop();
        gain.gain.setTargetAtTime(0, now(), 0.2);
      },
    };
  }
  // Le piano du saloon : de vrais airs de l'Ouest, du domaine public (Oh! Susanna, Camptown Races, Clementine), comme sur
  // un piano droit mal accordé : main gauche en pompe (basse, puis accord), mélodie doublée à l'octave, trois cordes par
  // note. melody : [note, durée en temps], 0 pour un silence ; chords : un accord par mesure. -1 : le pianiste dort.
  const KEYS = { G: [43, [59, 62, 67]], C: [48, [60, 64, 67]], D: [50, [60, 62, 66]] };
  const SUSANNA_A = [[71, 0.5], [74, 0.5], [74, 0.75], [76, 0.25], [74, 0.5], [71, 0.5], [67, 0.75], [69, 0.25]];
  const CAMPTOWN_A = [[74, 0.5], [74, 0.5], [71, 0.5], [74, 0.5], [76, 0.5], [74, 0.5], [71, 1]];
  const RAGS = [
    { bpm: 116, beats: 2, chords: "G G G G D G G D G C C G D G G D G".split(" "), melody: [
      [0, 1], [67, 0.5], [69, 0.5],
      ...SUSANNA_A, [71, 0.5], [71, 0.5], [69, 0.5], [67, 0.5], [69, 1], [67, 0.5], [69, 0.5],
      ...SUSANNA_A, [71, 0.5], [71, 0.5], [69, 0.5], [69, 0.5], [67, 2],
      [72, 1], [72, 1], [76, 0.5], [76, 1.5], [74, 0.5], [74, 0.5], [71, 0.5], [67, 0.5], [69, 1.5], [67, 0.25], [69, 0.25],
      ...SUSANNA_A, [71, 0.5], [71, 0.5], [69, 0.5], [69, 0.5], [67, 2],
    ] },
    { bpm: 132, beats: 2, chords: "G G D D G G D G G G C G G G D G".split(" "), melody: [
      ...CAMPTOWN_A, [71, 0.5], [69, 1.5], [71, 0.5], [69, 1.5],
      ...CAMPTOWN_A, [69, 0.5], [69, 0.5], [71, 0.5], [69, 0.5], [67, 1.5], [0, 0.5],
      [67, 0.75], [67, 0.25], [71, 0.5], [74, 0.5], [79, 2], [76, 0.75], [76, 0.25], [79, 0.5], [76, 0.5], [74, 1.5], [71, 0.5],
      [74, 0.5], [74, 0.5], [71, 0.25], [71, 0.25], [74, 0.25], [74, 0.25], [76, 0.5], [74, 0.5], [71, 0.5], [71, 0.25], [71, 0.25],
      [69, 0.5], [69, 0.5], [71, 0.5], [69, 0.5], [67, 2],
    ] },
    { bpm: 138, beats: 3, chords: "G G G G D D G D G".split(" "), melody: [
      [0, 2], [67, 0.75], [67, 0.25],
      [67, 1], [62, 1], [71, 0.75], [71, 0.25], [71, 1], [67, 1], [67, 0.75], [71, 0.25],
      [74, 1.5], [74, 0.5], [72, 0.5], [71, 0.5], [69, 2], [69, 0.75], [71, 0.25],
      [72, 1], [72, 1], [71, 0.75], [69, 0.25], [71, 1], [67, 1], [67, 0.75], [71, 0.25],
      [69, 1], [62, 1], [66, 0.75], [69, 0.25], [67, 3],
    ] },
  ];
  // La mélodie, rangée par mesure.
  for (const rag of RAGS) {
    rag.bars = rag.chords.map(() => []);
    let at = 0;
    for (const [m, d] of rag.melody) {
      if (m) rag.bars[Math.floor(at / rag.beats + 1e-6)]?.push([at % rag.beats, m, d]);
      at += d;
    }
  }
  // Le piano suit l'horloge commune : tout le monde en est au même air, à la même mesure, quel que soit le moment où il entre.
  // Depuis le dernier air demandé (n, à l'heure at), chaque air passe PIANO_REPEATS fois, puis le suivant, et ainsi de suite.
  const PIANO_REPEATS = 4;
  const ragLength = (rag) => rag.chords.length * rag.beats * 60 / rag.bpm;
  const pianoRound = RAGS.reduce((sum, rag) => sum + ragLength(rag) * PIANO_REPEATS, 0);
  let saloonTune = { n: 0, at: 0 };
  let saloonKick = null;
  function pianoPlace(seconds) {
    let left = (((seconds - saloonTune.at) % pianoRound) + pianoRound) % pianoRound;
    for (let i = 0; i < RAGS.length; i += 1) {
      const tune = (saloonTune.n + i) % RAGS.length;
      const rag = RAGS[tune];
      const whole = ragLength(rag) * PIANO_REPEATS;
      if (left < whole || i === RAGS.length - 1) {
        const length = rag.beats * 60 / rag.bpm;
        const bar = Math.floor(left / length);
        return { tune, rag, bar, length, start: seconds - (left - bar * length) };
      }
      left -= whole;
    }
    return null;
  }
  function pianoNote(o, m, t0, dur, vol) {
    tone(o, { type: "triangle", f0: midi(m), t0, dur, vol, attack: 0.003, filter: { freq: 3000 } });
    tone(o, { type: "triangle", f0: midi(m) * 1.005, t0, dur, vol: vol * 0.7, attack: 0.003, filter: { freq: 2600 } });
    tone(o, { type: "square", f0: midi(m) * 0.996, t0, dur: dur * 0.5, vol: vol * 0.16, attack: 0.002, filter: { freq: 2200 } });
  }
  // Le clavier du Studio partage le timbre du saloon, avec sa propre polyphonie. Le bruitage « key » reste sous les pieds.
  let studioVoices = 0;
  function studioPiano(m, x, y) {
    if (!audio || audio.state !== "running" || silent() || scene3D || studioVoices >= 32) return;
    const distance = Math.hypot(x - listener.x, y - listener.y);
    const p = voice(x, clamp(1 - distance / 1300, .24, 1) ** .8, desktopSound() ? instrumentBus : sfxBus);
    const duration = m < 60 ? 0.82 : 0.67;
    studioVoices += 1;
    pianoNote(p.input, m, 0, duration, 0.068);
    setTimeout(() => { studioVoices -= 1; p.dispose(); }, (duration + .1) * 1000);
  }
  function saloonPiano(out) {
    const lid = audio.createBiquadFilter();
    lid.type = "lowpass";
    lid.frequency.value = 3400;
    const gain = audio.createGain();
    gain.gain.value = 0.9;
    lid.connect(gain);
    gain.connect(out);
    const AHEAD = 0.2; // chaque mesure est programmée un peu à l'avance, pour tomber juste
    let played = "";
    let alive = true;
    let timer = 0;
    const play = () => {
      if (!alive) return;
      clearTimeout(timer);
      if (!saloonTune) return;
      const seconds = sharedNow() / 1000;
      const place = pianoPlace(seconds + AHEAD);
      const { tune, rag, bar, length, start } = place;
      const beat = 60 / rag.bpm;
      const key = `${tune}-${bar}`; // l'heure exacte que renvoie le lieu ne fait pas rejouer la mesure
      if (audio.state === "running" && key !== played) {
        played = key;
        const n = bar % rag.chords.length;
        const [root, chord] = KEYS[rag.chords[n]];
        // En arrivant au milieu d'une mesure, on n'en joue que la fin : ce qui devait déjà sonner ne se rattrape pas.
        const note = (m, b, dur, vol) => {
          const t0 = start + b * beat - seconds;
          if (t0 > -0.06) pianoNote(lid, m, Math.max(0, t0), dur, vol);
        };
        // La pompe : basse (la fondamentale, puis la quinte une mesure sur deux), puis l'accord sur les autres temps.
        note(root - (bar % 2 ? 7 : 0), 0, beat * 0.85, 0.055);
        for (let b = 1; b < rag.beats; b += 1) chord.forEach((m) => note(m, b, beat * 0.4, 0.016));
        for (const [b, m, d] of rag.bars[n]) {
          const at = b + Math.random() * 0.01 / beat;
          note(m + 12, at, Math.max(d * beat, 0.22), 0.05);
          note(m, at, Math.max(d * beat, 0.22), 0.022);
        }
      }
      timer = setTimeout(play, Math.max(0.02, start + length - AHEAD - seconds) * 1000);
    };
    play();
    saloonKick = play;
    return {
      stop: () => {
        alive = false;
        clearTimeout(timer);
        if (saloonKick === play) saloonKick = null;
        gain.gain.setTargetAtTime(0, now(), 0.2);
      },
    };
  }
  // setPiano(n, at) : l'air n, demandé à l'heure at de l'horloge commune. setPiano(-1) : le pianiste dort.
  function setPiano(n, at = 0) {
    if (n === saloonTune?.n && at === saloonTune?.at) return;
    if (n < 0 && !saloonTune) return;
    saloonTune = n < 0 ? null : { n, at };
    saloonKick?.();
  }
  // L'air qui passe en ce moment, à l'heure de l'horloge commune.
  const pianoTune = (seconds) => (saloonTune ? pianoPlace(seconds).tune : -1);
  // Dernière note de la phrase en cours, sur la même partition que le pianiste.
  function pianoFinale(seconds) {
    if (!saloonTune) return null;
    const { rag, bar, length, start } = pianoPlace(seconds);
    const lastBar = rag.bars.length - 1;
    const lastNote = rag.bars[lastBar].at(-1)?.[0] ?? 0;
    const lastBarAt = start + (lastBar - bar % rag.bars.length) * length;
    return { at: lastBarAt + lastNote * 60 / rag.bpm, end: lastBarAt + length };
  }

  /* Le piano du saloon d'Armadillo 3D. La 3D décide de tout (3d/pianistes.js) : qui joue, quel air, à quelle heure il a commencé, et elle envoie la
     partition elle-même, note à note, jouée à sa façon (l'habituel tape tout, le professeur nuance) ; les mains du pianiste frappent ces mêmes notes.
     Ici on la joue telle quelle, à l'heure dite, sur un piano droit un peu désaccordé : deux cordes par note, un rien l'une de l'autre, le son clair au
     coup de marteau qui s'assourdit en tenant ; l'étouffoir à la fin de la note (la pédale, c'est la partition qui la fait, en tenant les notes).
     Puis l'étouffé de la distance (les battants, les murs) et le volume, d'après la place du perso, que la 3D calcule aussi.
     ctx : le contexte (celui du Kafmonde, ou un OfflineAudioContext pour les essais) ; quand(ms) : l'heure du contexte pour une heure de la 3D. */
  const ondesPiano = new WeakMap();
  function ondePiano(ctx) {
    let o = ondesPiano.get(ctx);
    if (!o) {
      // Les harmoniques d'une corde frappée : fortes d'abord, puis vite plus faibles, avec un creux là où frappe le marteau (vers la septième).
      const n = 24, re = new Float32Array(n), im = new Float32Array(n);
      for (let h = 1; h < n; h += 1) im[h] = (1 / h ** 1.25) * Math.abs(Math.sin((h * Math.PI) / 7.3)) ** 0.6;
      o = ctx.createPeriodicWave(re, im);
      ondesPiano.set(ctx, o);
    }
    return o;
  }
  function cordesDuPiano(ctx, out, t0, m, d, v, brillance, vivantes) {
    const f = 440 * 2 ** ((m - 69) / 12);
    // Le désaccord : chaque note a le sien, toujours le même (de 3 à 10 cents entre ses deux cordes), et sa justesse à elle, à peine fausse.
    const ecartC = 3 + ((m * 37) % 8), juste = ((m * 53) % 7) - 3;
    const tenue = Math.max(0.5, 3.2 - (m - 36) * 0.045);
    const crete = 0.1 * Math.max(0.05, v) ** 1.5;
    const corps = ctx.createGain(), etouffoir = ctx.createGain(), filtre = ctx.createBiquadFilter();
    filtre.type = "lowpass";
    filtre.Q.value = 0.4;
    filtre.frequency.setValueAtTime(Math.min(15000, f * (3 + 10 * v * brillance)), t0);
    filtre.frequency.setTargetAtTime(Math.min(7000, f * 2.4), t0 + 0.005, 0.18 + 0.2 * brillance);
    corps.gain.setValueAtTime(0, t0);
    corps.gain.linearRampToValueAtTime(crete, t0 + 0.004);
    corps.gain.setTargetAtTime(crete * 0.4, t0 + 0.004, 0.07);
    corps.gain.setTargetAtTime(0, t0 + 0.09, tenue / 5);
    const fin = t0 + Math.max(0.07, d);
    etouffoir.gain.setValueAtTime(1, fin);
    etouffoir.gain.setTargetAtTime(0, fin, 0.045 + 0.04 * (m < 48 ? 1 : 0));
    filtre.connect(corps);
    corps.connect(etouffoir);
    etouffoir.connect(out);
    const onde = ondePiano(ctx), oscs = [];
    for (const c of [juste - ecartC / 2, juste + ecartC / 2]) {
      const o = ctx.createOscillator();
      o.setPeriodicWave(onde);
      o.frequency.value = f;
      o.detune.value = c;
      o.connect(filtre);
      o.start(t0);
      o.stop(fin + 0.35);
      oscs.push(o);
    }
    vivantes?.push({ t0, fin: fin + 0.35, oscs, etouffoir });
  }
  function moteurPiano3D(ctx, sortie, { quand, airs = new Map() }) {
    // Les notes → l'étouffé de la distance → le volume → la sortie.
    const mur = ctx.createBiquadFilter();
    mur.type = "lowpass";
    mur.frequency.value = 9000;
    mur.Q.value = 0.5;
    const volume = ctx.createGain();
    volume.gain.value = 0;
    mur.connect(volume);
    volume.connect(sortie);
    // Ce qui est joué : [id, at, fin] (ms ; fin 0 : en boucle). Pour chaque air, jusqu'où ses notes sont programmées, et celles qui sonnent ou vont sonner.
    let jeu = [], qui = 0, brillance = 0.5;
    const suivis = new Map();
    const AVANCE = 0.3;
    function couper(cle, t) {
      const s = suivis.get(cle);
      if (!s) return;
      for (const n of s.vivantes) {
        if (n.fin < t) continue;
        if (n.t0 > t) for (const o of n.oscs) { try { o.stop(t); } catch {} }
        else n.etouffoir.gain.setTargetAtTime(0, t, 0.06);
      }
      suivis.delete(cle);
    }
    // Programmer les notes de [de, jusqua] (heure du contexte) : chaque tour de l'air, chaque note dans la fenêtre.
    function programmer(de, jusqua) {
      if (!qui) return;
      for (const [id, at, fin] of jeu) {
        const a = airs.get(id);
        if (!a) continue;
        const cle = `${id}@${at}`;
        let s = suivis.get(cle);
        if (!s) { s = { jusqua: de, vivantes: [] }; suivis.set(cle, s); }
        const t0 = quand(at), tFin = fin ? quand(fin) : Infinity, l = a.l, n = a.n;
        const debut = Math.max(s.jusqua, de, t0), finF = Math.min(jusqua, tFin);
        if (finF <= debut) { s.jusqua = Math.max(s.jusqua, jusqua); continue; }
        for (let k = Math.max(0, Math.floor((debut - t0) / l)); t0 + k * l < finF; k += 1) {
          const base = t0 + k * l;
          for (let i = 0; i < n.length; i += 5) {
            const t = base + n[i];
            if (t < debut || t >= finF) continue;
            cordesDuPiano(ctx, mur, t, n[i + 1], Math.min(n[i + 2], tFin - t), n[i + 3], brillance, s.vivantes);
          }
        }
        s.jusqua = finF;
        s.vivantes = s.vivantes.filter((x) => x.fin > de);
      }
    }
    return {
      airs,
      programmer,
      // L'état reçu de la 3D (pianistes.js, messagePiano) et l'écoute : k (0 à 1), f (Hz).
      recevoir(pi, maintenant = ctx.currentTime) {
        if (pi.airs) for (const [id, a] of Object.entries(pi.airs)) airs.set(id, a);
        const cles = new Set((pi.qui ? pi.jeu : []).map(([id, at]) => `${id}@${at}`));
        for (const cle of [...suivis.keys()]) if (!cles.has(cle)) couper(cle, maintenant);
        qui = pi.qui;
        jeu = pi.qui ? pi.jeu : [];
        brillance = 0.45 + 0.4 * (pi.dur || 0);
        const k = Math.max(0, Math.min(1, pi.k ?? 0));
        volume.gain.setTargetAtTime(BASE_PIANO * k * k * 10 ** ((pi.vol || 0) / 20), maintenant, 0.12);
        mur.frequency.setTargetAtTime(Math.max(200, Math.min(12000, pi.f || 9000)), maintenant, 0.12);
        programmer(maintenant, maintenant + AVANCE);
      },
      taire(t = ctx.currentTime) {
        for (const cle of [...suivis.keys()]) couper(cle, t);
        volume.gain.setTargetAtTime(0, t, 0.1);
        setTimeout(() => { try { volume.disconnect(); } catch {} }, 1200);
      },
    };
  }
  // Le niveau du piano : le professeur, dans la salle, sonne comme l'ancien piano du saloon, à 1 dB près (mesuré hors ligne) ; l'habituel, lui, joue plus fort.
  const BASE_PIANO = 0.6;
  /* Pour les essais, sans rien écouter : une partition (celle de pianistes.js, interpreter) rendue dans un OfflineAudioContext, à l'écoute k, f et à la
     force vol (dB). Rend le buffer. */
  async function pianoHorsLigne(p, { duree = p.l, k = 1, f = 9000, vol = 0, dur = 0, sampleRate = 44100 } = {}) {
    const ctx = new OfflineAudioContext(1, Math.ceil((duree + 1.5) * sampleRate), sampleRate);
    const airs = new Map([[p.id, { n: p.n, l: p.l }]]);
    const moteur = moteurPiano3D(ctx, ctx.destination, { quand: (ms) => ms / 1000, airs });
    moteur.recevoir({ qui: 1, jeu: [[p.id, 0, duree * 1000]], k, f, vol, dur }, 0);
    moteur.programmer(0, duree + 0.01);
    return ctx.startRendering();
  }
  // La durée d'un disque du Kafé (maps/kafe.js les enchaîne) : le vrai morceau une fois, ou environ deux minutes et
  // demie d'un air joué, en mesures entières (le disque suivant part sur un premier temps).
  const DISC_LENGTH = 150;
  function discLength(n) {
    const style = DISCS[n];
    if (!style) return DISC_LENGTH;
    if (style.file) return style.seconds / (style.rate || 1);
    const bar = (style.beats || 4) * 60 / style.bpm;
    return Math.max(1, Math.round(DISC_LENGTH / bar)) * bar;
  }
  // Un autre disque (n, posé à l'heure since de l'horloge commune, en secondes) : l'ancien se tait, le nouveau part à la
  // mesure où il en est chez tout le monde.
  function setRecord(n, since = 0) {
    if (n === kafeRecord.n && since === kafeRecord.since) return;
    kafeRecord = { n, since };
    kafeKick?.();
  }

  // ---------- Le phonographe du chalet ----------
  // Des airs de Noël du domaine public et des airs à nous, au coin du feu, comme sortis d'un vieux pavillon de cuivre : le
  // son serré, le souffle et les craquements du disque. Comme le piano du saloon, il suit l'horloge commune : depuis le
  // dernier disque posé (n, à l'heure at), chaque air passe environ une minute (plusieurs fois s'il est court), puis le
  // suivant. setPhono(-1) : le phonographe est arrêté. melody : [note, durée en temps], 0 pour un silence. L'ordre des airs
  // est celui des disques de maps/chalet.js (RECORDS).
  const PHONO_CHORDS = {
    C: [48, [60, 64, 67]], F: [41, [60, 65, 69]], G: [43, [59, 62, 67]], D: [50, [62, 66, 69]], A: [45, [61, 64, 69]],
    Dm: [50, [62, 65, 69]], Gm: [43, [58, 62, 67]], Bb: [46, [62, 65, 70]],
    Em: [52, [59, 64, 67]], Am: [45, [60, 64, 69]], B7: [47, [59, 63, 69]], Cm: [48, [60, 63, 67]], Eb: [51, [58, 63, 67]],
  };
  const JINGLE_A = [[71, 0.5], [71, 0.5], [71, 1], [71, 0.5], [71, 0.5], [71, 1], [71, 0.5], [74, 0.5], [67, 0.75], [69, 0.25], [71, 2]];
  const JINGLE_VERSE = [
    [62, 0.5], [71, 0.5], [69, 0.5], [67, 0.5], [62, 1.5], [62, 0.25], [62, 0.25], [62, 0.5], [71, 0.5], [69, 0.5], [67, 0.5], [64, 2],
    [64, 0.5], [72, 0.5], [71, 0.5], [69, 0.5], [66, 2], [74, 0.5], [74, 0.5], [72, 0.5], [69, 0.5], [71, 2],
    [62, 0.5], [71, 0.5], [69, 0.5], [67, 0.5], [62, 2], [62, 0.5], [71, 0.5], [69, 0.5], [67, 0.5], [64, 1.5], [64, 0.5],
    [64, 0.5], [72, 0.5], [71, 0.5], [69, 0.5], [74, 0.5], [74, 0.5], [74, 0.5], [74, 0.5], [76, 0.5], [74, 0.5], [72, 0.5], [69, 0.5], [67, 2],
  ];
  const JINGLE_B = [[72, 0.5], [72, 0.5], [72, 0.75], [72, 0.25], [72, 0.5], [71, 0.5], [71, 0.5], [71, 0.25], [71, 0.25]];
  const DECK_A = [[74, 1.5], [72, 0.5], [71, 1], [69, 1], [67, 1], [69, 1], [71, 1], [67, 1], [69, 0.5], [71, 0.5], [72, 0.5], [69, 0.5], [71, 1.5], [69, 0.5], [67, 1], [66, 1], [67, 2]];
  // La polka des moufles : la partie A (en do), puis B (en fa), puis A.
  const POLKA_A_CHORDS = "C C G G G G C C C C F F C G C C".split(" ");
  const POLKA_A = [
    [67, 0.5], [64, 0.5], [67, 0.5], [72, 0.5], [71, 0.5], [69, 0.5], [67, 1], [65, 0.5], [67, 0.5], [69, 0.5], [71, 0.5], [74, 1], [71, 1],
    [65, 0.5], [62, 0.5], [65, 0.5], [71, 0.5], [69, 0.5], [67, 0.5], [65, 1], [64, 0.5], [65, 0.5], [67, 0.5], [69, 0.5], [72, 1], [67, 1],
    [67, 0.5], [64, 0.5], [67, 0.5], [72, 0.5], [76, 0.5], [74, 0.5], [72, 1], [69, 0.5], [72, 0.5], [77, 0.5], [76, 0.5], [74, 1], [72, 1],
    [76, 0.5], [74, 0.5], [72, 0.5], [69, 0.5], [67, 0.5], [71, 0.5], [74, 1], [72, 1], [67, 0.5], [64, 0.5], [60, 1], [0, 1]
  ];
  const CAROLS = [
    // Vive le vent (Jingle Bells) : le couplet, puis le refrain. La boîte à musique, les grelots du traîneau, la basse en pizzicato.
    { voice: "boite", bells: true, bpm: 160, beats: 2, chords: "G G G C C D D G G G G C C D D G G G G G C G A D G G G G C G D G".split(" "), melody: [
      ...JINGLE_VERSE,
      ...JINGLE_A, ...JINGLE_B, [71, 0.5], [69, 0.5], [69, 0.5], [71, 0.5], [69, 1], [74, 1],
      ...JINGLE_A, ...JINGLE_B, [74, 0.5], [74, 0.5], [72, 0.5], [69, 0.5], [67, 2],
    ] },
    // Douce nuit : le célesta, une nappe douce, une basse qui respire.
    { voice: "celesta", pad: true, bpm: 88, beats: 3, chords: "C C C C G G C C F F C C F F C C G G C C C G C C".split(" "), melody: [
      [67, 1.5], [69, 0.5], [67, 1], [64, 3], [67, 1.5], [69, 0.5], [67, 1], [64, 3], [74, 2], [74, 1], [71, 3], [72, 2], [72, 1], [67, 3],
      [69, 2], [69, 1], [72, 1.5], [71, 0.5], [69, 1], [67, 1.5], [69, 0.5], [67, 1], [64, 3],
      [69, 2], [69, 1], [72, 1.5], [71, 0.5], [69, 1], [67, 1.5], [69, 0.5], [67, 1], [64, 3],
      [74, 2], [74, 1], [77, 1.5], [74, 0.5], [71, 1], [72, 3], [76, 3], [72, 1.5], [67, 0.5], [64, 1], [67, 1.5], [65, 0.5], [62, 1], [60, 3], [0, 3],
    ] },
    // Fa la la (Deck the Halls) : l'accordéon, la basse et l'accord en « oum-pa ».
    { voice: "accordeon", bpm: 126, beats: 4, chords: "G G C G G G C G D G A D G G C G".split(" "), melody: [
      ...DECK_A, ...DECK_A,
      [69, 1.5], [71, 0.5], [72, 1], [69, 1], [71, 1.5], [72, 0.5], [74, 1], [69, 1], [71, 0.5], [73, 0.5], [74, 1], [76, 0.5], [78, 0.5], [79, 1], [78, 1], [76, 1], [74, 2],
      [74, 1.5], [72, 0.5], [71, 1], [69, 1], [67, 1], [69, 1], [71, 1], [67, 1], [76, 0.5], [76, 0.5], [76, 0.5], [76, 0.5], [74, 1.5], [72, 0.5], [71, 1], [69, 1], [67, 2],
    ] },
    // La valse du coin du feu : un air à nous, au piano, la main gauche en « oum-pa-pa ».
    { voice: "piano", bpm: 104, beats: 3, chords: "F Dm Gm C F Dm Bb C F Dm Gm C Bb C F F".split(" "), melody: [
      [69, 2], [72, 1], [74, 2], [72, 1], [70, 1.5], [69, 0.5], [67, 1], [64, 2], [67, 1],
      [69, 2], [72, 1], [77, 2], [76, 1], [74, 1], [72, 1], [70, 1], [72, 3],
      [77, 2], [76, 1], [74, 2], [69, 1], [70, 1], [74, 1], [72, 1], [70, 2], [67, 1],
      [69, 1.5], [70, 0.5], [72, 1], [74, 1], [72, 1], [67, 1], [65, 3], [0, 3],
    ] },
    // Nous vous souhaitons un joyeux Noël (We Wish You a Merry Christmas) : le piano qui sautille.
    { voice: "piano", bpm: 150, beats: 3, chords: "G G C A D B7 Em D G G D C D G G D G".split(" "), melody: [
      [0, 2], [62, 1],
      [67, 1], [67, 0.5], [69, 0.5], [67, 0.5], [66, 0.5], [64, 1], [64, 1], [64, 1],
      [69, 1], [69, 0.5], [71, 0.5], [69, 0.5], [67, 0.5], [66, 1], [62, 1], [62, 1],
      [71, 1], [71, 0.5], [72, 0.5], [71, 0.5], [69, 0.5], [67, 1], [64, 1], [62, 0.5], [62, 0.5],
      [64, 1], [69, 1], [66, 1], [67, 2], [62, 1],
      [67, 1], [67, 1], [67, 1], [66, 2], [66, 1], [67, 1], [66, 1], [64, 1], [62, 2], [69, 1],
      [71, 1], [69, 1], [67, 1], [74, 1], [62, 1], [62, 0.5], [62, 0.5], [64, 1], [69, 1], [66, 1], [67, 2], [0, 1],
    ] },
    // Mon beau sapin (O Tannenbaum) : le célesta sur une nappe douce.
    { voice: "celesta", pad: true, bpm: 92, beats: 3, chords: "C C C G C C G G C C C G C".split(" "), melody: [
      [0, 2], [55, 1],
      [60, 0.75], [60, 0.25], [60, 1.5], [62, 0.5], [64, 0.75], [64, 0.25], [64, 1.5], [64, 0.5],
      [62, 0.5], [64, 0.5], [65, 1], [59, 1], [62, 1], [60, 1], [67, 1],
      [67, 0.5], [64, 0.5], [69, 1.5], [67, 0.5], [67, 0.5], [65, 0.5], [65, 1.5], [65, 0.5],
      [65, 0.5], [62, 0.5], [67, 1.5], [65, 0.5], [65, 1], [64, 1], [55, 1],
      [60, 0.75], [60, 0.25], [60, 1.5], [62, 0.5], [64, 0.75], [64, 0.25], [64, 1.5], [64, 0.5],
      [62, 0.5], [64, 0.5], [65, 1], [59, 1], [62, 1], [60, 2],
    ] },
    // God Rest Ye Merry Gentlemen : l'accordéon, en mineur, un vieux chant de veillée.
    { voice: "accordeon", bpm: 132, beats: 4, chords: "Em Em Em Em B7 Em Em Em B7 Am G Em D Em B7 Em D G B7 Em".split(" "), melody: [
      [0, 3], [64, 1],
      [64, 1], [71, 1], [71, 1], [69, 1], [67, 1], [66, 1], [64, 1], [62, 1], [64, 1], [66, 1], [67, 1], [69, 1], [71, 3], [64, 1],
      [64, 1], [71, 1], [71, 1], [69, 1], [67, 1], [66, 1], [64, 1], [62, 1], [64, 1], [66, 1], [67, 1], [69, 1], [71, 3], [71, 1],
      [72, 1], [69, 1], [71, 1], [72, 1], [74, 1], [76, 1], [71, 1], [69, 1], [67, 1], [64, 1], [66, 1], [67, 1], [69, 2], [67, 1], [69, 1],
      [71, 2], [72, 1], [71, 1], [71, 1], [69, 1], [67, 1], [66, 1], [64, 2], [67, 0.5], [66, 0.5], [64, 1], [69, 2], [67, 1], [69, 1],
      [71, 1], [72, 1], [74, 1], [76, 1], [71, 1], [69, 1], [67, 1], [66, 1], [64, 4],
    ] },
    // Le chant des clochettes (Carol of the Bells) : les cloches, quatre notes qui tournent sans fin.
    { voice: "cloches", bpm: 168, beats: 3, chords: "Gm Gm Gm Gm Gm Gm Gm Gm Eb Eb Gm Gm Cm Gm D Gm Gm Gm Gm Gm".split(" "), melody: [
      ...[0, 1, 2, 3].flatMap(() => [[70, 1], [69, 0.5], [70, 0.5], [67, 1]]),
      ...[0, 1, 2, 3].flatMap(() => [[74, 1], [72, 0.5], [74, 0.5], [70, 1]]),
      ...[0, 1, 2, 3].flatMap(() => [[82, 1], [81, 0.5], [82, 0.5], [79, 1]]),
      [79, 0.5], [79, 0.5], [79, 0.5], [77, 0.5], [75, 0.5], [74, 0.5], [72, 0.5], [72, 0.5], [72, 0.5], [70, 0.5], [69, 0.5], [67, 0.5],
      [69, 0.5], [69, 0.5], [69, 0.5], [70, 0.5], [72, 0.5], [69, 0.5], [70, 1], [69, 0.5], [70, 0.5], [67, 1],
      ...[0, 1, 2].flatMap(() => [[70, 1], [69, 0.5], [70, 0.5], [67, 1]]), [67, 3],
    ] },
    // Le premier Noël (The First Noël) : la boîte à musique, lente.
    { voice: "boite", bpm: 100, beats: 3, chords: "C C C F C F C G C C C F C F C G C".split(" "), melody: [
      [0, 2], [64, 0.5], [62, 0.5],
      [60, 1.5], [62, 0.5], [64, 0.5], [65, 0.5], [67, 2], [69, 0.5], [71, 0.5], [72, 1], [71, 1], [69, 1], [67, 2], [69, 0.5], [71, 0.5],
      [72, 1], [71, 1], [69, 1], [67, 1], [69, 1], [71, 1], [72, 1], [67, 1], [65, 1], [64, 2], [64, 0.5], [62, 0.5],
      [60, 1.5], [62, 0.5], [64, 0.5], [65, 0.5], [67, 2], [72, 0.5], [71, 0.5], [69, 2], [69, 1], [67, 2], [72, 1],
      [72, 1], [71, 1], [69, 1], [67, 1], [69, 1], [71, 1], [72, 1], [67, 1], [65, 1], [64, 3],
    ] },
    // Les anges chantent (Hark! The Herald Angels Sing) : le petit orgue de la chapelle du village.
    { voice: "orgue", bpm: 112, beats: 4, chords: "G G D G G G D D G C G C C Am D G C Am D G".split(" "), melody: [
      [62, 1], [67, 1], [67, 1.5], [66, 0.5], [67, 1], [71, 1], [71, 1], [69, 1], [74, 1], [74, 1], [74, 1.5], [72, 0.5], [71, 1], [69, 1], [71, 2],
      [62, 1], [67, 1], [67, 1.5], [66, 0.5], [67, 1], [71, 1], [71, 1], [69, 1], [74, 1], [69, 1], [69, 1.5], [66, 0.5], [66, 1], [64, 1], [62, 2],
      [74, 1], [74, 1], [74, 1], [67, 1], [72, 1], [71, 1], [71, 2], [74, 1], [74, 1], [74, 1], [67, 1], [72, 1], [71, 1], [71, 2],
      [76, 1], [76, 1], [76, 1], [74, 1], [72, 1], [71, 1], [72, 2], [69, 1], [71, 0.5], [72, 0.5], [74, 1.5], [67, 0.5], [67, 1], [69, 1], [71, 2],
      [76, 1.5], [76, 0.5], [76, 1], [74, 1], [72, 1], [71, 1], [72, 2], [69, 1], [71, 0.5], [72, 0.5], [74, 1.5], [67, 0.5], [67, 1], [69, 1], [67, 2],
    ] },
    // La berceuse du chalet : un air à nous, à la boîte à musique, pour quand il neige fort.
    { voice: "boite", bpm: 84, beats: 3, chords: "C G F C C G G C Am Em F C C F G C".split(" "), melody: [
      [64, 1], [67, 1], [72, 1], [71, 2], [67, 1], [69, 1], [65, 1], [69, 1], [67, 3],
      [64, 1], [67, 1], [72, 1], [74, 2], [72, 1], [71, 1], [67, 1], [71, 1], [72, 3],
      [76, 1], [74, 1], [72, 1], [71, 2], [69, 1], [69, 1], [72, 1], [65, 1], [67, 3],
      [64, 1], [65, 1], [67, 1], [69, 1], [71, 1], [72, 1], [74, 1.5], [71, 0.5], [67, 1], [72, 3],
    ] },
    // La polka des moufles : un air à nous, l'accordéon qui fait danser le chalet (A, B, A).
    { voice: "accordeon", bells: true, bpm: 138, beats: 2, chords: [...POLKA_A_CHORDS, ..."F F C C C C F F F F Bb Bb F C C F".split(" "), ...POLKA_A_CHORDS], melody: [
      ...POLKA_A,
      [69, 0.5], [72, 0.5], [77, 0.5], [72, 0.5], [69, 1], [65, 1], [67, 0.5], [70, 0.5], [72, 0.5], [70, 0.5], [67, 2],
      [64, 0.5], [67, 0.5], [72, 0.5], [67, 0.5], [70, 1], [69, 0.5], [67, 0.5], [65, 0.5], [69, 0.5], [72, 0.5], [77, 0.5], [76, 1], [77, 1],
      [81, 0.5], [79, 0.5], [77, 0.5], [76, 0.5], [77, 1], [72, 1], [74, 0.5], [72, 0.5], [70, 0.5], [74, 0.5], [77, 2],
      [76, 0.5], [77, 0.5], [79, 0.5], [77, 0.5], [76, 1], [74, 0.5], [72, 0.5], [69, 0.5], [72, 0.5], [67, 0.5], [64, 0.5], [65, 2],
      ...POLKA_A,
    ] },
    // Le chocolat chaud : un air à nous, lent, au célesta, comme une tasse qu'on tient à deux mains.
    { voice: "celesta", pad: true, bpm: 76, beats: 4, chords: "F Dm Bb C F Dm Gm C F Am Bb F Gm C F F".split(" "), melody: [
      [69, 1.5], [67, 0.5], [65, 1], [69, 1], [74, 2], [72, 2], [70, 1.5], [69, 0.5], [67, 1], [65, 1], [67, 4],
      [69, 1.5], [67, 0.5], [65, 1], [69, 1], [74, 2], [77, 2], [76, 1.5], [74, 0.5], [72, 1], [70, 1], [72, 4],
      [72, 1.5], [74, 0.5], [76, 1], [77, 1], [76, 2], [72, 2], [74, 1.5], [72, 0.5], [70, 1], [69, 1], [69, 4],
      [70, 1.5], [69, 0.5], [67, 1], [65, 1], [67, 2], [72, 2], [69, 4], [0, 4],
    ] },
    // Rockin' Around the Christmas Tree (le fichier de Luigi), version chalet : le vrai disque, comme sur un vieux 78 tours
    // (en mono, dans le pavillon, qui pleure un peu). Il passe une fois, puis le disque suivant.
    { file: "/assets/monde/noel/rockin.mp3?v=1", seconds: 128.86, times: 1, voice: "piano", bpm: 120, beats: 4, chords: [], melody: [] },
  ];
  for (const carol of CAROLS) {
    carol.bars = carol.chords.map(() => []);
    let at = 0;
    for (const [m, d] of carol.melody) {
      if (m) carol.bars[Math.floor(at / carol.beats + 1e-6)]?.push([at % carol.beats, m, d]);
      at += d;
    }
  }
  // ---------- Les disques de Noël du Kafé (maps/kafe.js, RECORDS 8 à 11) ----------
  // Les airs du phonographe du chalet (CAROLS), arrangés façon Kafé : Vive le vent en swing, Douce nuit en lo-fi, Fa la la
  // en bossa, et Nous vous souhaitons un joyeux Noël en valse jazz. beats : les temps d'une mesure (celle de l'air).
  const xmasChord = (carol, bar) => PHONO_CHORDS[carol.chords[bar % carol.chords.length]] || PHONO_CHORDS.C;
  // La mélodie de la mesure ; swing : les croches du milieu de temps arrivent un peu en retard.
  function xmasTune(o, carol, bar, beat, { vol = 0.03, swing = 0, type = "triangle", up = 0, attack = 0.015, filter = { freq: 2600 } } = {}) {
    for (const [b, m, d] of carol.bars[bar % carol.bars.length]) {
      const at = swing && Math.abs((b % 1) - 0.5) < 0.01 ? b + swing : b;
      tone(o, { type, f0: midi(m + up), t0: at * beat, dur: d * beat * 0.9, vol, attack, filter });
      // Une octave au-dessus, tout bas : le son « piano électrique » des disques du Kafé.
      tone(o, { f0: midi(m + up + 12), t0: at * beat, dur: d * beat * 0.5, vol: vol * 0.22, attack: 0.004 });
    }
  }
  // Les grelots du traîneau, par-dessus.
  function sleighBells(o, beat, beats, vol = 0.016) {
    for (let b = 0; b < beats; b += 0.5) hiss(o, { t0: b * beat, dur: 0.1, vol: b % 1 ? vol * 0.6 : vol, type: "highpass", freq: 7800, attack: 0.002 });
  }
  DISCS.push(
    // 8. Jingle swing : la contrebasse qui marche, la ride en swing, le piano qui pique les accords à contretemps.
    {
      bpm: 150,
      beats: 2,
      bar(o, bar, beat) {
        const carol = CAROLS[0];
        const [root, chord] = xmasChord(carol, bar);
        const next = xmasChord(carol, bar + 1)[0];
        [root, next + (bar % 2 ? 1 : -1)].forEach((m, b) => tone(o, { type: "triangle", f0: midi(m + 12), t0: b * beat, dur: beat * 0.9, vol: 0.08, attack: 0.01, filter: { freq: 650 } }));
        for (const b of [0, 1, 1.66]) hiss(o, { t0: b * beat, dur: 0.18, vol: b % 1 ? 0.012 : 0.02, type: "highpass", freq: 6500, attack: 0.002 });
        chord.forEach((m) => tone(o, { type: "triangle", f0: midi(m), t0: (bar % 2 ? 0.66 : 1.66) * beat, dur: beat * 0.3, vol: 0.014, attack: 0.005, filter: { freq: 1800 } }));
        xmasTune(o, carol, bar, beat, { swing: 0.16, vol: 0.032 });
        sleighBells(o, beat, 2);
      },
    },
    // 9. Douce nuit lo-fi : les accords feutrés qui traînent, la basse ronde, la batterie au ralenti, en trois temps.
    {
      bpm: 70,
      beats: 3,
      bar(o, bar, beat) {
        const carol = CAROLS[1];
        const [root, chord] = xmasChord(carol, bar);
        [...chord, chord[0] + 11].forEach((m, i) => tone(o, { type: "triangle", f0: midi(m), t0: i * 0.03, dur: beat * 2.9, vol: 0.012, attack: 0.25, filter: { freq: 900 } }));
        tone(o, { f0: midi(root + 12), dur: beat * 2.4, vol: 0.085, attack: 0.02, filter: { freq: 380 } });
        for (const b of bar % 2 ? [0, 1.5] : [0]) tone(o, { f0: 120, f1: 45, t0: b * beat, dur: 0.28, vol: 0.11, attack: 0.002 });
        hiss(o, { t0: 2 * beat, dur: 0.13, vol: 0.045, freq: 1400, q: 0.8, attack: 0.003 });
        for (let b = 0; b < 3; b += 0.5) hiss(o, { t0: (b + (b % 1 ? 0.08 : 0)) * beat, dur: 0.035, vol: 0.01, type: "highpass", freq: 7000, attack: 0.002 });
        xmasTune(o, carol, bar, beat, { vol: 0.026, attack: 0.03, filter: { freq: 1700 } });
      },
    },
    // 10. Fa la la bossa : la basse fondamentale-quinte, la guitare qui syncope, le cercle de baguette, le shaker.
    {
      bpm: 116,
      beats: 4,
      bar(o, bar, beat) {
        const carol = CAROLS[2];
        const [root, chord] = xmasChord(carol, bar);
        for (const [b, m, d] of [[0, root, 1.4], [1.5, root + 7, 0.45], [2, root, 1.4], [3.5, root + 7, 0.45]]) tone(o, { f0: midi(m + 12), t0: b * beat, dur: d * beat, vol: 0.08, attack: 0.01, filter: { freq: 500 } });
        for (const b of bar % 2 ? [0.5, 1, 2, 2.75, 3.5] : [0, 0.75, 1.5, 2.5, 3]) [...chord, chord[0] + 11].forEach((m) => tone(o, { type: "triangle", f0: midi(m), t0: b * beat + 0.01, dur: beat * 0.32, vol: 0.01, attack: 0.004, filter: { freq: 2200 } }));
        for (const b of [0, 0.75, 1.5, 2.5, 3]) hiss(o, { t0: b * beat, dur: 0.03, vol: 0.035, freq: 2100, q: 4, attack: 0.002 });
        for (let b = 0; b < 4; b += 0.5) hiss(o, { t0: b * beat, dur: 0.06, vol: b % 1 ? 0.013 : 0.007, type: "highpass", freq: 6000, attack: 0.01 });
        xmasTune(o, carol, bar, beat, { vol: 0.03 });
      },
    },
    // 11. Valse du réveillon : Nous vous souhaitons un joyeux Noël en valse jazz, la basse sur le un, le piano sur deux et trois.
    {
      bpm: 132,
      beats: 3,
      bar(o, bar, beat) {
        const carol = CAROLS[4];
        const [root, chord] = xmasChord(carol, bar);
        tone(o, { type: "triangle", f0: midi(root + 12), dur: beat * 1.6, vol: 0.085, attack: 0.01, filter: { freq: 600 } });
        tone(o, { type: "triangle", f0: midi(root + 19), t0: 2 * beat, dur: beat * 0.8, vol: 0.05, attack: 0.01, filter: { freq: 600 } });
        for (const b of [1, 2]) chord.forEach((m) => tone(o, { type: "triangle", f0: midi(m), t0: b * beat + 0.02, dur: beat * 0.45, vol: 0.012, attack: 0.006, filter: { freq: 1700 } }));
        for (const b of [0, 1, 1.66, 2]) hiss(o, { t0: b * beat, dur: 0.18, vol: b % 1 ? 0.011 : 0.018, type: "highpass", freq: 6500, attack: 0.002 });
        xmasTune(o, carol, bar, beat, { swing: 0.12, vol: 0.032 });
        if (bar % 8 === 7) sleighBells(o, beat, 3, 0.012);
      },
    },
  );

  // ---------- Encore des disques de Noël pour le Kafé (RECORDS 12 à 28) ----------
  // Quatre airs du domaine public en plus de ceux du chalet (Joy to the World, Adeste Fideles, Good King Wenceslas, Ce
  // n'est qu'un au revoir), et des styles de Kafé qui prennent n'importe quel air : swing, lo-fi, bossa, 8-bit, piano
  // stride, reggae, boîte à musique. Chaque style suit la mesure de l'air (2, 3 ou 4 temps).
  const KAFE_CAROLS = {
    joy: { beats: 4, chords: "D D A D D D A G A D".split(" "), melody: [
      [74, 1], [73, 0.75], [71, 0.25], [69, 1.5], [67, 0.5], [66, 1], [64, 1], [62, 1.5], [69, 0.5],
      [71, 1.5], [71, 0.5], [73, 1.5], [73, 0.5], [74, 3], [74, 0.5], [74, 0.5],
      [73, 0.5], [71, 0.5], [69, 0.5], [69, 0.75], [67, 0.25], [66, 1], [66, 0.5],
      [66, 0.5], [66, 0.5], [66, 0.5], [66, 0.25], [67, 0.25], [69, 1.5], [67, 0.5],
      [66, 0.5], [64, 0.5], [64, 0.5], [64, 0.5], [64, 0.25], [66, 0.25], [67, 1.5],
      [66, 0.5], [64, 0.5], [62, 0.5], [74, 1], [71, 0.5], [69, 0.75], [67, 0.25], [66, 1], [67, 1], [66, 1], [64, 1], [62, 4],
    ] },
    adeste: { beats: 4, chords: "G G D G D Em D Em D".split(" "), melody: [
      [0, 3], [67, 1], [67, 2], [62, 1], [67, 1], [69, 2], [62, 2], [71, 1], [69, 1], [71, 1], [72, 1], [71, 2], [69, 1], [67, 1],
      [67, 2], [66, 1], [64, 1], [66, 1], [67, 1], [69, 1], [71, 1], [66, 2], [64, 1.5], [62, 0.5], [62, 4],
    ] },
    wenceslas: { beats: 4, chords: "F F Dm F F F Dm F C F Dm F C C F Bb F".split(" "), melody: [
      ...[0, 1].flatMap(() => [[65, 1], [65, 1], [65, 1], [67, 1], [65, 1], [65, 1], [60, 2], [62, 1], [60, 1], [62, 1], [64, 1], [65, 2], [65, 2]]),
      [72, 1], [70, 1], [69, 1], [67, 1], [69, 1], [67, 1], [65, 2], [62, 1], [60, 1], [62, 1], [64, 1], [65, 2], [65, 2],
      [60, 1], [60, 1], [62, 1], [64, 1], [65, 1], [65, 1], [67, 2], [72, 1], [70, 1], [69, 1], [67, 1], [65, 2], [70, 2], [65, 4],
    ] },
    revoir: { beats: 4, chords: "F F C F Bb F C Dm F".split(" "), melody: [
      [0, 3], [60, 1], [65, 1.5], [65, 0.5], [65, 1], [69, 1], [67, 1.5], [65, 0.5], [67, 1], [69, 1],
      [65, 1.5], [65, 0.5], [69, 1], [72, 1], [74, 3], [74, 1], [72, 1.5], [69, 0.5], [69, 1], [65, 1],
      [67, 1.5], [65, 0.5], [67, 1], [69, 0.5], [67, 0.5], [65, 1.5], [62, 0.5], [62, 1], [60, 1], [65, 3], [0, 1],
    ] },
  };
  for (const carol of Object.values(KAFE_CAROLS)) {
    carol.bars = carol.chords.map(() => []);
    let at = 0;
    for (const [m, d] of carol.melody) {
      if (m) carol.bars[Math.floor(at / carol.beats + 1e-6)]?.push([at % carol.beats, m, d]);
      at += d;
    }
  }
  const KAFE_STYLES = {
    // Le trio jazz : la contrebasse qui marche, la ride en swing, le piano qui pique les accords (en valse sur trois temps).
    swing(o, carol, bar, beat, n) {
      const [root, chord] = xmasChord(carol, bar);
      const next = xmasChord(carol, bar + 1)[0];
      const walk = n === 3 ? [root, root + 7, root + 4] : [root, root + 4, root + 7, next + (bar % 2 ? 1 : -1)].slice(0, n);
      walk.forEach((m, b) => tone(o, { type: "triangle", f0: midi(m + 12), t0: b * beat, dur: beat * 0.9, vol: 0.08, attack: 0.01, filter: { freq: 650 } }));
      for (let b = 0; b < n; b += 1) hiss(o, { t0: b * beat, dur: 0.18, vol: 0.018, type: "highpass", freq: 6500, attack: 0.002 });
      for (let b = 1; b < n; b += 2) hiss(o, { t0: (b + 0.66) * beat, dur: 0.12, vol: 0.011, type: "highpass", freq: 6500, attack: 0.002 });
      for (const b of n === 3 ? [1, 2] : [1.66, n - 0.34]) chord.forEach((m) => tone(o, { type: "triangle", f0: midi(m), t0: b * beat + 0.02, dur: beat * 0.4, vol: 0.013, attack: 0.005, filter: { freq: 1700 } }));
      xmasTune(o, carol, bar, beat, { swing: 0.16, vol: 0.032 });
    },
    // Le lo-fi : les accords feutrés qui traînent, la basse ronde, la grosse caisse et la caisse claire au ralenti.
    lofi(o, carol, bar, beat, n) {
      const [root, chord] = xmasChord(carol, bar);
      [...chord, chord[0] + 11].forEach((m, i) => tone(o, { type: "triangle", f0: midi(m), t0: i * 0.03, dur: beat * (n - 0.1), vol: 0.012, attack: 0.25, filter: { freq: 900 } }));
      tone(o, { f0: midi(root + 12), dur: beat * (n - 0.6), vol: 0.085, attack: 0.02, filter: { freq: 380 } });
      for (const b of n === 3 ? [0] : [0, 2.5].filter((b) => b < n)) tone(o, { f0: 120, f1: 45, t0: b * beat, dur: 0.28, vol: 0.11, attack: 0.002 });
      for (const b of n === 3 ? [2] : [1, 3].filter((b) => b < n)) hiss(o, { t0: b * beat, dur: 0.13, vol: 0.045, freq: 1400, q: 0.8, attack: 0.003 });
      for (let b = 0; b < n; b += 0.5) hiss(o, { t0: (b + (b % 1 ? 0.08 : 0)) * beat, dur: 0.035, vol: 0.01, type: "highpass", freq: 7000, attack: 0.002 });
      xmasTune(o, carol, bar, beat, { vol: 0.026, attack: 0.03, filter: { freq: 1700 } });
    },
    // La bossa : la basse fondamentale-quinte, la guitare qui syncope, le cercle de baguette, le shaker.
    bossa(o, carol, bar, beat, n) {
      const [root, chord] = xmasChord(carol, bar);
      for (const [b, m, d] of [[0, root, 1.4], [1.5, root + 7, 0.45], [2, root, 1.4], [3.5, root + 7, 0.45]].filter(([b]) => b < n)) tone(o, { f0: midi(m + 12), t0: b * beat, dur: d * beat, vol: 0.08, attack: 0.01, filter: { freq: 500 } });
      for (const b of (bar % 2 ? [0.5, 1, 2, 2.75, 3.5] : [0, 0.75, 1.5, 2.5, 3]).filter((b) => b < n)) [...chord, chord[0] + 11].forEach((m) => tone(o, { type: "triangle", f0: midi(m), t0: b * beat + 0.01, dur: beat * 0.32, vol: 0.01, attack: 0.004, filter: { freq: 2200 } }));
      for (const b of [0, 0.75, 1.5, 2.5, 3].filter((b) => b < n)) hiss(o, { t0: b * beat, dur: 0.03, vol: 0.035, freq: 2100, q: 4, attack: 0.002 });
      for (let b = 0; b < n; b += 0.5) hiss(o, { t0: b * beat, dur: 0.06, vol: b % 1 ? 0.013 : 0.007, type: "highpass", freq: 6000, attack: 0.01 });
      xmasTune(o, carol, bar, beat, { vol: 0.03 });
    },
    // Le 8-bit : la console du Kafé. Le carré qui chante, l'arpège rapide, la basse triangle, le bruit blanc en charleston.
    chip(o, carol, bar, beat, n) {
      const [root, chord] = xmasChord(carol, bar);
      for (let b = 0; b < n; b += 1) tone(o, { type: "triangle", f0: midi(root + 12), t0: b * beat, dur: beat * 0.45, vol: 0.07, attack: 0.003 });
      for (let i = 0; i < n * 4; i += 1) tone(o, { type: "square", f0: midi(chord[i % 3] + 12), t0: i * beat / 4, dur: beat / 4 * 0.8, vol: 0.0045, attack: 0.002 });
      for (let b = 0; b < n; b += 0.5) hiss(o, { t0: b * beat, dur: 0.03, vol: b % 1 ? 0.008 : 0.014, type: "highpass", freq: 8000, attack: 0.001 });
      for (const [b, m, d] of carol.bars[bar % carol.bars.length]) tone(o, { type: "square", f0: midi(m), t0: b * beat, dur: d * beat * 0.85, vol: 0.012, attack: 0.003, filter: { freq: 3200 } });
    },
    // Le piano stride : la main gauche qui fait « oum-pa » (la basse sur les temps forts, l'accord sur les autres).
    stride(o, carol, bar, beat, n) {
      const [root, chord] = xmasChord(carol, bar);
      // En trois temps : « oum-pa-pa » ; en deux ou quatre : « oum-pa oum-pa », la basse qui passe à la quinte.
      for (let b = 0; b < n; b += 1) {
        const low = n === 3 ? b === 0 : b % 2 === 0;
        if (low) tone(o, { type: "triangle", f0: midi(root + (b === 2 ? 7 : 0)), t0: b * beat, dur: beat * 0.6, vol: 0.07, attack: 0.004, filter: { freq: 900 } });
        else chord.forEach((m) => tone(o, { type: "triangle", f0: midi(m), t0: b * beat, dur: beat * 0.35, vol: 0.016, attack: 0.004, filter: { freq: 2000 } }));
      }
      xmasTune(o, carol, bar, beat, { vol: 0.034, attack: 0.006, filter: { freq: 3200 } });
      sleighBells(o, beat, n, 0.008);
    },
    // Le reggae : la basse ronde qui laisse des trous, l'accord sur les contretemps, la caisse claire sur le trois.
    reggae(o, carol, bar, beat, n) {
      const [root, chord] = xmasChord(carol, bar);
      for (const [b, m] of [[0, root], [1.5, root + 7], [2, root], [3, root + 12]].filter(([b]) => b < n)) tone(o, { f0: midi(m + 12), t0: b * beat, dur: beat * 0.7, vol: 0.085, attack: 0.01, filter: { freq: 420 } });
      for (let b = 0.5; b < n; b += 1) chord.forEach((m) => tone(o, { type: "square", f0: midi(m), t0: b * beat, dur: beat * 0.16, vol: 0.006, attack: 0.002, filter: { freq: 1600 } }));
      if (n > 2) { tone(o, { f0: 110, f1: 50, t0: 2 * beat, dur: 0.25, vol: 0.1, attack: 0.002 }); hiss(o, { t0: 2 * beat, dur: 0.1, vol: 0.04, freq: 1800, q: 3, attack: 0.002 }); }
      for (let b = 0; b < n; b += 0.5) hiss(o, { t0: b * beat, dur: 0.03, vol: 0.008, type: "highpass", freq: 7500, attack: 0.002 });
      xmasTune(o, carol, bar, beat, { vol: 0.03, attack: 0.02 });
    },
    // La boîte à musique : des petites cloches une octave au-dessus, une harpe qui égrène l'accord, pas de batterie.
    boite(o, carol, bar, beat, n) {
      const [root, chord] = xmasChord(carol, bar);
      tone(o, { f0: midi(root + 12), dur: beat * n * 0.9, vol: 0.05, attack: 0.03, filter: { freq: 500 } });
      chord.forEach((m, i) => tone(o, { type: "triangle", f0: midi(m), t0: i * beat * (n / 3), dur: beat * 1.4, vol: 0.012, attack: 0.004, filter: { freq: 2400 } }));
      for (const [b, m, d] of carol.bars[bar % carol.bars.length]) {
        tone(o, { f0: midi(m + 12), t0: b * beat, dur: Math.max(0.5, d * beat * 1.4), vol: 0.03, attack: 0.002 });
        tone(o, { f0: midi(m + 24), t0: b * beat, dur: 0.35, vol: 0.006, attack: 0.001 });
      }
    },
  };
  // [air, style, tempo] : un disque par ligne, dans l'ordre de RECORDS (maps/kafe.js) à partir de 12.
  const KAFE_XMAS = [
    [KAFE_CAROLS.adeste, "swing", 132], [KAFE_CAROLS.joy, "stride", 120], [CAROLS[5], "lofi", 72], [CAROLS[6], "bossa", 118],
    [CAROLS[7], "chip", 150], [CAROLS[8], "boite", 92], [CAROLS[9], "swing", 126], [KAFE_CAROLS.wenceslas, "reggae", 96],
    [CAROLS[10], "lofi", 74], [CAROLS[11], "stride", 132], [CAROLS[12], "bossa", 100], [CAROLS[3], "swing", 120],
    [CAROLS[0], "chip", 168], [KAFE_CAROLS.revoir, "lofi", 68], [CAROLS[1], "boite", 84], [CAROLS[2], "stride", 124],
  ];
  for (const [carol, style, bpm] of KAFE_XMAS) {
    DISCS.push({ bpm, beats: carol.beats, bar(o, bar, beat) { KAFE_STYLES[style](o, carol, bar, beat, carol.beats); } });
  }
  // 28. Rockin' Around the Christmas Tree (le fichier de Luigi), version Kafé : ralenti et plus grave, feutré, avec la
  // salle autour, comme un disque lo-fi qu'on passe tard. Il passe une fois, puis le disque suivant (maps/kafe.js).
  DISCS.push({ file: "/assets/monde/noel/rockin.mp3?v=1", seconds: 128.86, rate: 0.86, bpm: 115 });

  // Chaque disque dure environ deux minutes et demie : l'air entier passe plusieurs fois, et une reprise sur deux, un autre
  // instrument le reprend (ALT_VOICE).
  const carolLength = (carol) => carol.seconds || carol.chords.length * carol.beats * 60 / carol.bpm;
  const carolTimes = (carol) => carol.times || Math.max(3, Math.round(150 / carolLength(carol)));
  const ALT_VOICE = { boite: "celesta", celesta: "piano", piano: "boite", accordeon: "piano", cloches: "celesta", orgue: "celesta" };
  const phonoRound = CAROLS.reduce((sum, carol) => sum + carolLength(carol) * carolTimes(carol), 0);
  let phono = { n: 0, at: 0 };
  let phonoKick = null;
  // L'ordre de passage, par thème : les chants de Noël connus, puis nos airs du chalet, puis le vrai disque (Rockin').
  // n reste l'indice dans CAROLS (et dans RECORDS de maps/chalet.js) ; maps/chalet.js suit le même ordre (phonoOrder).
  const PHONO_ORDER = [0, 1, 5, 4, 2, 6, 7, 8, 9, 3, 10, 11, 12, 13];
  // Ce qui passe à l'instant seconds : l'air, sa mesure et son départ, comptés depuis le disque posé (phono). La clé ne
  // dépend que de nombres entiers : un petit écart d'horloge ne fait jamais rejouer (ni repartir) un air.
  function phonoPlace(seconds) {
    if (!phono) return null;
    const rel = seconds - phono.at;
    const cycle = Math.floor(rel / phonoRound);
    let left = rel - cycle * phonoRound;
    let begin = phono.at + cycle * phonoRound;
    const first = Math.max(0, PHONO_ORDER.indexOf(phono.n));
    for (let i = 0; i < PHONO_ORDER.length; i += 1) {
      const tune = PHONO_ORDER[(first + i) % PHONO_ORDER.length];
      const carol = CAROLS[tune];
      const whole = carolLength(carol) * carolTimes(carol);
      if (left < whole || i === PHONO_ORDER.length - 1) {
        const length = carol.file ? whole : carol.beats * 60 / carol.bpm;
        const bar = Math.max(0, Math.floor(left / length));
        return { key: `${phono.n}@${phono.at}#${cycle}.${i}.${bar}`, tune, carol, bar, length, start: begin + bar * length };
      }
      left -= whole;
      begin += whole;
    }
    return null;
  }
  // Les instruments, tels que le pavillon les rend.
  const PHONO_VOICES = {
    boite(o, m, t0, dur, vol) {
      tone(o, { f0: midi(m + 12), t0, dur: Math.max(0.9, dur), vol, attack: 0.002 });
      tone(o, { f0: midi(m + 24) * 1.002, t0, dur: 0.5, vol: vol * 0.28, attack: 0.002 });
      tone(o, { type: "triangle", f0: midi(m + 12) * 3.01, t0, dur: 0.18, vol: vol * 0.12, attack: 0.001 });
    },
    celesta(o, m, t0, dur, vol) {
      tone(o, { f0: midi(m + 12), t0, dur: Math.max(1.4, dur * 1.2), vol, attack: 0.004 });
      tone(o, { type: "triangle", f0: midi(m + 12) * 2.003, t0, dur: 0.7, vol: vol * 0.25, attack: 0.003 });
      tone(o, { f0: midi(m), t0, dur: Math.max(1.2, dur), vol: vol * 0.35, attack: 0.01 });
    },
    accordeon(o, m, t0, dur, vol) {
      const d = Math.max(0.15, dur * 0.95);
      tone(o, { type: "sawtooth", f0: midi(m), t0, dur: d, vol: vol * 0.55, attack: 0.03, filter: { freq: 1900 } });
      tone(o, { type: "sawtooth", f0: midi(m) * 1.006, t0, dur: d, vol: vol * 0.45, attack: 0.035, filter: { freq: 1700 } });
      tone(o, { type: "square", f0: midi(m + 12) * 0.997, t0, dur: d, vol: vol * 0.12, attack: 0.04, filter: { freq: 2400 } });
    },
    piano(o, m, t0, dur, vol) {
      pianoNote(o, m + 12, t0, Math.max(0.35, dur), vol);
    },
    // Des cloches tubulaires : le coup, un partiel métallique qui s'éteint vite, la résonance.
    cloches(o, m, t0, dur, vol) {
      tone(o, { f0: midi(m + 12), t0, dur: Math.max(1.6, dur * 1.5), vol, attack: 0.002 });
      tone(o, { f0: midi(m + 12) * 2.76, t0, dur: 0.45, vol: vol * 0.18, attack: 0.001 });
      tone(o, { f0: midi(m + 24), t0, dur: 0.9, vol: vol * 0.22, attack: 0.002 });
    },
    // Un petit orgue : des tuyaux doux, l'octave au-dessus, qui tiennent la note.
    orgue(o, m, t0, dur, vol) {
      const d = Math.max(0.2, dur * 0.96);
      tone(o, { type: "square", f0: midi(m), t0, dur: d, vol: vol * 0.22, attack: 0.03, filter: { freq: 1300 } });
      tone(o, { f0: midi(m), t0, dur: d, vol: vol * 0.5, attack: 0.03 });
      tone(o, { f0: midi(m + 12), t0, dur: d, vol: vol * 0.3, attack: 0.04 });
    },
  };
  // La veillée de minuit et demie du chalet (maps/chalet.js) : son départ en ms sur l'horloge commune, ou null. Le vrai
  // morceau, calé sur l'horloge commune (qui entre en cours de route le prend là où il en est) ; le phonographe se tait.
  const CHALET_VEILLEE = { file: "/assets/monde/chalet/veillee.mp3?v=1", seconds: 161 };
  let chaletVeillee = null;
  let veilleeKick = null;
  const veilleeOn = () => chaletVeillee !== null && sharedNow() - chaletVeillee < CHALET_VEILLEE.seconds * 1000;
  function setChaletVeillee(at) {
    const next = Number.isFinite(at) ? at : null;
    if (next === chaletVeillee) return;
    chaletVeillee = next;
    veilleeKick?.();
    phonoKick?.();
  }
  function chaletSong(out) {
    let alive = true;
    let song = null;
    const kick = () => {
      if (!alive || held) return;
      const at = chaletVeillee;
      if (!veilleeOn()) {
        song?.handle.stop();
        song = null;
        return;
      }
      if (song?.at === at) return;
      song?.handle.stop();
      const handle = clip(out, CHALET_VEILLEE.file, { vol: 0.9, fade: 0.5, offset: (length, ahead) => Math.max(0, (sharedNow() - at) / 1000 + ahead), onEnd: () => { if (song?.handle === handle) { song = null; phonoKick?.(); } } });
      song = { at, handle };
    };
    veilleeKick = kick;
    heldKicks.add(kick);
    kick();
    return {
      stop: () => {
        alive = false;
        heldKicks.delete(kick);
        if (veilleeKick === kick) veilleeKick = null;
        song?.handle.stop();
        song = null;
      },
    };
  }
  function chaletPhono(out) {
    // Le pavillon : pas de graves profonds, pas d'aigus, un creux au milieu ; le volume suit celui de la musique.
    const low = audio.createBiquadFilter();
    low.type = "highpass";
    low.frequency.value = 120;
    const horn = audio.createBiquadFilter();
    horn.type = "peaking";
    horn.frequency.value = 1400;
    horn.gain.value = 5;
    horn.Q.value = 0.8;
    const high = audio.createBiquadFilter();
    high.type = "lowpass";
    high.frequency.value = 3800;
    const gain = audio.createGain();
    gain.gain.value = 1;
    low.connect(horn);
    horn.connect(high);
    high.connect(gain);
    gain.connect(out);
    // Un vrai disque (file) : ramené en mono, et le plateau qui pleure un peu (la hauteur ondule, comme un vieux 78 tours).
    const mono = audio.createGain();
    mono.channelCount = 1;
    mono.channelCountMode = "explicit";
    mono.channelInterpretation = "speakers";
    const wow = audio.createDelay(0.05);
    wow.delayTime.value = 0.012;
    mono.connect(wow);
    wow.connect(low);
    const wobble = lfo(wow.delayTime, 0.55, 0.0009);
    // Une piste par disque posé (phono) : changé ou arrêté, l'ancien se tait aussitôt.
    let lane = null;
    let laneMono = null;
    let laneKey = "";
    let spin = null;
    let surface = null;
    let crackle = null;
    const session = () => (phono ? `${phono.n}@${phono.at}` : "");
    const cut = () => {
      dropLane(lane);
      dropLane(laneMono);
      lane = laneMono = null;
      laneKey = "";
      spin?.stop();
      spin = null;
    };
    const quiet = () => {
      surface?.stop();
      crackle?.stop();
      surface = crackle = null;
    };
    // Pendant la veillée, le phonographe se tait (il reprend après, là où il en serait).
    const bars = clockBars((s) => (veilleeOn() ? null : phonoPlace(s)), (spot, lead) => {
      if (laneKey !== session()) {
        cut();
        lane = laneOf(low);
        laneMono = laneOf(mono);
        laneKey = session();
      }
      if (!surface) {
        surface = loop(gain, { brown: false, type: "bandpass", freq: 3200, q: 0.6, vol: 0.006 });
        crackle = every(0.15, 0.9, () => hiss(gain, { dur: 0.006 + Math.random() * 0.012, vol: 0.015 + Math.random() * 0.03, type: "highpass", freq: 1600 + Math.random() * 3000, attack: 0.001 }));
      }
      const { carol, bar, length } = spot;
      if (carol.file) {
        spin?.stop();
        spin = clip(laneMono, carol.file, { vol: 0.8, fade: 0.4, offset: (size, ahead) => sharedNow() / 1000 + ahead - spot.start });
        return;
      }
      const beat = 60 / carol.bpm;
      const n = bar % carol.chords.length;
      const again = Math.floor(bar / carol.chords.length) % 2 === 1;
      const [root, chord] = PHONO_CHORDS[carol.chords[n]];
      const voice = PHONO_VOICES[again ? ALT_VOICE[carol.voice] || carol.voice : carol.voice];
      // En arrivant au milieu d'une mesure, on n'en joue que la fin.
      const note = (fn, b) => { const t0 = lead + b * beat; if (t0 > -0.06) fn(Math.max(0, t0)); };
      // La basse et l'accompagnement.
      if (carol.pad) {
        note((t0) => chord.forEach((m, i) => tone(lane, { type: "triangle", f0: midi(m), t0: t0 + i * 0.04, dur: length * 1.05, vol: 0.016, attack: 0.5, filter: { freq: 1400 } })), 0);
        note((t0) => tone(lane, { type: "triangle", f0: midi(root), t0, dur: length * 0.95, vol: 0.06, attack: 0.08, filter: { freq: 500 } }), 0);
      } else {
        for (let b = 0; b < carol.beats; b += 1) {
          const down = b === 0 || (carol.beats === 4 && b === 2);
          if (down) note((t0) => tone(lane, { type: "triangle", f0: midi(root + (b ? 7 : 0) - (root > 45 ? 12 : 0) + 12), t0, dur: beat * 0.6, vol: 0.075, attack: 0.008, filter: { freq: 700 } }), b);
          else note((t0) => chord.forEach((m) => tone(lane, { type: carol.voice === "accordeon" ? "sawtooth" : "triangle", f0: midi(m), t0, dur: beat * 0.35, vol: 0.012, attack: 0.01, filter: { freq: 1500 } })), b);
        }
      }
      // Les grelots du traîneau.
      if (carol.bells) for (let b = 0; b < carol.beats; b += 0.5) note((t0) => {
        for (let i = 0; i < 3; i += 1) hiss(lane, { t0: t0 + i * 0.022, dur: 0.05, vol: b % 1 ? 0.012 : 0.022, type: "bandpass", freq: 6500 + i * 900, q: 4, attack: 0.002 });
      }, b);
      // La mélodie.
      const loud = !again && (carol.voice === "accordeon" || carol.voice === "orgue") ? 0.05 : 0.07;
      for (const [b, m, d] of carol.bars[n]) note((t0) => voice(lane, m, t0, d * beat, loud), b);
    }, "chalet");
    // Le disque a changé, s'est arrêté, ou la veillée commence (ou finit) : on recale tout.
    const kick = () => {
      const want = !held && !veilleeOn() && phono ? session() : "";
      if (laneKey !== want) {
        cut();
        bars.reset();
      }
      if (!want) quiet();
      bars.kick();
    };
    // Le vrai disque, chargé et décodé un peu avant son tour : il part à l'heure.
    const fetchAhead = setInterval(() => {
      const next = phono && !veilleeOn() ? phonoPlace(sharedNow() / 1000 + 25) : null;
      if (next?.carol.file) loadClip(next.carol.file);
    }, 5000);
    phonoKick = kick;
    heldKicks.add(kick);
    kick();
    return {
      stop: () => {
        bars.stop();
        clearInterval(fetchAhead);
        heldKicks.delete(kick);
        if (phonoKick === kick) phonoKick = null;
        cut();
        quiet();
        wobble.stop();
        gain.gain.setTargetAtTime(0, now(), 0.2);
      },
    };
  }
  // ---------- La place de Kafville à Noël ----------
  // Au loin, le carillon du marché de Noël joue les airs du chalet l'un après l'autre, deux fois chacun, puis souffle
  // quelques secondes. Le même air au même moment pour tout le monde (l'horloge commune). Feutré par la distance, avec
  // l'écho de la place. Par-dessus : un traîneau qui passe en faisant sonner ses grelots, les cloches de l'église, des
  // pas qui crissent dans la neige, des enfants qui rient. Hors saison, tout se tait (la saison est relue à chaque fois).
  const isNoel = () => window.WorldFete?.season?.() === "noel";
  const CARILLON = [0, 5, 4, 1, 2, 8, 9, 11, 3, 7];
  const CARILLON_REST = 7;
  const carillonWhole = (carol) => carolLength(carol) * 2 + CARILLON_REST;
  const carillonRound = () => CARILLON.reduce((sum, i) => sum + carillonWhole(CAROLS[i]), 0);
  // Ce qui sonne à l'instant seconds (hors saison : rien). La clé ne dépend que de nombres entiers (le tour, l'air, la
  // mesure) : un petit écart d'horloge ne fait jamais sonner une mesure deux fois.
  function carillonPlace(seconds) {
    if (!isNoel()) return null;
    const round = carillonRound();
    const turn = Math.floor(seconds / round);
    let begin = turn * round;
    let left = seconds - begin;
    for (let i = 0; i < CARILLON.length; i += 1) {
      const carol = CAROLS[CARILLON[i]];
      const whole = carillonWhole(carol);
      if (left < whole) {
        const playing = whole - CARILLON_REST;
        if (left >= playing) return { key: null, start: begin + playing, length: CARILLON_REST };
        const length = carol.beats * 60 / carol.bpm;
        const bar = Math.floor(left / length);
        return { key: `${turn}.${i}.${bar}`, carol, bar, length, start: begin + bar * length };
      }
      left -= whole;
      begin += whole;
    }
    return { key: null, start: begin, length: 1 };
  }
  function kafvilleNoel(out, music = out) {
    const gain = audio.createGain();
    gain.gain.value = 0.85;
    const far = audio.createBiquadFilter();
    far.type = "lowpass";
    far.frequency.value = 2600;
    const echo = audio.createDelay(1);
    echo.delayTime.value = 0.34;
    const back = audio.createGain();
    back.gain.value = 0.3;
    gain.connect(far);
    far.connect(music);
    far.connect(echo);
    echo.connect(back);
    back.connect(echo);
    back.connect(music);
    const bars = clockBars(carillonPlace, (spot, lead) => {
      const { carol, bar, length } = spot;
      const beat = 60 / carol.bpm;
      const n = bar % carol.chords.length;
      const note = (fn, b) => { const t0 = lead + b * beat; if (t0 > -0.06) fn(Math.max(0, t0)); };
      const [root, chord] = PHONO_CHORDS[carol.chords[n]] || PHONO_CHORDS.C;
      // La basse, comme une grosse cloche au premier temps ; l'accord, tout doux, au deuxième.
      note((t0) => tone(gain, { f0: midi(root + 12), t0, dur: length * 0.9, vol: 0.03, attack: 0.004 }), 0);
      note((t0) => chord.forEach((m, i) => tone(gain, { f0: midi(m + 12), t0: t0 + i * 0.03, dur: beat * 0.8, vol: 0.006, attack: 0.004 })), Math.min(1, carol.beats - 1));
      if (carol.bells) for (let b = 0; b < carol.beats; b += 0.5) note((t0) => hiss(gain, { t0, dur: 0.06, vol: b % 1 ? 0.005 : 0.009, type: "bandpass", freq: 7000, q: 4, attack: 0.002 }), b);
      // La mélodie, en cloches claires : la note, son octave et un harmonique un peu métallique.
      for (const [b, m, d] of carol.bars[n]) note((t0) => {
        tone(gain, { f0: midi(m + 12), t0, dur: Math.max(1.1, d * beat * 1.4), vol: 0.036, attack: 0.002 });
        tone(gain, { f0: midi(m + 24) * 1.003, t0, dur: 0.6, vol: 0.01, attack: 0.002 });
        tone(gain, { type: "triangle", f0: midi(m + 12) * 2.76, t0, dur: 0.25, vol: 0.005, attack: 0.001 });
      }, b);
    }, "carillon");
    heldKicks.add(bars.kick);
    const parts = [
      // Un traîneau traverse la place : ses grelots arrivent d'un côté, passent, et s'éloignent de l'autre.
      every(28, 60, () => {
        if (!isNoel()) return;
        const node = audio.createGain();
        node.gain.value = 0;
        let pan = null;
        if (audio.createStereoPanner) {
          pan = audio.createStereoPanner();
          const side = Math.random() < 0.5 ? -1 : 1;
          pan.pan.setValueAtTime(side * 0.9, now());
          pan.pan.linearRampToValueAtTime(-side * 0.9, now() + 6);
          node.connect(pan);
          pan.connect(out);
        } else node.connect(out);
        node.gain.setTargetAtTime(1, now(), 1.4);
        node.gain.setTargetAtTime(0, now() + 4, 1.2);
        const trot = 0.19 + Math.random() * 0.05;
        for (let t = 0, i = 0; t < 7; t += trot, i += 1) {
          for (let k = 0; k < 3; k += 1) hiss(node, { t0: t + k * 0.02 + Math.random() * 0.01, dur: 0.05, vol: 0.018, type: "bandpass", freq: 6200 + k * 1100, q: 5, attack: 0.002 });
          if (i % 2 === 0) hiss(node, { t0: t, dur: 0.07, vol: 0.03, type: "lowpass", freq: 300, attack: 0.004, brown: true });
        }
        setTimeout(() => { try { node.disconnect(); pan?.disconnect(); } catch {} }, 9000);
      }),
      // Les cloches de l'église, de l'autre côté de la ville : trois ou quatre coups graves.
      every(45, 100, () => {
        if (!isNoel()) return;
        const o = placed(out, 0.4);
        const strikes = 3 + Math.floor(Math.random() * 2);
        for (let i = 0; i < strikes; i += 1) {
          const f = [196, 165, 147, 131][i % 4];
          tone(o, { f0: f, t0: i * 1.3, dur: 3.4, vol: 0.05, attack: 0.003 });
          tone(o, { f0: f * 2.4, t0: i * 1.3, dur: 1.6, vol: 0.016, attack: 0.002 });
          tone(o, { f0: f * 0.5, t0: i * 1.3, dur: 4, vol: 0.02, attack: 0.01 });
        }
      }),
      // Des pas qui crissent dans la neige : quelqu'un traverse.
      every(9, 22, lively(() => {
        if (!isNoel()) return;
        const o = placed(out, 0.35);
        const steps = 4 + Math.floor(Math.random() * 5);
        for (let i = 0; i < steps; i += 1) hiss(o, { t0: i * 0.42, dur: 0.16, vol: 0.05, type: "bandpass", freq: 2400 + Math.random() * 900, q: 1.2, attack: 0.02 });
      })),
      // Des enfants qui rient au loin (une bataille de boules de neige, sûrement).
      every(18, 40, lively(() => { if (isNoel()) SFX.chatter(placed(out, 0.12), 2); })),
    ];
    return {
      stop: () => {
        bars.stop();
        heldKicks.delete(bars.kick);
        parts.forEach((part) => part.stop());
        gain.gain.setTargetAtTime(0, now(), 0.2);
      },
    };
  }
  // setPhono(n, at) : le disque n, posé à l'heure at de l'horloge commune ; setPhono(-1) : arrêté.
  function setPhono(n, at = 0) {
    if (n === phono?.n && at === phono?.at) return;
    if (n < 0 && !phono) return;
    phono = n < 0 ? null : { n: n % CAROLS.length, at };
    phonoKick?.();
  }
  // L'air qui passe en ce moment (-1 : arrêté).
  const phonoTune = (seconds) => phonoPlace(seconds)?.tune ?? -1;

  // ---------- La musique d'une zone (plusieurs lieux voisins) ----------
  // Toute la zone d'Armadillo (dispensaire, centre, gare, saloon, bureau du shérif) partage une musique western (1 h 56 en boucle) : elle continue d'un lieu à l'autre sans
  // couper, calée sur l'horloge commune (tout le monde en entend le même passage, dans toutes ces cartes), et reste basse,
  // en fond, sous les bruits du lieu. Le serveur du site ne sert pas les fichiers par morceaux (pas de « Range ») : on
  // ne peut pas sauter au milieu d'un long fichier. Elle est donc découpée en minutes (assets/monde/musique/western/
  // 000.m4a…, chacune déborde d'une seconde sur la suivante) : on ne charge que la minute en cours et la suivante, et on
  // les enchaîne en fondu sur cette seconde commune.
  const ZONE_MUSIC = { armadillo: "western", armaville: "western", armagare: "western", saloon: "western", sherif: "western" };
  const ZONE_TRACKS = { western: { chunks: 116, chunk: 60, vol: 0.2 } };
  let zoneMusic = null;
  function setZoneMusic(place) {
    const name = ZONE_MUSIC[place] || null;
    if (zoneMusic?.name === name) return;
    const old = zoneMusic;
    zoneMusic = null;
    if (old) {
      old.alive = false;
      clearInterval(old.timer);
      old.gain.gain.setTargetAtTime(0, now(), 0.7);
      setTimeout(() => { old.sources.forEach((s) => { try { s.stop(); } catch {} }); old.gain.disconnect(); }, 3000);
    }
    if (!name) return;
    const { chunks, chunk, vol } = ZONE_TRACKS[name];
    const gain = audio.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(vol, now(), 1.2);
    gain.connect(desktopSound() ? musicBus : ambBus);
    const handle = { name, gain, alive: true, sources: new Set(), buffers: new Map(), planned: new Set(), timer: 0 };
    const load = (i) => {
      if (!handle.buffers.has(i)) {
        handle.buffers.set(i, fetch(`/assets/monde/musique/${name}/${String(i).padStart(3, "0")}.m4a?v=1`)
          .then((r) => r.arrayBuffer())
          .then((data) => new Promise((resolve, reject) => audio.decodeAudioData(data, resolve, reject)))
          .catch(() => { handle.buffers.delete(i); return null; }));
      }
      return handle.buffers.get(i);
    };
    // La minute k (depuis le début des temps) : elle commence à k × chunk secondes de l'horloge commune.
    const play = async (k) => {
      if (handle.planned.has(k)) return;
      handle.planned.add(k);
      const buffer = await load(((k % chunks) + chunks) % chunks);
      if (!buffer || !handle.alive) { handle.planned.delete(k); return; }
      const shared = sharedNow() / 1000;
      const offset = shared - k * chunk;
      if (offset >= buffer.duration - 0.05) return;
      const at = now() + Math.max(0, -offset);
      const source = audio.createBufferSource();
      source.buffer = buffer;
      const fade = audio.createGain();
      // Fondu d'entrée sur la seconde commune (ou court, si on arrive au milieu), de sortie sur la dernière.
      const from = Math.max(0, offset);
      fade.gain.setValueAtTime(0, at);
      fade.gain.linearRampToValueAtTime(1, at + (from < 1 ? 1 - from : 0.3));
      const end = at + (buffer.duration - from);
      fade.gain.setValueAtTime(1, Math.max(at + 1, end - 1));
      fade.gain.linearRampToValueAtTime(0, end);
      source.connect(fade);
      fade.connect(gain);
      source.start(at, from);
      handle.sources.add(source);
      source.onended = () => { handle.sources.delete(source); fade.disconnect(); };
    };
    const tick = () => {
      if (!handle.alive) return;
      const k = Math.floor(sharedNow() / 1000 / chunk);
      play(k);
      // La suivante, préparée à l'avance (chargée, décodée, programmée) ; on oublie les anciennes.
      if (sharedNow() / 1000 - k * chunk > chunk - 25) play(k + 1);
      else load(((k + 1) % chunks + chunks) % chunks);
      for (const key of handle.planned) if (key < k - 1) handle.planned.delete(key);
      for (const i of handle.buffers.keys()) if (i !== k % chunks && i !== (k + 1) % chunks) handle.buffers.delete(i);
    };
    handle.timer = setInterval(tick, 2000);
    tick();
    zoneMusic = handle;
  }

  function startAmbience(name) {
    roomResponse(scene3D ? null : name);
    setZoneMusic(name);
    if (departingAmbience) departingAmbience.stop();
    const old = ambience;
    if (old) {
      old.fade();
      departingAmbience = old;
    }
    ambience = null;
    const make = AMBIENCES[name];
    if (!name || (!make && !desktopSound())) return;
    const outputs = [];
    const fadeIn = (bus, volume = 1) => {
      const gain = audio.createGain();
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(volume, now(), .59);
      gain.connect(bus);
      outputs.push(gain);
      return gain;
    };
    const out = fadeIn(ambBus);
    const channels = desktopSound() ? { music: fadeIn(musicBus), instruments: fadeIn(instrumentBus) } : undefined;
    const soundscape = desktopSound() && !scene3D && window.WorldSoundscape?.create(name, {
      audio, out, listener, loop, lfo, emit: emitSoundscape,
      state: () => ({
        light: window.WorldSky?.state?.().light ?? 1,
        noel: isNoel(),
        quiet: silent() || settings.mix.ambience === 0 || settings.volume === 0,
        lift: Boolean(window.WorldMaps?.pistes?.lift?.(sharedNow() / 1000)?.moving),
      }),
    });
    const legacy = soundscape ? fadeIn(ambBus, .63) : out;
    const parts = make?.(legacy, channels) ?? [];
    let timer = 0;
    const stop = () => {
      clearTimeout(timer);
      if (departingAmbience?.stop === stop) departingAmbience = null;
      parts.forEach((part) => part.stop());
      soundscape?.stop?.();
      outputs.forEach((gain) => gain.disconnect());
    };
    ambience = {
      name, stop,
      fade() {
        soundscape?.silence?.();
        outputs.forEach((gain) => gain.gain.setTargetAtTime(0, now(), .39));
        timer = setTimeout(stop, 2000);
      },
    };
  }

  function setAmbience(name) {
    if (name !== wantedAmbience) {
      stopJingles();
      holdMusic();
      // On quitte le Plateau : la musique de sa partie ne le suit pas.
      if (wantedAmbience === "plateau") { gameWant = null; themeCtl = null; }
      setUnderwater(false);
    }
    wantedAmbience = name;
    if (audio && !scene3D && ambience?.name !== name) {
      applyVolume();
      applyMix();
      startAmbience(name);
    }
  }

  // Collé à une antenne, on n'entend plus que la radio : l'ambiance et les bruits autour s'effacent.
  let focus = 0;
  let nearestRadio = 0;

  function applyMix(initial = false) {
    if (!audio) return;
    const ratio = desktopSound() ? settings.mix : { music: 1, ambience: 1, interactions: 1, players: 1, instruments: 1 };
    const apply = (bus, value) => {
      if (initial) bus.gain.value = value;
      else bus.gain.setTargetAtTime(value, now(), .15);
    };
    apply(musicBus, ratio.music * (1 - .77 * focus));
    apply(ambBus, ratio.ambience * .85 * (1 - focus));
    apply(sfxBus, ratio.interactions * (1 - .85 * focus));
    apply(otherBus, ratio.players * (1 - .85 * focus));
    apply(instrumentBus, ratio.instruments);
  }
  function setMix(channel, value) {
    if (!Object.hasOwn(settings.mix, channel) || !Number.isFinite(value)) return;
    settings.mix[channel] = clamp(value, 0, 1);
    save();
    if (channel === "music") setFocus(nearestRadio);
    if (channel === "soundboard" || channel === "music") applyVolume();
    applyMix();
  }
  // Compatibilité avec l'ancien panneau de mixage chargé par un cache.
  function mixStudio(ambient, effects, others, instruments) {
    const values = { ambience: ambient, interactions: effects, players: others, instruments };
    for (const [channel, value] of Object.entries(values)) settings.mix[channel] = level(value, settings.mix[channel]);
    applyMix();
  }
  function setFocus(value) {
    nearestRadio = clamp(value, 0, 1);
    const wanted = settings.radioVolume > 0 && !silent() ? nearestRadio : 0;
    if (Math.abs(wanted - focus) < 0.02) return;
    focus = wanted;
    applyMix();
  }

  // Sous l'eau, les aigus se perdent et le remous passe au premier plan.
  let underwater = false;
  let submerged = null;
  function setUnderwater(value) {
    if (value === underwater) return;
    underwater = value;
    if (!audio) return;
    muffle.frequency.setTargetAtTime(value ? 520 : 20000, now(), 0.08);
    if (!submerged && value && desktopSound()) {
      const bed = loop(ambBus, { freq: 210, type: "bandpass", q: 1.05, vol: 0 });
      const ripples = loop(ambBus, { freq: 460, type: "bandpass", q: 2.8, vol: 0 });
      submerged = { bed, ripples };
    }
    submerged?.bed.gain.gain.setTargetAtTime(value ? .38 : 0, now(), .11);
    submerged?.ripples.gain.gain.setTargetAtTime(value ? .15 : 0, now(), .14);
    roomResponse(roomPlace);
    radio.refresh();
  }

  // ---------- Immigré FM ----------

  // La grille : tous les sons d'Immigré Prod (les trois comptes SoundCloud, lus dans /api/tracks),
  // bout à bout depuis le 1er janvier 2026. Chaque tour passe tous les titres une fois, dans un ordre
  // mélangé différent à chaque tour. Tout le monde calcule le même titre et la même seconde avec
  // l'horloge du serveur : deux joueurs au pied de l'antenne entendent exactement la même chose.
  // Sans le catalogue (site injoignable), la radio se rabat sur cette liste.
  let PLAYLIST = [
    ["wwj", 334926], // Wild Wild James
    ["teamsexegaylgbtv2", 223702], // TEAM SEXE (Gay LGBT Remix) V2
    ["ouga-x-revive-v2", 214486], // OUGA x REVIVE V2
    ["lpsrequiem", 184246], // LPS Requiem
    ["lpslogisticsoriginal", 225646], // LPS Logistics (original)
    ["lpslogisticscabaretpop", 219966], // LPS Logistics (cabaret pop)
    ["sunnywesternoutrun", 156299], // Sunny Western OutRun
    ["cykablyat", 151366], // СУКА БЛЯТЬ
    ["fxximmigreprod", 152295], // FXXK IMMIGRE PROD
    ["lps2", 241926], // LPS 2
    ["lofi-aeem-2026-remix-8", 199846], // LOFI AEEM (2026 REMIX)
    ["epic-aeem-2026-remix-1", 164966], // EPIC AEEM (2026 REMIX)
    ["k-kom-kanet-2026-remix-3", 189766], // K Kom Kanet (2026 REMIX)
    ["ouga-ouga-remix-2026-6", 227206], // OUGA OUGA (REMIX 2026)
    ["sup_nono-outrun-2026-remix-2", 238406], // Sup_NoNo OutRun (2026 REMIX)
    ["bande-de-merde-2026-remix-7", 202206], // Bande De Merde (2026 REMIX)
    ["lps-2026-remix-10", 258686], // LPS (2026 REMIX)
    ["fafanou-grosse-merde-2026-remix-5", 159086], // Fafanou grosse merde (2026 REMIX)
    ["synthwave-aeem2026-remix-4", 224203], // SYNTHWAVE AEEM (2026 REMIX)
    ["le-bar-dansant-2026-remix-9", 202406], // Le Bar Dansant (2026 REMIX)
  ].map(([slug, ms]) => [`${RADIO_URL}/${slug}`, ms]);
  const ON_AIR_SINCE = Date.UTC(2026, 0, 1);
  let LOOP = PLAYLIST.reduce((sum, [, ms]) => sum + ms, 0);
  const trackUrl = (index) => PLAYLIST[index][0];

  // Le catalogue complet, lu une fois. Trié par numéro SoundCloud : la même liste chez tout le monde.
  let catalog = null;
  function loadCatalog() {
    catalog ||= fetch("/api/tracks")
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        const tracks = (data?.tracks || [])
          .filter((track) => /^https:\/\/soundcloud\.com\//.test(track.srcUrl || "") && Number(track.durationMs) > 30000)
          .sort((a, b) => String(a.soundcloudId).localeCompare(String(b.soundcloudId), "en", { numeric: true }));
        if (tracks.length < 2) return;
        // [page SoundCloud, durée, flux direct (/api/audio), format du flux (mp3 ou hls), titre]
        PLAYLIST = tracks.map((track) => [track.srcUrl, Number(track.durationMs), track.streamUrl || "", track.streamFormat || "", track.title || ""]);
        LOOP = PLAYLIST.reduce((sum, [, ms]) => sum + ms, 0);
        order = null;
      })
      .catch(() => {});
    return catalog;
  }

  // L'ordre d'un tour : un mélange tiré du numéro du tour (le même pour tous). Le premier titre
  // d'un tour n'est jamais le dernier du tour d'avant.
  function shuffled(round) {
    let seed = (round * 2654435761 + 12345) >>> 0;
    const random = () => {
      seed = (seed + 0x6d2b79f5) >>> 0;
      let t = seed;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const list = PLAYLIST.map((_, index) => index);
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  let order = null;
  function orderOf(round) {
    if (order?.round !== round) {
      const list = shuffled(round);
      const before = shuffled(round - 1);
      if (list.length > 1 && list[0] === before[before.length - 1]) [list[0], list[1]] = [list[1], list[0]];
      order = { round, list };
    }
    return order.list;
  }

  // Heure partagée en ms (app.js branche l'horloge du serveur ; à défaut, l'heure de l'appareil).
  let sharedNow = () => Date.now();
  function onAirNow(ahead = 0) {
    const since = sharedNow() + ahead - ON_AIR_SINCE;
    const round = Math.floor(since / LOOP);
    let left = since - round * LOOP;
    for (const index of orderOf(round)) {
      if (left < PLAYLIST[index][1]) return { index, at: left };
      left -= PLAYLIST[index][1];
    }
    return { index: 0, at: 0 };
  }

  // Immigré FM sur iPhone : le lecteur SoundCloud intégré (une iframe) ne s'y lance pas sans un toucher dans l'iframe même,
  // et iOS ignore son volume. On y joue donc le flux du morceau (/api/audio, le même que le lecteur de l'app) dans nos lecteurs
  // déjà « bénis » : un mp3 passe par le mixage (le volume suit la distance à l'antenne), un flux HLS (que le mixage de
  // Safari rendrait muet) joue tel quel et se coupe quand on s'éloigne.
  // ?radio-native : le même mode ailleurs, pour l'essayer.
  const NATIVE_RADIO = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
    || new URLSearchParams(location.search).has("radio-native");

  const radio = {
    native: NATIVE_RADIO,
    current: null,
    retriedAt: 0,
    unlocked: false,
    level: 0,
    frame: null,
    widget: null,
    ready: false,
    playing: false,
    quietSince: 0,
    sentVolume: -1,
    title: "",
    onTitle: null,
    loading: null,
    track: -1,
    switching: false,
    checkedAt: 0,

    // Niveau voulu (0 = loin de toute antenne, 1 = au pied), appelé à chaque image.
    set(level) {
      this.level = level;
      // iPhone, flux HLS : son volume ne baisse pas (iOS l'ignore) ; on ne l'entend donc que vraiment près d'une antenne.
      const hearing = this.native && this.current && this.current === radioPlayers.direct ? 0.12 : 0.01;
      if (level > hearing && settings.radioVolume > 0 && !silent() && this.unlocked) {
        this.quietSince = 0;
        this.ensure();
        if (this.ready) this.tune();
      } else if (this.playing) {
        if (!this.quietSince) this.quietSince = performance.now();
        else if (performance.now() - this.quietSince > 4000) this.pause();
      }
      this.refresh();
    },

    // Se cale sur la grille : bon titre, bonne seconde. Vérifié toutes les 5 s au plus (1 s tant que ça ne joue pas).
    pause() {
      if (this.native) this.current?.element.pause();
      else this.widget?.pause();
    },

    tune(force = false) {
      if (this.native) { this.tuneNative(force); return; }
      if (this.switching) return;
      const moment = performance.now();
      if (!force && moment - this.checkedAt < (this.playing ? 5000 : 1000)) return;
      this.checkedAt = moment;
      const { index, at } = onAirNow();
      if (index !== this.track) {
        this.switching = true;
        this.track = index;
        this.widget.load(trackUrl(index), {
          auto_play: false, visual: false, show_artwork: false, show_comments: false, show_user: false, show_reposts: false, hide_related: true,
          callback: () => {
            this.switching = false;
            this.sentVolume = -1;
            this.refresh();
            if (this.level > 0.01) this.widget.play();
          },
        });
        return;
      }
      if (!this.playing) { this.widget.play(); return; }
      // Rattrape le direct si on a vraiment dérivé. Chaque saut recharge le son (plusieurs secondes de silence) : on ne saute
      // donc qu'à coup sûr. Pas pendant que le lecteur charge (sa position n'avance pas : la lire ferait sauter pour rien,
      // et le saut rechargerait encore), seulement si l'écart se confirme d'une vérification à l'autre, jamais deux fois de
      // suite en moins de 20 s, et onglet caché, seulement si l'on est perdu de beaucoup. Exception : juste après le
      // lancement d'un titre (position presque nulle), on rejoint tout de suite le direct, comme à la vraie radio.
      this.widget.getPosition((position) => {
        const clockAt = performance.now();
        const live = onAirNow();
        const wanted = live.index === this.track ? live.at : null;
        const last = this.lastPosition;
        this.lastPosition = { position, at: clockAt, track: this.track };
        if (wanted === null) return;
        const drift = Math.abs(position - wanted);
        const joining = position < 1500 && wanted > 4000;
        const advancing = last && last.track === this.track && position - last.position > (clockAt - last.at) * 0.6;
        const limit = document.hidden ? 20000 : 4000;
        const settled = clockAt - (this.seekedAt || 0) > 20000;
        if (joining || (drift > limit && advancing && this.drifting && settled)) {
          this.widget.seekTo(wanted);
          this.seekedAt = clockAt;
          this.drifting = false;
          this.lastPosition = null;
        } else this.drifting = drift > limit && advancing;
      });
    },

    // Le même calage que tune(), avec nos lecteurs : bon morceau, bonne seconde, vérifié toutes les 5 s (1 s s'il ne joue pas).
    tuneNative(force) {
      const moment = performance.now();
      if (!force && moment - this.checkedAt < (this.playing ? 5000 : 1000)) return;
      this.checkedAt = moment;
      const { index, at } = onAirNow();
      const entry = PLAYLIST[index];
      if (!entry?.[2]) return;
      const player = radioPlayers[entry[3] === "mp3" ? "graph" : "direct"];
      if (!player) return;
      const { element } = player;
      if (index !== this.track || player !== this.current) {
        if (this.current && this.current !== player) this.current.element.pause();
        this.track = index;
        this.current = player;
        this.playing = false;
        this.lastPosition = null;
        this.listen(player);
        if (player === radioPlayers.graph && !player.source && audio) {
          player.source = audio.createMediaElementSource(element);
          player.gain = audio.createGain();
          player.gain.gain.value = 0;
          player.source.connect(player.gain);
          player.gain.connect(audio.destination);
        }
        element.src = entry[2];
        element.preload = "auto";
        // On arrive en cours de morceau, comme à la vraie radio.
        element.addEventListener("loadedmetadata", () => {
          const live = onAirNow();
          if (live.index === this.track) { try { element.currentTime = live.at / 1000; } catch {} }
        }, { once: true });
        this.sentVolume = -1;
        this.refresh();
        element.play().catch(() => {});
        if (entry[4] && entry[4] !== this.title) { this.title = entry[4]; this.onTitle?.(entry[4]); }
        return;
      }
      if (element.paused) { element.play().catch(() => {}); return; }
      // Rattrape le direct seulement si l'écart dépasse 6 s, et pas plus d'une fois toutes les 20 s (chaque saut recharge).
      if (element.readyState < 2 || element.seeking) return;
      const drift = Math.abs(element.currentTime * 1000 - at);
      if (drift > 6000 && moment - (this.seekedAt || 0) > 20000) {
        try { element.currentTime = at / 1000; } catch {}
        this.seekedAt = moment;
      }
    },

    // Les événements d'un de nos lecteurs, branchés une fois.
    listen(player) {
      if (player.listening) return;
      player.listening = true;
      const { element } = player;
      element.addEventListener("playing", () => { if (this.current === player) { this.playing = true; this.refresh(); } });
      element.addEventListener("pause", () => { if (this.current === player) this.playing = false; });
      element.addEventListener("ended", () => {
        if (this.current !== player) return;
        this.playing = false;
        this.track = -1;
        setTimeout(() => this.tune(true), 300);
      });
      // Le lien du flux a expiré (ils ne durent qu'un temps) : on relit le catalogue, une fois par minute au plus.
      element.addEventListener("error", () => {
        if (this.current !== player || !element.getAttribute("src") || element.src.startsWith("blob:")) return;
        this.playing = false;
        this.track = -1;
        const moment = performance.now();
        if (moment - this.retriedAt < 60000) return;
        this.retriedAt = moment;
        catalog = null;
        loadCatalog().then(() => this.tune(true));
      });
    },

    refresh() {
      if (!this.ready || this.switching) return;
      const out = silent() ? 0 : this.level ** 1.3 * settings.radioVolume ** 1.4 * desktopMasterLevel() * (underwater ? 0.35 : 1);
      if (this.native) {
        const player = this.current;
        if (!player) return;
        if (player.gain && audio) player.gain.gain.setTargetAtTime(out, audio.currentTime, 0.15);
        else player.element.volume = Math.max(0, Math.min(1, out));
        return;
      }
      const volume = Math.round(out * 100);
      if (Math.abs(volume - this.sentVolume) >= 2 || (volume === 0) !== (this.sentVolume === 0)) {
        this.sentVolume = volume;
        this.widget.setVolume(volume);
      }
    },

    ensure() {
      if (this.loading) return;
      if (this.native) {
        this.loading = loadCatalog().then(() => {
          this.ready = true;
          if (this.level > 0.01) this.tune(true);
        });
        return;
      }
      this.loading = Promise.all([loadScript("https://w.soundcloud.com/player/api.js"), loadCatalog()]).then(() => {
        const frame = document.createElement("iframe");
        frame.allow = "autoplay";
        frame.title = "Immigré FM";
        frame.hidden = true;
        this.track = onAirNow().index;
        frame.src = `https://w.soundcloud.com/player/?url=${encodeURIComponent(trackUrl(this.track))}&auto_play=false&visual=false&show_artwork=false&show_comments=false&show_user=false&show_reposts=false&hide_related=true`;
        document.body.append(frame);
        this.frame = frame;
        const widget = window.SC.Widget(frame);
        this.widget = widget;
        const { Events } = window.SC.Widget;
        widget.bind(Events.READY, () => {
          this.ready = true;
          this.sentVolume = -1;
          widget.setVolume(0);
          if (this.level > 0.01) this.tune(true);
        });
        widget.bind(Events.PLAY, () => {
          this.playing = true;
          this.refresh();
          // On arrive en cours de morceau, comme à la vraie radio.
          this.checkedAt = 0;
          setTimeout(() => this.tune(true), 400);
          widget.getCurrentSound((sound) => {
            if (sound?.title && sound.title !== this.title) {
              this.title = sound.title;
              this.onTitle?.(sound.title);
            }
          });
        });
        widget.bind(Events.PAUSE, () => { this.playing = false; });
        // Fin du morceau : on passe à ce que la grille diffuse maintenant.
        widget.bind(Events.FINISH, () => {
          this.playing = false;
          const now = onAirNow();
          const wait = now.index === this.track ? PLAYLIST[now.index][1] - now.at + 150 : 0;
          setTimeout(() => this.tune(true), Math.min(wait, 3000));
        });
      }).catch(() => {});
    },
  };

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      if (window.SC?.Widget) { resolve(); return; }
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
  }

  // ---------- Le train d'Armadillo 3D ----------
  /* Armadillo en 3D (/monde/3d/) n'a pas de son à lui : c'est ce moteur qui le joue, avec les réglages du Kafmonde (volume, coupure,
     panneau du son). Dans le Kafmonde, la 3D est un cadre posé sur la page (le train fantôme, maps/armagare.js) : elle nous envoie à
     chaque image l'état de son train et de celui qui écoute (armadillo3d:son) ; ouverte seule, elle charge ce fichier et nous le passe
     directement (train3d.recevoir). Pendant ce temps, les bruits de la carte 2D se taisent (on n'y est plus) : on entend l'ambiance
     d'Armadillo et son air western, et le train.
     Rien n'est minuté d'avance : tout se cale sur ce que fait vraiment le train de la 3D. Sa vitesse, la distance qu'il a faite et
     l'angle de ses roues arrivent à chaque image ; on prolonge ce mouvement d'un dixième de seconde et l'on programme, à l'instant
     juste, ce qui tombe dedans :
     - un coup d'échappement à chaque quart de tour des roues motrices (quatre par tour, quand les bielles passent aux points morts),
       lourd quand il tire, plus léger en ligne, aucun quand le mécanicien a fermé le régulateur (il roule sur son élan, on entend
       les bielles) ; au démarrage, les purgeurs crachent à chaque coup ;
     - le battement de chaque essieu sur chaque joint des rails (un rail tous les 9,14 m, les 30 pieds de l'époque), là où il est : sourd,
       ils se fondent (voir JOINTS) ;
     - le roulement, le frottement des sabots, le cri des freins qui monte quand il va s'arrêter, et se tait à l'arrêt pile ;
     - à l'arrêt : l'air des freins qui s'échappe, la pompe à air qui bat, la soupape qui lâche, la chaudière qui frémit ;
     - les attelages qui se tendent un à un au départ (la rame part wagon après wagon) et qui se tassent à l'arrêt.
     La 3D décide du sifflet (avant le tunnel, en approchant de la gare, deux coups au départ), de la cloche et des portes.
     Tout est placé : la distance (plus faible, plus sourd), le côté, l'effet Doppler du sifflet quand il passe devant soi ; dans la
     voiture, la loco n'est plus qu'un grondement devant, ce sont les roues sous soi qui battent ;
     dans le tunnel, tout résonne ; contre la roche de l'éperon, un écho. */
  const C_SON = 343;
  // Le bruit blanc et le bruit brun d'un contexte (le moteur peut jouer hors ligne, dans un autre contexte que celui du Kafmonde).
  function bruitsPour(ctx) {
    const faire = (brun) => {
      const n = ctx.sampleRate * 3;
      const b = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = b.getChannelData(0);
      let l = 0;
      for (let i = 0; i < n; i += 1) {
        const w = Math.random() * 2 - 1;
        if (brun) { l = (l + 0.02 * w) / 1.02; d[i] = l * 3.5; } else d[i] = w;
      }
      return b;
    };
    return { blanc: faire(false), brun: faire(true) };
  }
  /* La résonance du tunnel : un boyau étroit de roche (5,6 m) ; les premiers échos rebondissent d'une paroi à l'autre (un battement
     de 16 ms), puis tout se fond en une traîne de deux secondes qui s'assourdit. */
  function reponseTunnel(ctx) {
    const sr = ctx.sampleRate, n = Math.floor(sr * 2.4);
    const b = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c += 1) {
      const d = b.getChannelData(c);
      let l = 0;
      for (let i = 0; i < n; i += 1) {
        const t = i / sr;
        const k = 0.35 + 0.6 * Math.min(1, t / 1.2);
        l += (Math.random() * 2 - 1 - l) * (1 - k);
        const battement = t < 0.25 ? 1 + 2.2 * Math.max(0, Math.cos((t / 0.0163) * Math.PI * 2 + c)) : 1;
        d[i] = l * battement * Math.exp(-t * 2.9) * (t < 0.006 ? t / 0.006 : 1);
      }
    }
    return b;
  }
  // Quand x(Δ) = x0 + v Δ + a Δ² / 2 atteint cible en avançant (Δ ≥ −0,05), ou Infinity.
  function quandAtteint(x0, v, a, cible) {
    const r = cible - x0;
    if (Math.abs(a) < 1e-4) return v > 1e-4 ? r / v : Infinity;
    const disc = v * v + 2 * a * r;
    if (disc < 0) return Infinity;
    // La racine où il avance encore (sa vitesse v + a t y vaut √disc ≥ 0), écrite sans soustraire deux nombres voisins.
    const s = Math.sqrt(disc);
    const t = v + s > 1e-9 ? (2 * r) / (v + s) : Infinity;
    return t >= -0.05 ? t : Infinity;
  }

  /* Le moteur, dans un contexte (celui du Kafmonde, ou un OfflineAudioContext pour les essais). quand(t) : l'instant du contexte qui
     correspond à t (ms, horloge commune performance.timeOrigin + now) ; journal : un tableau où l'on note ce qu'on programme. */
  function moteurTrain3D(ctx, sortie, { bruits, quand, journal = null, horsLigne = false }) {
    const AVANCE = 0.12;
    const RAIL = 9.144;
    const tot = () => (horsLigne ? -1 : ctx.currentTime);
    const lisse = (p, v, t, tau = 0.05) => p.setTargetAtTime(v, Math.max(t, tot() + 0.001), tau);
    let tMsg = 0;
    const noter = (t, nom, x) => { if (journal) journal.push([Math.round(tMsg + (t - tCtx) * 1000), nom, x]); };
    let tCtx = 0;
    // ---- Le câblage : une sortie qui écrase un peu les crêtes, une résonance de tunnel, un écho de roche.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 12;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.004;
    comp.release.value = 0.25;
    const general = ctx.createGain();
    general.gain.value = 0;
    comp.connect(general);
    general.connect(sortie);
    const conv = ctx.createConvolver();
    conv.buffer = reponseTunnel(ctx);
    const envoiTunnel = ctx.createGain();
    envoiTunnel.gain.value = 0;
    envoiTunnel.connect(conv);
    conv.connect(comp);
    const echo = ctx.createDelay(1.5);
    echo.delayTime.value = 0.46;
    const filtreEcho = ctx.createBiquadFilter();
    filtreEcho.type = "lowpass";
    filtreEcho.frequency.value = 1900;
    const reprise = ctx.createGain();
    reprise.gain.value = 0.32;
    const envoiEcho = ctx.createGain();
    envoiEcho.gain.value = 0;
    envoiEcho.connect(echo);
    echo.connect(filtreEcho);
    filtreEcho.connect(reprise);
    reprise.connect(echo);
    filtreEcho.connect(comp);
    // Une source placée : son gain de distance, l'air qui mange les aigus (et les parois de la voiture), son côté.
    function placee() {
      const entree = ctx.createGain();
      const g = ctx.createGain();
      g.gain.value = 0;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 12000;
      lp.Q.value = 0.5;
      const pan = ctx.createStereoPanner();
      entree.connect(g);
      g.connect(lp);
      lp.connect(pan);
      pan.connect(comp);
      pan.connect(envoiTunnel);
      pan.connect(envoiEcho);
      return { entree, g, lp, pan };
    }
    const loco = placee();
    const roues = placee();
    // Les claquements des joints ont chacun leur place ; ils passent tous par ce filtre (étouffés dans une maison).
    const clics = ctx.createBiquadFilter();
    clics.type = "lowpass";
    clics.frequency.value = 14000;
    const clicsG = ctx.createGain();
    clics.connect(clicsG);
    clicsG.connect(comp);
    clicsG.connect(envoiTunnel);
    clicsG.connect(envoiEcho);
    // L'intérieur de la voiture : sa caisse qui gronde, sans place (on est dedans).
    const caisse = ctx.createGain();
    caisse.gain.value = 0;
    caisse.connect(comp);
    caisse.connect(envoiTunnel);

    const boucle = (buf, out, { type = "lowpass", f = 400, q = 0.7, vol = 0 } = {}) => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const fl = ctx.createBiquadFilter();
      fl.type = type;
      fl.frequency.value = f;
      fl.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = vol;
      src.connect(fl);
      fl.connect(g);
      g.connect(out);
      src.start(0, Math.random() * 2);
      return { src, fl, g };
    };
    const roulement = boucle(bruits.brun, roues.entree, { f: 120 });
    const chant = boucle(bruits.blanc, roues.entree, { type: "bandpass", f: 1100, q: 2.2 });
    const sabots = boucle(bruits.blanc, roues.entree, { type: "bandpass", f: 2900, q: 0.9 });
    const fremit = boucle(bruits.blanc, loco.entree, { type: "highpass", f: 4200 });
    const foyer = boucle(bruits.brun, loco.entree, { f: 110 });
    const grondement = boucle(bruits.brun, caisse, { f: 150, q: 0.9 });
    // Le cri des freins : deux sifflements de fonte qui frottent, qui tremblent un peu.
    const cri = ctx.createGain();
    cri.gain.value = 0;
    cri.connect(roues.entree);
    const cris = [2870, 3415].map((f, i) => {
      const o = ctx.createOscillator();
      o.frequency.value = f;
      const l = ctx.createOscillator();
      l.frequency.value = 11 + i * 4.3;
      const lg = ctx.createGain();
      lg.gain.value = f * 0.012;
      l.connect(lg);
      lg.connect(o.frequency);
      const g = ctx.createGain();
      g.gain.value = i ? 0.5 : 0.8;
      o.connect(g);
      g.connect(cri);
      o.start(0);
      l.start(0);
      return o;
    });

    // ---- Les briques (temps absolus du contexte).
    function souffle(out, t, { dur, vol, type = "bandpass", f = 1000, f1, q = 1, attaque = 0.008, brun = false, forme = "exp" }) {
      const src = ctx.createBufferSource();
      src.buffer = brun ? bruits.brun : bruits.blanc;
      src.loop = true;
      const fl = ctx.createBiquadFilter();
      fl.type = type;
      fl.Q.value = q;
      fl.frequency.setValueAtTime(f, t);
      if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attaque);
      if (forme === "plat") g.gain.setValueAtTime(Math.max(0.0002, vol), t + Math.max(attaque, dur - 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(fl);
      fl.connect(g);
      g.connect(out);
      src.start(t, Math.random() * 2.5);
      src.stop(t + dur + 0.05);
    }
    function ton(out, t, { type = "sine", f0, f1 = f0, dur, vol, attaque = 0.004 }) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attaque);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(out);
      o.start(t);
      o.stop(t + dur + 0.05);
      return o;
    }
    const placeIci = (gain, pan, out = clics) => {
      const g = ctx.createGain();
      g.gain.value = gain;
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      g.connect(p);
      p.connect(out);
      return g;
    };

    // ---- L'état reçu de la 3D.
    let geo = { essieux: [], cheminee: -1.9, longueur: 60, attelages: [], RM: 0.8, rail: RAIL };
    let tr = null, ec = null;
    let rythme = 1;
    let precedent = null;
    let dernierK = null, dernierAng = 0;
    let derniersJ = [];
    let dernierD = 0;
    let arretDepuis = -1, soupapeFaite = false, pompeProchaine = 0, pompeN = 0;
    let cloche = false, clocheProchaine = 0, clocheN = 0;
    const sifflets = [];
    let actif = false;
    // Où est un point de la voie (à s le long d'elle) pour celui qui écoute : distance, côté, Doppler.
    function lieu(s, vSource) {
      const ds = s - ec.s;
      const r = Math.max(1, Math.hypot(ds, ec.h));
      const pan = clamp((ec.lat + ds * ec.dr) / Math.max(r, 3), -1, 1) * 0.85;
      const doppler = clamp((C_SON + ec.vs * (ds / r)) / (C_SON + vSource * (ds / r)), 0.8, 1.25);
      return { r, pan, doppler };
    }
    const gainDe = (r, r0) => r0 / (r0 + r);
    const airDe = (r) => clamp(15000 * Math.exp(-r / 160), 900, 15000);

    // Un coup d'échappement : le jet de vapeur dans la cheminée. force : le régulateur ; periode : jusqu'au suivant.
    function coup(t, k, force, periode, purge, D) {
      const accent = [1, 0.74, 0.9, 0.68][((k % 4) + 4) % 4];
      const vite = clamp(periode / 0.11, 0.25, 1);
      const dur = clamp(periode * 0.75, 0.05, 0.42);
      const v = 0.42 * force * accent * Math.sqrt(vite);
      souffle(loco.entree, t, { dur, vol: v, f: (430 + 420 * force) * D, q: 0.85, attaque: 0.006 });
      souffle(loco.entree, t, { dur: dur * 0.6, vol: v * 0.32, type: "highpass", f: 2600 * D, attaque: 0.004 });
      if (periode > 0.12) ton(loco.entree, t, { f0: 92 * D, f1: 48 * D, dur: Math.min(0.16, dur), vol: 0.34 * force * accent });
      if (purge > 0) souffle(loco.entree, t + 0.02, { dur: 0.5, vol: 0.16 * purge, type: "highpass", f: 3300 * D, attaque: 0.03 });
      noter(t, "coup", k);
    }
    // Le régulateur fermé : on n'entend que les bielles qui cognent, un peu, à chaque demi-tour.
    function bielle(t, D) {
      ton(loco.entree, t, { type: "triangle", f0: 620 * D, f1: 420 * D, dur: 0.05, vol: 0.05 });
      souffle(loco.entree, t, { dur: 0.04, vol: 0.05, f: 1600 * D, q: 3 });
    }
    // Une roue sur un joint, assourdie (le défaut, voir JOINTS) : pas de claque, un battement grave qui monte sans attaque et s'éteint
    // lentement ; les quatre essieux d'un bout de voiture (0,1 s d'écart à pleine allure) s'y fondent en une seule houle qu'on ne compte plus.
    // Dans la voiture, il monte par le plancher ; dehors, on ne l'entend qu'à peine sous le roulement (toute la rame passe : bien plus d'essieux).
    function battement(t, g, pan, vit, dans) {
      const out = placeIci(g, pan);
      const k = Math.pow(clamp(vit / 12, 0.08, 1.15), 0.7) * (0.85 + 0.3 * Math.random()) * (0.56 + 0.44 * dans);
      const monte = 0.03 + 0.02 * Math.random(), tient = 0.11, fin = t + monte + tient * 5;
      const enveloppe = (gain, v) => {
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(v, t + monte);
        gain.gain.setTargetAtTime(0, t + monte, tient);
      };
      const src = ctx.createBufferSource();
      src.buffer = bruits.brun;
      src.loop = true;
      const fl = ctx.createBiquadFilter();
      fl.type = "lowpass";
      fl.frequency.value = 210;
      fl.Q.value = 0.6;
      const g1 = ctx.createGain();
      enveloppe(g1, 0.375 * k);
      src.connect(fl);
      fl.connect(g1);
      g1.connect(out);
      src.start(t, Math.random() * 2.5);
      src.stop(fin);
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(72, t);
      o.frequency.exponentialRampToValueAtTime(52, t + monte + tient * 3);
      const g2 = ctx.createGain();
      enveloppe(g2, 0.165 * k);
      o.connect(g2);
      g2.connect(out);
      o.start(t);
      o.stop(fin);
    }
    // Une roue sur un joint, jouée sèche (?joints=sec, l'ancienne) : le choc (une claque sèche), la caisse qui répond, et dans la voiture les vitres qui tremblent.
    function joint(t, g, pan, vit, dans, monCar) {
      const out = placeIci(g, pan);
      const k = Math.pow(clamp(vit / 12, 0.08, 1.15), 0.7);
      souffle(out, t, { dur: 0.035, vol: 0.5 * k, f: 1900, q: 1.1, attaque: 0.0015 });
      ton(out, t, { type: "triangle", f0: 150, f1: 70, dur: 0.07, vol: 0.42 * k, attaque: 0.002 });
      if (dans && monCar) {
        ton(out, t, { f0: 70, f1: 45, dur: 0.12, vol: 0.32 * k, attaque: 0.003 });
        for (let i = 0; i < 3; i += 1) souffle(out, t + 0.02 + i * 0.023 + Math.random() * 0.01, { dur: 0.018, vol: 0.06 * k, f: 3600, q: 4, attaque: 0.001 });
      }
    }
    // Un attelage qui se tend ou se tasse : un choc de fer, sourd, qui sonne un peu.
    function attelage(t, s, vol) {
      const L = lieu(s, 0);
      const out = placeIci(vol * gainDe(L.r, 6) * (ec.dedans ? 0.8 : 1), L.pan);
      souffle(out, t, { dur: 0.09, vol: 0.5, f: 850, q: 2.5, attaque: 0.002 });
      ton(out, t, { type: "triangle", f0: 210, f1: 150, dur: 0.16, vol: 0.4 });
      ton(out, t, { f0: 1240, dur: 0.3, vol: 0.05 });
      ton(out, t, { f0: 1835, dur: 0.2, vol: 0.035 });
      noter(t, "attelage", Math.round(s));
    }
    // La cloche de la loco : elle se balance, le battant frappe d'un côté puis de l'autre.
    function frappe(t, n) {
      const f = 468;
      const v = n % 2 ? 0.45 : 0.6;
      [[0.5, 0.05, 3.2], [1, 0.11, 2.4], [1.19, 0.06, 1.6], [1.5, 0.04, 1.4], [2.0, 0.07, 1.1], [2.51, 0.03, 0.7], [2.66, 0.025, 0.6], [3.01, 0.02, 0.5]]
        .forEach(([m, vol, dur]) => ton(loco.entree, t, { f0: f * m * (1 + (n % 2) * 0.0015), dur, vol: vol * v, attaque: 0.002 }));
      noter(t, "cloche", n);
    }
    // Le sifflet : trois tuyaux d'un accord mineur, un souffle dessous ; la note monte en s'ouvrant, retombe en se fermant.
    function sifflet(t, dur) {
      const out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, t);
      out.gain.exponentialRampToValueAtTime(1, t + 0.07);
      out.gain.setValueAtTime(1, t + Math.max(0.08, dur - 0.16));
      out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      out.connect(loco.entree);
      const voix = [];
      [247, 293.7, 370].forEach((f, i) => {
        const o = ctx.createOscillator();
        o.type = "sawtooth";
        o.frequency.setValueAtTime(f * 0.93, t);
        o.frequency.exponentialRampToValueAtTime(f, t + 0.14);
        o.frequency.setValueAtTime(f, t + Math.max(0.15, dur - 0.14));
        o.frequency.exponentialRampToValueAtTime(f * 0.975, t + dur);
        const tuyau = ctx.createBiquadFilter();
        tuyau.type = "lowpass";
        tuyau.frequency.value = f * 3.2;
        tuyau.Q.value = 1.4;
        const g = ctx.createGain();
        g.gain.value = 0.17 - i * 0.03;
        const vib = ctx.createOscillator();
        vib.frequency.value = 4.6 + i * 0.7;
        const vg = ctx.createGain();
        vg.gain.value = f * 0.004;
        vib.connect(vg);
        vg.connect(o.frequency);
        o.connect(tuyau);
        tuyau.connect(g);
        g.connect(out);
        o.start(t);
        vib.start(t);
        o.stop(t + dur + 0.1);
        vib.stop(t + dur + 0.1);
        voix.push({ o, f });
      });
      souffle(out, t, { dur, vol: 0.1, f: 2000, q: 1.3, attaque: 0.05, forme: "plat" });
      sifflets.push({ voix, fin: t + dur + 0.1, d: 1 });
      noter(t, "sifflet", +dur.toFixed(2));
    }
    // L'air des freins qui s'échappe, à l'arrêt ; au départ, plus court (on desserre).
    function air(t, long) {
      souffle(loco.entree, t, { dur: long ? 2.4 : 1.1, vol: long ? 0.22 : 0.13, f: 2400, f1: 700, q: 0.7, attaque: 0.02 });
      souffle(roues.entree, t + 0.05, { dur: long ? 1.8 : 0.8, vol: long ? 0.1 : 0.06, type: "highpass", f: 3000, attaque: 0.05 });
      noter(t, long ? "air" : "desserre", 0);
    }
    // La pompe à air de Westinghouse, sur le flanc de la chaudière : le piston qui cogne, puis la vapeur qui s'en va.
    function pompe(t) {
      ton(loco.entree, t, { type: "triangle", f0: 180, f1: 120, dur: 0.12, vol: 0.12 });
      souffle(loco.entree, t, { dur: 0.1, vol: 0.08, f: 900, q: 2, attaque: 0.004 });
      souffle(loco.entree, t + 0.32, { dur: 0.32, vol: 0.06, f: 1500, f1: 900, q: 1, attaque: 0.02 });
      noter(t, "pompe", pompeN);
    }
    function soupape(t) {
      souffle(loco.entree, t, { dur: 4.2, vol: 0.2, type: "highpass", f: 3400, attaque: 0.12, forme: "plat" });
      souffle(loco.entree, t, { dur: 4.2, vol: 0.12, f: 2350, q: 5, attaque: 0.1, forme: "plat" });
      noter(t, "soupape", 0);
    }
    // Les portes de la voiture : le loquet, puis le battant de bois.
    function porte(t, s) {
      const L = lieu(s, 0);
      const out = placeIci(gainDe(L.r, 5), L.pan);
      ton(out, t, { type: "square", f0: 1400, f1: 900, dur: 0.03, vol: 0.04 });
      souffle(out, t + 0.18, { dur: 0.12, vol: 0.4, f: 420, q: 1.5, attaque: 0.003, brun: true });
      ton(out, t + 0.18, { type: "triangle", f0: 130, f1: 80, dur: 0.14, vol: 0.32 });
      noter(t, "porte", Math.round(s));
    }
    function grincement(t, vol) {
      const o = ton(caisse, t, { type: "sawtooth", f0: 180 + Math.random() * 120, f1: 150 + Math.random() * 200, dur: 0.25 + Math.random() * 0.3, vol, attaque: 0.06 });
      void o;
    }

    function recevoir(m) {
      const T = quand(m.t);
      tMsg = m.t;
      tCtx = T;
      if (m.geo) {
        geo = { ...geo, ...m.geo };
        derniersJ = geo.essieux.map(() => null);
      }
      if (!actif) {
        actif = true;
        lisse(general.gain, 1, T, 0.15);
      }
      if (precedent && m.ts !== undefined && precedent.ts !== undefined && m.t > precedent.t) {
        // La 3D ralentit quand elle peine (son pas d'image est borné) : on prolonge le mouvement à son rythme à elle.
        const r = clamp(((m.ts - precedent.ts) * 1000) / (m.t - precedent.t), 0.2, 1.3);
        rythme += (r - rythme) * 0.25;
      }
      tr = m.tr;
      ec = m.ec;
      const piece = Boolean(ec.piece);
      const vu = tr.present;
      const present = vu && !piece;
      const v = tr.v * rythme;
      const a = tr.a * rythme * rythme;
      const dans = clamp(ec.dedans || 0, 0, 1);

      // Les lieux : la cheminée, le bout de la rame le plus proche (le roulement).
      const sLoco = tr.d + geo.cheminee;
      const Lc = lieu(sLoco, tr.v);
      const sProche = clamp(ec.s, tr.d - geo.longueur, tr.d);
      const Lr = lieu(sProche, tr.v);
      const etouffe = piece ? 0.3 : 1;
      const tunL = (ec.tunL || 0) * (1 - (ec.tun || 0));
      lisse(loco.g.gain, (vu ? 1 : 0) * gainDe(Lc.r, dans ? 7 : 11) * (dans ? 0.5 : 1) * etouffe * (1 - 0.45 * tunL), T);
      lisse(loco.lp.frequency, Math.min(airDe(Lc.r), dans ? 650 : 15000, piece ? 380 : 15000, tunL > 0.5 ? 1200 : 15000), T);
      lisse(loco.pan.pan, dans ? 0 : Lc.pan, T, 0.08);
      lisse(roues.g.gain, (present ? 1 : 0) * gainDe(Lr.r, dans ? 5 : 8) * (dans ? 0.65 : 1) * etouffe, T);
      lisse(roues.lp.frequency, Math.min(airDe(Lr.r), dans ? 900 : 15000, piece ? 380 : 15000), T);
      lisse(roues.pan.pan, dans ? 0 : Lr.pan, T, 0.08);
      lisse(clics.frequency, piece ? 380 : dans ? 4200 : 14000, T);
      lisse(clicsG.gain, etouffe, T);
      lisse(envoiTunnel.gain, 0.6 * (ec.tun || 0) + 0.35 * tunL, T, 0.2);
      lisse(envoiEcho.gain, 0.4 * (ec.ech || 0) * (1 - (ec.tun || 0)), T, 0.3);

      // Le roulement : un grondement qui monte avec la vitesse ; le chant des rails, plus haut, à pleine allure.
      const vk = clamp(tr.v / 15, 0, 1.3);
      lisse(roulement.g.gain, present ? 0.5 * Math.pow(vk, 1.1) : 0, T, 0.1);
      lisse(roulement.fl.frequency, 80 + 34 * tr.v, T, 0.1);
      lisse(roulement.src.playbackRate, Lr.doppler, T, 0.1);
      lisse(chant.g.gain, present ? 0.07 * vk * vk : 0, T, 0.15);
      lisse(chant.fl.frequency, (900 + 30 * tr.v) * Lr.doppler, T, 0.1);
      // Les freins : les sabots qui frottent tant qu'il freine ; le cri, aux dernières secondes, qui se tait à l'arrêt pile.
      const frein = present ? clamp(tr.frein || 0, 0, 1) : 0;
      const roule = tr.v > 0.02 && tr.etat === "roule";
      lisse(sabots.g.gain, roule ? frein * (0.03 + 0.06 * clamp(tr.v / 10, 0, 1)) : 0, T, 0.08);
      const criK = roule ? frein * clamp((4.8 - tr.v) / 3.6, 0, 1) * clamp(tr.v / 0.25, 0, 1) : 0;
      lisse(cri.gain, 0.05 * criK, T, roule ? 0.12 : 0.03);
      cris.forEach((o, i) => lisse(o.frequency, (i ? 3415 : 2870) * (1 - 0.04 * (1 - clamp(tr.v / 4, 0, 1))), T, 0.2));
      // La chaudière qui frémit, le feu.
      lisse(fremit.g.gain, present ? (tr.etat === "arret" ? 0.022 : 0.01) : 0, T, 0.4);
      lisse(foyer.g.gain, present ? 0.07 : 0, T, 0.4);
      // Dans la voiture : sa caisse qui gronde avec la vitesse, le bois qui travaille.
      lisse(grondement.g.gain, present && dans ? 0.28 * Math.pow(vk, 0.9) : 0, T, 0.15);
      lisse(caisse.gain, piece ? 0 : 1, T);
      if (present && dans && tr.v > 2 && Math.random() < (m.dt || 0.016) * 0.35 * vk) grincement(T + Math.random() * 0.1, 0.012 + 0.02 * Math.random());

      // Les sifflets en cours suivent l'effet Doppler.
      for (let i = sifflets.length - 1; i >= 0; i -= 1) {
        const s = sifflets[i];
        if (s.fin < T) { sifflets.splice(i, 1); continue; }
        if (Math.abs(s.d - Lc.doppler) > 0.0005) {
          s.d = Lc.doppler;
          for (const x of s.voix) x.o.detune.setTargetAtTime(1200 * Math.log2(Lc.doppler), Math.max(T, tot() + 0.001), 0.05);
        }
      }

      // Les événements que la 3D a décidés (sifflet, cloche, portes).
      for (const [te, nom, x] of m.ev || []) {
        const t = Math.max(quand(te), tot() + 0.005);
        if (nom === "sifflet") for (const [o, d] of x) sifflet(t + o, d);
        else if (nom === "cloche") { if (x && !cloche) { cloche = true; clocheProchaine = t; } else if (!x) cloche = false; }
        else if (nom === "porte") porte(t, x);
        else if (nom === "desserre") air(t, false);
      }

      // Les sauts (la rame reposée ailleurs) : on repart de là, sans rejouer ce qu'on a sauté.
      const saut = Math.abs(tr.d - dernierD) > 40 || Math.abs(tr.ang - dernierAng) > 40;
      dernierD = tr.d;
      if (saut || dernierK === null) {
        dernierK = Math.floor(tr.ang / ((Math.PI / 2) * geo.RM));
        derniersJ = geo.essieux.map((o) => Math.floor((tr.d + o) / geo.rail));
      }
      dernierAng = tr.ang;

      // L'arrêt et le départ.
      const avant = precedent?.tr;
      if (avant && present) {
        if (avant.etat === "roule" && tr.etat === "arret") {
          air(T + 0.05, true);
          // Les attelages se tassent, de la loco vers la queue, très vite.
          geo.attelages.forEach((o, i) => attelage(T + 0.04 + i * 0.07, tr.d + o, 0.45));
          arretDepuis = T;
          soupapeFaite = false;
          pompeProchaine = T + 1.6;
          pompeN = 0;
        }
        if (avant.etat === "arret" && tr.etat === "roule" && !tr.retenu) {
          // La rame se tend : chaque attelage a un peu de jeu ; le wagon suivant ne part que quand il est rattrapé.
          const aa = Math.max(0.05, a || 0.42);
          geo.attelages.forEach((o, i) => {
            const dt = Math.sqrt((2 * 0.09 * (i + 1)) / aa);
            attelage(T + dt, tr.d + o, 0.55);
          });
          arretDepuis = -1;
        }
      }
      if (tr.etat !== "arret") arretDepuis = -1;

      if (present && !piece) {
        const fin = AVANCE;
        // Les coups d'échappement, à chaque quart de tour des roues motrices.
        const Q = (Math.PI / 2) * geo.RM;
        const angFin = tr.ang + v * fin + 0.5 * a * fin * fin;
        const force = clamp(tr.reg || 0, 0, 1);
        const purge = clamp(tr.purge || 0, 0, 1);
        let garde = 0;
        while ((dernierK + 1) * Q <= angFin && garde++ < 40) {
          dernierK += 1;
          const dt = quandAtteint(tr.ang, v, a, dernierK * Q);
          if (!Number.isFinite(dt)) break;
          const t = T + dt;
          if (t < tot() - 0.03) continue;
          const periode = Q / Math.max(0.05, tr.v + a * dt);
          if (force > 0.02 || purge > 0.02) coup(Math.max(t, tot() + 0.002), dernierK, Math.max(force, purge * 0.6), periode, purge, Lc.doppler);
          else if (tr.v > 0.6 && dernierK % 2 === 0) bielle(Math.max(t, tot() + 0.002), Lc.doppler);
        }
        // Les joints : chaque essieu, à chaque rail (sauf ?joints=aucun : on n'en garde que le compte, pour ne rien rejouer si on les remet).
        if (joints === "aucun") derniersJ = geo.essieux.map((o) => Math.floor((tr.d + o) / geo.rail));
        else if (tr.v > 0.12) {
          for (let i = 0; i < geo.essieux.length; i += 1) {
            const o = geo.essieux[i];
            const s0 = tr.d + o;
            const sFin = s0 + v * fin + 0.5 * a * fin * fin;
            let n = derniersJ[i] ?? Math.floor(s0 / geo.rail);
            let g2 = 0;
            while ((n + 1) * geo.rail <= sFin && g2++ < 4) {
              n += 1;
              const dt = quandAtteint(s0, v, a, n * geo.rail);
              if (!Number.isFinite(dt)) break;
              const t = T + dt;
              if (t < tot() - 0.03) continue;
              const L = lieu(n * geo.rail, tr.v);
              const monCar = dans && Math.abs(n * geo.rail - ec.s) < 7;
              const g = dans ? gainDe(L.r, 3.2) * (monCar ? 0.8 : 0.45) : gainDe(L.r, 5);
              if (g < 0.03) continue;
              if (joints === "sec") joint(Math.max(t, tot() + 0.002), g, dans ? L.pan * 0.3 : L.pan, tr.v, dans, monCar);
              else battement(Math.max(t, tot() + 0.002), g, dans ? L.pan * 0.3 : L.pan, tr.v, dans);
              if (L.r < 12) noter(t, "joint", i);
            }
            derniersJ[i] = n;
          }
        }
        // La cloche.
        if (cloche) {
          while (clocheProchaine < T + fin) {
            frappe(Math.max(clocheProchaine, tot() + 0.002), clocheN);
            clocheN += 1;
            clocheProchaine += 0.62;
          }
        }
        // À quai : la pompe à air qui bat, de plus en plus lentement ; la soupape, une fois.
        if (arretDepuis >= 0) {
          while (pompeProchaine < T + fin) {
            pompe(Math.max(pompeProchaine, tot() + 0.002));
            pompeN += 1;
            pompeProchaine += 1.15 + Math.min(1.3, pompeN * 0.07);
          }
          if (!soupapeFaite && T - arretDepuis > 14) { soupapeFaite = true; soupape(T); }
        }
      }
      precedent = m;
    }
    // Plus rien ne vient (la 3D est partie) : tout s'éteint.
    function taire(t = tot()) {
      actif = false;
      lisse(general.gain, 0, t, 0.25);
    }
    return { recevoir, taire, get actif() { return actif; } };
  }

  /* Le train 3D dans le Kafmonde : le moteur sur notre contexte, branché sur le volume général (il suit le volume et la coupure).
     Pendant que la 3D joue, les bruits de la carte 2D se taisent et l'ambiance devient celle d'Armadillo ; quand la 3D se tait
     (le cadre est retiré), on rend la main à la carte. */
  const train3d = (() => {
    let moteur = null, source = null, attente = 0, ancienne = null, dernier = 0, sortie = null;
    /* L'ambiance d'Armadillo 3D : dehors, celle d'Armadillo (le vent, les cigales ou les grillons, un corbeau, le coyote la nuit) ; au
       saloon, la salle (sans son piano mécanique) ; dans les autres maisons, une pièce calme. L'air western de la zone continue dessous.
       Le piano du saloon est celui de la 3D (moteurPiano3D) : il ne joue que quand quelqu'un est assis au piano, et ne s'entend que du
       saloon, de son porche et devant ses battants, d'après la place du perso (3d/pianistes.js, ecoute). */
    let lieuVu = null, piano = null, pianoMuet = 0;
    const airsDuPiano = new Map();
    const ambianceDe = (lieu) => (!lieu ? "armadillo" : lieu === "saloon" ? "saloon" : "sherif");
    function arreterPiano() {
      piano?.taire();
      piano = null;
      pianoMuet = 0;
    }
    function pianoDu3D(pi) {
      if (!pi) return;
      if (pi.airs) for (const [id, a] of Object.entries(pi.airs)) airsDuPiano.set(id, a);
      const entendu = pi.qui && pi.k > 0;
      if (entendu && !piano) piano = moteurPiano3D(audio, desktopSound() ? instrumentBus : ambBus, { quand, airs: airsDuPiano });
      if (!piano) return;
      piano.recevoir(pi);
      // Personne au piano, ou trop loin : quatre secondes, et l'on rend ses voix.
      if (entendu) pianoMuet = 0;
      else if (!pianoMuet) pianoMuet = ep();
      else if (ep() - pianoMuet > 4000) arreterPiano();
    }
    const ep = () => performance.timeOrigin + performance.now();
    // L'image vue par la 3D s'affiche un peu après qu'elle l'a calculée ; le son, lui, sort avec le retard de la carte son.
    const quand = (t) => audio.currentTime + (t - ep()) / 1000 + 0.025 - (audio.outputLatency || audio.baseLatency || 0);
    const etat = { actif: false, journal: null };
    function finir() {
      if (!etat.actif) return;
      etat.actif = false;
      scene3D = false;
      clearInterval(attente);
      attente = 0;
      source = null;
      moteur?.taire();
      arreterPiano();
      lieuVu = null;
      // On rend l'ambiance de la carte (celle qu'on avait, ou celle qu'on nous a demandée entre-temps).
      if (ancienne !== null && audio) startAmbience(wantedAmbience);
      ancienne = null;
    }
    function recevoir(m, src = null) {
      if (!audio || audio.state !== "running" || !m?.tr) return;
      if (!moteur) {
        sortie = audio.createGain();
        sortie.connect(desktopSound() ? ambBus : master);
        moteur = moteurTrain3D(audio, sortie, { bruits: noise.white ? { blanc: noise.white, brun: noise.brown } : bruitsPour(audio), quand, journal: etat.journal });
      }
      if (!etat.actif) {
        etat.actif = true;
        scene3D = true;
        source = src;
        ancienne = wantedAmbience;
        // La 3D se tait (le cadre retiré, la page fermée) : une seconde et demie sans nouvelles, et l'on rend la main.
        attente = setInterval(() => { if ((source && source.closed) || ep() - dernier > 1500) finir(); }, 250);
      }
      dernier = ep();
      const amb = ambianceDe(m.ec?.lieu);
      if (amb !== lieuVu) { lieuVu = amb; startAmbience(amb); }
      pianoDu3D(m.piano);
      moteur.recevoir(m);
    }
    addEventListener("message", (e) => {
      if (e.origin !== location.origin || e.data?.type !== "armadillo3d:son") return;
      if (e.data.fin) { finir(); return; }
      recevoir(e.data, e.source);
    });
    return {
      recevoir,
      finir,
      get actif() { return etat.actif; },
      // Pour les essais : noter ce qu'on programme (journal = []), et jouer une liste d'états reçus, hors ligne, dans un buffer.
      get journal() { return etat.journal; },
      set journal(j) { etat.journal = j; moteur?.taire(); moteur = null; },
      // Pour les essais, sans rien écouter : le niveau du train seul (avant le volume général) et de tout ce qui sort (après), en dB.
      async mesurer(ms = 500) {
        if (!audio || !sortie) return null;
        const prendre = (noeud) => { const an = audio.createAnalyser(); an.fftSize = 2048; noeud.connect(an); return { noeud, an, s: 0, n: 0 }; };
        const sondes = [prendre(sortie), prendre(master)];
        const b = new Float32Array(2048);
        const fin = performance.now() + ms;
        while (performance.now() < fin) {
          for (const x of sondes) { x.an.getFloatTimeDomainData(b); for (const y of b) x.s += y * y; x.n += b.length; }
          await new Promise((ok) => setTimeout(ok, 21));
        }
        const dB = (x) => +(10 * Math.log10(x.s / Math.max(1, x.n) + 1e-12)).toFixed(1);
        sondes.forEach((x) => x.noeud.disconnect(x.an));
        return { train: dB(sondes[0]), sortie: dB(sondes[1]), gainGeneral: +master.gain.value.toFixed(4), volume: settings.volume, coupe: settings.muted };
      },
      // Le piano de la 3D, hors ligne : une partition de 3d/pianistes.js (interpreter), à l'écoute { k, f, vol, dur }.
      pianoHorsLigne,
      get piano() { return piano; },
      async horsLigne(messages, { sampleRate = 44100, depuis = null, jusque = null } = {}) {
        const liste = messages.filter((m) => (depuis === null || m.t >= depuis) && (jusque === null || m.t <= jusque));
        if (!liste.length) return null;
        const t0 = liste[0].t;
        const duree = (liste[liste.length - 1].t - t0) / 1000 + 3;
        const ctx = new OfflineAudioContext(2, Math.ceil(duree * sampleRate), sampleRate);
        const j = [];
        const m = moteurTrain3D(ctx, ctx.destination, { bruits: bruitsPour(ctx), quand: (t) => (t - t0) / 1000, journal: j, horsLigne: true });
        const geo = messages.find((x) => x.geo)?.geo;
        liste.forEach((x, i) => m.recevoir(i === 0 && geo && !x.geo ? { ...x, geo } : x));
        const buffer = await ctx.startRendering();
        return { buffer, journal: j, t0 };
      },
    };
  })();

  window.WorldSound = {
    settings,
    play,
    setAmbience,
    setUnderwater,
    setRadio: (level) => radio.set(level),
    setFocus,
    mixStudio,
    setMix,
    setListener: (x, y) => { listener.x = x; listener.y = y; },
    setClock: (fn) => { sharedNow = fn; },
    // La musique d'une partie du Plateau (name : « palier-2 », startedAt : départ en ms sur l'horloge commune), ou
    // null quand elle finit : les thèmes reprennent. Oubliée en quittant le lieu : à rappeler en arrivant en pleine partie.
    gameMusic(name, startedAt) { gameWant = name ? { name, at: Number(startedAt) || sharedNow() } : null; themeCtl?.apply(); },
    jingle,
    setRecord,
    discLength,
    setKafeParty,
    setChaletVeillee,
    setPiano,
    pianoTune,
    pianoFinale,
    studioPiano,
    setPhono,
    phonoTune,
    // L'ordre de passage des disques du phonographe du chalet (indices de CAROLS).
    phonoOrder: PHONO_ORDER,
    get musicLog() { return musicLog; },
    // L'accueil du lieu est arrivé (ou n'arrivera pas) : ses musiques partent, calées sur la bonne heure et le bon disque.
    placeReady,
    onRadioTitle: (fn) => { radio.onTitle = fn; },
    get radioTitle() { return radio.playing ? radio.title : ""; },
    setVolume(volume) { settings.volume = clamp(volume, 0, 1); save(); applyVolume(); },
    setMuted(muted) { settings.muted = Boolean(muted); save(); applyVolume(); },
    setAlerts(on) { settings.alerts = Boolean(on); save(); applyVolume(); },
    setRadioVolume(volume) { setMix("music", volume); },
    setBoardVolume(volume) { setMix("soundboard", volume); },
    sample,
    // Armadillo 3D : son train et son ambiance (voir plus haut, train3d).
    train3d,
    // Les joints des rails de tous les trains : « sourd » (par défaut), « sec » (l'ancienne claque) ou « aucun » (voir JOINTS).
    get joints() { return joints; },
    set joints(j) { if (JOINTS.includes(j)) joints = j; },
    // Charge les sons d'avance (une fois le son débloqué), pour qu'ils partent sans attendre.
    preload(list) { if (audio) list.forEach(loadSample); },
    // Bloqué tant que le navigateur n'a pas laissé démarrer le son ; fn(bloqué) à chaque changement.
    get locked() { return locked(); },
    onLock(fn) { lockWatchers.add(fn); fn(locked()); },
    // Volume de la musique (radio et écran de la Kafboîte), 0 si le son est coupé.
    get musicVolume() { return silent() ? 0 : settings.radioVolume * desktopMasterLevel() * (underwater ? .35 : 1); },
    // « Ne pas déranger » : tout se tait, sans changer les réglages du son.
    setHush(on) { dndQuiet = Boolean(on); if (audio) applyVolume(); else radio.refresh(); },
    get hushed() { return dndQuiet; },
  };
  try { unlock(); } catch {}
})();
