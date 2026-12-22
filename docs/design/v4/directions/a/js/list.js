import { $, $$, esc, web, icon, n, count, at, dayKey, day, lux, GLASS, SUBJECTS, LANGS, wide } from './util.js';
import { db, state, visible, headline, loadStory } from './data.js';
import { flip } from './motion.js';

const list = $('#list');
let current = null, act = {};

/* On the phone the list has a rhythm: the first story is tall, then photograph, plain glass, photograph. */
function shape(s, i, first) {
  const l = lux(s.outlets);
  if (wide.matches) return 'row';
  if (l < 3) return l === 1 ? 'row bare' : 'row';
  if (i === 0 && first) return 'tall';
  return i % 3 === 1 ? 'field' : 'wide';
}

function pane(s, i, first) {
  const g = GLASS[lux(s.outlets)], sh = shape(s, i, first), h = headline(s), photo = s.photo && (wide.matches || !/field|bare/.test(sh));
  const own = /field|row/.test(sh) || wide.matches;
  const facts = `<p class="facts">${n(s.outlets, 'outlet')}${n(s.languages, 'language')}<time datetime="${s.at}">${at(s.at, today())}</time></p>`;
  return `<a class="pane touch glass ${sh}${own ? ' ' + g : ''}${photo ? '' : ' bare'} lux${lux(s.outlets)}" data-k="${s.slug}" data-s="${s.subject}" style="--i:${i}" href="#/s/${s.slug}"${s.slug === current && wide.matches ? ' aria-current="true"' : ''}>
    ${photo && !own ? img(s, i) : ''}<div class="slab${own ? '' : ` glass ${g}`}"><h2 lang="${h.lang}">${esc(h.text)}</h2>${h.by ? `<span class="said">${esc(h.by)}</span>` : ''}${facts}</div>${photo && own ? img(s, i) : ''}</a>`;
}
const img = (s, i) => `<img src="${web(s.photo[0])}" style="object-position:${esc(s.photo[3])}" alt="" referrerpolicy="no-referrer" decoding="async" ${i > 3 ? 'loading="lazy"' : ''}>`;
const today = () => dayKey(db.stories[0].at);

function rows() {
  const all = visible();
  if (!all.length) return empty();
  if (state.lang === 'en') return all.map((s, i) => pane(s, i, true)).join('');
  const has = all.filter((s) => s.heads[state.lang]), not = all.filter((s) => !s.heads[state.lang]);
  return has.map((s, i) => pane(s, i, true)).join('')
    + (not.length ? `<p class="rest">${count(not.length, 'story', 'stories')} with no report in <span lang="${state.lang}">${LANGS[state.lang][0]}</span></p>` + not.map((s, i) => pane(s, i + 1, false)).join('') : '');
}
function empty() {
  if (state.tab === 'following') return `<div class="empty glass"><h2>You follow no stories yet</h2><p>Open a story and choose Follow. It will wait for you here.</p><button class="pill" data-act="all">See all stories</button></div>`;
  return `<div class="empty glass"><h2>No story matches</h2><p>${state.query ? `Nothing among these ${db.stories.length} stories has “${esc(state.query)}” in a headline.` : 'Choose another subject.'}</p><button class="pill" data-act="all">See all stories</button></div>`;
}
const title = () => (state.tab === 'following' ? 'Following' : state.tab === 'search' ? 'Search' : day.long(today()));
const under = () => {
  const k = visible().length;
  return state.tab === 'search' && !state.query ? 'Any word, in any language' : state.tab === 'following' && !k ? 'Nothing yet' : `${count(k, 'story', 'stories')}, latest first`;
};

/* The number on a subject is how many of the stories now in view it would leave. */
function chipCounts() {
  const base = visible(null);
  $$('.chips .pill', list).forEach((b) => { const c = b.dataset.v ? base.filter((s) => s.subject === b.dataset.v).length : base.length; $('small', b).textContent = c; b.toggleAttribute('data-none', !c); });
}
export function renderList(handlers) {
  if (handlers) act = handlers;
  const subjects = Object.keys(SUBJECTS).map((k) => [k, db.stories.filter((s) => s.subject === k).length]).filter(([, c]) => c).sort((a, b) => b[1] - a[1]);
  const tools = $('.tools');
  list.innerHTML = `<div class="top"><a class="brand" href="#/" aria-label="readPrism.news, all stories"><span>read</span><b>Prism</b><span>.news</span></a>
      <button class="pill lang-btn" data-act="lang" aria-haspopup="menu"><span lang="${state.lang}">${LANGS[state.lang][0]}</span></button></div>
    <div class="masthead"><h1>${title()}</h1><p id="under">${under()}</p></div>
    <label class="find glass"${state.tab === 'search' || wide.matches ? '' : ' hidden style="display:none"'}>${icon.search}<span class="vh">Search stories</span><input type="search" enterkeyhint="search" placeholder="Search stories" value="${esc(state.query)}"><button type="button" data-act="clear" aria-label="Clear search"${state.query ? '' : ' hidden'}>${icon.x}</button></label>
    <div class="chips" role="group" aria-label="Subject"><button class="pill touch glass" data-act="subject" data-v="" aria-pressed="${!state.subject}">All <small>${db.stories.length}</small></button>${
      subjects.map(([k, c]) => `<button class="pill touch glass" data-s="${k}" data-act="subject" data-v="${k}" aria-pressed="${state.subject === k}"><i></i>${SUBJECTS[k]} <small>${c}</small></button>`).join('')}</div>
    <div id="panes-list">${rows()}</div>`;
  if (tools) $('.top', list).append(tools);   // the desktop keeps these controls beside the wordmark
  images(list); chipCounts();
  $('.find input', list)?.addEventListener('input', (e) => { state.query = e.target.value; refresh(); });
}
/* Only the panes change, so the search field keeps its focus and the panes can slide. */
export function refresh() {
  flip(list, '.pane', () => { $('#panes-list').innerHTML = rows(); });
  images(list);
  $('#under').textContent = under();
  $('.find [data-act=clear]', list)?.toggleAttribute('hidden', !state.query);
  chipCounts();
  $$('.chips .pill', list).forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.v || null) === state.subject)));
  focusLight();
}
export function images(root) {
  $$('img', root).forEach((i) => { i.onerror = () => { i.classList.add('gone'); i.closest('.pane,.hero')?.classList.add('bare'); i.closest('.rep')?.classList.remove('pic'); }; });
}
export function markCurrent(slug) {
  current = slug;
  $$('.pane', list).forEach((p) => (p.dataset.k === slug && wide.matches ? p.setAttribute('aria-current', 'true') : p.removeAttribute('aria-current')));
  shelf();
}
const shelf = () => { const p = paneFor(current); if (wide.matches && p) p.scrollIntoView({ block: 'nearest' }); };
export const paneFor = (slug) => $(`.pane[data-k="${CSS.escape(slug)}"]`, list);

/* The room takes the colour of the pane being read. */
let raf = 0;
export function focusLight() {
  if (wide.matches || list.classList.contains('behind')) return;
  raf ||= requestAnimationFrame(() => {
    raf = 0;
    const mid = innerHeight * 0.42;
    let best = null, d = 1e9;
    for (const p of $$('.pane', list)) {
      const r = p.getBoundingClientRect(); if (r.bottom < 0) continue; if (r.top > innerHeight) break;
      const x = Math.max(r.top - mid, mid - r.bottom, 0); if (x < d) { d = x; best = p; }
    }
    if (best) act.light?.(best.dataset.s, db.bySlug.get(best.dataset.k).at);
  });
}
list.addEventListener('scroll', focusLight, { passive: true });
['pointerover', 'pointerdown', 'focusin'].forEach((t) => list.addEventListener(t, (e) => {
  const p = e.target.closest?.('.pane'); if (p) loadStory(p.dataset.k).catch(() => {});
}, { passive: true }));
