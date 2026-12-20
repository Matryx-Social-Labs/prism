/* Prism v3 · D · the story page, comp A: "in place, at every width" (T-083-b). Plain JS, no library.
   Data: window.STORIES (../data/stories.js, the public API read 2026-12-20 19:52 UTC). Icons: ../../../directions/shared/icons.js.
   The control family (seat, press, busy/done, sheet with its glass lip, anchored panel, toast, Follow, the blur budget)
   follows interaction/prototype.js; it is restated here because that engine is bound to the prototype's own page. */
'use strict';
{
/* ---- constants. NET_MS is a simulation (a fake round trip), not design. The rest are the page's rules, argued in a.md ---- */
const NET_MS = 600;
const PAGE = 30;          // developments per load (T-007), and the jump appears only on a story longer than one page
const AT_REST = 3;        // report rows an entry prints at rest: every report of 90% of developments (data.md p90 = 3)
const QUOTES_OPEN = 3;    // quotes an opened entry shows before "All {q} quotes"
const LONG_NAME = 40; // characters: past this a phone sets the story's name a step down, so the latest development still makes the first screen
const QUIET_DAYS = 7;     // spec 06: quiet is 7 days or more without a development
const BEGAN_IN_HEAD = 6;  // above this many developments (p90 = 6) Began is printed in the head as the way to the start
const CAP_AREA = 25, CAP_ONE = 15, CAP_KEYS = [['c-lip', 'lip'], ['c-band', 'band'], ['c-mast', 'mast'], ['c-pop', 'pop'], ['c-toast', 'toast']]; // DESIGN.md Material, priority order

const root = document.documentElement, Q = window.PRISM_Q || {}, DATA = window.STORIES, NOW = Date.parse(DATA.read.at_utc);
const LANG = { en: 'English', hi: 'हिन्दी', ml: 'മലയാളം', or: 'ଓଡ଼ିଆ', ta: 'தமிழ்', kn: 'ಕನ್ನಡ', te: 'తెలుగు', ur: 'اردو', mr: 'मराठी', bn: 'বাংলা', as: 'অসমীয়া', pa: 'ਪੰਜਾਬੀ', gu: 'ગુજરાતી' };
const LENSES = { reader: 'Reader', cyber: 'Cyber', markets: 'Markets' };
const S = { story: Q.story || 'long', theme: root.dataset.theme, glass: root.dataset.glass, langs: Q.langs || 'all', motion: root.dataset.motion, fail: false,
  lens: 'reader', follow: 'off', remember: null, alerts: false, readId: Q.read || null, atId: Q.at || null };
let glassPicked = !!Q.glass;

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ms = v => parseFloat(getComputedStyle(root).getPropertyValue(v)) || 0;
const wait = n => new Promise(r => setTimeout(r, n));
const wide = matchMedia('(min-width: 1024px)'), anchored = matchMedia('(min-width: 600px)'), short = matchMedia('(max-height: 479.98px)');
let kbd = false;
addEventListener('keydown', () => { kbd = true; }, true);
addEventListener('pointerdown', () => { kbd = false; }, true);
function h(tag, a = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(a)) { if (v == null || v === false) continue; if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else el.setAttribute(k, v === true ? '' : v); }
  for (const c of kids) if (c != null && c !== false) el.append(c);
  return el;
}
function icon(n, small) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'i' + (small ? ' i--s' : '')); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = ICONS[n]; return s; }
const seatEl = () => h('span', { class: 'c-seat' }, h('b', { class: 'c-fill' }));
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const dirOf = l => (l === 'ur' ? 'rtl' : 'ltr');
const ln = l => h('span', { lang: l, dir: dirOf(l), text: LANG[l] || l });

/* ---- time: IST everywhere, one format: a day in words, a clock time in mono ---- */
const fmt = o => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', ...o });
const F = { hm: fmt({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }), day: fmt({ weekday: 'long', day: 'numeric', month: 'long' }), dm: fmt({ day: 'numeric', month: 'short' }),
  dmy: fmt({ day: 'numeric', month: 'long', year: 'numeric' }), wdm: fmt({ weekday: 'short', day: 'numeric', month: 'short' }), mon: fmt({ month: 'long', year: 'numeric' }), key: fmt({ year: 'numeric', month: '2-digit', day: '2-digit' }) };
const dayKey = t => F.key.format(t);
const dayNum = t => { const [d, m, y] = dayKey(t).split('/').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
const monKey = t => dayKey(t).slice(3);
const hm = t => F.hm.format(t);

/* ---- the story, derived once per story: reports as objects, counts computed from the reports shown ---- */
let ST, D, N, IDX, RANGES, OPEN, CACHE, JUMP_TO = null;
function derive(key) {
  ST = DATA.stories[key];
  D = ST.developments.map((d, i) => {
    const R = d.reports.map(([slug, title, at, url, lang]) => ({ slug, title, at: at ? Date.parse(at) : null, url, lang, name: (ST.outlets[slug] || {}).name || slug, pub: (ST.outlets[slug] || {}).publisher || slug }));
    const t = Date.parse(d.at);
    return { ...d, i, R, t, day: dayKey(t), dn: dayNum(t), k: new Set(R.map(r => r.pub)).size, l: new Set(R.map(r => r.lang)).size };
  });
  N = D.length; IDX = new Map(D.map(d => [d.id, d.i])); RANGES = [[0, Math.min(N, PAGE)]]; OPEN = new Set(); CACHE = new Set(); JUMP_TO = null;
  if (S.readId && !IDX.has(S.readId)) S.readId = null;
  if (S.atId && !IDX.has(S.atId)) S.atId = null;
}
const quietDays = () => dayNum(NOW) - D[0].dn;
const isQuiet = () => quietDays() >= QUIET_DAYS;
const readAt = () => (S.readId ? D[IDX.get(S.readId)].t : null);
const filt = () => (S.langs === 'all' ? null : new Set([S.langs]));
const hasJump = () => N > PAGE;

/* ---- the seat (prototype.js): measured, FLIP, transform only ---- */
function seatTo(grp, item, instant) {
  const s = grp.querySelector(':scope > .c-seat'); if (!s) return;
  if (!item) { s.classList.remove('on'); return; }
  const g = grp.getBoundingClientRect(), r = item.getBoundingClientRect(), o = instant || kbd || !s.classList.contains('on') ? null : s.getBoundingClientRect();
  s.classList.add('now'); s.style.width = r.width + 'px'; s.style.height = r.height + 'px'; s.style.translate = (r.left - g.left) + 'px ' + (r.top - g.top) + 'px';
  s.style.transform = o ? `translate(${o.left + o.width / 2 - r.left - r.width / 2}px, ${o.top + o.height / 2 - r.top - r.height / 2}px) scale(${o.width / r.width}, ${o.height / r.height})` : '';
  s.getBoundingClientRect(); s.classList.remove('now'); s.style.transform = ''; s.classList.add('on');
}
const CHOSEN = ':scope > :is([aria-pressed="true"], [aria-current="page"], [aria-checked="true"])';
const replaceAll = () => $$('.c-grp').filter(g => g.offsetParent).forEach(g => seatTo(g, g.querySelector(CHOSEN), true));
const seatOf = el => el.querySelector(':scope > .c-seat') || el.parentElement.querySelector(':scope > .c-seat');
function busy(seat, on) { if (!seat) return; if (on) seat.removeAttribute('data-done'); seat.toggleAttribute('data-busy', on); }
async function done(seat) { if (!seat) return; seat.removeAttribute('data-busy'); seat.setAttribute('data-done', ''); await wait(ms('--t-fade') + ms('--t-hold') / 3); seat.removeAttribute('data-done'); }
function setBusy(b, on) { if (on) { b.setAttribute('aria-busy', 'true'); b.setAttribute('aria-disabled', 'true'); } else { b.removeAttribute('aria-busy'); b.removeAttribute('aria-disabled'); } busy(seatOf(b), on); }
async function net() { await wait(NET_MS); if (S.fail) { setFail(false); throw new Error('simulated'); } }
function say(el, text) { el.replaceChildren(icon('info', true), h('span', { text })); }
ICONS.info = '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.8" r="1" fill="currentColor" stroke="none"/>';

/* press: painted on pointer-down on the control itself, held at least --t-press-min */
document.addEventListener('pointerdown', e => {
  const el = e.target.closest('button, a, [role="radio"]'); if (!el) return;
  const t0 = performance.now(); el.dataset.pressed = t0;
  const up = () => { ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => el.removeEventListener(n, up));
    setTimeout(() => { if (el.dataset.pressed === String(t0)) delete el.dataset.pressed; }, Math.max(0, ms('--t-press-min') - (performance.now() - t0))); };
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => el.addEventListener(n, up));
});

/* ---- the blur budget, read from the page (prototype.js countBlur): the loser is static from its first frame ---- */
const capLayers = () => ({ full: wide.matches ? 3 : 2, lean: 1, solid: 0 })[S.glass] ?? 0;
function countBlur() {
  const vw = innerWidth, vh = innerHeight;
  root.classList.remove(...CAP_KEYS.map(k => 'cap-' + k[1])); if (short.matches) root.classList.add('cap-band');
  let live = $$('.c-gl, .c-lip, .c-mast').map(el => {
    const cs = getComputedStyle(el), bf = cs.backdropFilter || cs.webkitBackdropFilter;
    if (!bf || bf === 'none' || cs.display === 'none' || el.closest('dialog:not([open])')) return null;
    const r = el.getBoundingClientRect(), w = Math.min(vw, r.right) - Math.max(0, r.left), ht = Math.min(vh, r.bottom) - Math.max(0, r.top);
    const key = CAP_KEYS.find(([c]) => el.classList.contains(c)); return w > 0 && ht > 0 && key ? { key: key[1], pri: CAP_KEYS.indexOf(key), pct: w * ht / (vw * vh) * 100 } : null;
  }).filter(Boolean).filter(x => { if (x.pct <= CAP_ONE) return true; root.classList.add('cap-' + x.key); return false; });
  live.sort((a, b) => a.pri - b.pri);
  while (live.length > capLayers() || live.reduce((a, x) => a + x.pct, 0) > CAP_AREA) root.classList.add('cap-' + live.pop().key);
  const pct = Math.round(live.reduce((a, x) => a + x.pct, 0) * 10) / 10;
  root.dataset.layers = live.length; root.dataset.area = pct; root.dataset.live = live.map(x => x.key).join(' ');
  $('#readout').textContent = `Blurred layers: ${live.length} (${live.map(x => x.key).join(', ') || 'none'}) · ${pct}% of the screen`;
}
let rcT = [];
function recount() { rcT.forEach(clearTimeout); requestAnimationFrame(countBlur); rcT = [ms('--t-fade') / 2, Math.max(ms('--t-sheet'), ms('--t-toast-in')) + ms('--t-fade')].map(d => setTimeout(countBlur, d)); }
addEventListener('resize', recount); addEventListener('scrollend', countBlur);
let holdT = 0;
function holdOn() { root.classList.add('modal-open'); clearTimeout(holdT); const after = S.glass === 'full' ? (wide.matches ? ms('--t-fade') : ms('--t-sheet')) : 0;
  if (after) holdT = setTimeout(() => { root.classList.add('held'); countBlur(); }, after); else root.classList.add('held'); }
function holdOff() { clearTimeout(holdT); root.classList.remove('held', 'modal-open'); }

/* ---- toast: one at a time; shown only when the same news is also in place (Follow reads Following) ---- */
let toastT = 0;
function toast(text) { const el = $('#toastEl'); clearTimeout(toastT); el.classList.remove('in');
  requestAnimationFrame(() => { el.replaceChildren(icon('check', true), h('span', { text })); el.getBoundingClientRect(); el.classList.add('in'); recount();
    toastT = setTimeout(() => { el.classList.remove('in'); recount(); setTimeout(() => { if (!el.classList.contains('in')) { el.replaceChildren(); countBlur(); } }, ms('--t-toast-out') + 20); }, ms('--t-toast')); }); }

/* ---- sheet (<1024) / dialog (>=1024) and the anchored panel (>=600), from the prototype ---- */
let sheetFrom = null, popFrom = null;
const expanded = (el, v) => { if (el && el.hasAttribute('aria-haspopup')) el.setAttribute('aria-expanded', String(v)); };
function closeBtn(fn) { const b = h('button', { class: 'c-q ic press', type: 'button', 'aria-label': 'Close' }, icon('close')); b.onclick = fn; return b; }
function openSheet(title, body, from) {
  const d = $('#sheetEl'); sheetFrom = from;
  d.replaceChildren(h('div', { class: 'c-lip' }, h('h2', { id: 'sheetT', text: title }), closeBtn(() => closeSheet(true))), h('div', { class: 'c-shb' }, ...body));
  holdOn(); if (!d.open) d.showModal(); d.getBoundingClientRect(); d.classList.add('in'); expanded(from, true); recount();
}
async function closeSheet(restore) {
  const d = $('#sheetEl'); if (!d.open || d.dataset.closing) return false;
  d.dataset.closing = '1'; d.classList.remove('in'); if (S.glass === 'full') { clearTimeout(holdT); root.classList.remove('held'); } recount();
  await wait(wide.matches ? ms('--t-fade-out') : ms('--t-sheet-out'));
  delete d.dataset.closing; d.close(); holdOff(); expanded(sheetFrom, false); if (restore && sheetFrom && sheetFrom.isConnected) sheetFrom.focus(); recount(); return true;
}
$('#sheetEl').addEventListener('cancel', e => { e.preventDefault(); closeSheet(true); });
let downOnScrim = false;
$('#sheetEl').addEventListener('pointerdown', e => { downOnScrim = e.target === e.currentTarget; });
$('#sheetEl').addEventListener('click', e => { if (e.target === e.currentTarget && downOnScrim) closeSheet(true); downOnScrim = false; });
function openPop(title, body, from, head) {
  if (!anchored.matches) return openSheet(title, body, from);
  const d = $('#popEl'); if (popFrom && popFrom !== from) expanded(popFrom, false); popFrom = from;
  d.replaceChildren(...[head ? h('div', { class: 'c-shh' }, h('h2', { id: 'popT', text: title }), closeBtn(() => closePop(true))) : null, ...body].filter(Boolean));
  if (head) { d.setAttribute('aria-labelledby', 'popT'); d.removeAttribute('aria-label'); } else { d.setAttribute('aria-label', title); d.removeAttribute('aria-labelledby'); }
  const r = from.getBoundingClientRect(), w = Math.min(ms('--sheet-anchor-w'), innerWidth - 24), rtl = root.dir === 'rtl';
  const startFits = rtl ? r.right - w >= 12 : r.left + w <= innerWidth - 12;
  const x = Math.max(12, Math.min(innerWidth - w - 12, startFits ? (rtl ? r.right - w : r.left) : (rtl ? r.left : r.right - w)));
  d.style.position = 'absolute'; d.style.left = x + 'px'; d.style.top = (r.bottom + 8 + scrollY) + 'px'; d.style.setProperty('--org', Math.round(r.left + r.width / 2 - x) + 'px top');
  d.classList.toggle('now', kbd); if (!wide.matches) root.classList.add('pop-open');
  if (!d.open) d.show(); d.getBoundingClientRect(); d.classList.add('in'); expanded(from, true); recount();
  requestAnimationFrame(() => { const f = d.querySelector('[aria-current="true"], .c-sw, .c-opt, button'); if (f) f.focus(); });
}
async function closePop(restore) {
  const d = $('#popEl'); if (!d.open) return closeSheet(restore);
  if (d.dataset.closing) return false; d.dataset.closing = '1'; d.classList.remove('in'); recount();
  await wait(d.classList.contains('now') ? 0 : ms('--t-fade-out'));
  delete d.dataset.closing; d.close(); root.classList.remove('pop-open'); expanded(popFrom, false); if (restore && popFrom && popFrom.isConnected) popFrom.focus(); recount(); return true;
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#popEl').open && !$('#sheetEl').open) { e.preventDefault(); closePop(true); } });
document.addEventListener('pointerdown', e => { const d = $('#popEl'); if (d.open && !d.contains(e.target) && !(popFrom && popFrom.contains(e.target))) closePop(); });
$('#popEl').addEventListener('focusout', e => { const d = $('#popEl'); if (d.open && !d.dataset.closing && e.relatedTarget && !d.contains(e.relatedTarget) && e.relatedTarget !== popFrom) closePop(false); });

/* ---- the band under 1024, the masthead from 1024 ---- */
function dock() { const nav = $('#dests'), bar = $('#bar'); if (wide.matches) { $('.c-slot-d').append(nav); $('.c-slot-b').append(bar); } else $('#band').append(bar, nav); requestAnimationFrame(replaceAll); recount(); }
wide.addEventListener('change', dock);
new ResizeObserver(() => { root.style.setProperty('--band-h', (short.matches || wide.matches ? 0 : $('#band').offsetHeight + 12) + 'px'); recount(); }).observe($('#band'));

/* ---- the head: the name, the span (each figure opens what it counts), Follow, the state lines, Began ---- */
function renderHead() {
  const c = ST.counts, quiet = isQuiet(), ra = readAt();
  const who = (label) => { const b = h('button', { class: 'sp-a press', type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', text: label }); b.onclick = () => whoSheet(b); return b; };
  const toStart = h('button', { class: 'sp-a press', type: 'button', text: plural(c.days, 'day running', 'days running') }); toStart.onclick = () => jumpTo(N - 1, 'began');
  const toLine = h('a', { class: 'sp-a press', href: '#unf-h', text: plural(c.developments, 'development', 'developments') });
  toLine.onclick = e => { e.preventDefault(); $('#unf-h').focus({ preventScroll: true }); $('#unf-h').scrollIntoView({ block: 'start' }); };
  const items = [toStart, toLine, who(plural(c.outlets, 'outlet', 'outlets')), who(plural(c.languages, 'language', 'languages'))];
  const span = h('div', { class: 'st-span dots' }, h('ul', { class: 'dl', 'aria-label': 'The story in counts' }, ...items.map(x => h('li', { class: 'dp' }, x))));
  const parts = [h('h1', { class: 'st-name' + (ST.label.length > LONG_NAME ? ' long' : ''), lang: 'en', text: ST.label }), h('div', { class: 'st-row' }, span, followBtn()), h('p', { class: 'c-err', role: 'alert', id: 'follow-e' })];
  if (c.outlets === 1) parts.push(h('p', { class: 'state' }, h('span', { class: 'ring', 'aria-hidden': 'true' }), 'One source so far'));
  if (quiet) parts.push(h('p', { class: 'state', text: `Nothing new in ${quietDays()} days.` }));
  if (ra != null) {
    const nd = D.filter(d => d.t > ra).length, nr = D.filter(d => d.t <= ra).reduce((a, d) => a + d.R.filter(r => r.at && r.at > ra).length, 0);
    if (nd || nr) parts.push(h('p', { class: 'ret' }, h('b', { text: nd ? plural(nd, 'new development', 'new developments') : plural(nr, 'new report', 'new reports') }),
      nd && nr ? `, and ${plural(nr, 'new report', 'new reports')} on earlier ones,` : '', ` since you read on ${F.day.format(ra)} at ${hm(ra)} IST`));
  }
  if (N > BEGAN_IN_HEAD) {
    const b = h('button', { class: 'began-b press', type: 'button', lang: 'en', text: D[N - 1].title }); b.onclick = () => jumpTo(N - 1, 'began');
    parts.push(h('div', { class: 'began' }, h('p', { class: 'label', text: `Began ${F.dmy.format(D[N - 1].t)}` }), b));
  }
  if (S.follow === 'on' && S.remember === 'ask') parts.push(rememberOffer());
  $('#st-h').replaceChildren(...parts);
  paintFollow(S.follow);
  $('#unf-sub').textContent = `Newest first. Reports in the order published. Times in IST.`;
  $('#jump-slot').replaceChildren(...(hasJump() ? [jumpBtn('Jump to a date')] : []));
  scope();
}

/* ---- Follow (spec 02): Follow → Following… → Following (+ toast) → its panel → Unfollow ---- */
function followBtn() {
  const b = h('button', { class: 'c-btn out press', type: 'button', id: 'followBtn', 'aria-describedby': 'follow-e', 'data-st': 'off' },
    h('span', { class: 'c-lbl' }, h('span', { class: 'cur', 'data-s': 'off', text: 'Follow' }), h('span', { 'data-s': 'busyOn', text: 'Following…' }),
      h('span', { 'data-s': 'on' }, icon('check', true), h('span', { text: 'Following' })), h('span', { 'data-s': 'busyOff', text: 'Unfollowing…' })), seatEl());
  b.onclick = async () => {
    const st = b.dataset.st; if (st.startsWith('busy')) return;
    if (st === 'on') { $('#popEl').open && popFrom === b ? closePop() : followPanel(b); return; }
    $('#follow-e').textContent = ''; paintFollow('busyOn');
    try { await net(); S.follow = 'on'; paintFollow('on'); done(seatOf(b)); toast('Following on this device.'); if (S.remember == null) { S.remember = 'ask'; $('#st-h').append(rememberOffer()); } }
    catch { paintFollow('off'); say($('#follow-e'), 'That did not save. Try again.'); }
  };
  return b;
}
function paintFollow(st) {
  const b = $('#followBtn'); if (!b) return; $$('.c-lbl > span', b).forEach(x => x.classList.toggle('cur', x.dataset.s === st));
  const s = seatOf(b); s.classList.toggle('on', st !== 'off'); busy(s, st.startsWith('busy'));
  if (st.startsWith('busy')) { b.setAttribute('aria-busy', 'true'); b.setAttribute('aria-disabled', 'true'); } else { b.removeAttribute('aria-busy'); b.removeAttribute('aria-disabled'); }
  b.setAttribute('aria-label', (st === 'on' || st === 'busyOff' ? 'Following ' : 'Follow ') + ST.label);
  if (st === 'on') { b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-expanded', 'false'); } else { b.removeAttribute('aria-haspopup'); b.removeAttribute('aria-expanded'); }
  b.dataset.st = st;
}
function followPanel(b) {
  const sw = h('button', { class: 'c-sw', role: 'switch', type: 'button', 'aria-checked': String(S.alerts), 'aria-labelledby': 'al-l', 'aria-describedby': 'al-d al-e' },
    h('span', { class: 'c-trk', 'aria-hidden': 'true' }, h('span', { class: 'w on', text: 'On' }), h('span', { class: 'w off', text: 'Off' }), seatEl()));
  const st = h('span', { class: 'c-st', 'aria-live': 'polite' }), err = h('p', { class: 'c-err', role: 'alert', id: 'al-e' });
  sw.onclick = async () => {
    if (sw.getAttribute('aria-disabled') === 'true') return; const was = S.alerts; err.textContent = '';
    sw.setAttribute('aria-checked', String(!was)); sw.setAttribute('aria-disabled', 'true'); busy(seatOf($('.c-trk', sw)), true); st.textContent = 'Saving…';
    try { await net(); S.alerts = !was; done(seatOf($('.c-trk', sw))); st.textContent = ''; } catch { busy(seatOf($('.c-trk', sw)), false); sw.setAttribute('aria-checked', String(was)); st.textContent = ''; say(err, 'That did not save. Try again.'); }
    sw.removeAttribute('aria-disabled');
  };
  const un = h('button', { class: 'c-btn out press', type: 'button' }, h('span', { text: 'Unfollow' }));
  un.onclick = async () => { if (!await closePop(true)) return; paintFollow('busyOff');
    try { await net(); S.follow = 'off'; paintFollow('off'); toast('Unfollowed.'); } catch { paintFollow('on'); say($('#follow-e'), 'That did not save. Try again.'); } };
  openPop(ST.label, [h('div', { class: 'c-fp' }, h('div', { class: 'c-swrow' }, h('span', {}, h('span', { id: 'al-l', text: 'Alerts for this story' }), ' ', st,
    h('span', { class: 'c-st', id: 'al-d', style: 'display:block', text: 'When a development is reported by 2 or more outlets. At most 3 a day.' })), sw, err), un)], b, true);
}
function rememberOffer() {
  const box = h('div', { class: 'rem', role: 'group', 'aria-labelledby': 'rem-t' }, h('p', { id: 'rem-t', text: 'Prism can remember what you have read in the stories you follow, so it can show you what is new. Prism keeps it until you turn this off.' }));
  const st = h('p', { class: 'c-st', role: 'status' });
  const pick = (v, label) => { const b = h('button', { class: 'c-btn out press', type: 'button' }, h('span', { text: label }), seatEl());
    b.onclick = async () => { if (b.getAttribute('aria-disabled')) return; setBusy(b, true);
      try { await net(); S.remember = v; if (v === 'yes') { S.readId = D[0].id; } box.replaceWith(st); st.textContent = v === 'yes' ? 'Prism will show what is new since you read.' : 'Nothing you read is kept.'; render(); }
      catch { setBusy(b, false); say(st, 'That did not save. Try again.'); box.append(st); } };
    return b; };
  box.append(h('p', { class: 'c-acts' }, pick('yes', 'Remember'), pick('no', "Don't remember")));
  return box;
}

/* ---- Who reported it: every outlet, grouped by language, from the story's reports (spec 06 sort orders) ---- */
function whoSheet(from) {
  const by = new Map();
  D.forEach(d => d.R.forEach(r => { const g = by.get(r.lang) || new Map(); const o = g.get(r.pub) || { name: r.name, n: 0 }; o.n++; g.set(r.pub, o); by.set(r.lang, g); }));
  const groups = [...by].sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0]));
  const body = [h('p', { class: 'c-sub', text: `${plural(ST.counts.outlets, 'outlet', 'outlets')} · ${plural(ST.counts.languages, 'language', 'languages')}. Each outlet with the number of its reports in this story.` }),
    ...groups.map(([l, g]) => h('section', { class: 'wr-g' }, h('h3', {}, ln(l), h('span', { text: plural(g.size, 'outlet', 'outlets') })),
      ...[...g.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).map(o => h('p', { class: 'wr-o' }, h('span', { lang: 'en', text: o.name }), h('span', { text: plural(o.n, 'report', 'reports') })))))];
  openSheet('Who reported it', body, from);
}

/* ---- the line ---- */
function dayHead(d, first) {
  const n = D.filter(x => x.day === d.day).length, label = F.day.format(d.t);
  const extra = [n > 1 ? h('span', { class: 'n', text: plural(n, 'development', 'developments') }) : null,
    first && !isQuiet() && quietDays() > 0 ? h('span', { class: 'ago', text: quietDays() === 1 ? 'yesterday' : `${quietDays()} days ago` }) : null];
  const meta = h('span', { class: 'day-m' }, ...extra);
  if (!hasJump()) return h('h3', { class: 'day-h' }, label, meta);
  const b = h('button', { class: 'c-q press day-b', type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-label': `${label}. Jump to a date` }, h('span', { text: label }), icon('chevron', true));
  b.onclick = () => jumpPanel(b, d.i);
  return h('h3', { class: 'day-h' }, b, meta);
}
function render(fresh) { // fresh: the indices that print in (just loaded)
  const ra = readAt(), line = $('#line'), out = [];
  RANGES.forEach(([a, b], ri) => {
    if (ri) { const [, pe] = RANGES[ri - 1]; out.push(h('div', { class: 'lrow gap' }, h('p', { text: `${plural(a - pe, 'development', 'developments')}, ${F.dm.format(D[pe].t)} back to ${F.dm.format(D[a - 1].t)}, not loaded yet.` }), olderBtn(ri - 1))); }
    let day = null, list = null;
    for (let i = a; i < b; i++) {
      const d = D[i];
      if (d.day !== (day && day.day)) {
        if (day && day.dn - d.dn > 1) out.push(h('div', { class: 'lrow qd' }, h('p', { text: `No development for ${plural(day.dn - d.dn - 1, 'day', 'days')}` })));
        list = h('ol', { class: 'day-e' }); out.push(h('section', { class: 'day', 'aria-label': F.day.format(d.t) }, dayHead(d, i === 0), list)); day = d;
      }
      if (ra != null && i > 0 && d.t <= ra && D[i - 1].t > ra) list.append(h('li', { class: 'dvd' }, 'You read up to here', h('span', { text: `${F.day.format(ra)}, ${hm(ra)} IST` })));
      const li = entry(d); if (fresh && fresh.has(i)) li.classList.add('c-print'); list.append(li);
    }
  });
  const last = RANGES[RANGES.length - 1][1];
  if (last < N) out.push(h('div', { class: 'lrow' }, h('p', { text: `${shownCount()} of ${N} developments shown.` }), olderBtn(RANGES.length - 1)));
  line.replaceChildren(...out);
  OPEN.forEach(id => { const el = $(`.e[data-id="${id}"]`); if (el) fillOpen(el, D[IDX.get(id)], true); });
}
const shownCount = () => RANGES.reduce((a, [x, y]) => a + y - x, 0);
function olderBtn(ri) {
  const b = h('button', { class: 'c-btn out press', type: 'button' }, h('span', { class: 'c-lbl' }, h('span', { class: 'cur', text: `Show ${plural(Math.min(PAGE, (RANGES[ri + 1] ? RANGES[ri + 1][0] : N) - RANGES[ri][1]), 'older development', 'older developments')}` })), seatEl());
  const err = h('p', { class: 'c-err', role: 'alert' });
  b.onclick = async () => {
    if (b.getAttribute('aria-disabled')) return; setBusy(b, true); err.textContent = '';
    try { await net(); } catch { setBusy(b, false); say(err, 'Older developments could not load. Check the connection, then press the button again.'); return; }
    const [, e0] = RANGES[ri], e1 = Math.min(N, e0 + PAGE), fresh = new Set(); for (let i = e0; i < e1; i++) fresh.add(i);
    RANGES[ri] = [RANGES[ri][0], e1]; merge(); render(fresh);
    const f = $(`.e[data-i="${e0}"] .e-open`); if (f) f.focus({ preventScroll: true });
    $('#line-st').textContent = `${plural(e1 - e0, 'older development', 'older developments')} shown`;
  };
  const wrap = document.createDocumentFragment(); wrap.append(b, err); return wrap;
}
function merge() { RANGES.sort((x, y) => x[0] - y[0]); const m = []; RANGES.forEach(r => { const p = m[m.length - 1]; if (p && r[0] <= p[1]) p[1] = Math.max(p[1], r[1]); else m.push([...r]); }); RANGES = m; }
function ensure(i) { // load the page around a development: from its day's newest entry, PAGE long, held inside the story
  if (RANGES.some(([a, b]) => i >= a && i < b)) return false;
  let s = i; while (s > 0 && D[s - 1].day === D[i].day) s--;
  s = Math.max(0, Math.min(s, N - PAGE)); RANGES.push([s, Math.min(N, s + PAGE)]); merge(); return true;
}

/* ---- an entry: stamp, Prism's headline, whose, the count and the opener, then up to AT_REST reports in published order ---- */
function entry(d) {
  const F_ = filt(), mine = F_ ? d.R.filter(r => F_.has(r.lang)) : d.R, ra = readAt();
  const rest = d.R.length - Math.min(mine.length, AT_REST), q = d.quotes.length;
  const li = h('li', { class: 'e' + (d.k <= 1 ? ' one' : '') + (d.i === 0 ? ' first' : ''), 'data-id': d.id, 'data-i': d.i });
  if ((S.atId === d.id || JUMP_TO === d.id) && d.i > 0) li.append(h('p', { class: 'arr' }, h('span', { text: S.atId === d.id ? 'You opened a link to this development.' : `You jumped to ${F.day.format(d.t)}.` }), latestBtn()));
  const words = [d.i === 0 ? (isQuiet() ? 'Last development' : 'Latest') : null, d.i === N - 1 && N > 1 ? 'Began' : null, ra != null && d.t > ra ? 'New' : null].filter(Boolean);
  li.append(h('p', { class: 'e-stamp' }, h('time', { class: 'mono', datetime: d.at, text: hm(d.t) }), ...words.map(w => h('span', { class: 'e-w', text: w }))));
  li.append(h('h4', { class: 'e-h', lang: 'en' }, h('a', { class: 'e-open', href: `https://readprism.news/story/${d.id}`, text: d.title })));
  li.append(h('p', { class: 'e-who', text: d.by === 'prism' ? `Prism's headline, from ${plural(d.R.length, 'report', 'reports')}` : `${d.R[0] ? d.R[0].name : 'The outlet'}'s headline` }));
  const cnt = h('div', { class: 'e-cnt' }, d.k <= 1 ? h('span', { class: 'state' }, h('span', { class: 'ring', 'aria-hidden': 'true' }), 'One source so far') : h('span', { text: `Reported by ${d.k} outlets in ${plural(d.l, 'language', 'languages')}` }));
  if (rest > 0 || q > 0) cnt.append(opener(d, rest, q));
  li.append(cnt);
  if (F_) {
    const r0 = d.R[0];
    if (!mine.length) li.append(h('p', { class: 'e-first' }, 'No report in ', ln(S.langs), '.'));
    if (r0 && !F_.has(r0.lang)) li.append(h('p', { class: 'e-first' }, `First reported by ${r0.name}, in `, ln(r0.lang), r0.at ? `, at ${hm(r0.at)}` : ''));
  }
  li.append(h('ol', { class: 'reps', 'aria-label': `Reports of this development, in the order they were published` }, ...mine.slice(0, AT_REST).map((r, j) => repRow(r, mine[j - 1], d, ra))));
  li.append(h('p', { class: 'c-err e-err', role: 'alert' }));
  return li;
}
function latestBtn() { const b = h('button', { class: 'c-q t press', type: 'button', text: 'Back to the latest' }); b.onclick = () => { JUMP_TO = null; const f = $('.e[data-i="0"] .e-open'); $('#unf-h').scrollIntoView({ block: 'start' }); if (f) f.focus({ preventScroll: true }); }; return b; }
function repRow(r, prev, d, ra) {
  const t = r.at == null ? [h('span', { class: 'rep-x', text: 'No time given' })]
    : [h('time', { class: 'mono', datetime: new Date(r.at).toISOString(), text: (dayKey(r.at) !== d.day ? F.dm.format(r.at) + ' ' : '') + hm(r.at) })];
  if (prev && prev.at && r.at && Math.floor(prev.at / 6e4) === Math.floor(r.at / 6e4)) t.push(h('span', { class: 'rep-x', text: 'same minute' }));
  if (ra != null && r.at && r.at > ra && d.t <= ra) t.push(h('span', { class: 'rep-x new', text: 'New' }));
  return h('li', { class: 'c-row rep' }, h('span', { class: 'rep-t' }, ...t),
    h('span', { class: 'rep-o' }, h('span', { lang: 'en', text: r.name }), r.lang !== 'en' ? h('span', { class: 'rep-l', lang: r.lang, dir: dirOf(r.lang), text: LANG[r.lang] || r.lang }) : null),
    h('h5', { class: 'rep-h', lang: r.lang, dir: dirOf(r.lang) }, h('a', { class: 'c-open', href: /^https:\/\//.test(r.url || '') ? r.url : null, target: '_blank', rel: 'noopener', 'aria-describedby': 'ext', text: r.title })));
}

/* ---- the opener: All {k} reports opens the rest IN PLACE, under the rows already printed; the entry never moves ---- */
function openLabel(d, rest, q) {
  if (OPEN.has(d.id)) return rest > 0 ? `Close the ${d.R.length} reports` : 'Close the quotes';
  const qs = q ? plural(q, 'quote', 'quotes') : '';
  if (rest > 0) return (d.R.length === 1 ? 'Show the report' : `All ${d.R.length} reports`) + (q ? ' · ' + qs : '');
  return qs;
}
function opener(d, rest, q) {
  const b = h('button', { class: 'c-q t press e-op', type: 'button', 'aria-expanded': String(OPEN.has(d.id)) }, h('span', { class: 'lb', text: openLabel(d, rest, q) }), icon('chevron', true), seatEl());
  b.onclick = () => toggle(d, b, rest, q);
  return b;
}
async function toggle(d, b, rest, q) {
  if (b.getAttribute('aria-disabled') === 'true') return;
  const li = b.closest('.e');
  if (OPEN.has(d.id)) { collapse(li, d, false); return; }
  li.dataset.y = li.getBoundingClientRect().top; // where the reader had it: closing from the foot returns it here
  [...OPEN].filter(id => id !== d.id).forEach(id => { const o = $(`.e[data-id="${id}"]`); if (!o) { OPEN.delete(id); return; } const y0 = li.getBoundingClientRect().top; collapse(o, D[IDX.get(id)], false, true); const y1 = li.getBoundingClientRect().top; if (y1 !== y0) scrollBy(0, y1 - y0); });
  const err = $('.e-err', li); err.textContent = '';
  if (!CACHE.has(d.id)) {
    setBusy(b, true); const sk = h('li', { class: 'sk', 'aria-hidden': 'true' }, h('i'), h('i')); $('.reps', li).append(sk); $('#line-st').textContent = 'Loading the reports';
    try { await net(); } catch { sk.remove(); setBusy(b, false); say(err, 'The reports could not load. Check the connection, then press the button again.'); $('#line-st').textContent = ''; return; }
    sk.remove(); setBusy(b, false); done(seatOf(b)); CACHE.add(d.id);
  }
  OPEN.add(d.id); fillOpen(li, d, false);
  b.setAttribute('aria-expanded', 'true'); $('.lb', b).textContent = openLabel(d, rest, q);
  $('#line-st').textContent = rest > 0 ? `${plural(d.R.length, 'report', 'reports')} shown` : `${plural(q, 'quote', 'quotes')} shown`;
}
function fillOpen(li, d, still) {
  const F_ = filt(), mine = F_ ? d.R.filter(r => F_.has(r.lang)) : d.R, others = F_ ? d.R.filter(r => !F_.has(r.lang)) : [], ra = readAt(), reps = $('.reps', li);
  const add = (list, from, el) => list.slice(from).map((r, j) => { const row = repRow(r, list[from + j - 1], d, ra); row.dataset.x = '1'; if (!still) { row.classList.add('c-print'); row.style.setProperty('--k', j); } el.append(row); return row; });
  const first = add(mine, AT_REST, reps)[0];
  const more = h('div', { class: 'e-more' });
  if (others.length) {
    const langs = [...new Set(others.map(r => r.lang))], show = h('button', { class: 'c-q t press', type: 'button', text: others.length === 1 ? 'Show it' : `Show the ${others.length}` });
    const box = h('div', { class: 'xl' }, h('span', {}, `${plural(others.length, 'report', 'reports')} in ${langs.length === 1 ? '' : langs.length + ' other languages: '}`, ...langs.flatMap((l, j) => [j ? ', ' : null, ln(l)]).filter(Boolean)), show);
    const ol = h('ol', { class: 'reps' });
    show.onclick = () => { box.replaceChildren(h('span', {}, 'In other languages, in the order they were published:')); const r0 = add(others, 0, ol)[0]; const a = r0 && $('a', r0); if (a) a.focus(); };
    more.append(box, ol);
  }
  if (d.quotes.length) more.append(quotes(d, still));
  const close = h('button', { class: 'c-q t press', type: 'button', text: d.R.length > AT_REST || others.length ? `Close the ${d.R.length} reports` : 'Close the quotes' });
  close.onclick = () => collapse(li, d, true);
  more.append(h('div', { class: 'e-end' }, close));
  if (!still) more.classList.add('c-print');
  li.append(more);
  if (!still && kbd) { const a = first ? $('a', first) : $('a, button', more); if (a) a.focus({ preventScroll: true }); }
}
function quotes(d, still) {
  const F_ = filt(), qs = [...d.quotes].sort((a, b) => (F_ ? (F_.has(b.lang) - F_.has(a.lang)) : 0));
  const box = h('section', { class: 'qs', 'aria-label': 'What was said' }, h('h5', { text: `What was said · ${plural(qs.length, 'quote', 'quotes')}` }));
  const one = x => {
    const att = h('p', { class: 'q-a' }, h('b', { lang: 'en', text: x.speaker }), x.role ? `, ${x.role}` : '', x.speech === 'reported' ? ' · reported' : '', x.translated ? ' · translated' : '',
      x.lang !== 'en' ? ' · ' : '', x.lang !== 'en' ? ln(x.lang) : null, ` · ${x.outlet}`, x.at ? ' · ' : '', x.at ? h('time', { class: 'mono', datetime: x.at, text: hm(Date.parse(x.at)) }) : null);
    const words = x.speech === 'reported' ? h('p', { class: 'rp', lang: x.lang, dir: dirOf(x.lang), text: x.quote }) : h('blockquote', { lang: x.lang, dir: dirOf(x.lang), text: (x.lang === 'en' ? '“' : '') + x.quote + (x.lang === 'en' ? '”' : '') });
    return h('figure', { class: 'q' + (still ? '' : ' c-print') }, words, att);
  };
  qs.slice(0, QUOTES_OPEN).forEach(x => box.append(one(x)));
  if (qs.length > QUOTES_OPEN) { const b = h('button', { class: 'c-q t press', type: 'button', text: `All ${qs.length} quotes` }); b.onclick = () => { const f = qs.slice(QUOTES_OPEN).map(one); b.replaceWith(...f); }; box.append(h('p', {}, b)); }
  return box;
}
function collapse(li, d, fromFoot, quiet) {
  const y = Number(li.dataset.y);
  OPEN.delete(d.id); $$('[data-x]', li).forEach(x => x.remove()); $$('.e-more', li).forEach(x => x.remove());
  const b = $('.e-op', li); if (b) { b.setAttribute('aria-expanded', 'false'); const F_ = filt(), mine = F_ ? d.R.filter(r => F_.has(r.lang)) : d.R; $('.lb', b).textContent = openLabel(d, d.R.length - Math.min(mine.length, AT_REST), d.quotes.length); }
  if (quiet) return;
  if (fromFoot) { const top = li.getBoundingClientRect().top; if (top < 0 || !Number.isFinite(y)) scrollBy(0, top - (Number.isFinite(y) ? y : 80)); }
  if (b) b.focus({ preventScroll: true });
  $('#line-st').textContent = 'Closed';
}

/* ---- the jump (stories longer than one page): every day label opens it; months, then their days; chosen = load and go ---- */
function jumpBtn(label) { const b = h('button', { class: 'c-q press', type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' }, h('span', { text: label }), icon('chevron', true)); b.onclick = () => jumpPanel(b, null); return b; }
function jumpPanel(from, at) {
  const ra = readAt(), rows = [], go = (i, why) => async () => { if (await closePop(false)) jumpTo(i, why); };
  const row = (text, n, fn, cur) => { const b = h('button', { class: 'c-opt press', type: 'button', 'aria-current': cur ? 'true' : null }, h('span', { text }), n ? h('span', { class: 'n', text: n }) : null); b.onclick = fn; return b; };
  rows.push(row('The latest', F.dm.format(D[0].t), go(0, 'latest')));
  if (ra != null) { const k = D.findIndex(d => d.t <= ra); if (k > 0) rows.push(row('Where you read up to', `${F.dm.format(ra)} ${hm(ra)}`, go(k, 'read'))); }
  rows.push(row('Began', F.dm.format(D[N - 1].t), go(N - 1, 'began')));
  const months = []; D.forEach(d => { const m = monKey(d.t); let g = months[months.length - 1]; if (!g || g.key !== m) months.push(g = { key: m, t: d.t, days: [] }); const dd = g.days[g.days.length - 1]; if (!dd || dd.day !== d.day) g.days.push({ day: d.day, i: d.i, t: d.t, n: 1 }); else dd.n++; });
  const curM = at != null ? monKey(D[at].t) : months[0].key;
  months.forEach(g => {
    const n = g.days.reduce((a, x) => a + x.n, 0), list = h('div', { class: 'jp-days', hidden: g.key !== curM });
    const mb = h('button', { class: 'c-opt press jp-m', type: 'button', 'aria-expanded': String(g.key === curM) }, h('span', { text: F.mon.format(g.t) }), h('span', { class: 'n', text: plural(n, 'development', 'developments') }), icon('chevron', true));
    mb.onclick = () => { const o = mb.getAttribute('aria-expanded') !== 'true'; mb.setAttribute('aria-expanded', String(o)); list.hidden = !o; };
    g.days.forEach(x => list.append(row(F.wdm.format(x.t), String(x.n), go(x.i, 'day'), at != null && D[at].day === x.day)));
    rows.push(mb, list);
  });
  openPop('Jump to a date', [h('div', { class: 'jp' }, ...rows)], from, false);
}
function jumpTo(i, why) {
  const loaded = ensure(i);
  JUMP_TO = why === 'day' || why === 'read' ? D[i].id : null;
  if (loaded || JUMP_TO) { const fresh = new Set(); const r = RANGES.find(([a, b]) => i >= a && i < b); for (let x = r[0]; x < r[1]; x++) fresh.add(x); render(loaded ? fresh : null); }
  const li = $(`.e[data-i="${i}"]`), sec = li && li.closest('.day');
  (why === 'latest' ? $('#unf-h') : why === 'day' ? sec : li).scrollIntoView({ block: 'start' });
  const a = li && $('.e-open', li); if (a) a.focus({ preventScroll: true });
  $('#line-st').textContent = why === 'latest' ? 'The latest development' : `${F.day.format(D[i].t)}`;
}

/* ---- the lens bar: one radio group; a story with no reading under the lens says so in one line (story.md ruling 2) ---- */
let lensReq = 0;
function setLens(l) { const tr = $('#bar .c-track'); S.lens = l; $('#bar').dataset.lens = l; $$('.c-lk', tr).forEach(b => { const on = b.dataset.l === l; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }); seatTo(tr, $(`.c-lk[data-l="${l}"]`, tr)); }
async function chooseLens(l) {
  if (l === S.lens) return; const req = ++lensReq, tr = $('#bar .c-track'), s = seatOf(tr.firstElementChild), was = S.lens;
  setLens(l); busy(s, true); tr.setAttribute('aria-busy', 'true');
  try { await net(); if (req !== lensReq) return; tr.removeAttribute('aria-busy'); done(s); scope(); }
  catch { if (req !== lensReq) return; tr.removeAttribute('aria-busy'); busy(s, false); setLens(was); say($('#scope'), 'That did not save. Try again.'); }
}
function scope() { const el = $('#scope'); if (S.lens === 'reader') { el.textContent = ''; return; } const p = $(`#bar .c-lk[data-l="${S.lens}"] .c-pane`); el.dataset.lens = S.lens; el.replaceChildren(...[p ? p.cloneNode(true) : null, `No ${LENSES[S.lens]} reading here`].filter(Boolean)); }
$('#bar').addEventListener('click', e => { const b = e.target.closest('.c-lk'); if (b) chooseLens(b.dataset.l); });
$('#bar').addEventListener('keydown', e => {
  const ks = Object.keys(LENSES), k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; let i = ks.indexOf(S.lens);
  if (k == null && e.key !== 'Home' && e.key !== 'End') return; e.preventDefault();
  const d = root.dir === 'rtl' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') ? -k : k;
  i = e.key === 'Home' ? 0 : e.key === 'End' ? ks.length - 1 : (i + d + ks.length) % ks.length;
  chooseLens(ks[i]); $(`.c-lk[data-l="${ks[i]}"]`).focus();
});

/* ---- Share: the status line in place, never a toast ---- */
$('#shareBtn').onclick = async () => {
  const st = $('#share-st'), err = $('#share-e'); err.textContent = '';
  try { await navigator.clipboard.writeText(`https://readprism.news/trending/${ST.slug}`); st.textContent = 'Link copied'; setTimeout(() => { st.textContent = ''; }, ms('--t-hold')); }
  catch { say(err, 'Could not copy the link'); }
};

/* ---- the rail: the other stories that run for days (the four in the data) ---- */
function renderRail() {
  const list = $('#rail-list');
  list.replaceChildren(...Object.entries(DATA.stories).map(([k, s]) => { const a = h('a', { class: 'c-opt press', href: `?story=${k}`, 'aria-current': k === S.story ? 'page' : null }, h('b', { lang: 'en', text: s.label }), h('span', { class: 'n', text: plural(s.counts.developments, 'development', 'developments') }));
    a.onclick = e => { e.preventDefault(); setState('story', k); }; return a; }), seatEl());
}

/* ---- the strip: story, theme, glass, the reader's languages, following and last read, arrival, motion, fail ---- */
function setFail(v) { S.fail = v; $('.c-sw[data-k="fail"]').setAttribute('aria-checked', String(v)); }
function strip() {
  const readSel = $('#ctl-read'), atSel = $('#ctl-at'), opt = (v, t, on) => h('option', { value: v, selected: on, text: t });
  const picks = [1, 3, 12, 45].filter(i => i < N);
  readSel.replaceChildren(opt('', 'No: signed out, not following', !S.readId), ...picks.map(i => opt(D[i].id, `Yes, when “${D[i].title.slice(0, 48)}${D[i].title.length > 48 ? '…' : ''}” came in (${i} new since)`, S.readId === D[i].id)));
  const big = D.reduce((a, d) => (d.R.length > a.R.length ? d : a), D[0]);
  atSel.replaceChildren(opt('', 'From the stories list or an alert: at the top', !S.atId), opt(big.id, `From a shared link to the development with most reports (${big.R.length})`, S.atId === big.id),
    ...(N > 1 && big.i !== N - 1 ? [opt(D[N - 1].id, 'From a shared link to the first development', S.atId === D[N - 1].id)] : []));
}
$('#ctl-read').onchange = e => { S.readId = e.target.value || null; S.follow = S.readId ? 'on' : 'off'; S.remember = S.readId ? 'yes' : null; apply(true); };
$('#ctl-at').onchange = e => { S.atId = e.target.value || null; apply(true); arrive(); };
function setState(k, v) { S[k] = v; if (k === 'glass') glassPicked = true; if (k === 'story') { S.readId = null; S.atId = null; S.follow = 'off'; S.remember = null; } apply(k === 'story' || k === 'langs'); if (k === 'story') scrollTo(0, 0); }
$('.c-ctrls').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.v) { const g = b.closest('.c-grp'); setState(g.dataset.k, b.dataset.v); seatTo(g, b); return; }
  if (b.dataset.k === 'motion') setState('motion', S.motion === 'reduce' ? 'full' : 'reduce');
  if (b.dataset.k === 'fail') setFail(!S.fail);
});
function query() {
  const u = new URLSearchParams(); if (S.story !== 'long') u.set('story', S.story); if (S.theme !== 'dark') u.set('theme', S.theme); if (glassPicked) u.set('glass', S.glass);
  if (S.langs !== 'all') u.set('langs', S.langs); if (S.readId) u.set('read', S.readId); if (S.atId) u.set('at', S.atId); if (S.motion === 'reduce') u.set('motion', 'reduce');
  return '?' + u;
}
function apply(rebuild) {
  root.dataset.theme = S.theme; root.dataset.glass = S.glass; root.dataset.motion = S.motion;
  $$('.c-ctrls .c-grp').forEach(g => $$('button', g).forEach(b => b.setAttribute('aria-pressed', String(S[g.dataset.k] === b.dataset.v))));
  $('.c-sw[data-k="motion"]').setAttribute('aria-checked', String(S.motion === 'reduce'));
  try { history.replaceState(null, '', query()); } catch { /* a file:// refusal: the page still renders */ }
  if (rebuild) {
    const keep = ST && ST === DATA.stories[S.story] ? { R: RANGES, O: OPEN, C: CACHE } : null;
    derive(S.story); if (keep) { RANGES = keep.R; OPEN = keep.O; CACHE = keep.C; }
    if (S.atId) { ensure(IDX.get(S.atId)); OPEN.add(S.atId); CACHE.add(S.atId); }
    document.title = `${ST.label} · comp A · readPrism.news`;
    strip(); renderHead(); renderRail(); render();
  }
  document.fonts.ready.then(() => requestAnimationFrame(replaceAll)); requestAnimationFrame(replaceAll); recount();
}
function arrive() { // a shared link lands on its development, opened in place, with the way to the latest named
  if (!S.atId) return; const li = $(`.e[data-id="${S.atId}"]`); if (!li) return;
  requestAnimationFrame(() => { li.scrollIntoView({ block: 'start' }); const a = $('.e-open', li); if (a) a.focus({ preventScroll: true }); });
}

/* ---- start ---- */
document.addEventListener('DOMContentLoaded', () => {
  $$('svg[data-i]').forEach(s => { s.innerHTML = ICONS[s.dataset.i]; });
  dock();
  if (S.readId) { S.follow = 'on'; S.remember = 'yes'; }
  apply(true); arrive();
  document.fonts.ready.then(() => { replaceAll(); countBlur(); if (S.atId) arrive(); });
});
}
