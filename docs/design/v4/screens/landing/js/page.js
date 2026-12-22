// The landing page's behaviour: one interaction a section. Without it the page still reads whole (English rows, English reports, the story's two headlines).
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const root = document.documentElement, store = (k, v) => { try { return v === undefined ? JSON.parse(localStorage.getItem(k)) : localStorage.setItem(k, JSON.stringify(v)); } catch { return null; } };
const press = (group, on) => group.forEach((b) => b.setAttribute('aria-pressed', b === on));
const say = (t) => { $('#live').textContent = t; };
const mine = (navigator.languages || []).map((l) => l.slice(0, 2));

/* The button joins the header once the first screen's own has scrolled away. */
new IntersectionObserver(([e]) => { $('.bar .go').hidden = e.isIntersecting || e.boundingClientRect.top > 0; }, { rootMargin: '-60px 0px 0px' }).observe($('.hero .go'));

const picks = $$('[data-pick]');
picks.forEach((b) => b.addEventListener('click', () => { press(picks, b); $('.rows').dataset.lang = b.dataset.pick; say(`Headlines in ${b.textContent}`); }));

/* The reports in one language. At rest: the visitor's own, if an outlet reported the story in it. */
const reads = $$('[data-read]');
const tongue = (b) => { press(reads, b); $$('[data-tongue]').forEach((t) => { t.hidden = t.dataset.tongue !== b.dataset.read; }); };
reads.forEach((b) => b.addEventListener('click', () => { tongue(b); say(b.textContent.trim()); }));
const known = mine.map((l) => reads.find((b) => b.dataset.read === l)).find(Boolean); if (known) tongue(known);

/* The long story: a column a day. A finger, a pointer or the arrow keys choose the day; nothing moves until it is touched. */
const days = JSON.parse($('#days').textContent), W = JSON.parse($('#says').textContent), axis = $('.axis'), bars = $$('i', axis), pane = $('.long'), box = $('.read');
const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), reports = (n) => (n ? `${n} ${n === 1 ? 'report' : 'reports'}` : W.none);
let at = bars.findIndex((b) => b.classList.contains('on'));
const day = ([date, n, lead]) => `<p><b>${date}</b> <span>${reports(n)}</span></p>${lead ? `<a class="rep" href="${lead[4]}" target="_blank" rel="noopener"><span class="who">${n > 1 ? `${W.lead}: ` : ''}<b>${lead[0]}</b> ${lead[1]}</span><span class="own" lang="${lead[3]}"${lead[3] === 'ur' ? ' dir="rtl"' : ''}>${esc(lead[2])}</span></a>` : ''}`;
function show(i) {
  bars[at].classList.remove('on'); at = Math.max(0, Math.min(days.length - 1, i)); bars[at].classList.add('on');
  axis.setAttribute('aria-valuenow', at + 1); axis.setAttribute('aria-valuetext', `${days[at][0]}, ${reports(days[at][1])}`);
  box.innerHTML = day(days[at]); $('.gone').textContent = W.gone.replace('{n}', W.total - days[at][1]);
}
/* The tallest day sets the room for all of them, so the page under the chart never moves. */
function fit() { box.style.setProperty('--tall', '0px'); let h = 0; const probe = box.cloneNode(); box.after(probe); probe.style.cssText = 'position:absolute;visibility:hidden;left:20px;right:20px'; days.forEach((d) => { probe.innerHTML = day(d); h = Math.max(h, probe.offsetHeight); }); probe.remove(); box.style.setProperty('--tall', `${Math.ceil(h)}px`); }
show(at); fit(); document.fonts.ready.then(fit); let wide = innerWidth; addEventListener('resize', () => { if (innerWidth !== wide) { wide = innerWidth; fit(); } });
const near = (x) => { const r = axis.getBoundingClientRect(); return Math.floor((x - r.left - 8) / (r.width - 16) * days.length); };
/* A finger may only be passing on its way down the page, so it chooses a day when it moves sideways or lifts; a scroll cancels it first. */
let from = 0; const finger = (e) => e.pointerType === 'touch';
axis.addEventListener('pointerdown', (e) => { if (!e.isPrimary || e.button) return; axis.setPointerCapture(e.pointerId); from = e.clientX; if (!finger(e)) show(near(e.clientX)); });
axis.addEventListener('pointermove', (e) => { if (axis.hasPointerCapture(e.pointerId) && (!finger(e) || Math.abs(e.clientX - from) > 6)) { from = -99; show(near(e.clientX)); } });
axis.addEventListener('pointerup', (e) => { if (finger(e) && axis.hasPointerCapture(e.pointerId)) show(near(e.clientX)); });
axis.addEventListener('keydown', (e) => {
  const to = { ArrowRight: at + 1, ArrowUp: at + 1, ArrowLeft: at - 1, ArrowDown: at - 1, PageUp: at + 7, PageDown: at - 7, Home: 0, End: days.length - 1 }[e.key];
  if (to !== undefined) { e.preventDefault(); show(to); }
});
const cuts = $$('.long button[data-show]');
cuts.forEach((b) => b.addEventListener('click', () => { press(cuts, b); pane.dataset.show = b.dataset.show; const one = b.dataset.show === 'day'; $('.ends').inert = one; $('.gone').setAttribute('aria-hidden', !one); say(one ? $('.gone').textContent : b.textContent); }));

/* Light and dark follow the device until the reader chooses. */
const looks = $$('[data-look]'), look = (v) => { root.dataset.theme = v || (matchMedia('(prefers-color-scheme:light)').matches ? 'light' : 'dark'); };
const asked = new URLSearchParams(location.search).get('theme') || store('a.look') || ''; press(looks, looks.find((b) => b.dataset.look === asked) || looks[0]);
looks.forEach((b) => b.addEventListener('click', () => { press(looks, b); store('a.look', b.dataset.look || null); look(b.dataset.look); }));
