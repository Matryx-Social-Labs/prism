// The strip: every day of a story, one brick per development, coloured by its kind.
// The loupe is glass: the bricks under it are drawn magnified, and it can be dragged, clicked or moved with the keys.
import { KINDS, dayParts, plural, calm } from "./core.js";

const palette = () => {
  const p = document.createElement("i"), out = {};
  p.style.display = "none"; document.body.append(p);
  for (const k in KINDS) { p.dataset.k = k; p.style.color = "var(--full)"; const full = getComputedStyle(p).color; p.style.color = "var(--deep)"; out[k] = [full, getComputedStyle(p).color]; }
  p.style.color = "var(--text)"; out.text = getComputedStyle(p).color;
  p.remove(); return out;
};

export class Strip {
  constructor(host, story, { compact = false, onTravel, kind = null } = {}) {
    Object.assign(this, { host, story, compact, onTravel, kind, days: story.days, p: story.days.length - 1, grow: calm() ? 1 : 0 });
    host.innerHTML = `<canvas aria-hidden="true"></canvas><div class="loupe"></div>`;
    host.tabIndex = 0;
    host.setAttribute("role", "slider"); host.setAttribute("aria-label", "Travel through the days of this story");
    host.setAttribute("aria-valuemin", 1); host.setAttribute("aria-valuemax", this.days.length);
    this.cv = host.firstChild; this.lp = host.lastChild; this.colors = palette();
    this.max = Math.max(...this.days.map((d) => d.devs.length));
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(host);
    host.addEventListener("pointerdown", (e) => this.down(e));
    host.addEventListener("keydown", (e) => this.key(e));
    if (!calm()) this.enter();
  }
  destroy() { this.ro.disconnect(); cancelAnimationFrame(this.raf); }
  size() {
    const r = this.host.getBoundingClientRect(); if (!r.width) return;
    const dpr = Math.min(devicePixelRatio, 2);
    this.W = r.width; this.H = r.height; this.R = this.lp.offsetWidth / 2;
    this.cv.width = r.width * dpr; this.cv.height = r.height * dpr;
    this.ctx = this.cv.getContext("2d"); this.ctx.scale(dpr, dpr); this.draw();
  }
  x(i) { return this.R * 0.5 + ((i + 0.5) / this.days.length) * (this.W - this.R); }
  at(x) { return Math.max(0, Math.min(this.days.length - 1, ((x - this.R * 0.5) / (this.W - this.R)) * this.days.length - 0.5)); }
  enter() { const t0 = performance.now(); const f = (t) => { this.grow = Math.min(1, (t - t0) / 720); this.draw(); if (this.grow < 1) this.raf = requestAnimationFrame(f); }; this.raf = requestAnimationFrame(f); }
  set(p) { this.p = p; this.draw(); const i = Math.round(p), d = this.days[i], w = dayParts(d.d); this.host.setAttribute("aria-valuenow", i + 1); this.host.setAttribute("aria-valuetext", `${w.short}, ${d.devs.length ? plural(d.devs.length, "development") : "no report"}`); }
  recolor() { this.colors = palette(); this.draw(); }
  draw() {
    const { ctx: c, W, H, R, days, compact } = this; if (!c || !W) return;
    c.clearRect(0, 0, W, H);
    const n = days.length, step = (W - R) / n, cx = this.x(this.p), base = H - (compact ? 5 : 9), top = compact ? 5 : 12;
    // the lens: positions inside radius R spread from its centre, those outside stay put
    const m = Math.min(3, Math.max(0, 20 / step)), warp = (x) => { const u = (x - cx) / R, a = Math.abs(u); return a >= 1 ? x : cx + R * Math.sign(u) * (((m + 1) * a) / (m * a + 1)); };
    const room = base - top, unit = Math.min(compact ? 9 : 22, (room / Math.max(this.max, 3)) * 0.92);
    for (let i = 0; i < n; i++) {
      const mid = this.x(i), x0 = warp(mid - step / 2), x1 = warp(mid + step / 2), near = Math.max(0, 1 - Math.abs(mid - cx) / R);
      const w = Math.min(x1 - x0 - Math.min(2, step * 0.18), compact ? 14 : 30), x = (x0 + x1) / 2 - w / 2;
      const late = (n - 1 - i) / Math.max(n, 1), g = this.grow >= 1 ? 1 : Math.max(0, Math.min(1, (this.grow - late * 0.55) / 0.45)), ease = 1 - (1 - g) ** 3;
      if (!days[i].devs.length) { c.fillStyle = this.colors.text; c.globalAlpha = 0.26; c.beginPath(); c.arc((x0 + x1) / 2, base - 1.5, Math.min(1.6, step * 0.3), 0, 7); c.fill(); c.globalAlpha = 1; continue; }
      // under the loupe a day grows until its bricks fill the glass, so a quiet day can be read as well as a busy one
      const full = Math.max(unit, Math.min((room * 0.86) / days[i].devs.length, compact ? 9 : 26));
      const h = (unit + (full - unit) * near ** 0.7) * ease; let y = base;
      const order = Object.keys(KINDS), devs = days[i].devs.slice().sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
      for (let j = 0; j < devs.length;) {
        const k = devs[j].kind; let q = 0; while (j < devs.length && devs[j].kind === k) { q++; j++; }
        const hh = Math.max(h * q - (unit > 5 ? 1.5 : 0.75), 1.2); y -= h * q;
        const dim = this.kind && this.kind !== k;
        c.globalAlpha = dim ? 0.16 : 1;
        const gr = c.createLinearGradient(0, y, 0, y + hh); gr.addColorStop(0, this.colors[k][0]); gr.addColorStop(1, this.colors[k][1]);
        c.fillStyle = gr; c.beginPath(); c.roundRect(x, y, Math.max(w, 1.5), hh, Math.min(5, w / 3, hh / 2)); c.fill();
        if (!dim && w > 5 && hh > 5) { c.fillStyle = "rgba(255,255,255,.5)"; c.fillRect(x + 2.5, y + 1, w - 5, 1.2); }
        c.globalAlpha = 1;
      }
    }
    this.lp.style.transform = `translateX(${cx}px)`;
    this.onDraw?.(cx, W);
  }
  down(e) {
    if (e.button) return;
    this.host.setPointerCapture(e.pointerId);
    // A finger may only be passing through on its way down the page: the loupe waits for a sideways move or a tap.
    const left = this.host.getBoundingClientRect().left, from = this.p, held = new AbortController(), on = (t, f) => this.host.addEventListener(t, f, { signal: held.signal });
    let moved = e.pointerType === "mouse";
    const go = (ev) => { if (!moved && Math.abs(ev.clientX - e.clientX) < 6) return; moved = true; const p = this.at(ev.clientX - left); this.set(p); this.onTravel(p, true, this); };
    if (moved) go(e);
    on("pointermove", go);
    on("pointerup", (ev) => { held.abort(); if (!moved) this.set(this.at(ev.clientX - left)); this.onTravel(this.nearest(Math.round(this.p)), false, this); });
    on("pointercancel", () => { held.abort(); if (!moved) return; this.set(from); this.onTravel(from, false, this); });
  }
  nearest(i, dir = 0) { const has = (j) => this.days[j]?.devs.length; if (!dir) { for (let k = 0; k < this.days.length; k++) { if (has(i - k)) return i - k; if (has(i + k)) return i + k; } } for (let j = i + dir; j >= 0 && j < this.days.length; j += dir) if (has(j)) return j; return i; }
  key(e) {
    const i = Math.round(this.p), to = { ArrowLeft: () => this.nearest(i, -1), ArrowDown: () => this.nearest(i, -1), ArrowRight: () => this.nearest(i, 1), ArrowUp: () => this.nearest(i, 1), PageDown: () => this.nearest(Math.max(0, i - 7)), PageUp: () => this.nearest(Math.min(this.days.length - 1, i + 7)), Home: () => 0, End: () => this.days.length - 1 }[e.key];
    if (!to) return; e.preventDefault(); this.onTravel(to(), false);
  }
}
