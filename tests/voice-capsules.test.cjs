const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
async function main() {
  let clock = 0, acquire, deadline, stopped = 0;
  const recorders = [], errors = [], ready = [];
  const listeners = {};
  const stream = () => ({ getTracks: () => [{ stop: () => { stopped++; } }] });
  class Recorder {
    static isTypeSupported(type) { return type === 'audio/webm;codecs=opus'; }
    constructor(source, options) { this.source = source; this.mimeType = options.mimeType; this.state = 'inactive'; recorders.push(this); }
    start() { this.state = 'recording'; }
    stop() { this.state = 'inactive'; }
    deliver() { this.ondataavailable({ data: new Blob(['voice']) }); this.onstop(); }
  }
  const context = {
    window: { addEventListener() {} },
    document: { addEventListener(type, fn) { (listeners[type] ||= []).push(fn); }, documentElement: {}, querySelectorAll: () => [] },
    navigator: { mediaDevices: { getUserMedia: () => new Promise(resolve => { acquire = resolve; }) } },
    MediaRecorder: Recorder, MutationObserver: class { observe() {} }, Blob,
    performance: { now: () => clock },
    setInterval: () => 1, clearInterval() {},
    setTimeout: (fn, ms) => { assert.equal(ms, 30000); deadline = fn; return 2; }, clearTimeout() {},
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public/voice-capsules.js'), 'utf8'), context);
  const Recording = context.window.ImmigreVoice.Recording;
  const recording = new Recording(() => {}, (blob, duration) => ready.push({ blob, duration }), error => errors.push(error));
  // A permission response arriving after the sheet was closed cannot reopen the microphone.
  let pending = recording.start(); recording.cancel(); acquire(stream()); await pending;
  assert.equal(recorders.length, 0); assert.ok(stopped > 0);
  pending = recording.start(); acquire(stream()); await pending;
  clock = 30000; deadline();
  assert.equal(recorders[0].state, 'inactive'); assert.equal(recording.stream, null);
  recorders[0].deliver(); await recording.stopped;
  assert.equal(ready.length, 1); assert.equal(ready[0].duration, 30); assert.ok(ready[0].blob.size);
  // The old recorder's delayed stop callback must not stop a newer recording or publish the old one.
  pending = recording.start(); acquire(stream()); await pending;
  const old = recorders.at(-1);
  pending = recording.start(); const newerStream = stream(); acquire(newerStream); await pending;
  const newer = recorders.at(-1); const before = stopped;
  old.deliver(); assert.equal(recording.stream, newerStream); assert.equal(newer.state, 'recording');
  assert.equal(stopped, before + 1); assert.equal(ready.length, 1);
  clock += 1500; const stop = recording.stop(); newer.deliver(); await stop;
  assert.equal(ready.length, 2); assert.equal(errors.length, 0);
  const markup = context.window.ImmigreVoice.render('https://example.com/a.mp3?x="bad', '<script>');
  assert.ok(!markup.includes('<script>')); assert.ok(markup.includes('&lt;script&gt;'));
  // The visible progress line and accessible seek control follow the actual audio clock.
  const seek = {}, label = {}, button = { dataset: {}, setAttribute() {} }, properties = {};
  const card = { style: { setProperty(name, value) { properties[name] = value; } }, classList: { toggle() {} },
    querySelector(selector) { return selector === '[data-voice-toggle]' ? button : selector === '[data-voice-seek]' ? seek : label; } };
  const audio = { duration: 12, currentTime: 3, paused: false, ended: false, closest: () => card, matches: () => true };
  listeners.timeupdate.forEach(fn => fn({ target: audio }));
  assert.equal(properties['--progress'], '25%'); assert.equal(seek.value, '3'); assert.equal(seek.max, '12');
  assert.equal(label.textContent, '0:03 / 0:12');
  const slider = { value: '9', matches: () => true, closest: () => ({ querySelector: () => audio }) };
  listeners.input.forEach(fn => fn({ target: slider }));
  listeners.timeupdate.forEach(fn => fn({ target: audio }));
  assert.equal(audio.currentTime, 9); assert.equal(properties['--progress'], '75%');
  // An upload failure must keep the local recording, and concurrent submits must share one upload.
  const element = () => ({ hidden: false, dataset: {}, listeners: {}, addEventListener(type, fn) { this.listeners[type] = fn; }, setAttribute() {} });
  const parts = new Map(['status', 'record', 'attach', 'clear', 'file', 'preview'].map(name => [`[data-voice-${name}]`, element()]));
  const panel = element(), open = element(); panel.querySelector = selector => parts.get(selector);
  context.document.querySelector = selector => selector === '#appVoiceComposer' ? panel : open;
  context.File = File; context.URL = { createObjectURL: () => 'blob:recording', revokeObjectURL() {} };
  let owner = 'alice', failUpload = true, uploadCalls = 0, releaseUpload;
  const added = [];
  context.window.ImmigreVoice.mount({
    owner: () => owner, canAttach: () => true, toast() {}, add: asset => added.push(asset),
    upload: async () => { uploadCalls++; if (failUpload) throw new Error('Offline'); return new Promise(resolve => { releaseUpload = () => resolve({ url: 'https://res.cloudinary.com/demo/voice.mp3', type: 'audio' }); }); },
  });
  const input = parts.get('[data-voice-file]');
  input.files = [new File(['audio'], 'voice.m4a', { type: 'audio/mp4' })]; input.listeners.change();
  await assert.rejects(context.window.ImmigreVoice.prepare(), /Offline/);
  assert.equal(context.window.ImmigreVoice.pending(), true); assert.equal(panel.dataset.mode, 'ready');
  failUpload = false;
  const firstUpload = context.window.ImmigreVoice.prepare(), secondUpload = context.window.ImmigreVoice.prepare();
  releaseUpload(); await Promise.all([firstUpload, secondUpload]);
  assert.equal(uploadCalls, 2); assert.equal(added.length, 1); assert.equal(added[0].type, 'voice');
  assert.equal(context.window.ImmigreVoice.pending(), false);
  input.files = [new File(['audio'], 'voice.m4a', { type: 'audio/mp4' })]; input.listeners.change();
  const changedAccount = context.window.ImmigreVoice.prepare(); owner = 'bob'; releaseUpload();
  await assert.rejects(changedAccount, /formulaire/); assert.equal(added.length, 1);
  context.window.ImmigreVoice.cancel();
  // Independent comment composers cannot consume or clear each other's recordings.
  function commentComposer() {
    const fields = new Map(['status', 'record', 'attach', 'clear', 'file', 'preview'].map(name => [`[data-voice-${name}]`, element()]));
    const commentPanel = element(); commentPanel.querySelector = selector => fields.get(selector);
    const assets = [];
    const controller = context.window.ImmigreVoice.mount({
      panel: commentPanel, open: element(), target: 'commentaire',
      owner: () => owner, canAttach: () => !assets.length, toast() {}, add: asset => assets.push(asset),
      upload: async () => ({ url: 'https://res.cloudinary.com/demo/comment.mp3' }),
    });
    const fileInput = fields.get('[data-voice-file]');
    const select = () => { fileInput.files = [new File(['comment'], 'reply.m4a', { type: 'audio/mp4' })]; fileInput.listeners.change(); };
    return { controller, assets, select };
  }
  const left = commentComposer(), right = commentComposer();
  left.select(); right.select();
  assert.equal(context.window.ImmigreVoice.pending(), false, 'A comment recording is not a post recording');
  left.controller.cancel(); assert.equal(right.controller.pending(), true);
  await right.controller.attach(); assert.equal(right.assets[0].type, 'voice'); assert.equal(left.assets.length, 0);
  left.select(); owner = 'another-account';
  await assert.rejects(left.controller.attach(), /compte a changé/); assert.equal(left.assets.length, 0);
  left.controller.cancel();
  console.log('Voice recording: permission cancellation, 30-second deadline, immediate microphone cleanup, stale callbacks and escaped playback passed.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
