const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../social-hub.js'), 'utf8');
async function main() {
  const clones = []; let reduced = false, now = 0;
  const context = vm.createContext({
    reducedMotion: () => reduced, Date: { now: () => now },
    Element: function () {}, getComputedStyle: element => ({ borderTopLeftRadius: element.radius || '0px' }),
    document: { body: { append(clone) { clone.attached = true; } }, createElement() {
      let resolve; const decoded = new Promise(done => { resolve = done; });
      const clone = { style: {}, decode: () => decoded, ready: resolve, remove() { this.attached = false; },
        animate(frames) { this.frames = frames; return { finished: new Promise(() => {}), cancel() {} }; } };
      clones.push(clone); return clone;
    } },
  });
  context.Element.prototype.animate = () => {};
  vm.runInContext(source.slice(source.indexOf('  function animateArtworkFlight('), source.indexOf('  function animateArtworkIntoPlayer()')), context);
  const from = { left: 0, top: 0, width: 300, height: 300 }, to = { left: 20, top: 600, width: 50, height: 50 };
  const target = { closest: () => ({ radius: '11px' }) };
  context.animateArtworkFlight(from, to, 'cover.jpg', target);
  assert.ok(!clones[0].attached, 'Undecoded artwork must not flash on screen');
  clones[0].ready(); await Promise.resolve();
  assert.ok(clones[0].attached); assert.equal(clones[0].frames[1].borderRadius, '22%');
  context.animateArtworkFlight(from, to, 'next.jpg', target);
  assert.equal(clones[0].attached, false, 'A new flight cleans up the old one');
  context.animateArtworkFlight.cancel(); clones[1].ready(); await Promise.resolve();
  assert.ok(!clones[1].attached, 'A cancelled decode cannot restart the flight');
  context.animateArtworkFlight(from, to, 'slow.jpg', target); now = 201;
  clones[2].ready(); await Promise.resolve(); assert.ok(!clones[2].attached, 'Slow decode skips the animation');
  reduced = true; context.animateArtworkFlight(from, to, 'quiet.jpg', target);
  assert.equal(clones.length, 3, 'Reduced motion creates no animated overlay');
  console.log('Artwork flight: decode, rounded corners, cancellation, timeout and reduced motion passed.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
