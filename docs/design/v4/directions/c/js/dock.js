// The time dock: one bar of glass for each day, as tall as that day's reports, and a lens the reader slides along it.
import { hue, addDays, dayMonth, monthShort, dayNum, amount, jewel } from './time.js';
import { plural } from './data.js';
import { clamp } from './motion.js';
const BARS = 34, MAG = 2.3;

export function dock(el, { onDrag, onKey }) {
  const strip = el.querySelector('.strip'), lens = el.querySelector('.lens'), big = lens.querySelector('canvas'), track = el.querySelector('.track'), say = el.querySelector('.say'), marks = el.querySelector('.marks');
  let d, pitch = 4, dragging = false, last = '';

  function bars(cv, w, h, scale) {
    const dpr = Math.min(2, devicePixelRatio || 1), c = cv.getContext('2d');
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px'; c.scale(dpr, dpr);
    const most = Math.max(...d.days.map(x => x[1])), step = pitch * scale, gap = Math.min(3, step * .28);
    d.days.forEach(([, r], i) => {
      const hu = hue(addDays(d.from, i)), H = r ? (7 + Math.sqrt(r / most) * (BARS - 7)) * (scale > 1 ? 1.28 : 1) : 2.5;
      c.fillStyle = jewel(hu, amount(r));
      c.globalAlpha = r ? 1 : .45;
      c.beginPath(); c.roundRect(i * step + gap / 2, h - H, Math.max(1.2, step - gap), H, Math.min(4, (step - gap) / 2)); c.fill();
    });
  }
  function draw() {
    if (!d) return;
    const room = el.parentElement.clientWidth - parseFloat(getComputedStyle(el).getPropertyValue('--around'));
    pitch = clamp(room / d.days.length, 1, 34);
    const w = pitch * d.days.length;
    track.style.width = w + 'px';
    bars(strip, w, BARS + 2, 1); bars(big, w * MAG, BARS * 1.3 + 6, MAG);
    let prev = -99; const out = [];
    d.days.forEach((_, i) => {
      const t = addDays(d.from, i), x = i * pitch, first = i === 0 || dayNum(t) === '1', short = d.days.length <= 45;
      const want = short ? (i === 0 || i === d.days.length - 1 || (pitch * 7 > 60 && (d.days.length - 1 - i) % 7 === 0)) : first;
      const left = short && i === d.days.length - 1 && i ? w : x, need = short ? 46 : 34;
      if (!want || left - prev < need) return;
      prev = left; out.push(`<span class="${left === w ? 'end' : ''}" style="left:${left}px">${short ? dayMonth(t) : monthShort(t)}</span>`);
    });
    marks.innerHTML = out.join('');
  }
  function at(x) { // x in days from the first; a whole number is that day's middle
    const px = (x + .5) * pitch;
    lens.style.transform = `translate3d(${px}px,0,0)`;
    big.style.transform = `translate3d(${-px * MAG}px,0,0)`;
    const i = clamp(Math.round(x), 0, d.days.length - 1), key = d.from + i;
    if (key === last) return;
    last = key;
    const t = addDays(d.from, i), [n, r] = d.days[i];
    say.textContent = n ? `${dayMonth(t)}: ${plural(r, 'report')}` : dayMonth(t);
    track.setAttribute('aria-valuenow', i); track.setAttribute('aria-valuetext', `${dayMonth(t)}, ${n ? plural(n, 'development') + ', ' + plural(r, 'report') : 'no reports'}`);
  }
  const from = e => (e.clientX - strip.getBoundingClientRect().left) / pitch - .5;
  track.addEventListener('pointerdown', e => { if (e.button) return; dragging = true; track.setPointerCapture(e.pointerId); el.classList.add('held'); onDrag(clamp(from(e), 0, d.days.length - 1), true); });
  track.addEventListener('pointermove', e => dragging && onDrag(clamp(from(e), 0, d.days.length - 1), true));
  const end = () => { if (dragging) { dragging = false; el.classList.remove('held'); onDrag(null, false); } };
  track.addEventListener('pointerup', end); track.addEventListener('pointercancel', end); track.addEventListener('lostpointercapture', end);
  track.addEventListener('keydown', onKey);
  return { set(x) { d = x; last = ''; track.setAttribute('aria-valuemax', d.days.length - 1); draw(); }, draw, at };
}
