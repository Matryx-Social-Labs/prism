import { $, $$, esc, tongue, web, icon, n, count, at, dayKey, day, lux, GLASS, SUBJECTS, LANGS, wide, kind, LOGO } from './util.js';
import { DAYS, db, state, visible, headline, loadStory } from './data.js';
import { flip } from './motion.js';
import { REST } from './ambience.js';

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
  const slim = sh.startsWith('row'), subject = SUBJECTS[s.subject];   // the subject is said in words too: colour alone tells nobody
  const facts = `<p class="facts">${slim ? `<span class="subject">${subject}</span>` : ''}${n(s.outlets, 'outlet')}${slim ? '' : n(s.languages, 'language')}</p>${last(s)}${slim || s.new[1] === h.text ? '' : `<p class="late">${esc(s.new[1])}</p>`}`;
  return `<a class="pane touch glass ${sh}${own ? ' ' + g : ''}${photo ? '' : ' bare'} lux${lux(s.outlets)}" data-k="${s.slug}" data-s="${s.subject}" style="--i:${i}" href="#/s/${s.slug}"${s.slug === current && wide.matches ? ' aria-current="true"' : ''}>
    ${photo && !own ? img(s, i) + soft(s) : ''}<div class="slab${own ? '' : ` glass ${g}`}">${slim ? '' : `<p class="subject">${subject}</p>`}<h2 ${tongue(h.lang, h.text)}>${esc(h.text)}</h2>${said(h)}${facts}</div>${photo && own ? img(s, i) : ''}</a>`;
}
/* A headline lent by a report: whose it is, and the name of the story it stands for. */
export const said = (h) => (h.by ? `<p class="said">${esc(h.by)}</p><p class="said name" lang="en">${esc(h.story)}</p>` : '');
export const soft = (s) => `<i class="soft" data-g="${GLASS[lux(s.outlets)]}" style="--soft:url(${esc(s.photo[5])})"></i>`;
const img = (s, i) => `<img src="${web(s.photo[0])}" style="object-position:${esc(s.photo[3])}" alt="" referrerpolicy="no-referrer" decoding="async" ${i > 3 ? 'loading="lazy"' : ''}>`;
export const today = () => dayKey(db.at);
/* The development the story opens on, and when it was first reported. */
export const last = (s) => `<p class="last">${kind(s.new[0])}<time datetime="${s.at}">${at(s.at, today())}</time></p>`;

function rows() {
  return groups().map(({ head, all }) => (head ? `<h2 class="rest">${head}</h2>` : '') + all.map((s, i) => pane(s, head ? i + 1 : i, !head)).join('')).join('') || empty();
}
/* The stories in view, in the groups and the order both pages show them in. */
export function groups() {
  const all = visible(), told = (s) => state.lang === 'en' || !!s.heads[state.lang], has = all.filter(told), old = has.filter((s) => s.old), not = all.filter((s) => !told(s)), k = (g) => count(g.length, 'story', 'stories');
  return [{ all: has.filter((s) => !s.old) }, { all: old, quiet: true, head: `Earlier: ${k(old)} with no report in the last ${DAYS} days` },
    { all: not, head: `${k(not)} with no report in <span lang="${state.lang}">${LANGS[state.lang][0]}</span>, shown in English` }].filter((g) => g.all.length);
}
export function empty() {
  if (state.tab === 'following') return `<div class="empty glass"><h2>You follow no stories yet</h2><p>Open a story and choose Follow. It will wait for you here.</p><button class="pill" data-act="all">See all stories</button></div>`;
  return `<div class="empty glass"><h2>No story matches</h2><p>${state.query ? `Nothing among these ${db.stories.length} stories has “${esc(state.query)}” in a headline.` : 'Choose another subject.'}</p><button class="pill" data-act="all">See all stories</button></div>`;
}
export const title = () => (state.tab === 'following' ? 'Following' : state.tab === 'search' ? 'Search' : day.long(today()));
export const ordered = () => (state.sort === 'wide' ? 'most widely reported first' : 'latest first');
export const sorter = () => `<div class="seg sort" role="group" aria-label="Order of the stories"><i></i><button data-act="sort" data-v="wide" aria-pressed="${state.sort === 'wide'}">Most reported</button><button data-act="sort" data-v="new" aria-pressed="${state.sort === 'new'}">Latest</button></div>`;
/* The lens under the chosen one of two. It is measured, so it is measured again when the typeface arrives. */
export const lens = (seg) => { const b = seg && $('[aria-pressed=true]', seg), i = seg && $('i', seg); if (!b?.offsetWidth) return; i.style.width = `${b.offsetWidth - 8}px`; i.style.transform = `translateX(${b.offsetLeft + 4}px)`; };
const under = () => {
  const k = visible().length;
  return state.tab === 'search' && !state.query ? 'Any word, in any language' : state.tab === 'following' && !k ? 'Nothing yet' : `${count(k, 'story', 'stories')}<span class="desk">, ${ordered()}</span>`;
};

/* The number on a subject is how many of the stories now in view it would leave. */
export function chipCounts(root) {
  const base = visible(null);
  $$('.chips .pill', root).forEach((b) => { const c = b.dataset.v ? base.filter((s) => s.subject === b.dataset.v).length : base.length; $('small', b).textContent = c; b.toggleAttribute('data-none', !c); b.setAttribute('aria-pressed', String((b.dataset.v || null) === state.subject)); });
}
/* The subjects are the key to the colours and the filter at once. */
export function chips() {
  const has = Object.keys(SUBJECTS).map((k) => [k, db.stories.filter((s) => s.subject === k).length]).filter(([, c]) => c).sort((a, b) => b[1] - a[1]);
  return `<div class="chips" role="group" aria-label="Subject"><button class="pill touch glass" data-act="subject" data-v="" aria-pressed="${!state.subject}">All <small></small></button>${
    has.map(([k]) => `<button class="pill touch glass" data-s="${k}" data-act="subject" data-v="${k}" aria-pressed="${state.subject === k}"><i></i>${SUBJECTS[k]} <small></small></button>`).join('')}</div>`;
}
export const finder = (hide) => `<label class="find glass"${hide ? ' hidden style="display:none"' : ''}>${icon.search}<span class="vh">Search stories</span><input type="search" enterkeyhint="search" placeholder="Search stories" value="${esc(state.query)}"><button type="button" data-act="clear" aria-label="Clear search"${state.query ? '' : ' hidden'}>${icon.x}</button></label>`;
/* A desktop keeps these beside the wordmark, on the front page and on the shelf. */
export const TOOLS = `<div class="tools"><button class="pill sq" data-tab="following" data-toggle></button><button class="pill" data-act="lang" aria-haspopup="menu"></button><button class="pill sq" data-act="look" aria-haspopup="menu" aria-label="Settings" title="Settings">${icon.settings}</button></div>`;
/* While the stories load their places are already there, and if they do not load it is said in the same place. */
export function waitingList() {
  list.innerHTML = `<div class="top">${LOGO}</div><div class="masthead"><h1>Loading</h1></div><div class="chips" aria-hidden="true">${[64, 108, 138, 150].map((w, i) => `<i class="pill glass unlit ghost" style="--i:${i};width:${w}px"></i>`).join('')}</div>
    <div id="panes-list" aria-hidden="true">${['tall', 'wide', 'field', 'wide'].map((k, i) => `<i class="pane glass unlit ghost ${k}" style="--i:${i}"></i>`).join('')}</div>`;
}
export function failedList(html) {
  $('h1', list).textContent = 'Stories'; $('.chips', list).remove(); const all = $('#panes-list', list); all.removeAttribute('aria-hidden'); all.innerHTML = html; $('button', all).focus();
}
export function renderList(handlers) {
  if (handlers) act = handlers;
  list.innerHTML = `<div class="top">${LOGO}
      <button class="pill lang-btn" data-act="lang" aria-haspopup="menu"><span lang="${state.lang}">${LANGS[state.lang][0]}</span></button>${TOOLS}</div>
    <div class="masthead"><button class="pill up" data-act="back">${icon.back}All stories</button><h1>${title()}</h1><p id="under">${under()}</p>${sorter()}</div>
    ${finder(state.tab !== 'search' && !wide.matches)}
    ${chips()}
    <div id="panes-list">${rows()}</div>`;
  chipCounts(list); lens($('.sort', list));
}
/* Only the panes change, so the search field keeps its focus and the panes can slide. */
export function refresh() {
  flip(list, '.pane', () => { $('#panes-list').innerHTML = rows(); });
  $('#under').innerHTML = under();
  chipCounts(list);
  focusLight();
}
/* A photograph that does not load leaves no hole: its pane closes up over the place, or becomes a pane that never had one. */
export const watchPhotos = (root) => root.addEventListener('error', ({ target: i }) => {
  if (i.tagName !== 'IMG') return;
  const place = i.closest('.shot'); if (place || i.closest('.near')) return (place || i).remove();
  i.classList.add('gone'); i.closest('.pane,.hero')?.classList.add('bare'); i.closest('.rep')?.classList.remove('pic');
}, true);
watchPhotos(list);
export function markCurrent(slug) {
  current = slug;
  $$('.pane', list).forEach((p) => (p.dataset.k === slug && wide.matches ? p.setAttribute('aria-current', 'true') : p.removeAttribute('aria-current')));
  shelf();
}
const shelf = () => { const p = paneFor(current); if (wide.matches && p) p.scrollIntoView({ block: 'nearest' }); };
export const paneFor = (slug) => $(`.pane[data-k="${CSS.escape(slug)}"]`, list);

/* The room takes the colour of the pane being read, once the page has come to rest: a new subject restyles the whole page. */
let rest = 0;
export function focusLight(e) {
  if (wide.matches || list.classList.contains('behind')) return;
  clearTimeout(rest);
  rest = setTimeout(() => {
    const mid = innerHeight * 0.42;
    let best = null, d = 1e9;
    for (const p of $$('.pane', list)) {
      const r = p.getBoundingClientRect(); if (r.bottom < 0) continue; if (r.top > innerHeight) break;
      const x = Math.max(r.top - mid, mid - r.bottom, 0); if (x < d) { d = x; best = p; }
    }
    if (best?.dataset.k) act.light?.(best.dataset.s, db.bySlug.get(best.dataset.k).at);
  }, e?.type === 'scroll' ? REST : 0);
}
list.addEventListener('scroll', focusLight, { passive: true });
['pointerover', 'pointerdown', 'focusin'].forEach((t) => list.addEventListener(t, (e) => {
  const p = e.target.closest?.('.pane[data-k]'); if (p) loadStory(p.dataset.k).catch(() => {});
}, { passive: true }));
