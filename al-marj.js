/* Al Marj Target : des cibles qui surgissent dans Al Marj.
   Classique : 45 secondes, 3 vagues. Infini : 3 vies, des vagues sans fin, un nouveau monde toutes les 5 vagues.
   Touche les têtes, enchaîne pour le combo, attrape les bonus, laisse les barils tranquilles.
   Le score est recalculé par le serveur (al-marj-core.js) avant de donner les KP. */
(() => {
  "use strict";
  const Core = window.AlMarjCore;
  if (!Core) return;
  const ASSET = "/assets/minigame/";
  // Générique façon gunbarrel James Bond, avec Mr SkyJames.
  const INTRO_VIDEO = `${ASSET}al-marj-intro.mp4?v=3`;
  // Écran large (site, tablette en paysage) : la même intro recomposée en 16:9, avec le même calage.
  const INTRO_VIDEO_WIDE = `${ASSET}al-marj-intro-web.mp4?v=1`;
  // Easter egg, de temps en temps : le gunbarrel d'un streamer qui "tire" au doigt. Même durée, même son
  // et même calage que l'intro normale (le tir tombe au même instant), donc le thème reste synchro.
  const INTRO_EGG = `${ASSET}al-marj-intro-egg.mp4?v=4`;
  const INTRO_EGG_WIDE = `${ASSET}al-marj-intro-egg-web.mp4?v=4`;
  const EGG_CHANCE = 1 / 5;
  const introVideo = (draw = false) => {
    const wide = window.matchMedia?.("(min-width: 761px) and (min-aspect-ratio: 1/1)")?.matches;
    const egg = draw && (Math.random() < EGG_CHANCE || /[?&]egg\b/.test(location.search));
    return egg ? (wide ? INTRO_EGG_WIDE : INTRO_EGG) : (wide ? INTRO_VIDEO_WIDE : INTRO_VIDEO);
  };
  // Thème de James Bond pour le menu. Le fichier commence par 12 s de silence : lancé en même temps
  // que le générique (au toucher, ce qu'exige iOS), il prend le relais pile quand la musique du générique
  // s'éteint, et ses deux coups de cuivres tombent sur « AL MARJ » puis « TARGET ».
  const THEME = `${ASSET}al-marj-bond.m4a?v=2`;
  const THEME_AT = 12;
  const IMAGES = { face: `${ASSET}target-face.png`, moving: `${ASSET}target-face.png`, dunk: `${ASSET}bonus-dunk.png`, sniper: `${ASSET}bonus-sniper.png` };
  const BARREL = `<svg viewBox="0 0 64 80" aria-hidden="true"><defs><linearGradient id="amtBarrel" x1="0" x2="1"><stop offset="0" stop-color="#7a130d"/><stop offset=".45" stop-color="#e2321f"/><stop offset="1" stop-color="#6d0f0a"/></linearGradient></defs><rect x="6" y="4" width="52" height="72" rx="9" fill="url(#amtBarrel)"/><rect x="4" y="16" width="56" height="5" rx="2" fill="#3b0805"/><rect x="4" y="59" width="56" height="5" rx="2" fill="#3b0805"/><path d="M32 29l9 16H23z" fill="#ffd32e" stroke="#3b0805" stroke-width="2" stroke-linejoin="round"/><rect x="31" y="34" width="2" height="6" fill="#3b0805"/><rect x="31" y="41.5" width="2" height="2" fill="#3b0805"/></svg>`;
  const HEART = `<svg viewBox="0 0 64 58" aria-hidden="true"><defs><radialGradient id="amtHeart" cx=".35" cy=".3"><stop offset="0" stop-color="#ffb3c4"/><stop offset=".5" stop-color="#ff2f6d"/><stop offset="1" stop-color="#9c0b33"/></radialGradient></defs><path d="M32 55S4 38 4 19A14 14 0 0 1 32 11a14 14 0 0 1 28 8c0 19-28 36-28 36z" fill="url(#amtHeart)" stroke="#5a0620" stroke-width="2.5"/><path d="M13 18a8 8 0 0 1 9-7" stroke="#fff" stroke-opacity=".75" stroke-width="3.5" stroke-linecap="round" fill="none"/></svg>`;
  // Les rayures du canon (clin d'œil au générique), en filigrane derrière le titre.
  const RIFLING = `<svg class="amt-rifling" viewBox="-100 -100 200 200" aria-hidden="true"><circle r="97" fill="none" stroke="currentColor" stroke-width="2"/><circle r="40" fill="none" stroke="currentColor" stroke-width="1.5"/>${Array.from({ length: 8 }, (_, index) => {
    const turn = (angle, radius) => `${(Math.cos(angle) * radius).toFixed(1)} ${(Math.sin(angle) * radius).toFixed(1)}`;
    const a = index / 8 * Math.PI * 2;
    return `<path d="M${turn(a, 97)} Q${turn(a + .75, 70)} ${turn(a + 1.25, 40)}" fill="none" stroke="currentColor" stroke-width="3"/>`;
  }).join("")}</svg>`;
  const WAVE_TITLES = ["", "VAGUE 2 · ÇA ACCÉLÈRE", "VAGUE 3 · DERNIER ASSAUT"];
  const COUNT_MS = 3000;
  const INF = Core.INFINITE;
  // Les mondes du mode infini : une carte de Battlefield V par monde, chacune avec sa météo.
  const WORLDS = [
    { name: "Al Marj", place: "Libye · plein soleil", theme: "sand" },
    { name: "Hamada", place: "Afrique du Nord · tempête de sable", theme: "dusk", map: "worlds/hamada.webp" },
    { name: "Narvik", place: "Norvège · blizzard", theme: "snow", map: "worlds/narvik.webp" },
    { name: "Rotterdam", place: "Pays-Bas · orage", theme: "rain", map: "worlds/rotterdam.webp" },
    { name: "Iwo Jima", place: "Pacifique · cendres", theme: "ash", map: "worlds/iwo-jima.webp" },
    { name: "Mercury", place: "Crète · de nuit", theme: "night", map: "worlds/mercury.webp" },
  ];
  const LAPS = ["", " II", " III", " IV", " V"];
  function worldFor(index) {
    const base = WORLDS[index % WORLDS.length];
    const lap = Math.floor(index / WORLDS.length);
    return { ...base, index, title: `${base.name}${LAPS[Math.min(lap, LAPS.length - 1)]}`, image: base.map ? `${ASSET}${base.map}` : `${ASSET}al-marj.jpg` };
  }

  let root = null;
  let game = null;
  let frame = 0;
  let audio = null;
  let options = {};
  let profile = { me: null, leaderboard: [] };
  const MUTE_KEY = "immigre-almarj-muted";
  const MODE_KEY = "immigre-almarj-mode";
  let muted = false;
  let mode = "classic";
  try { muted = localStorage.getItem(MUTE_KEY) === "1"; } catch {}
  try { if (localStorage.getItem(MODE_KEY) === "infinite") mode = "infinite"; } catch {}

  const $ = (selector) => root?.querySelector(selector);
  const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  const format = (value) => Math.round(value).toLocaleString("fr-FR");
  // Sur le site, le jeu garde tous ses effets (option fullMotion) : beaucoup de PC Windows ont les animations
  // coupées par défaut et le jeu y perdait ses transitions.
  const reducedMotion = () => !options?.fullMotion && window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const haptic = (kind) => {
    if (window.ImmigreV2Polish?.haptic) return window.ImmigreV2Polish.haptic(kind);
    try { navigator.vibrate?.(kind === "heavy" ? 40 : 10); } catch {}
  };

  async function api(body) {
    const response = await fetch("/api/al-marj", body
      ? { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body) }
      : { credentials: "same-origin", headers: { Accept: "application/json" }, cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(data.error || "Al Marj indisponible."), { status: response.status });
    return data;
  }

  // ---------- Son : un tir synthétisé (aucun fichier à charger) et les sons d'Al Marj ----------
  function sound() {
    if (audio) return audio;
    const Context = window.AudioContext || window.webkitAudioContext;
    const context = Context ? new Context() : null;
    let noise = null;
    if (context) {
      noise = context.createBuffer(1, context.sampleRate * .25, context.sampleRate);
      const data = noise.getChannelData(0);
      for (let index = 0; index < data.length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / data.length) ** 2;
    }
    const clip = (name) => { const element = new Audio(`${ASSET}${name}`); element.preload = "auto"; return element; };
    audio = { context, noise, start: clip("ouibiensur.mp3"), dunk: clip("dunkenchun.mp3"), sniper: clip("sniper.mp3") };
    return audio;
  }
  function play(name) {
    if (muted) return;
    const element = audio?.[name];
    if (!element) return;
    try { element.currentTime = 0; element.play()?.catch(() => {}); } catch {}
  }
  function shot(kind = "hit") {
    if (muted) return;
    const context = audio?.context;
    if (!context || context.state !== "running") return;
    const now = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = audio.noise;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = kind === "miss" ? 900 : kind === "boom" ? 220 : 1800;
    filter.Q.value = kind === "boom" ? .6 : 1.4;
    const gain = context.createGain();
    gain.gain.setValueAtTime(kind === "miss" ? .18 : kind === "boom" ? .9 : .5, now);
    gain.gain.exponentialRampToValueAtTime(.001, now + (kind === "boom" ? .5 : .14));
    source.connect(filter).connect(gain).connect(context.destination);
    source.start(now);
    source.stop(now + .55);
    if (kind === "miss") return;
    const thump = context.createOscillator();
    const thumpGain = context.createGain();
    thump.frequency.setValueAtTime(kind === "boom" ? 90 : kind === "gold" ? 880 : 160, now);
    thump.frequency.exponentialRampToValueAtTime(kind === "gold" ? 1760 : 40, now + .12);
    thumpGain.gain.setValueAtTime(kind === "gold" ? .18 : .35, now);
    thumpGain.gain.exponentialRampToValueAtTime(.001, now + .16);
    thump.connect(thumpGain).connect(context.destination);
    thump.start(now);
    thump.stop(now + .18);
  }
  function tick(high = false) {
    if (muted) return;
    const context = audio?.context;
    if (!context || context.state !== "running") return;
    const now = context.currentTime;
    const beep = context.createOscillator();
    const gain = context.createGain();
    beep.frequency.value = high ? 1320 : 880;
    gain.gain.setValueAtTime(.12, now);
    gain.gain.exponentialRampToValueAtTime(.001, now + .09);
    beep.connect(gain).connect(context.destination);
    beep.start(now);
    beep.stop(now + .1);
  }

  // ---------- Musique : générée en direct façon Battlefield, elle suit la vague, le monde et les vies ----------
  // Cordes en ostinato, cuivres « braam », tambours de guerre, chœur, et un cor qui chante quand ça chauffe.
  const Music = (() => {
    const MINOR = 0, MAJOR = 1;
    const THEMES = [
      { root: 38, chords: [[0, MINOR], [-4, MAJOR], [3, MAJOR], [-2, MAJOR]], scale: [0, 1, 4, 5, 7, 8, 10] }, // Al Marj : désert
      { root: 36, chords: [[0, MINOR], [1, MAJOR], [0, MINOR], [-2, MAJOR]], scale: [0, 1, 3, 5, 7, 8, 10] }, // Hamada
      { root: 40, chords: [[0, MINOR], [-4, MAJOR], [-7, MINOR], [-5, MAJOR]], scale: [0, 2, 3, 5, 7, 8, 11] }, // Narvik
      { root: 37, chords: [[0, MINOR], [-2, MAJOR], [-4, MAJOR], [-5, MAJOR]], scale: [0, 2, 3, 5, 7, 8, 10] }, // Rotterdam
      { root: 35, chords: [[0, MINOR], [0, MINOR], [3, MAJOR], [-2, MAJOR]], scale: [0, 2, 3, 5, 7, 8, 10] }, // Iwo Jima
      { root: 39, chords: [[0, MINOR], [-4, MAJOR], [0, MINOR], [1, MAJOR]], scale: [0, 1, 3, 5, 7, 8, 10] }, // Mercury
    ];
    // Le galop des cordes : dam da-da, dam da-da…
    const GALLOP = [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1];
    const VOLUME = .32;
    let context = null;
    let bus = null;
    let tone = null;
    let hall = null;
    let grit = null;
    let white = null;
    let timer = 0;
    let step = 0;
    let nextAt = 0;
    let bpm = 104;
    let theme = THEMES[0];
    let melody = [];
    let level = 0;
    let critical = false;
    let playing = false;
    const freq = (note) => 440 * 2 ** ((note - 69) / 12);

    function setup() {
      context = sound().context;
      if (!context) return false;
      if (bus) return true;
      bus = context.createGain();
      bus.gain.value = 0;
      tone = context.createBiquadFilter();
      tone.type = "lowpass";
      tone.frequency.value = 14000;
      const glue = context.createDynamicsCompressor();
      glue.threshold.value = -16;
      glue.ratio.value = 4;
      glue.attack.value = .01;
      glue.release.value = .25;
      bus.connect(tone).connect(glue).connect(context.destination);
      // Une grande salle : réverbération générée (bruit qui s'éteint).
      hall = context.createConvolver();
      const length = Math.round(context.sampleRate * 2.6);
      const impulse = context.createBuffer(2, length, context.sampleRate);
      for (let channel = 0; channel < 2; channel += 1) {
        const data = impulse.getChannelData(channel);
        for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length) ** 3;
      }
      hall.buffer = impulse;
      const wet = context.createGain();
      wet.gain.value = .32;
      hall.connect(wet).connect(bus);
      // Saturation pour les cuivres.
      grit = new Float32Array(1024);
      for (let index = 0; index < grit.length; index += 1) { const x = index / 511.5 - 1; grit[index] = Math.tanh(x * 3.2); }
      white = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const data = white.getChannelData(0);
      for (let index = 0; index < data.length; index += 1) data[index] = Math.random() * 2 - 1;
      return true;
    }
    // Enveloppe : montée, tenue, extinction.
    function shape(param, at, peak, attack, hold, release) {
      param.setValueAtTime(.0001, at);
      param.exponentialRampToValueAtTime(peak, at + attack);
      param.setValueAtTime(peak, at + attack + hold);
      param.exponentialRampToValueAtTime(.0001, at + attack + hold + release);
    }
    function out(node, send = 0) {
      node.connect(bus);
      if (send) { const gain = context.createGain(); gain.gain.value = send; node.connect(gain).connect(hall); }
    }
    function osc(type, frequency, at, end, destination, detune = 0) {
      const oscillator = context.createOscillator();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, at);
      oscillator.detune.value = detune;
      oscillator.connect(destination);
      oscillator.start(at);
      oscillator.stop(end + .05);
      return oscillator;
    }
    function noise(at, decay, peak, type, frequency, q = .8, send = 0) {
      const source = context.createBufferSource();
      source.buffer = white;
      const filter = context.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = frequency;
      filter.Q.value = q;
      const gain = context.createGain();
      shape(gain.gain, at, peak, .004, 0, decay);
      source.connect(filter).connect(gain);
      out(gain, send);
      source.start(at, Math.random() * .5);
      source.stop(at + decay + .05);
      return filter;
    }

    // Violoncelles et contrebasses en spiccato.
    function strings(at, note, accent, length) {
      const gain = context.createGain();
      shape(gain.gain, at, accent ? .085 : .055, .006, length * .25, length * .9);
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(700 + level * 420 + (accent ? 700 : 0) + (critical ? 500 : 0), at);
      filter.frequency.exponentialRampToValueAtTime(380, at + length);
      filter.Q.value = 1.2;
      filter.connect(gain);
      const end = at + length * 1.3;
      for (const detune of [-9, 0, 8]) osc("sawtooth", freq(note), at, end, filter, detune);
      osc("sawtooth", freq(note - 12), at, end, filter, 3);
      out(gain, .25);
    }
    // Le « braam » : un mur de cuivres saturés qui s'ouvre puis s'étouffe.
    function braam(at, root, quality, length, peak = .07) {
      const drive = context.createWaveShaper();
      drive.curve = grit;
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.Q.value = 2;
      filter.frequency.setValueAtTime(160, at);
      filter.frequency.exponentialRampToValueAtTime(2400, at + .35);
      filter.frequency.exponentialRampToValueAtTime(320, at + length);
      const gain = context.createGain();
      shape(gain.gain, at, peak, .14, length * .3, length * .7);
      drive.connect(filter).connect(gain);
      const end = at + length + .2;
      for (const note of [root - 24, root - 12, root - 5, root - 12 + (quality === MAJOR ? 4 : 3)]) {
        osc("sawtooth", freq(note), at, end, drive, Math.random() * 14 - 7);
      }
      out(gain, .5);
    }
    // Tambour de guerre (taiko) : grave, qui résonne dans la salle.
    function taiko(at, peak = .8, pitch = 1) {
      const gain = context.createGain();
      shape(gain.gain, at, peak, .004, 0, .55);
      osc("sine", 96 * pitch, at, at + .6, gain).frequency.exponentialRampToValueAtTime(46 * pitch, at + .22);
      out(gain, .45);
      noise(at, .12, peak * .3, "lowpass", 700, .7, .3);
    }
    const snare = (at, peak = .16) => { noise(at, .14, peak, "bandpass", 2100, .8, .35); };
    const tick = (at, peak = .05) => noise(at, .025, peak, "highpass", 8500);
    // Chœur grave : « aah » tenu sur l'accord.
    function choir(at, root, quality, length) {
      const formant = context.createBiquadFilter();
      formant.type = "bandpass";
      formant.frequency.value = 760;
      formant.Q.value = 1.1;
      const gain = context.createGain();
      shape(gain.gain, at, .05 + level * .012, length * .35, length * .3, length * .5);
      formant.connect(gain);
      const end = at + length * 1.2;
      for (const note of [root, root + (quality === MAJOR ? 4 : 3), root + 7]) {
        osc("sawtooth", freq(note), at, end, formant, -6);
        osc("sawtooth", freq(note), at, end, formant, 6);
      }
      out(gain, .7);
    }
    // Le cor : une longue phrase héroïque, par-dessus.
    function horn(at, note, length) {
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(500, at);
      filter.frequency.linearRampToValueAtTime(1500 + level * 200, at + Math.min(.4, length * .5));
      const gain = context.createGain();
      shape(gain.gain, at, .055, .07, length * .7, length * .45);
      filter.connect(gain);
      const end = at + length * 1.2;
      osc("sawtooth", freq(note), at, end, filter, -4);
      osc("square", freq(note), at, end, filter, 5);
      osc("sawtooth", freq(note - 12), at, end, filter, 0);
      out(gain, .55);
    }
    // Une phrase de cor par monde : toujours la même pour un monde donné.
    function compose(index) {
      const next = Core.random(9001 + index * 7);
      const rhythm = [[0, 6], [6, 2], [8, 8]];
      melody = Array.from({ length: 4 }, () => rhythm.map(([at, length]) => ({ at, length, degree: Math.floor(next() * 6) })));
    }
    function play16(index, at) {
      const beat = index % 16;
      const bar = Math.floor(index / 16) % 4;
      const sixteenth = 60 / bpm / 4;
      const [offset, quality] = theme.chords[bar];
      const root = theme.root + offset;
      // Cordes : toujours là, plus nerveuses à chaque palier.
      if (GALLOP[beat] || level >= 3) {
        const note = beat >= 14 && bar === 3 ? root + 7 : (level >= 3 && beat % 8 === 6 ? root + 12 : root);
        strings(at, note + 12, beat % 4 === 0, sixteenth);
      }
      // Chœur sur chaque mesure.
      if (beat === 0) choir(at, root + 12, quality, sixteenth * 16);
      // Braam toutes les deux mesures, puis à chaque mesure au plus fort.
      if (level >= 1 && beat === 0 && (bar % 2 === 0 || level >= 3)) braam(at, root, quality, sixteenth * (level >= 3 ? 14 : 24));
      // Tambours de guerre.
      const drums = [[0, 8], [0, 8, 11], [0, 3, 6, 8, 11, 14], [0, 3, 6, 8, 10, 11, 12, 14]][Math.min(3, level)];
      if (drums.includes(beat) && (level >= 1 || bar % 2 === 0)) taiko(at, beat === 0 ? .85 : .55, beat % 8 === 0 ? 1 : 1.18);
      if (level >= 2 && (beat === 4 || beat === 12)) snare(at);
      if (level >= 3 && bar === 3 && beat >= 8) snare(at, .05 + (beat - 8) * .02);
      if (level >= 3 && bar === 3 && beat >= 12) taiko(at, .4 + (beat - 12) * .12, 1.3);
      // L'horloge qui fait monter la pression.
      if (beat % 2 === 0) tick(at, beat % 4 === 0 ? .06 : .035);
      // Le cor.
      if (level >= 2) {
        const phrase = melody[bar].find((item) => item.at === beat);
        if (phrase) horn(at, root + 12 + [0, 3, 5, 7, 10, 12][phrase.degree] + (quality === MAJOR && phrase.degree === 1 ? 1 : 0), sixteenth * phrase.length);
      }
      // Dernière vie : un cœur qui bat sous la musique.
      if (critical && (beat === 0 || beat === 3 || beat === 8 || beat === 11)) {
        const gain = context.createGain();
        shape(gain.gain, at, beat % 8 === 0 ? .75 : .5, .004, 0, .22);
        osc("sine", 55, at, at + .25, gain);
        gain.connect(bus);
      }
    }
    function schedule() {
      if (!playing || !context) return;
      if (nextAt < context.currentTime) nextAt = context.currentTime + .05;
      while (nextAt < context.currentTime + .14) {
        play16(step, nextAt);
        nextAt += 60 / bpm / 4;
        step = (step + 1) % 64;
      }
    }
    function volume(value, ramp = .4) {
      if (!bus) return;
      const now = context.currentTime;
      bus.gain.cancelScheduledValues(now);
      bus.gain.setValueAtTime(bus.gain.value, now);
      bus.gain.linearRampToValueAtTime(value, now + ramp);
    }
    return {
      start() {
        if (!setup() || playing) return;
        playing = true;
        nextAt = context.currentTime + .08;
        step = 0;
        tone.frequency.cancelScheduledValues(context.currentTime);
        tone.frequency.setValueAtTime(14000, context.currentTime);
        volume(muted ? 0 : VOLUME, .6);
        clearInterval(timer);
        timer = setInterval(schedule, 25);
        schedule();
      },
      stop(fade = .35) {
        playing = false;
        clearInterval(timer);
        timer = 0;
        volume(0, fade);
      },
      world(index) {
        theme = THEMES[index % THEMES.length];
        compose(index);
      },
      pace(nextBpm, nextLevel) { bpm = Math.min(140, nextBpm); level = nextLevel; },
      critical(value) { critical = value; },
      mute(value) { if (playing) volume(value ? 0 : VOLUME, .15); },
      // Changement de monde : ça monte, tout s'étouffe sous le rideau, puis l'impact.
      rise(seconds) {
        if (!setup() || muted) return;
        const now = context.currentTime;
        const filter = noise(now, seconds + .2, .22, "bandpass", 300, 2.5, .4);
        filter.frequency.exponentialRampToValueAtTime(7000, now + seconds);
        tone.frequency.cancelScheduledValues(now);
        tone.frequency.setValueAtTime(14000, now);
        tone.frequency.exponentialRampToValueAtTime(420, now + seconds + .3);
      },
      impact() {
        if (!setup()) return;
        const now = context.currentTime;
        tone.frequency.cancelScheduledValues(now);
        tone.frequency.setValueAtTime(420, now);
        tone.frequency.exponentialRampToValueAtTime(14000, now + .5);
        if (muted) return;
        taiko(now, 1);
        braam(now, theme.root, MINOR, 1.6, .1);
        noise(now, .9, .35, "lowpass", 1400, .8, .5);
      },
    };
  })();

  // ---------- Écrans ----------
  function build() {
    root = document.createElement("div");
    root.className = "amt";
    root.dataset.screen = "menu";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Al Marj Target");
    root.innerHTML = `
      <div class="amt-world" aria-hidden="true"><img class="amt-map" data-amt-map src="${ASSET}al-marj.jpg" alt="" /><i class="amt-sun"></i><i class="amt-dust"></i><i class="amt-weather"></i></div>
      <div class="amt-field" data-amt-field></div>
      <i class="amt-dark" aria-hidden="true"></i>
      <div class="amt-fx" data-amt-fx aria-hidden="true"></div>
      <div class="amt-scope" aria-hidden="true"><span>MODE SNIPER · x2</span></div>
      <header class="amt-hud">
        <button type="button" class="amt-close" data-amt-close aria-label="Quitter">×</button>
        <div class="amt-score"><small>SCORE</small><strong data-amt-score>0</strong><em data-amt-best></em></div>
        <button type="button" class="amt-mute" data-amt-mute aria-label="Couper le son" aria-pressed="false">♪</button>
        <div class="amt-clock"><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19" /><circle class="amt-clock-left" cx="22" cy="22" r="19" pathLength="100" data-amt-ring /></svg><b data-amt-time>45</b></div>
      </header>
      <div class="amt-lives" data-amt-lives aria-label="Vies"></div>
      <div class="amt-warp" aria-hidden="true">
        <i class="amt-warp-lines"></i>
        <div class="amt-warp-card"><small data-amt-warp-kicker></small><strong data-amt-warp-name></strong><span data-amt-warp-place></span><ol data-amt-warp-track></ol><em data-amt-warp-bonus></em></div>
      </div>
      <div class="amt-combo" data-amt-combo><b data-amt-multi>x1</b><span><i data-amt-combo-bar></i></span><small data-amt-combo-text>COMBO 0</small></div>
      <div class="amt-banner" data-amt-banner aria-live="polite"></div>
      <section class="amt-intro" data-amt-intro aria-label="Générique"><video data-amt-intro-video src="${introPick = introVideo(true)}" playsinline webkit-playsinline preload="auto"></video><small>Touche pour passer</small></section>
      <section class="amt-panel amt-menu">
        <header class="amt-logo">${RIFLING}<small>IMMIGRÉ GAMES<i></i>OPÉRATION</small><h1>AL MARJ<span>TARGET</span></h1><p class="amt-where">LIBYE · AFRIQUE DU NORD · 1942</p></header>
        <h2 class="amt-h">Mode de jeu</h2>
        <div class="amt-modes" role="tablist" aria-label="Mode de jeu">
          <button type="button" role="tab" data-amt-mode="classic"><i>01</i><b>CLASSIQUE</b><small>45 s · 3 vagues</small></button>
          <button type="button" role="tab" data-amt-mode="infinite"><i>02</i><b>INFINI</b><small>3 vies · sans fin</small></button>
        </div>
        <p class="amt-pitch" data-amt-pitch></p>
        <h2 class="amt-h">Renseignements</h2>
        <ul class="amt-legend">
          <li><img src="${IMAGES.face}" alt="" /><b>+10</b><small>Cible</small></li>
          <li class="is-gold"><img src="${IMAGES.dunk}" alt="" /><b>+50</b><small>Dunk</small></li>
          <li class="is-blue"><img src="${IMAGES.sniper}" alt="" /><b>x2</b><small>Sniper 5 s</small></li>
          <li class="is-red">${BARREL}<b>−30</b><small>Baril</small></li>
          <li class="is-pink amt-only-infinite">${HEART}<b>+1</b><small>Vie</small></li>
        </ul>
        <p class="amt-tip">Enchaîne sans rater : combo jusqu'à <b>x4</b>.</p>
        <div class="amt-me" data-amt-me></div>
        <button type="button" class="amt-play" data-amt-play>DÉPLOYER</button>
        <h2 class="amt-h">Objectifs</h2>
        <ol class="amt-tiers" data-amt-tiers></ol>
        <section class="amt-board"><h2 data-amt-board-title>Classement</h2><ol data-amt-board><li class="is-empty">Chargement…</li></ol></section>
      </section>
      <section class="amt-panel amt-pause"><small>PAUSE</small><strong>Mission en attente</strong><p>Le chrono est arrêté.</p><button type="button" class="amt-play" data-amt-resume>REPRENDRE</button></section>
      <section class="amt-panel amt-count" aria-live="assertive"><strong data-amt-count>3</strong><small data-amt-count-label>PRÉPARE-TOI</small></section>
      <section class="amt-panel amt-down" aria-live="assertive"><strong>TOMBÉ AU COMBAT</strong><small data-amt-down></small></section>
      <section class="amt-panel amt-end">
        <small class="amt-end-kicker" data-amt-end-kicker>MISSION TERMINÉE</small>
        <strong class="amt-final" data-amt-final>0</strong>
        <div class="amt-rank" data-amt-rank></div>
        <div class="amt-next" data-amt-next></div>
        <dl class="amt-stats" data-amt-stats></dl>
        <p class="amt-note" data-amt-note></p>
        <div class="amt-actions"><button type="button" class="amt-play" data-amt-again>REDÉPLOYER</button><button type="button" class="amt-quit" data-amt-menu>Menu</button></div>
      </section>`;
    root.addEventListener("click", (event) => {
      if (event.target.closest("[data-amt-intro]")) return silentIntro ? soundIntro() : eggIntro ? undefined : endIntro();
      if (event.target.closest("[data-amt-close]")) return close();
      if (event.target.closest("[data-amt-play], [data-amt-again]")) return startGame();
      if (event.target.closest("[data-amt-menu]")) return showMenu();
      if (event.target.closest("[data-amt-resume]")) return resume();
      if (event.target.closest("[data-amt-mute]")) return toggleMute();
      const modeButton = event.target.closest("[data-amt-mode]");
      if (modeButton) return setMode(modeButton.dataset.amtMode);
    });
    root.querySelector("[data-amt-intro-video]").addEventListener("ended", endIntro);
    root.querySelector("[data-amt-intro-video]").addEventListener("error", endIntro);
    root.querySelector("[data-amt-intro-video]").addEventListener("timeupdate", (event) => { if (root?.dataset.screen === "intro") syncTheme(event.currentTarget); });
    root.querySelector("[data-amt-field]").addEventListener("pointerdown", onShoot);
    // De nuit, la lumière suit le doigt ou la souris.
    root.addEventListener("pointermove", aim);
    root.addEventListener("pointerdown", aim);
    document.body.append(root);
    paintMute();
    paintMode();
  }

  function aim(event) {
    if (root?.dataset.theme !== "night") return;
    root.style.setProperty("--amt-lx", `${event.clientX}px`);
    root.style.setProperty("--amt-ly", `${event.clientY}px`);
  }

  function setMode(next) {
    mode = next === "infinite" ? "infinite" : "classic";
    try { localStorage.setItem(MODE_KEY, mode); } catch {}
    haptic("selection");
    paintMode();
  }

  function paintMode() {
    if (!root) return;
    root.dataset.mode = mode;
    for (const button of root.querySelectorAll("[data-amt-mode]")) button.setAttribute("aria-selected", String(button.dataset.amtMode === mode));
    const infinite = mode === "infinite";
    $("[data-amt-pitch]").textContent = infinite
      ? "3 vies. Une tête qui s'échappe ou un baril touché te coûte une vie. Toutes les 5 vagues, un nouveau monde."
      : "45 secondes · 3 vagues. Touche tout ce qui surgit… sauf les barils.";
    $("[data-amt-tiers]").innerHTML = infinite
      ? Core.WAVE_TIERS.map((tier) => `<li><b>Vague ${tier.wave}</b><small>+${tier.kp} KP</small></li>`).join("")
      : Core.TIERS.map((tier) => `<li><b>${format(tier.score)}</b><small>+${tier.kp} KP</small></li>`).join("");
    $("[data-amt-board-title]").textContent = infinite ? "Classement infini" : "Classement";
    renderMe();
    renderBoard();
  }

  function setScreen(screen) {
    root.dataset.screen = screen;
  }

  function renderMe() {
    const node = $("[data-amt-me]");
    if (!node) return;
    const me = profile.me;
    const record = mode === "infinite" ? (me?.infinite?.bestWave ? `Vague ${me.infinite.bestWave}` : "—") : format(me?.bestScore || 0);
    node.innerHTML = me
      ? `<span><small>RECORD</small><b>${record}</b></span><span><small>PARTIES RÉCOMPENSÉES</small><b>${me.rewardsLeft} / ${me.rewardsPerDay}</b></span>`
      : `<span class="is-wide"><small>MODE ENTRAÎNEMENT</small><b>Connecte-toi pour gagner des KP</b></span>`;
  }

  function renderBoard() {
    const node = $("[data-amt-board]");
    if (!node) return;
    const infinite = mode === "infinite";
    const rows = (infinite ? profile.infiniteLeaderboard : profile.leaderboard) || [];
    const value = (row) => infinite ? `V${row.bestWave}<small>${format(row.bestScore)}</small>` : format(row.bestScore);
    node.innerHTML = rows.length
      ? rows.map((row) => `<li${row.rank <= 3 ? ` class="is-top${row.rank}"` : ""}><i>${row.rank}</i>${row.avatarUrl ? `<img src="${escape(row.avatarUrl)}" alt="" loading="lazy" />` : "<em></em>"}<span>${escape(row.displayName)}</span><b>${value(row)}</b></li>`).join("")
      : `<li class="is-empty">${infinite ? "Personne n'a encore survécu. À toi." : "Personne n'a encore de score. À toi."}</li>`;
    const me = infinite ? profile.me?.infinite : profile.me;
    const mine = infinite ? me?.bestWave : me?.bestScore;
    if (me?.rank && me.rank > rows.length && mine > 0) node.insertAdjacentHTML("beforeend", `<li class="is-me"><i>${me.rank}</i><em></em><span>Toi</span><b>${value(me)}</b></li>`);
  }

  async function loadProfile() {
    try {
      const data = await api();
      profile = { me: data.me || null, leaderboard: data.leaderboard || [], infiniteLeaderboard: data.infiniteLeaderboard || [] };
    } catch {
      profile = { me: null, leaderboard: profile.leaderboard || [], infiniteLeaderboard: profile.infiniteLeaderboard || [] };
    }
    renderMe();
    renderBoard();
  }

  function showMenu() {
    stopLoop();
    Music.stop();
    clearField();
    root.classList.remove("is-critical", "is-warping", "is-warp-cover", "is-warp-reveal");
    applyWorld(worldFor(0));
    setScreen("menu");
    // Retour au menu après une partie (ou depuis la pause) : le thème James Bond repart, sans le silence du début.
    if (!themeOn) startTheme(THEME_AT);
    renderMe();
    renderBoard();
  }

  // ---------- Partie ----------
  async function startGame() {
    const sounds = sound();
    sounds.context?.resume?.().catch?.(() => {});
    stopTheme();
    stopLoop();
    Music.stop(.1);
    clearField();
    const infinite = mode === "infinite";
    applyWorld(worldFor(0));
    $("[data-amt-count-label]").textContent = infinite ? "MONDE 1 · AL MARJ" : "PRÉPARE-TOI";
    setScreen("count");
    root.classList.remove("is-sniper", "is-hurry", "is-fever", "is-record", "is-critical", "is-warping", "is-warp-cover", "is-warp-reveal");
    play("start");
    haptic("selection");
    const begun = performance.now();
    const starting = profile.me ? api({ action: "start", mode }).catch((error) => ({ error })) : Promise.resolve({ error: null });
    for (const value of ["3", "2", "1"]) {
      $("[data-amt-count]").textContent = value;
      restartAnimation($("[data-amt-count]"));
      await wait(Math.max(0, COUNT_MS / 3 - 20));
      if (!root?.isConnected || root.dataset.screen !== "count") return;
    }
    const started = await Promise.race([starting, wait(Math.max(0, 3500 - (performance.now() - begun))).then(() => ({ error: new Error("Le serveur ne répond pas.") }))]);
    if (!root?.isConnected || root.dataset.screen !== "count") return;
    const online = Boolean(started?.runId);
    const seed = online ? Number(started.seed) : Math.floor(Math.random() * 2 ** 31);
    if (started?.me) profile.me = started.me;
    const plan = infinite ? Core.scheduleInfinite(seed) : null;
    game = {
      mode: infinite ? "infinite" : "classic",
      plan,
      lives: INF.LIVES,
      waveIndex: -1,
      warp: null,
      warped: new Set(),
      runId: online ? started.runId : "",
      offlineReason: online ? "" : profile.me ? (started?.error?.message || "Partie hors ligne.") : "",
      targets: infinite ? plan.targets : Core.schedule(seed),
      next: 0,
      live: new Map(),
      escapes: [],
      shots: [],
      score: 0,
      combo: 0,
      sniperUntil: -1,
      wave: 0,
      best: Number((infinite ? profile.me?.infinite?.bestWave : profile.me?.bestScore) || 0),
      recordShown: false,
      pausedAt: 0,
      lastSecond: Math.ceil(Core.DURATION / 1000),
      startAt: performance.now(),
    };
    $("[data-amt-count]").textContent = "GO";
    restartAnimation($("[data-amt-count]"));
    setTimeout(() => { if (root?.dataset.screen === "count") setScreen("play"); }, 380);
    $("[data-amt-best]").textContent = game.best ? (infinite ? `RECORD VAGUE ${game.best}` : `RECORD ${format(game.best)}`) : "";
    paintScore();
    paintCombo();
    paintLives();
    Music.world(0);
    Music.pace(infinite ? 100 : 108, infinite ? 0 : 1);
    Music.critical(false);
    Music.start();
    frame = requestAnimationFrame(loop);
  }

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  function restartAnimation(node) {
    if (!node) return;
    node.style.animation = "none";
    void node.offsetWidth;
    node.style.removeProperty("animation");
  }

  function loop() {
    frame = 0;
    if (!game || !root?.isConnected || game.pausedAt) return;
    const elapsed = performance.now() - game.startAt;
    // Nouvelles cibles.
    while (game.next < game.targets.length && game.targets[game.next].at <= elapsed) spawn(game.targets[game.next++]);
    // Cibles qui repartent.
    for (const [index, entry] of game.live) {
      if (elapsed >= entry.target.at + entry.target.life) {
        entry.node.classList.add("is-gone");
        setTimeout(() => entry.node.remove(), 220);
        game.live.delete(index);
        if (entry.target.type !== "barrel" && entry.target.type !== "heart") game.escapes.push(entry.target.at + entry.target.life + Core.GRACE);
      }
    }
    // Une cible ratée casse le combo (au même moment que dans le calcul du serveur). En infini, elle coûte une vie.
    game.escapes = game.escapes.filter((time) => {
      if (elapsed < time) return true;
      breakCombo(false);
      if (game.mode === "infinite" && game.lives > 0) hurt();
      return false;
    });
    if (game.mode === "infinite") {
      if (game.lives <= 0) return void finish();
      infiniteTick(elapsed);
      if (!game) return;
      frame = requestAnimationFrame(loop);
      return;
    }
    // Vagues.
    const wave = Core.WAVES.reduce((current, step, index) => (elapsed >= step.from ? index : current), 0);
    if (wave !== game.wave) {
      game.wave = wave;
      banner(WAVE_TITLES[wave]);
      haptic("medium");
      Music.pace(108 + wave * 10, 1 + wave);
    }
    // Chrono.
    const left = Math.max(0, Core.DURATION - elapsed);
    const seconds = Math.ceil(left / 1000);
    $("[data-amt-time]").textContent = String(seconds);
    $("[data-amt-ring]").style.strokeDashoffset = String(100 - (left / Core.DURATION) * 100);
    if (seconds !== game.lastSecond) {
      game.lastSecond = seconds;
      if (seconds <= 5 && seconds > 0) { tick(seconds <= 3); root.classList.add("is-hurry"); }
    }
    root.classList.toggle("is-sniper", elapsed <= game.sniperUntil);
    if (elapsed >= Core.DURATION) return void finish();
    frame = requestAnimationFrame(loop);
  }

  function spawn(target) {
    const node = document.createElement("button");
    node.type = "button";
    node.className = `amt-target is-${target.type}`;
    node.dataset.amtTarget = String(target.i);
    node.setAttribute("aria-label", target.type === "barrel" ? "Baril" : target.type === "heart" ? "Vie" : "Cible");
    node.style.left = `${target.x * 100}%`;
    node.style.top = `${target.y * 100}%`;
    node.style.setProperty("--life", `${target.life}ms`);
    if (target.drift) node.style.setProperty("--drift", `${target.drift * 100}vw`);
    const body = target.type === "barrel" ? BARREL : target.type === "heart" ? HEART : `<img src="${IMAGES[target.type]}" alt="" draggable="false" />`;
    node.innerHTML = `<span class="amt-target-body">${body}</span><i class="amt-life"></i>`;
    $("[data-amt-field]").append(node);
    game.live.set(target.i, { target, node });
  }

  function onShoot(event) {
    if (!game || root.dataset.screen !== "play") return;
    event.preventDefault();
    const t = Math.round(performance.now() - game.startAt);
    let button = event.target.closest("[data-amt-target]");
    // À la souris (site), il faut viser la tête elle-même : un clic dans les coins vides de l'image ne touche pas.
    const mouse = event.pointerType === "mouse";
    if (button && mouse && !onShape(button, event)) button = null;
    const entry = button ? game.live.get(Number(button.dataset.amtTarget)) : mouse ? null : nearest(event);
    if (entry && t < entry.target.at + Core.MIN_REACTION) return;
    if (!entry) {
      game.shots.push({ k: "miss", t });
      shot("miss");
      dust(event.clientX, event.clientY);
      breakCombo(true);
      return;
    }
    const { target, node } = entry;
    game.live.delete(target.i);
    game.shots.push({ k: "hit", i: target.i, t });
    node.classList.add("is-hit");
    node.disabled = true;
    setTimeout(() => node.remove(), 420);
    const box = node.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    hitmarker(event.clientX, event.clientY);
    if (target.type === "barrel") {
      game.score += Core.POINTS.barrel;
      breakCombo(true, true);
      float(x, y, `${Core.POINTS.barrel}`, "is-bad");
      explode(x, y);
      shot("boom");
      haptic("heavy");
      paintScore();
      if (game.mode === "infinite") hurt();
      return;
    }
    if (target.type === "heart") {
      const healed = game.lives < INF.LIVES;
      game.lives = Math.min(INF.LIVES, game.lives + 1);
      float(x, y, healed ? "+1 VIE" : "VIES AU MAX", "is-pink");
      burst(x, y, 12, "#ff2f6d");
      shot("gold");
      haptic("success");
      paintLives(healed ? "gain" : "");
      return;
    }
    const sniper = t <= game.sniperUntil;
    const multiplier = Core.multiplierFor(game.combo) * (sniper ? 2 : 1);
    const points = Core.POINTS[target.type] * multiplier;
    game.score += points;
    game.combo += 1;
    float(x, y, `+${points}`, target.type === "dunk" ? "is-gold" : target.type === "sniper" ? "is-blue" : "", multiplier > 1 ? `x${multiplier}` : "");
    burst(x, y, target.type === "dunk" ? 14 : 8, target.type === "dunk" ? "#ffd32e" : target.type === "sniper" ? "#3ec5ff" : "#ffb347");
    if (target.type === "dunk") { play("dunk"); shot("gold"); flash("is-gold"); haptic("success"); }
    else if (target.type === "sniper") {
      game.sniperUntil = t + Core.SNIPER_MS;
      play("sniper");
      shot("hit");
      banner("MODE SNIPER · POINTS x2", "is-blue");
      haptic("success");
    } else { shot("hit"); haptic("light"); }
    if (game.combo > 0 && game.combo % 5 === 0 && Core.multiplierFor(game.combo) > Core.multiplierFor(game.combo - 1)) {
      banner(`COMBO x${Core.multiplierFor(game.combo)}`, "is-combo");
    }
    paintScore();
    paintCombo();
  }

  function onShape(node, event) {
    const box = node.getBoundingClientRect();
    const x = (event.clientX - (box.left + box.width / 2)) / (box.width * .52);
    const y = (event.clientY - (box.top + box.height / 2)) / (box.height * .53);
    return x * x + y * y <= 1;
  }

  // Aide à la visée : un doigt est moins précis qu'une souris. Un tap juste à côté d'une cible la touche
  // quand même (jamais un baril : celui-là, il faut vraiment taper dessus).
  function nearest(event) {
    const touch = event.pointerType !== "mouse";
    let best = null;
    let bestDistance = Infinity;
    for (const entry of game.live.values()) {
      if (entry.target.type === "barrel") continue;
      const box = entry.node.getBoundingClientRect();
      const reach = Math.max(box.width, box.height) / 2 + (touch ? 34 : 12);
      const distance = Math.hypot(event.clientX - (box.left + box.width / 2), event.clientY - (box.top + box.height / 2));
      if (distance <= reach && distance < bestDistance) { best = entry; bestDistance = distance; }
    }
    return best;
  }

  function breakCombo(byShot, quiet = false) {
    if (!game) return;
    if (game.combo >= 5 && !quiet) banner("COMBO PERDU", "is-lost");
    game.combo = 0;
    paintCombo();
    if (byShot) root.classList.remove("is-combo-hot");
  }

  function paintScore() {
    const node = $("[data-amt-score]");
    node.textContent = format(Math.max(0, game.score));
    restartAnimation(node);
    if (game.mode === "classic" && game.best > 0 && !game.recordShown && game.score > game.best) {
      game.recordShown = true;
      banner("NOUVEAU RECORD !", "is-combo");
      root.classList.add("is-record");
    }
  }

  function paintCombo() {
    const multiplier = Core.multiplierFor(game.combo);
    $("[data-amt-multi]").textContent = `x${multiplier}`;
    $("[data-amt-combo-text]").textContent = `COMBO ${game.combo}`;
    $("[data-amt-combo-bar]").style.width = `${multiplier >= 4 ? 100 : ((game.combo % 5) / 5) * 100}%`;
    root.dataset.multi = String(multiplier);
    root.classList.toggle("is-fever", multiplier >= 4);
  }

  // ---------- Effets ----------
  function fx(className, x, y, html = "") {
    const node = document.createElement("span");
    node.className = className;
    node.style.left = `${x}px`;
    node.style.top = `${y}px`;
    node.innerHTML = html;
    $("[data-amt-fx]").append(node);
    node.addEventListener("animationend", () => node.remove(), { once: true });
    setTimeout(() => node.remove(), 1600);
    return node;
  }
  function float(x, y, text, tone = "", extra = "") {
    fx(`amt-float ${tone}`, x, y, `${escape(text)}${extra ? `<small>${escape(extra)}</small>` : ""}`);
  }
  function hitmarker(x, y) { fx("amt-hitmarker", x, y); }
  function dust(x, y) { fx("amt-dust-puff", x, y); }
  function burst(x, y, count, color) {
    if (reducedMotion()) return;
    for (let index = 0; index < count; index += 1) {
      const angle = (Math.PI * 2 * index) / count + Math.random() * .4;
      const distance = 40 + Math.random() * 50;
      const node = fx("amt-spark", x, y);
      node.style.setProperty("--dx", `${Math.cos(angle) * distance}px`);
      node.style.setProperty("--dy", `${Math.sin(angle) * distance}px`);
      node.style.background = color;
    }
  }
  function explode(x, y) {
    fx("amt-boom", x, y);
    burst(x, y, 12, "#ff6a3d");
    flash("is-red");
    root.classList.remove("is-shaking");
    void root.offsetWidth;
    root.classList.add("is-shaking");
    setTimeout(() => root?.classList.remove("is-shaking"), 420);
  }
  function flash(tone) {
    const node = fx(`amt-flash ${tone}`, 0, 0);
    node.style.left = "0";
    node.style.top = "0";
  }
  function banner(text, tone = "") {
    const node = $("[data-amt-banner]");
    if (!node || !text) return;
    node.className = `amt-banner is-showing ${tone}`;
    node.textContent = text;
    restartAnimation(node);
    clearTimeout(banner.timer);
    banner.timer = setTimeout(() => node.classList.remove("is-showing"), 1300);
  }

  function clearField() {
    $("[data-amt-field]")?.replaceChildren();
    $("[data-amt-fx]")?.replaceChildren();
  }
  function stopLoop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  // ---------- Pause : l'appli passe en arrière-plan, le chrono s'arrête ----------
  function pause() {
    if (!game || game.pausedAt || root?.dataset.screen !== "play") return;
    game.pausedAt = performance.now();
    stopLoop();
    for (const { node } of game.live.values()) node.style.animationPlayState = "paused";
    Music.stop(.15);
    setScreen("pause");
  }
  function resume() {
    if (!game || !game.pausedAt) return;
    const gap = performance.now() - game.pausedAt;
    game.startAt += gap;
    game.pausedAt = 0;
    audio?.context?.resume?.().catch?.(() => {});
    // Les cibles reprennent là où elles étaient.
    for (const { node } of game.live.values()) node.style.animationPlayState = "running";
    setScreen("play");
    Music.start();
    frame = requestAnimationFrame(loop);
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState !== "visible") pause(); });
  window.addEventListener("pagehide", pause);

  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem(MUTE_KEY, muted ? "1" : "0"); } catch {}
    Music.mute(muted);
    if (theme && themeOn) { theme.muted = muted; if (!muted) theme.play()?.catch(() => {}); }
    const video = $("[data-amt-intro-video]");
    if (video) video.muted = muted;
    paintMute();
  }
  function paintMute() {
    const button = $("[data-amt-mute]");
    if (!button) return;
    button.textContent = muted ? "×" : "♪";
    button.setAttribute("aria-pressed", String(muted));
    button.setAttribute("aria-label", muted ? "Remettre le son" : "Couper le son");
  }

  // ---------- Mode infini : vies, vagues, mondes ----------
  function paintLives(change = "") {
    const node = $("[data-amt-lives]");
    if (!node || !game) return;
    node.innerHTML = Array.from({ length: INF.LIVES }, (_, index) => {
      const full = index < game.lives;
      const moved = (change === "lost" && index === game.lives) || (change === "gain" && index === game.lives - 1);
      return `<i class="${full ? "is-full" : "is-empty"}${moved ? ` is-${change}` : ""}">${HEART}</i>`;
    }).join("");
    const critical = game.mode === "infinite" && game.lives === 1;
    root.classList.toggle("is-critical", critical);
    Music.critical(critical);
  }

  function hurt() {
    game.lives = Math.max(0, game.lives - 1);
    paintLives("lost");
    flash("is-red");
    root.classList.remove("is-shaking");
    void root.offsetWidth;
    root.classList.add("is-shaking");
    setTimeout(() => root?.classList.remove("is-shaking"), 420);
    haptic("heavy");
    if (game.lives === 1) banner("DERNIÈRE VIE", "is-lost");
  }

  function applyWorld(world) {
    const map = $("[data-amt-map]");
    if (map && map.getAttribute("src") !== world.image) map.src = world.image;
    root.dataset.theme = world.theme;
    root.toggleAttribute("data-tinted", !WORLDS[world.index % WORLDS.length].map);
  }

  function preloadWorld(index) {
    const image = new Image();
    image.src = worldFor(index).image;
  }

  function infiniteTick(elapsed) {
    const { waves } = game.plan;
    while (game.waveIndex + 1 < waves.length && elapsed >= waves[game.waveIndex + 1].from) {
      game.waveIndex += 1;
      startWave(waves[game.waveIndex]);
    }
    const wave = waves[Math.max(0, game.waveIndex)];
    // Fin d'un monde : le terrain est vide, place à la transition.
    if (wave.n % INF.WAVES_PER_WORLD === 0 && wave.n < waves.length && elapsed >= wave.until && !game.warped.has(wave.n)) {
      game.warped.add(wave.n);
      const before = game.lives;
      game.lives = Math.min(INF.LIVES, before + 1);
      game.warp = { at: wave.until, world: wave.world + 1, stage: 0, healed: game.lives > before };
    }
    if (game.warp) warpTick(elapsed);
    // L'anneau suit la vague en cours.
    const progress = game.waveIndex < 0 ? 0 : Math.min(1, Math.max(0, (elapsed - wave.from) / (wave.until - wave.from)));
    $("[data-amt-time]").textContent = String(wave.n);
    $("[data-amt-ring]").style.strokeDashoffset = String(progress * 100);
    root.classList.toggle("is-sniper", elapsed <= game.sniperUntil);
    if (elapsed >= game.plan.end + 600 && !game.live.size) finish();
  }

  function startWave(wave) {
    const inWorld = (wave.n - 1) % INF.WAVES_PER_WORLD;
    Music.pace(100 + (wave.n - 1) * 2.5, [0, 1, 1, 2, 3][inWorld]);
    if (wave.n % INF.WAVES_PER_WORLD === 3) preloadWorld(wave.world + 1);
    if (game.best > 0 && !game.recordShown && wave.n > game.best) {
      game.recordShown = true;
      root.classList.add("is-record");
      banner(`RECORD · VAGUE ${wave.n}`, "is-combo");
    } else if (inWorld === INF.WAVES_PER_WORLD - 1) banner(`VAGUE ${wave.n} · FIN DU MONDE`, "is-lost");
    else banner(`VAGUE ${wave.n}`);
    haptic("medium");
  }

  // La transition : zoom et flou, le rideau tombe, la carte du monde suivant, le rideau se lève.
  function warpTick(elapsed) {
    const warp = game.warp;
    const since = elapsed - warp.at;
    const stage = since < 900 ? 1 : since < 3500 ? 2 : since < 4400 ? 3 : 4;
    if (stage === warp.stage) return;
    warp.stage = stage;
    const world = worldFor(warp.world);
    if (stage === 1) {
      $("[data-amt-warp-kicker]").textContent = `MONDE ${warp.world + 1}`;
      $("[data-amt-warp-name]").textContent = world.title;
      $("[data-amt-warp-place]").textContent = `${world.place} · vagues ${warp.world * INF.WAVES_PER_WORLD + 1} à ${(warp.world + 1) * INF.WAVES_PER_WORLD}`;
      $("[data-amt-warp-track]").innerHTML = Array.from({ length: WORLDS.length }, (_, index) => {
        const lap = Math.floor(warp.world / WORLDS.length) * WORLDS.length;
        const at = lap + index;
        return `<li class="${at < warp.world ? "is-done" : at === warp.world ? "is-now" : ""}"></li>`;
      }).join("");
      $("[data-amt-warp-bonus]").textContent = warp.healed ? "+1 VIE" : "";
      banner("MONDE TERMINÉ", "is-combo");
      root.classList.add("is-warping");
      Music.rise(.9);
      haptic("medium");
    } else if (stage === 2) {
      root.classList.add("is-warp-cover");
      applyWorld(world);
      paintLives(warp.healed ? "gain" : "");
      haptic("heavy");
    } else if (stage === 3) {
      root.classList.remove("is-warping");
      root.classList.add("is-warp-reveal");
      Music.world(warp.world);
      Music.impact();
      flash("is-white");
      haptic("heavy");
    } else {
      root.classList.remove("is-warp-cover", "is-warp-reveal");
      game.warp = null;
    }
  }

  // ---------- Fin ----------
  async function finish() {
    stopLoop();
    const done = game;
    if (!done) return;
    game = null;
    for (const { node } of done.live.values()) node.classList.add("is-gone");
    setTimeout(clearField, 260);
    root.classList.remove("is-sniper", "is-hurry", "is-fever", "is-record", "is-critical", "is-warping", "is-warp-cover", "is-warp-reveal");
    const infinite = done.mode === "infinite";
    const result = infinite ? Core.scoreInfinite(done.plan, done.shots) : Core.score(done.targets, done.shots);
    if (infinite) {
      // Tombé : tout ralentit et se vide de ses couleurs, puis le bilan.
      Music.stop(1.4);
      shot("boom");
      haptic("heavy");
      $("[data-amt-down]").textContent = `Vague ${result.wave} · ${worldFor(result.world).title}`;
      setScreen("down");
      await wait(reducedMotion() ? 600 : 1900);
      if (!root?.isConnected || root.dataset.screen !== "down") return;
    } else Music.stop(.8);
    setScreen("end");
    haptic("success");
    countUp($("[data-amt-final]"), result.score);
    if (infinite) {
      $("[data-amt-end-kicker]").textContent = result.dead ? `TOMBÉ À LA VAGUE ${result.wave}` : `${INF.MAX_WAVES} VAGUES. RESPECT.`;
      $("[data-amt-rank]").innerHTML = result.tier
        ? `<b>${escape(result.tier.label)}</b><span>+${result.tier.kp} KP</span>`
        : `<b>Pas de palier</b><span>Vague ${Core.WAVE_TIERS[0].wave} pour les premiers KP</span>`;
      const nextTier = Core.WAVE_TIERS.find((tier) => tier.wave > result.wave);
      $("[data-amt-next]").innerHTML = nextTier
        ? `<span><i style="width:${Math.min(100, (result.wave / nextTier.wave) * 100)}%"></i></span><small>Atteins la <b>vague ${nextTier.wave}</b> pour +${nextTier.kp} KP</small>`
        : `<small>Palier maximum atteint.</small>`;
    } else {
      $("[data-amt-end-kicker]").textContent = result.score >= Core.TIERS.at(-1).score ? "LÉGENDE D'AL MARJ" : "MISSION TERMINÉE";
      $("[data-amt-rank]").innerHTML = result.tier
        ? `<b>${escape(result.tier.label)}</b><span>+${result.tier.kp} KP</span>`
        : `<b>Pas de palier</b><span>${format(Core.TIERS[0].score)} pts pour les premiers KP</span>`;
      const nextTier = Core.TIERS.find((tier) => tier.score > result.score);
      $("[data-amt-next]").innerHTML = nextTier
        ? `<span><i style="width:${Math.min(100, (result.score / nextTier.score) * 100)}%"></i></span><small>Encore <b>${format(nextTier.score - result.score)} pts</b> pour +${nextTier.kp} KP</small>`
        : `<small>Palier maximum atteint.</small>`;
    }
    $("[data-amt-stats]").innerHTML = (infinite ? [
      ["Vague", format(result.wave)],
      ["Monde", escape(worldFor(result.world).title)],
      ["Touchés", format(result.hits)],
      ["Précision", `${result.accuracy}%`],
      ["Meilleur combo", format(result.bestCombo)],
      ["Cœurs", format(result.hearts)],
    ] : [
      ["Touchés", format(result.hits)],
      ["Précision", `${result.accuracy}%`],
      ["Meilleur combo", format(result.bestCombo)],
      ["Bonus", format(result.dunks + result.snipers)],
      ["Ratés", format(result.escaped)],
      ["Barils", format(result.barrels)],
    ]).map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join("");
    const note = $("[data-amt-note]");
    note.className = "amt-note";
    if (!done.runId) {
      note.textContent = done.offlineReason ? `Score non enregistré : ${done.offlineReason}` : "Mode entraînement : connecte-toi pour gagner des KP et entrer au classement.";
      return;
    }
    note.textContent = "Enregistrement du score…";
    try {
      const data = await api({ action: "finish", runId: done.runId, shots: done.shots });
      profile.me = data.me || profile.me;
      profile.leaderboard = data.leaderboard || profile.leaderboard;
      profile.infiniteLeaderboard = data.infiniteLeaderboard || profile.infiniteLeaderboard;
      const awarded = Number(data.reward?.awarded || 0);
      const parts = [];
      if (data.record) { parts.push("Nouveau record !"); root.querySelector(".amt-end").classList.add("is-record"); }
      if (awarded) parts.push(`+${awarded} KP ajoutés.`);
      else if (data.reward?.capped) parts.push(`Limite de ${profile.me?.rewardsPerDay || 3} parties récompensées atteinte aujourd'hui.`);
      parts.push(`Parties récompensées restantes : ${profile.me?.rewardsLeft ?? 0}.`);
      note.textContent = parts.join(" ");
      note.classList.toggle("is-good", Boolean(awarded || data.record));
      if (awarded) window.dispatchEvent(new CustomEvent("immigre:kafpoints-changed"));
    } catch (error) {
      note.textContent = `Score non enregistré : ${error.message}`;
      note.classList.add("is-bad");
    }
  }

  function countUp(node, value) {
    if (reducedMotion()) { node.textContent = format(value); return; }
    const start = performance.now();
    const step = (now) => {
      const progress = Math.min(1, (now - start) / 1100);
      node.textContent = format(value * (1 - (1 - progress) ** 3));
      if (progress < 1 && node.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // ---------- Ouverture ----------
  function open(settings = {}) {
    options = settings;
    if (!root?.isConnected) build();
    document.body.classList.add("amt-open");
    showIntro();
    void loadProfile();
  }

  function showIntro() {
    stopLoop();
    Music.stop();
    stopTheme(true);
    setScreen("intro");
    const video = $("[data-amt-intro-video]");
    // Le tirage est fait à la construction, pour que la vidéo choisie (egg compris) soit déjà préchargée.
    const src = introPick ?? introVideo(true);
    introPick = null;
    if (video.getAttribute("src") !== src) video.setAttribute("src", src);
    video.currentTime = 0;
    video.muted = muted;
    silentIntro = false;
    // L'easter egg ne se passe pas : on le regarde jusqu'au bout.
    eggIntro = src === INTRO_EGG || src === INTRO_EGG_WIDE;
    watchIntro();
    $("[data-amt-intro] > small").textContent = skipHint();
    // Appelé depuis le clic d'ouverture : le son est permis. Sinon (ouverture directe par lien) on joue
    // en muet, et le premier geste remet le son et le thème calé sur la vidéo, sans la relancer.
    video.play().catch(() => {
      // Pas de message : la première touche remet juste le son (le navigateur l'exige), la suivante passe.
      if (!muted) { silentIntro = true; $("[data-amt-intro] > small").textContent = ""; }
      video.muted = true;
      video.play().catch(endIntro);
    });
    startTheme(0);
  }
  let silentIntro = false;
  let eggIntro = false;
  let introPick = null;
  // L'egg ne se passe jamais. Si l'image se fige (vu sur des WebView Android), on relance la lecture ;
  // si elle reste figée trop longtemps, on rejoint le menu tout seul plutôt que de rester bloqué.
  let introWatch = 0;
  function watchIntro() {
    clearInterval(introWatch);
    const video = $("[data-amt-intro-video]");
    let last = -1, stuckSince = performance.now();
    introWatch = setInterval(() => {
      if (root?.dataset.screen !== "intro") { clearInterval(introWatch); return; }
      if (video.ended) return endIntro();
      if (video.currentTime !== last) { last = video.currentTime; stuckSince = performance.now(); return; }
      const stuck = performance.now() - stuckSince;
      if (stuck > 1500) {
        try { video.currentTime = Math.min(video.duration || Infinity, video.currentTime + .05); } catch {}
        last = video.currentTime;   // notre petit saut ne compte pas comme une reprise
        video.play()?.catch(() => {});
      }
      if (stuck > 8000) endIntro();
    }, 500);
  }
  const skipHint = () => eggIntro ? "" : "Touche pour passer";
  function soundIntro() {
    const video = $("[data-amt-intro-video]");
    silentIntro = false;
    $("[data-amt-intro] > small").textContent = skipHint();
    video.muted = false;
    startTheme(video.currentTime);
  }

  function endIntro() {
    if (root?.dataset.screen !== "intro") return;
    silentIntro = false;
    eggIntro = false;
    clearInterval(introWatch);
    // Fondu : la dernière image du générique s'efface dans la carte floutée du menu.
    root.classList.add("is-intro-out");
    clearTimeout(introOutTimer);
    introOutTimer = setTimeout(() => { root?.classList.remove("is-intro-out"); root?.querySelector("[data-amt-intro-video]")?.pause(); }, 1300);
    showMenu();
    // Générique passé : on saute le silence, le thème démarre tout de suite.
    if (theme && theme.currentTime < THEME_AT) { try { theme.currentTime = THEME_AT; } catch {} }
    if (theme?.paused && themeOn && !muted) theme.play()?.catch(() => {});
  }

  let introOutTimer = 0;

  // ---------- Thème du menu ----------
  let theme = null;
  let themeOn = false;
  let themeFade = 0;
  function startTheme(at) {
    if (!theme) {
      theme = new Audio(THEME);
      theme.preload = "auto";
      // En boucle, on repart après le silence.
      theme.addEventListener("ended", () => { if (!themeOn) return; theme.currentTime = THEME_AT; theme.play()?.catch(() => {}); });
    }
    clearInterval(themeFade);
    themeOn = true;
    theme.muted = muted;
    try { theme.volume = .85; } catch {}
    try { theme.currentTime = at; } catch {}
    theme.play()?.catch(() => {});
  }
  // Pendant le silence, on recale le thème sur la vidéo (la musique n'a pas encore commencé).
  function syncTheme(video) {
    if (!theme || !themeOn || video.currentTime > THEME_AT - .3) return;
    if (Math.abs(theme.currentTime - video.currentTime) > .08) { try { theme.currentTime = video.currentTime; } catch {} }
  }
  // Fondu en un nombre fixe de pas : sur iOS le volume ne bouge pas, on coupe quand même à la fin.
  function stopTheme(now = false) {
    themeOn = false;
    clearInterval(themeFade);
    if (!theme) return;
    const player = theme;
    if (now) { player.pause(); return; }
    let steps = 0;
    themeFade = setInterval(() => {
      steps += 1;
      try { player.volume = Math.max(0, .85 - steps * .1); } catch {}
      if (steps < 8) return;
      clearInterval(themeFade);
      player.pause();
      try { player.volume = .85; } catch {}
    }, 40);
  }

  function close() {
    root?.querySelector("[data-amt-intro-video]")?.pause();
    stopTheme(true);
    stopLoop();
    Music.stop(.1);
    game = null;
    root?.remove();
    root = null;
    document.body.classList.remove("amt-open");
    options.onClose?.();
  }

  document.addEventListener("keydown", (event) => { if (event.key === "Escape" && root) close(); });
  document.addEventListener("click", (event) => {
    if (!event.target.closest("[data-almarj-open]")) return;
    event.preventDefault();
    open();
  });
  window.ImmigreAlMarj = { open, close };
})();
