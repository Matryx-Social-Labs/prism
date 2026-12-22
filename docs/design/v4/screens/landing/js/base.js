// What all three pages do: the theme, the light under the pointer, Follow, and one way to move through time by hand or by key.
export const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const root = document.documentElement;
/* The prototype's own keys, so a choice made here is already made there. */
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(`a.${k}`)) ?? d; } catch { return d; } };
const set = (k, v) => { try { localStorage.setItem(`a.${k}`, JSON.stringify(v)); } catch { /* private window: it lasts for this visit */ } };
export const say = (t) => { $('#live').textContent = t; };
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const web = (u) => (/^https?:\/\//.test(u) ? u : '#');

const zone = { timeZone: 'Asia/Kolkata' }, make = (o) => new Intl.DateTimeFormat('en-IN', { ...zone, ...o });
const T = make({ hour: 'numeric', minute: '2-digit', hour12: true }), W = make({ weekday: 'long' }), D = make({ day: 'numeric', month: 'long' });
export const time = (ms) => T.format(ms).toLowerCase().replace(' ', '\u00a0'), week = (ms) => W.format(ms), date = (ms) => D.format(ms);
export const dayOf = (ms) => Math.floor((ms + 198e5) / 864e5), minuteOf = (ms) => Math.floor(((ms + 198e5) % 864e5) / 6e4);
/* The room's light stands where the hour is and takes the hour's colour: the prototype's lightAt and litFrom (util.js), by the minute of the day. */
const STATIONS = ['night', 'dawn', 'noon', 'dusk', 'night'];
export const lightAt = (minute) => {
  const h = minute / 1440, q = h * 4, i = Math.min(3, Math.floor(q)), s = $('#room .sun').style;
  for (const [k, v] of [['--sx', `${(4 + h * 92).toFixed(1)}vw`], ['--sy', `${(82 - Math.sin(h * Math.PI) * 66).toFixed(1)}vh`], ['--a', `var(--${STATIONS[i]})`], ['--b', `var(--${STATIONS[i + 1]})`], ['--m', `${((q - i) * 100).toFixed(0)}%`]]) s.setProperty(k, v);
};
export const glass = (outlets) => (outlets >= 10 ? 'lit' : outlets >= 3 ? 'half' : 'unlit');
export const count = (n, one) => `${n.toLocaleString('en-IN')} ${one}${n === 1 ? '' : 's'}`;

/* The page's reports, fetched the first time a reader asks for one that is not already in the page. */
let asked;
export const reports = () => (asked ??= fetch(`data/${document.body.dataset.page}.json`)
  .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then((rows) => rows.map(([t, lang, name, own, url, wide]) => ({ t, lang, name, own, url, wide })))
  .catch((e) => { asked = undefined; say('The reports did not load. Try again.'); throw e; }));

/* Moves through time: press or drag anywhere on el, or the arrow keys, Home and End. `at` turns a point into a value; `go` shows it. */
export function scrub(el, { at, go, now, min, max, step = 1, page = 10 }) {
  let held = false;   // one finger at a time: a second one does not pull the hand away
  const move = (e) => go(at(e));
  el.addEventListener('pointerdown', (e) => { if (e.button || !e.isPrimary) return; held = true; try { el.setPointerCapture(e.pointerId); } catch { /* the pointer has already gone */ } move(e); });
  el.addEventListener('pointermove', (e) => { if (!e.isPrimary) return; if (held || (e.pointerType === 'mouse' && el.dataset.hover !== undefined)) move(e); });
  for (const end of ['pointerup', 'pointercancel']) el.addEventListener(end, () => { held = false; });
  el.addEventListener('keydown', (e) => {
    const by = { ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step, PageUp: page, PageDown: -page }[e.key];
    const to = e.key === 'Home' ? min : e.key === 'End' ? max : by === undefined ? null : now() + by;
    if (to === null) return;
    e.preventDefault(); go(Math.max(min, Math.min(max, to)), Math.sign(by || 0));
  });
}

/* Solid glass: the system's "reduce transparency", a browser that cannot blur, or the choice made in the reader (main.js there). */
const less = matchMedia('(prefers-reduced-transparency:reduce)'), blurs = CSS.supports('backdrop-filter:blur(1px)') || CSS.supports('-webkit-backdrop-filter:blur(1px)');
const setGlass = () => { root.dataset.glass = less.matches || !blurs ? 'solid' : get('glass', 'clear'); };
less.addEventListener('change', setGlass); setGlass();

const looks = $$('[data-look]'), dark = matchMedia('(prefers-color-scheme:dark)');
const paint = (v) => { root.dataset.theme = v || (dark.matches ? 'dark' : 'light'); looks.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.look === (v || '')))); };
looks.forEach((b) => b.addEventListener('click', () => { set('look', b.dataset.look); paint(b.dataset.look); say(`Appearance: ${b.textContent}`); }));
dark.addEventListener('change', () => paint(get('look', '')));
paint(new URLSearchParams(location.search).get('theme') || get('look', ''));

addEventListener('pointermove', (e) => {
  const el = e.pointerType === 'mouse' && e.target.closest?.('.touch'); if (!el) return;
  const r = el.getBoundingClientRect(); el.style.setProperty('--x', `${e.clientX - r.left}px`); el.style.setProperty('--y', `${e.clientY - r.top}px`);
}, { passive: true });

for (const b of $$('.follow')) {
  const show = (on) => { b.setAttribute('aria-pressed', String(on)); $('span', b).textContent = on ? 'Following' : 'Follow'; };
  show(get('followed', []).includes(b.dataset.slug));
  b.addEventListener('click', () => {
    const list = get('followed', []), on = !list.includes(b.dataset.slug);
    set('followed', on ? [...list, b.dataset.slug] : list.filter((s) => s !== b.dataset.slug));
    show(on); say(on ? 'Following. The story is kept on this device.' : 'No longer following.');
  });
}
