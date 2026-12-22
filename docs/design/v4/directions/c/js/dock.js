// The time dock: one bar of clear glass for each day, as tall as that day's reports, and a lens the reader slides along it.
// The bars have no colour of their own. A day shows its colour only under the lens or under the pointer.
import { hues, addDays, dayMonth, monthShort, dayNum, tint, wear } from './time.js';
import { plural } from './data.js';
import { clamp } from './motion.js';
const BARS = 34, WIDE = 24; // the tallest and the widest a bar gets
const LENS = 31, SLOP = 3; // half the lens; how far a finger on it moves before the lens does

export function dock(el, { onDrag, onKey }) {
  const strip = el.querySelector('.strip'), lens = el.querySelector('.lens'), big = lens.querySelector('canvas'), track = el.querySelector('.track'), say = el.querySelector('.say'), marks = el.querySelector('.marks'), peek = el.querySelector('.peek'), date = lens.querySelector('.date');
  let d, pitch = 4, mag = 2.3, grab = null, last = '', mid = 0, labels = [];
  const dark = () => document.documentElement.dataset.theme === 'dark';
  const tall = r => r ? Math.max(4, r / Math.max(...d.days.map(x => x[1])) * BARS) : 2.5; // a bar is as long as its count
  const words = i => { const t = addDays(d.from, i), [n, r] = d.days[i]; return n ? `${dayMonth(t)}: ${plural(r, 'report')}` : `${dayMonth(t)}: no reports`; };

  function bars(cv, w, h, scale, lit) {
    const dpr = Math.min(2, devicePixelRatio || 1), c = cv.getContext('2d'), step = pitch * scale, gap = Math.max(Math.min(3, step * .28), step - WIDE * (lit ? 1.4 : 1));
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px'; c.scale(dpr, dpr);
    d.days.forEach(([, r], i) => {
      const [hu] = hues(addDays(d.from, i)), H = tall(r) * (lit ? 1.15 : 1);
      c.fillStyle = lit ? (dark() ? `oklch(.84 .14 ${hu})` : `oklch(.56 .17 ${hu})`) : dark() ? '#fff' : 'oklch(.25 .03 250)';
      c.globalAlpha = lit ? (r ? 1 : .4) : (r ? .5 : .28);
      c.beginPath(); c.roundRect(i * step + gap / 2, h - H, Math.max(1.2, step - gap), H, Math.min(5, (step - gap) / 2)); c.fill();
    });
  }
  function draw() {
    if (!d) return;
    const room = el.parentElement.clientWidth - parseFloat(getComputedStyle(el).getPropertyValue('--around'));
    pitch = clamp(room / d.days.length, 1, 62); mag = clamp(30 / pitch, 1, 2.3);
    const w = pitch * d.days.length;
    track.style.width = w + 'px';
    bars(strip, w, BARS + 2, 1); bars(big, w * mag, BARS * 1.15 + 2, mag, true);
    let prev = -99; const out = [];
    d.days.forEach((_, i) => {
      const t = addDays(d.from, i), x = i * pitch, first = i === 0 || dayNum(t) === '1', short = d.days.length <= 45;
      const want = short ? (i === 0 || i === d.days.length - 1 || pitch >= 48 || (pitch * 7 > 60 && (d.days.length - 1 - i) % 7 === 0)) : first;
      const left = short && i === d.days.length - 1 && i && pitch < 48 ? w : x, need = short ? 58 : 44;
      if (!want || left - prev < need) return;
      prev = left; out.push(`<span class="${left === w ? 'end' : ''}" style="left:${left}px">${i === 0 || dayNum(t) === '1' || short ? `<i class="dot" style="${tint(t)}"></i>` : ''}${short ? dayMonth(t) : monthShort(t)}</span>`);
    });
    marks.innerHTML = out.join('');
    labels = [...marks.children].map(m => { const b = m.getBoundingClientRect(), t = track.getBoundingClientRect(); return { m, a: b.left - t.left, z: b.right - t.left }; });
    under();
  }
  // The lens carries its own date, so a month's name steps aside while the lens stands on it, instead of being cut.
  const under = () => labels.forEach(l => l.m.classList.toggle('under', l.z > mid - LENS - 5 && l.a < mid + LENS + 5));
  function at(x) { // x in days from the first; a whole number is that day's middle
    const px = mid = (x + .5) * pitch;
    under();
    lens.style.transform = `translate3d(${px}px,0,0)`;
    big.style.transform = `translate3d(${-px * mag}px,0,0)`;
    const i = clamp(Math.round(x), 0, d.days.length - 1), key = d.from + i;
    if (key === last) return;
    last = key;
    const [n, r] = d.days[i]; date.textContent = dayMonth(addDays(d.from, i));
    if (!el.classList.contains('peeking')) say.textContent = words(i);
    track.setAttribute('aria-valuenow', i); track.setAttribute('aria-valuetext', `${dayMonth(addDays(d.from, i))}, ${n ? plural(n, 'development') + ', ' + plural(r, 'report') : 'no reports'}`);
  }
  const from = (e, off = 0) => clamp((e.clientX - off - strip.getBoundingClientRect().left) / pitch - .5, 0, d.days.length - 1);
  function hover(e) { // the day under the pointer answers before it is pressed
    const i = Math.round(from(e)), gap = Math.max(Math.min(3, pitch * .28), pitch - WIDE);
    wear(peek, addDays(d.from, i)); el.classList.add('peeking');
    peek.style.width = Math.max(3, pitch - gap) + 'px'; peek.style.height = tall(d.days[i][1]) + 'px'; peek.style.transform = `translate3d(${(i * pitch + gap / 2).toFixed(1)}px,0,0)`;
    peek.firstChild.textContent = words(i);
  }
  const unhover = () => el.classList.remove('peeking');
  track.addEventListener('pointerdown', e => {
    if (e.button || grab) return;
    const off = e.clientX - strip.getBoundingClientRect().left - mid, on = Math.abs(off) <= LENS; // taken by the lens, it stays under the finger; elsewhere the lens comes to the finger
    grab = { id: e.pointerId, x: e.clientX, off: on ? off : 0, moving: !on };
    unhover(); track.setPointerCapture(e.pointerId); el.classList.add('held'); if (!on) onDrag(from(e), true);
  });
  track.addEventListener('pointermove', e => {
    if (!grab) { if (e.pointerType === 'mouse') hover(e); return; }
    if (e.pointerId !== grab.id || !(grab.moving ||= Math.abs(e.clientX - grab.x) > SLOP)) return;
    onDrag(from(e, grab.off), true);
  });
  track.addEventListener('pointerleave', unhover);
  const end = e => { if (grab && e.pointerId === grab.id) { grab = null; el.classList.remove('held'); onDrag(null, false); } };
  track.addEventListener('pointerup', end); track.addEventListener('pointercancel', end); track.addEventListener('lostpointercapture', end);
  track.addEventListener('keydown', onKey);
  return { set(x) { d = x; last = ''; track.setAttribute('aria-valuemax', d.days.length - 1); draw(); }, draw, at };
}
