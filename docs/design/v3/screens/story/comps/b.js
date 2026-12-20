/* Prism v3 · the story page · comp B, "beside at every width" (T-083-b). Plain JS over window.STORIES (real data,
   ../data/stories.js) and window.ICONS (../../../directions/shared/icons.js). Controls are comp D's (prototype.css);
   their behaviour is rebuilt here because prototype.js is wired to the prototype's own page. Every duration is read
   from a token. Nothing here invents a number: every count is computed from the data or taken from `counts`. */
'use strict';
{
/* ---- constants. NET_MS is a SIMULATION constant: a fake network round trip, not design (as in prototype.js) ---- */
const LONG_NAME = 32, LONGER_NAME = 52, BEGAN_AFTER = 3; // a name past 32 characters steps down a size, past 52 two; Began prints only when the first development is not already in view
const NET_MS = 500, PAGE = 30, ROWS_ON_LINE = 3, QUIET_DAYS = 7, JUMP_DEVS = 30, JUMP_DAYS = 31, DAY_MS = 86400000;
const CAP_AREA = 25, CAP_ONE = 15; // DESIGN.md Material: live area at most 25% of the screen, no one surface over 15%
const TZ = 'Asia/Kolkata';
const IC = { ...window.ICONS, 'arrow-up-right': '<path d="M7 17L17 7M9 7h8v8"/>', 'chevron-right': '<path d="m9 18 6-6-6-6"/>', 'chevron-up': '<path d="M6 15l6-6 6 6"/>' };
const LANG = { en: ['English', 'English'], hi: ['Hindi', 'हिन्दी'], ml: ['Malayalam', 'മലയാളം'], or: ['Odia', 'ଓଡ଼ିଆ'], ta: ['Tamil', 'தமிழ்'], kn: ['Kannada', 'ಕನ್ನಡ'],
  te: ['Telugu', 'తెలుగు'], ur: ['Urdu', 'اردو'], mr: ['Marathi', 'मराठी'], bn: ['Bengali', 'বাংলা'], as: ['Assamese', 'অসমীয়া'], pa: ['Punjabi', 'ਪੰਜਾਬੀ'], gu: ['Gujarati', 'ગુજરાતી'] };
const LENS_NAME = { reader: 'Reader', cyber: 'Cyber', markets: 'Markets' };
const root = document.documentElement, DATA = window.STORIES, NOW = Date.parse(DATA.read.at_utc);
const wide = matchMedia('(min-width: 1024px)'), anchored = matchMedia('(min-width: 600px)'), short = matchMedia('(max-height: 479.98px)');

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ms = v => parseFloat(getComputedStyle(root).getPropertyValue(v)) || 0;
const wait = n => new Promise(r => setTimeout(r, n));
let kbd = false;
addEventListener('keydown', () => { kbd = true; }, true);
addEventListener('pointerdown', () => { kbd = false; }, true);

function h(tag, a = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(a)) { if (v == null || v === false) continue; if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else el.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c);
  return el;
}
function icon(n, small) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'i' + (small ? ' i--s' : '')); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = IC[n] || ''; return s; }
const seatEl = () => h('span', { class: 'c-seat' }, h('b', { class: 'c-fill' }));
const plural = (n, one, many) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`;
const dirOf = l => (l === 'ur' ? 'rtl' : 'ltr');
const safeUrl = u => (typeof u === 'string' && /^https:\/\//.test(u) ? u : null); // data from outside: only https links go out

/* ---- time, in IST, one format: a day "Tue 15 Dec", a time "06:47"; the zone is said once per list ---- */
const fDay = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' });
const fDayY = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric', month: 'short' });
const fTime = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const fMonth = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, month: 'long' });
const fKey = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const day = iso => fDay.format(new Date(iso)).replace(',', '').replace('Sept', 'Sep');
const dayShort = iso => fDayY.format(new Date(iso)).replace('Sept', 'Sep');
const hm = iso => fTime.format(new Date(iso));
const stamp = iso => `${day(iso)}, ${hm(iso)}`;
const dayKey = iso => fKey.format(new Date(iso));
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / DAY_MS);
const minuteOf = iso => (iso ? Math.floor(Date.parse(iso) / 60000) : null);

/* ---- the reader's state: from the address (allowlisted), changed by the strip ---- */
const q = new URLSearchParams(location.search);
const pick = (k, list, d) => (list.includes(q.get(k)) ? q.get(k) : d);
const S = { story: pick('story', ['long', 'short', 'one', 'quiet'], 'long'), langs: pick('langs', ['all', 'hi', 'en'], 'all'), reader: pick('reader', ['out', 'following'], 'out'),
  read: /^[0-9a-f-]{36}$/.test(q.get('read') || '') ? q.get('read') : null, at: /^[0-9a-f-]{36}$/.test(q.get('at') || '') ? q.get('at') : null, lens: 'reader', open: null, ranges: [[0, PAGE]], jumped: null, showOtherWho: false, showOtherDev: false, followBusy: false };

/* ---- the story, prepared once per choice: per development its mastheads, languages and quotes; per masthead its
   first report (who reported first, and how it spread) ---- */
let ST = null;
function prepare(key) {
  const s = DATA.stories[key], devs = s.developments, pubOf = slug => (s.outlets[slug] || {}).publisher || slug;
  const info = devs.map((d, i) => ({ d, i, pubs: new Set(d.reports.map(r => pubOf(r[0]))), langs: new Set(d.reports.map(r => r[4])), day: dayKey(d.at),
    direct: d.quotes.filter(x => x.speech === 'direct').length, reported: d.quotes.filter(x => x.speech !== 'direct').length }));
  const pubs = new Map();
  devs.forEach((d, i) => d.reports.forEach(r => {
    const p = pubOf(r[0]), t = r[2] ? Date.parse(r[2]) : Infinity, cur = pubs.get(p) || { p, feeds: new Set(), langs: new Set(), n: 0, first: Infinity, at: null, dev: i };
    cur.feeds.add(r[0]); cur.langs.add(r[4]); cur.n++; if (t < cur.first) { cur.first = t; cur.at = r[2]; cur.dev = i; }
    pubs.set(p, cur);
  }));
  const who = [...pubs.values()].map(x => ({ ...x, name: pubName(s, x) })).sort((a, b) => a.first - b.first || a.name.localeCompare(b.name));
  const months = new Map(); info.forEach(x => { const m = x.day.slice(0, 7); months.set(m, (months.get(m) || 0) + 1); });
  const span = daysBetween(info[info.length - 1].day, info[0].day) + 1;
  return { key, s, devs, info, who, months, span, byId: new Map(devs.map((d, i) => [d.id, i])), outletName: slug => (s.outlets[slug] || {}).name || slug };
}
/* a masthead's name: its feeds' shared prefix ("The Hindu — Kerala" and "The Hindu" give "The Hindu"), else the name of
   its busiest feed. shortcut: the API carries no publisher name; ask the API lane for one (b.md, Asks) */
function pubName(s, x) {
  const names = [...x.feeds].map(f => s.outlets[f].name);
  if (names.length === 1) return names[0];
  let p = names.reduce((a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return a.slice(0, i); });
  p = p.replace(/[\s—–-]+$/, '');
  return p.length >= 3 ? p : names[0];
}
const chosen = l => S.langs === 'all' || l === S.langs;
const readTime = () => { if (S.reader !== 'following' || !S.read || !ST.byId.has(S.read)) return null; return Date.parse(ST.devs[ST.byId.get(S.read)].at) + 60000; };
const isNew = iso => { const r = readTime(); return r != null && iso && Date.parse(iso) > r; };
const quietDays = () => Math.floor((NOW - Date.parse(ST.devs[0].at)) / DAY_MS);
const needJump = () => ST.devs.length > JUMP_DEVS || ST.span > JUMP_DAYS;
const oneSourceStory = () => ST.who.length === 1;

/* ---- the count's sentence (DESIGN.md Numbers): "Reported by {k} outlets in {l} languages", at one outlet the words ---- */
function countLine(x, cls) {
  if (x.pubs.size <= 1) return oneSourceStory() ? null : h('p', { class: 'state ' + cls }, h('span', { class: 'ring', 'aria-hidden': 'true' }), 'One source so far');
  return h('p', { class: 'facts ' + cls }, `Reported by ${plural(x.pubs.size, 'outlet', 'outlets')} in ${plural(x.langs.size, 'language', 'languages')}`);
}
const whose = d => (d.by === 'prism' ? "Prism's headline" : `${d.by}'s headline`);
const langOwn = l => h('span', { lang: l, dir: dirOf(l) }, (LANG[l] || [l, l])[1]);

/* ============================== the header ============================== */
function header() {
  const s = ST.s, c = s.counts, quiet = quietDays() >= QUIET_DAYS, first = ST.devs[ST.devs.length - 1];
  const fig = (txt, go, extra) => h('span', { class: 'dp' }, h(go === 'who' ? 'button' : 'a', { class: 'b-fig press', type: go === 'who' ? 'button' : null, href: go === 'who' ? null : '#', 'data-go': go, ...extra }, txt));
  const span = h('p', { class: 'b-span dots' }, h('span', { class: 'dl' },
    fig(plural(c.days, 'day running', 'days running'), 'first'), fig(plural(c.developments, 'development', 'developments'), 'line'),
    // one outlet: the state line below says it, so the figures do not repeat it
    c.outlets > 1 ? fig(plural(c.outlets, 'outlet', 'outlets'), 'who', { 'aria-haspopup': wide.matches ? null : 'dialog', 'aria-controls': wide.matches ? 'pane' : null }) : null,
    c.outlets > 1 ? fig(plural(c.languages, 'language', 'languages'), 'who', { 'aria-haspopup': wide.matches ? null : 'dialog', 'aria-controls': wide.matches ? 'pane' : null }) : null));
  const rt = readTime(), unseen = rt == null ? 0 : ST.devs.filter(d => Date.parse(d.at) > rt).length;
  return h('header', { class: 'b-head' },
    h('h1', { class: 'b-name head' + (s.label.length > LONGER_NAME ? ' b-name--long b-name--longer' : s.label.length > LONG_NAME ? ' b-name--long' : ''), id: 'storyName', lang: 'en' }, s.label),
    span,
    oneSourceStory() ? h('p', { class: 'state' }, h('span', { class: 'ring', 'aria-hidden': 'true' }), `One source so far: ${ST.who[0].name}`) : null,
    quiet ? h('p', { class: 'state b-quiet' }, `Nothing new in ${quietDays()} days.`) : null,
    unseen ? h('p', { class: 'state b-ret' }, `${unseen} new since you read, ${stamp(new Date(rt).toISOString())} IST`) : null,
    ST.devs.length > BEGAN_AFTER ? h('p', { class: 'b-began' }, h('span', { class: 'label' }, 'Began'), ' ', h('span', { class: 'mono' }, day(first.at)), h('br'),
      h('a', { class: 'b-bl', href: '#d-' + first.id, 'data-open': ST.devs.length - 1, lang: 'en' }, first.title)) : null);
}
function followBtn() {
  const on = S.reader === 'following';
  return h('button', { class: 'c-btn out press b-follow', type: 'button', id: 'followBtn', 'data-st': on ? 'on' : 'off' },
    h('span', { class: 'c-lbl' }, h('span', { 'data-s': 'off', class: on ? '' : 'cur' }, 'Follow'), h('span', { 'data-s': 'busyOn' }, 'Following…'),
      h('span', { 'data-s': 'on', class: on ? 'cur' : '' }, icon('check', true), h('span', {}, 'Following')), h('span', { 'data-s': 'busyOff' }, 'Unfollowing…')),
    (() => { const x = seatEl(); if (on) x.classList.add('on'); return x; })());
}

/* ============================== the line ============================== */
function lineSection() {
  return h('section', { class: 'b-unf', 'aria-labelledby': 'hUnf' },
    h('h2', { class: 'sh', id: 'hUnf', tabindex: '-1' }, 'How it unfolded'),
    h('p', { class: 'b-how' }, 'Newest first. Under each development, its reports in the order they were published. Times are IST.'),
    h('p', { class: 'b-nolens', id: 'noLens', role: 'status' }),
    h('div', { class: 'b-linew c-grp', id: 'lineW' }, h('ol', { class: 'b-line', id: 'line' }), seatEl()),
    h('div', { class: 'b-more' }, h('button', { class: 'c-btn out press', type: 'button', id: 'older' }, h('span', { class: 'c-lbl' }, h('span', { class: 'cur', 'data-s': 'idle' }, 'Older developments'), h('span', { 'data-s': 'busy' }, 'Loading…')), seatEl()),
      h('p', { class: 'c-st', id: 'olderSt', role: 'status' }), h('p', { class: 'c-err', id: 'olderErr', role: 'alert' })));
}
function mergeRanges(rs) {
  const a = rs.map(r => [Math.max(0, r[0]), Math.min(ST.devs.length, r[1])]).filter(r => r[1] > r[0]).sort((x, y) => x[0] - y[0]), out = [];
  for (const r of a) { const l = out[out.length - 1]; if (l && r[0] <= l[1]) l[1] = Math.max(l[1], r[1]); else out.push([...r]); }
  return out;
}
const loaded = i => S.ranges.some(r => i >= r[0] && i < r[1]);
function renderLine() {
  S.ranges = mergeRanges(S.ranges);
  const ol = $('#line'), items = [], rt = readTime(); let prevDay = null;
  const top = quietDays();
  if (top >= 1 && top < QUIET_DAYS) items.push(h('li', { class: 'b-gap' }, `${plural(top, 'day', 'days')} without a development`));
  S.ranges.forEach((r, ri) => {
    if (ri > 0) { items.push(gapRow(S.ranges[ri - 1][1], r[0])); prevDay = null; }
    if (S.jumped && S.jumped.idx === r[0]) items.push(returnRow());
    let list = null;
    for (let i = r[0]; i < r[1]; i++) {
      const x = ST.info[i];
      if (x.day !== prevDay) {
        if (prevDay) { const g = daysBetween(x.day, prevDay) - 1; if (g >= 1) items.push(h('li', { class: 'b-gap' }, `${plural(g, 'day', 'days')} without a development`)); }
        list = h('ol', { class: 'b-tl', 'aria-label': day(x.d.at) });
        items.push(h('li', { class: 'b-day' }, dayHead(x), list)); prevDay = x.day;
      }
      list.append(entry(x));
      if (rt != null && Date.parse(x.d.at) > rt && ST.devs[i + 1] && Date.parse(ST.devs[i + 1].at) <= rt) list.append(h('li', { class: 'b-readto' }, h('span', {}, `You read up to here, ${stamp(new Date(rt).toISOString())}`)));
    }
  });
  const end = S.ranges[S.ranges.length - 1][1] >= ST.devs.length;
  if (end) items.push(h('li', { class: 'b-endl' }, 'The story began here.'));
  ol.replaceChildren(...items);
  $('#older').hidden = end;
  placeSeat(true);
}
function dayHead(x) {
  const label = day(x.d.at);
  if (!needJump()) return h('h3', { class: 'b-dh' }, h('span', { class: 'b-dhw' }, label));
  return h('h3', { class: 'b-dh' }, h('button', { class: 'c-q press b-dhb', type: 'button', 'data-day': x.day, 'aria-haspopup': 'dialog', 'aria-label': `${label}. Jump to another date` },
    h('span', {}, label), icon('chevron', true)));
}
function gapRow(from, to) {
  const n = to - from, a = ST.devs[from], b = ST.devs[to - 1];
  return h('li', { class: 'b-hole' }, h('p', {}, `${plural(n, 'development', 'developments')} from ${dayShort(a.at)} back to ${dayShort(b.at)} are not shown.`),
    h('button', { class: 'c-btn out press b-holeb', type: 'button', 'data-from': from }, h('span', { class: 'c-lbl' }, h('span', { class: 'cur', 'data-s': 'idle' }, `Show the next ${Math.min(PAGE, n)}`), h('span', { 'data-s': 'busy' }, 'Loading…')), seatEl()));
}
function returnRow() {
  const j = S.jumped, d = ST.devs[j.idx];
  return h('li', { class: 'b-retl' }, h('p', {}, j.how === 'link' ? `You arrived at a development from ${day(d.at)}.` : `You jumped to ${day(d.at)}.`),
    h('button', { class: 'c-q t press', type: 'button', id: 'toLatest' }, h('span', {}, 'Back to the latest'), seatEl()));
}
function entry(x) {
  const d = x.d, i = x.i, latest = i === 0, quiet = quietDays() >= QUIET_DAYS, sameAsName = latest && d.title === ST.s.label;
  const newWord = isNew(d.at) ? h('span', { class: 'b-new' }, 'New') : null;
  const tline = h('p', { class: 'b-et' }, latest ? h('span', { class: 'b-lat' }, quiet ? 'Last development' : 'Latest') : null, h('time', { class: 'mono', datetime: d.at }, hm(d.at)), newWord);
  const hd = latest ? 'h3' : 'h4';
  const head = h('div', { class: 'b-eh' + (latest ? ' is-latest' : '') }, tline,
    h(hd, { class: 'b-et2' }, h('a', { class: 'b-open', href: '#d-' + d.id, 'data-open': i, 'aria-describedby': sameAsName ? 'storyName' : null },
      sameAsName ? h('span', { class: 'b-named' }, 'The story is named after this development') : h('span', { class: 'b-ht', lang: 'en' }, d.title))),
    sameAsName ? null : h('p', { class: 'whose' }, whose(d)), countLine(x, 'b-ec'));
  const li = h('li', { class: 'b-ent', id: 'e-' + d.id, 'data-i': i }, h('span', { class: 'node' + (x.pubs.size <= 1 ? ' node--one' : ''), 'aria-hidden': 'true' }), head);
  const mine = d.reports.filter(r => chosen(r[4])), shown = mine.slice(0, ROWS_ON_LINE), other = d.reports.length - mine.length;
  if (shown.length) li.append(h('ol', { class: 'reps b-reps', 'aria-label': `First reports of this development` }, shown.map((r, k) => repRow(r, k ? shown[k - 1] : null, d))));
  const f = d.reports[0], none = !shown.length;
  const firstBy = f && !chosen(f[4]) ? `First reported by ${ST.outletName(f[0])}, in ${(LANG[f[4]] || [f[4]])[0]}${f[2] ? `, at ${hm(f[2])}` : ''}.` : '';
  if (none) li.append(h('p', { class: 'facts b-none' }, `No report in ${LANG[S.langs][0]}. ${firstBy}`));
  else if (firstBy) li.append(h('p', { class: 'facts b-first' }, firstBy));
  const opener = openerWords(x, !none && d.reports.length > shown.length, none);
  if (opener || other) li.append(h('p', { class: 'b-ea' }, opener ? h('button', { class: 'c-q t press b-opener', type: 'button', 'data-open': i, 'aria-controls': wide.matches ? 'pane' : 'dock', 'aria-expanded': 'false' }, h('span', {}, opener), icon('chevron-right', true)) : null,
    other && !none ? h('span', { class: 'facts' }, otherWords(d)) : null));
  return li;
}
function otherWords(d) { // "4 in English", or "9 in 5 other languages"
  const rest = d.reports.filter(r => !chosen(r[4])), ls = [...new Set(rest.map(r => r[4]))];
  return `${rest.length} in ${ls.length === 1 ? (LANG[ls[0]] || [ls[0]])[0] : plural(ls.length, 'other language', 'other languages')}`;
}
function openerWords(x, more, none) {
  const k = x.d.reports.length, parts = [];
  if (more) parts.push(`All ${plural(k, 'report', 'reports')}`);
  if (x.direct) parts.push(plural(x.direct, 'quote', 'quotes'));
  if (x.reported) parts.push(`${x.reported} reported`);
  if (!parts.length && !none) return null;
  if (!more) parts.unshift(k === 1 ? 'Its report' : `Its ${k} reports`);
  return parts.join(' · ');
}
/* a report: its time in the gutter (the day too when it differs from the development's), the outlet, the outlet's own
   headline in its script, a link out. A tie in the minute and an undated report have their own words */
function repRow(r, prev, d) {
  const [slug, head, at, url, lang] = r, link = safeUrl(url);
  const tie = prev && at && prev[2] && minuteOf(prev[2]) === minuteOf(at);
  const t = at ? (dayKey(at) !== dayKey(d.at) ? `${dayShort(at)} ${hm(at)}` : hm(at)) : null;
  return h('li', { class: 'b-r' },
    t ? h('span', { class: 'mono', dir: 'ltr' }, t) : h('span', { class: 'b-nt' }, 'No time'),
    h('div', {}, h('p', { class: 'o' }, h('span', { lang: 'en', dir: 'ltr' }, ST.outletName(slug)), tie ? h('span', { class: 'b-tie' }, ' · same minute') : null,
      isNew(at) ? h('span', { class: 'b-new' }, ' New') : null),
      h(link ? 'a' : 'span', { class: 't', href: link, target: link ? '_blank' : null, rel: link ? 'noopener' : null, lang, dir: dirOf(lang), 'aria-describedby': link ? 'extNote' : null }, head, link ? icon('arrow-up-right', true) : null)));
}

/* ============================== beside: the pane (from 1024) and the sheet (under 1024) ============================== */
function whoView(hTag) {
  const rt = readTime(), mine = ST.who.filter(w => [...w.langs].some(chosen)), rest = ST.who.filter(w => ![...w.langs].some(chosen));
  const row = w => h('li', {}, h('button', { class: 'b-wr press', type: 'button', 'data-open': w.dev },
    h('span', { class: 'b-wn' }, h('span', { lang: 'en', dir: 'ltr' }, w.name), h('span', { class: 'b-wl' }, w.langs.size > 3 ? plural(w.langs.size, 'language', 'languages') : [...w.langs].map(langOwn)), rt != null && w.first > rt ? h('span', { class: 'b-new' }, 'New') : null),
    h('span', { class: 'facts' }, w.at ? h('span', { class: 'mono' }, stamp(w.at)) : 'No time', ' · ', plural(w.n, 'report', 'reports'))));
  return [h('div', { class: 'b-pvh' }, h(hTag, { class: 'b-pt2', id: hTag === 'h2' ? 'paneT' : null, tabindex: '-1' }, 'Who reported it'),
    h('p', { class: 'b-how' }, 'Each outlet in the order it first reported this story, and how many reports it has filed. Choose one to open the development it reported first.')),
    h('ol', { class: 'b-who' }, mine.map(row)),
    rest.length ? h('div', { class: 'b-oth' }, S.showOtherWho ? h('ol', { class: 'b-who' }, rest.map(row)) : h('button', { class: 'c-q t press', type: 'button', id: 'showOtherWho' }, h('span', {}, `${plural(rest.length, 'outlet', 'outlets')} in other languages`))) : null].filter(Boolean);
}
function devView(i, hTag, inPane) {
  const x = ST.info[i], d = x.d, latest = i === 0, quiet = quietDays() >= QUIET_DAYS;
  const mine = d.reports.filter(r => chosen(r[4])), other = d.reports.filter(r => !chosen(r[4]));
  const nav = h('div', { class: 'b-pnav' },
    h('button', { class: 'c-q press', type: 'button', 'data-step': '-1', 'aria-disabled': i === 0 ? 'true' : null, 'aria-describedby': i === 0 ? 'navWhy' : null }, icon('chevron-up', true), h('span', {}, 'Newer')),
    h('button', { class: 'c-q press', type: 'button', 'data-step': '1', 'aria-disabled': i === ST.devs.length - 1 ? 'true' : null, 'aria-describedby': i === ST.devs.length - 1 ? 'navWhy' : null }, icon('chevron', true), h('span', {}, 'Older'), seatEl()),
    h('span', { class: 'c-why', id: 'navWhy' }, i === 0 ? 'This is the latest development.' : i === ST.devs.length - 1 ? 'This is where the story began.' : ''),
    inPane ? h('button', { class: 'c-q ic press b-pclose', type: 'button', id: 'paneClose', 'aria-label': 'Close, back to Who reported it' }, icon('close')) : null);
  const list = rs => h('ol', { class: 'reps' }, rs.map((r, k) => repRow(r, k ? rs[k - 1] : null, d)));
  return [nav,
    h('p', { class: 'b-et' }, latest ? h('span', { class: 'b-lat' }, quiet ? 'Last development' : 'Latest') : null, h('span', { class: 'mono' }, stamp(d.at)), isNew(d.at) ? h('span', { class: 'b-new' }, 'New') : null),
    h(hTag, { class: 'b-pvh2', id: hTag === 'h2' ? 'paneT' : null, tabindex: '-1', lang: 'en' }, d.title),
    h('p', { class: 'whose' }, whose(d)), countLine(x, 'b-ec'),
    h('h3', { class: 'b-sub' }, `${plural(d.reports.length, 'report', 'reports')}, in the order they were published`),
    mine.length ? list(mine) : h('p', { class: 'facts' }, `No report in ${LANG[S.langs][0]}.`),
    other.length ? (S.showOtherDev ? h('div', { class: 'b-oth' }, h('h4', { class: 'b-sub b-sub--s' }, `In ${plural(new Set(other.map(r => r[4])).size, 'other language', 'other languages')}`), list(other))
      : h('button', { class: 'c-q t press', type: 'button', id: 'showOtherDev' }, h('span', {}, `${other.length} in ${plural(new Set(other.map(r => r[4])).size, 'other language', 'other languages')}`))) : null,
    d.quotes.length ? h('h3', { class: 'b-sub' }, 'What was said') : null,
    d.quotes.map(quote),
    h('p', { class: 'b-own' }, h('a', { class: 'more-link', href: '#d-' + d.id }, 'This development on its own page', icon('back', true)))];
}
function quote(x) {
  const src = h('span', {}, h('b', {}, x.speaker), x.role ? `, ${x.role}` : '', ' · ', x.lang !== 'en' ? [langOwn(x.lang), ' · '] : null, h('span', { lang: 'en' }, x.outlet), x.at ? [' ', h('span', { class: 'mono', dir: 'ltr' }, hm(x.at))] : null);
  if (x.speech === 'direct') return h('figure', { class: 'qt' }, x.translated ? h('p', { class: 'label' }, 'Translated') : null, h('blockquote', { lang: x.lang, dir: dirOf(x.lang) }, `“${x.quote}”`), h('figcaption', {}, src));
  return h('div', { class: 'said qt' }, h('p', { lang: x.lang, dir: dirOf(x.lang) }, x.quote), h('p', { class: 'label' }, x.translated ? 'Reported speech · translated' : 'Reported speech'), h('p', { class: 'cap' }, src));
}

/* the side: what the pane or the sheet holds. At rest the pane holds Who reported it; the sheet has no rest */
function renderSide(focus) {
  if (wide.matches) {
    $('#dock').hidden = true; root.classList.remove('dock-open');
    $('#pane').replaceChildren(...(S.open == null ? whoView('h2') : devView(S.open, 'h2', true)).filter(Boolean));
    if (focus) { const f = $('#paneT'); f && f.focus({ preventScroll: true }); }
  } else if (S.open != null || S.whoOpen) {
    const dk = $('#dock'), was = !dk.hidden;
    $('#dockT').textContent = S.open == null ? 'Who reported it' : sheetTitle(S.open);
    $('#dockBody').replaceChildren(...(S.open == null ? whoView('h3') : devView(S.open, 'h3', false)).filter(Boolean));
    if (!was) openDock(); else $('#dockBody').scrollTop = 0;
    if (focus) $('#dockBody').focus({ preventScroll: true });
  } else closeDock(false);
  $$('.b-open, .b-opener').forEach(a => { const on = String(S.open) === a.dataset.open; if (a.classList.contains('b-open')) on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); else a.setAttribute('aria-expanded', String(on)); });
  placeSeat(); recount();
}
function sheetTitle(i) { const x = ST.info[i]; return [plural(x.d.reports.length, 'report', 'reports'), x.d.quotes.length ? plural(x.d.quotes.length, 'remark', 'remarks') : null].filter(Boolean).join(' and ') + ` · ${day(x.d.at)}`; }

/* choose a development: it opens beside; the line keeps its scroll, the entry is marked and kept in view */
let opener = null;
async function choose(i, how = 'line') {
  if (i < 0 || i >= ST.devs.length) return;
  if (!loaded(i)) { S.ranges.push([i, i + PAGE]); S.jumped = S.jumped || null; renderLine(); }
  S.open = i; S.showOtherDev = false; S.whoOpen = false;
  renderSide(how !== 'step');
  keepInView(i);
  if (how === 'step') announce(`${i === 0 ? 'Latest' : 'Development'} of ${day(ST.devs[i].at)}: ${ST.devs[i].title}`);
}
function keepInView(i) {
  const el = $(`#e-${ST.devs[i].id} .b-eh`); if (!el) return;
  const r = el.getBoundingClientRect(), topPad = wide.matches ? 64 + 16 : 16;
  const bottom = wide.matches ? innerHeight - 16 : innerHeight - dockHeight() - 16;
  const instant = root.dataset.motion === 'reduce' ? 'auto' : 'smooth';
  if (r.top < topPad || r.top > bottom - 60) scrollTo({ top: scrollY + r.top - topPad, behavior: instant });
}
const dockHeight = () => ($('#dock').hidden ? 0 : $('#dock').getBoundingClientRect().height);
function closeSide(restore) {
  const back = opener; S.open = null; S.whoOpen = false;
  if (wide.matches) renderSide(false); else closeDock(true);
  if (restore && back && back.isConnected) back.focus();
}

/* ---- the sheet under 1024: rises on --t-sheet; not modal, no scrim, so the line stays live above it ---- */
function openDock() {
  const dk = $('#dock'); dk.hidden = false; dk.classList.remove('in', 'tall'); dk.getBoundingClientRect();
  dk.classList.add('in'); root.classList.add('dock-open'); recount();
}
async function closeDock(restoreFocus) {
  const dk = $('#dock'); if (dk.hidden) return;
  dk.classList.remove('in'); S.open = null; S.whoOpen = false; recount();
  await wait(ms('--t-sheet-out'));
  if (dk.classList.contains('in')) return;
  dk.hidden = true; root.classList.remove('dock-open'); placeSeat(); recount();
  $$('.b-open[aria-current]').forEach(a => a.removeAttribute('aria-current')); $$('.b-opener').forEach(a => a.setAttribute('aria-expanded', 'false'));
  if (restoreFocus && opener && opener.isConnected) opener.focus({ preventScroll: true });
}
/* drag the lip: up for the tall height, down to close; released, it settles (a keyboard reader scrolls the body) */
(function dragLip() {
  const lip = $('#dockLip'), dk = $('#dock'); let y0 = null, dy = 0, t0 = 0;
  const FLICK = 0.11; // px per ms: a quick flick settles the sheet whatever the distance
  lip.addEventListener('pointerdown', e => { if (y0 != null || e.target.closest('button')) return; // one finger only
    y0 = e.clientY; dy = 0; t0 = performance.now(); lip.setPointerCapture(e.pointerId); dk.classList.add('drag'); });
  // upward the sheet gives with friction (it has a ceiling), downward it follows the finger
  lip.addEventListener('pointermove', e => { if (y0 == null) return; dy = e.clientY - y0; dk.style.translate = `0 ${dy < 0 ? -Math.sqrt(-dy) * 4 : dy}px`; });
  const end = () => { if (y0 == null) return; const v = dy / Math.max(1, performance.now() - t0); y0 = null; dk.classList.remove('drag'); dk.style.translate = '';
    if (dy > 90 || (dy > 10 && v > FLICK && !dk.classList.contains('tall'))) closeSide(true);
    else if (dy < -50 || v < -FLICK) dk.classList.add('tall'); else if (dy > 30 || v > FLICK) dk.classList.remove('tall');
    setTimeout(recount, ms('--t-sheet')); };
  lip.addEventListener('pointerup', end); lip.addEventListener('pointercancel', end);
})();

/* ---- the lit seat on the chosen entry: travels by transform along the line (DESIGN.md: the seat moves, never fades) ---- */
function placeSeat(instant) {
  const g = $('#lineW'); if (!g) return; const s = g.querySelector(':scope > .c-seat');
  const el = S.open != null ? $(`#e-${ST.devs[S.open].id} .b-eh`) : null;
  if (!el || (!wide.matches && $('#dock').hidden)) { s.classList.remove('on'); return; }
  const gr = g.getBoundingClientRect(), r = el.getBoundingClientRect(), o = !instant && !kbd && s.classList.contains('on') ? s.getBoundingClientRect() : null;
  const x = r.left - gr.left - 12, y = r.top - gr.top - 8, w = r.width + 24, ht = r.height + 16; // the seat stands 12 out at either side, 8 above and below
  s.classList.add('now'); s.style.width = w + 'px'; s.style.height = ht + 'px'; s.style.translate = `${x}px ${y}px`;
  s.style.transform = o ? `translate(${o.left - gr.left - x}px, ${o.top - gr.top - y}px) scale(${o.width / w}, ${o.height / ht})` : '';
  s.getBoundingClientRect(); s.classList.remove('now'); s.style.transform = ''; s.classList.add('on');
}

/* ============================== the jump by date (only on a story that needs it) ============================== */
function jumpBody(month) {
  const cur = S.open != null ? ST.info[S.open].day : ST.info[0].day;
  if (!month) return h('div', { class: 'c-opts c-grp', role: 'list' }, [...ST.months.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([m, n]) =>
    h('button', { class: 'c-opt press', type: 'button', 'data-month': m, 'aria-current': cur.startsWith(m) ? 'true' : null },
      h('span', { class: 'c-pl' }, h('span', { class: 'n' }, h('span', {}, fMonth.format(new Date(m + '-15T00:00:00Z'))), h('span', { class: 'b-cnt' }, plural(n, 'development', 'developments')))), icon('chevron-right', true))));
  const days = [...new Map(ST.info.filter(x => x.day.startsWith(month)).map(x => [x.day, x])).values()];
  return h('div', { class: 'c-opts c-grp' }, h('button', { class: 'c-opt press', type: 'button', 'data-month': '' }, icon('back', true), h('span', {}, 'All months')),
    days.map(x => h('button', { class: 'c-opt press', type: 'button', 'data-jump': x.i, 'aria-current': x.day === cur ? 'true' : null },
      h('span', { class: 'c-pl' }, h('span', { class: 'n' }, h('span', {}, day(x.d.at)), h('span', { class: 'b-cnt' }, plural(ST.info.filter(y => y.day === x.day).length, 'development', 'developments')))))));
}
let jumpFrom = null;
function openJump(from, month) {
  jumpFrom = from || jumpFrom; const title = 'Jump to a date', body = [h('p', { class: 'c-sub' }, 'Only the months and days that hold a development. The line opens at the day you choose, with the latest one tap away.'), jumpBody(month)];
  if (anchored.matches) {
    const d = $('#jumpPop'); d.replaceChildren(h('div', { class: 'c-shh' }, h('h2', { id: 'jumpPT' }, title), closeBtn(() => closeJump(true))), ...body);
    const r = jumpFrom.getBoundingClientRect(), w = Math.min(ms('--sheet-anchor-w'), innerWidth - 24), rtl = root.dir === 'rtl';
    const x = Math.max(12, Math.min(innerWidth - w - 12, rtl ? r.right - w : r.left));
    d.style.left = x + 'px'; d.style.top = (r.bottom + 8 + scrollY) + 'px'; d.style.setProperty('--org', Math.round(r.left + r.width / 2 - x) + 'px top');
    d.classList.toggle('now', kbd); if (!d.open) d.show(); d.getBoundingClientRect(); d.classList.add('in');
    requestAnimationFrame(() => { const f = d.querySelector('[aria-current="true"], .c-opt'); f && f.focus(); });
  } else {
    const d = $('#jumpSheet'); d.replaceChildren(h('div', { class: 'c-lip' }, h('h2', { id: 'jumpT' }, title), closeBtn(() => closeJump(true))), h('div', { class: 'c-shb' }, ...body));
    root.classList.add('modal-open', 'held'); if (!d.open) d.showModal(); d.getBoundingClientRect(); d.classList.add('in');
  }
  jumpFrom.setAttribute('aria-expanded', 'true'); recount();
}
async function closeJump(restore) {
  const p = $('#jumpPop'), s = $('#jumpSheet');
  if (p.open) { p.classList.remove('in'); await wait(p.classList.contains('now') ? 0 : ms('--t-fade-out')); p.close(); }
  if (s.open) { s.classList.remove('in'); await wait(ms('--t-sheet-out')); s.close(); root.classList.remove('modal-open', 'held'); }
  if (jumpFrom) { jumpFrom.setAttribute('aria-expanded', 'false'); if (restore && jumpFrom.isConnected) jumpFrom.focus(); }
  recount();
}
function closeBtn(fn) { const b = h('button', { class: 'c-q ic press', type: 'button', 'aria-label': 'Close' }, icon('close')); b.onclick = fn; return b; }
async function jumpTo(i, how = 'jump') {
  await closeJump(false);
  const dayStart = ST.info.findIndex(x => x.day === ST.info[i].day);
  S.ranges = [[0, PAGE], [dayStart, dayStart + PAGE]]; S.jumped = dayStart >= PAGE ? { idx: dayStart, how } : null;
  renderLine();
  const target = $(`#e-${ST.devs[how === 'link' ? i : dayStart].id}`), hd = target && target.closest('.b-day').querySelector('.b-dh');
  const ret = $('.b-retl'), y = (ret || hd).getBoundingClientRect().top + scrollY - (wide.matches ? 64 + 16 : 16);
  scrollTo({ top: y, behavior: 'auto' });
  if (how === 'link') await choose(i, 'arrive'); else { const b = hd && hd.querySelector('button'); b && b.focus({ preventScroll: true }); }
  announce(how === 'link' ? `Opened at ${day(ST.devs[i].at)}` : `Showing ${day(ST.devs[dayStart].at)}`);
}

/* ============================== actions: busy and done, the D-33 way ============================== */
function actPaint(b, st) {
  const has = $(`.c-lbl > [data-s="${st}"]`, b) ? st : 'idle', s = b.querySelector(':scope > .c-seat');
  $$('.c-lbl > [data-s]', b).forEach(x => x.classList.toggle('cur', x.dataset.s === has));
  if (st === 'busy') { b.setAttribute('aria-busy', 'true'); b.setAttribute('aria-disabled', 'true'); } else { b.removeAttribute('aria-busy'); b.removeAttribute('aria-disabled'); }
  if (s) { s.toggleAttribute('data-busy', st === 'busy'); if (st === 'done') { s.setAttribute('data-done', ''); setTimeout(() => s.removeAttribute('data-done'), ms('--t-fade') + ms('--t-hold') / 3); } }
}
async function act(b, work) {
  if (b.getAttribute('aria-disabled') === 'true') return;
  actPaint(b, 'busy'); await wait(NET_MS); actPaint(b, 'done'); work(); await wait(ms('--t-fade')); if (b.isConnected) actPaint(b, 'idle');
}
function announce(t) { const el = $('#said'); el.textContent = ''; requestAnimationFrame(() => { el.textContent = t; }); }
let toastT = 0;
function toast(t) {
  const el = $('#toast'); clearTimeout(toastT); el.classList.remove('in');
  requestAnimationFrame(() => { el.replaceChildren(icon('check', true), h('span', {}, t)); el.getBoundingClientRect(); el.classList.add('in'); recount();
    toastT = setTimeout(() => { el.classList.remove('in'); recount(); setTimeout(() => { if (!el.classList.contains('in')) { el.replaceChildren(); recount(); } }, ms('--t-toast-out') + 20); }, ms('--t-toast')); });
}
async function follow(b) {
  if (S.followBusy) return; S.followBusy = true;
  const on = b.dataset.st === 'on', s = b.querySelector(':scope > .c-seat'), lbl = st => $$('.c-lbl > [data-s]', b).forEach(x => x.classList.toggle('cur', x.dataset.s === st));
  b.dataset.st = on ? 'busyOff' : 'busyOn'; lbl(b.dataset.st); b.setAttribute('aria-busy', 'true'); b.setAttribute('aria-disabled', 'true'); s.setAttribute('data-busy', '');
  await wait(NET_MS);
  s.removeAttribute('data-busy'); b.removeAttribute('aria-busy'); b.removeAttribute('aria-disabled');
  b.dataset.st = on ? 'off' : 'on'; lbl(b.dataset.st); s.classList.toggle('on', !on);
  S.reader = on ? 'out' : 'following'; S.read = on ? S.read : ST.devs[0].id; // following sets the read mark to now (spec 02): nothing is new yet
  S.followBusy = false; writeUrl(); paintStrip(); toast(on ? 'Unfollowed.' : 'Following');
}

/* ============================== glass: the live layers, counted from the page, capped by tier and width ============================== */
const KEYS = [['jump-lip', '#jumpSheet .c-lip'], ['dlip', '#dock .c-lip'], ['band', '.c-band'], ['mast', '.c-mast'], ['pop', '#jumpPop'], ['toast', '.c-toast']]; // priority order
const capLayers = () => ({ full: wide.matches ? 3 : 2, lean: 1, solid: 0 })[root.dataset.glass] ?? 0;
function live(vw, vh) {
  return KEYS.map(([key, sel], pri) => { const el = $(sel); if (!el) return null; const cs = getComputedStyle(el), bf = cs.backdropFilter || cs.webkitBackdropFilter;
    if (!bf || bf === 'none' || cs.display === 'none' || cs.visibility === 'hidden' || el.closest('[hidden], dialog:not([open])')) return null;
    const r = el.getBoundingClientRect(), w = Math.min(vw, r.right) - Math.max(0, r.left), ht = Math.min(vh, r.bottom) - Math.max(0, r.top);
    return w > 0 && ht > 0 ? { key, pri, pct: w * ht / (vw * vh) * 100 } : null; }).filter(Boolean);
}
function countBlur() {
  const vw = innerWidth, vh = innerHeight; root.classList.remove(...KEYS.map(k => 'cap-' + k[0]));
  if (short.matches) root.classList.add('cap-band');
  let L = live(vw, vh).filter(x => { if (x.pct <= CAP_ONE) return true; root.classList.add('cap-' + x.key); return false; });
  L.sort((a, b) => a.pri - b.pri);
  while (L.length > capLayers() || L.reduce((a, x) => a + x.pct, 0) > CAP_AREA) root.classList.add('cap-' + L.pop().key);
  root.dataset.layers = L.length; root.dataset.live = L.map(x => x.key).join(' ');
  $('#readout').replaceChildren('Blurred layers: ', h('b', {}, String(L.length)), ` (${L.map(x => x.key).join(', ') || 'none'}) · tier ${root.dataset.glass}`, pressMs.length ? ` · last press answered in ${pressMs[pressMs.length - 1]} ms` : '');
}
let rcT = [];
function recount() { rcT.forEach(clearTimeout); requestAnimationFrame(countBlur); rcT = [ms('--t-fade'), ms('--t-sheet') + ms('--t-fade'), ms('--t-toast-in') + 40].map(d => setTimeout(countBlur, d)); }
addEventListener('resize', recount); addEventListener('scrollend', countBlur);

/* ============================== the band and the masthead dock (as the prototype) ============================== */
function dock() { const nav = $('#dests'), bar = $('#bar'); if (wide.matches) { $('.c-slot-d').append(nav); $('.c-slot-b').append(bar); } else $('#band').append(bar, nav); requestAnimationFrame(seatGroups); recount(); }
const bandH = () => { root.style.setProperty('--band-h', (short.matches || wide.matches ? 0 : $('#band').offsetHeight) + 'px'); recount(); };
function seatTo(grp, item, instant) {
  const s = grp.querySelector(':scope > .c-seat'); if (!s) return; if (!item) { s.classList.remove('on'); return; }
  const g = grp.getBoundingClientRect(), r = item.getBoundingClientRect(), o = instant || kbd || !s.classList.contains('on') ? null : s.getBoundingClientRect();
  s.classList.add('now'); s.style.width = r.width + 'px'; s.style.height = r.height + 'px'; s.style.translate = `${r.left - g.left}px ${r.top - g.top}px`;
  s.style.transform = o ? `translate(${o.left + o.width / 2 - r.left - r.width / 2}px, ${o.top + o.height / 2 - r.top - r.height / 2}px) scale(${o.width / r.width}, ${o.height / r.height})` : '';
  s.getBoundingClientRect(); s.classList.remove('now'); s.style.transform = ''; s.classList.add('on');
}
const CHOSEN = ':scope > :is([aria-pressed="true"], [aria-current="page"], [aria-checked="true"])';
function seatGroups() { $$('.c-grp').filter(g => g.offsetParent && g.id !== 'lineW').forEach(g => seatTo(g, g.querySelector(CHOSEN), true)); }
async function chooseLens(sl) {
  const tr = $('#bar .c-track'); if (sl === S.lens) return; S.lens = sl; $('#bar').dataset.lens = sl;
  $$('.c-lk', tr).forEach(b => { const on = b.dataset.l === sl; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
  seatTo(tr, $(`.c-lk[data-l="${sl}"]`, tr)); const s = tr.querySelector(':scope > .c-seat'); s.setAttribute('data-busy', ''); tr.setAttribute('aria-busy', 'true');
  await wait(NET_MS); if (S.lens !== sl) return;
  tr.removeAttribute('aria-busy'); s.removeAttribute('data-busy'); s.setAttribute('data-done', ''); setTimeout(() => s.removeAttribute('data-done'), ms('--t-fade') + ms('--t-hold') / 3);
  paintLens();
}
function paintLens() { // the data carries no lens reading for these stories: under a lens the page says so once, in words
  const el = $('#noLens'); if (!el) return; el.replaceChildren();
  if (S.lens === 'reader') return;
  const pane = $(`#bar .c-lk[data-l="${S.lens}"] .c-pane`).cloneNode(true); pane.classList.add('b-lpane');
  el.dataset.lens = S.lens; el.append(pane, `No ${LENS_NAME[S.lens]} reading here`);
}

/* ============================== the strip ============================== */
function writeUrl() {
  const p = new URLSearchParams(); if (S.story !== 'long') p.set('story', S.story); if (root.dataset.theme !== 'dark') p.set('theme', root.dataset.theme);
  if (q.has('glass') || root.dataset.glass !== root.dataset.gate) p.set('glass', root.dataset.glass); if (S.langs !== 'all') p.set('langs', S.langs);
  if (S.reader !== 'out') { p.set('reader', S.reader); if (S.read) p.set('read', S.read); } if (S.at) p.set('at', S.at); if (root.dataset.motion === 'reduce') p.set('motion', 'reduce');
  history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : ''));
}
function paintStrip() {
  const vals = { story: S.story, theme: root.dataset.theme, glass: root.dataset.glass, langs: S.langs, reader: S.reader };
  $$('.c-strip .c-grp[data-k]').forEach(g => { $$('.c-chip', g).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === vals[g.dataset.k]))); seatTo(g, g.querySelector(CHOSEN), true); });
  const rs = $('#readSel'), opts = [1, 3, 6, 12, 30].filter(k => k < ST.devs.length);
  rs.replaceChildren(...opts.map(k => h('option', { value: ST.devs[k].id }, `${stamp(ST.devs[k].at)} IST (${k} new)`)));
  if (!S.read || !ST.byId.has(S.read)) S.read = ST.devs[Math.min(3, ST.devs.length - 1)].id;
  rs.value = S.read; rs.disabled = S.reader !== 'following';
  const at = $('#atSel'), big = ST.info.reduce((a, x) => (x.d.reports.length > a.d.reports.length ? x : a), ST.info[0]), mid = ST.info[Math.floor(ST.devs.length / 2)], first = ST.info[ST.devs.length - 1];
  const picks = [big, mid, first].filter((x, k, a) => x.i > 0 && a.findIndex(y => y.i === x.i) === k);
  at.replaceChildren(h('option', { value: '' }, 'at the top'), ...picks.map(x => h('option', { value: x.d.id }, `from a shared link to ${day(x.d.at)} (${plural(x.d.reports.length, 'report', 'reports')})`)));
  at.value = S.at && ST.byId.has(S.at) ? S.at : '';
  const m = $('#motionSw'); m.setAttribute('aria-checked', String(root.dataset.motion === 'reduce'));
  $('#sum').textContent = `${ST.s.label.length > 40 ? ST.s.label.slice(0, 39) + '…' : ST.s.label} · ${root.dataset.theme} · ${root.dataset.glass}`;
}
function build() {
  ST = prepare(S.story); S.open = null; S.whoOpen = false; S.ranges = [[0, PAGE]]; S.jumped = null; S.showOtherWho = false;
  $('#col').replaceChildren(header(), lineSection(), h('p', { class: 'vh', id: 'extNote' }, "Opens the outlet's own report on its site"));
  $('#followSlot').replaceChildren(followBtn());
  renderLine(); paintLens(); renderSide(false); paintStrip(); writeUrl();
  // wait for the faces: a headline that rewraps after the jump would push the chosen entry out of view
  if (S.at && ST.byId.has(S.at)) document.fonts.ready.then(() => jumpTo(ST.byId.get(S.at), 'link'));
}

/* ============================== events ============================== */
document.addEventListener('click', e => {
  const t = e.target;
  const chip = t.closest('.c-strip .c-chip'); if (chip) { const k = chip.closest('.c-grp').dataset.k, v = chip.dataset.v;
    if (k === 'theme' || k === 'glass') { root.dataset[k] = v; paintStrip(); writeUrl(); recount(); return; }
    S[k] = v; if (k === 'story') { S.at = null; S.read = null; } build(); return; }
  if (t.closest('#motionSw')) { root.dataset.motion = root.dataset.motion === 'reduce' ? 'full' : 'reduce'; paintStrip(); writeUrl(); return; }
  const op = t.closest('[data-open]'); if (op && !e.metaKey && !e.ctrlKey) { e.preventDefault(); opener = op; choose(+op.dataset.open); return; }
  const go = t.closest('[data-go]'); if (go) { e.preventDefault(); opener = go;
    if (go.dataset.go === 'first') { choose(ST.devs.length - 1); return; }
    if (go.dataset.go === 'line') { $('#hUnf').scrollIntoView({ behavior: root.dataset.motion === 'reduce' ? 'auto' : 'smooth' }); $('#hUnf').focus({ preventScroll: true }); return; }
    S.open = null; S.whoOpen = true; renderSide(true); return; }
  const st = t.closest('[data-step]'); if (st) { if (st.getAttribute('aria-disabled') === 'true') return; choose(S.open + +st.dataset.step, 'step'); return; }
  if (t.closest('#paneClose')) { closeSide(true); return; }
  if (t.closest('#dockClose')) { closeSide(true); return; }
  if (t.closest('#showOtherWho')) { S.showOtherWho = true; renderSide(false); return; }
  if (t.closest('#showOtherDev')) { S.showOtherDev = true; const y = (wide.matches ? $('#pane') : $('#dockBody')).scrollTop; renderSide(false); (wide.matches ? $('#pane') : $('#dockBody')).scrollTop = y; return; }
  const older = t.closest('#older'); if (older) { act(older, () => { const last = S.ranges[S.ranges.length - 1], from = last[1]; last[1] += PAGE; renderLine(); const f = $(`#e-${ST.devs[from].id} .b-open`); f && f.focus(); $('#olderSt').textContent = `${Math.min(PAGE, ST.devs.length - from)} older developments shown`; }); return; }
  const hole = t.closest('.b-holeb'); if (hole) { const from = +hole.dataset.from; act(hole, () => { S.ranges.find(r => r[1] === from)[1] += PAGE; renderLine(); const f = $(`#e-${ST.devs[from].id} .b-open`); f && f.focus(); }); return; }
  if (t.closest('#toLatest')) { S.ranges = [[0, PAGE]]; S.jumped = null; S.at = null; writeUrl(); renderLine(); scrollTo({ top: $('#hUnf').getBoundingClientRect().top + scrollY - (wide.matches ? 80 : 16) }); $('#hUnf').focus({ preventScroll: true }); return; }
  const dh = t.closest('.b-dhb'); if (dh) { openJump(dh); return; }
  const mo = t.closest('[data-month]'); if (mo) { openJump(null, mo.dataset.month); return; }
  const jp = t.closest('[data-jump]'); if (jp) { jumpTo(+jp.dataset.jump); return; }
  const fb = t.closest('#followBtn'); if (fb) { follow(fb); return; }
  if (t.closest('#share')) { e.preventDefault(); share(); return; }
  const lk = t.closest('.c-lk'); if (lk) { chooseLens(lk.dataset.l); return; }
  const dest = t.closest('.c-dest'); if (dest) { e.preventDefault(); const nav = $('#dests'); $$('.c-dest', nav).forEach(a => a.removeAttribute('aria-current')); dest.setAttribute('aria-current', 'page'); seatTo(nav, dest); return; }
  if (t.closest('#back')) e.preventDefault();
});
document.addEventListener('change', e => {
  if (e.target.id === 'readSel') { S.read = e.target.value; build(); }
  if (e.target.id === 'atSel') { S.at = e.target.value || null; build(); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if ($('#jumpPop').open) { e.preventDefault(); closeJump(true); } else if (!$('#jumpSheet').open && (S.open != null || S.whoOpen)) { e.preventDefault(); closeSide(true); } }
  if (e.target.closest && e.target.closest('#bar .c-track')) { const L = ['reader', 'cyber', 'markets'], d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); const n = L[(L.indexOf(S.lens) + d + 3) % 3]; chooseLens(n); $(`.c-lk[data-l="${n}"]`).focus(); } }
});
$('#jumpSheet').addEventListener('cancel', e => { e.preventDefault(); closeJump(true); });
$('#jumpSheet').addEventListener('click', e => { if (e.target === e.currentTarget) closeJump(true); });
document.addEventListener('pointerdown', e => { const p = $('#jumpPop'); if (p.open && !p.contains(e.target) && !(jumpFrom && jumpFrom.contains(e.target))) closeJump(false); });
async function share() {
  const st = $('#shareSt'); st.textContent = '';
  try { await navigator.clipboard.writeText(location.href); st.textContent = 'Link copied'; } catch { st.textContent = 'Could not copy the link'; }
  setTimeout(() => { st.textContent = ''; }, ms('--t-hold'));
}

/* ---- press: painted on pointer-down, held at least --t-press-min; the first answer is measured (brief step 5) ---- */
const pressMs = [];
document.addEventListener('pointerdown', e => {
  const el = e.target.closest('button, a, [role="radio"]'); if (!el) return;
  const t0 = performance.now(); el.dataset.pressed = t0;
  if (el.matches('.b-opener, .b-open')) requestAnimationFrame(() => requestAnimationFrame(() => { pressMs.push(Math.round(performance.now() - e.timeStamp)); countBlur(); }));
  const up = () => { ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => el.removeEventListener(n, up));
    setTimeout(() => { if (el.dataset.pressed === String(t0)) delete el.dataset.pressed; }, Math.max(0, ms('--t-press-min') - (performance.now() - t0))); };
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => el.addEventListener(n, up));
});
window.B_PRESS = pressMs;

/* ---- size changes: the pane and the sheet are one view at two sizes; switching keeps what was open ---- */
wide.addEventListener('change', () => { dock(); bandH(); const o = S.open, w = S.whoOpen; $('#dock').hidden = true; root.classList.remove('dock-open'); S.open = o; S.whoOpen = w; renderSide(false); renderLine(); });
short.addEventListener('change', bandH);
new ResizeObserver(() => requestAnimationFrame(() => { placeSeat(true); seatGroups(); })).observe(document.body);
new ResizeObserver(bandH).observe($('#band'));
$$('svg[data-i]').forEach(s => { s.innerHTML = IC[s.dataset.i] || ''; });
dock(); build();
document.fonts && document.fonts.ready.then(() => { placeSeat(true); seatGroups(); recount(); });
}
