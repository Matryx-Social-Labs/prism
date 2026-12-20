/* Prism v3 · the story page · comp C, "both by size" (T-083-b). Plain JS over window.STORIES (../data/stories.js, the
   public API read 2026-12-20) and window.ICONS (directions/shared/icons.js). The control family, its seat, press, sheet,
   anchored panel, toast and blur budget are comp D's (interaction/prototype.js), restated here in small because that
   engine is bound to its own specimen page. Under 1024 a development's full set opens in place on the line; from 1024
   the chosen development's full set is in the docked pane (solid, 0 blur layers), Latest's at rest. */
'use strict';
{
/* ---- constants. NET_MS / SET_MS are SIMULATION constants (a fake round trip), not design ---- */
const HEAD_ROOM = 96; // px under the top edge an entry's head is kept clear of the masthead and band when the width switches
const NET_MS = 700, SET_MS = 450, PAGE = 30, AT_REST = 3, QUIET_DAYS = 7, DAY = 864e5;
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

const S = { story: Q.story || 'long', theme: root.dataset.theme, glass: root.dataset.glass, motion: root.dataset.motion, lang: Q.lang || 'all',
  read: Q.read || null, at: Q.at || null, fail: false, follow: 'off', lens: 'reader', alerts: false,
  chosen: null, open: new Set(), other: new Set(), win: { start: 0, end: PAGE }, glassPicked: !!Q.glass };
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
const tm = iso => fTime.format(new Date(iso));
const dayKey = iso => fKey.format(new Date(iso)).split('/').reverse().join('-'); // yyyy-mm-dd in IST
const monthKey = iso => dayKey(iso).slice(0, 7);
const stamp = iso => fShort.format(new Date(iso)) + ', ' + tm(iso); // "15 Dec, 06:47"
const daysBetween = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / DAY); // two yyyy-mm-dd keys
const timeEl = (iso, text) => h('time', { class: 'mono', datetime: iso, dir: 'ltr', text: text || tm(iso) });

/* ---- the data, read as the page reads it. Outlets are counted by masthead (publisher), as the API's counts are ---- */
const pubOf = r => (ST.outlets[r[0]] || {}).publisher || r[0];
const nameOf = r => (ST.outlets[r[0]] || {}).name || r[0];
function facts(d) {
  if (d._f) return d._f;
  const pubs = new Set(d.reports.map(pubOf)), langs = new Set(d.reports.map(r => r[4]));
  return (d._f = { outlets: pubs.size, langs: langs.size });
}
function split(list, langOf) { // the reader's languages first, the rest counted and one tap away
  if (S.lang === 'all') return { mine: list, other: [] };
  return { mine: list.filter(x => langOf(x) === S.lang), other: list.filter(x => langOf(x) !== S.lang) };
}
const repsOf = d => split(d.reports, r => r[4]), quotesOf = d => split(d.quotes, q => q.lang);
const quietDays = () => Math.floor((NOW - Date.parse(D[0].at)) / DAY);
const isQuiet = () => quietDays() >= QUIET_DAYS;
const following = () => S.follow === 'on' || S.follow === 'busyOff';
const readMark = () => (following() && S.read && IDX.has(S.read) ? Date.parse(D[IDX.get(S.read)].at) : null);
const isNew = d => { const m = readMark(); return m != null && Date.parse(d.at) > m; };
const newCount = () => { const m = readMark(); return m == null ? 0 : D.filter(d => Date.parse(d.at) > m).length; };
const chosenId = () => S.chosen && IDX.has(S.chosen) ? S.chosen : D[0].id;
const jumpable = () => D.length > PAGE || daysBetween(dayKey(D[0].at), dayKey(D[D.length - 1].at)) > 31;

function loadStory() {
  ST = ALL[S.story]; D = ST.developments; IDX = new Map(D.map((d, i) => [d.id, i]));
  if (S.read && !IDX.has(S.read)) S.read = null;
  if (S.at && !IDX.has(S.at)) S.at = null;
  S.follow = S.read ? 'on' : 'off';
  S.chosen = null; S.open.clear(); S.other.clear(); S.win = { start: 0, end: Math.min(PAGE, D.length) };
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
  $$('.c-grp').filter(g => g.offsetParent && g.id !== 'line').forEach(g => seatTo(g, g.querySelector(CHOSEN), true));
  seatLine(true);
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

/* ---- the header: the name, the span with Follow, the state lines, Began. No Latest here: under 1024 the line's first
   entry is Latest; from 1024 the pane holds it ---- */
function renderHead() {
  const c = ST.counts, k = newCount(), last = D[D.length - 1];
  const span = h('ul', { class: 'st-span', 'aria-label': 'The story in counts' },
    h('li', {}, D.length > 1 ? h('button', { class: 'st-fig press', type: 'button', 'data-go': 'began' }, plural(c.days, 'day running', 'days running'), h('span', { class: 'st-since', text: ', since ' + fShort.format(new Date(last.at)) })) : h('span', { class: 'st-fig' }, plural(c.days, 'day running', 'days running'))),
    h('li', {}, h('a', { class: 'st-fig press', href: '#h-line', 'data-go': 'line' }, plural(c.developments, 'development', 'developments'))),
    h('li', {}, h('button', { class: 'st-fig press', type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'data-go': 'who' }, plural(c.outlets, 'outlet', 'outlets'))),
    h('li', {}, h('button', { class: 'st-fig press', type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'data-go': 'who' }, plural(c.languages, 'language', 'languages'))));
  const fb = h('button', { class: 'c-btn out press st-follow', type: 'button', id: 'follow', 'aria-describedby': 'follow-e' },
    h('span', { class: 'c-lbl' }, h('span', { 'data-s': 'off', text: 'Follow' }), h('span', { 'data-s': 'busyOn', text: 'Following…' }), h('span', { 'data-s': 'on' }, icon('check', true), h('span', { text: 'Following' })), h('span', { 'data-s': 'busyOff', text: 'Unfollowing…' })), seatEl());
  put($('#head'), 
    h('h1', { class: 'st-name', lang: 'en', text: ST.label }),
    k ? h('p', { class: 'st-ret' }, h('b', { text: plural(k, 'new development', 'new developments') }), ' since you read, ', timeEl(D[IDX.get(S.read)].at, stamp(D[IDX.get(S.read)].at) + ' IST')) : null,
    h('div', { class: 'st-spanrow' }, span, fb),
    h('p', { class: 'c-err', role: 'alert', id: 'follow-e' }),
    c.outlets === 1 ? h('p', { class: 'state' }, h('span', { class: 'ring', 'aria-hidden': 'true' }), 'One source so far') : null,
    isQuiet() ? h('p', { class: 'state' }, `Nothing new in ${plural(quietDays(), 'day', 'days')}.`) : null,
    D.length > 1 ? h('p', { class: 'st-began' }, h('span', { class: 'label', text: 'Began' }), ' ', timeEl(last.at, fDate.format(new Date(last.at))), h('br'),
      h('button', { class: 'st-began-h press', type: 'button', 'data-go': 'began', lang: 'en' }, last.title)) : null);
  paintFollow(S.follow);
}

/* ---- a report row: the time it was first published in the gutter (its day too when it is not the entry's), the
   outlet, the outlet's own headline in its script, a link out. Undated last, said in words ---- */
function repRow(r, dayOfEntry, withLang) {
  const t = r[2] ? (dayKey(r[2]) === dayOfEntry ? timeEl(r[2]) : h('time', { class: 'mono', datetime: r[2], dir: 'ltr' }, h('span', { text: fShort.format(new Date(r[2])) }), h('br'), h('span', { text: tm(r[2]) }))) : h('span', { class: 'rp-und', text: 'No time' });
  const nm = nameOf(r);
  return h('li', { class: 'rp' }, t, h('div', { class: 'rp-b' },
    h('p', { class: 'o' }, h('bdi', { lang: latin(nm) ? 'en' : null, text: nm }), withLang && r[4] !== 'en' ? h('span', { class: 'rp-l', lang: r[4], text: LANG[r[4]] || r[4] }) : null),
    h('a', { class: 't', href: /^https:\/\//.test(r[3] || '') ? r[3] : null, target: '_blank', rel: 'noopener', lang: r[4], dir: dirOf(r[4]), text: r[1] })));
}
const repList = (rs, d, withLang, extra) => h('ol', { class: 'reps rp-l1' + (extra ? ' ' + extra : '') }, rs.map(r => repRow(r, dayKey(d.at), withLang)));

/* ---- a quote: verbatim, the speaker in ink; reported speech labelled and never quote-styled; translated says so ---- */
function quote(q) {
  const cap = h('p', { class: 'cap' }, h('b', { text: q.speaker }), q.role ? ', ' + q.role : '', h('br'),
    h('bdi', {}, q.lang !== 'en' ? h('span', { lang: q.lang, text: LANG[q.lang] || q.lang }) : null, q.lang !== 'en' ? ' · ' : '', h('bdi', { lang: latin(q.outlet) ? 'en' : null, text: q.outlet })),
    q.at ? ' ' : '', q.at ? timeEl(q.at, stamp(q.at)) : null);
  if (q.speech === 'reported') return h('div', { class: 'said' }, h('p', { lang: q.lang, dir: dirOf(q.lang), text: q.quote }), h('p', { class: 'label', text: q.translated ? 'Reported speech, translated' : 'Reported speech' }), cap);
  return h('figure', { class: 'qt' }, h('blockquote', { lang: q.lang, dir: dirOf(q.lang), text: '“' + q.quote + '”' }), q.translated ? h('p', { class: 'label', text: 'Translated' }) : null, h('figcaption', {}, cap.childNodes.length ? [...cap.childNodes] : null));
}

/* ---- a development's full set: its reports in published order (the reader's languages first, the rest one tap away),
   then what was said. from = the rows already printed on the line (in place) or 0 (the pane) ---- */
function fullSet(d, from) {
  const R = repsOf(d), Qs = quotesOf(d), box = h('div', { class: 'set' });
  const rest = R.mine.slice(from);
  if (rest.length) box.append(repList(rest, d, false, 'c-print'));
  if (R.other.length) {
    const langs = new Set(R.other.map(r => r[4])), open = S.other.has(d.id);
    const b = h('button', { class: 'c-q t press set-other', type: 'button', 'aria-expanded': String(open) },
      open ? `Hide the ${plural(R.other.length, 'report', 'reports')} in other languages` : `${plural(R.other.length, 'report', 'reports')} in ${plural(langs.size, 'other language', 'other languages')}`);
    b.onclick = () => { S.other.has(d.id) ? S.other.delete(d.id) : S.other.add(d.id); rerenderSet(d.id, b); };
    box.append(h('p', { class: 'set-o' }, b));
    if (open) box.append(repList(R.other, d, true, 'c-print'));
  }
  const qn = Qs.mine.length + (S.other.has(d.id) ? Qs.other.length : 0);
  if (Qs.mine.length || (Qs.other.length && S.other.has(d.id))) {
    box.append(h('h4', { class: 'set-h' }, 'What was said ', h('span', { class: 'sh-n', text: '· ' + plural(qn, 'quote', 'quotes') })));
    box.append(h('div', { class: 'set-q c-print' }, Qs.mine.map(quote), S.other.has(d.id) ? Qs.other.map(quote) : null));
  } else if (Qs.other.length && !R.other.length) box.append(h('p', { class: 'set-o' }, `${plural(Qs.other.length, 'quote', 'quotes')} in other languages, with the reports above.`));
  return box;
}

/* ---- the opener's words: the count of what opening adds, never a bare chevron ---- */
function openerWords(d) {
  const R = repsOf(d), n = d.reports.length, q = d.quotes.length, also = q ? ` and ${plural(q, 'quote', 'quotes')}` : '';
  if (R.mine.length > AT_REST) return `All ${plural(n, 'report', 'reports')}` + also;
  if (R.other.length) { // everything in the reader's languages is already on the line: the opener names what the rest is
    const langs = [...new Set(R.other.map(r => r[4]))];
    return plural(R.other.length, 'report', 'reports') + ' in ' + (langs.length === 1 ? LANG[langs[0]] || langs[0] : plural(langs.length, 'other language', 'other languages')) + also;
  }
  return q ? plural(q, 'quote', 'quotes') : null;
}
const onlyOther = d => { const R = repsOf(d); return R.mine.length <= AT_REST && R.other.length > 0; };

/* ---- one entry on the line. One rhythm whatever it holds: time, headline, whose, at most three report rows, one line
   of count and opener. Size is said by the count, never by the entry's height ---- */
function entry(d) {
  const i = IDX.get(d.id), f = facts(d), R = repsOf(d), shown = R.mine.slice(0, AT_REST), isOpen = !wide.matches && S.open.has(d.id), isChosen = wide.matches && chosenId() === d.id;
  const label = i === 0 ? (isQuiet() ? 'Last development' : 'Latest') : i === D.length - 1 && D.length > 1 ? 'Began' : null;
  const same = d.title === ST.label;
  const link = h('a', { class: 'ln-open', href: '?story=' + S.story + '&at=' + d.id, 'aria-controls': wide.matches ? 'pane' : 'x-' + d.id, 'aria-current': isChosen ? 'true' : null, lang: 'en',
    'aria-label': same ? 'Same headline as the story’s name: ' + d.title : null }, same ? h('span', { class: 'ln-same', text: 'Same headline as the story’s name' }) : d.title);
  const whose = d.by === 'prism' ? `Prism’s headline, from ${plural(d.reports.length, 'report', 'reports')}` : `${d.by}’s headline`;
  const first = d.reports[0], firstHidden = first && S.lang !== 'all' && first[4] !== S.lang;
  const tie = d.reports.length > 1 && d.reports[0][2] && d.reports[1][2] && d.reports[0][2].slice(0, 16) === d.reports[1][2].slice(0, 16);
  const words = openerWords(d);
  const op = words ? h('button', { class: 'c-q t press ln-more', type: 'button', 'aria-expanded': wide.matches ? null : String(isOpen), 'aria-controls': wide.matches ? 'pane' : 'x-' + d.id, 'data-id': d.id },
    h('span', { text: isOpen ? 'Show fewer' : isChosen ? words + ', beside' : words }), seatEl()) : null;
  // the count line only when the rows above do not already say it: hidden reports, or none at all
  const count = !d.reports.length ? h('span', { class: 'state', text: 'No report attached yet' })
    : R.mine.length > AT_REST ? h('span', { class: 'ln-cs', text: f.outlets === 1 ? 'One outlet' : `${fig(f.outlets)} outlets in ${plural(f.langs, 'language', 'languages')}` }) : null;
  return h('li', { class: 'tl-e ln-e' + (isChosen ? ' is-chosen' : '') + (isOpen ? ' is-open' : ''), id: 'e-' + d.id, 'data-id': d.id },
    h('span', { class: 'node' + (f.outlets <= 1 ? ' node--one' : ''), 'aria-hidden': 'true' }),
    h('p', { class: 'ln-t' }, timeEl(d.at), label ? h('span', { class: 'ln-lab', text: label }) : null, isNew(d) ? h('span', { class: 'ln-new', text: 'New' }) : null),
    h('h4', { class: 'row-h ln-h' }, link),
    h('p', { class: 'whose', text: whose }),
    firstHidden ? h('p', { class: 'ln-fact' }, 'First reported by ', h('bdi', { lang: 'en', text: nameOf(first) }), ' at ', first[2] ? timeEl(first[2]) : 'an unknown time', ', in ', h('span', { lang: first[4], text: LANG[first[4]] || first[4] })) : null,
    shown.length ? repList(shown, d, false) : (R.other.length ? h('p', { class: 'ln-fact', text: `No report in ${LANG[S.lang]} yet` }) : null),
    tie ? h('p', { class: 'ln-fact', text: 'The first 2 reports were published in the same minute.' }) : null,
    isOpen ? h('div', { class: 'ln-x', id: 'x-' + d.id }, fullSet(d, AT_REST), h('p', {}, closer(d))) : null,
    count || op ? h('p', { class: 'ln-c' }, count, op) : null);
}
function closer(d) { const b = h('button', { class: 'c-q t press', type: 'button', 'aria-controls': 'x-' + d.id, 'data-close': d.id }, 'Show fewer'); return b; }

/* ---- the line: day headings where the day changes, a stated gap where days passed with nothing, the read divider ---- */
const dayCount = new Map();
function renderLine() {
  dayCount.clear(); D.forEach(d => { const k = dayKey(d.at); dayCount.set(k, (dayCount.get(k) || 0) + 1); });
  const ol = $('#line'), items = [], { start, end } = S.win, mark = readMark();
  const q0 = quietDays();
  if (start === 0 && q0 >= 1 && q0 < QUIET_DAYS) items.push(h('li', { class: 'ln-gap', text: `No development in the ${plural(q0, 'day', 'days')} since ${fShort.format(new Date(D[0].at))}` }));
  let prevDay = null, dividerDone = false;
  for (let i = start; i < end; i++) {
    const d = D[i], k = dayKey(d.at);
    if (mark != null && !dividerDone && Date.parse(d.at) <= mark && i > 0) { dividerDone = true;
      items.push(h('li', { class: 'ln-read' }, h('span', {}, 'You read up to here, ', timeEl(D[IDX.get(S.read)].at, stamp(D[IDX.get(S.read)].at) + ' IST')))); }
    if (k !== prevDay) {
      if (prevDay) { const gap = daysBetween(prevDay, k) - 1; if (gap > 0) items.push(h('li', { class: 'ln-gap', text: `No development for ${plural(gap, 'day', 'days')}` })); }
      items.push(h('li', { class: 'ln-d' }, h('h3', {}, fDay.format(new Date(d.at))), h('span', { class: 'ln-dn', text: plural(dayCount.get(k), 'development', 'developments') })));
      prevDay = k;
    }
    items.push(entry(d));
  }
  ol.replaceChildren(...items, seatEl());
  renderTools(); renderFoot();
  requestAnimationFrame(() => seatLine(true));
}
function seatLine(instant) {
  const ol = $('#line'), li = wide.matches ? $('#e-' + CSS.escape(chosenId())) : null; seatTo(ol, li, instant);
}
function renderTools() {
  const t = $('#tools'), parts = [];
  $('#line-n').textContent = `${fig(D.length)} ${D.length === 1 ? 'development' : 'developments'}, newest first · times in IST`;
  if (S.win.start > 0) {
    const b = h('a', { class: 'more-link', href: '?story=' + S.story, 'data-go': 'latest' }, 'Back to the latest', icon('back', true));
    const where = S.at && IDX.get(S.at) >= S.win.start && IDX.get(S.at) < S.win.end ? 'You opened a link to one development, ' + fShort.format(new Date(D[IDX.get(S.at)].at)) : 'Showing from ' + fDay.format(new Date(D[S.win.start].at));
    parts.push(h('p', { class: 'ln-where' }, h('span', { text: where + '. ' }), b));
  }
  if (jumpable()) parts.push(h('button', { class: 'c-q press ln-jump', type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' }, icon('today'), h('span', { text: 'Jump to a date' })));
  if (S.win.start > 0) parts.push(h('button', { class: 'c-btn out press ln-newer', type: 'button' }, h('span', { class: 'c-lbl' }, h('span', { class: 'cur', text: 'Newer developments' })), seatEl()));
  put(t, ...parts);
}
function renderFoot() {
  const f = $('#line-foot'), left = D.length - S.win.end;
  f.replaceChildren(left > 0 ? h('div', { class: 'ln-older' }, h('button', { class: 'c-btn out press', type: 'button', id: 'older' }, h('span', { class: 'c-lbl' }, h('span', { class: 'cur', text: 'Older developments' })), seatEl()),
    h('span', { class: 'ln-left', text: `${fig(S.win.end)} of ${fig(D.length)} shown` })) : h('p', { class: 'ln-end', text: D.length > 1 ? `This is where the story began, ${fDate.format(new Date(D[D.length - 1].at))}.` : 'This story has one development so far.' }));
}

/* ---- the pane (from 1024): solid, in the reading flow, its own scroll. At rest Latest's development, read in full ---- */
function renderPane(focus) {
  const p = $('#pane'); if (!wide.matches) { p.replaceChildren(); return; }
  const id = chosenId(), i = IDX.get(id), d = D[i], f = facts(d);
  const label = i === 0 ? (isQuiet() ? 'Last development' : 'Latest') : i === D.length - 1 && D.length > 1 ? 'Began' : fDay.format(new Date(d.at));
  const step = (j, word) => { const x = D[j]; if (!x) return h('span'); const b = h('button', { class: 'pn-step-b press', type: 'button', 'data-step': x.id }, h('span', { class: 'pn-step-w', text: word }), h('span', { class: 'pn-step-h', lang: 'en', text: x.title })); return b; };
  put(p, 
    h('div', { class: 'pn-top' }, h('p', { class: 'pn-when' }, h('span', { class: 'label', text: label }), ' ', timeEl(d.at, (i === 0 || i === D.length - 1 ? stamp(d.at) : tm(d.at)) + ' IST'), isNew(d) ? h('span', { class: 'ln-new', text: 'New' }) : null),
      i !== 0 ? h('button', { class: 'c-q press pn-back', type: 'button', 'data-go': 'pane-latest' }, icon('back', true), h('span', { text: isQuiet() ? 'Last development' : 'Latest' })) : null),
    d.title === ST.label ? h('h2', { class: 'pn-h pn-same', id: 'pane-h', tabindex: '-1', 'aria-label': 'Same headline as the story’s name: ' + d.title }, 'Same headline as the story’s name') : h('h2', { class: 'pn-h', id: 'pane-h', tabindex: '-1', lang: 'en', text: d.title }),
    h('p', { class: 'whose', text: d.by === 'prism' ? `Prism’s headline, from ${plural(d.reports.length, 'report', 'reports')}` : `${d.by}’s headline` }),
    !d.reports.length ? h('p', { class: 'state', text: 'No report attached yet' }) : f.outlets === 1 ? h('p', { class: 'state' }, h('span', { class: 'ring', 'aria-hidden': 'true' }), 'One source so far')
      : h('p', { class: 'pn-c', text: `Reported by ${fig(f.outlets)} outlets in ${plural(f.langs, 'language', 'languages')}` }),
    d.reports.length ? h('h3', { class: 'sh pn-sh' }, h('span', { text: 'Reports, in the order published' }), h('span', { class: 'sh-n', text: plural(d.reports.length, 'report', 'reports') })) : null,
    d.reports.length && d.reports.length > 1 && d.reports[0][2] && d.reports[1][2] && d.reports[0][2].slice(0, 16) === d.reports[1][2].slice(0, 16) ? h('p', { class: 'ln-fact', text: 'The first 2 reports were published in the same minute.' }) : null,
    d.reports.length ? fullSet(d, 0) : null,
    h('nav', { class: 'pn-step', 'aria-label': 'Next development' }, step(i - 1, 'Newer'), step(i + 1, 'Older')));
  p.scrollTop = 0;
  if (focus) $('#pane-h').focus({ preventScroll: true });
}

/* ---- choose (from 1024) and open in place (under 1024): one piece of state, drawn where the width puts it ---- */
async function choose(id, from, { scroll } = {}) {
  if (!IDX.has(id)) return;
  const i = IDX.get(id);
  if (i >= S.win.end || i < S.win.start) { await ensureInWindow(i); }
  S.chosen = id;
  $$('#line .ln-open[aria-current]').forEach(a => a.removeAttribute('aria-current'));
  $$('#line .ln-e.is-chosen').forEach(li => li.classList.remove('is-chosen'));
  const li = $('#e-' + CSS.escape(id)); if (li) { li.classList.add('is-chosen'); $('.ln-open', li).setAttribute('aria-current', 'true'); }
  $$('#line .ln-more').forEach(b => { b.firstChild.textContent = openerWords(D[IDX.get(b.dataset.id)]) + (b.dataset.id === id ? ', beside' : ''); });
  seatLine(false); renderPane(from === 'step' || from === 'kbd');
  if (scroll && li) li.scrollIntoView({ block: 'nearest', behavior: root.dataset.motion === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  announce('Shown beside: ' + D[i].title);
}
async function openInPlace(id, btn) {
  if (S.open.has(id)) { S.open.delete(id); rerenderEntry(id); const op = $('#e-' + CSS.escape(id) + ' .ln-more'); if (op) op.focus({ preventScroll: true }); const li = $('#e-' + CSS.escape(id)); if (li && li.getBoundingClientRect().top < 0) li.scrollIntoView({ block: 'start' }); return; }
  setBusy(btn, true); $('#line-e').textContent = '';
  try { await net(SET_MS); } catch { setBusy(btn, false); alertLine($('#line-e'), 'The reports did not load. Check the connection, then press the count again.'); return; }
  setBusy(btn, false); S.open.add(id); if (onlyOther(D[IDX.get(id)])) S.other.add(id); rerenderEntry(id);
  const op = $('#e-' + CSS.escape(id) + ' .ln-more'); if (op) { op.focus({ preventScroll: true }); done(seatOf(op)); }
  announce(`${plural(D[IDX.get(id)].reports.length, 'report', 'reports')} shown`);
}
function rerenderEntry(id) { const li = $('#e-' + CSS.escape(id)); if (!li) return; li.replaceWith(entry(D[IDX.get(id)])); seatLine(true); }
function rerenderSet(id, b) {
  const had = b && document.activeElement === b;
  if (wide.matches && chosenId() === id) { renderPane(false); if (had) $('#pane .set-other')?.focus(); }
  if (!wide.matches) { rerenderEntry(id); if (had) $('#e-' + CSS.escape(id) + ' .set-other')?.focus(); }
}

/* ---- paging and the jump: the line is a window over the developments; older pages append, newer prepend with the
   reader's place held; a jump keeps the neighbours around the day in view, never filters ---- */
async function loadPage(btn, dir) {
  setBusy(btn, true); $('#line-e').textContent = '';
  try { await net(); } catch { setBusy(btn, false); alertLine($('#line-e'), 'Older developments did not load. Try again.'); return; }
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
async function ensureInWindow(i) { // a step or the Began link outside the window: the window moves to the day of i
  const k = dayKey(D[i].at), s = D.findIndex(d => dayKey(d.at) === k);
  S.win = { start: s, end: Math.min(D.length, Math.max(s + PAGE, i + 1)) }; renderLine();
}
function jumpTo(i, { open, arriving } = {}) { // arriving from a link: scroll to it, leave focus where the browser put it
  const k = dayKey(D[i].at), s = D.findIndex(d => dayKey(d.at) === k);
  S.win = { start: s, end: Math.min(D.length, Math.max(s + PAGE, i + 1)) };
  if (open) { if (wide.matches) S.chosen = D[i].id; else S.open = new Set([D[i].id]); }
  renderLine(); renderPane(false);
  const li = $('#e-' + CSS.escape(D[i].id)) || $('#line');
  requestAnimationFrame(() => { $('#h-line').scrollIntoView({ block: 'start' }); if (i !== s) li.scrollIntoView({ block: 'start' }); if (!arriving) $('.ln-open', li)?.focus({ preventScroll: true }); });
}
function toLatest() { S.win = { start: 0, end: Math.min(PAGE, D.length) }; S.at = null; renderLine(); renderPane(false); $('#h-line').scrollIntoView({ block: 'start' }); $('#h-line').focus({ preventScroll: true }); syncURL(); }
function jumpPanel(from) {
  const months = new Map(); D.forEach((d, i) => { const m = monthKey(d.at); if (!months.has(m)) months.set(m, { n: 0, i }); months.get(m).n++; });
  const cur = monthKey(D[S.win.start].at), body = h('div', { class: 'jp' });
  const showMonths = () => {
    const g = h('div', { class: 'c-opts c-grp', role: 'radiogroup', 'aria-label': 'Months with developments' });
    months.forEach((v, m) => { const b = h('button', { class: 'c-opt press', role: 'radio', type: 'button', 'aria-checked': String(m === cur) }, h('span', { class: 'jp-n', text: fMonth.format(new Date(D[v.i].at)) }), h('span', { class: 'jp-c', text: plural(v.n, 'development', 'developments') }), h('span', { class: 'ck' }, icon('chevron', true)));
      b.onclick = () => showDays(m); g.append(b); });
    g.append(seatEl());
    body.replaceChildren(h('p', { class: 'c-sub', text: 'Only months and days with a development are listed. The line keeps the days around the one you choose.' }), g);
    requestAnimationFrame(() => { seatTo(g, g.querySelector(CHOSEN), true); g.querySelector(CHOSEN)?.focus(); });
  };
  const showDays = m => {
    const days = new Map(); D.forEach((d, i) => { if (monthKey(d.at) !== m) return; const k = dayKey(d.at); if (!days.has(k)) days.set(k, { n: 0, i }); days.get(k).n++; });
    const back = h('button', { class: 'c-q press', type: 'button' }, icon('back', true), h('span', { text: 'Months' })); back.onclick = showMonths;
    const g = h('div', { class: 'c-opts c-grp', role: 'radiogroup', 'aria-label': 'Days in ' + m });
    const curDay = dayKey(D[S.win.start].at);
    days.forEach((v, k) => { const b = h('button', { class: 'c-opt press', role: 'radio', type: 'button', 'aria-checked': String(k === curDay) }, h('span', { class: 'jp-n', text: fDay.format(new Date(D[v.i].at)) }), h('span', { class: 'jp-c', text: plural(v.n, 'development', 'developments') }), h('span', { class: 'ck' }, icon('check')));
      b.onclick = async () => { $$('.c-opt', g).forEach(o => o.setAttribute('aria-checked', String(o === b))); seatTo(g, b); await wait(ms('--t-seat')); await closeAny(); S.at = null; jumpTo(v.i); announce('Showing from ' + fDay.format(new Date(D[v.i].at))); };
      g.append(b); });
    g.append(seatEl());
    body.replaceChildren(back, g);
    requestAnimationFrame(() => { seatTo(g, g.querySelector(CHOSEN), true); (g.querySelector(CHOSEN) || g.querySelector('.c-opt')).focus(); });
  };
  showMonths();
  openPop('Jump to a date', body, from);
}

/* ---- Follow (spec 02): busy in place with its word; Following opens its panel; the toast says it once ---- */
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
  try { await net(); paintFollow('on'); done(seatOf(b)); toast('Following on this device.'); }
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
    try { await net(); paintFollow('off'); S.read = null; renderHead(); renderLine(); renderPane(false); $('#follow').focus(); toast('Unfollowed.'); syncStrip(); }
    catch { paintFollow('on'); alertLine($('#follow-e'), 'That did not save. Try again.'); } };
  openPop(ST.label, h('div', { class: 'c-fp' },
    h('div', { class: 'c-swrow' }, h('span', {}, h('span', { id: 'al-l', text: 'Alerts for this story' }), h('br'), h('span', { class: 'c-st', id: 'al-d', text: 'When a development is reported by 2 or more outlets. At most 3 a day.' })), sw, h('p', { class: 'c-err', role: 'alert', id: 'al-e' })), un), b);
}

/* ---- Who reported it (spec 06): the story's outlets grouped by language, the language's own name over each group ---- */
function whoSheet(from) {
  const g = new Map();
  D.forEach(d => d.reports.forEach(r => { const l = r[4]; if (!g.has(l)) g.set(l, new Map()); const m = g.get(l), n = nameOf(r); m.set(n, (m.get(n) || 0) + 1); }));
  const groups = [...g.entries()].sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0]));
  const body = h('div', { class: 'who' }, h('p', { class: 'c-sub', text: `${plural(ST.counts.outlets, 'outlet', 'outlets')} · ${plural(ST.counts.languages, 'language', 'languages')}. Report counts are from this story’s ${fig(D.reduce((a, d) => a + d.reports.length, 0))} reports. A publisher with editions in several languages is listed under each.` }),
    groups.map(([l, m]) => h('section', { class: 'who-g' }, h('h3', { class: 'who-h' }, h('span', { lang: l, text: LANG[l] || l }), h('span', { class: 'sh-n', text: plural(m.size, 'outlet', 'outlets') })),
      h('ul', {}, [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([n, c]) => h('li', {}, h('bdi', { lang: latin(n) ? 'en' : null, text: n }), h('span', { class: 'sh-n', text: plural(c, 'report', 'reports') })))))));
  openSheet('Who reported it', body, from);
}

/* ---- the rail folded away: the other running stories, after the line ---- */
function renderMore() {
  const sec = $('.st-more'), others = Object.keys(ALL).filter(k => k !== S.story);
  put(sec, h('h2', { class: 'sh', id: 'h-more' }, h('span', { text: 'Stories that run for days' })),
    h('ul', { class: 'more-l' }, others.map(k => h('li', {}, h('a', { class: 'more-a', href: '?story=' + k + (S.theme !== 'dark' ? '&theme=' + S.theme : ''), lang: 'en' }, h('span', { class: 'more-t', text: ALL[k].label }), h('span', { class: 'more-n', text: plural(ALL[k].counts.developments, 'development', 'developments') + ' · ' + plural(ALL[k].counts.days, 'day', 'days') }))))));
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
  const id = wide.matches ? [...S.open].pop() : S.chosen, li = id && $('#e-' + CSS.escape(id)), y = li ? li.getBoundingClientRect().top : null;
  if (wide.matches) { if (id) S.chosen = id; S.open.clear(); } else if (id && id !== D[0].id) S.open = new Set([id]);
  dock(); bandH(); renderLine(); renderPane(false);
  if (y != null) requestAnimationFrame(() => requestAnimationFrame(() => { const l2 = $('#e-' + CSS.escape(id)); if (l2) scrollBy(0, l2.getBoundingClientRect().top - Math.max(y, HEAD_ROOM)); })); // the entry stays where the reader's eye was, its head never under the masthead
});

/* ---- one delegated listener for the page's controls ---- */
document.addEventListener('click', async e => {
  const t = e.target;
  const more = t.closest('.ln-more'); if (more) { e.preventDefault(); if (more.getAttribute('aria-busy') === 'true') return; if (wide.matches) { await choose(more.dataset.id, 'opener'); $('#pane-h').focus({ preventScroll: true }); } else openInPlace(more.dataset.id, more); return; }
  const cl = t.closest('[data-close]'); if (cl) { openInPlace(cl.dataset.close, cl); return; }
  const op = t.closest('.ln-open'); if (op) { e.preventDefault(); const id = op.closest('.ln-e').dataset.id;
    if (wide.matches) choose(id, 'click'); else { const b = $('#e-' + CSS.escape(id) + ' .ln-more'); if (b && !S.open.has(id)) openInPlace(id, b); else if (!b) announce('All of this development’s reports are shown.'); } return; }
  const st = t.closest('[data-step]'); if (st) { await choose(st.dataset.step, 'step', { scroll: true }); return; }
  const go = t.closest('[data-go]');
  if (go) { const k = go.dataset.go; e.preventDefault();
    if (k === 'began') jumpTo(D.length - 1, { open: true });
    else if (k === 'line') { $('#h-line').scrollIntoView({ block: 'start' }); $('#h-line').focus({ preventScroll: true }); }
    else if (k === 'who') whoSheet(go);
    else if (k === 'latest') toLatest();
    else if (k === 'pane-latest') { await choose(D[0].id, 'kbd'); }
    return; }
  if (t.closest('.ln-jump')) { jumpPanel(t.closest('.ln-jump')); return; }
  if (t.closest('#older')) { loadPage($('#older'), 1); return; }
  if (t.closest('.ln-newer')) { loadPage(t.closest('.ln-newer'), -1); return; }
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
  [2, 9].map(k => Math.min(k, n - 1)).filter((k, i, a) => k > 0 && a.indexOf(k) === i).forEach(k => readOpts.push([D[k].id, `Follows it, last read ${stamp(D[k].at)} IST (${k} new)`]));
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
    if (k === 'lang') { S.lang = v; S.other.clear(); renderLine(); renderPane(false); }
    if (k === 'read') { S.read = v; paintFollow(v ? 'on' : 'off'); renderHead(); renderLine(); renderPane(false); }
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
  new ResizeObserver(() => requestAnimationFrame(() => seatLine(true))).observe($('#line'));
  document.fonts.ready.then(() => requestAnimationFrame(reseat));
});
window.PRISM_C = { S, get D() { return D; }, countBlur, choose, jumpTo }; // for the measurement scripts
}
