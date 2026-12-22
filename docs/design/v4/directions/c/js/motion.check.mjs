// node js/motion.check.mjs : the spring survives any step a browser can hand it, and arrives
import assert from 'node:assert/strict';
globalThis.matchMedia = () => ({ matches: false });
const { Spring } = await import('./motion.js');
const s = new Spring(0, .4); s.to = 1;
for (const dt of [-.0094, 0, NaN]) assert.equal(s.step(dt), 0); // before the fix the first of these never returned
for (let i = 0; i < 200; i++) s.step(.016);
assert.ok(s.still && s.x === 1);
console.log('ok');
