// The story as a space. Developments stand one behind another, the newest nearest; the reader pulls the past forward.
import { wear, ms, dayStart, dayDiff, dayMonth, dayMonthLong, dayNum, month, weekday, clock, air, addDays } from './time.js';
import { esc, dir, lang, plural, photo, alive, icon, following, toggleFollow, story as load } from './data.js';
import { Spring, Velocity, project, rubber, clamp, lerp, calm } from './motion.js';
import { dock as makeDock } from './dock.js';
import { place, note } from './main.js';
import * as report from './report.js';

const $ = (s, r = document) => r.querySelector(s);
const root = $('#story'), stage = $('#stage'), sky = $('#sky'), tiles = $('#tiles'), big = $('#bigdate'), title = $('#title');
const room = $('#room');
const AHEAD = 6, POOL = AHEAD + 3, SPAN = 15; // SPAN: how many days of sky one screen shows
const TURN = .385; // the part of a step over which a pane turns from its far face to its near one
const SHEET = 32, GAP = 24, DATE = 280; // the sheet's distance from the edge and from the panes; the height under the title that is not the numeral's: dock, month, two lines, air
const FLOOR = '#5e5e5e'; // the darkest the room's light gets in the light theme
const TUG = .13, finger = matchMedia('(pointer: coarse)');
const SWELL = .16, NUDGE = 20, WHEEL = 130; // how much a pane grows as it passes the reader; the least wheel that counts, and the wheel for one step, in px
const p = new Spring(0), open = new Spring(1, .55), push = new Spring(0, .42), look = [new Spring(0, .6), new Spring(0, .6)];
let S, meta, N = 0, g = {}, raf = 0, lastT = 0, drag = null, wheelTo = null, wheelFrom = 0, wheelIdle, settled = -1, seen = false, light = 0;
const pool = Array.from({ length: POOL }, () => { const el = document.createElement('article'); el.className = 'pane'; el.i = -1; stage.append(el); return el; });
export const state = () => ({ S, i: clamp(Math.round(p.x), 0, N - 1) });
const wide = () => innerWidth >= 1024;
const dark = () => document.documentElement.dataset.theme === 'dark';

// ---- what a pane says
export const saidIn = (d, r) => { const o = S.outlets[r[0]]?.name || r[0], same = d.reports.filter(x => x[0] === r[0]).length; return d.quotes.filter(q => q.outlet === o && (same === 1 || q.at === r[2])); };
export function row(r, k, n, plain, quote) {
  const l = r[4], o = S.outlets[r[0]]?.name || r[0];
  return `<button class="rep" data-r="${k}">
    <span class="rt"><span class="o">${esc(o)}</span><span class="m">${lang(l)}, ${clock(r[2])}${n !== undefined && dayDiff(r[2], n) ? ' ' + dayMonth(r[2]) : ''}</span></span>
    <span class="t" lang="${l}" dir="${dir(l)}">${esc(r[1])}</span>${quote ? `<span class="q" lang="${quote.lang}" dir="${dir(quote.lang)}">${quote.speech === 'direct' ? `“${esc(quote.quote)}”` : esc(quote.quote)}</span><span class="by">${esc(quote.speaker || 'Not named')}${quote.speech === 'direct' ? '' : ', reported by the outlet'}</span>` : ''}${plain ? '' : photo(r[5], o)}</button>`;
}
function edges(n) { // a pane is as thick as its reports: one sheet for each, up to seven
  const out = []; for (let i = 1; i <= Math.min(7, n); i++) out.push(`0 ${(-3.4 * i).toFixed(1)}px 0 ${(-1.5 * i).toFixed(1)}px var(--e${i % 2})`);
  return out.join(',');
}
const nameOf = r => S.outlets[r[0]]?.name || r[0];
const picOf = d => d.reports.find(r => alive(r[5]) && r[0] !== 'amarujala') || d.reports.find(r => alive(r[5])); // Amar Ujala sets words into its pictures, so another outlet's photograph comes first
function fill(el, i) {
  const d = S.developments[i], n = d.reports.length, w = wide(), first = i === N - 1 && N > 1, outs = [...new Set(d.reports.map(r => S.outlets[r[0]]?.name || r[0]))];
  const pic = picOf(d), when = `<time datetime="${d.at}"><b>${dayMonth(d.at)}</b> ${clock(d.at)}</time>`, room = n > g.rows ? g.rows : n;
  el.i = i; wear(el, d.at); el.style.setProperty('--edges', edges(n)); el.classList.toggle('bare', !pic); el.classList.toggle('one', n === 1); el.classList.toggle('newest', !i && N > 1);
  el.setAttribute('aria-label', `${dayMonth(d.at)}, ${clock(d.at)}. ${d.title}. ${plural(n, 'report')}`);
  const credit = pic ? `<span class="cr">${esc(nameOf(pic))}</span>` : '';
  el.innerHTML = `${pic ? `<span class="shot${n === 1 ? ' one' : ''}">${photo(pic[5], nameOf(pic))}</span>` : ''}
    <div class="far" aria-hidden="true"><p class="meta">${when}<span>${plural(n, 'report')}</span></p>${pic ? photo(pic[5], '') : ''}<p class="ft">${esc(d.title)}</p></div>
    <div class="near"><p class="meta"><span class="chip">${when}</span><span class="chip">${plural(n, 'report')}</span></p>
      <div class="plate">${credit}<h2 class="${d.title.length > 74 ? 'long' : ''}">${esc(d.title)}</h2>
      ${w ? `<p class="who">${outs.slice(0, outs.length > 4 ? 3 : 4).map(esc).join(', ')}${outs.length > 4 ? ` and ${plural(outs.length - 3, 'other outlet')}` : ''}</p>`
        : `<div class="rows">${d.reports.slice(0, room).map((r, k) => row(r, k, d.at, r === pic)).join('')}</div>${n > room ? `<button class="all" data-r="all">All ${n} reports</button>` : ''}`}
      ${first ? '<p class="origin">The first report of this story</p>' : ''}</div></div>`;
  el.querySelectorAll('img').forEach(im => im.addEventListener('error', () => {
    if (!el.contains(im)) return; // the pane shows another day by now
    const shot = im.closest('.shot'), next = (shot || im.closest('.far')) && picOf(d); // another report on the same development may have one
    if (next) { im.src = next[5]; if (shot) { im.title = `Photo: ${nameOf(next)}`; el.querySelector('.cr').textContent = nameOf(next); } }
    else if (shot) { el.classList.add('bare'); shot.remove(); el.querySelector('.cr').remove(); }
    else im.remove();
    if (shot && i === settled) light_room(next ? el : null);
  }));
}

// The photograph of the development you are at lights the room. It is drawn very small and stretched, which blurs it for nothing.
let lit = '';
function light_room(el) {
  const im = el?.querySelector('.shot img'), src = im?.src ? im.src + dark() : ''; // each theme has its own light
  if (src === lit && src) return;
  lit = src; room.classList.remove('on');
  if (!im) return;
  im.decode().then(() => setTimeout(() => {
    if (lit !== src) return;
    const c = room.getContext('2d'), W = 96, H = 60, k = Math.max(W / im.naturalWidth, H / im.naturalHeight);
    const tiny = document.createElement('canvas'); tiny.width = 9; tiny.height = 6;
    const t = tiny.getContext('2d'); t.imageSmoothingQuality = c.imageSmoothingQuality = 'high'; // through a thumbnail and back: no filter to run while the page moves
    t.drawImage(im, (W - im.naturalWidth * k) / 2 * 9 / W, 0, im.naturalWidth * k * 9 / W, im.naturalHeight * k * 6 / H);
    c.globalCompositeOperation = 'source-over'; c.drawImage(tiny, -8, -8, W + 16, H + 16);
    c.globalCompositeOperation = 'saturation'; c.fillStyle = '#808080'; c.fillRect(0, 0, W, H); // the light keeps the date's own hue
    if (!dark()) { c.globalCompositeOperation = 'lighten'; c.fillStyle = FLOOR; c.fillRect(0, 0, W, H); } // a night photograph may dim a bright room only so far: the title stands on it
    room.classList.add('on');
  }, calm.matches ? 0 : 200)).catch(() => {});
}

// ---- where everything stands
export const shifted = () => !root.hidden && S && g.top !== title.offsetTop + title.offsetHeight;
export function measure() {
  if (root.hidden || !S) return;
  const W = root.clientWidth, H = root.clientHeight, w = wide(), x = clamp(W * .283, 250, 620);
  root.style.setProperty('--x', x + 'px'); // the title and the date stay left of the panes
  const top = title.offsetTop + title.offsetHeight;
  if (w) {
    const pw = Math.min(tiles.offsetLeft + 2 - x, 860), ph = clamp(H * .43, 290, 520); // up to the reports beside it
    // A report being read takes the right side, and the panes step back into what is left of the room, whole. Where that would make
    // them too small to read, the title and the date make way for them (.tight).
    let rw = clamp(W * .32, 400, 540), from = x, tight = false;
    const space = () => W - SHEET - rw - GAP - from;
    if (space() < pw * .8) { tight = true; rw = clamp(W * .42, 420, 540); from = 40; }
    const bs = Math.min(.87, space() / pw), bx = from + (tight ? (space() - pw * bs) / 2 : 0);
    root.classList.toggle('tight', tight); root.style.setProperty('--rw', rw + 'px');
    root.style.setProperty('--num', clamp((H - DATE - top) / .76, 44, Math.min(232, (x - 56) / .95)) + 'px'); // the numeral takes the height the title leaves
    g = { W, H, pw, ph, x, y: H - 116 - ph - 16, r: .9, s: .945, far: 58, n: 4, side: 12, fall: 230, rows: 0, bs, bx: bx - x - pw * (1 - bs) / 2 };
  } else {
    const pw = Math.min(W - 24, 600), ph = clamp(H * .52, 290, 480);
    g = { W, H, pw, ph, x: (W - pw) / 2, y: H - 100 - ph, r: .92, s: .95, far: top + 18, n: 3, side: 0, fall: 200, rows: ph > 425 ? 2 : 1, bs: .95, bx: 0 };
  }
  const strip = () => (g.y - g.far) / ((1 - g.r ** g.n) / (1 - g.r));
  while (g.n > 1 && strip() < (w ? 66 : 56)) g.n--; // a pane behind shows its date and its whole first line, or is not shown
  g.top = top; g.e = clamp(strip(), 30, w ? 104 : 84);
  stage.style.setProperty('--pw', g.pw + 'px'); stage.style.setProperty('--ph', g.ph + 'px'); root.style.setProperty('--px', g.x + 6 + 'px'); root.style.setProperty('--py', g.y + 'px');
  pool.forEach(el => { el.i = -1; el.face = ''; });
  paintSky(); bar.draw(); frame(true); light_room(front());
}
function paintSky() { // the sky is the calendar: now at the foot, the days before it further up
  const days = S.span + SPAN, c = sky.getContext('2d'), h = Math.min(2048, days * 6);
  sky.width = 2; sky.height = h;
  const stops = Math.min(120, days);
  for (const side of [0, 1]) { // the date's colour on the left, its second light on the right
    const q = c.createLinearGradient(0, h, 0, 0);
    for (let i = 0; i <= stops; i++) q.addColorStop(i / stops, air(addDays(S.last, -days * i / stops), dark(), side));
    c.fillStyle = q; c.fillRect(side, 0, 1, h);
  }
  sky.style.height = days / SPAN * 100 + '%';
  g.skyH = days / SPAN * g.H; g.perDay = g.H / SPAN;
}
const wholeDay = x => { const i = clamp(x, 0, N - 1), a = Math.floor(i); return lerp(S.whole[a], S.whole[Math.min(N - 1, a + 1)], i - a); };
const dayAt = x => { const i = clamp(x, 0, N - 1), a = Math.floor(i), b = Math.min(N - 1, a + 1); return lerp(S.pos[a], S.pos[b], i - a); };

function frame(force) {
  const x = p.x, u = open.x, back = push.x, base = Math.floor(x), t = dayAt(x);
  for (let i = base - 1; i <= base + AHEAD + 1; i++) {
    const el = pool[((i % POOL) + POOL) % POOL];
    if (i < 0 || i >= N) { if (el.i !== -1 || force) { el.style.visibility = 'hidden'; el.i = -1; } continue; }
    if (el.i !== i) fill(el, i);
    const z = i - x; let y, s, o = 1;
    if (z >= 0) { y = g.y - u * g.e * (1 - g.r ** z) / (1 - g.r); s = 1 - (1 - g.s ** z) * (.35 + .65 * u); o = clamp(g.n + 1 - z, 0, 1) * (z > .02 ? clamp(u * 3, 0, 1) : 1); }
    else { y = g.y - z * g.fall; s = 1 - z * SWELL; o = clamp((1 + z) * 4, 0, 1); }
    const near = clamp(1 - z / TURN, 0, 1).toFixed(2), far = clamp(z / TURN * 2.5 - 1.5, 0, 1).toFixed(2), face = near + far;
    if (el.face !== face) { el.face = face; el.style.setProperty('--n', near); el.style.setProperty('--f', far); el.classList.toggle('nearby', near > 0); el.classList.toggle('covered', far === '1.00'); }
    if (el.firstChild.className === 'shot') el.firstChild.firstChild.style.transform = `translate3d(${(look[0].x * -12).toFixed(1)}px,${(z * -26 + look[1].x * -8).toFixed(1)}px,0) scale(1.05)`; // the photograph lies deeper than the glass
    const px = look[0].x * z * (wide() ? 7 : 0), py = look[1].x * z * (wide() ? 4 : 0);
    s *= 1 - back * (1 - g.bs);
    el.style.transform = `translate3d(${(g.x + z * g.side + (g.pw - g.pw * s) / 2 + px + back * g.bx).toFixed(2)}px,${(y + py - back * (wide() ? 0 : 14)).toFixed(2)}px,0) scale(${s.toFixed(4)})`;
    el.style.opacity = o.toFixed(3);
    el.style.zIndex = 500 - (i - base); el.style.visibility = o > .01 ? 'visible' : 'hidden';
  }
  light += (t - light) * (force ? 1 : .16);
  sky.style.transform = `translate3d(0,${(-(g.skyH - g.H) + Math.max(0, light) * g.perDay).toFixed(1)}px,0)`;
  bar.at(S.span - 1 - wholeDay(x));
}
function tick(now) {
  const dt = Math.min(.032, (now - lastT) / 1000 || .016); lastT = now;
  if (!drag) p.step(dt);
  open.step(dt); push.step(dt); look.forEach(l => l.step(dt));
  frame();
  const still = p.still && open.still && push.still && look.every(l => l.still) && !drag && Math.abs(dayAt(p.x) - light) < .02;
  if (Math.abs(p.v) < 2.2 && !drag) arrive();
  raf = still ? 0 : requestAnimationFrame(tick);
}
export const run = () => { if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(tick); } };

// ---- arriving at a development: its reports come out beside it, the date turns
function arrive() {
  const i = clamp(Math.round(p.to), 0, N - 1);
  if (i === settled || Math.abs(p.x - i) > .45) return;
  const was = settled, d = S.developments[i]; settled = i;
  const held = [tiles, ...pool].some(el => el.contains(document.activeElement)); // what has the focus is about to be redrawn or put out of reach
  let now; pool.forEach(el => { const on = el.i === i; if (on) now = el; el.inert = !on; el.classList.toggle('front', on); });
  light_room(now);
  if (was !== -1 && was !== i) seen = true;
  root.classList.toggle('travelled', seen); wear(root, d.at);
  const day = dayStart(d.at), changed = big.dataset.day !== String(day);
  if (changed) {
    const later = +big.dataset.day < day; big.dataset.day = day;
    const [n, r] = S.days[S.days.length - 1 - dayDiff(S.last, day)];
    big.innerHTML = `<b>${dayNum(d.at)}</b><span><strong>${month(d.at)}</strong>${weekday(d.at)}<br>${plural(n, 'development')}, ${plural(r, 'report')} that day</span>`;
    if (was !== -1 && !calm.matches) big.firstChild.animate([{ transform: `translateY(${later ? 26 : -26}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  if (wide()) {
    tiles.innerHTML = `<div class="col" style="--n:${d.reports.length};--ph:${g.ph}px">${d.reports.map((r, k) => row(r, k, d.at, r === d.reports.find(x => x[5]), d.reports.length < 3 && saidIn(d, r)[0])).join('')}</div>`;
    wear(tiles, d.at); tiles.scrollTop = 0;
    tiles.querySelectorAll('img').forEach(im => im.addEventListener('error', () => im.remove(), { once: true }));
    if (!calm.matches) tiles.querySelectorAll('.rep').forEach((el, k) => k < 7 && el.animate([{ transform: 'translate3d(-56px,14px,0) scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 460, delay: 40 + k * 45, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
  }
  const ends = [[$('#newer'), i === 0], [$('#older'), i === N - 1]], stuck = ends.some(([b, end]) => end && b === document.activeElement);
  ends.forEach(([b, end]) => { b.disabled = end; });
  if ((held || stuck) && !report.isOpen()) stage.focus({ preventScroll: true });
  note(`${dayMonthLong(d.at)}. ${d.title}. ${plural(d.reports.length, 'report')}`);
  if (was !== -1) place(`#/s/${S.slug}/${d.id.slice(0, 8)}`);
}

// ---- travelling
export function travel(to, { v = 0, cut = false } = {}) {
  to = clamp(Math.round(to), 0, N - 1);
  if (report.isOpen()) report.close();
  if (calm.matches) { stand(to); if (!cut) stage.animate([{ opacity: .2 }, { opacity: 1 }], 160); return; } // no travel: the new place fades in
  p.set(clamp(.4 + Math.abs(to - p.x) * .018, .4, .85), v ? .9 : 1); p.to = to; if (v) p.v = v; run();
}
function stand(i) { p.jump(i); light = dayAt(i); frame(true); arrive(); }
const older = (n = 1) => travel(Math.round(p.to) + n), newer = (n = 1) => travel(Math.round(p.to) - n);
function keys(e) {
  const big = Math.max(5, Math.round(N / 12)), m = { ArrowUp: () => older(), ArrowLeft: () => older(), ArrowDown: () => newer(), ArrowRight: () => newer(), PageUp: () => older(big), PageDown: () => newer(big), Home: () => travel(N - 1), End: () => travel(0) }[e.key];
  if (m) { e.preventDefault(); e.stopPropagation(); m(); }
}
const plain = e => !(e.altKey || e.ctrlKey || e.metaKey); // Alt and Left is the browser's Back
addEventListener('keydown', e => { if (!root.hidden && !report.isOpen() && plain(e)) keys(e); }); // wherever the focus is: a press on plain text leaves it on the page
$('#older').onclick = () => older(); $('#newer').onclick = () => newer();
// The dock is a slider over days: up and right are later, a page is a week. It stops only on days that have reports.
const onDay = back => { const i = S.whole.findIndex(d => d >= back); return i < 0 ? N - 1 : i; }; // the newest development of that day, or of the nearest day before it
function dayKeys(e) {
  if (!plain(e)) return;
  if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); e.stopPropagation(); return travel(e.key === 'Home' ? N - 1 : 0); }
  const days = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 7, PageDown: -7 }[e.key]; if (!days) return;
  e.preventDefault(); e.stopPropagation();
  const now = S.whole[clamp(Math.round(p.to), 0, N - 1)];
  travel(onDay(days < 0 ? now - days : S.whole.findLast(d => d <= now - days) ?? 0));
}

const bar = makeDock($('#dock'), { onKey: dayKeys, onDrag(x, held) {
  if (!held) { travel(Math.round(p.to)); return; }
  if (report.isOpen()) report.close();
  const back = S.span - 1 - Math.round(x); // whole days before the newest
  if (S.whole[clamp(Math.round(p.to), 0, N - 1)] === back) return; // still the same day: stay at the development the reader is on
  const i = onDay(back);
  if (calm.matches) return travel(i, { cut: true });
  p.set(.26); p.to = i; run();
} });

// An older pane is inert, so the pointer lands on the stage: find the pane by where it stands.
const behind = e => e.target.closest?.('.pane.front') ? null : pool.filter(el => el.i > settled && el.style.visibility !== 'hidden').map(el => [el, el.getBoundingClientRect()]).filter(([, b]) => e.clientX > b.left && e.clientX < b.right && e.clientY > b.top - 10 && e.clientY < b.bottom).sort((a, b) => a[0].i - b[0].i)[0]?.[0];
let hot = null, pressed = null;
const warm = el => { if (el === hot) return; hot?.classList.remove('hot'); el?.classList.add('hot'); hot = el; stage.classList.toggle('over', !!el); };
const unpress = () => { pressed?.classList.remove('pressed'); pressed = null; };
stage.addEventListener('pointerleave', () => warm(null));
stage.addEventListener('pointerdown', e => {
  if (e.button || drag || report.isOpen() && !wide()) return; // one finger holds the stage; a second one changes nothing
  // The pane swells as it comes, so the point under the finger outruns its top edge: per is the finger's travel for one whole step there.
  drag = { y: e.clientY, p: p.x, on: false, id: e.pointerId, vel: new Velocity(), was: clamp(Math.round(p.to), 0, N - 1), per: g.fall + SWELL * Math.max(0, e.clientY - g.y) }; drag.vel.add(e.clientY);
  pressed = behind(e); pressed?.classList.add('pressed');
});
addEventListener('pointermove', e => {
  if (drag && e.pointerId === drag.id) {
    drag.vel.add(e.clientY); const dy = e.clientY - drag.y;
    if (!drag.on) { if (Math.abs(dy) < 8) return; drag.on = seen = true; root.classList.add('travelled'); drag.y += Math.sign(dy) * 8; unpress(); warm(null); stage.setPointerCapture(e.pointerId); if (report.isOpen()) report.close(); }
    let x = drag.p + (e.clientY - drag.y) / drag.per;
    if (x < 0) x = -rubber(-x, 1.1); if (x > N - 1) x = N - 1 + rubber(x - N + 1, 1.1);
    p.x = p.to = x; p.v = 0; run(); return;
  }
  if (e.pointerType !== 'mouse' || root.hidden) return;
  warm(stage.contains(e.target) ? behind(e) : null);
  if (wide() && !calm.matches) { look[0].to = (e.clientX / g.W - .5) * -1; look[1].to = (e.clientY / g.H - .5) * -1; run(); }
});
function lift(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag, v = d.vel.get() / d.per, home = Math.round(d.p), moved = p.x - d.p; drag = null; unpress();
  if (!d.on) { p.to = d.was; run(); return; }
  const to = clamp(Math.round(p.x + project(v, .9965)), 0, N - 1), way = Math.abs(v) > 1.2 ? Math.sign(v) : Math.abs(moved) > .35 ? Math.sign(moved) : 0;
  travel(to === home ? to + way : to, { v });
}
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
stage.addEventListener('click', e => {
  const el = e.target.closest('.pane'); if (!el) return;
  if (el.i !== settled) return travel(el.i);
  const r = e.target.closest('[data-r]'); if (r) openReport(r.dataset.r, r);
});
stage.addEventListener('pointerup', e => {
  if (!drag || drag.on || e.pointerId !== drag.id) return;
  const i = behind(e)?.i; if (i !== undefined) setTimeout(() => travel(i));
});
tiles.addEventListener('click', e => { const r = e.target.closest('[data-r]'); if (r) openReport(r.dataset.r, r); });
root.addEventListener('wheel', e => {
  if (e.target.closest('#report') || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // sideways belongs to the browser
  if (wheelTo === null && e.target.closest('#tiles') && tiles.scrollHeight > tiles.clientHeight + 1) return; // a long column scrolls itself, but never catches a journey already under way
  e.preventDefault();
  const d = e.deltaMode ? e.deltaY * 34 : e.deltaY;
  if (calm.matches) { if (!wheelIdle && Math.abs(d) > NUDGE) { (d > 0 ? older : newer)(); wheelIdle = setTimeout(() => { wheelIdle = 0; }, 220); } return; }
  if (wheelTo === null) wheelTo = wheelFrom = clamp(Math.round(p.to), 0, N - 1);
  wheelTo = clamp(wheelTo + d / WHEEL, -.3, N - .7); if (report.isOpen()) report.close();
  p.set(.22); p.to = wheelTo; run();
  clearTimeout(wheelIdle); wheelIdle = setTimeout(() => { // a small turn of the wheel is still a request to move
    const moved = wheelTo - wheelFrom, to = Math.round(wheelTo), short = to === wheelFrom && Math.abs(moved) * WHEEL > NUDGE;
    wheelTo = null; wheelIdle = 0; travel(short ? to + Math.sign(moved) : to);
  }, 130);
}, { passive: false });

export function openReport(k, from) {
  const i = settled, d = S.developments[i];
  place(`#/s/${S.slug}/${d.id.slice(0, 8)}/${k}`, !!from); // opened from its own address there is no earlier step to go back to
  report.open({ S, d, k, from });
}
export const pushed = v => { push.to = v; if (calm.matches) { push.jump(v); frame(true); } else run(); };

// ---- opening and leaving the story
export async function show(entry, at) {
  const s = await load(entry.slug), span = entry.days.length, last = addDays(entry.from_day, span - 1);
  const perDay = new Map(); s.developments.forEach(d => { const k = dayStart(d.at); perDay.set(k, (perDay.get(k) || 0) + 1); });
  const seenDay = new Map();
  S = { ...s, days: entry.days, from: entry.from_day, last, span, whole: s.developments.map(d => dayDiff(last, dayStart(d.at))),
    pos: s.developments.map(d => { const k = dayStart(d.at), j = seenDay.get(k) || 0; seenDay.set(k, j + 1); return dayDiff(last, k) + (perDay.get(k) > 1 ? (j / perDay.get(k) - .5) * .82 : 0); }) };
  N = s.developments.length; meta = entry; settled = -1; big.dataset.day = ''; lit = ''; room.classList.remove('on');
  const c = entry.counts;
  title.innerHTML = `<h1 class="${entry.label.length > 60 ? 'long' : ''}">${esc(entry.label)}</h1><p>${plural(c.reports, 'report')} from ${plural(c.outlets, 'outlet')} in ${plural(c.languages, 'language')}</p>`;
  followed();
  let i = 0;
  if (at?.startsWith('@')) { const t = dayStart(at.slice(1)); i = S.developments.findIndex(d => dayStart(d.at) <= t); if (i < 0) i = N - 1; }
  else if (at) { i = S.developments.findIndex(d => d.id.startsWith(at)); if (i < 0) i = 0; }
  p.jump(i); push.jump(0); seen = false; root.classList.remove('travelled'); $('#hint').textContent = N < 2 || i ? '' : `${finger.matches ? 'Drag down' : 'Scroll'} to go back in time`;
  root.classList.toggle('few', N < 2);
  bar.set({ days: entry.days, from: entry.from_day });
  open.jump(calm.matches ? 1 : 0); open.to = 1; light = dayAt(i);
  measure(); arrive();
}
const placeOf = at => at ? S.developments.findIndex(d => d.id.startsWith(at)) : 0;
export function moveTo(at) { const i = placeOf(at); if (i >= 0 && i !== settled) travel(i); }
export function standAt(at) { const i = placeOf(at); if (i >= 0 && i !== settled) stand(i); }
export const unfold = () => { open.to = 1; run(); tug(); };
// On a phone the hint also shows itself, once: the stack gives a little towards the reader and settles back.
let tugged = false;
function tug() {
  if (tugged || calm.matches || wide() || N < 2 || settled !== 0) return;
  tugged = true;
  setTimeout(() => {
    if (drag || seen || root.hidden || report.isOpen() || !p.still) return;
    p.set(.5); p.to = TUG; run();
    setTimeout(() => { if (!drag && p.to === TUG) { p.set(.7); p.to = 0; run(); } }, 320);
  }, 900);
}
export function fold() { open.jump(.0); frame(true); }
export const front = () => pool.find(el => el.i === clamp(Math.round(p.x), 0, N - 1));
export const current = () => S?.slug;
function followed() { const on = following(S.slug), b = $('#follow'); b.setAttribute('aria-pressed', on); b.innerHTML = `${icon(on ? 'check' : 'plus')}<span>${on ? 'Following' : 'Follow'}</span>`; }
$('#follow').onclick = () => { const on = toggleFollow(S.slug); followed(); note(on ? `Following ${meta.label}` : `Stopped following ${meta.label}`, true); };
let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(measure, 60); });
