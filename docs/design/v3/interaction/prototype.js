/* Prism v3 · direction D · the interaction prototype's engine (T-082-i-2b). Strings, records and icons come from
   ../directions/shared/{lib,data,icons}.js (window.P, DATA, ICONS); every duration is read from a token (ms('--t-…')).
   Rows: prototype-table.js holds the control × state → token table (ELEMENTS and STATES are its keys); prototype-rows.js
   wires the rows past part 1 through window.PRISM_KIT; prototype-checks.js prints the table and the self-checks. */
'use strict';
{ // one block: the shared scripts declare globals (icons.js's root), this file declares none

/* ---- constants. NET_MS is a SIMULATION constant: a fake network round trip, not design (decision 130). The probe's
   numbers are the advisor's code (§2), not tokens ---- */
const NET_MS = 700;
const PROBE_MS = 1000, PROBE_FRAME_MS = 24;
/* every states.md row, in its order (the ?pin= element ids), and the ten states: the token table's keys */
const TABLE = window.PROTO_TABLE.rows, ELEMENTS = Object.keys(TABLE), STATES = window.PROTO_TABLE.COLS;
const drawn = id => STATES.filter(st => TABLE[id] && !String(TABLE[id][st]).startsWith('J:')); // the states a block draws
/* the icons the shared set lacks, copied from packages/icons/src/icons.ts (play and pause are filled there) */
const IC = { ...ICONS, info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.8" r="1" fill="currentColor" stroke="none"/>',
  play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/>', pause: '<path d="M6 4h4v16H6zM14 4h4v16h-4z" fill="currentColor" stroke="none"/>',
  'chevron-right': '<path d="m9 18 6-6-6-6"/>' };
const SUBJ = ['politics', 'business', 'sports', 'tech', 'health', 'entertainment', 'education', 'civic'], SHOWN = 3;
const LENSES = [['reader', 'Reader', 'what happened, and why it matters'], ['cyber', 'Cyber', "who's exposed by this, and what to fix first"], ['markets', 'Markets', 'what the reports say it means for listed companies']];
const DESTS = ['today', 'stories', 'search', 'following', 'you'], DEST_T = { today: 'navToday', stories: 'navStories', search: 'navSearch', following: 'navFollowing', you: 'navYou' };
const LANGS = ['en', 'hi', 'kn', 'ur'];

const root = document.documentElement, Q = window.PRISM_Q || {}, ED = DATA.edition, LEAD = ED[0];
const S = { theme: root.dataset.theme, glass: root.dataset.glass, under: root.dataset.under, script: root.lang, motion: root.dataset.motion,
  fail: false, moved: DATA.stress.navCount.count, dest: 'today', subj: 'all', extra: null, lens: 'reader', followed: false, alerts: false, read: new Set() };
let glassPicked = !!Q.glass; // a tier goes in the address only once the reader has chosen one

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ms = v => parseFloat(getComputedStyle(root).getPropertyValue(v)) || 0;
const wait = n => new Promise(r => setTimeout(r, n));
const frame = () => new Promise(r => requestAnimationFrame(r));
const wide = matchMedia('(min-width: 1024px)'), anchored = matchMedia('(min-width: 600px)'), short = matchMedia('(max-height: 479.98px)');
let kbd = false; // the last input was a key: seats jump and a panel opens at once (DESIGN.md: a keyboard choice is instant)
addEventListener('keydown', () => { kbd = true; }, true);
addEventListener('pointerdown', () => { kbd = false; }, true);

/* ---- strings: lib.js has the product's (en, hi, kn, ur); these are the prototype's extras, English where no draft
   exists. An English fallback inside another script's page carries lang="en" ---- */
const X = {
  notSaved: ['That did not save. Try again.'], whoError: ['Who reported it could not load. Check the connection, then Try again.'], copyFailed: ['Could not copy the link', 'लिंक कॉपी नहीं हो सका', null, 'لنک کاپی نہیں ہو سکا'],
  unfollow: ['Unfollow'], unfollowed: ['Unfollowed'], save: ['Save'], saving: ['Saving…'], email: ['Email'], emailBad: ['Enter a valid email address.'],
  comeTo: ['These will come to {address}.'], swDaily: ['The daily edition'], swStories: ['Stories you follow'], tStory: ['Get told when this story moves'],
  subjects: ['Subjects'], lens: ['Lens'], tryDone: ['Loaded'], olderShown: ['Older developments shown']
};
function t(key, v = {}) {
  const lang = S.script;
  if (!X[key]) return { s: P.t(key, v, lang), has: true };
  const row = X[key], s = row[LANGS.indexOf(lang)];
  return { s: (s || row[0]).replace(/\{(\w+)\}/g, (_, n) => String(v[n] ?? '')), has: s != null };
}
function put(el, key, v) {
  const r = t(key, v); el.textContent = r.s;
  if (S.script !== 'en' && !r.has) { el.lang = 'en'; el.dir = 'ltr'; } else if (!el.closest('.c-strip')) { el.removeAttribute('lang'); el.removeAttribute('dir'); }
  return el;
}
function h(tag, a = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(a)) { if (v == null || v === false) continue; if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else if (k === 'k') put(el, v[0], v[1]); else el.setAttribute(k, v === true ? '' : v); }
  for (const c of kids) if (c != null) el.append(c);
  return el;
}
function icon(n, small) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'i' + (small ? ' i--s' : '')); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = IC[n]; return s; }
function pane(slug) { const src = $(`#bar .c-lk[data-l="${slug}"] .c-pane`); return src ? src.cloneNode(true) : null; }
const seatEl = () => h('span', { class: 'c-seat' }, h('b', { class: 'c-fill' }));
const timeOf = iso => P.time(iso, DATA.pulledAt, S.script);
function langName(code) { try { return P.langName(code); } catch { return code; } }
function paintText() {
  $$('main [data-t], .c-mast [data-t], #dests [data-t], .skip[data-t]').forEach(el => put(el, el.dataset.t));
  $$('[data-t-label]').forEach(el => el.setAttribute('aria-label', t(el.dataset.tLabel).s));
  $$('[data-t-aria]').forEach(el => el.setAttribute('aria-label', t(el.dataset.tAria).s));
  $$('[data-t-ph]').forEach(el => { el.placeholder = t(el.dataset.tPh).s; });
}

/* ---- the seat: move it to an item of its group (measured, so RTL and any script's width hold); FLIP, no layout per frame ---- */
function seatRead(grp, item, instant) {
  const s = grp.querySelector(':scope > .c-seat'); if (!s) return null;
  if (!item) return { s };
  const g = grp.getBoundingClientRect(), r = item.getBoundingClientRect();
  return { s, g, r, o: instant || kbd || !s.classList.contains('on') ? null : s.getBoundingClientRect() };
}
function seatWrite({ s, g, r, o }) {
  if (!r) { s.classList.remove('on'); return; }
  s.classList.add('now');
  s.style.width = r.width + 'px'; s.style.height = r.height + 'px'; s.style.translate = (r.left - g.left) + 'px ' + (r.top - g.top) + 'px';
  s.style.transform = o ? `translate(${o.left + o.width / 2 - r.left - r.width / 2}px, ${o.top + o.height / 2 - r.top - r.height / 2}px) scale(${o.width / r.width}, ${o.height / r.height})` : '';
}
function seatSettle({ s, r }) { if (!r) return; s.classList.remove('now'); s.style.transform = ''; s.classList.add('on'); }
function seatTo(grp, item, instant) { const m = seatRead(grp, item, instant); if (!m) return; seatWrite(m); m.s.getBoundingClientRect(); seatSettle(m); }
const CHOSEN = ':scope > :is([aria-pressed="true"], [aria-current="page"], [aria-checked="true"], [aria-selected="true"])';
const chosenOf = grp => grp.querySelector(CHOSEN);
function replaceAll() {
  const m = $$('.c-grp').filter(g => g.offsetParent).map(g => seatRead(g, chosenOf(g), true)).filter(Boolean);
  m.forEach(seatWrite); document.body.getBoundingClientRect(); m.forEach(seatSettle);
}
const seatOf = el => el.querySelector('.c-seat') || el.parentElement.querySelector(':scope > .c-seat');
function busy(seat, on) { if (!seat) return; if (on) seat.removeAttribute('data-done'); seat.toggleAttribute('data-busy', on); }
async function done(seat) { if (!seat) return; seat.removeAttribute('data-busy'); seat.setAttribute('data-done', ''); await wait(ms('--t-fade') + ms('--t-hold') / 3); seat.removeAttribute('data-done'); }
/* the simulated network; the fail switch makes the next call fail, then turns itself off */
async function net() { await wait(NET_MS); if (S.fail) { setFail(false); throw new Error('simulated'); } }
/* an error says what happened and what to do in words, with the info icon, in ink: never hue alone */
function say(el, k, v) { if (!el) return el; put(el, k, v).prepend(icon('info', true)); return el; }
function alertLine(el, k) { if (!el) return; el.textContent = ''; requestAnimationFrame(() => say(el, k)); }
/* a label that swaps to say it is done (Link copied, the next step) is heard too: one polite line for the page (#said) */
function announce(k, v) { const el = $('#said'); el.textContent = ''; requestAnimationFrame(() => put(el, k, v)); }
/* disabled: only a button, aria-disabled (still focusable), its reason in words in the line it is described by */
function disable(b, on) { const why = document.getElementById(b.dataset.why || ''); if (on) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled'); if (why) on ? put(why, why.dataset.k) : (why.textContent = ''); }
/* an action that goes out (Try again, Turn on, Older developments, Sign out, Get Plus, Play): its words swap in one cell
   (.c-lbl > [data-s]), the seat's ring runs while busy and closes on done, a failure says so in its alert (data-err) */
function actPaint(b, st, pinned) {
  const has = $(`.c-lbl > [data-s="${st}"]`, b) ? st : 'idle', s = seatOf(b);
  $$('.c-lbl > [data-s]', b).forEach(x => x.classList.toggle('cur', x.dataset.s === has));
  if (st === 'busy') { b.setAttribute('aria-busy', 'true'); b.setAttribute('aria-disabled', 'true'); } else { b.removeAttribute('aria-busy'); b.removeAttribute('aria-disabled'); }
  busy(s, st === 'busy'); if (st === 'done') pinned ? s && s.setAttribute('data-done', '') : done(s);
  if (st === 'done' && !pinned && b.dataset.said) announce(b.dataset.said);
  const err = document.getElementById(b.dataset.err || ''); if (err) st === 'error' ? say(err, b.dataset.errK || 'notSaved') : (err.textContent = '');
}
async function act(b, result, after) { // result runs on success; after (optional) once the done hold ends
  if (b.getAttribute('aria-disabled') === 'true') return;
  actPaint(b, 'busy');
  try { await net(); actPaint(b, 'done'); if (result) result(); await wait(ms('--t-hold')); if (b.getAttribute('aria-busy') !== 'true') { actPaint(b, 'idle'); if (after) after(); } }
  catch { actPaint(b, 'error'); }
}

/* ---- press: answered on pointer-down, held at least --t-press-min so a quick tap still shows it ---- */
document.addEventListener('pointerdown', e => {
  const el = e.target.closest('button, a, [role="radio"], .c-open'); if (!el) return;
  const t0 = performance.now(); el.dataset.pressed = t0; // the press's own stamp: an older press's timer leaves a newer one alone
  const up = () => { ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => el.removeEventListener(n, up));
    setTimeout(() => { if (el.dataset.pressed === String(t0)) delete el.dataset.pressed; }, Math.max(0, ms('--t-press-min') - (performance.now() - t0))); };
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => el.addEventListener(n, up));
});

/* ---- the blur budget, read from the page: every visible surface whose computed backdrop-filter is live ---- */
/* the caps: DESIGN.md Material owns these numbers (live layers per tier and width, the area cap, the one-surface cap);
   change them there first, then here.
   A surface that would break one is drawn static (html.cap-<key>), the lowest priority first: toast, popover, band or
   masthead, the modal lip last. Measured with every cap lifted, in one task, so nothing paints in between */
const CAP_AREA = 25, CAP_ONE = 15, CAP_KEYS = [['c-lip', 'lip'], ['c-band', 'band'], ['c-mast', 'mast'], ['c-pop', 'pop'], ['c-toast', 'toast']]; // in priority order
const capLayers = () => ({ full: wide.matches ? 3 : 2, lean: 1, solid: 0 })[S.glass] ?? 0;
function liveSurfaces(vw, vh) {
  return $$('.c-gl, .c-lip, .c-mast').map(el => {
    const cs = getComputedStyle(el), bf = cs.backdropFilter || cs.webkitBackdropFilter;
    if (!bf || bf === 'none' || cs.display === 'none' || cs.visibility === 'hidden' || el.closest('dialog:not([open])')) return null;
    const r = el.getBoundingClientRect(), w = Math.min(vw, r.right) - Math.max(0, r.left), ht = Math.min(vh, r.bottom) - Math.max(0, r.top);
    const key = CAP_KEYS.find(([c]) => el.classList.contains(c)); return w > 0 && ht > 0 && key ? { key: key[1], pri: CAP_KEYS.indexOf(key), pct: w * ht / (vw * vh) * 100 } : null;
  }).filter(Boolean);
}
function countBlur() {
  const vw = innerWidth, vh = innerHeight;
  root.classList.remove(...CAP_KEYS.map(k => 'cap-' + k[1])); if (short.matches) root.classList.add('cap-band');
  let live = liveSurfaces(vw, vh).filter(x => { if (x.pct <= CAP_ONE) return true; root.classList.add('cap-' + x.key); return false; });
  live.sort((a, b) => a.pri - b.pri);
  while (live.length > capLayers() || live.reduce((a, x) => a + x.pct, 0) > CAP_AREA) root.classList.add('cap-' + live.pop().key);
  const n = live.length, one = Math.max(0, ...live.map(x => x.pct)), pct = Math.round(live.reduce((a, x) => a + x.pct, 0) * 10) / 10;
  root.dataset.one = Math.round(one * 10) / 10;
  $('#readout').replaceChildren('Blurred layers: ', h('b', { text: String(n) }), ' · ' + pct + '% of the screen');
  root.dataset.layers = n; root.dataset.area = pct;
  blurHooks.forEach(f => f());
}
const blurHooks = []; // self-check (e) reads every count
let rcFrame = 0, rcTimers = [];
function recount() { // one count next frame, one mid-arrival, one after the longest arrival or exit
  cancelAnimationFrame(rcFrame); rcTimers.forEach(clearTimeout);
  rcFrame = requestAnimationFrame(countBlur);
  rcTimers = [ms('--t-fade') / 2, Math.max(ms('--t-sheet'), ms('--t-toast-in'), ms('--t-fade')) + ms('--t-fade')].map(d => setTimeout(countBlur, d));
}
addEventListener('resize', recount); addEventListener('scrollend', countBlur);
document.addEventListener('transitionend', e => { if (e.target.matches && e.target.matches('.c-gl, .c-lip, .c-shb, dialog')) countBlur(); }); // the readout matches the frame a move ends on
['(prefers-reduced-transparency: reduce)', '(prefers-contrast: more)', '(forced-colors: active)'].forEach(q => matchMedia(q).addEventListener('change', recount));

/* ---- priority (advisor §2): modal-open makes toast and menu static at once; held makes band and masthead static, in
   Full once the scrim has arrived and until it starts leaving, in Lean at once. pop-open (<1024) makes the toast static ---- */
let holdT = 0;
function holdOn() {
  root.classList.add('modal-open'); clearTimeout(holdT);
  const after = S.glass === 'full' ? (wide.matches ? ms('--t-fade') : ms('--t-sheet')) : 0;
  if (after) holdT = setTimeout(() => { root.classList.add('held'); countBlur(); }, after); else root.classList.add('held');
}
function holdLeaving() { if (S.glass === 'full') { clearTimeout(holdT); root.classList.remove('held'); } }
function holdOff() { clearTimeout(holdT); root.classList.remove('held', 'modal-open'); }

/* ---- toast: one at a time, replaced in place; --t-toast on screen; the clock waits while the tab is hidden ---- */
let toastT = 0, toastClr = 0, toastLeft = 0, toastAt = 0;
function toast(k, stay) {
  const el = $('#toastEl'); clearTimeout(toastT); clearTimeout(toastClr); el.classList.remove('in');
  requestAnimationFrame(() => { put(el, k).prepend(icon('check', true)); el.getBoundingClientRect(); el.classList.add('in'); toastLeft = ms('--t-toast'); toastAt = 0; if (!stay) arm(); recount(); });
}
function arm() { toastAt = performance.now(); toastT = setTimeout(hideToast, toastLeft); }
function hideToast() { const el = $('#toastEl'); el.classList.remove('in'); recount(); toastClr = setTimeout(() => { if (!el.classList.contains('in')) { el.replaceChildren(); countBlur(); } }, ms('--t-toast-out') + 20); }
document.addEventListener('visibilitychange', () => { if (!$('#toastEl').classList.contains('in') || !toastAt) return; if (document.hidden) { clearTimeout(toastT); toastLeft -= performance.now() - toastAt; } else arm(); });

/* ---- sheet (<1024) / dialog (>=1024): <dialog> (inert page, Esc, focus kept inside) with the glass lip ---- */
let sheetOpener = null, popOpener = null, sheetGen = 0, popGen = 0;
function expanded(el, v) { if (el && el.hasAttribute('aria-haspopup')) el.setAttribute('aria-expanded', String(v)); }
function closeBtn(fn) { const b = h('button', { class: 'c-q ic press', type: 'button' }, icon('close')); b.setAttribute('aria-label', t('close').s); b.onclick = fn; return b; }
function openSheet(title, body, from, titleLang) {
  const d = $('#sheetEl'); sheetGen++; delete d.dataset.closing; const was = sheetOpener; sheetOpener = from || document.activeElement; if (was && was !== sheetOpener) expanded(was, false);
  d.replaceChildren(h('div', { class: 'c-lip' }, h('h2', { id: 'sheetT', text: title, lang: titleLang, dir: titleLang ? P.dirOf(titleLang) : null }), closeBtn(() => closeSheet(true))), h('div', { class: 'c-shb' }, ...body));
  holdOn(); if (!d.open) d.showModal(); d.getBoundingClientRect(); d.classList.add('in'); expanded(sheetOpener, true);
  $$('.c-grp', d).forEach(g => seatTo(g, chosenOf(g), true)); recount();
}
async function closeSheet(restore) { // true once closed; false when already closing or reopened mid-close
  const d = $('#sheetEl'); if (!d.open || d.dataset.closing != null) return false;
  const gen = sheetGen; d.dataset.closing = ''; d.classList.remove('in'); holdLeaving(); recount();
  await wait(wide.matches ? ms('--t-fade-out') : ms('--t-sheet-out'));
  if (gen !== sheetGen) return false;
  const o = sheetOpener; delete d.dataset.closing; d.close(); holdOff(); expanded(o, false); if (restore && o && o.isConnected) o.focus(); recount(); return true;
}
$('#sheetEl').addEventListener('cancel', e => { e.preventDefault(); closeSheet(true); });
let downOnScrim = false;
$('#sheetEl').addEventListener('pointerdown', e => { downOnScrim = e.target === e.currentTarget; });
$('#sheetEl').addEventListener('click', e => { if (e.target === e.currentTarget && downOnScrim) closeSheet(); downOnScrim = false; });

/* ---- the anchored panel (>=600; a sheet below): non-modal, opens from its trigger, glass whole; one at a time ---- */
function openPop(title, body, from, { head = false, titleLang } = {}) {
  if (!anchored.matches) return openSheet(title, body, from, titleLang);
  const d = $('#popEl'); popGen++; delete d.dataset.closing; if (popOpener && popOpener !== from) expanded(popOpener, false); popOpener = from;
  d.replaceChildren(...[head ? h('div', { class: 'c-shh' }, h('h2', { id: 'popT', text: title, lang: titleLang, dir: titleLang ? P.dirOf(titleLang) : null }), closeBtn(() => closePop(true))) : null, ...body].filter(Boolean));
  if (head) { d.setAttribute('aria-labelledby', 'popT'); d.removeAttribute('aria-label'); } else { d.setAttribute('aria-label', title); d.removeAttribute('aria-labelledby'); }
  const r = from.getBoundingClientRect(), w = Math.min(ms('--sheet-anchor-w'), innerWidth - 24), rtl = root.dir === 'rtl', fixed = wide.matches && !!from.closest('.c-mast');
  const startFits = rtl ? r.right - w >= 12 : r.left + w <= innerWidth - 12;
  const x = Math.max(12, Math.min(innerWidth - w - 12, startFits ? (rtl ? r.right - w : r.left) : (rtl ? r.left : r.right - w)));
  d.style.position = fixed ? 'fixed' : 'absolute'; d.style.left = x + 'px'; d.style.top = (r.bottom + 8 + (fixed ? 0 : scrollY)) + 'px';
  d.style.setProperty('--org', Math.round(r.left + r.width / 2 - x) + 'px top'); // it grows out of its trigger
  d.classList.toggle('now', kbd); if (!wide.matches) root.classList.add('pop-open');
  if (!d.open) d.show(); d.getBoundingClientRect(); d.classList.add('in'); expanded(from, true);
  $$('.c-grp', d).forEach(g => seatTo(g, chosenOf(g), true)); recount();
  requestAnimationFrame(() => { const f = d.querySelector('[aria-current="page"], [aria-checked="true"].c-opt, .c-sw, .c-opt, button'); if (f && !d.dataset.pinned) f.focus(); });
}
async function closePop(restore) {
  const d = $('#popEl'); if (!d.open) return closeSheet(restore);
  if (d.dataset.closing != null) return false;
  const gen = popGen; d.dataset.closing = ''; d.classList.remove('in'); recount();
  await wait(d.classList.contains('now') ? 0 : ms('--t-fade-out'));
  if (gen !== popGen) return false;
  const o = popOpener; delete d.dataset.closing; d.close(); root.classList.remove('pop-open'); expanded(o, false); if (restore && o && o.isConnected) o.focus(); recount(); return true;
}
const popOpenFor = el => $('#popEl').open && $('#popEl').dataset.closing == null && popOpener === el;
const popLive = () => $('#popEl').open && $('#popEl').dataset.closing == null && !$('#popEl').dataset.pinned;
document.addEventListener('keydown', e => { if (e.key === 'Escape' && popLive() && !$('#sheetEl').open) { e.preventDefault(); closePop(true); } });
const TABBABLE = 'a[href], button:not([disabled]), input, select, summary, [tabindex]:not([tabindex="-1"])';
$('#popEl').addEventListener('keydown', e => { // in the tab order it sits right after its opener, though it is last in the DOM
  if (e.key !== 'Tab' || !popOpener) return;
  const d = $('#popEl'), own = $$(TABBABLE, d).filter(x => x.offsetParent), edge = e.shiftKey ? own[0] : own[own.length - 1];
  if (own.length && document.activeElement !== edge) return;
  e.preventDefault(); const o = popOpener, page = $$(TABBABLE).filter(x => x.offsetParent && !d.contains(x)), next = e.shiftKey ? o : page[page.indexOf(o) + 1];
  closePop(false); (next || o).focus();
});
$('#popEl').addEventListener('focusout', e => { const d = $('#popEl'); if (popLive() && e.relatedTarget && !d.contains(e.relatedTarget) && e.relatedTarget !== popOpener) closePop(false); });
document.addEventListener('pointerdown', e => { const d = $('#popEl'); if (d.open && !d.dataset.pinned && !d.contains(e.target) && !(popOpener && popOpener.contains(e.target))) closePop(); });

/* ---- the band: under 1024 the lens bar and the five share one plate; from 1024 the masthead takes them ---- */
function dock() { const nav = $('#dests'), bar = $('#bar'); if (wide.matches) { $('.c-slot-d').append(nav); $('.c-slot-b').append(bar); } else $('#band').append(bar, nav); requestAnimationFrame(replaceAll); recount(); }
wide.addEventListener('change', dock);
const bandH = () => { root.style.setProperty('--band-h', (short.matches ? 0 : $('#band').offsetHeight) + 'px'); recount(); }; // a static band takes no room at the foot
new ResizeObserver(bandH).observe($('#band')); short.addEventListener('change', bandH);

/* ---- destinations: the seat travels at once, busy while the next page loads, done prints it ---- */
$('#dests').addEventListener('click', e => { const a = e.target.closest('.c-dest'); if (!a) return; e.preventDefault(); go(a.dataset.d); });
async function go(id, viaMenu) {
  if (id === S.dest) return;
  const nav = $('#dests'), s = seatOf(nav.firstElementChild);
  S.dest = id; $$('.c-dest', nav).forEach(a => a.toggleAttribute('aria-current', false)); const a = $(`.c-dest[data-d="${id}"]`, nav); a.setAttribute('aria-current', 'page'); fitDests();
  if (id === 'following') S.moved = 0; // Following, once opened, has nothing new: the count goes when its page has printed
  seatTo(nav, a, viaMenu); busy(s, true); nav.setAttribute('aria-busy', 'true');
  await wait(NET_MS); // the next page loads; navigation's own failure is the page's (states.md: J)
  if (S.dest !== id) return;
  nav.removeAttribute('aria-busy'); done(s); printDest(); paintMoved();
}
/* navigation.md: the number in the text voice, never capped, beside the word; Following (or Menu, when Following is
   behind it) is named "Following, {k} stories moved" and the visible number is hidden from the name */
function paintMoved() {
  const fol = $('#dests .c-dest[data-d="following"]'), onMenu = fol.hidden, k = S.moved, name = t('followingMoved', { k }).s;
  [[fol, !onMenu, t('navFollowing').s], [$('#menuBtn'), onMenu, t('menu').s]].forEach(([el, show, word]) => {
    const n = $('.c-n', el), was = n.textContent; n.textContent = show && k ? P.count(k) : '';
    if (n.textContent && n.textContent !== was) { n.classList.remove('c-print'); n.getBoundingClientRect(); n.classList.add('c-print'); }
    if (show && k) el.setAttribute('aria-label', el === fol ? name : word + ', ' + name); else el.removeAttribute('aria-label');
  });
}
function printDest() { const p = $('#dest-panel'); p.dataset.t = DEST_T[S.dest]; put(p, p.dataset.t); p.classList.remove('c-print'); p.getBoundingClientRect(); p.classList.add('c-print'); }

/* ---- the compact form, by fit (README decision 1): where the segments do not fit the bar (200% text, a long script),
   one control the bar's full width, the chosen lens's shape and name, a chevron; it opens the sheet of lenses ---- */
function fitBar() {
  const bar = $('#bar'), tr = $('#bar .c-track');
  delete bar.dataset.compact; if (tr.scrollWidth > tr.clientWidth + 1) bar.dataset.compact = '';
  paintOne(); fitDests(); replaceAll(); recount(); // re-seat: the segments moved
}
/* navigation.md: a destination that does not fit moves behind Menu (whose sheet holds all five); the current one stays,
   and any that fits is shown, so a short word later in the row is not hidden behind a long one */
function fitDests() {
  const nav = $('#dests'), ds = $$('.c-dest', nav); ds.forEach(d => { d.hidden = false; });
  const tight = () => nav.scrollWidth > nav.clientWidth + 1 || ds.some(d => !d.hidden && d.scrollWidth > d.clientWidth + 1); // a word wider than its slot counts
  for (let i = ds.length - 1; i >= 0 && tight(); i--) if (!ds[i].hasAttribute('aria-current')) ds[i].hidden = true;
  ds.filter(d => d.hidden).forEach(d => { d.hidden = false; if (tight()) d.hidden = true; });
  paintMoved();
}
new ResizeObserver(() => requestAnimationFrame(fitBar)).observe($('#bar'));
function paintOne() { $$('.c-lk1').forEach(b => { const l = LENSES.find(x => x[0] === S.lens); b.querySelector('.c-lk1-l').replaceChildren(...[pane(l[0]), h('span', { text: l[1] })].filter(Boolean)); b.dataset.lens = l[0]; b.setAttribute('aria-label', t('lens').s + ': ' + l[1]); }); }
function lensSheet(from) {
  openSheet(t('lens').s, [choiceRowsAt(LENSES.map(l => [l[0], l[1]]), t('lens').s, S.lens, v => { chooseLens(v, from.id === 'lensOne' ? '#err-lens1' : '#err-lens'); })], from);
}
function choiceRowsAt(items, label, chosen, pick) { const g = choiceRows(items, label, chosen, pick); $$('.c-opt', g).forEach(b => { b.lang = 'en'; b.dir = 'ltr'; }); return g; }
document.addEventListener('click', e => { const b = e.target.closest('.c-lk1'); if (b) lensSheet(b); });

/* ---- the lens bar: one radio group, one Tab stop, arrows move and choose (instant); a choice is busy in the drop ---- */
let lensReq = 0, lensOk = S.lens; // the newest request owns the bar; a failure goes back to the last lens that saved
function setLens(sl) { const tr = $('#bar .c-track'); S.lens = sl; $('#bar').dataset.lens = sl; $$('.c-lk', tr).forEach(b => { const on = b.dataset.l === sl; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }); seatTo(tr, $(`.c-lk[data-l="${sl}"]`, tr)); paintOne(); }
async function chooseLens(slug, errAt = '#err-lens') { // errAt: the line beside the control the choice came from
  const tr = $('#bar .c-track'); if (slug === S.lens) return; const req = ++lensReq;
  setLens(slug); const s = seatOf(tr.firstElementChild), ones = $$('.c-lk1'); busy(s, true); tr.setAttribute('aria-busy', 'true'); $$('#err-lens, #err-lens1').forEach(e => { e.textContent = ''; });
  ones.forEach(b => { b.setAttribute('aria-busy', 'true'); busy(seatOf(b), true); });
  const settle = () => ones.forEach(b => b.removeAttribute('aria-busy'));
  try { await net(); lensOk = slug; if (req !== lensReq) return; tr.removeAttribute('aria-busy'); settle(); done(s); ones.forEach(b => done(seatOf(b))); scope(); }
  catch { if (req !== lensReq) return; tr.removeAttribute('aria-busy'); settle(); busy(s, false); ones.forEach(b => busy(seatOf(b), false)); setLens(lensOk); alertLine($(errAt), 'notSaved'); }
}
$('#bar').addEventListener('click', e => { const b = e.target.closest('.c-lk'); if (b) chooseLens(b.dataset.l); });
function arrowStep(e, n, i) { // arrows in reading order (mirrored right to left), Home, End; returns the new index or null
  const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }; let d = keys[e.key];
  if (d == null && e.key !== 'Home' && e.key !== 'End') return null;
  e.preventDefault(); if (root.dir === 'rtl' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) d = -d;
  return e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : (i + d + n) % n;
}
$('#bar').addEventListener('keydown', e => {
  const n = arrowStep(e, LENSES.length, LENSES.findIndex(l => l[0] === S.lens)); if (n == null) return;
  chooseLens(LENSES[n][0]); $(`.c-lk[data-l="${LENSES[n][0]}"]`).focus();
});
function scope() {
  const el = $('#scope'), l = LENSES.find(x => x[0] === S.lens);
  el.classList.add('swap'); el.dataset.lens = l[0];
  el.replaceChildren(...[pane(l[0]), h('bdi', { lang: 'en', dir: 'ltr' }, h('b', { text: l[1] }), ' · ' + l[2])].filter(Boolean));
  requestAnimationFrame(() => el.classList.remove('swap'));
}

/* ---- chips: filter the rows below; done = the count, said politely; "{n} more" opens choice rows ---- */
function renderChips() {
  const chips = $('#chips'), chip = (v, label) => { const b = h('button', { class: 'c-chip press', type: 'button', 'data-v': v, 'aria-pressed': String(S.subj === v), text: label }); b.onclick = () => pickSubj(v); return b; };
  const rest = SUBJ.slice(SHOWN).filter(s => s !== S.extra);
  const more = h('button', { class: 'c-chip more press', type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' }, h('span', { text: t('more', { n: rest.length }).s }), icon('chevron', true));
  more.onclick = () => popOpenFor(more) ? closePop() : moreSheet(rest, more);
  chips.replaceChildren(chip('all', t('all').s), ...SUBJ.slice(0, SHOWN).map(s => chip(s, t('subject_' + s).s)), ...(S.extra ? [chip(S.extra, t('subject_' + S.extra).s)] : []), more, h('span', { class: 'c-seat' }));
  requestAnimationFrame(() => seatTo(chips, chosenOf(chips), true));
}
function pickSubj(v, fromSheet) {
  if (v === S.subj && !fromSheet) return;
  if (!SUBJ.slice(0, SHOWN).includes(v) && v !== 'all') S.extra = v;
  const chips = $('#chips'), prev = chosenOf(chips); S.subj = v;
  if (fromSheet) renderChips();
  else { $$('.c-chip', chips).forEach(c => c.setAttribute('aria-pressed', String(c.dataset.v === v))); seatTo(chips, chosenOf(chips) || prev); }
  renderRows(); sayCount();
}
function sayCount() { const n = ED.filter(r => S.subj === 'all' || r.sector === S.subj).length; $('#count').textContent = ''; requestAnimationFrame(() => put($('#count'), 'editionLine', { n, time: timeOf(DATA.pulledAt) })); }
function choiceRows(items, label, chosen, pick) { // a radio group of rows; the seat travels to the row, then the panel closes and the choice runs
  const opts = h('div', { class: 'c-opts c-grp', role: 'radiogroup', 'aria-label': label });
  items.forEach(([v, text]) => { const b = h('button', { class: 'c-opt press', role: 'radio', type: 'button', 'aria-checked': String(chosen === v) }, h('span', { text }), h('span', { class: 'ck' }, icon('check')));
    b.onclick = async () => { if (opts.dataset.chosen != null) return; opts.dataset.chosen = ''; $$('.c-opt', opts).forEach(o => o.setAttribute('aria-checked', String(o === b))); seatTo(opts, b); await wait(ms('--t-seat')); if (await closePop()) pick(v); };
    opts.append(b); });
  opts.append(seatEl()); return opts;
}
function moreSheet(rest, from) {
  openPop(t('filter').s, [choiceRows(rest.map(s => [s, t('subject_' + s).s]), t('subjects').s, S.subj, s => { pickSubj(s, true); $('#chips .c-chip.more').focus(); })], from);
}

/* ---- tabs (new in D): text and one travelling seat; arrows move and choose; done = the panel prints ---- */
function tabPanel() {
  const tab = $('#tablist [aria-selected="true"]'), p = $('#tabpanel'), k = tab.dataset.tab;
  p.setAttribute('aria-labelledby', tab.id);
  const body = k === 'summary' ? t('summaryNote', { k: LEAD.outletHeadlines.length }).s
    : k === 'unfolded' ? t('began').s + ' ' + P.day(LEAD.firstPublishedAt, S.script) + ' · ' + t('latest').s + ' ' + timeOf(LEAD.latestPublishedAt)
    : t('outletsOfN', { k: LEAD.outlets, N: DATA.monitoredOutlets }).s;
  p.replaceChildren(h('p', { class: 'c-st', text: body })); p.classList.remove('c-print'); p.getBoundingClientRect(); p.classList.add('c-print');
}
function chooseTab(b) { if (b.getAttribute('aria-selected') === 'true') return; $$('#tablist .c-tab').forEach(x => { const on = x === b; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; }); seatTo($('#tablist'), b); tabPanel(); }
$('#tablist').addEventListener('click', e => { const b = e.target.closest('.c-tab'); if (b) chooseTab(b); });
$('#tablist').addEventListener('keydown', e => {
  const tabs = $$('#tablist .c-tab'), n = arrowStep(e, tabs.length, tabs.findIndex(x => x.getAttribute('aria-selected') === 'true')); if (n == null) return;
  chooseTab(tabs[n]); tabs[n].focus();
});

/* ---- story rows: no surface; the outlet's own headline in the interface's script when one was printed ---- */
function storyRow(item, i) {
  const hd = P.headline(item, S.script), read = S.read.has(item.id);
  const open = h('button', { class: 'c-open', type: 'button' }, h('span', { class: 'c-ht', text: hd.text, lang: hd.lang, dir: hd.dir }));
  const cnt = t('outletsLanguages', { k: item.outlets, l: item.languages.length }).s;
  const cov = i === 0 ? h('button', { class: 'c-q t press', type: 'button', text: cnt, 'aria-haspopup': 'dialog', 'aria-expanded': 'false' }) : h('span', { text: cnt });
  if (i === 0) cov.onclick = () => whoSheet(cov);
  const mark = h('span', { class: 'c-readmark', hidden: !read }, icon('check', true), h('span', { k: ['read'] }));
  const art = h('article', { class: 'c-row' + (read ? ' is-read' : '') }, h('h3', {}, open), hd.state === 'asPrinted' ? h('p', { class: 'c-who', text: hd.line }) : h('p', { class: 'c-who', text: hd.outlet, lang: 'en', dir: 'ltr' }),
    h('div', { class: 'c-meta' }, cov, h('time', { class: 'mono', datetime: item.latestPublishedAt, text: timeOf(item.latestPublishedAt) }), mark));
  open.onclick = () => markRead(art, item.id);
  return art;
}
function markRead(art, id) { S.read.add(id); art.classList.add('is-read'); $('.c-readmark', art).hidden = false; }
function renderRows() { $('#rows').replaceChildren(...ED.filter(r => S.subj === 'all' || r.sector === S.subj).map(r => storyRow(r, ED.indexOf(r)))); }
function whoBody() {
  return [h('p', { class: 'c-sub', k: ['outletsOfN', { k: LEAD.outlets, N: DATA.monitoredOutlets }] }), ...LEAD.outletHeadlines.map(o => h('div', { class: 'c-rep' },
    h('div', { class: 'o' }, h('span', { text: o.outlet, lang: 'en', dir: 'ltr' }), h('span', { class: 'c-st', text: langName(o.lang), lang: o.lang }), h('span', { class: 'mono', text: timeOf(o.publishedAt) })),
    h('p', { class: 'c-h', text: o.title, lang: o.lang, dir: P.dirOf(o.lang) })))];
}
const whoLoading = () => [h('p', { class: 'vh', role: 'status', k: ['loading'] }), skelRows(3)];
function whoError() { // empty-and-error.md: one line that it could not load, Try again, nothing from the failed load
  const again = h('button', { class: 'c-btn out press', type: 'button', k: ['tryAgain'] });
  again.onclick = () => whoLoad($('#sheetEl .c-shb'));
  return [say(h('p', { class: 'c-err', role: 'alert' }), 'whoError'), h('p', {}, again)];
}
async function whoLoad(shb) {
  shb.replaceChildren(...whoLoading());
  try { await net(); if (shb.isConnected) shb.replaceChildren(...whoBody()); }
  catch { if (!shb.isConnected) return; shb.replaceChildren(...whoError()); $('.c-btn', shb).focus(); }
}
function whoSheet(from) { openSheet(t('whoReported').s, whoLoading(), from); whoLoad($('#sheetEl .c-shb')); }
$('#whoBtn').onclick = () => whoSheet($('#whoBtn'));

/* ---- Follow: off → Following… → Following (+ toast) → its panel → Unfollow → Unfollowing… → Follow (+ toast) ---- */
const storyName = () => P.headline(LEAD, S.script).text;
function paintFollow(st) {
  const b = $('#followBtn'); $$('.c-lbl > span', b).forEach(x => x.classList.toggle('cur', x.dataset.s === st));
  const s = seatOf(b), isBusy = st.startsWith('busy');
  s.classList.toggle('on', st !== 'off'); busy(s, isBusy);
  if (isBusy) b.setAttribute('aria-busy', 'true'); else b.removeAttribute('aria-busy'); b.setAttribute('aria-disabled', String(isBusy));
  b.setAttribute('aria-label', t(st === 'on' || st === 'busyOff' ? 'followingState' : 'follow').s + ': ' + storyName()); // the visible word first, then the story
  if (st === 'on') { b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-expanded', String(popOpenFor(b) || (sheetOpener === b && $('#sheetEl').open))); }
  else { b.removeAttribute('aria-haspopup'); b.removeAttribute('aria-expanded'); }
  b.dataset.st = st;
}
$('#followBtn').onclick = async () => {
  const b = $('#followBtn'), st = b.dataset.st; if (st.startsWith('busy')) return; // a second press while busy is ignored
  if (st === 'on') { popOpenFor(b) ? closePop() : followPanel(b); return; }
  $('#err-follow').textContent = ''; paintFollow('busyOn');
  try { await net(); S.followed = true; paintFollow('on'); done(seatOf(b)); toast('followingState'); }
  catch { paintFollow('off'); alertLine($('#err-follow'), 'notSaved'); }
};
async function unfollow() {
  if (!await closePop(true)) return; paintFollow('busyOff');
  try { await net(); S.followed = false; paintFollow('off'); toast('unfollowed'); }
  catch { paintFollow('on'); done(seatOf($('#followBtn'))); alertLine($('#err-follow'), 'notSaved'); }
}
function followPanel(b) {
  const un = h('button', { class: 'c-btn out press', type: 'button' }, h('span', { k: ['unfollow'] })); un.onclick = unfollow;
  openPop(storyName(), [h('div', { class: 'c-fp' }, switchRow('alerts', 'tStory'), un)], b, { head: true, titleLang: P.headline(LEAD, S.script).lang });
}

/* ---- switches: optimistic; the knob (a seat) moves at once and its ring fills while the save is out ---- */
function switchRow(key, labelKey) {
  const id = 'sw-' + key, b = h('button', { class: 'c-sw', role: 'switch', type: 'button', 'data-key': key, 'aria-checked': String(S[key] === true), 'aria-labelledby': id + '-l', 'aria-describedby': id + '-e' },
    h('span', { class: 'c-trk', 'aria-hidden': 'true' }, h('span', { class: 'w on', text: 'On', lang: 'en' }), h('span', { class: 'w off', text: 'Off', lang: 'en' }), seatEl()));
  wireSwitch(b);
  return h('div', { class: 'c-swrow' }, h('span', {}, h('span', { id: id + '-l', k: [labelKey] }), ' ', h('span', { class: 'c-st', 'aria-live': 'polite' })), b, h('p', { class: 'c-err', role: 'alert', id: id + '-e' }));
}
function wireSwitch(b) {
  const row = b.closest('.c-swrow') || b.parentElement;
  b.onclick = async () => {
    if (b.getAttribute('aria-disabled') === 'true') return;
    const was = b.getAttribute('aria-checked') === 'true', s = seatOf(b), st = $('.c-st', row), err = $('#' + b.getAttribute('aria-describedby'));
    err.textContent = ''; b.setAttribute('aria-checked', String(!was)); b.setAttribute('aria-disabled', 'true'); b.setAttribute('aria-busy', 'true'); busy(s, true); put(st, 'saving');
    try { await net(); S[b.dataset.key] = !was; done(s); st.textContent = ''; }
    catch { busy(s, false); b.setAttribute('aria-checked', String(was)); st.textContent = ''; alertLine(err, 'notSaved'); }
    b.removeAttribute('aria-disabled'); b.removeAttribute('aria-busy');
  };
}
$$('main .c-sw').forEach(b => { S[b.dataset.key] = b.getAttribute('aria-checked') === 'true'; wireSwitch(b); });

/* ---- the text field (search): Enter submits; busy runs round the field's own edge; results, empty or the error ---- */
const qIn = $('#q'), qClr = $('#q-clear'), qHelp = $('#q-h'), qOut = $('#q-out'), qForm = $('#searchForm');
qIn.oninput = () => { qClr.hidden = !qIn.value; };
qClr.onclick = () => { qIn.value = ''; qClr.hidden = true; qOut.replaceChildren(); qHelp.textContent = ''; qIn.focus(); };
/* the skeleton (skeleton.md): rows of three .skel blocks, the region aria-busy, nothing inside announced */
function skelRows(n) { return h('div', { class: 'c-skel', 'aria-busy': 'true', 'aria-hidden': 'true' }, ...Array.from({ length: n }, () => h('span', {}, h('i', { class: 'skel' }), h('i', { class: 'skel' }), h('i', { class: 'skel' })))); }
function simpleRow(x) { return h('article', { class: 'c-row' }, h('h3', {}, h('button', { class: 'c-open', type: 'button' }, h('span', { class: 'c-ht', text: x.text, lang: x.lang, dir: P.dirOf(x.lang) }))), h('div', { class: 'c-meta' }, h('span', { text: x.meta }))); }
function searchHits(q) {
  const ql = q.toLocaleLowerCase();
  return [...ED.filter(r => r.outletHeadlines.some(o => o.title.toLocaleLowerCase().includes(ql))).map(r => { const hd = P.headline(r, S.script); return { text: hd.text, lang: hd.lang, meta: t('outletsLanguages', { k: r.outlets, l: r.languages.length }).s }; }),
    ...DATA.stories.filter(s => s.label.toLocaleLowerCase().includes(ql)).map(s => ({ text: s.label, lang: 'en', meta: t('developments', { d: s.developments }).s }))];
}
function searchFailed() {
  const again = h('button', { class: 'c-btn out press', type: 'button', k: ['tryAgain'] }); again.onclick = () => qForm.requestSubmit();
  qHelp.textContent = ''; qOut.replaceChildren(say(h('p', { class: 'c-err', role: 'alert' }), 'searchError'), again);
}
qForm.onsubmit = async e => {
  e.preventDefault(); const q = qIn.value.trim(); if (!q || qForm.getAttribute('aria-busy')) return;
  const s = seatOf($('.c-fld', qForm)); qForm.setAttribute('aria-busy', 'true'); qIn.readOnly = true; busy(s, true); put(qHelp, 'loading'); qOut.replaceChildren(skelRows(3));
  try { await net(); done(s); const hits = searchHits(q); qHelp.textContent = hits.length ? '' : t('searchEmpty', { q }).s; qOut.replaceChildren(...hits.map(simpleRow)); }
  catch { busy(s, false); searchFailed(); }
  qForm.removeAttribute('aria-busy'); qIn.readOnly = false;
};

/* ---- the main button (Save): validate on submit, then live; busy in place; done says where the mail goes ---- */
const emIn = $('#em'), emHelp = $('#em-h'), save = $('#saveBtn');
let emTried = false;
function emCheck() { const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emIn.value.trim()); emIn.setAttribute('aria-invalid', String(!ok)); emHelp.setAttribute('role', ok ? 'status' : 'alert'); ok ? (emHelp.textContent = '') : say(emHelp, 'emailBad'); return ok; }
emIn.oninput = () => { if (emTried) emCheck(); };
function saveBusy(on) { const [l0, l1] = $$('.c-lbl > span', save); l0.classList.toggle('cur', !on); l1.classList.toggle('cur', on); save.toggleAttribute('aria-busy', on); if (on) save.setAttribute('aria-disabled', 'true'); else save.removeAttribute('aria-disabled'); emIn.readOnly = on; busy(seatOf(save), on); }
$('#emailForm').onsubmit = async e => {
  e.preventDefault(); if (save.getAttribute('aria-disabled') === 'true') return; emTried = true; if (!emCheck()) { emIn.focus(); return; }
  saveBusy(true);
  try { await net(); saveBusy(false); done(seatOf(save)); emHelp.setAttribute('role', 'status'); put(emHelp, 'comeTo', { address: emIn.value.trim() }); }
  catch { saveBusy(false); emHelp.setAttribute('role', 'alert'); say(emHelp, 'notSaved'); }
};

/* ---- Share (outlined): done = the outline becomes the lit rim and the label holds "Link copied" for --t-hold ---- */
async function copyLink() { await navigator.clipboard.writeText(location.href.split('?')[0]); }
function shareDone(on) { const b = $('#shareBtn'), [rest, ok] = $$('.c-lbl > span', b); rest.classList.toggle('cur', !on); ok.classList.toggle('cur', on); seatOf(b).classList.toggle('on', on); }
$('#shareBtn').onclick = async () => {
  const b = $('#shareBtn'); if (b.getAttribute('aria-disabled') === 'true') return;
  b.setAttribute('aria-disabled', 'true'); $('#err-share').textContent = '';
  try { await copyLink(); shareDone(true); announce('linkCopied'); done(seatOf(b)); await wait(ms('--t-hold')); shareDone(false); }
  catch { alertLine($('#err-share'), 'copyFailed'); } // a blocked or missing clipboard says so; never a false "copied"
  b.removeAttribute('aria-disabled');
};
$('#iconBtn').onclick = async () => { $('#err-icon').textContent = ''; try { await copyLink(); toast('linkCopied'); } catch { alertLine($('#err-icon'), 'copyFailed'); } };

/* ---- Menu: a sheet under 600, an anchored glass panel from 600; its rows are the destinations and the footer's pages ---- */
function openMenu(btn) {
  if (popOpenFor(btn)) { closePop(); return; }
  const opts = h('div', { class: 'c-opts c-grp' });
  DESTS.forEach(id => { const a = h('a', { class: 'c-opt press', href: '#dest-panel', 'aria-current': S.dest === id ? 'page' : null }, icon(id), h('span', { k: [DEST_T[id]] }), h('span', { class: 'ck' }, icon('check')));
    a.onclick = async e => { e.preventDefault(); if (opts.dataset.chosen != null) return; opts.dataset.chosen = ''; $$('.c-opt', opts).forEach(o => o.toggleAttribute('aria-current', false)); a.setAttribute('aria-current', 'page'); seatTo(opts, a); await wait(ms('--t-seat')); if (await closePop()) go(id, true); };
    opts.append(a); });
  opts.append(seatEl());
  const foot = h('p', { class: 'c-sub c-foot' }, ...['help', 'corrections', 'sources', 'grievance'].flatMap((k, i) => [i ? ' · ' : null, h('span', { k: [k] })]).filter(Boolean)); // pages, not controls: no target exists here
  openPop(t('menu').s, [opts, foot], btn);
}
$('#menuBtn').onclick = () => openMenu($('#menuBtn'));
$('#menuBtn2').onclick = () => openMenu($('#menuBtn2'));

/* ---- the strip: theme, script, tier, what is under the glass, reduced motion, fail-next; the address keeps the allowlist ---- */
function setState(k, v) { S[k] = v; if (k === 'glass') glassPicked = true; apply(); }
function setFail(v) { S.fail = v; $('.c-sw[data-k="fail"]').setAttribute('aria-checked', String(v)); }
function query(extra) {
  const u = new URLSearchParams(), D = { theme: 'dark', under: 'rows', script: 'en', motion: 'full' };
  for (const k in D) if (S[k] !== D[k]) u.set(k, S[k]);
  if (glassPicked) u.set('glass', S.glass);
  if (extra) u.set('pin', extra); else if (pinValid()) u.set('pin', Q.pin);
  return '?' + u;
}
function pinLinks() { // under each heading: one link per state it draws, to its static form
  ELEMENTS.map(id => document.getElementById(id)).filter(Boolean).forEach(sec => {
    const list = sec.querySelector(':scope > .c-pins') || sec.appendChild(h('p', { class: 'c-pins', lang: 'en', dir: 'ltr' }));
    list.replaceChildren(h('span', { text: 'Pin:' }), ...drawn(sec.id).map(st => h('a', { href: query(sec.id + ':' + st), 'data-state': st, 'aria-current': Q.pin === sec.id + ':' + st ? 'true' : null, text: st })));
    const js = sec.querySelector(':scope > .c-js') || list.insertAdjacentElement('afterend', h('p', { class: 'c-js', lang: 'en', dir: 'ltr' }));
    const r = TABLE[sec.id], pair = r.arrive === r.leave, why = STATES.filter(st => !drawn(sec.id).includes(st) && !(pair && st === 'leave')); // arrive and leave share one line when one reason covers both
    js.replaceChildren(h('span', { text: 'Not drawn, and why:' }), ...why.map(st => h('span', {}, h('b', { text: pair && st === 'arrive' ? 'arrive, leave' : st }), ' ' + r[st].slice(3))));
  });
}
function apply() {
  root.dataset.theme = S.theme; root.dataset.glass = S.glass; root.dataset.under = S.under; root.dataset.motion = S.motion;
  root.lang = S.script; root.dir = S.script === 'ur' ? 'rtl' : 'ltr';
  $$('.c-ctrls .c-grp').forEach(g => $$('button', g).forEach(b => b.setAttribute('aria-pressed', String(S[g.dataset.k] === b.dataset.v))));
  $('.c-sw[data-k="motion"]').setAttribute('aria-checked', String(S.motion === 'reduce'));
  try { history.replaceState(null, '', query()); } catch { /* a file:// or webview refusal: the page still renders */ }
  paintText(); renderChips(); renderRows(); scope(); tabPanel(); paintFollow($('#followBtn').dataset.st); applyHooks.forEach(f => f()); pinLinks(); fitBar();
  $('#follow-story').textContent = storyName(); $('#follow-story').lang = P.headline(LEAD, S.script).lang;
  document.fonts.ready.then(() => requestAnimationFrame(replaceAll)); requestAnimationFrame(replaceAll); recount();
}
$('.c-ctrls').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.v) { setState(b.closest('.c-grp').dataset.k, b.dataset.v); return; }
  if (b.dataset.k === 'motion') setState('motion', S.motion === 'reduce' ? 'full' : 'reduce');
  if (b.dataset.k === 'fail') setFail(!S.fail);
});

/* ---- the frame probe (advisor §2): during the first second of the first real scroll, a median frame above 24 ms steps
   the tier down ONE (full → lean → solid) and stores it; never up in a session, never on an Apple device, not when the
   address chose the tier ---- */
function probe() {
  if (prismGate.isApple(navigator.userAgent) || Q.glass || S.glass === 'solid') return;
  try { if (sessionStorage.getItem('prism.probe')) return; } catch { /* storage blocked: probe this load */ }
  let armed = false; const arm = () => { armed = true; };
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(n => addEventListener(n, arm, { capture: true, passive: true }));
  addEventListener('scroll', function onScroll() {
    if (!armed) return; // a programmatic scroll (focus, a jump) is not a reader scrolling
    removeEventListener('scroll', onScroll);
    try { sessionStorage.setItem('prism.probe', '1'); } catch { /* the probe still runs once on this page */ }
    const gaps = []; let last = performance.now(); const end = last + PROBE_MS;
    requestAnimationFrame(function tick(now) { gaps.push(now - last); last = now; if (now < end) requestAnimationFrame(tick); else judge(gaps); });
  }, { passive: true });
}
function judge(gaps) {
  const sorted = [...gaps].sort((a, b) => a - b), median = sorted[Math.floor(sorted.length / 2)];
  const next = { full: 'lean', lean: 'solid' }[S.glass];
  if (!(median > PROBE_FRAME_MS) || !next) return;
  try { localStorage.setItem('prism.glass', next); } catch { /* storage blocked: the step holds for this page only */ }
  S.glass = next; apply();
}

/* ---- ?pin=<element>:<state>: draws that state statically on the element's control (data-pin in its block, or data-for);
   hover, press and focus are a class; the rest reuse the painters above and freeze their group. Real input still works ---- */
const freeze = el => (el.closest('.c-grp') || el).classList.add('is-pinned');
function choose(el) {
  const g = el.parentElement;
  if (el.matches('.c-dest, .c-opt[href], .c-lnk')) { $$('[aria-current]', g).forEach(x => x.removeAttribute('aria-current')); el.setAttribute('aria-current', 'page'); }
  else if (el.matches('[role="switch"]')) el.setAttribute('aria-checked', 'true');
  else { const attr = el.matches('[role="tab"]') ? 'aria-selected' : el.matches('[role="radio"]') ? 'aria-checked' : 'aria-pressed'; $$(`:scope > [${attr}]`, g).forEach(x => x.setAttribute(attr, String(x === el))); }
  if (el.matches('.c-lk')) $('#bar').dataset.lens = el.dataset.l;
  seatTo(g, el, true);
}
function errOf(el, sec) { return document.getElementById(el.getAttribute('aria-describedby') || '') || sec.querySelector('.c-err, .c-help'); }
const PIN = {
  hover() {}, pressed() {}, focus() {}, // the is-* class alone draws them
  disabled: el => { freeze(el); disable(el, true); },
  selected: el => { freeze(el); choose(el); },
  busy: el => { freeze(el); el.setAttribute('aria-busy', 'true'); busy(seatOf(el), true); },
  done: el => { freeze(el); seatOf(el).setAttribute('data-done', ''); },
  error: (el, sec) => say(errOf(el, sec), el.dataset.errK || 'notSaved')
};
async function freezeMid(el) { // a surface's arrival or leave, held at half its duration (reduced motion: nothing runs, the end state shows)
  await frame(); await frame();
  document.getAnimations().filter(a => a.effect && el.contains(a.effect.target)).forEach(a => { const tm = a.effect.getComputedTiming(); a.currentTime = (tm.delay || 0) + tm.duration / 2; a.pause(); });
  recount();
}
function surfacePin(open, getEl, leave) { // arrive: open, then hold mid-flight. leave: open at once, start the leave, hold mid-flight
  return async () => {
    const el = getEl(); el.dataset.pinned = '1'; if (leave) el.classList.add('is-pinned');
    open(); await frame();
    if (leave) { el.getBoundingClientRect(); el.classList.remove('is-pinned'); el.getBoundingClientRect(); el.classList.remove('in'); if (el === $('#sheetEl')) holdLeaving(); }
    freezeMid(el);
  };
}
const sheetPins = { arrive: surfacePin(() => whoSheet($('#whoBtn')), () => $('#sheetEl')), leave: surfacePin(() => whoSheet($('#whoBtn')), () => $('#sheetEl'), true) };
const panelEl = () => $(anchored.matches ? '#popEl' : '#sheetEl');
const openFollowPanel = () => { paintFollow('on'); followPanel($('#followBtn')); };
const menuRow = fn => async () => { kbd = true; $('#popEl').dataset.pinned = '1'; openMenu($('#menuBtn')); await frame(); const el = $$('.c-opt', panelEl())[1]; el.classList.add('is-' + Q.pin.split(':')[1]); fn(el); };
const PIN_EL = {
  'outlined-button': { done: () => { freeze($('#shareBtn')); shareDone(true); seatOf($('#shareBtn')).setAttribute('data-done', ''); }, error: () => put($('#err-share'), 'copyFailed') },
  'quiet-icon-control': { selected: el => el.setAttribute('aria-expanded', 'true') },
  'icon-button': { done: () => toast('linkCopied', true) },
  follow: { selected: () => paintFollow('on'), busy: el => { freeze(el); paintFollow('busyOn'); }, done: el => { freeze(el); paintFollow('on'); seatOf(el).setAttribute('data-done', ''); } },
  chip: { done: el => { freeze(el); choose(el); S.subj = el.dataset.v; renderRows(); sayCount(); } },
  tabs: { done: el => { freeze(el); chooseTab(el); } },
  'destination-phone': { busy: el => { freeze(el); choose(el); busy(seatOf(el), true); $('#dests').setAttribute('aria-busy', 'true'); }, done: el => { freeze(el); choose(el); S.dest = el.dataset.d; seatOf(el).setAttribute('data-done', ''); printDest(); } },
  'lens-segment': { busy: el => { freeze(el); choose(el); busy(seatOf(el), true); }, done: el => { freeze(el); choose(el); S.lens = el.dataset.l; seatOf(el).setAttribute('data-done', ''); scope(); }, error: () => put($('#err-lens'), 'notSaved') },
  'search-field': { busy: el => { freeze(el); busy(seatOf(el), true); put(qHelp, 'loading'); qOut.replaceChildren(skelRows(3)); },
    done: el => { freeze(el); seatOf(el).setAttribute('data-done', ''); qIn.value = DATA.stories[0].label.split(' ')[0]; qClr.hidden = false; qOut.replaceChildren(...searchHits(qIn.value).map(simpleRow)); }, error: () => { qIn.value = DATA.stories[0].label.split(' ')[0]; searchFailed(); } },
  'text-field': { busy: () => { freeze(save); emIn.value = 'reader@example.com'; saveBusy(true); put(emHelp, 'saving'); }, done: el => { freeze(el); emIn.value = 'reader@example.com'; seatOf(save).setAttribute('data-done', ''); put(emHelp, 'comeTo', { address: emIn.value }); },
    error: () => { emIn.value = 'reader@'; emTried = true; emCheck(); } },
  'main-button': { busy: () => { freeze(save); saveBusy(true); }, done: () => { freeze(save); seatOf(save).setAttribute('data-done', ''); }, disabled: () => { const b = $('#ex-on'); freeze(b); b.classList.add('is-disabled'); disable(b, true); b.scrollIntoView({ block: 'center' }); } },
  'quiet-text-control': { hover: el => { el.hidden = false; }, pressed: el => { el.hidden = false; }, focus: el => { el.hidden = false; } },
  switch: { busy: el => { freeze(el); el.setAttribute('aria-checked', 'true'); busy(seatOf(el), true); put($('.c-st', el.closest('.c-swrow')), 'saving'); }, done: el => { freeze(el); el.setAttribute('aria-checked', 'true'); seatOf(el).setAttribute('data-done', ''); } },
  'story-row': { done: el => markRead(el.closest('.c-row'), 'pinned') },
  'sheet-choice-row': { hover: menuRow(() => {}), pressed: menuRow(() => {}), focus: menuRow(() => {}), selected: menuRow(el => { el.parentElement.classList.add('is-pinned'); choose(el); }) },
  sheet: sheetPins, 'task-dialog': sheetPins,
  toast: { arrive: surfacePin(() => toast('followingState', true), () => $('#toastEl')), leave: surfacePin(() => toast('followingState', true), () => $('#toastEl'), true) },
  'anchored-panel': { arrive: surfacePin(openFollowPanel, panelEl), leave: surfacePin(openFollowPanel, panelEl, true) }
};
PIN_EL['destination-desktop'] = PIN_EL['destination-phone'];
function pinValid() { if (!Q.pin) return false; const [id, state] = Q.pin.split(':'); return ELEMENTS.includes(id) && STATES.includes(state); }
function applyPin() {
  if (!pinValid()) return; // not an element or a state: ignored silently
  const [id, state] = Q.pin.split(':');
  const sec = document.getElementById(id);
  if (!sec || !sec.matches('main .c-el') || !drawn(id).includes(state)) return; // the table says J: nothing to draw
  const el = PRISM_KIT.pinTarget(sec); if (!el) return;
  el.classList.add('is-' + state);
  ((PIN_EL[id] && PIN_EL[id][state]) || PIN[state])(el, sec);
}

/* ---- the kit the row and check files use (they load after this file, before the start) ---- */
const applyHooks = [];
window.PRISM_KIT = Object.freeze({ $, $$, h, put, t, X, S, Q, IC, icon, ms, wait, frame, net, say, announce, disable, act, actPaint, busy, done, seatOf, seatEl, seatTo, chosenOf, freeze,
  openSheet, closeSheet, openPop, closePop, toast, surfacePin, panelEl, paintFollow, followPanel, switchRow, wireSwitch, choiceRows, whoSheet, chooseLens, timeOf, langName,
  skelRows, simpleRow, storyRow, whoError, copyLink, pickSubj, setLens, scope, lensSheet, arrowStep, query, capLayers, CAP_AREA, CAP_ONE, NET_MS, PIN, PIN_EL, TABLE, ELEMENTS, STATES, drawn, blurHooks, applyHooks, recount, LENSES, pinTarget: sec => sec.dataset.for ? $(sec.dataset.for) : sec.querySelector('[data-pin]') });

/* ---- start, once every row file has registered ---- */
document.addEventListener('DOMContentLoaded', () => {
  $$('svg[data-i]').forEach(s => { s.innerHTML = IC[s.dataset.i]; });
  $('#tc').open = wide.matches; dock(); apply(); probe();
  document.fonts.ready.then(() => requestAnimationFrame(() => { replaceAll(); fitBar(); applyPin(); }));
});
}
