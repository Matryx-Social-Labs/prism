// node --test docs/design/v4/directions/a/js/smooth.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { meter, watch } from './smooth.js';

const feed = (gaps) => { const m = meter(); let k = 0, say = null; while (say === null && k < gaps.length) say = m(gaps[k++]); return { say, k }; };
const mix = (slow, n = 60, long = 50) => Array.from({ length: n }, (_, i) => (i < slow ? long : 16.7));

test('says nothing before a second of scrolling', () => assert.equal(feed(mix(0, 40)).say, null));
test('a smooth second stays with live blur', () => assert.deepEqual(feed(mix(0)), { say: false, k: 60 }));
test('one long frame in ten is still smooth, one more is not', () => {
  // 40 frames that make a second: 4 long and then 5
  assert.equal(feed([...mix(4, 40, 100)]).say, false);
  assert.equal(feed([...mix(5, 40, 100)]).say, true);
});
test('34 ms is two refreshes, not a long frame, so a phone held at 30 frames a second is not judged slow for it', () => assert.equal(feed(Array(60).fill(33.4)).say, false));
test('one long wait is not a second of scrolling', () => assert.equal(feed([3000, ...Array(30).fill(16.7)]).say, false));
test('a very slow phone is heard after twenty frames', () => assert.deepEqual(feed(Array(60).fill(120)), { say: true, k: 20 }));

/* The watcher, with a clock and frames of its own. `scrolls` is a list of [element, frame time, how many frames]. */
function run(scrolls) {
  let now = 1000, next = null, on = null, calls = [];
  Object.assign(globalThis, { requestAnimationFrame: (f) => { next = f; }, addEventListener: (_, f) => { on = f; }, removeEventListener: () => { on = null; } });
  const clock = performance.now; performance.now = () => now;
  const tick = () => { const f = next; next = null; f?.(now); };
  watch('.page', () => calls.push(now));
  for (const [el, gap, n] of scrolls) {
    for (let i = 0; i < n; i++) { now += gap; on?.({ target: el }); tick(); }
    const end = now; while (next) { now += 16; tick(); } calls = calls.map((c) => (c > end && c < end + 500 ? 'at rest' : c));
    now += 5000;   // the reader reads
  }
  performance.now = clock; return { calls, listening: !!on };
}
const page = () => ({ matches: (q) => q === '.page' });

test('calls once, when the page has come to rest, and stops listening', () => assert.deepEqual(run([[page(), 60, 60], [page(), 60, 60]]), { calls: ['at rest'], listening: false }));
test('the time between two scrolls is not a frame', () => { const p = page(); assert.deepEqual(run(Array.from({ length: 80 }, () => [p, 16, 2])), { calls: [], listening: true }); });
test('nor are the still frames after one, which would hide the long ones', () => { const p = page(); assert.deepEqual(run([...Array.from({ length: 8 }, () => [p, 16, 6]), [p, 60, 9]]).calls, ['at rest']); });
test('a page is judged once, on its first second, and the next page on its own', () => {
  const p = page();
  assert.deepEqual(run([[p, 16, 80], [p, 60, 60]]).calls, []);
  assert.deepEqual(run([[p, 16, 80], [page(), 60, 60]]).calls, ['at rest']);
});
test('a sheet or a row of chips is not judged', () => assert.deepEqual(run([[{ matches: () => false }, 60, 60]]).calls, []));
