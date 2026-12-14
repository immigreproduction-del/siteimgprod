import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const root = new URL("../public/monde/", import.meta.url);
const [soundscapeCode, soundCode] = await Promise.all([
  readFile(new URL("paysage-sonore.js", root), "utf8"),
  readFile(new URL("sound.js", root), "utf8"),
]);

function audioHarness(storage = new Map(), desktop = true) {
  let audio;
  let elapsed = 0;
  let nextTimer = 0;
  let pitch = 0.18;
  const timers = new Map();
  const nodes = [];
  const parameter = (value) => ({
    value,
    actions: [],
    setTargetAtTime(v, at, speed) { this.actions.push(["target", v, at, speed]); this.value = v; },
    setValueAtTime(v, at) { this.actions.push(["set", v, at]); this.value = v; },
    linearRampToValueAtTime(v, at) { this.actions.push(["linear", v, at]); this.value = v; },
    exponentialRampToValueAtTime(v, at) { this.actions.push(["exponential", v, at]); this.value = v; },
  });
  const node = (kind, parameters = {}) => {
    const element = {
      kind,
      links: new Set(),
      connect(target) { this.links.add(target); return target; },
      disconnect() { this.links.clear(); },
      start() { this.started = true; },
      stop() { assert.ok(!this.stopped, `${kind} déjà arrêté`); this.stopped = true; },
    };
    for (const [name, value] of Object.entries(parameters)) element[name] = parameter(value);
    nodes.push(element);
    return element;
  };
  class AudioContext {
    constructor() { audio = this; this.destination = node("destination"); }
    sampleRate = 8000;
    state = "running";
    get currentTime() { return elapsed / 1000; }
    createGain() { return node("gain", { gain: 1 }); }
    createBiquadFilter() { return node("biquad", { frequency: 350, Q: 1 }); }
    createStereoPanner() { return node("pan", { pan: 0 }); }
    createDelay() { return node("delay", { delayTime: 0 }); }
    createBufferSource() { return node("buffer", { playbackRate: 1 }); }
    createOscillator() { return node("osc", { frequency: 440, detune: 0 }); }
    createConvolver() { return node("convolver"); }
    createDynamicsCompressor() { return node("compressor", { threshold: -24, ratio: 12, knee: 30, attack: .003, release: .25 }); }
    createBuffer(channels, length) {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { duration: length / this.sampleRate, getChannelData: (i) => data[i] };
    }
    decodeAudioData(data, done) { done(this.createBuffer(1, this.sampleRate)); }
  }
  const addTimer = (run, delay, repeat = false) => {
    const id = ++nextTimer;
    timers.set(id, { run, at: elapsed + Math.max(1, delay), delay, repeat });
    return id;
  };
  const advance = (ms) => {
    const end = elapsed + ms;
    while (true) {
      const next = [...timers.entries()].sort((a, b) => a[1].at - b[1].at)[0];
      if (!next || next[1].at > end) break;
      const [id, timer] = next;
      assert.ok(Number.isFinite(timer.at));
      elapsed = timer.at;
      if (timer.repeat) timer.at += timer.delay;
      else timers.delete(id);
      timer.run();
    }
    elapsed = end;
  };
  const scene = { noel: false, light: 1 };
  const browser = {
    AudioContext,
    AbortController,
    URL,
    URLSearchParams,
    addEventListener() {},
    location: new URL("https://example.test/monde/"),
    navigator: { userAgent: "Tests bureau" },
    document: { hidden: false, addEventListener() {} },
    performance: { now: () => elapsed, timeOrigin: 0 },
    localStorage: {
      getItem: (id) => storage.get(id) ?? null,
      setItem: (id, value) => storage.set(id, value),
    },
    Math: Object.assign(Object.create(Math), { random() { pitch = (pitch + .037) % .32; return pitch; } }),
    setTimeout: addTimer,
    clearTimeout: (id) => timers.delete(id),
    setInterval: (run, delay) => addTimer(run, delay, true),
    clearInterval: (id) => timers.delete(id),
    fetch: async (url) => ({ ok: !String(url).includes("/api/"), arrayBuffer: async () => new ArrayBuffer(16) }),
    WorldMaps: { desktop, pistes: { lift: () => ({ moving: true }) } },
    WorldFete: { season: () => scene.noel ? "noel" : "normal" },
    WorldSky: { state: () => ({ light: scene.light }), bustle: () => scene.light ? 1 : .15 },
  };
  browser.window = browser;
  browser.parent = browser;
  vm.createContext(browser);
  vm.runInContext(soundscapeCode, browser, { filename: "paysage-sonore.js" });
  return {
    soundscape: browser.WorldSoundscape, AudioContext, nodes, timers, advance, scene,
    start() {
      vm.runInContext(soundCode, browser, { filename: "sound.js" });
      assert.equal(browser.WorldSound.locked, false);
      const [master, interactions, players, instruments, music, ambience, soundboard, alerts] = nodes.filter(({ kind }) => kind === "gain");
      return { engine: browser.WorldSound, audio, buses: { master, interactions, players, instruments, music, ambience, soundboard, alerts } };
    },
  };
}

async function mapIds() {
  const folder = new URL("maps/", root);
  const sources = await Promise.all((await readdir(folder)).filter((name) => name.endsWith(".js")).map((name) => readFile(new URL(name, folder), "utf8")));
  return sources.flatMap((source) => [...source.matchAll(/\b(?:Maps|WorldMaps)\.define\(\{\s*id: "([a-z0-9]+)"/g)].map((match) => match[1]));
}

function outputTo(node, target, visited = new Set()) {
  if (node === target) return true;
  if (visited.has(node)) return false;
  visited.add(node);
  return [...(node.links || [])].some((next) => outputTo(next, target, visited));
}

test("34 signatures sonores avec relief stéréo, événements de Noël et arrêt de la scène", async () => {
  const ids = await mapIds();
  assert.equal(new Set(ids).size, 34);
  const signatures = new Set();
  for (const id of ids) {
    const { soundscape, AudioContext, advance, timers, nodes } = audioHarness();
    const audio = new AudioContext();
    const listener = { x: 640, y: 440 };
    const scene = { light: 1, noel: false, lift: true };
    const played = [];
    const sounds = [];
    const handles = [];
    const out = audio.createGain();
    const room = soundscape.create(id, {
      audio, out, listener,
      loop(input, options) {
        sounds.push(options.freq);
        assert.ok(outputTo(input, out));
        const handle = { gain: audio.createGain(), stop: () => handles.push("loop") };
        return handle;
      },
      lfo: () => ({ stop: () => handles.push("lfo") }),
      emit: (name, x, y, vol) => played.push({ name, x, y, vol }),
      state: () => scene,
    });
    assert.ok(room, id);
    advance(18000);
    const day = new Set(played.map(({ name }) => name));
    assert.ok(day.size, id);
    assert.ok(played.every(({ vol }) => vol > 0 && vol <= 1), id);
    signatures.add([...sounds, ...day].join("/"));
    const pans = nodes.filter(({ kind }) => kind === "pan");
    listener.x = 10;
    advance(200);
    const left = pans.map(({ pan }) => pan.value);
    listener.x = 1270;
    advance(200);
    assert.ok(pans.some(({ pan }, i) => pan.value < left[i]), id);
    listener.x = 640;
    scene.noel = true;
    played.length = 0;
    advance(23500);
    assert.ok(played.some(({ name }) => !day.has(name)), `${id} à Noël`);
    room.silence();
    const count = played.length;
    advance(35000);
    assert.equal(played.length, count);
    room.stop();
    assert.equal(timers.size, 0);
    assert.equal(handles.length, sounds.length * 2);
  }
  assert.equal(signatures.size, 34);
});

test("six mixages persistants, anciens réglages, Master et silence", async () => {
  const storage = new Map([
    ["monde-sound", JSON.stringify({ volume: .65, radio: false, boardVolume: .35 })],
    ["mixKaf0", "25"], ["mixKaf1", "45"], ["mixKaf2", "55"], ["mixKaf3", "75"],
  ]);
  const harness = audioHarness(storage);
  const { engine, buses } = harness.start();
  const mix = { music: 0, ambience: .25, interactions: .45, players: .55, soundboard: .35, instruments: .75 };
  assert.deepEqual({ ...engine.settings.mix }, mix);
  const values = () => Object.fromEntries(Object.keys(mix).map((name) => [name, buses[name].gain.value]));
  for (const channel of Object.keys(mix)) {
    engine.setMix(channel, .6);
    const before = values();
    assert.ok(before[channel] > 0, channel);
    engine.setMix(channel, 0);
    assert.deepEqual(values(), { ...before, [channel]: 0 }, channel);
    engine.setMix(channel, .7);
  }
  engine.setMix("unknown", 1);
  engine.setMix("ambient", NaN);
  assert.deepEqual(JSON.parse(storage.get("monde-sound")).mix, Object.fromEntries(Object.keys(mix).map((key) => [key, .7])));
  const { engine: reopened } = audioHarness(storage).start();
  assert.deepEqual({ ...reopened.settings.mix }, { ...engine.settings.mix });
  engine.setVolume(.5);
  assert.equal(buses.master.gain.value, .5 ** 1.6);
  assert.equal(buses.soundboard.gain.value, .7 ** 1.6 * .5 ** 1.6);
  engine.setMuted(true);
  assert.equal(buses.master.gain.value, 0);
  assert.equal(buses.soundboard.gain.value, 0);
  assert.equal(buses.alerts.gain.value, 1);
  engine.setHush(true);
  assert.equal(buses.alerts.gain.value, 0);
  engine.setMuted(false);
  engine.setHush(false);
  engine.setRadioVolume(.39);
  engine.setBoardVolume(.48);
  assert.equal(engine.settings.mix.music, .39);
  assert.equal(engine.settings.mix.soundboard, .48);
  const web = audioHarness(storage, false).start();
  assert.equal(web.buses.interactions.gain.value, 1);
  assert.equal(web.buses.soundboard.gain.value, .48 ** 1.6);
});

test("les sources du monde traversent leur catégorie, résonance, immersion et fondus compris", async () => {
  const { nodes, advance, timers, start } = audioHarness();
  const { engine, buses } = start();
  engine.setAmbience("studio");
  engine.setListener(600, 450);
  const verifyRoute = (name, play) => {
    const since = nodes.length;
    play();
    const source = nodes.slice(since).find((node) => ["osc", "buffer"].includes(node.kind));
    assert.ok(source, name);
    assert.ok(outputTo(source, buses[name]), name);
    return nodes.slice(since).find((node) => node.kind === "pan");
  };
  const left = verifyRoute("interactions", () => engine.play("footSnow", { x: 400, y: 446 }));
  const right = verifyRoute("players", () => engine.play("footGrass", { x: 800, y: 455, other: true }));
  assert.ok(left.pan.value < 0 && right.pan.value > 0);
  verifyRoute("instruments", () => engine.studioPiano(60, 800, 454));
  verifyRoute("instruments", () => engine.play("pad", { x: 770, y: 452 }));
  verifyRoute("alerts", () => engine.play("chime"));
  const sinceSample = nodes.length;
  engine.sample(["/assets/monde/test.ogg"], { x: 718, y: 473 });
  await new Promise((resolve) => setImmediate(resolve));
  const sample = nodes.slice(sinceSample).find((node) => node.kind === "buffer");
  assert.ok(sample && outputTo(sample, buses.soundboard));
  sample.onended();
  assert.ok(!outputTo(sample, buses.soundboard));

  const muffle = nodes.find(({ kind }) => kind === "biquad");
  const taps = nodes.filter(({ kind }) => kind === "delay");
  assert.deepEqual(taps.map(({ delayTime }) => delayTime.value), [.024, .053]);
  engine.setAmbience("egouts");
  assert.deepEqual(taps.map(({ delayTime }) => delayTime.value), [.12, .234]);
  engine.setAmbience("oubliettes");
  assert.deepEqual(taps.map(({ delayTime }) => delayTime.value), [.16, .315]);
  assert.equal(nodes.filter(({ kind }) => kind === "delay").length, 2);
  const sinceDiving = nodes.length;
  engine.setUnderwater(true);
  assert.equal(muffle.frequency.value, 520);
  assert.ok(muffle.frequency.actions.at(-1)[3] > 0);
  const bubbles = nodes.slice(sinceDiving).filter(({ kind }) => kind === "buffer");
  assert.equal(bubbles.length, 2);
  assert.ok(bubbles.every((source) => outputTo(source, buses.ambience)));
  engine.setAmbience("foret");
  assert.equal(muffle.frequency.value, 20000);
  const fades = nodes.filter(({ kind, gain }) => kind === "gain" && gain.actions.some((action) => action[3] === .39));
  assert.ok(fades.length >= 3);
  advance(4500);
  assert.ok(fades.every(({ links }) => links.size === 0));
  assert.equal([...timers.values()].filter((timer) => timer.repeat && timer.delay === 160).length, 1);
});
