/* Everything round the page: the five places, the room and its light, the panels, messages, and moving between pages. */
import { $, $$, node, icon, LANGS, saved, still, wide, say, lightAt, lightUp, ambience, refract, A } from './sys.js';
import { DAY, pref, setLang, begin, retry } from './data.js';

const root = document.documentElement, S = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">${d}</svg>`;
export const icons = { ...icon,
  today: S('<rect x="3.500" y="4" width="17" height="16.500" rx="4.600" fill="currentColor" opacity=".38"/><path d="M8.100 4h7.800a4.600 4.600 0 0 1 4.600 4.600v.900h-17v-.900A4.600 4.600 0 0 1 8.100 4Z" fill="currentColor"/><rect x="7" y="12.600" width="4.600" height="4.600" rx="1.500" fill="currentColor"/>'),
  you: S('<circle cx="12" cy="8" r="4.300" fill="currentColor"/><path d="M3.800 20.500c.8-4.300 4-6.700 8.200-6.700s7.400 2.400 8.200 6.700Z" fill="currentColor" opacity=".38"/>'),
  menu: S('<path d="M4.500 8.500h15M4.500 15.500h15" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/>') };
/* Direction A's shared logo: the lockup, and the mark alone where the lockup does not fit. "brand" is this folder's hook on it. */
export const brand = '<a class="logo brand" href="#/" aria-label="readPrism.news"><i></i></a>', mark = brand.replace('logo', 'logo mark');
const PLACES = [['today', 'Today', '#/'], ['stories', 'Stories', A], ['search', 'Search', '#search'], ['following', 'Following', '#following'], ['you', 'You', '#you']];

/* ---- navigation ---- */
let form = 'top', where = { kind: 'app' };
/** form: 'top' (a bar across the top) or 'rail' (down the left edge), from 1000 px. Under that it is always the bar under the thumb. */
export function mount(f = 'top') {
  form = f; root.dataset.nav = f;
  document.body.insertAdjacentHTML('afterbegin', `<button class="skip" type="button">Skip to the content</button>`);
  $('.skip').onclick = () => { const m = $('main'); m.focus({ preventScroll: true }); m.scrollIntoView(); };
  $('main').before(node('<nav id="nav" aria-label="Primary"></nav>'));
  document.body.append(node('<div class="toast glass chrome shut" aria-hidden="true"></div>'));
  grain(); setGlass(); place(where);
  wide.addEventListener('change', () => place(where));
}
/** What the navigation shows. kind 'app': Today is current. kind 'record': the reader came through Today when `via` is set.
    On a phone a record page swaps the five for: the way back, `act` (html of one <a> or <button> with class "act"), and Menu. */
export function place(next) {
  where = next; const nav = $('#nav'), cur = next.kind === 'app' ? 'page' : next.via ? 'true' : null;
  const here = (k) => (k === 'today' && cur ? ` aria-current="${cur}"` : '');
  if (wide.matches) {
    const link = ([k, l, h]) => (k === 'search' && form === 'top'
      ? `<label class="field">${icons.search}<span class="vh">Search</span><input type="search" placeholder="Search stories, people, places" enterkeyhint="search"></label>`
      : `<a class="pill" href="${h}" data-place="${k}"${here(k)}>${form === 'rail' ? icons[k] : ''}${l}</a>`);
    const [a, b, c, d, e] = PLACES.map(link);
    nav.innerHTML = form === 'rail' ? `<div class="rail glass chrome">${mark}<div class="links">${a + b + c + d + e}</div></div>`
      : `<div class="topbar glass chrome"><div class="links"><div>${brand}${a}${b}</div>${c}<div>${d}${e}</div></div></div>`;
  } else if (next.kind === 'record') {
    nav.innerHTML = `<div class="dock"><div class="parts"><div class="lead glass chrome">${mark}<a class="way" href="#/" data-back aria-label="${wayBack().name}">${icons.back}${wayBack().word}</a></div>${next.act ?? '<span style="flex:1"></span>'}<button class="menu-btn glass chrome" type="button" aria-haspopup="dialog">Menu</button></div></div>`;
  } else {
    nav.innerHTML = `<div class="dock"><div class="places glass chrome">${cur ? '<i class="drop"></i>' : ''}${PLACES.map(([k, l, h]) => `<a href="${h}" data-place="${k}"${here(k)}>${icons[k]}<span>${l}</span></a>`).join('')}</div></div>`;
  }
  $$('.places,.lead,.menu-btn', nav).forEach((e) => refract(e));
}

/** The way back is named for where it goes: Today, or plain "Back" when it leads to another story. */
export const wayBack = () => (history.state?.from === 'record' ? { word: 'Back', name: 'Back' } : { word: 'Today', name: 'Back to Today' });

/* ---- panels ---- */
function sheet(from, title, html) {
  const d = node(`<dialog class="sheet glass" aria-label="${title}">${html}</dialog>`), r = from.getBoundingClientRect(), up = r.top > innerHeight / 2;
  document.body.append(d);
  d.style.cssText = `inset:auto;${up ? `bottom:${innerHeight - r.top + 10}px` : `top:${r.bottom + 10}px`};${r.left > innerWidth / 2 ? `right:${Math.max(16, innerWidth - r.right)}px;--ox:100%` : `left:${Math.max(16, r.left)}px;--ox:0%`};--oy:${up ? '100%' : '0%'}`;
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => { setTimeout(() => d.remove(), 300); from.isConnected && from.focus({ preventScroll: true }); });
  d.showModal(); return d;
}
export function menu(from) {
  const d = sheet(from, 'Menu', PLACES.map(([k, l, h]) => `<a class="row" href="${h}" data-place="${k}"${k === 'today' && where.via ? ' aria-current="true"' : ''}>${icons[k]}${l}</a>`).join(''));
  d.addEventListener('click', (e) => { if (e.target.closest('a')) d.close(); });
}
/* The You page is not drawn yet. Until it is, You opens the three choices this preview needs. */
function you(from) {
  const row = (set, v, l, on, small = '') => `<button class="row" type="button" data-set="${set}" data-v="${v}" aria-pressed="${on}">${l}${small ? `<small>${small}</small>` : ''}</button>`;
  const body = () => `<h2>Look</h2>${row('look', 'dark', 'Dark', root.dataset.theme === 'dark')}${row('look', 'light', 'Light', root.dataset.theme === 'light')}
    <h2>Glass</h2>${row('glass', 'clear', 'Clear', saved.get('glass', 'clear') === 'clear')}${row('glass', 'solid', 'Solid', saved.get('glass', 'clear') === 'solid')}
    <h2>Headlines first in</h2>${Object.entries(LANGS).map(([k, [own, en]]) => row('lang', k, `<span lang="${k}">${own}</span>`, pref.lang === k, k === 'en' ? '' : en)).join('')}`;
  const d = sheet(from, 'You', body());
  d.addEventListener('click', (e) => {
    const b = e.target.closest('[data-set]'); if (!b) return;
    const { set, v } = b.dataset;
    if (set === 'look') { root.dataset.theme = v; saved.set('look', v); }
    if (set === 'glass') { saved.set('glass', v); setGlass(); }
    if (set === 'lang') setLang(v);
    d.innerHTML = body(); $(`[data-set=${set}][data-v=${v}]`, d).focus();
  });
}
document.addEventListener('click', (e) => {
  const p = e.target.closest('[data-place]'), back = e.target.closest('[data-back]');
  if (e.target.closest('.menu-btn')) return menu(e.target.closest('.menu-btn'));
  if (back && history.state?.from) { e.preventDefault(); return history.back(); }
  if (e.target.closest('[data-away]')) { e.preventDefault(); return toast('That day is not in this preview'); }
  if (!p) return;
  const k = p.dataset.place; if (k === 'today' || k === 'stories') return;
  e.preventDefault();
  if (k === 'you') return setTimeout(() => you($(`#nav [data-place=you]`) ?? $('.menu-btn')));
  toast(`${p.textContent.trim()} is not drawn yet`);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.closest('.field')) toast('Search is not drawn yet'); });

/* ---- the room ---- */
let cast = null, img0 = null;
export const room = {
  /** s: the subject; t: the time whose light it is; img: the photograph on screen, or null. */
  set({ s, t, img } = {}) {
    const r = $('#room'), sun = $('.sun', r);
    if (s && document.body.dataset.s !== s) { document.body.dataset.s = s; r.dataset.s = s; img0 = null; }
    if (t) { sun.style.transform = lightAt(t); lightUp(sun, t); }
    cast ??= ambience($$('canvas', r));
    if (img && img !== img0) { img0 = img; cast(img); }
    if (img === null) { img0 = null; $$('canvas', r).forEach((c) => c.classList.remove('on')); }
  },
};
const less = matchMedia('(prefers-reduced-transparency:reduce)'), blurs = CSS.supports('backdrop-filter', 'blur(1px)') || CSS.supports('-webkit-backdrop-filter', 'blur(1px)');
function setGlass() { root.dataset.glass = less.matches || !blurs ? 'solid' : saved.get('glass', 'clear'); }
less.addEventListener('change', setGlass);
function grain() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), im = g.createImageData(128, 128);
  for (let i = 0; i < im.data.length; i += 4) { im.data[i] = im.data[i + 1] = im.data[i + 2] = Math.random() * 255; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); $('#grain').style.backgroundImage = `url(${c.toDataURL()})`; }

/* ---- messages ---- */
let tt = 0;
export function toast(t) { const e = $('.toast'); e.textContent = t; e.classList.remove('shut'); say(t); clearTimeout(tt); tt = setTimeout(() => e.classList.add('shut'), 2600); }
/** The way to the day before and the day after. This preview holds three days; another day says so. */
const HERE = new Set(['2026-12-14', '2026-12-15', '2026-12-16']);
export const dayHref = (date) => (HERE.has(date) ? `href="${date === DAY ? '#/' : `#/day/${date}`}"` : 'href="#/" data-away');
/** A failure, in the block that failed. `again` runs after the state asked for in the address is cleared. */
export function failed(host, title, again, extra = '') {
  host.innerHTML = `<div class="note glass"><h2>${title}</h2>${extra}<button class="pill glass" type="button">Try again</button></div>`;
  const b = $('button', host); b.onclick = () => { b.disabled = true; b.textContent = 'Trying again'; retry(); setTimeout(again, 350); };
  say(title);
}
export async function share(title, hash = location.hash) {
  const url = new URL(hash || '#/', location.href).href;
  if (navigator.share && !wide.matches) { try { await navigator.share({ title, url }); } catch { /* the reader closed it */ } return; }
  try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch { toast('The link could not be copied'); }
}
/** The light under the hand, for anything with class "touch". */
document.addEventListener('pointermove', (e) => { const t = e.target.closest?.('.touch'); if (!t) return; const r = t.getBoundingClientRect(); t.style.setProperty('--x', `${e.clientX - r.left}px`); t.style.setProperty('--y', `${e.clientY - r.top}px`); }, { passive: true });

/* ---- moving between pages ---- */
export function parse() {
  const [, a, b] = location.hash.slice(1).split('/');
  if (a === 'r' && b) return { page: 'record', id: decodeURIComponent(b) };
  return { page: 'today', date: a === 'day' && /^\d{4}-\d\d-\d\d$/.test(b) ? b : DAY };
}
const ys = new Map(), pressed = new Map(); let k = 0, moving = false, now = null, kept = null;
/** Go on to the next story in place of this one: the way back stays where it was. */
export const onward = (hash) => { kept = { from: history.state?.from }; location.replace(hash); };
/** render(route, { from, back }) draws the page and may return a promise; it is given one call at a time. Scroll and focus are put back on the way back.
    `type` names the view transition so a composition can style each way. */
export function router(render) {
  history.scrollRestoration = 'manual';
  if (!history.state) history.replaceState({ k: 0 }, ''); k = history.state.k;
  addEventListener('scroll', () => { if (!moving) ys.set(history.state?.k, scrollY); }, { passive: true });
  /* A story can be linked twice on a page (the seven, and everything below): remember which link was used, so focus returns to that one. */
  document.addEventListener('click', (e) => { const a = e.target.closest('main a[href^="#/r/"]'); if (a) pressed.set(history.state?.k, twins(a.getAttribute('href')).indexOf(a)); }, true);
  const twins = (href) => $$('main a[href^="#/r/"]').filter((a) => a.getAttribute('href') === href);
  const go = async () => {
    const isNew = !history.state, from = now, r = parse(); now = r; moving = true;
    if (isNew) history.replaceState({ k: ++k, from: kept ? kept.from : from && (from.page === 'record' ? 'record' : 'today') }, '');
    kept = null;
    const back = !isNew && !!from, y = back ? ys.get(history.state.k) ?? 0 : 0;
    await swap(async () => { await render(r, { from, back }); scrollTo(0, y); }, back ? 'back' : 'on', !from);
    if (back && from?.page === 'record') { const t = twins(`#/r/${from.id}`); (t[pressed.get(history.state.k)] ?? t[0] ?? $('main')).focus({ preventScroll: true }); } else if (from) $('main').focus({ preventScroll: true });
    moving = false; begin();
  };
  addEventListener('popstate', go);
  addEventListener('today:lang', async () => { const y = scrollY; await render(now, { from: now, back: true, same: true }); scrollTo(0, y); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && now?.page === 'record' && !$('dialog[open]') && !e.defaultPrevented) { if (history.state?.from) history.back(); else location.hash = '#/'; } });
  return go();
}
/** Change the page inside a view transition, or at once with reduced motion. */
export async function swap(fn, type = 'on', plain = false) {
  if (plain || still() || !document.startViewTransition) return fn();
  root.dataset.way = type;
  const t = document.startViewTransition(fn);
  try { await t.updateCallbackDone; } finally { t.finished.finally(() => { delete root.dataset.way; }); }
}
