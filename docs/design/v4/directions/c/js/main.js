import { index, icon, story as load } from './data.js';
import * as list from './list.js';
import * as story from './story.js';
import * as report from './report.js';
import { calm } from './motion.js';

const $ = s => document.querySelector(s), html = document.documentElement;
const listEl = $('#list'), storyEl = $('#story'), nav = $('#nav'), field = $('#q');
let vt = null, ready = false, drawn = false;

// ---- theme: the direction leads light; a choice is kept
const asked = new URLSearchParams(location.search).get('theme');
const kept = () => { try { return localStorage.getItem('c.theme'); } catch { return null; } };
function theme(t, keep) {
  html.dataset.theme = t; $('meta[name=theme-color]').content = t === 'dark' ? '#0c3a3c' : '#4fcfc9';
  document.querySelectorAll('.theme').forEach(b => { b.innerHTML = icon(t === 'dark' ? 'sun' : 'moon'); b.setAttribute('aria-label', t === 'dark' ? 'Use the light theme' : 'Use the dark theme'); });
  if (keep) try { localStorage.setItem('c.theme', t); } catch { /* the choice lasts for this page */ }
  if (ready) { list.paint(); story.measure(); }
}
theme(asked || kept() || 'light');
document.querySelectorAll('.theme').forEach(b => b.addEventListener('click', () => {
  const t = html.dataset.theme === 'dark' ? 'light' : 'dark';
  document.startViewTransition ? document.startViewTransition(() => theme(t, true)) : theme(t, true);
}));

let hush; const live = $('#live');
export function note(text) { clearTimeout(hush); hush = setTimeout(() => { live.textContent = text; }, 350); }

// ---- one address for everything: #/ · #/following · #/s/<story>/<development or @day>/<report>
export function place(hash, push) {
  try { history[push ? 'pushState' : 'replaceState']({ ours: push || history.state?.ours }, '', hash); }
  catch (e) { console.warn('address not updated', e); } // Safari refuses more than a hundred in half a minute; the next one puts it right
}
export function back(v) { if (history.state?.ours) history.back(); else { report.close(typeof v === 'number' ? v : 0); place(location.hash.split('/').slice(0, 4).join('/')); } }
export function go(hash, { from, clear } = {}) {
  if (clear) { field.value = ''; list.filter({ query: '', ...(hash ? { only: false } : {}) }); seek(false); }
  if (hash === null || hash === undefined) return;
  if (hash !== location.hash) place(hash, true);
  return route(from);
}
// With reduced motion nothing carries a name, so the same call is only a short fade (base.css).
const morph = async (change, before, after, still) => {
  if (!document.startViewTransition || still) { await change(); after?.(); return; }
  before?.(); vt = document.startViewTransition(change);
  vt.ready.then(after, () => after?.());
  return vt.finished.catch(() => {}).finally(() => { vt = null; });
};
addEventListener('pointerdown', () => { vt?.skipTransition(); html.classList.remove('keys'); }, true);
addEventListener('keydown', () => html.classList.add('keys'), true); // the stage takes focus by itself, so its ring waits for a key

let turn = 0; // the reader may have gone elsewhere while a story was on its way: only the newest turn may change the page
async function route(from) {
  const direct = !drawn, mine = ++turn, stale = () => mine !== turn; drawn = true;
  const [, kind, slug, at, rep] = location.hash.split('/');
  if (kind === 's') {
    const entry = list.bySlug(slug); if (!entry) return go('#/');
    if (story.current() === slug && !storyEl.hidden) {
      if (rep === undefined) { if (report.isOpen()) report.close(); story.moveTo(at); }
      else { story.standAt(at); story.openReport(rep); }
      return;
    }
    if (report.isOpen()) report.close(); // an address of another story, pasted while a report is open
    const card = from?.querySelector('.face') || list.face(slug), wait = setTimeout(() => card?.classList.add('busy'), 120);
    const got = await load(slug).then(() => true, () => false);
    clearTimeout(wait); card?.classList.remove('busy');
    if (stale()) return;
    if (!got) return fail(slug);
    const seen = card && inView(card) && !calm.matches;
    await morph(async () => {
      if (card) card.style.viewTransitionName = '';
      if (stale()) return;
      storyEl.hidden = false; html.classList.add('in-story'); listEl.inert = nav.inert = $('#top').inert = true;
      await story.show(entry, at);
      if (seen) story.front().style.viewTransitionName = 'face';
      document.title = `${entry.label} · readPrism.news`;
    }, () => { if (seen) card.style.viewTransitionName = 'face'; }, story.unfold, direct); // opened from its address: nothing to move from, so nothing to wait for
    const f = story.front(); if (f) f.style.viewTransitionName = '';
    if (stale()) return;
    if (!document.activeElement || document.activeElement === document.body || listEl.contains(document.activeElement)) $('#stage').focus({ preventScroll: true });
    if (rep !== undefined) story.openReport(rep);
    return;
  }
  const only = kind === 'following';
  tab(only ? 'following' : 'stories');
  if (!storyEl.hidden) {
    const was = story.current(); if (report.isOpen()) report.close();
    const f = story.front(); list.filter({ only }); const card = list.face(was), named = card && !calm.matches;
    if (card && !inView(card)) card.scrollIntoView({ block: 'center', behavior: 'instant' });
    await morph(() => { if (f) f.style.viewTransitionName = ''; if (stale()) return story.unfold(); storyEl.hidden = true; html.classList.remove('in-story'); listEl.inert = nav.inert = $('#top').inert = false; if (named) card.style.viewTransitionName = 'face'; list.paint(); document.title = 'Stories · readPrism.news'; },
      () => { if (f && named) f.style.viewTransitionName = 'face'; if (!calm.matches) story.fold(); });
    if (card) { card.style.viewTransitionName = ''; if (!stale()) card.focus({ preventScroll: true }); }
  } else { list.filter({ only }); }
}
const inView = el => { const b = el.getBoundingClientRect(); return b.bottom > 60 && b.top < innerHeight - 60; };
function fail(slug) { live.textContent = 'This story did not load'; const c = list.face(slug); if (c) { c.classList.add('failed'); c.querySelector('.sum').textContent = 'This story did not load. Tap to try again'; } else go('#/'); }
addEventListener('popstate', () => route());

// ---- the bar: Stories, Following, Search
function tab(name) {
  nav.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-current', b.dataset.tab === name ? 'page' : 'false'));
  slide();
}
function slide() { const on = nav.querySelector('[aria-current=page]'), l = nav.querySelector('.drop'); if (on && l) { l.style.width = on.offsetWidth + 'px'; l.style.transform = `translate3d(${on.offsetLeft}px,0,0)`; } }
function seek(on) { nav.classList.toggle('seeking', on); if (on) field.focus(); else { field.blur(); requestAnimationFrame(slide); } }
nav.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.tab) { scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); go(b.dataset.tab === 'following' ? '#/following' : '#/'); }
  if (b.id === 'seek') seek(true);
  if (b.id === 'unseek') { if (field.value) { field.value = ''; list.filter({ query: '' }); } seek(false); $('#seek').focus(); }
});
field.addEventListener('input', () => { list.filter({ query: field.value }); scrollTo(0, 0); });
field.addEventListener('keydown', e => { if (e.key === 'Escape') $('#unseek').click(); });
$('#leave').addEventListener('click', () => { if (report.isOpen()) report.close(); go(nav.querySelector('[aria-current=page]')?.dataset.tab === 'following' ? '#/following' : '#/'); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && !storyEl.hidden && !report.isOpen()) $('#leave').click(); });
addEventListener('resize', slide);

document.querySelectorAll('[data-i]').forEach(el => { el.insertAdjacentHTML('afterbegin', icon(el.dataset.i)); });
index().then(async d => {
  list.setData(d); ready = true; list.render(); tab('stories');
  route(); requestAnimationFrame(slide);
  const settle = () => { list.paint(); slide(); if (story.shifted()) story.measure(); }; // only the measures wait for the fonts
  document.fonts.addEventListener('loadingdone', settle);
}).catch(e => { console.error(e); listEl.innerHTML = '<div class="none"><p>The stories did not load</p><button class="btn" onclick="location.reload()">Try again</button></div>'; });
