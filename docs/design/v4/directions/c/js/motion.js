export const calm = matchMedia('(prefers-reduced-motion: reduce)');
// Apple's two numbers: response in seconds, damping ratio (1 settles without overshoot).
export class Spring {
  constructor(x = 0, response = .4, damping = 1) { this.x = this.to = x; this.v = 0; this.set(response, damping); }
  set(response, damping = 1) { this.k = (2 * Math.PI / response) ** 2; this.c = 4 * Math.PI * damping / response; return this; }
  jump(x) { this.x = this.to = x; this.v = 0; }
  step(dt) {
    if (!(dt > 0)) return this.x; // a frame can be stamped before the spring was started; counting down from a negative step never ends
    for (let n = Math.ceil(dt / .004), h = dt / n; n--;) { this.v += (this.k * (this.to - this.x) - this.c * this.v) * h; this.x += this.v * h; }
    if (Math.abs(this.v) < .002 && Math.abs(this.to - this.x) < .0008) { this.x = this.to; this.v = 0; }
    return this.x;
  }
  get still() { return this.x === this.to && this.v === 0; }
}
export const project = (v, d = .998) => v / 1000 * d / (1 - d);
export const rubber = (over, size, c = .55) => over * size * c / (size + c * Math.abs(over));
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export class Velocity { // px a second over the last 90 ms
  constructor() { this.h = []; }
  add(x) { const t = performance.now(); this.h = [...this.h.filter(e => t - e[0] < 90), [t, x]]; }
  get() { const a = this.h[0], b = this.h.at(-1); return !a || b[0] - a[0] < 8 || performance.now() - b[0] > 90 ? 0 : (b[1] - a[1]) / (b[0] - a[0]) * 1000; }
}
