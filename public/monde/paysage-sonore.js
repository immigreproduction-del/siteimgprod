/* Sources de décor du bureau, repérées dans les coordonnées des cartes 2D. */
(() => {
  "use strict";

  const clamp = (n, low = 0, high = 1) => Math.min(high, Math.max(low, n));
  const layer = (voice, x, y, range, level, when) => ({ voice, x, y, range, level, when });
  const call = (voice, x, y, range, level, min, max, when) => ({ voice, x, y, range, level, min, max, when });

  const TEXTURES = {
    air: { freq: 330, type: "bandpass", q: 0.62, swell: 0.11, depth: 0.18 },
    branches: { freq: 1420, type: "bandpass", q: 0.54, brown: false, swell: 0.27, depth: 0.45 },
    traffic: { freq: 157, type: "bandpass", q: 0.83, swell: 0.16, depth: 0.24 },
    spray: { freq: 1620, type: "bandpass", q: 0.62, brown: false, swell: 0.96, depth: 0.2 },
    swell: { freq: 520, type: "lowpass", q: 0.6, swell: 0.17, depth: 0.57 },
    stream: { freq: 710, type: "bandpass", q: 0.7, brown: false, swell: 0.68, depth: 0.34 },
    ventilation: { freq: 278, type: "bandpass", q: 3.2, swell: 0.09, depth: 0.08 },
    engine: { freq: 108, type: "bandpass", q: 4.2, swell: 0.41, depth: 0.46 },
    fire: { freq: 360, type: "lowpass", q: 0.6, swell: 2.3, depth: 0.3 },
    sand: { freq: 2720, type: "bandpass", q: 0.86, brown: false, swell: 0.35, depth: 0.55 },
    cable: { freq: 1760, type: "bandpass", q: 6.4, brown: false, swell: 0.37, depth: 0.38 },
    insects: { freq: 4770, type: "bandpass", q: 7.5, brown: false, swell: 3.9, depth: 0.75 },
    crowd: { freq: 460, type: "bandpass", q: 0.6, swell: 0.47, depth: 0.29 },
    snow: { freq: 2210, type: "bandpass", q: 0.68, brown: false, swell: 0.38, depth: 0.41 },
  };

  // [coupe-aigu, niveau, première réflexion, deuxième réflexion]. Les meubles
  // et rideaux étouffent les pièces d'habitation, la pierre porte plus loin.
  const PROFILES = {
    kafville: {
      outside: true,
      beds: [layer("traffic", 130, 500, 930, .16), layer("stream", 690, 540, 770, .057), layer("crowd", 1040, 495, 740, .085, "day")],
      cues: [call("roucou", 230, 290, 820, .34, 6, 14, "day"), call("chatter", 950, 490, 770, .26, 10, 23, "day"), call("honk", 80, 460, 1100, .23, 15, 32, "day"), call("bell", 670, 230, 1250, .26, 11, 25, "noel")],
    },
    foret: {
      outside: true,
      beds: [layer("branches", 330, 205, 1150, .058), layer("stream", 1040, 527, 900, .098), layer("insects", 720, 435, 880, .028, "mildNight")],
      cues: [call("bird", 300, 240, 1040, .49, 3, 10, "day"), call("bird", 1030, 190, 900, .4, 6, 14, "day"), call("hoot", 840, 195, 1150, .29, 9, 23, "night"), call("snowGust", 980, 290, 1070, .32, 7, 17, "noel")],
    },
    plage: {
      outside: true,
      beds: [layer("swell", 1110, 520, 1600, .33), layer("spray", 757, 538, 1180, .062), layer("air", 220, 280, 1240, .087)],
      cues: [call("surf", 940, 545, 1360, .98, 3, 9), call("gull", 1070, 255, 1310, .6, 5, 14, "day"), call("clong", 1120, 445, 1160, .11, 12, 24, "night"), call("snowGust", 600, 435, 1100, .34, 8, 22, "noel")],
    },
    toits: {
      outside: true,
      beds: [layer("air", 1030, 205, 1330, .16), layer("traffic", 295, 665, 1040, .13)],
      cues: [call("roucou", 647, 270, 970, .41, 5, 12, "day"), call("honk", 185, 685, 1060, .29, 11, 22, "day"), call("clac", 1105, 343, 920, .24, 11, 22, "night"), call("sonnaille", 400, 480, 1170, .23, 11, 26, "noel")],
    },
    coffre: {
      room: [3150, .2, .08, .177],
      beds: [layer("stream", 640, 652, 1280, .10), layer("engine", 1040, 340, 820, .13)],
      cues: [call("jetons", 1038, 416, 1060, .63, 3, 11), call("grind", 1040, 300, 1020, .33, 7, 17), call("clong", 245, 330, 1100, .28, 12, 22), call("sonnaille", 670, 300, 1190, .25, 9, 20, "noel")],
    },
    egouts: {
      room: [2250, .24, .12, .234],
      beds: [layer("stream", 270, 575, 980, .12), layer("spray", 1060, 500, 900, .067)],
      cues: [call("drip", 980, 470, 1030, .49, 2, 6), call("clong", 230, 310, 1060, .21, 9, 19), call("squeak", 1140, 577, 950, .26, 8, 21), call("crack", 750, 430, 1080, .29, 5, 14, "noel")],
    },
    oubliettes: {
      room: [1780, .30, .16, .315],
      beds: [layer("air", 925, 380, 1000, .091), layer("engine", 260, 340, 790, .066)],
      cues: [call("drip", 1000, 440, 1170, .67, 2, 7), call("grincement", 250, 400, 1010, .28, 8, 20), call("clong", 700, 530, 930, .23, 12, 28), call("tintement", 240, 480, 1120, .20, 7, 19, "noel")],
    },
    trone: {
      room: [3700, .16, .095, .188],
      beds: [layer("air", 1090, 245, 1030, .075), layer("fire", 480, 405, 990, .11)],
      cues: [call("clink", 260, 480, 1000, .68, 3, 10), call("grincement", 1085, 390, 975, .30, 8, 19), call("crackle", 490, 390, 910, .53, 5, 12), call("tintement", 860, 290, 1260, .31, 8, 22, "noel")],
    },
    studio: {
      room: [2200, .052, .024, .053],
      beds: [layer("ventilation", 255, 330, 945, .094), layer("engine", 705, 474, 680, .06)],
      cues: [call("relay", 690, 405, 765, .64, 4, 10), call("metronome", 1060, 465, 850, .58, 9, 22), call("clac", 775, 540, 795, .21, 12, 25, "night"), call("sonnaille", 936, 435, 1010, .20, 9, 22, "noel")],
    },
    kafe: {
      room: [4200, .098, .041, .086],
      beds: [layer("ventilation", 260, 381, 960, .052), layer("crowd", 890, 510, 1000, .12, "day")],
      cues: [call("clink", 700, 530, 1060, .61, 4, 10), call("steam", 245, 442, 970, .52, 8, 21), call("chatter", 999, 482, 990, .38, 6, 14, "day"), call("bell", 139, 360, 1070, .43, 7, 20, "noel")],
    },
    kafkanap: {
      room: [2050, .045, .032, .065],
      beds: [layer("traffic", 345, 398, 960, .11, "day"), layer("ventilation", 245, 538, 970, .05)],
      cues: [call("creak", 605, 557, 1030, .49, 4, 13), call("switch", 458, 466, 860, .40, 12, 26), call("honk", 240, 394, 1030, .21, 9, 21, "day"), call("bell", 985, 440, 1130, .23, 8, 24, "noel")],
    },
    kafkuisine: {
      room: [4200, .115, .042, .096],
      beds: [layer("ventilation", 960, 450, 1060, .13), layer("stream", 505, 490, 850, .032)],
      cues: [call("dish", 506, 512, 980, .62, 3, 10), call("steam", 875, 489, 1060, .45, 8, 20), call("drip", 525, 504, 980, .24, 6, 15, "night"), call("tintement", 610, 473, 1070, .26, 7, 18, "noel")],
    },
    kafsetup: {
      room: [2300, .064, .035, .066],
      beds: [layer("ventilation", 730, 480, 910, .16), layer("traffic", 216, 304, 980, .054, "day")],
      cues: [call("typing", 745, 460, 1050, .58, 4, 14), call("relay", 1102, 470, 860, .43, 8, 20), call("click", 650, 400, 1100, .27, 8, 20, "noel")],
    },
    vieilleboite: {
      room: [1900, .14, .067, .163],
      beds: [layer("air", 1024, 200, 1010, .096), layer("ventilation", 300, 395, 900, .047)],
      cues: [call("creak", 560, 590, 1100, .56, 4, 12), call("clong", 1080, 454, 1110, .28, 8, 19), call("drip", 220, 550, 940, .47, 8, 16, "night"), call("tintement", 965, 396, 1070, .21, 8, 22, "noel")],
    },
    boite: {
      room: [2500, .13, .052, .117],
      beds: [layer("engine", 275, 525, 980, .11), layer("crowd", 720, 505, 1240, .1, "night")],
      cues: [call("relay", 370, 460, 1000, .44, 5, 14), call("clink", 1100, 495, 860, .57, 8, 16), call("chatter", 830, 500, 1040, .48, 4, 13, "night"), call("sonnaille", 945, 370, 1060, .33, 8, 19, "noel")],
    },
    plateau: {
      room: [3900, .12, .058, .131],
      beds: [layer("crowd", 700, 624, 1280, .11, "day"), layer("ventilation", 1100, 312, 930, .06)],
      cues: [call("chatter", 1050, 470, 980, .46, 4, 11, "day"), call("relay", 410, 475, 900, .57, 7, 16), call("clac", 225, 516, 1000, .33, 7, 19, "night"), call("tintement", 636, 320, 1090, .26, 8, 20, "noel")],
    },
    supermarche: {
      room: [5100, .086, .039, .083],
      beds: [layer("ventilation", 925, 437, 1020, .14), layer("crowd", 475, 490, 900, .13, "day")],
      cues: [call("beep", 1025, 515, 960, .48, 3, 9), call("cart", 520, 511, 1070, .42, 8, 17, "day"), call("doorbell", 210, 405, 1000, .35, 7, 16, "noel")],
    },
    qg: {
      room: [2120, .105, .055, .112],
      beds: [layer("engine", 920, 495, 1080, .12), layer("ventilation", 365, 270, 1100, .082)],
      cues: [call("relay", 930, 390, 1050, .58, 5, 13), call("beep", 704, 470, 880, .25, 9, 22), call("switch", 305, 430, 1000, .43, 10, 22), call("click", 665, 400, 990, .27, 7, 18, "noel")],
    },
    gare: {
      outside: true,
      room: [2600, .065, .065, .154],
      beds: [layer("traffic", 248, 560, 1110, .13), layer("engine", 1020, 550, 1080, .092)],
      cues: [call("joint", 780, 600, 1160, .5, 4, 12), call("portes", 915, 527, 1100, .38, 9, 20), call("chatter", 294, 530, 895, .44, 5, 14, "day"), call("sonnaille", 391, 372, 1120, .31, 8, 20, "noel")],
    },
    armagare: {
      outside: true,
      beds: [layer("swell", 750, 600, 1230, .21), layer("sand", 1000, 500, 960, .043)],
      cues: [call("tchou", 901, 492, 1150, .6, 5, 15), call("joint", 820, 581, 1150, .39, 8, 17), call("creak", 330, 540, 1110, .27, 9, 23, "night"), call("sonnaille", 393, 415, 1050, .28, 8, 20, "noel")],
    },
    armadillo: {
      outside: true,
      beds: [layer("sand", 990, 520, 1120, .082), layer("insects", 200, 375, 1030, .032, "mildDay")],
      cues: [call("corbeau", 820, 292, 1170, .40, 6, 15, "day"), call("creak", 360, 531, 1080, .4, 6, 16), call("hurlement", 1100, 230, 1350, .46, 9, 23, "night"), call("sonnaille", 885, 441, 1150, .24, 8, 20, "noel")],
    },
    armaville: {
      outside: true,
      beds: [layer("crowd", 670, 565, 1000, .12, "day"), layer("sand", 210, 488, 1110, .058)],
      cues: [call("eperons", 680, 520, 1100, .58, 4, 13), call("clong", 1005, 455, 1060, .31, 6, 16, "day"), call("creak", 950, 480, 1050, .43, 8, 20, "night"), call("bell", 355, 362, 1060, .28, 8, 21, "noel")],
    },
    saloon: {
      room: [3330, .1, .051, .114],
      beds: [layer("crowd", 785, 488, 1060, .14, "day"), layer("air", 230, 470, 970, .06)],
      cues: [call("jetons", 911, 486, 990, .48, 5, 14), call("creak", 280, 505, 1000, .32, 6, 15), call("clink", 606, 435, 1040, .54, 4, 12), call("sonnaille", 245, 413, 1080, .29, 8, 18, "noel")],
    },
    sherif: {
      room: [2820, .11, .069, .138],
      beds: [layer("air", 975, 435, 1000, .08), layer("engine", 460, 470, 830, .075)],
      cues: [call("paper", 595, 485, 1040, .58, 4, 11), call("clong", 1010, 470, 1010, .2, 10, 23), call("creak", 248, 482, 1040, .42, 8, 19, "night"), call("tintement", 637, 360, 1110, .25, 8, 21, "noel")],
    },
    sahara: {
      outside: true,
      beds: [layer("sand", 940, 440, 1440, .14), layer("air", 395, 240, 1440, .11)],
      cues: [call("dust", 740, 448, 1420, .65, 3, 9), call("wouf", 175, 535, 1030, .26, 10, 23, "night"), call("sonnaille", 1015, 465, 1150, .24, 8, 21, "noel")],
    },
    oasis: {
      outside: true,
      beds: [layer("stream", 468, 567, 1240, .099), layer("branches", 930, 260, 1020, .075), layer("insects", 770, 585, 890, .024, "mildNight")],
      cues: [call("bird", 955, 210, 1160, .36, 5, 14, "day"), call("drip", 525, 550, 1070, .52, 5, 12), call("dish", 1110, 510, 850, .34, 9, 22, "day"), call("bell", 1004, 366, 1100, .33, 8, 19, "noel")],
    },
    erg: {
      outside: true,
      beds: [layer("sand", 1005, 450, 1150, .091), layer("insects", 395, 510, 1040, .039, "mildNight")],
      cues: [call("dig", 350, 569, 1040, .47, 7, 14), call("dust", 980, 489, 1200, .42, 7, 15), call("creak", 820, 448, 970, .28, 9, 22, "night"), call("sonnaille", 678, 420, 1160, .29, 8, 21, "noel")],
    },
    pistes: {
      outside: true,
      beds: [layer("cable", 490, 298, 1210, .071), layer("engine", 865, 482, 1020, .15), layer("snow", 270, 522, 990, .04)],
      cues: [call("lift", 888, 449, 1120, .71, 3, 12, "lift"), call("scrape", 275, 513, 1050, .36, 5, 14, "day"), call("tintement", 620, 329, 1120, .35, 8, 20, "noel")],
    },
    telesiege: {
      outside: true,
      beds: [layer("cable", 620, 346, 1440, .13), layer("air", 180, 400, 1300, .22)],
      cues: [call("lift", 670, 352, 1280, .77, 3, 9), call("grincement", 542, 396, 1200, .56, 5, 14), call("sonnaille", 560, 418, 1210, .39, 8, 20, "noel")],
    },
    station: {
      outside: true,
      beds: [layer("engine", 220, 485, 1030, .159), layer("crowd", 855, 510, 1110, .11, "day"), layer("snow", 720, 435, 1290, .047)],
      cues: [call("lift", 274, 433, 1150, .52, 4, 11, "lift"), call("chatter", 985, 466, 1100, .35, 5, 16, "day"), call("snowGust", 1050, 517, 980, .38, 6, 16, "night"), call("bell", 817, 386, 1120, .44, 8, 20, "noel")],
    },
    piste: {
      outside: true,
      beds: [layer("snow", 600, 485, 1350, .091), layer("air", 942, 282, 1250, .129)],
      cues: [call("carve", 645, 498, 1200, .49, 4, 11, "day"), call("splat", 980, 537, 1070, .35, 7, 18), call("snowGust", 995, 342, 1260, .41, 8, 21, "noel")],
    },
    lac: {
      outside: true,
      beds: [layer("air", 1050, 310, 1230, .11), layer("fire", 260, 510, 690, .15)],
      cues: [call("crack", 729, 555, 1400, .69, 3, 10), call("crackle", 261, 500, 760, .56, 5, 12), call("hoot", 1130, 262, 1220, .26, 10, 22, "night"), call("sonnaille", 410, 422, 1080, .24, 8, 19, "noel")],
    },
    sommet: {
      outside: true,
      beds: [layer("air", 755, 235, 1530, .22), layer("snow", 132, 415, 1080, .069)],
      cues: [call("snowGust", 900, 320, 1490, .55, 4, 12), call("corbeau", 595, 180, 1120, .23, 9, 23, "day"), call("crack", 855, 490, 1150, .27, 10, 23, "night"), call("sonnaille", 637, 462, 1190, .21, 8, 22, "noel")],
    },
    chalet: {
      room: [2600, .088, .044, .093],
      beds: [layer("fire", 300, 487, 1090, .18), layer("crowd", 825, 474, 1060, .074, "day"), layer("air", 1174, 350, 970, .062)],
      cues: [call("crackle", 302, 490, 1210, .65, 2, 6), call("dish", 838, 490, 930, .59, 5, 13, "day"), call("thunk", 290, 490, 1020, .31, 10, 23, "night"), call("tintement", 806, 408, 1130, .35, 8, 20, "noel")],
    },
  };

  function spatial(source, ear, floor = 0) {
    const dx = source.x - ear.x;
    const distance = Math.hypot(dx, source.y - ear.y);
    return {
      gain: floor + (1 - floor) * clamp(1 - distance / source.range) ** 1.35,
      pan: clamp(dx / 565, -.86, .86),
      distance,
    };
  }

  function create(id, { audio, out, listener, loop, lfo, emit, state }) {
    const profile = PROFILES[id];
    if (!profile) return null;
    const now = () => audio.currentTime;
    const initial = now();
    const randomDelay = (min, max) => min + Math.random() * (max - min);
    const texture = (source) => {
      const { swell, depth, ...options } = TEXTURES[source.voice];
      const gain = audio.createGain();
      gain.gain.value = 0;
      const panner = audio.createStereoPanner?.();
      let end = gain;
      if (panner) { gain.connect(panner); end = panner; }
      end.connect(out);
      const bed = loop(gain, { ...options, vol: 1 });
      const drift = lfo(bed.gain.gain, swell * randomDelay(.8, 1.2), depth);
      return { source, gain, panner, bed, drift, amount: -1, pan: Infinity };
    };

    const beds = profile.beds.map(texture);
    const cues = profile.cues.map((source, i) => ({ source, next: initial + randomDelay(i ? 3.4 : 1.6, i ? 7.8 : 3.6), active: false }));
    let scene, nextState = -Infinity;
    const mode = (when) => {
      const day = .13 + .87 * scene.light;
      const night = .08 + .92 * (1 - scene.light);
      switch (when) {
        case "day": return day;
        case "night": return night;
        case "mildDay": return scene.noel ? 0 : day;
        case "mildNight": return scene.noel ? 0 : night;
        case "noel": return scene.noel ? 1 : 0;
        case "lift": return scene.lift ? 1 : 0;
        default: return 1;
      }
    };

    function tick() {
      const at = now();
      if (at >= nextState) {
        scene = state();
        nextState = at + .8;
      }
      for (const bed of beds) {
        const { source, gain, panner } = bed;
        const place = spatial(source, listener, profile.outside ? .23 : .12);
        const winter = profile.outside && scene.noel && (source.voice === "branches" || source.voice === "crowd") ? .47 : 1;
        const amount = source.level * place.gain * mode(source.when) * winter;
        if (Math.abs(bed.amount - amount) > .0008) {
          gain.gain.setTargetAtTime(amount, at, .23);
          bed.amount = amount;
        }
        if (panner && Math.abs(bed.pan - place.pan) > .025) {
          panner.pan.setTargetAtTime(place.pan, at, .18);
          bed.pan = place.pan;
        }
      }
      for (const cue of cues) {
        const { source } = cue;
        const strength = mode(source.when);
        const active = strength >= .21;
        if (active && !cue.active && cue.next > at + 7) cue.next = at + randomDelay(2, 5);
        cue.active = active;
        if (at < cue.next) continue;
        cue.next = at + randomDelay(source.min, source.max) / Math.max(.4, strength);
        if (!active || scene.quiet || audio.state !== "running" || Math.random() > strength) continue;
        const place = spatial(source, listener, .075);
        if (source.level * place.gain >= .025) emit(source.voice, source.x, source.y, source.level * place.gain, out);
      }
    }

    tick();
    const timer = setInterval(tick, 160);
    return {
      silence: () => clearInterval(timer),
      stop() {
        clearInterval(timer);
        for (const { gain, panner, bed, drift } of beds) {
          drift.stop();
          bed.stop();
          gain.disconnect();
          panner?.disconnect();
        }
      },
    };
  }

  window.WorldSoundscape = { create, spatial, room: (id) => PROFILES[id]?.room };
})();
