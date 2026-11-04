const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../public/social-hub.js'), 'utf8');
async function main() {
  const clones = []; let reduced = false, now = 0, clock = 0; let frames = [];
  const context = vm.createContext({
    reducedMotion: () => reduced, Date: { now: () => now }, performance: { now: () => clock },
    requestAnimationFrame: (callback) => { frames.push(callback); return frames.length; }, cancelAnimationFrame: () => { frames = []; },
    getComputedStyle: element => ({ borderTopLeftRadius: element.radius || '0px' }),
    document: { body: { append(clone) { clone.attached = true; } }, createElement() {
      let resolve; const decoded = new Promise(done => { resolve = done; });
      const clone = { style: {}, decode: () => decoded, ready: resolve, remove() { this.attached = false; } };
      clones.push(clone); return clone;
    } },
  });
  vm.runInContext(source.slice(source.indexOf('  function animateArtworkFlight('), source.indexOf('  function animateArtworkIntoPlayer()')), context);
  const runFrames = (until) => { while (frames.length) { const queue = frames; frames = []; queue.forEach((callback) => callback(clock)); clock += 16; if (clock > until) break; } };
  const from = { left: 0, top: 0, width: 300, height: 300 }, to = { left: 20, top: 600, width: 50, height: 50 };
  // The real cover keeps sliding while the clone flies: the clone must land on its live position.
  const frameElement = { radius: '11px', style: { opacity: '', removeProperty(name) { this[name] = ''; } } };
  let live = { left: 20, top: 640, width: 50, height: 50 };
  const target = { isConnected: true, closest: (selector) => selector.includes('is-vinyl') ? null : frameElement, getBoundingClientRect: () => live };
  context.animateArtworkFlight(from, to, 'cover.jpg', target);
  assert.ok(!clones[0].attached, 'Undecoded artwork must not flash on screen');
  clones[0].ready(); await Promise.resolve();
  assert.ok(clones[0].attached);
  assert.equal(frameElement.style.opacity, '0', 'The real cover hides while the clone flies');
  runFrames(200); live = { left: 20, top: 600, width: 50, height: 50 }; runFrames(1000);
  assert.ok(!clones[0].attached, 'The clone leaves once the real cover is back');
  assert.equal(clones[0].style.transform, 'translate3d(20px,600px,0) scale(0.16666666666666666,0.16666666666666666)', 'The clone lands on the live position, not the measured one');
  assert.equal(clones[0].style.borderRadius, '22%');
  assert.equal(frameElement.style.opacity, '', 'The real cover is fully visible again');
  context.animateArtworkFlight(from, to, 'next.jpg', target);
  context.animateArtworkFlight.cancel(); clones[1].ready(); await Promise.resolve();
  assert.ok(!clones[1].attached, 'A cancelled decode cannot restart the flight');
  context.animateArtworkFlight(from, to, 'slow.jpg', target); now = 201;
  clones[2].ready(); await Promise.resolve(); assert.ok(!clones[2].attached, 'Slow decode skips the animation');
  reduced = true; context.animateArtworkFlight(from, to, 'quiet.jpg', target);
  assert.equal(clones.length, 3, 'Reduced motion creates no animated overlay');
  console.log('Artwork flight: decode, live landing, hand-off, rounded corners, cancellation, timeout and reduced motion passed.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
