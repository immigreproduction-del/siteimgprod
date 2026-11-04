const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../public/social-hub.js'), 'utf8');
const handlers = {};
const mini = { hidden: false, addEventListener: (name, fn) => { handlers[name] = fn; } };
const image = { src: 'cover.jpg', getBoundingClientRect: () => ({ width: 50, height: 50 }) };
let opened = 0;
const context = vm.createContext({
  $: (selector) => selector === '#hubMiniPlayer' ? mini : image,
  window: { addEventListener: (name, fn) => { handlers[name] = fn; } },
  performance: { now: () => 100 }, state: {}, openPlayer: () => { opened++; },
});
vm.runInContext(source.slice(source.indexOf('  function bindMiniPlayerSwipe()'), source.indexOf('  function bindEvents()')), context);
context.bindMiniPlayerSwipe();
const event = (x, y, extra = {}) => ({ pointerId: 1, isPrimary: true, button: 0, clientX: x, clientY: y, ...extra });
handlers.pointerdown(event(100, 100));
handlers.pointerup(event(100, 100));
assert.equal(opened, 0, 'A tap keeps the button action');
handlers.pointerdown(event(100, 100));
handlers.pointerup(event(190, 50));
assert.equal(opened, 0, 'A mostly horizontal gesture does not open the player');
handlers.pointerdown(event(100, 100));
handlers.pointercancel();
handlers.pointerup(event(100, 0));
assert.equal(opened, 0, 'Cancelled gestures do not open the player');
handlers.pointerdown(event(100, 100));
handlers.pointerup(event(105, 40));
assert.equal(opened, 1, 'An upward swipe opens the player');
let prevented = false, stopped = false;
handlers.click({ preventDefault: () => { prevented = true; }, stopImmediatePropagation: () => { stopped = true; } });
assert.ok(prevented && stopped, 'The swipe cannot also activate a playback button');
assert.equal(context.state.artworkTransition.src, 'cover.jpg');
console.log('Mini-player swipe, cancellation and button protection passed.');
