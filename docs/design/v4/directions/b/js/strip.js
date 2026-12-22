// The strip: every day of a story, one brick per development, coloured by its kind.
// The loupe is glass: the bricks under it are drawn magnified, and it can be dragged, clicked or moved with the keys.
import { KINDS, dayParts, plural, calm } from "./core.js";

const glyph = {}; // each kind's icon, drawn on its bricks when the loupe makes them large enough
const palette = () => {
  const p = document.createElement("i"), out = {};
  p.style.display = "none"; document.body.append(p);
  for (const k in KINDS) { p.dataset.k = k; p.style.color = "var(--full)"; const full = getComputedStyle(p).color; p.style.color = "var(--deep)"; out[k] = [full, getComputedStyle(p).color]; }
  p.style.color = "var(--text)"; out.text = getComputedStyle(p).color;
  for (const k in KINDS) glyph[k] ??= Object.assign(new Image(), { src: `data:image/svg+xml,${encodeURIComponent(KINDS[k].icon.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"').replaceAll("currentColor", "#1c1420"))}` });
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
    this.seen = true; this.io = new IntersectionObserver((e) => { this.seen = e.at(-1).isIntersecting; if (this.seen) this.draw(); }); this.io.observe(host); // out of sight it is not drawn
    host.addEventListener("pointerdown", (e) => this.down(e));
    host.addEventListener("keydown", (e) => this.key(e));
    if (!calm()) this.enter();
  }
  destroy() { this.ro.disconnect(); this.io.disconnect(); cancelAnimationFrame(this.raf); cancelAnimationFrame(this.gl); }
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
  // a click, a key or a release: the loupe travels there. Under a finger it is simply where the finger is.
  glide(to) {
    if (calm() || Math.abs(to - this.p) < 0.01) return this.set(to);
    cancelAnimationFrame(this.gl); const from = this.p, t0 = performance.now();
    const f = (t) => { const u = Math.min(1, Math.max(0, (t - t0) / 220)); if (u === 1) return this.set(to); this.p = from + (to - from) * (1 - (1 - u) ** 3); this.draw(); this.gl = requestAnimationFrame(f); };
    this.gl = requestAnimationFrame(f);
  }
  set(p) { cancelAnimationFrame(this.gl); this.p = p; this.draw(); const i = Math.round(p), d = this.days[i], w = dayParts(d.d); this.host.setAttribute("aria-valuenow", i + 1); this.host.setAttribute("aria-valuetext", `${w.short}, ${d.devs.length ? plural(d.devs.length, "development") : "no report"}`); }
  recolor() { this.colors = palette(); this.draw(); }
  draw() {
    const { ctx: c, W, H, R, days, compact } = this; if (!c || !W || !this.seen) return;
    c.clearRect(0, 0, W, H);
    const n = days.length, step = (W - R) / n, cx = this.x(this.p), base = H - (compact ? 5 : 9), top = compact ? 5 : 12;
    // the lens: positions inside radius R spread from its centre, those outside stay put
    const m = Math.min(3, Math.max(0, 20 / step)), warp = (x) => { const u = (x - cx) / R, a = Math.abs(u); return a >= 1 ? x : cx + R * Math.sign(u) * (((m + 1) * a) / (m * a + 1)); };
    const room = base - top, unit = Math.min(compact ? 9 : 22, (room / Math.max(this.max, 3)) * 0.92);
    if (compact) return this.plain(cx, W, step, base, room, warp);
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
        const s = Math.min(16, w - 5, hh - 5); if (!dim && s >= 10 && glyph[k].complete) c.drawImage(glyph[k], x + (w - s) / 2, y + (hh - s) / 2, s, s);
        c.globalAlpha = 1;
      }
    }
    this.lp.style.translate = `${cx}px`;
    this.onDraw?.(cx, W);
  }
  // The small strip in the bars has no room for a key, so it says how many and not which kind: one ink, one column a day.
  // With a kind picked, that kind's share stands in full ink inside the day's whole height.
  plain(cx, W, step, base, room, warp) {
    const { ctx: c, days, R, kind } = this, unit = Math.min(9, room / Math.max(this.max, 3)), g = 1 - (1 - this.grow) ** 3;
    c.fillStyle = this.colors.text;
    days.forEach(({ devs }, i) => {
      const mid = this.x(i), x0 = warp(mid - step / 2), x1 = warp(mid + step / 2), near = Math.max(0, 1 - Math.abs(mid - cx) / R), w = Math.max(1.5, Math.min(x1 - x0 - Math.min(2, step * 0.18), 14));
      const bar = (count, ink) => { if (!count) return; const h = Math.max(1.5, unit * count * g); c.globalAlpha = ink; c.beginPath(); c.roundRect((x0 + x1) / 2 - w / 2, base - h, w, h, Math.min(3, w / 3, h / 2)); c.fill(); };
      const full = 0.66 + 0.34 * near;
      if (!devs.length) { c.globalAlpha = 0.26; c.beginPath(); c.arc((x0 + x1) / 2, base - 1.5, Math.min(1.6, step * 0.3), 0, 7); c.fill(); }
      else if (!kind) bar(devs.length, full);
      else { bar(devs.length, 0.2); bar(devs.filter((d) => d.kind === kind).length, full); }
    });
    c.globalAlpha = 1; this.lp.style.translate = `${cx}px`; this.onDraw?.(cx, W);
  }
  down(e) {
    if (e.button) return;
    this.host.setPointerCapture(e.pointerId);
    // Taken by its glass, the loupe keeps the point it was taken by. Pressed anywhere else, it comes to the finger.
    // A finger may only be passing through on its way down the page: the loupe waits for a sideways move or a tap.
    const left = this.host.getBoundingClientRect().left, from = this.p, mouse = e.pointerType === "mouse", off = e.clientX - left - this.x(from), held = Math.abs(off) <= this.R;
    const to = (ev) => this.at(ev.clientX - left - (held ? off : 0)), end = new AbortController(), on = (t, f) => this.host.addEventListener(t, f, { signal: end.signal });
    let since = 0;
    if (mouse && !held) this.glide(to(e));
    on("pointermove", (ev) => {
      if (!since) { if (Math.abs(ev.clientX - e.clientX) < (mouse ? 2 : 6)) return; since = ev.timeStamp; }
      const p = to(ev); held || ev.timeStamp - since > 220 ? this.set(p) : this.glide(p);
      this.onTravel(p, true, this);
    });
    on("pointerup", (ev) => { end.abort(); this.onTravel(this.nearest(Math.round(!since && held ? from : to(ev))), false, this); });
    on("pointercancel", () => { end.abort(); this.glide(from); if (since) this.onTravel(from, false, this); });
  }
  nearest(i, dir = 0) { const has = (j) => this.days[j]?.devs.length; if (!dir) { for (let k = 0; k < this.days.length; k++) { if (has(i - k)) return i - k; if (has(i + k)) return i + k; } } for (let j = i + dir; j >= 0 && j < this.days.length; j += dir) if (has(j)) return j; return i; }
  key(e) {
    const i = Math.round(this.p), to = { ArrowLeft: () => this.nearest(i, -1), ArrowDown: () => this.nearest(i, -1), ArrowRight: () => this.nearest(i, 1), ArrowUp: () => this.nearest(i, 1), PageDown: () => this.nearest(Math.max(0, i - 7)), PageUp: () => this.nearest(Math.min(this.days.length - 1, i + 7)), Home: () => 0, End: () => this.days.length - 1 }[e.key];
    if (!to) return; e.preventDefault(); this.onTravel(to(), false);
  }
}
