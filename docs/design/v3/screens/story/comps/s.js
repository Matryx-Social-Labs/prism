/* Prism v3 · the story page · the synthesis (T-083-b unit 2), built on comp C (c.js) to the advisor's ruling
   (../ruling.md, choices A–F). Plain JS over window.STORIES (../data/stories.js, the public API read 2026-12-20) and
   window.ICONS (directions/shared/icons.js). The control family, press, sheet, anchored panel, toast and blur budget
   are comp D's (interaction/prototype.js), restated in small. One development is open at a time: under 1024 its set
   opens in place under its closing line (the opener never moves); from 1024 it is chosen into the solid pane beside the
   line. At rest the pane holds Who reported it and the other running stories, never Latest. */
'use strict';
{
/* ---- constants. NET_MS is a SIMULATION constant (a fake round trip for saves and older pages), not design. A loaded
   development's reports come with the page (up to SET_PAGE), so opening one never waits ---- */
const HEAD_ROOM = 96; // px under the top edge an entry's head is kept clear of the masthead and band when the width switches
const NET_MS = 700, PAGE = 30, AT_REST = 3, LEAD = 3, WHO_ROWS = 12, QUIET_DAYS = 7, DAY = 864e5; // LEAD: the newest entries stand without a day heading (story.md)
const IC = { ...ICONS, info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.8" r="1" fill="currentColor" stroke="none"/>' };
const LANG = { en: 'English', hi: 'हिन्दी', ml: 'മലയാളം', or: 'ଓଡ଼ିଆ', ta: 'தமிழ்', kn: 'ಕನ್ನಡ', te: 'తెలుగు', ur: 'اردو', mr: 'मराठी', bn: 'বাংলা', as: 'অসমীয়া', pa: 'ਪੰਜਾਬੀ', gu: 'ગુજરાતી' };
const LENSES = { reader: 'Reader', cyber: 'Cyber', markets: 'Markets' };
const root = document.documentElement, Q = window.PRISM_Q || {}, ALL = window.STORIES.stories, NOW = new Date(window.STORIES.read.at_utc).getTime();
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ms = v => parseFloat(getComputedStyle(root).getPropertyValue(v)) || 0;
const wait = n => new Promise(r => setTimeout(r, n));
const wide = matchMedia('(min-width: 1024px)'), anchored = matchMedia('(min-width: 600px)'), short = matchMedia('(max-height: 479.98px)');
let kbd = false;
addEventListener('keydown', () => { kbd = true; }, true);
addEventListener('pointerdown', () => { kbd = false; }, true);

const S = { story: Q.story || 'long', theme: root.dataset.theme, glass: root.dataset.glass, motion: root.dataset.motion, lang: Q.lang || Q.langs || 'all',
  read: Q.read || null, at: Q.at || null, fail: false, follow: 'off', remember: null, lens: 'reader', alerts: false,
  chosen: null, open: null, other: new Set(), shown: new Map(), whoAll: false, win: { start: 0, end: PAGE }, glassPicked: !!Q.glass, setPage: 30 };
let ST, D, IDX; // the story, its developments (newest first), id -> index

/* ---- helpers ---- */
const put = (el, ...kids) => el.replaceChildren(...kids.flat().filter(c => c != null && c !== false));
function h(tag, a = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(a)) { if (v == null || v === false) continue; if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else el.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c);
  return el;
}
function icon(n, small) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'i' + (small ? ' i--s' : '') + (n === 'back' ? ' i--flip' : '')); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = IC[n]; return s; }
const seatEl = () => h('span', { class: 'c-seat' }, h('b', { class: 'c-fill' }));
const latin = s => /^[\x00-\x7F’–—]+$/.test(s);
const dirOf = l => (l === 'ur' ? 'rtl' : 'ltr');
const plural = (n, one, many) => n.toLocaleString('en-IN') + ' ' + (n === 1 ? one : many);
const fig = n => n.toLocaleString('en-IN');
async function net(n = NET_MS) { await wait(n); if (S.fail) { setFail(false); throw new Error('simulated'); } }

/* ---- time: every time is IST, said once per screenful; one format for each kind ---- */
const F = (o) => { const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', ...o }); return { format: x => f.format(x).replace(/\bSept\b/, 'Sep') }; }; // the house short month is three letters
const fTime = F({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }), fDay = F({ weekday: 'long', day: 'numeric', month: 'long' }),
  fShort = F({ day: 'numeric', month: 'short' }), fDate = F({ day: 'numeric', month: 'short', year: 'numeric' }), fMonth = F({ month: 'long', year: 'numeric' }), fKey = F({ year: 'numeric', month: '2-digit', day: '2-digit' });
const fWk = F({ weekday: 'short', day: 'numeric', month: 'short' });
const tm = iso => fTime.format(new Date(iso));
const stampDay = iso => fWk.format(new Date(iso)) + ', ' + tm(iso); // "Sat 24 Oct, 01:40": an entry with no day heading above it
const dayKey = iso => fKey.format(new Date(iso)).split('/').reverse().join('-'); // yyyy-mm-dd in IST
const monthKey = iso => dayKey(iso).slice(0, 7);
const stamp = iso => fShort.format(new Date(iso)) + ', ' + tm(iso); // "15 Dec, 06:47"
const daysBetween = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / DAY); // two yyyy-mm-dd keys
const timeEl = (iso, text) => h('time', { class: 'mono', datetime: iso, dir: 'ltr', text: text || tm(iso) });

/* ---- the data, read as the page reads it. The API gives each feed's publisher, so outlets are counted and listed by
   masthead, as the API's counts are: the pane's outlet rows equal the span's outlet figure ---- */
const pubOf = r => (ST.outlets[r[0]] || {}).publisher || r[0];
const nameOf = r => (ST.outlets[r[0]] || {}).name || r[0];
const minute = r => (r && r[2] ? r[2].slice(0, 16) : null);
function facts(d) {
  if (d._f) return d._f;
  // published order as the data gives it; inside one minute by outlet name (ruling B); undated stay last. Same-minute
  // reports are adjacent in published order, so this comparator is consistent
  const reps = d.reports.map((r, i) => [r, i]).sort((x, y) => (minute(x[0]) && minute(x[0]) === minute(y[0]) ? nameOf(x[0]).localeCompare(nameOf(y[0])) : x[1] - y[1])).map(x => x[0]);
  const tie = new Set(reps.filter((r, k) => minute(r) && (minute(reps[k - 1]) === minute(r) || minute(reps[k + 1]) === minute(r))));
  return (d._f = { reps, tie, outlets: new Set(reps.map(pubOf)).size, langs: new Set(reps.map(r => r[4])).size });
}
function split(list, langOf) { // the reader's languages first, the rest counted and one tap away
  if (S.lang === 'all') return { mine: list, other: [] };
  return { mine: list.filter(x => langOf(x) === S.lang), other: list.filter(x => langOf(x) !== S.lang) };
}
const repsOf = d => split(facts(d).reps, r => r[4]), quotesOf = d => split(d.quotes, q => q.lang);
const quietDays = () => daysBetween(dayKey(NOW), dayKey(D[0].at)); // calendar days in IST
const isQuiet = () => quietDays() >= QUIET_DAYS;
const oneOutlet = () => ST.counts.outlets === 1;
const following = () => S.follow === 'on' || S.follow === 'busyOff';
const readMark = () => (following() && S.remember === 'yes' && S.read && IDX.has(S.read) ? Date.parse(D[IDX.get(S.read)].at) : null);
const isNew = d => { const m = readMark(); return m != null && Date.parse(d.at) > m; };
const newCount = () => { const m = readMark(); return m == null ? 0 : D.filter(d => Date.parse(d.at) > m).length; };
const chosenId = () => (S.chosen && IDX.has(S.chosen) ? S.chosen : null); // null: the pane at rest
const jumpable = () => D.length > PAGE; // more than one page of developments, never the span of days (ruling E)

function loadStory() {
  ST = ALL[S.story]; D = ST.developments; IDX = new Map(D.map((d, i) => [d.id, i]));
  if (S.read && !IDX.has(S.read)) S.read = null;
  if (S.at && !IDX.has(S.at)) S.at = null;
  S.follow = S.read ? 'on' : 'off'; S.remember = S.read ? 'yes' : null;
  S.chosen = null; S.open = null; S.other.clear(); S.shown.clear(); S.whoAll = false; S.win = { start: 0, end: Math.min(PAGE, D.length) };
}

/* ---- the seat (prototype.js): measured, moved by transform only, instant by keyboard ---- */
function seatTo(grp, item, instant) {
  const s = grp.querySelector(':scope > .c-seat'); if (!s) return;
  if (!item) { s.classList.remove('on'); return; }
  const g = grp.getBoundingClientRect(), r = item.getBoundingClientRect();
  const o = instant || kbd || !s.classList.contains('on') ? null : s.getBoundingClientRect();
  s.classList.add('now');
  s.style.width = r.width + 'px'; s.style.height = r.height + 'px'; s.style.translate = (r.left - g.left) + 'px ' + (r.top - g.top) + 'px';
  s.style.transform = o ? `translate(${o.left + o.width / 2 - r.left - r.width / 2}px, ${o.top + o.height / 2 - r.top - r.height / 2}px) scale(${o.width / r.width}, ${o.height / r.height})` : '';
  s.getBoundingClientRect(); s.classList.remove('now'); s.style.transform = ''; s.classList.add('on');
}
const CHOSEN = ':scope > :is([aria-pressed="true"], [aria-current="page"], [aria-checked="true"])';
function reseat() {
  $$('.c-grp').filter(g => g.offsetParent).forEach(g => seatTo(g, g.querySelector(CHOSEN), true));
}
const seatOf = el => el.querySelector(':scope > .c-seat') || el.parentElement.querySelector(':scope > .c-seat');
function busy(seat, on) { if (!seat) return; if (on) seat.removeAttribute('data-done'); seat.toggleAttribute('data-busy', on); }
async function done(seat) { if (!seat) return; seat.removeAttribute('data-busy'); seat.setAttribute('data-done', ''); await wait(ms('--t-fade') + ms('--t-hold') / 3); seat.removeAttribute('data-done'); }
function say(el, text) { if (!el) return; el.replaceChildren(icon('info', true), h('span', { text })); }
function alertLine(el, text) { if (!el) return; el.textContent = ''; requestAnimationFrame(() => say(el, text)); }
function announce(text) { const el = $('#said'); el.textContent = ''; requestAnimationFrame(() => { el.textContent = text; }); }
function setBusy(b, on) { if (on) { b.setAttribute('aria-busy', 'true'); b.setAttribute('aria-disabled', 'true'); } else { b.removeAttribute('aria-busy'); b.removeAttribute('aria-disabled'); } busy(seatOf(b), on); }

/* ---- press, painted on pointer-down and held at least --t-press-min; the first-answer time goes to the readout ---- */
let lastPress = null;
document.addEventListener('pointerdown', e => {
  const el = e.target.closest('button, a, [role="radio"]'); if (!el) return;
  const t0 = performance.now(); el.dataset.pressed = t0;
  requestAnimationFrame(() => requestAnimationFrame(() => { lastPress = Math.round(performance.now() - t0); paintReadout(); }));
  const up = () => { ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => el.removeEventListener(n, up));
    setTimeout(() => { if (el.dataset.pressed === String(t0)) delete el.dataset.pressed; }, Math.max(0, ms('--t-press-min') - (performance.now() - t0))); };
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => el.addEventListener(n, up));
});

/* ---- the blur budget (prototype.js): every visible surface whose backdrop-filter is live, capped per tier and width ---- */
const CAP_AREA = 25, CAP_ONE = 15, CAP_KEYS = [['c-lip', 'lip'], ['c-band', 'band'], ['c-mast', 'mast'], ['c-pop', 'pop'], ['c-toast', 'toast']];
const capLayers = () => ({ full: wide.matches ? 3 : 2, lean: 1, solid: 0 })[S.glass] ?? 0;
function liveSurfaces(vw, vh) {
  return $$('.c-gl, .c-lip, .c-mast, .st-pane').map(el => {
    const cs = getComputedStyle(el), bf = cs.backdropFilter || cs.webkitBackdropFilter;
    if (!bf || bf === 'none' || cs.display === 'none' || el.closest('dialog:not([open])')) return null;
    const r = el.getBoundingClientRect(), w = Math.min(vw, r.right) - Math.max(0, r.left), ht = Math.min(vh, r.bottom) - Math.max(0, r.top);
    const key = CAP_KEYS.find(([c]) => el.classList.contains(c)) || ['pane', 'pane'];
    return w > 0 && ht > 0 ? { key: key[1], pri: CAP_KEYS.indexOf(key), pct: w * ht / (vw * vh) * 100 } : null;
  }).filter(Boolean);
}
function countBlur() {
  const vw = innerWidth, vh = innerHeight;
  root.classList.remove(...CAP_KEYS.map(k => 'cap-' + k[1])); if (short.matches) root.classList.add('cap-band');
  let live = liveSurfaces(vw, vh).filter(x => { if (x.pct <= CAP_ONE) return true; root.classList.add('cap-' + x.key); return false; });
  live.sort((a, b) => a.pri - b.pri);
  while (live.length > capLayers() || live.reduce((a, x) => a + x.pct, 0) > CAP_AREA) root.classList.add('cap-' + live.pop().key);
  root.dataset.layers = live.length; root.dataset.area = Math.round(live.reduce((a, x) => a + x.pct, 0) * 10) / 10;
  root.dataset.liveKeys = live.map(x => x.key).join(' ');
  paintReadout();
}
let rcT = [];
function recount() { rcT.forEach(clearTimeout); requestAnimationFrame(countBlur); rcT = [ms('--t-fade') / 2, Math.max(ms('--t-sheet'), ms('--t-toast-in')) + ms('--t-fade')].map(d => setTimeout(countBlur, d)); }
addEventListener('resize', recount); addEventListener('scrollend', countBlur);
function paintReadout() {
  $('#readout').replaceChildren('Blurred layers: ', h('b', { text: root.dataset.layers || '0' }), ` · ${root.dataset.area || 0}% of the screen` + (lastPress != null ? ` · last press painted in ${lastPress} ms` : ''));
}
let holdT = 0;
function holdOn() { root.classList.add('modal-open'); clearTimeout(holdT); const after = S.glass === 'full' ? (wide.matches ? ms('--t-fade') : ms('--t-sheet')) : 0; if (after) holdT = setTimeout(() => { root.classList.add('held'); countBlur(); }, after); else root.classList.add('held'); }
function holdOff() { clearTimeout(holdT); root.classList.remove('held', 'modal-open'); }

/* ---- toast: one at a time, glass whole, --t-toast on screen ---- */
let toastT = 0;
function toast(text) {
  const el = $('#toastEl'); clearTimeout(toastT); el.classList.remove('in');
  requestAnimationFrame(() => { el.replaceChildren(icon('check', true), h('span', { text })); el.getBoundingClientRect(); el.classList.add('in'); recount();
    toastT = setTimeout(() => { el.classList.remove('in'); recount(); setTimeout(() => { if (!el.classList.contains('in')) { el.replaceChildren(); countBlur(); } }, ms('--t-toast-out') + 20); }, ms('--t-toast')); });
}

/* ---- sheet (<1024) or centred dialog (>=1024), and the anchored panel (>=600; a sheet below) ---- */
let sheetOpener = null, popOpener = null;
const expanded = (el, v) => { if (el && el.hasAttribute('aria-haspopup')) el.setAttribute('aria-expanded', String(v)); };
function closeBtn(fn) { const b = h('button', { class: 'c-q ic press', type: 'button', 'aria-label': 'Close' }, icon('close')); b.onclick = fn; return b; }
function openSheet(title, body, from) {
  const d = $('#sheetEl'); delete d.dataset.closing; sheetOpener = from;
  d.replaceChildren(h('div', { class: 'c-lip' }, h('h2', { id: 'sheetT', text: title }), closeBtn(() => closeSheet(true))), h('div', { class: 'c-shb' }, body));
  holdOn(); if (!d.open) d.showModal(); d.getBoundingClientRect(); d.classList.add('in'); expanded(from, true);
  $$('.c-grp', d).forEach(g => seatTo(g, g.querySelector(CHOSEN), true)); recount();
  requestAnimationFrame(() => { const f = d.querySelector('[aria-checked="true"].c-opt, .c-opt, .c-shb button, .c-shb a'); if (f) f.focus(); });
}
async function closeSheet(restore) {
  const d = $('#sheetEl'); if (!d.open || d.dataset.closing != null) return false;
  d.dataset.closing = ''; d.classList.remove('in'); if (S.glass === 'full') root.classList.remove('held'); recount();
  await wait(wide.matches ? ms('--t-fade-out') : ms('--t-sheet-out'));
  delete d.dataset.closing; d.close(); holdOff(); expanded(sheetOpener, false); if (restore && sheetOpener && sheetOpener.isConnected) sheetOpener.focus(); recount(); return true;
}
$('#sheetEl').addEventListener('cancel', e => { e.preventDefault(); closeSheet(true); });
let downOnScrim = false;
$('#sheetEl').addEventListener('pointerdown', e => { downOnScrim = e.target === e.currentTarget; });
$('#sheetEl').addEventListener('click', e => { if (e.target === e.currentTarget && downOnScrim) closeSheet(true); downOnScrim = false; });
function openPop(title, body, from) {
  if (!anchored.matches) return openSheet(title, body, from);
  const d = $('#popEl'); delete d.dataset.closing; if (popOpener && popOpener !== from) expanded(popOpener, false); popOpener = from;
  d.replaceChildren(h('div', { class: 'c-shh' }, h('h2', { id: 'popT', text: title }), closeBtn(() => closePop(true))), body); d.setAttribute('aria-labelledby', 'popT');
  const r = from.getBoundingClientRect(), w = Math.min(ms('--sheet-anchor-w'), innerWidth - 24);
  const x = Math.max(12, Math.min(innerWidth - w - 12, r.left + w <= innerWidth - 12 ? r.left : r.right - w));
  d.style.left = x + 'px'; d.style.top = (r.bottom + 8 + scrollY) + 'px'; d.style.setProperty('--org', Math.round(r.left + r.width / 2 - x) + 'px top');
  d.classList.toggle('now', kbd); if (!wide.matches) root.classList.add('pop-open');
  if (!d.open) d.show(); d.getBoundingClientRect(); d.classList.add('in'); expanded(from, true);
  $$('.c-grp', d).forEach(g => seatTo(g, g.querySelector(CHOSEN), true)); recount();
  requestAnimationFrame(() => { const f = d.querySelector('[aria-checked="true"].c-opt, .c-opt, .c-sw, .c-fp button'); if (f) f.focus(); });
}
async function closePop(restore) {
  const d = $('#popEl'); if (!d.open) return closeSheet(restore);
  if (d.dataset.closing != null) return false;
  d.dataset.closing = ''; d.classList.remove('in'); recount();
  await wait(d.classList.contains('now') ? 0 : ms('--t-fade-out'));
  delete d.dataset.closing; d.close(); root.classList.remove('pop-open'); expanded(popOpener, false); if (restore && popOpener && popOpener.isConnected) popOpener.focus(); recount(); return true;
}
const closeAny = () => ($('#popEl').open ? closePop(false) : closeSheet(false));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#popEl').open && !$('#sheetEl').open) { e.preventDefault(); closePop(true); } });
document.addEventListener('pointerdown', e => { const d = $('#popEl'); if (d.open && !d.contains(e.target) && !(popOpener && popOpener.contains(e.target))) closePop(); });

/* ======================= the page ======================= */

/* ---- the header: the name, the span ending in Follow, the state lines; from 1024 Began, full width over both columns.
   No Latest here: the line's first entry is Latest ---- */
function figBtn(text, go) { // the outlet and language figures open Who reported it: the pane from 1024, a sheet under it
  return oneOutlet() ? h('span', { class: 'st-fig', text }) : h('button', { class: 'st-fig press', type: 'button', 'data-go': go, 'aria-haspopup': wide.matches ? null : 'dialog', 'aria-expanded': wide.matches ? null : 'false', 'aria-controls': wide.matches ? 'pane' : null }, text);
}
function renderHead() {
  const c = ST.counts, k = newCount(), last = D[D.length - 1], n = ST.label.length;
  const span = h('ul', { class: 'st-span', 'aria-label': 'The story in counts' },
    h('li', {}, D.length > 1 ? h('button', { class: 'st-fig press', type: 'button', 'data-go': 'began' }, plural(c.days, 'day running', 'days running'), h('span', { class: 'st-since', text: ', since ' + fShort.format(new Date(last.at)) })) : h('span', { class: 'st-fig' }, plural(c.days, 'day running', 'days running'))),
    h('li', {}, h('a', { class: 'st-fig press', href: '#h-line', 'data-go': 'line' }, plural(c.developments, 'development', 'developments'))),
    h('li', {}, figBtn(plural(c.outlets, 'outlet', 'outlets'), 'who')),
    h('li', {}, figBtn(plural(c.languages, 'language', 'languages'), 'who')));
  const fb = h('button', { class: 'c-btn out press st-follow', type: 'button', id: 'follow', 'aria-describedby': 'follow-e' },
    h('span', { class: 'c-lbl' }, h('span', { 'data-s': 'off', text: 'Follow' }), h('span', { 'data-s': 'busyOn', text: 'Following…' }), h('span', { 'data-s': 'on' }, icon('check', true), h('span', { text: 'Following' })), h('span', { 'data-s': 'busyOff', text: 'Unfollowing…' })), seatEl());
  put($('#head'),
    h('h1', { class: 'st-name', lang: 'en', 'data-len': n > 52 ? 'xl' : n > 40 ? 'l' : null, text: ST.label }), // a long name steps down under 600, again at 320 (ruling D)
    k ? h('p', { class: 'st-ret' }, h('b', { text: plural(k, 'new development', 'new developments') }), ' since you read, ', timeEl(D[IDX.get(S.read)].at, stamp(D[IDX.get(S.read)].at) + ' IST')) : null,
    h('div', { class: 'st-spanrow' }, span, fb),
    h('p', { class: 'c-err', role: 'alert', id: 'follow-e' }),
    following() && S.remember === 'ask' ? rememberOffer() : null,
    oneOutlet() ? h('p', { class: 'state' }, h('span', { class: 'ring', 'aria-hidden': 'true' }), 'One source so far') : null,
    isQuiet() ? h('p', { class: 'state' }, `Nothing new in ${plural(quietDays(), 'day', 'days')}.`) : null,
    D.length > 1 ? h('p', { class: 'st-began' }, h('span', { class: 'label', text: 'Began' }), ' ', timeEl(last.at, fDate.format(new Date(last.at))), h('br'),
      h('button', { class: 'st-began-h press', type: 'button', 'data-go': 'began', lang: 'en' }, last.title)) : null);
  paintFollow(S.follow);
}

/* ---- spec 02: the first follow on a device asks, in place under the header, whether Prism may remember what was read
   (D-12). Neither answer is pre-selected; no answer counts as Don't remember ---- */
function rememberOffer() {
  const box = h('div', { class: 'rem', role: 'group', 'aria-labelledby': 'rem-t' }, h('p', { id: 'rem-t', text: 'Prism can remember what you have read in the stories you follow, so it can show you what is new. Prism keeps it until you turn this off.' }));
  const st = h('p', { class: 'c-err', role: 'alert' });
  const pick = (v, label) => { const b = h('button', { class: 'c-btn out press', type: 'button' }, h('span', { class: 'c-lbl' }, h('span', { class: 'cur', text: label })), seatEl());
    b.onclick = async () => { if (b.getAttribute('aria-disabled') === 'true') return; setBusy(b, true); st.textContent = '';
      try { await net(); } catch { setBusy(b, false); alertLine(st, 'That did not save. Try again.'); return; }
      S.remember = v; if (v === 'yes') S.read = D[0].id; // the read mark is set to now: nothing is new yet
      renderHead(); renderLine(); renderPane(false); syncStrip();
      $('.st-spanrow').after(h('p', { class: 'c-st rem-st', role: 'status', text: v === 'yes' ? 'Prism will show what is new since you read.' : 'Nothing you read is kept.' }));
      $('#follow').focus({ preventScroll: true }); };
    return b; };
  box.append(h('p', { class: 'rem-acts' }, pick('yes', 'Remember'), pick('no', 'Don’t remember')), st);
  return box;
}

/* ---- a report row: the time it was first published in the gutter (its day above it when it is not the entry's day),
   the outlet, the outlet's own headline in its script, a link out. Undated last, said in words ---- */
function repRow(r, d, withLang) {
  const dayOfEntry = dayKey(d.at);
  const t = r[2] ? (dayKey(r[2]) === dayOfEntry ? timeEl(r[2]) : h('time', { class: 'mono rp-day', datetime: r[2], dir: 'ltr' }, h('span', { text: fShort.format(new Date(r[2])) }), h('br'), h('span', { text: tm(r[2]) }))) : h('span', { class: 'rp-und', text: 'No time' });
  const nm = nameOf(r);
  return h('li', { class: 'rp' }, t, h('div', { class: 'rp-b' },
    h('p', { class: 'o' }, h('bdi', { lang: latin(nm) ? 'en' : null, text: nm }), withLang && r[4] !== 'en' ? h('span', { class: 'rp-l', lang: r[4], text: LANG[r[4]] || r[4] }) : null, facts(d).tie.has(r) ? h('span', { class: 'rp-l', text: 'same minute' }) : null),
    h('a', { class: 't', href: /^https:\/\//.test(r[3] || '') ? r[3] : null, target: '_blank', rel: 'noopener', lang: r[4], dir: dirOf(r[4]), text: r[1] })));
}
const repList = (rs, d, withLang, extra) => h('ol', { class: 'reps rp-l1' + (extra ? ' ' + extra : '') }, rs.map(r => repRow(r, d, withLang)));

/* ---- a quote: verbatim, the speaker in ink; reported speech labelled and never quote-styled; translated says so ---- */
function quote(q) {
  const cap = h('p', { class: 'cap' }, h('b', { text: q.speaker }), q.role ? ', ' + q.role : '', h('br'),
    h('bdi', {}, q.lang !== 'en' ? h('span', { lang: q.lang, text: LANG[q.lang] || q.lang }) : null, q.lang !== 'en' ? ' · ' : '', h('bdi', { lang: latin(q.outlet) ? 'en' : null, text: q.outlet })),
    q.at ? ' ' : '', q.at ? timeEl(q.at, stamp(q.at)) : null);
  if (q.speech === 'reported') return h('div', { class: 'said' }, h('p', { lang: q.lang, dir: dirOf(q.lang), text: q.quote }), h('p', { class: 'label', text: q.translated ? 'Reported speech, translated' : 'Reported speech' }), cap);
  return h('figure', { class: 'qt' }, h('blockquote', { lang: q.lang, dir: dirOf(q.lang), text: '“' + q.quote + '”' }), q.translated ? h('p', { class: 'label', text: 'Translated' }) : null, h('figcaption', {}, [...cap.childNodes]));
}

/* ---- a development's full set: its reports in published order (the reader's languages first, the rest one tap away),
   paged at 30, then what was said. from = the rows already printed on the line (in place) or 0 (the pane) ---- */
function fullSet(d, from) {
  const R = repsOf(d), Qs = quotesOf(d), box = h('div', { class: 'set' }), lim = S.shown.get(d.id) || S.setPage;
  const rest = R.mine.slice(from, lim);
  if (rest.length) box.append(repList(rest, d, false, 'c-print'));
  if (R.mine.length > lim) box.append(h('p', { class: 'set-o set-page' }, h('span', { class: 'ln-left', text: `${fig(lim)} of ${fig(R.mine.length)} shown` }),
    h('button', { class: 'c-q t press set-more', type: 'button', 'data-more': d.id }, h('span', { text: `Show ${fig(Math.min(S.setPage, R.mine.length - lim))} more` }), seatEl())));
  if (R.other.length) {
    const langs = new Set(R.other.map(r => r[4])), open = S.other.has(d.id);
    const b = h('button', { class: 'c-q t press set-other', type: 'button', 'aria-expanded': String(open) },
      open ? `Hide the ${plural(R.other.length, 'report', 'reports')} in other languages` : `${plural(R.other.length, 'report', 'reports')} in ${plural(langs.size, 'other language', 'other languages')}`);
    b.onclick = () => { S.other.has(d.id) ? S.other.delete(d.id) : S.other.add(d.id); rerenderSet(d.id, b); };
    box.append(h('p', { class: 'set-o' }, b));
    if (open) box.append(repList(R.other, d, true, 'c-print'));
  }
  const qn = Qs.mine.length + (S.other.has(d.id) ? Qs.other.length : 0);
  if (qn) {
    box.append(h('h4', { class: 'set-h' }, 'What was said ', h('span', { class: 'sh-n', text: '· ' + plural(qn, 'quote', 'quotes') })));
    box.append(h('div', { class: 'set-q c-print' }, ...Qs.mine.map(quote), ...(S.other.has(d.id) ? Qs.other.map(quote) : []))); // spread: a nested array once printed as [object HTMLElement] (comp B)
  } else if (Qs.other.length && !R.other.length) box.append(h('p', { class: 'set-o' }, `${plural(Qs.other.length, 'quote', 'quotes')} in other languages, with the reports above.`));
  return box;
}

/* ---- the opener's words: what opening adds, never a bare chevron. Null when the line already prints the whole set ---- */
function openerWords(d) {
  const R = repsOf(d), n = d.reports.length, q = d.quotes.length, also = q ? ` and ${plural(q, 'quote', 'quotes')}` : '';
  if (R.mine.length > AT_REST) return `All ${plural(n, 'report', 'reports')}` + also;
  if (R.other.length) {
    const langs = [...new Set(R.other.map(r => r[4]))];
    return plural(R.other.length, 'report', 'reports') + ' in ' + (langs.length === 1 ? LANG[langs[0]] || langs[0] : plural(langs.length, 'other language', 'other languages')) + also;
  }
  return q ? plural(q, 'quote', 'quotes') : null;
}
const onlyOther = d => { const R = repsOf(d); return R.mine.length <= AT_REST && R.other.length > 0; };
const whoseOf = d => (d.by === 'prism' ? (d.reports.length > 1 ? `Prism’s headline, from ${plural(d.reports.length, 'report', 'reports')}` : 'Prism’s headline') : `${d.by}’s headline`);
function countWords(d) { // the closing line's count sentence (ruling C); a one-outlet story says it once, in the header
  const f = facts(d);
  if (!d.reports.length) return h('span', { class: 'state', text: 'No report attached yet' });
  if (oneOutlet()) return null;
  return h('span', { class: 'ln-cs', text: f.outlets === 1 ? 'One source so far' : `Reported by ${fig(f.outlets)} outlets in ${plural(f.langs, 'language', 'languages')}` });
}

/* ---- one entry on the line. One rhythm whatever it holds: stamp, headline, whose line, at most three report rows, one
   closing line of count and opener. Size is said by the count, never by the entry's height ---- */
function entry(d) {
  const i = IDX.get(d.id), f = facts(d), R = repsOf(d), shown = R.mine.slice(0, AT_REST), isOpen = !wide.matches && S.open === d.id, isChosen = wide.matches && chosenId() === d.id;
  const label = i === 0 ? (isQuiet() ? 'Last development' : 'Latest') : i === D.length - 1 && D.length > 1 ? 'Began' : null;
  const same = d.title === ST.label;
  const link = h('a', { class: 'ln-open', href: '?story=' + S.story + '&at=' + d.id, 'aria-controls': wide.matches ? 'pane' : 'x-' + d.id, 'aria-current': isChosen ? 'true' : null, lang: 'en',
    'aria-label': same ? 'Same headline as the story’s name: ' + d.title : null }, same ? h('span', { class: 'ln-same', text: 'Same headline as the story’s name' }) : d.title);
  const first = f.reps[0], firstHidden = first && S.lang !== 'all' && first[4] !== S.lang;
  const fact = firstHidden ? h('p', { class: 'ln-fact' }, 'First reported by ', h('bdi', { lang: latin(nameOf(first)) ? 'en' : null, text: nameOf(first) }), ' at ', first[2] ? timeEl(first[2]) : 'an unknown time', ', in ', h('span', { lang: first[4], text: LANG[first[4]] || first[4] })) : null;
  const words = openerWords(d);
  const op = words ? h('button', { class: 'c-q t press ln-more', type: 'button', 'aria-expanded': wide.matches ? null : String(isOpen), 'aria-controls': wide.matches ? 'pane' : 'x-' + d.id, 'data-id': d.id },
    h('span', { text: isOpen ? 'Show fewer' : words }), seatEl()) : null;
  const count = countWords(d);
  return h('li', { class: 'tl-e ln-e' + (i === 0 ? ' is-lead' : '') + (isChosen ? ' is-chosen' : '') + (isOpen ? ' is-open' : ''), id: 'e-' + d.id, 'data-id': d.id },
    h('span', { class: 'node' + (f.outlets <= 1 ? ' node--one' : ''), 'aria-hidden': 'true' }),
    h('p', { class: 'ln-t' }, timeEl(d.at, i < LEAD ? stampDay(d.at) : tm(d.at)), label ? h('span', { class: 'ln-lab', text: label }) : null, isNew(d) ? h('span', { class: 'ln-new', text: 'New' }) : null),
    h('h4', { class: 'row-h ln-h' }, link),
    same ? null : h('p', { class: 'whose', text: whoseOf(d) }),
    shown.length ? [fact, repList(shown, d, false)] : R.other.length ? [h('p', { class: 'ln-fact', text: `No report in ${LANG[S.lang]} yet` }), fact] : null,
    count || op ? h('p', { class: 'ln-c' }, count, count && op ? h('span', { class: 'ln-dot', 'aria-hidden': 'true', text: '·' }) : null, op) : null,
    isOpen ? h('div', { class: 'ln-x', id: 'x-' + d.id }, fullSet(d, AT_REST), h('p', { class: 'ln-x-end' }, closer(d))) : null);
}
function closer(d) { return h('button', { class: 'c-q t press', type: 'button', 'aria-controls': 'x-' + d.id, 'data-close': d.id }, 'Show fewer'); }

/* ---- the line: no day heading over the three newest (their stamps carry the day); day headings after, a stated gap
   where days passed with nothing, the read divider. With the jump, a day heading opens it too ---- */
const dayCount = new Map();
function renderLine() {
  dayCount.clear(); D.forEach(d => { const k = dayKey(d.at); dayCount.set(k, (dayCount.get(k) || 0) + 1); });
  const ol = $('#line'), items = [], { start, end } = S.win, mark = readMark(), q0 = quietDays();
  if (start === 0 && q0 >= 1 && q0 < QUIET_DAYS) items.push(h('li', { class: 'ln-gap', text: `No development in the ${plural(q0, 'day', 'days')} since ${fShort.format(new Date(D[0].at))}` }));
  let prevDay = null, dividerDone = false;
  for (let i = start; i < end; i++) {
    const d = D[i], k = dayKey(d.at);
    if (mark != null && !dividerDone && Date.parse(d.at) <= mark && i > 0) { dividerDone = true;
      items.push(h('li', { class: 'ln-read' }, h('span', {}, 'You read up to here, ', timeEl(D[IDX.get(S.read)].at, stamp(D[IDX.get(S.read)].at) + ' IST')))); }
    if (prevDay && k !== prevDay) { const gap = daysBetween(prevDay, k) - 1; if (gap > 0) items.push(h('li', { class: 'ln-gap', text: `No development for ${plural(gap, 'day', 'days')}` })); }
    if (i >= LEAD && (k !== prevDay || i === LEAD)) {
      const day = fDay.format(new Date(d.at));
      items.push(h('li', { class: 'ln-d' }, h('h3', {}, jumpable() ? h('button', { class: 'ln-dbtn press', type: 'button', 'data-go': 'jump', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-label': day + '. Jump to a date' }, day) : day),
        h('span', { class: 'ln-dn', text: plural(dayCount.get(k), 'development', 'developments') })));
    }
    prevDay = k;
    items.push(entry(d));
  }
  ol.replaceChildren(...items);
  renderTools(); renderFoot();
}
function renderTools() {
  const t = $('#tools'), parts = [];
  put($('#jump-slot'), jumpable() ? h('button', { class: 'c-q press ln-jump', type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'data-go': 'jump' }, icon('today'), h('span', { text: 'Jump to a date' })) : null);
  if (S.win.start > 0) {
    const b = h('a', { class: 'more-link', href: '?story=' + S.story, 'data-go': 'latest' }, 'Back to the latest', icon('back', true));
    const where = S.at && IDX.get(S.at) >= S.win.start && IDX.get(S.at) < S.win.end ? 'You opened a link to one development, ' + fShort.format(new Date(D[IDX.get(S.at)].at)) : 'You jumped to ' + fDay.format(new Date(D[S.win.start].at));
    parts.push(h('p', { class: 'ln-where' }, h('span', { text: where + '. ' }), b));
    parts.push(h('div', { class: 'ln-older ln-newer' }, h('button', { class: 'c-btn out press', type: 'button', id: 'newer' }, h('span', { class: 'c-lbl' }, h('span', { class: 'cur', text: `Show ${fig(Math.min(PAGE, S.win.start))} newer developments` })), seatEl()),
      h('span', { class: 'ln-left', text: `${fig(S.win.start)} newer not shown` })));
  }
  put(t, ...parts);
}
function renderFoot() {
  const f = $('#line-foot'), left = D.length - S.win.end;
  f.replaceChildren(left > 0 ? h('div', { class: 'ln-older' }, h('button', { class: 'c-btn out press', type: 'button', id: 'older' }, h('span', { class: 'c-lbl' }, h('span', { class: 'cur', text: `Show ${fig(Math.min(PAGE, left))} older developments` })), seatEl()),
    h('span', { class: 'ln-left', text: `${fig(S.win.end - S.win.start)} of ${fig(D.length)} shown` })) : h('p', { class: 'ln-end', text: D.length > 1 ? `This is where the story began, ${fDate.format(new Date(D[D.length - 1].at))}.` : 'This story has one development so far.' }));
}

/* ---- Who reported it: each outlet (masthead) in the order it first reported the story, the reader's languages first:
   the day and time of that report and its number of reports. Twelve rows, then All {k} ---- */
function whoRows() {
  const m = new Map();
  D.forEach(d => d.reports.forEach(r => { const p = pubOf(r), t = r[2] ? Date.parse(r[2]) : Infinity;
    const x = m.get(p) || { n: 0, first: Infinity, at: null, name: nameOf(r), feeds: new Set(), langs: new Set() };
    x.n++; x.feeds.add(r[0]); x.langs.add(r[4]); if (t < x.first) { x.first = t; x.at = r[2]; x.name = nameOf(r); }
    m.set(p, x); }));
  const mine = x => (S.lang === 'all' || x.langs.has(S.lang) ? 1 : 0);
  return [...m.values()].sort((a, b) => mine(b) - mine(a) || a.first - b.first || a.name.localeCompare(b.name));
}
function whoView(withHead) {
  const rows = whoRows(), all = S.whoAll || rows.length <= WHO_ROWS;
  const row = x => h('li', { class: 'who-r' },
    h('p', { class: 'who-n' }, h('bdi', { lang: latin(x.name) ? 'en' : null, text: x.name }),
      h('span', { class: 'who-l' }, x.langs.size > 3 ? plural(x.langs.size, 'language', 'languages') : [...x.langs].map(l => h('span', { lang: l, text: LANG[l] || l })))),
    h('p', { class: 'who-f' }, x.at ? timeEl(x.at, stampDay(x.at)) : h('span', { text: 'No time' }), ' · ', plural(x.n, 'report', 'reports'), x.feeds.size > 1 ? ' · ' + plural(x.feeds.size, 'edition', 'editions') : ''));
  return [withHead ? h('h2', { class: 'sh who-sh', id: 'pane-h', tabindex: '-1' }, h('span', { text: 'Who reported it' }), h('span', { class: 'sh-n', text: plural(rows.length, 'outlet', 'outlets') })) : null,
    h('p', { class: 'who-how', text: 'Each outlet in the order it first reported this story, with the day and time of that report and how many it has filed.' + (S.lang !== 'all' ? ' Outlets with reports in your language come first.' : '') }),
    h('ol', { class: 'who-list', tabindex: '-1' }, (all ? rows : rows.slice(0, WHO_ROWS)).map(row)),
    all ? null : h('p', { class: 'set-o' }, h('button', { class: 'c-q t press who-all', type: 'button', 'data-go': 'who-all' }, `All ${fig(rows.length)} outlets`))];
}
function whoSheet(from) { openSheet('Who reported it', h('div', { class: 'who' }, whoView(false)), from); }

/* ---- the other running stories: after the line under 1024, in the pane at rest from 1024 ---- */
function moreView(id) {
  const others = Object.keys(ALL).filter(k => k !== S.story);
  return [h('h2', { class: 'sh more-sh', id, tabindex: id ? '-1' : null }, h('span', { text: 'Stories that run for days' })),
    h('ul', { class: 'more-l' }, others.map(k => h('li', {}, h('a', { class: 'more-a', href: '?story=' + k + (S.theme !== 'dark' ? '&theme=' + S.theme : ''), lang: 'en' }, h('span', { class: 'more-t', text: ALL[k].label }), h('span', { class: 'more-n', text: plural(ALL[k].counts.developments, 'development', 'developments') + ' · ' + plural(ALL[k].counts.days, 'day', 'days') })))))];
}
function renderMore() { put($('.st-more'), wide.matches ? null : moreView(null)); }

/* ---- the pane (from 1024): solid, in the reading flow, its own scroll. At rest: Who reported it, then the running
   stories; no headline, no report row. Chosen: the development's head, count sentence, every report, what was said ---- */
function renderPane(focus) {
  const p = $('#pane'); if (!wide.matches) { p.replaceChildren(); return; }
  const id = chosenId();
  if (!id) {
    put(p, oneOutlet() ? null : whoView(true), h('div', { class: 'pn-more' }, moreView(oneOutlet() ? 'pane-h' : null)));
  } else {
    const i = IDX.get(id), d = D[i], f = facts(d), same = d.title === ST.label;
    const label = i === 0 ? (isQuiet() ? 'Last development' : 'Latest') : i === D.length - 1 && D.length > 1 ? 'Began' : fDay.format(new Date(d.at));
    const step = (j, word) => { const x = D[j]; if (!x) return h('span'); return h('button', { class: 'pn-step-b press', type: 'button', 'data-step': x.id }, h('span', { class: 'pn-step-w', text: word }), h('span', { class: 'pn-step-h', lang: 'en', text: x.title })); };
    const count = countWords(d);
    put(p,
      h('div', { class: 'pn-top' }, h('p', { class: 'pn-when' }, h('span', { class: 'label', text: label }), ' ', timeEl(d.at, (i === 0 || i === D.length - 1 ? stamp(d.at) : tm(d.at)) + ' IST'), isNew(d) ? h('span', { class: 'ln-new', text: 'New' }) : null),
        h('button', { class: 'c-q ic press pn-back', type: 'button', 'data-go': 'pane-rest', 'aria-label': oneOutlet() ? 'Close' : 'Close, back to Who reported it' }, icon('close'))),
      same ? h('h2', { class: 'pn-h pn-same', id: 'pane-h', tabindex: '-1', 'aria-label': 'Same headline as the story’s name: ' + d.title }, 'Same headline as the story’s name') : h('h2', { class: 'pn-h', id: 'pane-h', tabindex: '-1', lang: 'en', text: d.title }),
      same ? null : h('p', { class: 'whose', text: whoseOf(d) }),
      count ? h('p', { class: 'pn-c' }, count) : null,
      d.reports.length ? h('h3', { class: 'sh pn-sh' }, h('span', { text: 'Reports, in the order published' }), h('span', { class: 'sh-n', text: plural(d.reports.length, 'report', 'reports') })) : null,
      d.reports.length || d.quotes.length ? fullSet(d, 0) : null,
      h('nav', { class: 'pn-step', 'aria-label': 'Next development' }, step(i - 1, 'Newer'), step(i + 1, 'Older')));
  }
  p.scrollTop = 0;
  if (focus) $('#pane-h')?.focus({ preventScroll: true });
}

/* ---- choose (from 1024) and open in place (under 1024): one development open at a time, drawn where the width puts it.
   Choosing changes no entry's height, so the line never moves ---- */
async function choose(id, from, { scroll } = {}) {
  if (id && !IDX.has(id)) return;
  if (id) { const i = IDX.get(id); if (i >= S.win.end || i < S.win.start) ensureInWindow(i); }
  S.chosen = id;
  $$('#line .ln-open[aria-current]').forEach(a => a.removeAttribute('aria-current'));
  $$('#line .ln-e.is-chosen').forEach(li => li.classList.remove('is-chosen'));
  const li = id && $('#e-' + CSS.escape(id)); if (li) { li.classList.add('is-chosen'); $('.ln-open', li).setAttribute('aria-current', 'true'); }
  renderPane(from === 'step' || from === 'kbd' || from === 'opener');
  if (scroll && li) li.scrollIntoView({ block: 'nearest', behavior: root.dataset.motion === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  announce(id ? 'Shown beside: ' + D[IDX.get(id)].title : 'Who reported it');
}
function openInPlace(id, btn) { // the pressed control keeps its place on the screen; the opener never moves
  const y0 = btn.getBoundingClientRect().top, prev = S.open, closing = prev === id;
  S.open = closing ? null : id;
  if (!closing && onlyOther(D[IDX.get(id)])) S.other.add(id);
  if (prev && !closing) rerenderEntry(prev);
  rerenderEntry(id);
  const op = $('#e-' + CSS.escape(id) + ' .ln-more');
  if (op) { scrollBy(0, op.getBoundingClientRect().top - y0); op.focus({ preventScroll: true }); if (!closing) done(seatOf(op)); }
  announce(closing ? 'Fewer reports shown' : `${plural(D[IDX.get(id)].reports.length, 'report', 'reports')} shown`);
}
function rerenderEntry(id) { const li = $('#e-' + CSS.escape(id)); if (li) li.replaceWith(entry(D[IDX.get(id)])); }
function rerenderSet(id, b) {
  const had = b && document.activeElement === b, cls = b && [...b.classList].find(c => c === 'set-other' || c === 'set-more');
  if (wide.matches && chosenId() === id) { renderPane(false); if (had && cls) $('#pane .' + cls)?.focus(); }
  if (!wide.matches) { rerenderEntry(id); if (had && cls) $('#e-' + CSS.escape(id) + ' .' + cls)?.focus(); }
}
async function moreRows(b) { // past the 30 that come with the page, the next 30 are fetched
  const id = b.dataset.more; setBusy(b, true);
  try { await net(); } catch { setBusy(b, false); alertLine($('#line-e'), 'More reports did not load. Try again.'); return; }
  S.shown.set(id, (S.shown.get(id) || S.setPage) + S.setPage); rerenderSet(id, null);
  const set = wide.matches ? $('#pane .set') : $('#x-' + CSS.escape(id)); set?.querySelector('.set-more, .set-other, .set-h')?.focus?.();
}

/* ---- paging and the jump: the line is a window over the developments; older pages append, newer prepend with the
   reader's place held; a jump moves the window to the day, never filters ---- */
async function loadPage(btn, dir) {
  setBusy(btn, true); $('#line-e').textContent = '';
  try { await net(); } catch { setBusy(btn, false); alertLine($('#line-e'), (dir > 0 ? 'Older' : 'Newer') + ' developments did not load. Try again.'); return; }
  setBusy(btn, false);
  if (dir > 0) {
    const firstNew = S.win.end; S.win.end = Math.min(D.length, S.win.end + PAGE); renderLine(); renderPane(false);
    const li = $('#e-' + CSS.escape(D[firstNew].id)); if (li) $('.ln-open', li).focus({ preventScroll: false });
    $('#line-st').textContent = `${S.win.end - firstNew} older developments shown`;
  } else {
    const anchor = $('#e-' + CSS.escape(D[S.win.start].id)), y = anchor.getBoundingClientRect().top;
    const was = S.win.start; S.win.start = Math.max(0, S.win.start - PAGE); renderLine();
    const a2 = $('#e-' + CSS.escape(D[was].id)); scrollBy(0, a2.getBoundingClientRect().top - y);
    $('#line-st').textContent = `${was - S.win.start} newer developments shown`;
  }
}
function ensureInWindow(i) { // a step or the Began link outside the window: the window moves to the day of i
  const k = dayKey(D[i].at), s = D.findIndex(d => dayKey(d.at) === k);
  S.win = { start: s, end: Math.min(D.length, Math.max(s + PAGE, i + 1)) }; renderLine();
}
function jumpTo(i, { open, arriving } = {}) { // arriving from a link: scroll to it, leave focus where the browser put it
  const k = dayKey(D[i].at), s = i < PAGE ? 0 : D.findIndex(d => dayKey(d.at) === k);
  S.win = { start: s, end: Math.min(D.length, Math.max(s + PAGE, i + 1)) };
  if (open) { if (wide.matches) S.chosen = D[i].id; else S.open = openerWords(D[i]) ? D[i].id : null; }
  renderLine(); renderPane(false);
  const li = $('#e-' + CSS.escape(D[i].id)) || $('#line');
  requestAnimationFrame(() => { if (i === 0) $('#main').scrollIntoView({ block: 'start' }); else li.scrollIntoView({ block: 'start' }); scrollBy(0, -HEAD_ROOM); if (!arriving) $('.ln-open', li)?.focus({ preventScroll: true }); });
}
function toLatest() { S.win = { start: 0, end: Math.min(PAGE, D.length) }; S.at = null; renderLine(); renderPane(false); $('#h-line').scrollIntoView({ block: 'start' }); scrollBy(0, -HEAD_ROOM); $('#h-line').focus({ preventScroll: true }); syncURL(); }
function jumpPanel(from) {
  const months = new Map(); D.forEach((d, i) => { const m = monthKey(d.at); if (!months.has(m)) months.set(m, { n: 0, i }); months.get(m).n++; });
  const cur = monthKey(D[S.win.start].at), body = h('div', { class: 'jp' }), last = D.length - 1, mark = readMark();
  const go = (fn, text) => async () => { await closeAny(); fn(); announce(text); };
  const place = (word, iso, fn) => { const b = h('button', { class: 'c-opt press', type: 'button' }, h('span', { class: 'jp-n', text: word }), h('span', { class: 'jp-c' }, timeEl(iso, stamp(iso)))); b.onclick = go(fn, word); return b; };
  const showMonths = () => {
    const places = h('div', { class: 'c-opts jp-top', role: 'group', 'aria-label': 'Places in the story' },
      place(isQuiet() ? 'Last development' : 'Latest', D[0].at, () => { S.at = null; toLatest(); }),
      mark != null ? place('Where you read up to', D[IDX.get(S.read)].at, () => { S.at = null; jumpTo(IDX.get(S.read)); }) : null,
      place('Began', D[last].at, () => { S.at = null; jumpTo(last); }));
    const g = h('div', { class: 'c-opts c-grp', role: 'radiogroup', 'aria-label': 'Months with developments' });
    months.forEach((v, m) => { const b = h('button', { class: 'c-opt press', role: 'radio', type: 'button', 'aria-checked': String(m === cur) }, h('span', { class: 'jp-n', text: fMonth.format(new Date(D[v.i].at)) }), h('span', { class: 'jp-c', text: plural(v.n, 'development', 'developments') }), h('span', { class: 'ck' }, icon('chevron', true)));
      b.onclick = () => showDays(m); g.append(b); });
    g.append(seatEl());
    body.replaceChildren(places, h('p', { class: 'c-sub', text: 'Only months and days with a development are listed. The line keeps the days around the one you choose.' }), g);
    requestAnimationFrame(() => { seatTo(g, g.querySelector(CHOSEN), true); g.querySelector(CHOSEN)?.focus(); });
  };
  const showDays = m => {
    const days = new Map(); D.forEach((d, i) => { if (monthKey(d.at) !== m) return; const k = dayKey(d.at); if (!days.has(k)) days.set(k, { n: 0, i }); days.get(k).n++; });
    const back = h('button', { class: 'c-q press', type: 'button' }, icon('back', true), h('span', { text: 'Months' })); back.onclick = showMonths;
    const g = h('div', { class: 'c-opts c-grp', role: 'radiogroup', 'aria-label': 'Days in ' + fMonth.format(new Date(D[days.values().next().value.i].at)) });
    const curDay = dayKey(D[S.win.start].at);
    days.forEach((v, k) => { const b = h('button', { class: 'c-opt press', role: 'radio', type: 'button', 'aria-checked': String(k === curDay) }, h('span', { class: 'jp-n', text: fDay.format(new Date(D[v.i].at)) }), h('span', { class: 'jp-c', text: plural(v.n, 'development', 'developments') }), h('span', { class: 'ck' }, icon('check')));
      b.onclick = async () => { $$('.c-opt', g).forEach(o => o.setAttribute('aria-checked', String(o === b))); seatTo(g, b); await wait(ms('--t-seat')); await closeAny(); S.at = null; jumpTo(v.i); announce('You jumped to ' + fDay.format(new Date(D[v.i].at))); };
      g.append(b); });
    g.append(seatEl());
    body.replaceChildren(back, g);
    requestAnimationFrame(() => { seatTo(g, g.querySelector(CHOSEN), true); (g.querySelector(CHOSEN) || g.querySelector('.c-opt')).focus(); });
  };
  showMonths();
  openPop('Jump to a date', body, from);
}

/* ---- Follow (spec 02): busy in place with its word; Following opens its panel; the toast says it once. The first follow
   asks whether to remember what was read ---- */
function paintFollow(st) {
  const b = $('#follow'); if (!b) return; S.follow = st;
  $$('.c-lbl > span', b).forEach(x => x.classList.toggle('cur', x.dataset.s === st));
  const s = seatOf(b), isBusy = st.startsWith('busy'); s.classList.toggle('on', st !== 'off'); busy(s, isBusy);
  if (isBusy) b.setAttribute('aria-busy', 'true'); else b.removeAttribute('aria-busy'); b.setAttribute('aria-disabled', String(isBusy));
  b.dataset.st = st; b.setAttribute('aria-label', (st === 'on' || st === 'busyOff' ? 'Following' : 'Follow') + ': ' + ST.label);
  if (st === 'on') { b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-expanded', 'false'); } else { b.removeAttribute('aria-haspopup'); b.removeAttribute('aria-expanded'); }
}
async function pressFollow(b) {
  const st = b.dataset.st; if (st.startsWith('busy')) return;
  if (st === 'on') { followPanel(b); return; }
  $('#follow-e').textContent = ''; paintFollow('busyOn');
  try { await net(); paintFollow('on'); done(seatOf(b)); toast('Following on this device.');
    if (S.remember == null) { S.remember = 'ask'; $('.st-spanrow').after(rememberOffer()); } }
  catch { paintFollow('off'); alertLine($('#follow-e'), 'That did not save. Try again.'); }
}
function followPanel(b) {
  const sw = h('button', { class: 'c-sw', role: 'switch', type: 'button', 'aria-checked': String(S.alerts), 'aria-labelledby': 'al-l', 'aria-describedby': 'al-d al-e' },
    h('span', { class: 'c-trk', 'aria-hidden': 'true' }, h('span', { class: 'w on', text: 'On' }), h('span', { class: 'w off', text: 'Off' }), seatEl()));
  sw.onclick = async () => { if (sw.getAttribute('aria-disabled') === 'true') return; const was = sw.getAttribute('aria-checked') === 'true', e = $('#al-e'); e.textContent = '';
    sw.setAttribute('aria-checked', String(!was)); setBusy(sw, true);
    try { await net(); S.alerts = !was; setBusy(sw, false); done(seatOf(sw)); } catch { setBusy(sw, false); sw.setAttribute('aria-checked', String(was)); alertLine(e, 'That did not save. Try again.'); } };
  const un = h('button', { class: 'c-btn out press', type: 'button' }, h('span', { class: 'c-lbl' }, h('span', { class: 'cur', text: 'Unfollow' })), seatEl());
  un.onclick = async () => { await closeAny(); b.focus(); paintFollow('busyOff');
    try { await net(); paintFollow('off'); S.read = null; if (S.remember === 'ask') S.remember = null; renderHead(); renderLine(); renderPane(false); $('#follow').focus(); toast('Unfollowed.'); syncStrip(); }
    catch { paintFollow('on'); alertLine($('#follow-e'), 'That did not save. Try again.'); } };
  openPop(ST.label, h('div', { class: 'c-fp' },
    h('div', { class: 'c-swrow' }, h('span', {}, h('span', { id: 'al-l', text: 'Alerts for this story' }), h('br'), h('span', { class: 'c-st', id: 'al-d', text: 'When a development is reported by 2 or more outlets. At most 3 a day.' })), sw, h('p', { class: 'c-err', role: 'alert', id: 'al-e' })), un), b);
}

/* ---- the lens bar: one radio group; under any lens the honest line, since this story carries no lens reading ---- */
async function chooseLens(l) {
  if (l === S.lens) return; const tr = $('#bar .c-track'), was = S.lens; S.lens = l; $('#bar').dataset.lens = l;
  $$('.c-lk', tr).forEach(b => { const on = b.dataset.l === l; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
  seatTo(tr, $(`.c-lk[data-l="${l}"]`, tr)); const s = seatOf(tr.firstElementChild); busy(s, true); tr.setAttribute('aria-busy', 'true');
  try { await net(); tr.removeAttribute('aria-busy'); done(s); $('#lens-line').textContent = l === 'reader' ? '' : `No ${LENSES[l]} reading here`; }
  catch { tr.removeAttribute('aria-busy'); busy(s, false); S.lens = was; $('#bar').dataset.lens = was; $$('.c-lk', tr).forEach(b => { const on = b.dataset.l === was; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }); seatTo(tr, $(`.c-lk[data-l="${was}"]`, tr)); alertLine($('#line-e'), 'The lens did not change. Try again.'); }
}
$('#bar').addEventListener('click', e => { const b = e.target.closest('.c-lk'); if (b) chooseLens(b.dataset.l); });
$('#bar').addEventListener('keydown', e => {
  const ls = Object.keys(LENSES), i = ls.indexOf(S.lens), k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  const n = e.key === 'Home' ? 0 : e.key === 'End' ? ls.length - 1 : k != null ? (i + k + ls.length) % ls.length : null; if (n == null) return;
  e.preventDefault(); chooseLens(ls[n]); $(`.c-lk[data-l="${ls[n]}"]`).focus();
});
$('#dests').addEventListener('click', async e => { // the seat travels, busy while the next page loads, then it goes
  const a = e.target.closest('.c-dest'); if (!a || a.hasAttribute('aria-current')) { if (a) e.preventDefault(); return; }
  e.preventDefault(); const nav = $('#dests'); $$('.c-dest', nav).forEach(x => x.removeAttribute('aria-current')); a.setAttribute('aria-current', 'page');
  seatTo(nav, a); busy(seatOf(nav.firstElementChild), true); await wait(NET_MS); location.href = a.href;
});

/* ---- the band under 1024, the masthead from 1024 ---- */
function dock() { const nav = $('#dests'), bar = $('#bar'); if (wide.matches) { $('.c-slot-d').append(nav); $('.c-slot-b').append(bar); } else $('#band').append(bar, nav); requestAnimationFrame(reseat); recount(); }
const bandH = () => { root.style.setProperty('--band-h', (short.matches || wide.matches ? 0 : $('#band').offsetHeight) + 'px'); recount(); };
new ResizeObserver(bandH).observe($('#band'));

/* ---- the switch at 1024: an open set in place becomes the chosen development beside; the chosen one opens in place
   below 1024. The entry keeps its place on the screen across the switch ---- */
wide.addEventListener('change', () => {
  const id = wide.matches ? S.open : S.chosen, li = id && $('#e-' + CSS.escape(id)), y = li ? li.getBoundingClientRect().top : null;
  if (wide.matches) { S.chosen = id; S.open = null; } else { S.open = id && openerWords(D[IDX.get(id)]) ? id : null; }
  dock(); bandH(); renderHead(); renderLine(); renderPane(false); renderMore();
  if (y != null) requestAnimationFrame(() => requestAnimationFrame(() => { const l2 = $('#e-' + CSS.escape(id)); if (l2) scrollBy(0, l2.getBoundingClientRect().top - Math.max(y, HEAD_ROOM)); })); // the entry stays where the reader's eye was, its head never under the masthead
});

/* ---- one delegated listener for the page's controls ---- */
document.addEventListener('click', async e => {
  const t = e.target;
  const more = t.closest('.ln-more'); if (more) { e.preventDefault(); if (more.getAttribute('aria-busy') === 'true') return; if (wide.matches) await choose(more.dataset.id, 'opener'); else openInPlace(more.dataset.id, more); return; }
  const cl = t.closest('[data-close]'); if (cl) { openInPlace(cl.dataset.close, cl); return; }
  const op = t.closest('.ln-open'); if (op) { e.preventDefault(); const id = op.closest('.ln-e').dataset.id;
    if (wide.matches) choose(id, 'click'); else { const b = $('#e-' + CSS.escape(id) + ' .ln-more'); if (b && S.open !== id) openInPlace(id, b); else if (!b) announce('All of this development’s reports are shown.'); } return; }
  const st = t.closest('[data-step]'); if (st) { await choose(st.dataset.step, 'step', { scroll: true }); return; }
  const go = t.closest('[data-go]');
  if (go) { const k = go.dataset.go; e.preventDefault();
    if (k === 'began') jumpTo(D.length - 1, { open: true });
    else if (k === 'line') { $('#h-line').scrollIntoView({ block: 'start' }); $('#h-line').focus({ preventScroll: true }); }
    else if (k === 'who') { if (wide.matches) choose(null, 'kbd'); else whoSheet(go); }
    else if (k === 'who-all') { S.whoAll = true; const sh = go.closest('.c-shb'); if (sh) sh.replaceChildren(h('div', { class: 'who' }, whoView(false))); else renderPane(false); $((sh ? '#sheetEl' : '#pane') + ' .who-list')?.focus({ preventScroll: true }); }
    else if (k === 'latest') toLatest();
    else if (k === 'pane-rest') { await choose(null, 'kbd'); }
    else if (k === 'jump') jumpPanel(go);
    return; }
  if (t.closest('[data-more]')) { moreRows(t.closest('[data-more]')); return; }
  if (t.closest('#older')) { loadPage($('#older'), 1); return; }
  if (t.closest('#newer')) { loadPage($('#newer'), -1); return; }
  if (t.closest('#follow')) { pressFollow($('#follow')); return; }
  if (t.closest('#share')) { share(); return; }
});
async function share() {
  const b = $('#share'), st = $('#share-st'); $('#share-e').textContent = '';
  try { await navigator.clipboard.writeText(location.href); st.textContent = 'Link copied'; setTimeout(() => { st.textContent = ''; }, ms('--t-hold')); }
  catch { alertLine($('#share-e'), 'Could not copy the link'); }
}

/* ---- the strip: story, theme, tier, the reader's languages and state, reduced motion, fail-next; the address keeps it ---- */
function syncURL() {
  const u = new URLSearchParams();
  if (S.story !== 'long') u.set('story', S.story); if (S.theme !== 'dark') u.set('theme', S.theme); if (S.glassPicked) u.set('glass', S.glass);
  if (S.lang !== 'all') u.set('lang', S.lang); if (S.read && following()) u.set('read', S.read); if (S.at) u.set('at', S.at); if (S.motion === 'reduce') u.set('motion', 'reduce');
  if (root.classList.contains('no-strip')) u.set('strip', '0');
  try { history.replaceState(null, '', '?' + u); } catch { /* file:// may refuse: the page still renders */ }
}
function stripGroups() {
  const readOpts = [[null, 'Has not followed it']], n = D.length;
  [2, 9].map(k => Math.min(k, n - 1)).filter((k, i, a) => k > 0 && a.indexOf(k) === i).forEach(k => readOpts.push([D[k].id, `Follows it, chose Remember, last read ${stamp(D[k].at)} IST (${k} new)`]));
  const big = D.reduce((a, d) => (d.reports.length > a.reports.length ? d : a), D[0]);
  const atOpts = [[null, 'The story'], [big.id, `A shared link to its biggest development (${plural(big.reports.length, 'report', 'reports')})`]];
  const fill = (g, opts, cur) => g.replaceChildren(...opts.map(([v, l]) => h('button', { class: 'c-chip press', type: 'button', 'data-v': v || '', 'aria-pressed': String((cur || '') === (v || '')), text: l })), h('span', { class: 'c-seat' }));
  fill($('#g-read'), readOpts, following() ? S.read : null); fill($('#g-at'), atOpts, S.at);
}
function syncStrip() {
  $$('.c-ctrls .c-grp').forEach(g => { const k = g.dataset.k; if (k === 'read' || k === 'at') return; $$('button', g).forEach(b => b.setAttribute('aria-pressed', String(String(S[k]) === b.dataset.v))); });
  stripGroups();
  $('.c-sw[data-k="motion"]').setAttribute('aria-checked', String(S.motion === 'reduce'));
  $('#sum').textContent = `${ST.label.length > 40 ? ST.label.slice(0, 38) + '…' : ST.label} · ${S.theme} · ${S.glass}`;
  syncURL(); requestAnimationFrame(reseat);
}
function setFail(v) { S.fail = v; $('.c-sw[data-k="fail"]').setAttribute('aria-checked', String(v)); }
$('.c-ctrls').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const g = b.closest('.c-grp');
  if (g) { const k = g.dataset.k, v = b.dataset.v || null;
    if (k === 'story') { S.story = v; S.read = null; S.at = null; loadStory(); start(); return; }
    if (k === 'theme') { S.theme = v; root.dataset.theme = v; }
    if (k === 'glass') { S.glass = v; S.glassPicked = true; root.dataset.glass = v; }
    if (k === 'lang') { S.lang = v; S.other.clear(); if (S.open && !openerWords(D[IDX.get(S.open)])) S.open = null; renderLine(); renderPane(false); }
    if (k === 'read') { S.read = v; S.remember = v ? 'yes' : null; paintFollow(v ? 'on' : 'off'); renderHead(); renderLine(); renderPane(false); }
    if (k === 'at') { S.at = v; if (v) jumpTo(IDX.get(v), { open: true }); else toLatest(); }
    syncStrip(); recount(); return; }
  if (b.dataset.k === 'motion') { S.motion = S.motion === 'reduce' ? 'full' : 'reduce'; root.dataset.motion = S.motion; syncStrip(); }
  if (b.dataset.k === 'fail') setFail(!S.fail);
});

/* ---- start ---- */
function start() {
  renderHead(); renderLine(); renderPane(false); renderMore(); syncStrip(); recount();
  if (S.at) { const i = IDX.get(S.at); jumpTo(i, { open: true, arriving: true }); }
}
document.addEventListener('DOMContentLoaded', () => {
  $$('svg[data-i]').forEach(s => { s.innerHTML = IC[s.dataset.i]; });
  loadStory(); dock(); start();
  document.fonts.ready.then(() => requestAnimationFrame(reseat));
});
window.PRISM_S = { S, get D() { return D; }, countBlur, choose, jumpTo }; // for the measurement scripts
}
