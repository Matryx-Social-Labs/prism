/* One of the seven: its band across the day, and what is said about it when it is the one being read.
   On a phone the band opens where it stands. From 1000 px every band keeps its height and the words stand in the pane beside the day. */
import { $, $$, node, esc, SUBJECTS, LANGS, GLASS, lux, kind, time, day, dayKey, count, wide } from './sys.js';
import { headline, headAttr, photo, midnight, latest, readOf, followed, storyLink, pref, upTo } from './data.js';
import { icons } from './chrome.js';
import { DAY_MIN } from './hours-rule.js';

export const tongue = (l) => LANGS[l]?.[1] ?? l;
export const whose = (h) => h.line.replace(/'s headline(?= in |$)/, '’s headline');
export const followBtn = (slug) => { const on = followed().has(slug); return `<button class="pill follow" type="button" data-follow="${esc(slug)}" aria-pressed="${on}">${on ? icons.followed : icons.follow}<span>${on ? 'Following' : 'Follow'}</span></button>`; };

/* One direct quote: in the reader's language when there is one, said before the day ended, and short enough to be read whole. */
function pick(rec, h, S) {
  const cost = (q) => ([pref.lang, h.lang, 'en'].indexOf(q.lang) + 9) % 9 * 90 + Math.abs(q.text.length - 105) + (q.from?.at && Date.parse(q.from.at) - S < DAY_MIN * 6e4 ? 0 : 200);
  return rec.quotes.filter((q) => !q.reported && !q.translated && q.from).sort((a, b) => cost(a) - cost(b))[0];
}

/** What is known of one story: its marks on the day, its count at midnight and what came later. */
function facts(item, pos, rec, d, S) {
  const h = headline(item), cut = rec && upTo(rec.reports, midnight(d.date)), b = { item, id: item.id, pos, rec, h, cut, d, marks: [], base: 0, in: 0 };
  if (rec) { const seen = new Set(); for (const r of rec.reports) { if (!r.at) continue; const m = Math.floor((Date.parse(r.at) - S) / 6e4), first = !seen.has(r.pub); seen.add(r.pub); if (m < 0) b.base += first ? 1 : 0; else if (m < DAY_MIN) b.marks.push({ m, first, r }); } }
  b.mins = b.marks.map((x) => x.m); b.firsts = b.marks.filter((x) => x.first).map((x) => x.m);
  b.quote = rec && pick(rec, h, S);
  const more = cut && (cut.laterOutlets ? count(cut.laterOutlets, 'more outlet') : cut.laterReports ? count(cut.laterReports, 'more report') : '');
  b.late = more ? `${more} on ${dayKey(item.z) === day.next(d.date) ? day.long(day.next(d.date)) : 'a later day'}` : rec ? '' : latest(item, d.date);
  b.loose = cut?.untimed ? count(cut.untimed, 'report has no certain time', 'reports have no certain time') : '';
  return b;
}

/* ---- the words, the same in both places ---- */
const n = (b) => `<b>${b.rec ? 0 : b.item.o}</b>`;
const seenMark = (b) => `<b class="seen"${readOf(b.d.date).has(b.id) ? '' : ' hidden'}>Read</b>`;
const said = ({ quote: q }) => (q ? `<blockquote class="say"><p lang="${esc(q.lang)}"${q.lang === 'ur' ? ' dir="rtl"' : ''}>“${esc(q.text)}”</p><footer><b>${esc(q.who)}</b>${q.role ? `, ${esc(q.role)}` : ''}<span>${esc(q.from.name)}${q.from.at ? `, ${time(q.from.at)}` : ''}${q.lang === 'en' ? '' : `, ${esc(tongue(q.lang))}`}</span></footer></blockquote>` : '');
const part = ({ item }) => (item.st ? `<div class="part"><p>Part of <a ${storyLink(item.st[0])}>${esc(item.st[1])}</a><span>${count(item.st[2], 'development')}</span></p>${followBtn(item.st[0])}</div>` : '<div class="part"><p>Not part of a longer story</p></div>');
const credit = ({ item }) => (item.p?.[1] ? `<p class="credit">Photo: ${esc(item.p[1])}</p>` : '');
const go = ({ item }) => `<a class="pill go" href="#/r/${esc(item.id)}">Read all ${count(item.r, 'report')}${icons.next}</a>`;
const head = (b) => `<a data-vt="h" href="#/r/${esc(b.id)}">${esc(b.h.text)}</a>`;
export const key = (loose = '') => `<p class="key"><span><i class="bead one in"></i>An outlet’s first report</span><span><i class="bead ring in"></i>A later report from it</span><span class="width"></span>${loose ? `<span>${loose}</span>` : ''}</p>`;
const lane = (b, S, own) => { const to = (Date.parse(b.d.to) - S) / 864e3;
  return `<div class="lane" aria-hidden="true"><div class="ax">${b.marks.map((x) => `<i class="bead ${x.first ? 'one' : 'ring'}"></i>`).join('')}${b.d.whole ? '<i class="base"></i>' : `<i class="base" style="right:${100 - to}%"></i><i class="base yet" style="left:${to}%"></i>`}${own ? '<span class="run"><i class="tide"></i></span>' : ''}</div></div>`; };

export function band(item, pos, rec, d, S) {
  const b = facts(item, pos, rec, d, S), of = d.seven.length;
  b.el = node(wide.matches
    ? `<div class="band" role="tab" id="band-${pos}" aria-controls="read" aria-selected="false" tabindex="-1" data-item="${esc(b.id)}">
      <span class="n">${n(b)}<span class="o">outlets</span></span>
      <span class="hl"><span ${headAttr(b.h)}>${esc(b.h.text)}</span>${seenMark(b)}</span>${lane(b, S)}</div>`
    : `<li class="band glass touch unlit" data-item="${esc(b.id)}">
      <div class="clip"><div class="pic" data-vt="p"></div></div>
      <p class="n">${n(b)}<span><span class="o">outlets</span><span class="by"></span></span></p>
      <h2 ${headAttr(b.h)}>${head(b)}</h2>
      <p class="meta"><span class="pos">${pos} of ${of}</span><span>${SUBJECTS[item.s]}</span>${item.k ? kind(item.k) : ''}${seenMark(b)}</p>
      ${lane(b, S, true)}<p class="late">${esc(b.late)}</p>
      <div class="det" hidden><p class="whose">${esc(whose(b.h))}</p>${rec ? `<p class="new"></p>${key(b.loose)}` : ''}${said(b)}${part(b)}${credit(b)}${go(b)}</div></li>`);
  Object.assign(b, { n: $('.n b', b.el), word: $('.o', b.el), lane: $('.lane', b.el), run: $('.run', b.el), more: $('.det', b.el), link: $('h2 a', b.el), seen: $('.seen', b.el), beads: $$('.lane .bead', b.el) });
  b.view = { n: b.n, word: b.word, by: $('.by', b.el), fresh: $('.new', b.el) };
  return b;
}

/** The pane beside the day: the story being read. */
export function leaf(b) {
  const el = node(`<article class="leaf glass ${GLASS[lux(b.item.o)]}" data-s="${esc(b.item.s)}" data-item="${esc(b.id)}">
    <div class="pic" data-vt="p">${photo(b.item.p, '', true)}${credit(b)}</div>
    <p class="n">${n(b)}<span><span class="o">outlets</span><span class="by"></span><span class="tongues"></span></span></p>
    <h2 ${headAttr(b.h)}>${head(b)}</h2>
    <p class="meta"><span class="whose">${esc(whose(b.h))}</span><span>${b.pos} of ${b.d.seven.length}</span><span>${SUBJECTS[b.item.s]}</span>${b.item.k ? kind(b.item.k) : ''}</p>
    ${said(b)}${part(b)}
    <div class="last">${go(b)}<p class="more">${b.rec ? '<span class="new"></span>' : ''}${b.late ? `<span>${esc(b.late)}</span>` : ''}${b.loose ? `<span>${b.loose}</span>` : ''}</p></div></article>`);
  b.view = { n: $('.n b', el), word: $('.o', el), by: $('.by', el), fresh: $('.new', el), tongues: $('.tongues', el) };
  return el;
}

/* The marks stand in columns one bead wide, so a column is a length of time and never leans. A bead still fills at its own minute. */
const STEPS = [15, 20, 30], ROOM = 6.8;
export function columns(bands, host) {
  const ax = $('.ax', bands[0].lane), w = ax.clientWidth, step = STEPS.find((s) => (w * s) / DAY_MIN >= ROOM) ?? STEPS.at(-1);
  const rows = bands.map((b) => { const high = new Map(); b.at = b.marks.map((x) => { const c = Math.floor(x.m / step), r = high.get(c) ?? 0; high.set(c, r + 1); return [c, r]; }); return Math.max(1, ...high.values()); });
  const pitch = Math.min(10, (w * step) / DAY_MIN, wide.matches ? ax.clientHeight / Math.max(...rows) : 10);   // a phone's lane grows to its tallest column; a band beside the pane does not
  host.style.setProperty('--bead', `${(pitch - 1).toFixed(2)}px`);
  bands.forEach((b, n) => {
    b.el.style.setProperty('--rows', rows[n]);
    b.at.forEach(([c, r], i) => { b.beads[i].style.left = `${(((c + 0.5) * step) / DAY_MIN) * 100}%`; b.beads[i].style.bottom = `${(r * pitch).toFixed(2)}px`; });
  });
  $$('.key .width', host).forEach((e) => { e.textContent = `Each column is ${step} minutes`; });
}
