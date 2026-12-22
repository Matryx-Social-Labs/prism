import { $, $$, wide, still, saved, icon, node, LANGS, SUBJECTS, say, lightAt, dayKey, MARK } from './util.js';
import { db, state, loadIndex, toggleFollow, visible } from './data.js';
import { renderList, refresh, markCurrent, paneFor, focusLight, lens, waitingList, failedList } from './list.js';
import { renderFront, refreshFront, tileFor, frontLight, waiting, failed } from './front.js';
import { buildStory, forgetLang } from './story.js';
import { buildReport, noteReport, turn } from './report.js';
import { grow, fade, dragDown, followLight, flip } from './motion.js';
import { face, paintTabs, paintLang, mountDays, markDay, followFace } from './dock.js';
import { refract } from './refract.js';
import { watch } from './smooth.js';

const roomy = matchMedia('(min-width:1360px)'), root = document.documentElement, body = document.body, stage = $('#stage'), layerRoot = $('#panes'), list = $('#list'), front = $('#front'), room = $('#room');
let view = null, leaving = null, report = null, storyMove = null, origin = null, quick = false, settled = false, settleBy = 0;

const parse = (h = location.hash) => { const [, , slug, dev, i] = h.split('/'); return { slug: db.bySlug.has(slug) ? slug : null, dev, i: +i || 0 }; };
const light = (s, at) => { room.dataset.s = s; if (at) $('i', room).style.transform = lightAt(at); body.dataset.s = s; saved.set('room', s); $('meta[name=theme-color]').content = getComputedStyle(room).getPropertyValue('--ground'); };
const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width ? r : null; };

/* ---- routes: #/ · #/s/<story> · #/s/<story>/<development>/<report> ---- */
function sync() {
  const r = parse();
  if (r.slug && r.slug !== view?.s.slug) openStory(db.bySlug.get(r.slug)); else if (!r.slug && view) closeStory();
  if (r.slug && r.dev) showReport(r.dev, r.i); else closeReport();
  document.title = view ? `${view.s.label} · readPrism.news` : 'Stories · readPrism.news';
}
/* Three levels: the stories, a story, a report. The browser's history is kept to them, one entry a level, so Back, in the browser or on the page, and Escape
   all go up one. Each entry knows its place (n) and where the levels under it are (null when the reader did not come through them). Another story opened from
   the shelf, or another report from inside a report, takes the place of the one before it. Where the reader was in each entry is kept beside it. */
let entry = history.state;
const places = new Map();
const shelf = () => (wide.matches ? $('#panes-list') : list);
const keep = () => places.set(entry.n, { front: front.scrollTop, list: shelf().scrollTop, s: view?.s, at: view?.place() });
function enter(n, h, { push, typed } = {}) {
  const r = parse(h), was = entry;
  const story = !r.slug ? null : !r.dev ? n : was?.slug === r.slug || !(push || typed) ? was?.story ?? null : null;
  entry = { n, slug: r.slug, list: r.slug ? was?.list ?? null : n, story };
  history[push ? 'pushState' : 'replaceState'](entry, '', h);
}
const go = (h, instead) => {
  if (instead) enter(entry.n, h); else { keep(); enter(entry.n + 1, h, { push: true }); }
  places.delete(entry.n); sync();
};
const back = (up) => { const to = up === '#/' ? entry.list : entry.story; if (to == null || to === entry.n) go(up, true); else history.go(to - entry.n); };
/* Arriving by a link, the levels above it are put behind it. */
function arrive(h = location.hash) {
  const r = parse(h); enter(0, '#/');
  if (r.slug) { enter(1, `#/s/${r.slug}`, { push: true }); if (r.dev) enter(2, h, { push: true }); }
  else if (/^#\/s\//.test(h)) toast('That story is not here');
}
function travel() {
  keep();
  if (history.state) entry = history.state; else { enter(entry.n + 1, location.hash, { typed: true }); places.delete(entry.n); }   // an address typed by hand
  const was = places.get(entry.n), closing = !!report, r = parse();
  sync();
  if (!was) return;
  shelf().scrollTop = was.list; if (!r.slug) front.scrollTop = was.front;
  const v = view; if (v?.s === was.s && !closing && !r.dev) v?.ready.then(() => { if (v === view) v.put(was.at); }, () => { /* the story says itself that its reports did not load */ });
}

/* ---- the front page or the list, to a story ----
   On a desktop a story grows out of its pane on the front page and the shelf of all the stories comes in beside it; from there, stories open from the shelf.
   Going back is the same move the other way, to the front page as it was left. */
const doorFor = (slug) => (wide.matches ? tileFor(slug) : paneFor(slug));
function openStory(s) {
  closeReport(true);
  leaving?.destroy(); leaving = null;
  const old = view, from = origin?.closest?.('.pane,.tile'), box = rect(from), slabBox = box && !(wide.matches && from.matches('.pane')) ? rect($('.slab', from)) : null;
  origin = null;
  if (old && storyMove?.live) storyMove.clear();
  view = buildStory(s, { onDays: (v) => v === view && mountDays(v), onDay: markDay }); leaving = old;
  stage.append(view.el); view.segment(); images0(view.el);
  body.classList.add('in-story'); light(s.subject, s.at); markCurrent(s.slug); shut(false);
  const first = !settled, me = view;
  settleBy = performance.now() + 250;   // the second half of a double tap is not a choice
  load(me);
  storyMove = first || quick ? { done: Promise.resolve(true), clear() {} } : grow(view.el, box, { slab: $('.hero .slab', view.el), fromSlab: slabBox, photo: wide.matches && from?.matches('.tile') && $('img', from) });
  if (old && wide.matches && !quick && !still()) $('.body', old.el).animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' });
  quick = false;
  const mine = storyMove;
  mine.done.then((ok) => { if (!ok || view !== me) return; mine.clear(); if (leaving === old) { old?.destroy(); leaving = null; } (wide.matches ? front : list).classList.add('behind'); });
  if (!first) view.el.focus({ preventScroll: true });
  if (!wide.matches) face('story', { story: s.slug });
}
/* Ask for a story's reports. The story says how that goes in its own place, and the dock says it too, because on a phone its days are the way through. */
function load(v, again) { mountDays(null, 'wait'); v.load(again).catch(() => v === view && mountDays(null, 'failed')); }
const images0 = (el) => { const i = $('.hero img', el); if (i && !still() && wide.matches) i.animate([{ transform: 'scale(1.05)' }, { transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.23,1,.32,1)' }); };

function closeStory() {
  const v = view; if (!v) return;
  closeReport(true); view = null;
  body.classList.remove('in-story'); list.classList.remove('behind'); front.classList.remove('behind'); shut(false);
  const pane = doorFor(v.s.slug), done = () => { v.destroy(); };
  if (wide.matches) { mountDays(null); v.el.inert = true; }
  face('tabs'); markCurrent(null); focusLight(); frontLight();
  if (storyMove?.live) storyMove.reverse().done.then(done);
  else {
    const box = v.el.scrollTop > innerHeight * 0.6 ? null : rect(pane);
    (box ? grow(v.el, box, { slab: $('.hero .slab', v.el), fromSlab: rect($('.slab', pane)), photo: wide.matches && $('img', pane), out: true }) : fade(v.el, 0)).done.then(done);
  }
  storyMove = null; pane?.focus({ preventScroll: true });
}

/* ---- story to report ---- */
const tileOf = (id) => id && $(`[data-rep="${CSS.escape(id)}"]`, view.el);
/* A report can be asked for before its story is here, by a link or a reload. Its pane opens at once and says so. */
async function showReport(devId, i) {
  const v = view;
  if (!v.data) {
    if (report) { report = noteReport(v, 'wait', report); face0(); } else open(noteReport(v, 'wait'));
    try { await v.ready; } catch { if (v === view && report && !report.d) { report = noteReport(v, 'failed', report); face0(); } return; }
    if (v !== view || !report || report.d || parse().dev !== devId) return;
  }
  const d = v.data.devs.find((x) => x.id.startsWith(devId));
  if (!d?.r[i]) { if (report) report = noteReport(v, 'gone', report); else open(noteReport(v, 'gone')); mark(); return face0(); }
  if (report?.d === d) { if (report.i !== i) { report = turn(report, v, i, still() || quick); mark(); face0(); } return; }
  if (report) {   // the way on, from inside the sheet: the same sheet, another report, and the story follows beside it
    report = turn(report, v, i, still(), d); v.show(d, i); mark(); face0();
    return;
  }
  const arrived = !origin && !rect(tileOf(`${d.id}:${i}`)); if (arrived) v.show(d, i);   // by a link: put the story at that report behind it
  open(buildReport(v, d, i)); mark();
}
function open(rep) {
  const tile = origin?.closest?.('.rep,.dev') || tileOf(rep.id), box = rect(tile), me = report = rep; origin = null;
  if (!wide.matches) {
    me.scrim = node(`<div class="scrim" data-act="close" data-s="${view.s.subject}"></div>`); me.mark = node(MARK); layerRoot.append(me.scrim, me.mark); fade(me.scrim, 1);
    dragDown(me.el, { scroller: () => $('.scroll', me.el), handle: 'header', onDismiss: (v) => { if (report) { report.dropped = Math.max(v, .1); back(`#/s/${view.s.slug}`); } } });
  }
  layerRoot.append(me.el); beside(true, tile); shut(true);
  me.move = grow(me.el, box, { round: 18, end: wide.matches ? 36 : '36px 36px 0px 0px' });
  me.move.done.then((ok) => { if (ok && report?.el === me.el) { me.move.clear(); me.el.classList.add('rests'); } });
  me.el.focus({ preventScroll: true });
  face0();
}
/* Beside an open report a story moves over; in a window under 1360 px it is also laid out again, narrower, and what was touched keeps its height on the screen. */
function beside(on, tile) {
  const hold = wide.matches && !roomy.matches && rect(tile)?.top; body.classList.toggle('has-report', on);
  if (typeof hold !== 'number') return;
  const put = () => { if (tile.isConnected) view.el.scrollTop += tile.getBoundingClientRect().top - Math.min(hold, innerHeight - 160); }; put(); requestAnimationFrame(put);
}
/* What is covered cannot be reached: by a report, the story on a phone and the shelf on a desktop; by a story, the front page. */
const shut = (on) => { list.inert = on || (wide.matches && !view); front.inert = !!view; if (view) view.el.inert = on && !wide.matches; };
const face0 = () => { if (!wide.matches) face('report', { report }); };
function mark() { $$('.rep.open', view.el).forEach((e) => e.classList.remove('open')); tileOf(report?.id)?.classList.add('open'); }

function closeReport(now) {
  const r = report; if (!r) return;
  report = null; r.el.classList.remove('rests'); if (view) mark(); beside(false, view && tileOf(r.id)); shut(false);
  r.mark?.remove(); const done = () => { r.el.remove(); r.scrim?.remove(); };
  if (r.scrim && !now) fade(r.scrim, 0);
  const tile = view && tileOf(r.id), box = rect(tile);
  if (box && roomy.matches) box.x -= new DOMMatrix(getComputedStyle($('.body', view.el)).transform).m41;   // where the tile will be once the story has moved back
  if (now) done();
  else if (r.dropped || (!box && !wide.matches)) {
    const y = r.el.getBoundingClientRect().top - (innerHeight - r.el.offsetHeight);
    r.el.animate([{ transform: `translateY(${y}px)` }, { transform: 'translateY(104%)' }], { duration: still() ? 0 : Math.min(320, Math.max(160, (r.el.offsetHeight - y) / (r.dropped || .1))), easing: 'cubic-bezier(.32,.72,0,1)', fill: 'forwards' }).finished.then(done);
  } else if (r.move?.live) r.move.reverse().done.then(done);
  else grow(r.el, box, { round: 18, end: 36, out: true }).done.then(done);
  if (view && !now) { if (!wide.matches) face('story', { story: view.s.slug }); ((tile && $('a', tile)) || view.el).focus({ preventScroll: true }); }
}
const step = (by) => { if (!report?.d) return; const i = report.i + by; if (i < 0 || i >= report.d.r.length) return; go(`#/s/${view.s.slug}/${report.d.id.slice(0, 8)}/${i}`, true); };

/* ---- menus and choices ---- */
let menu = null;
function closeMenu() { if (!menu) return; const { el, by } = menu; menu = null; el.classList.add('shut'); setTimeout(() => el.remove(), still() ? 0 : 200); by.setAttribute('aria-expanded', 'false'); by.focus({ preventScroll: true }); }
function openMenu(by, html, label) {
  if (menu) { const same = menu.by === by; closeMenu(); if (same) return; }
  const el = node(`<div class="menu glass chrome" role="menu" aria-label="${label}">${html}</div>`), b = by.getBoundingClientRect();
  body.append(el);
  const up = b.top > innerHeight - b.bottom, right = b.left + b.width / 2 > innerWidth / 2;
  el.style[up ? 'bottom' : 'top'] = (up ? innerHeight - b.top : b.bottom) + 10 + 'px';
  el.style.maxHeight = `${Math.min(560, (up ? b.top : innerHeight - b.bottom) - 22)}px`;
  el.style[right ? 'right' : 'left'] = Math.max(12, right ? innerWidth - b.right : b.left) + 'px';
  el.style.setProperty('--ox', right ? 'calc(100% - 32px)' : '32px'); el.style.setProperty('--oy', up ? '100%' : '0');
  by.setAttribute('aria-expanded', 'true'); menu = { el, by };
  const more = () => el.toggleAttribute('data-more', el.scrollTop + el.clientHeight < el.scrollHeight - 4); el.addEventListener('scroll', more, { passive: true });
  const on = $('[aria-checked=true]', el) || $('button', el); on.focus({ preventScroll: true }); on.scrollIntoView({ block: 'nearest' }); more();
}
const item = (act, v, label, on, note = '') => `<button role="menuitemradio" aria-checked="${on}" data-act="${act}" data-v="${v}">${label}<small>${note}</small></button>`;
const langItems = () => Object.keys(LANGS).map((k) => [k, db.stories.filter((s) => s.heads[k]).length]).filter(([, c]) => c)
  .map(([k, c]) => item('set-lang', k, `<span lang="${k}">${LANGS[k][0]}</span>`, k === state.lang, k === 'en' ? '' : `${c} of ${db.stories.length}`)).join('');
const lookItems = () => `<h2>Theme</h2>${item('theme', '', 'As the device', !state.look)}${item('theme', 'dark', 'Dark', state.look === 'dark')}${item('theme', 'light', 'Light', state.look === 'light')}
  <h2>Glass</h2>${item('glass', 'clear', 'Clear', state.glass === 'clear', slow ? 'simpler on this device' : '')}${item('glass', 'solid', 'Solid', state.glass === 'solid')}`;
const langLabel = () => paintLang(`<span lang="${state.lang}">${LANGS[state.lang][0]}</span>`);

/* One fallback for every reason not to see through things. A device that cannot scroll live blur smoothly gets a lighter form of the same look: the glass over a photograph
   keeps the photograph's own colours behind it (`.soft`), and only what has the page moving under it, the dock and the bars, is closed. The reader's own choice comes first;
   choosing Clear again asks the device again. */
const less = matchMedia('(prefers-reduced-transparency:reduce)'), sharp = matchMedia('(prefers-contrast:more)'), blurs = CSS.supports('backdrop-filter:blur(1px)') || CSS.supports('-webkit-backdrop-filter:blur(1px)');
let slow = saved.get('slow', false);
function setGlass() { const solid = less.matches || sharp.matches || !blurs || state.glass === 'solid'; root.dataset.glass = solid || slow ? 'solid' : 'clear'; root.toggleAttribute('data-soft', slow && !solid); }
const judge = () => slow || watch('#list,#front,.story', () => { if (root.dataset.glass === 'clear') { slow = true; saved.set('slow', true); setGlass(); } });
/* The theme is the device's until the reader chooses one; it then changes with the device again only if they ask for that. */
const day = matchMedia('(prefers-color-scheme:light)');
function setTheme() {
  const t = state.look || (day.matches ? 'light' : 'dark'); if (t === root.dataset.theme) return;
  const set = () => { root.dataset.theme = t; if (view || room.dataset.s) light(room.dataset.s); };
  if (!document.startViewTransition || still()) return set();
  document.startViewTransition(set);
}
function toast(html) {
  $('.toast')?.remove();
  const t = node(`<div class="toast glass chrome shut">${html}</div>`); body.append(t); t.offsetWidth; t.classList.remove('shut'); say(t.textContent);
  setTimeout(() => { t.classList.add('shut'); setTimeout(() => t.remove(), 400); }, 1900);
}
function follow() { const on = toggleFollow(view.s.slug); view.followLabel(); followFace(view.s.slug); paintTabs(); if (state.tab === 'following') changed(); toast(on ? 'Following this story' : 'No longer following'); }

/* What is shown has changed: by a subject, a word, an order, or what is followed. Both pages show the same stories in the same order. */
function changed() {
  $$('.find input').forEach((i) => { if (i.value !== state.query) i.value = state.query; }); $$('.find [data-act=clear]').forEach((b) => { b.hidden = !state.query; });
  refresh(); refreshFront();
}
const page = () => (wide.matches && !view ? front : list), smooth = () => (still() ? 'auto' : 'smooth');
const redraw = () => { flip(list, '.pane', () => renderList()); refreshFront(); paintTabs(); langLabel(); };

const ACTS = {
  skip: () => $(wide.matches && !view ? '.tile' : '.pane', page())?.focus(),
  sort: (b) => { state.sort = b.dataset.v; saved.set('sort', state.sort); $$('.sort').forEach((g) => { $$('button', g).forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.v === state.sort))); lens(g); }); changed(); },
  back: () => back(report ? `#/s/${view.s.slug}` : '#/'), close: () => back(`#/s/${view.s.slug}`),
  right: () => (report ? step(1) : follow()), follow,
  subject: (b) => { state.subject = b.dataset.v || null; changed(); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: smooth() }); },
  clear: () => { state.query = ''; changed(); $('.find input', page()).focus(); },
  all: () => { state.subject = null; state.query = ''; state.tab = 'stories'; changed(); redraw(); page().scrollTo({ top: 0, behavior: smooth() }); $('.pane,.tile', page())?.focus({ preventScroll: true }); },
  lang: (b) => openMenu(b, langItems(), 'Reading language'), look: (b) => openMenu(b, lookItems(), 'Settings'),
  'set-lang': (b) => { state.lang = b.dataset.v; saved.set('lang', state.lang); closeMenu(); redraw(); if (view) { const s = view.s; view.destroy(); view = null; forgetLang(); if (wide.matches) { quick = true; openStory(s); } } $$('[data-act=lang]').find((b) => b.offsetWidth)?.focus({ preventScroll: true }); },
  theme: (b) => { closeMenu(); state.look = b.dataset.v || null; saved.set('look', state.look); setTheme(); }, glass: (b) => { state.glass = b.dataset.v; saved.set('glass', state.glass); if (slow && state.glass === 'clear') { slow = false; saved.set('slow', false); judge(); } setGlass(); closeMenu(); },
  retry: () => { load(view, true); sync(); }, restart: () => start(true),
  'reports-lang': (b) => openMenu(b, view.langItems(item), 'Language of the reports'), 'pick-lang': (b) => { closeMenu(); view.pick('lang', b.dataset.v); },
};
function tab(k, by) {
  if (k === 'settings') return openMenu(by, lookItems(), 'Settings');
  const same = state.tab === k;
  if (same && !by.hasAttribute('data-toggle')) return list.scrollTo({ top: 0, behavior: smooth() });
  state.tab = same ? 'stories' : k; state.query = ''; state.subject = null;
  redraw(); page().scrollTop = 0; focusLight();
  if (k === 'search') $('.find input', list)?.focus(); else if (document.activeElement === body) $('[data-toggle]', page())?.focus({ preventScroll: true });
}

document.addEventListener('click', (e) => {
  const act = e.target.closest('[data-act]'), t = e.target.closest('[data-tab]'), st = e.target.closest('[data-step]'), link = e.target.closest('a[href^="#/"]');
  if (menu && !e.target.closest('.menu')) { e.preventDefault(); return closeMenu(); }   // a tap outside only closes
  if (performance.now() < settleBy && e.target.closest('.story')) return e.preventDefault();
  if (act) return ACTS[act.dataset.act]?.(act);
  if (t) return tab(t.dataset.tab, t);
  if (st) return step(+st.dataset.step);
  if (link && !e.metaKey && !e.ctrlKey) {
    e.preventDefault(); origin = link;
    const h = link.getAttribute('href');
    if (h === '#/') { if (view) return back('#/'); if (wide.matches) return ACTS.all(); return list.scrollTo({ top: 0, behavior: smooth() }); }
    if (h !== location.hash) go(h, !!link.closest('.report') || (!!view && link.matches('.pane')));
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (menu) return closeMenu(); if (report) return back(`#/s/${view.s.slug}`); if (parse().slug && !e.target.matches('input')) return back('#/'); }
  if (menu && e.key === 'Tab') { e.preventDefault(); return closeMenu(); }
  if (menu && /Arrow(Up|Down)|Home|End/.test(e.key)) {
    e.preventDefault(); const b = $$('button', menu.el), i = b.indexOf(document.activeElement);
    return b[{ Home: 0, End: b.length - 1 }[e.key] ?? (i + (e.key === 'ArrowDown' ? 1 : -1) + b.length) % b.length].focus();
  }
  if (e.target.matches('input')) return;
  if (report && /Arrow(Left|Right)/.test(e.key)) { quick = true; step(e.key === 'ArrowRight' ? 1 : -1); quick = false; }   // a key held down is not to wait for a slide
  if (wide.matches && !view && /^[jk]$/.test(e.key)) { const t = $$('.tile', front), i = t.indexOf(document.activeElement), q = t[i < 0 ? 0 : i + (e.key === 'j' ? 1 : -1)]; q?.focus({ preventScroll: true }); q?.scrollIntoView({ block: 'nearest' }); }
  if (view && wide.matches && !report && /^[jk]$/.test(e.key)) {
    const p = $$('.pane', list), i = p.findIndex((x) => x.dataset.k === view?.s.slug), q = p[i + (e.key === 'j' ? 1 : -1)]; if (q) { q.scrollIntoView({ block: 'nearest' }); quick = true; go(q.getAttribute('href'), true); }
  }
});
wide.addEventListener('change', () => { const s = view?.s; closeReport(true); view?.destroy(); view = null; [list, front].forEach((x) => x.classList.remove('behind')); body.classList.remove('in-story'); storyMove = null; renderFront(); redraw(); mountDays(null); face('tabs'); shut(false); settled = false; if (s && parse().slug) openStory(s); sync(); settled = true; if (!view) { focusLight(); frontLight(); } });
day.addEventListener('change', setTheme);
document.addEventListener('input', (e) => { if (e.target.closest('.find')) { state.query = e.target.value; changed(); } });

/* ---- grain, so wide soft light does not band ---- */
{ const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), im = g.createImageData(128, 128);
  for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); $('#grain').style.backgroundImage = `url(${c.toDataURL()})`; }

/* ---- start ---- */
setGlass(); [less, sharp].forEach((q) => q.addEventListener('change', setGlass)); judge();
/* While the stories load, and if they do not, the page says so where they will stand. "Try again" asks again without leaving the page. */
async function start(again) {
  const room = saved.get('room', null); if (SUBJECTS[room]) light(room);   // a reader who has been here waits in the light they left; before that there is no subject and no colour
  if (wide.matches) waiting(); else waitingList();
  face('tabs'); $('#dock').inert = true; if (again) say('Loading the stories');
  try { await Promise.allSettled([loadIndex(), again && new Promise((r) => setTimeout(r, 500))]).then(([got]) => { if (got.reason) throw got.reason; }); } catch (err) {
    console.error(err);
    return (wide.matches ? failed : failedList)(`<div class="empty glass" role="alert"><h2>The stories did not load</h2><p>${again ? 'They did not load this time either. ' : ''}Check your connection, then try again.</p><button class="pill" data-act="restart">Try again</button></div>`);
  }
  $('#dock').inert = false;
  if (!LANGS[state.lang]) state.lang = 'en';
  if (!still()) body.classList.add('rise');
  renderList({ light }); renderFront({ light }); paintTabs(); langLabel(); shut(false);
  document.fonts.ready.then(() => $$('.sort').forEach(lens));
  const [top] = visible(); light(top.subject, top.at); followLight(document);
  setTimeout(() => body.classList.remove('rise'), 1700);
  $$('#dock .part').forEach((p) => refract(p));
  if (!entry) arrive();
  addEventListener('popstate', travel);
  sync(); settled = true; if (!view) { focusLight(); frontLight(); }
}
start();
