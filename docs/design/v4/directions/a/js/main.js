import { $, $$, wide, still, saved, icon, node, LANGS, say, lightAt, dayKey } from './util.js';
import { db, state, loadIndex, toggleFollow } from './data.js';
import { renderList, refresh, markCurrent, paneFor, focusLight } from './list.js';
import { buildStory } from './story.js';
import { buildReport, turn } from './report.js';
import { grow, fade, dragDown, followLight, flip } from './motion.js';
import { face, paintTabs, paintLang, mountDays, markDay, followFace } from './dock.js';
import { refract } from './refract.js';

const root = document.documentElement, body = document.body, stage = $('#stage'), layerRoot = $('#panes'), list = $('#list'), room = $('#room');
let view = null, leaving = null, report = null, storyMove = null, origin = null, quick = false, settleBy = 0;

const parse = (h = location.hash) => { const [, , slug, dev, i] = h.split('/'); return { slug: db.bySlug.has(slug) ? slug : null, dev, i: +i || 0 }; };
const light = (s, at) => { room.dataset.s = s; if (at) $('i', room).style.transform = lightAt(at); body.dataset.s = s; $('meta[name=theme-color]').content = getComputedStyle(room).getPropertyValue('--ground'); };
const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width ? r : null; };

/* ---- routes: #/ · #/s/<story> · #/s/<story>/<development>/<report> ---- */
async function sync() {
  const r = parse(), slug = r.slug || (wide.matches ? db.stories[0].slug : null);   // a desktop always has a story open beside the list: at #/ it is the first
  if (slug && slug !== view?.s.slug) openStory(db.bySlug.get(slug)); else if (!slug && view) closeStory();
  const v = view;
  if (r.slug && r.dev) { try { await v?.ready; } catch { return; } if (v === view && parse().dev === r.dev) showReport(r.dev, r.i); } else closeReport();
  document.title = view && r.slug ? `${view.s.label} · readPrism.news` : 'Stories · readPrism.news';
}
/* Each history entry knows how deep it is (n) and how deep the list behind it is (null when the reader came by a link), so the browser's own back and
   forward keep both true. Where the reader was in each entry, in the list and in the story, is kept beside it. */
let entry = history.state;
const places = new Map();
const shelf = () => (wide.matches ? $('#panes-list') : list);
const keep = () => places.set(entry.n, { list: shelf().scrollTop, s: view?.s, at: view?.place() });
const enter = (n, h, how = 'replaceState') => { entry = { n, list: parse(h).slug ? entry?.list ?? null : n }; history[how](entry, '', h); };
const go = (h, instead) => {
  if (instead) enter(entry.n, h); else { keep(); enter(entry.n + 1, h, 'pushState'); places.delete(entry.n); }
  sync();
};
/* One level up: from a report to its story, which is the entry before it; from a story to the list, however many stories were opened since. */
const back = (up) => { const to = up === '#/' ? entry.list : entry.n > 0 ? entry.n - 1 : null; if (to == null) go(up, true); else history.go(to - entry.n); };
function travel() {
  keep();
  if (history.state) entry = history.state; else { enter(entry.n + 1); places.delete(entry.n); }   // an address typed by hand
  const was = places.get(entry.n), from = view?.s.slug, closing = !!report, r = parse();
  sync();
  if (wide.matches && !r.slug) paneFor(from)?.focus({ preventScroll: true });
  if (!was) return;
  shelf().scrollTop = was.list;
  const v = view; if (v?.s === was.s && !closing && !r.dev) v?.ready.then(() => { if (v === view) v.put(was.at); }, () => { /* the story says itself that its reports did not load */ });
}

/* ---- list to story ---- */
function openStory(s) {
  closeReport(true);
  leaving?.destroy(); leaving = null;
  const old = view, from = origin?.closest?.('.pane') || paneFor(s.slug), box = origin ? rect(from) : null, slabBox = box && !wide.matches ? rect($('.slab', from)) : null;
  origin = null;
  if (old && storyMove?.live) storyMove.clear();
  view = buildStory(s, { onDays: (v) => v === view && mountDays(v), onDay: markDay }); leaving = old;
  stage.append(view.el); view.segment(); images0(view.el);
  light(s.subject, s.at); markCurrent(s.slug);
  const first = !old && wide.matches && !box, me = view;
  settleBy = performance.now() + 250;   // the second half of a double tap is not a choice
  view.ready.catch(() => me === view && mountDays(null));
  storyMove = first || quick ? { done: Promise.resolve(true), clear() {} } : grow(view.el, box, { slab: $('.hero .slab', view.el), fromSlab: slabBox });
  if (old && wide.matches && !quick && !still()) $('.body', old.el).animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' });
  quick = false;
  const mine = storyMove;
  mine.done.then((ok) => { if (!ok || view !== me) return; mine.clear(); if (leaving === old) { old?.destroy(); leaving = null; } if (!wide.matches) list.classList.add('behind'); });
  if (!first) view.el.focus({ preventScroll: true });
  if (!wide.matches) face('story', { story: s.slug });
}
const images0 = (el) => { const i = $('.hero img', el); if (i && !still() && wide.matches) i.animate([{ transform: 'scale(1.05)' }, { transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.23,1,.32,1)' }); };

function closeStory() {
  const v = view; if (!v) return;
  closeReport(true); view = null;
  list.classList.remove('behind');
  const pane = paneFor(v.s.slug), done = () => { v.destroy(); };
  face('tabs'); markCurrent(null); focusLight();
  if (storyMove?.live) storyMove.reverse().done.then(done);
  else {
    const box = v.el.scrollTop > innerHeight * 0.6 ? null : rect(pane);
    (box ? grow(v.el, box, { slab: $('.hero .slab', v.el), fromSlab: rect($('.slab', pane)), out: true }) : fade(v.el, 0)).done.then(done);
  }
  storyMove = null; pane?.focus({ preventScroll: true });
}

/* ---- story to report ---- */
const tileOf = (id) => $(`[data-rep="${CSS.escape(id)}"]`, view.el);
function showReport(devId, i) {
  const d = view.data.devs.find((x) => x.id.startsWith(devId)); if (!d?.r[i]) return;
  if (report?.d === d) { if (report.i !== i) { report = turn(report, view, i, still()); mark(); face0(); } return; }
  if (report) {   // the way on, from inside the sheet: the same sheet, another report, and the story follows beside it
    report = turn(report, view, i, still(), d); view.show(d, i); mark(); face0(); $('.scroll', report.el).focus({ preventScroll: true });
    return;
  }
  report = buildReport(view, d, i);
  if (!origin && !rect(tileOf(report.id))) view.show(d, i);   // arrived by a link: put the story at that report behind it
  const tile = origin?.closest?.('.rep,.dev') || tileOf(report.id); origin = null;
  const box = rect(tile), me = report;
  if (!wide.matches) {
    me.scrim = node(`<div class="scrim" data-act="close" data-s="${view.s.subject}"></div>`); layerRoot.append(me.scrim); fade(me.scrim, 1);
    dragDown(me.el, { scroller: () => $('.scroll', me.el), handle: '.grab,header', onDismiss: () => { if (report) { report.dropped = true; back(`#/s/${view.s.slug}`); } } });
  }
  layerRoot.append(report.el); body.classList.add('has-report'); shut(true);
  me.move = grow(report.el, box, { round: 18, end: wide.matches ? 36 : '36px 36px 0px 0px' });
  me.move.done.then((ok) => ok && me.move.clear());
  report.el.focus({ preventScroll: true });
  mark(); face0();
}
/* What the open report covers cannot be reached: the story on a phone, the shelf on a desktop. */
const shut = (on) => { list.inert = on; if (view) view.el.inert = on && !wide.matches; };
const face0 = () => { if (!wide.matches) face('report', { report }); };
function mark() { $$('.rep.open', view.el).forEach((e) => e.classList.remove('open')); tileOf(report.id)?.classList.add('open'); }

function closeReport(now) {
  const r = report; if (!r) return;
  report = null; body.classList.remove('has-report'); shut(false);
  const done = () => { r.el.remove(); r.scrim?.remove(); };
  if (r.scrim && !now) fade(r.scrim, 0);
  const tile = view && tileOf(r.id), box = rect(tile);
  if (box && wide.matches) box.x -= new DOMMatrix(getComputedStyle($('.body', view.el)).transform).m41;   // where the tile will be once the story has moved back
  if (now) done();
  else if (r.dropped || (!box && !wide.matches)) {
    const y = r.el.getBoundingClientRect().top - (innerHeight - r.el.offsetHeight);
    r.el.animate([{ transform: `translateY(${y}px)` }, { transform: 'translateY(104%)' }], { duration: still() ? 0 : 320, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'forwards' }).finished.then(done);
  } else if (r.move?.live) r.move.reverse().done.then(done);
  else grow(r.el, box, { round: 18, end: 36, out: true }).done.then(done);
  if (view && !now) { if (!wide.matches) face('story', { story: view.s.slug }); ((tile && $('a', tile)) || view.el).focus({ preventScroll: true }); }
}
const step = (by) => { if (!report) return; const i = report.i + by; if (i < 0 || i >= report.d.r.length) return; go(`#/s/${view.s.slug}/${report.d.id.slice(0, 8)}/${i}`, true); };

/* ---- menus and choices ---- */
let menu = null;
function closeMenu() { if (!menu) return; const { el, by } = menu; menu = null; el.classList.add('shut'); setTimeout(() => el.remove(), still() ? 0 : 200); by.setAttribute('aria-expanded', 'false'); by.focus({ preventScroll: true }); }
function openMenu(by, html, label) {
  if (menu) { const same = menu.by === by; closeMenu(); if (same) return; }
  const el = node(`<div class="menu glass chrome" role="menu" aria-label="${label}">${html}</div>`), b = by.getBoundingClientRect();
  body.append(el);
  const up = b.top > innerHeight / 2, right = b.left + b.width / 2 > innerWidth / 2;
  el.style[up ? 'bottom' : 'top'] = (up ? innerHeight - b.top : b.bottom) + 10 + 'px';
  el.style[right ? 'right' : 'left'] = Math.max(12, right ? innerWidth - b.right : b.left) + 'px';
  el.style.setProperty('--ox', right ? 'calc(100% - 32px)' : '32px'); el.style.setProperty('--oy', up ? '100%' : '0');
  by.setAttribute('aria-expanded', 'true'); menu = { el, by };
  ($('[aria-checked=true]', el) || $('button', el)).focus({ preventScroll: true });
}
const item = (act, v, label, on, note = '') => `<button role="menuitemradio" aria-checked="${on}" data-act="${act}" data-v="${v}">${label}<small>${note}</small></button>`;
const langItems = () => Object.keys(LANGS).map((k) => [k, db.stories.filter((s) => s.heads[k]).length]).filter(([, c]) => c)
  .map(([k, c]) => item('set-lang', k, `<span lang="${k}">${LANGS[k][0]}</span>`, k === state.lang, k === 'en' ? '' : `${c} of ${db.stories.length}`)).join('');
const lookItems = () => `<h2>Theme</h2>${item('theme', 'dark', 'Dark', root.dataset.theme === 'dark')}${item('theme', 'light', 'Light', root.dataset.theme === 'light')}
  <h2>Glass</h2>${item('glass', 'clear', 'Clear', state.glass === 'clear')}${item('glass', 'solid', 'Solid', state.glass === 'solid')}`;
const langLabel = () => paintLang(`<span lang="${state.lang}">${LANGS[state.lang][0]}</span>`);

/* One fallback for every reason not to see through things. */
const less = matchMedia('(prefers-reduced-transparency:reduce)'), blurs = CSS.supports('backdrop-filter:blur(1px)') || CSS.supports('-webkit-backdrop-filter:blur(1px)');
function setGlass() { root.dataset.glass = less.matches || !blurs ? 'solid' : state.glass; }
function setTheme(t) {
  const set = () => { root.dataset.theme = t; try { localStorage.setItem('a.theme', t); } catch { /* this visit only */ } if (view || room.dataset.s) light(room.dataset.s); };
  if (!document.startViewTransition || still()) return set();
  document.startViewTransition(set);
}
function toast(html) {
  $('.toast')?.remove();
  const t = node(`<div class="toast glass chrome shut">${html}</div>`); body.append(t); t.offsetWidth; t.classList.remove('shut'); say(t.textContent);
  setTimeout(() => { t.classList.add('shut'); setTimeout(() => t.remove(), 400); }, 1900);
}
function follow() { const on = toggleFollow(view.s.slug); view.followLabel(); followFace(view.s.slug); paintTabs(); if (state.tab === 'following') refresh(); toast(on ? 'Following this story' : 'No longer following'); }

const ACTS = {
  back: () => (report ? back(`#/s/${view.s.slug}`) : back('#/')), close: () => back(`#/s/${view.s.slug}`),
  right: () => (report ? step(1) : follow()), follow,
  subject: (b) => { state.subject = b.dataset.v || null; refresh(); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: still() ? 'auto' : 'smooth' }); },
  clear: () => { state.query = ''; $('.find input').value = ''; refresh(); $('.find input').focus(); },
  all: () => { state.subject = null; state.query = ''; state.tab = 'stories'; paintTabs(); renderList(); $('.pane', list)?.focus({ preventScroll: true }); },
  lang: (b) => openMenu(b, langItems(), 'Reading language'), look: (b) => openMenu(b, lookItems(), 'Settings'),
  'set-lang': (b) => { state.lang = b.dataset.v; saved.set('lang', state.lang); closeMenu(); langLabel(); flip(list, '.pane', () => renderList()); if (view) { const s = view.s; view.destroy(); view = null; if (wide.matches) openStory(s); } $$('[data-act=lang]').find((b) => b.offsetWidth)?.focus({ preventScroll: true }); },
  theme: (b) => { closeMenu(); setTheme(b.dataset.v); }, glass: (b) => { state.glass = b.dataset.v; saved.set('glass', state.glass); setGlass(); closeMenu(); },
  retry: () => { const s = view.s; view.destroy(); view = null; openStory(s); },
};
function tab(k, by) {
  if (k === 'settings') return openMenu(by, lookItems(), 'Settings');
  const same = state.tab === k;
  if (same && !by.hasAttribute('data-toggle')) return list.scrollTo({ top: 0, behavior: still() ? 'auto' : 'smooth' });
  state.tab = same ? 'stories' : k; state.query = ''; state.subject = null;
  paintTabs(); flip(list, '.pane', () => renderList()); list.scrollTop = 0; focusLight();
  if (k === 'search') $('.find input')?.focus(); else if (document.activeElement === body) by.focus({ preventScroll: true });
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
    if (h === '#/') { if (wide.matches) return ACTS.all(); return list.scrollTo({ top: 0, behavior: 'smooth' }); }
    if (h !== location.hash) go(h, !!link.closest('.report'));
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
  if (report && /Arrow(Left|Right)/.test(e.key)) step(e.key === 'ArrowRight' ? 1 : -1);
  if (wide.matches && !report && /^[jk]$/.test(e.key)) {
    const p = $$('.pane', list), i = p.findIndex((x) => x.dataset.k === view?.s.slug), q = p[i + (e.key === 'j' ? 1 : -1)]; if (q) { q.scrollIntoView({ block: 'nearest' }); quick = true; go(q.getAttribute('href')); }
  }
});
wide.addEventListener('change', () => { const s = view?.s; closeReport(true); view?.destroy(); view = null; list.classList.remove('behind'); storyMove = null; renderList(); face('tabs'); if (s && parse().slug) openStory(s); sync(); });

/* ---- grain, so wide soft light does not band ---- */
{ const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), im = g.createImageData(128, 128);
  for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); $('#grain').style.backgroundImage = `url(${c.toDataURL()})`; }

/* ---- start ---- */
setGlass(); less.addEventListener('change', setGlass);
try {
  await loadIndex();
  if (!LANGS[state.lang]) state.lang = 'en';
  if (!still()) list.classList.add('rise');
  renderList({ light }); paintTabs(); langLabel(); face('tabs');
  light(db.stories[0].subject, db.stories[0].at); followLight(document);
  setTimeout(() => list.classList.remove('rise'), 1700);
  $$('#dock .part').forEach((p) => refract(p));
  if (!entry) enter(0);
  addEventListener('popstate', travel);
  await sync();
} catch (err) {
  console.error(err); $('#dock').hidden = true; light('', Date.now());
  list.innerHTML = `<div class="empty glass"><h2>The stories did not load</h2><p>Check your connection, then try again.</p><button class="pill" onclick="location.reload()">Try again</button></div>`;
}
