// node build.mjs, then fonts.py when words in any script changed. Writes scope.html (all eight sections in order, phone width) and index.html.
// Facts and data rules: facts.mjs. Prism's own words: words.mjs. The sections are functions, so each composition can place them its own way.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { facts as F } from './facts.mjs';
import { words } from './words.mjs';

const HERE = new URL('.', import.meta.url), APP = '../../directions/a/', TODAY = '../today/whole.html', LIVE = 'https://www.readprism.news';
globalThis.matchMedia = () => ({ matches: false });   // util.js asks for it when it loads
const U = await import('../../directions/a/js/util.js'), { esc, web, icon, count, day, LANGS, SUBJECTS, GLASS, lux } = U;
const W = words(F, U), hourOf = (r) => U.time(r.t).replace(' ', '\u00a0'), glue = (s) => s.replace(/(\d) (?=\S+$)/, '$1\u00a0');

/* When a report came out: its hour only if the hour is trusted, and "time not given" only when the outlet gave none at all. */
const when = (r, onDay) => (!r.t ? 'time not given' : r.day === onDay ? (r.hour ? hourOf(r) : glue(day.long(r.day))) : `${glue(day.long(r.day))}${r.hour ? `, ${hourOf(r)}` : ''}`);
const own = (text, lang, tag = 'span', cls = '') => `<${tag} class="own ${cls}" lang="${lang}"${lang === 'ur' ? ' dir="rtl"' : ''}>${esc(text)}</${tag}>`;
const name = (r) => esc(r.edition ? `${r.outlet} · ${r.edition}` : r.outlet);
const report = (r, onDay) => `<li><a class="rep" href="${web(r.url)}" target="_blank" rel="noopener"><span class="who"><b>${name(r)}</b> ${when(r, onDay)}</span>${own(r.own, r.lang)}</a></li>`;
const counts = (o, l, r) => `<p class="counts">${r ? `<span><b>${r}</b> ${r === 1 ? 'report' : 'reports'}</span>` : ''}<span><b>${o}</b> outlets</span><span><b>${l}</b> languages</span></p>`;
const go = (cls = '') => `<a class="pill lit go touch ${cls}" data-s="tech" href="${TODAY}">${W.go(false)}</a>`;
const head = (w, id) => `<div class="head"><h2 id="${id}">${esc(w.h)}</h2><p>${esc(w.p)}</p></div>`;
/* The draft's own marks: which section this is, and what it waits for. Not page copy; ?notes=off removes them. */
const tag = (n, w) => `<p class="tag"><b>Section ${n} of 8</b> ${esc(w.name)}</p>`, note = (t, cls = '') => `<p class="tag note ${cls}"><b>Note</b> ${t}</p>`;

const PICK = ['en', 'hi', 'kn'];   // LAUNCH_LANGUAGES in common/languages.py: what the product's own chooser offers
export const today = (n) => { const w = W.today; return `<section class="hero" aria-labelledby="promise">${tag(n, w)}
<h1 id="promise">${esc(w.h)}</h1><p class="lead">${esc(w.p)}</p><div class="acts">${go()}<p class="free">${W.free}</p></div>
<div class="when"><p><b>${esc(w.when)}</b> ${esc(w.rest)}</p><div class="langs" role="group" aria-label="${w.pick}">${PICK.map((l) => `<button class="pill" type="button" data-pick="${l}" lang="${l}" aria-pressed="${l === 'en'}">${LANGS[l][0]}</button>`).join('')}</div></div>
<ol class="rows" data-lang="en">${F.day.top.map((i) => `<li data-s="${i.s}"><a class="row touch" href="${TODAY}#/r/${i.id}"><span class="n"><b>${i.o}</b> outlets</span><span>${PICK.map((l) => { assert(i.h[l], `${i.id}: no ${l} headline`); return `<span data-l="${l}">${own(i.h[l][0], l)}<span class="who">${esc(i.h[l][1])}</span></span>`; }).join('')}<span class="who"><i class="dot"></i>${esc(SUBJECTS[i.s])} <span>${count(i.l.length, 'language')}</span></span></span></a></li>`).join('')}</ol>
<p><a class="pill more" href="${TODAY}">${esc(w.all)}${icon.next}</a></p>
${note('The rows are real. Their final form follows the Today you choose.')}</section>`; };

export const one = (n) => { const w = W.one, s = F.one, q = s.quotes[0], names = [...new Set(s.reports.map((r) => r.outlet))]; return `<section data-s="${s.subject}" aria-labelledby="one-h">${tag(n, w)}${head(w, 'one-h')}
<div class="pane glass ${GLASS[lux(s.outlets)]}"><p class="who"><b>${esc(SUBJECTS[s.subject])}</b> ${W.today.when}</p><h3>${own(s.head[0], 'en')}</h3><p class="who">${esc(s.head[1])}’s headline</p>${counts(s.outlets, s.languages, s.reports.length)}
<p class="roll">${names.map((x) => `<span>${esc(x)}</span>`).join(' ')}</p>
<figure><figcaption>${w.exact}</figcaption><blockquote>“${esc(q.text)}”</blockquote><p class="who"><b>${esc(q.who)}</b>, ${esc(q.role)}, in ${esc(q.from.outlet)}</p><p class="who">${w.only}</p></figure>
<details><summary class="pill">${w.list}${icon.down}</summary><ol class="reps">${s.reports.map((r) => report(r, F.day.date)).join('')}</ol></details></div>
${note('Its final form follows the story’s page that goes with the Today you choose.')}</section>`; };

const L = F.long;
export const long = (n) => { const w = W.long, peak = Math.max(...L.days.map((d) => d.r.length)), rest = L.days[L.rest], end = (r, label) => `<li><a class="rep" href="${web(r.url)}" target="_blank" rel="noopener"><span class="who"><b>${label}</b> ${day.long(r.day)}</span>${own(r.own, r.lang)}</a></li>`;
  const months = L.days.map((d, i) => ({ d, i })).filter(({ d, i }) => i === 0 || (i > 12 && day.num(d.k) === 1)), told = (d) => `${day.week(d.k)} ${day.long(d.k)}, ${d.r.length ? count(d.r.length, 'report') : w.none}`;
  const data = L.days.map((d) => [`${day.week(d.k)} ${day.long(d.k)}`, d.r.length, d.lead ? [name(d.lead), d.lead.hour ? hourOf(d.lead) : '', d.lead.own, d.lead.lang, web(d.lead.url)] : 0]);
  return `<section data-s="${L.subject}" aria-labelledby="long-h">${tag(n, w)}${head(w, 'long-h')}
<div class="pane glass ${GLASS[lux(L.outlets)]} long" data-show="whole" style="--n:${L.days.length};--peak:${peak}"><h3>${own(L.label, 'en')}</h3><p class="who">${esc(w.by)}</p><p class="counts"><span>${w.count.replace(/\d+/g, '<b>$&</b>')}</span></p>
<div class="swap"><div class="ends"><p class="who">${esc(L.from.outlet)}</p><ol>${end(L.from, w.first)}${end(L.to, w.latest)}</ol></div><p class="gone" aria-hidden="true"></p></div>
<div class="langs" role="group" aria-label="How much of the story"><button class="pill" type="button" data-show="whole" aria-pressed="true">${w.whole}</button><button class="pill" type="button" data-show="day" aria-pressed="false">${w.only}</button></div>
<div class="axis" role="slider" tabindex="0" aria-label="Day of the story" aria-valuemin="1" aria-valuemax="${L.days.length}" aria-valuenow="${L.rest + 1}" aria-valuetext="${told(rest)}">${L.days.map((d, i) => `<i style="--v:${d.r.length}"${i === L.rest ? ' class="on"' : ''}></i>`).join('')}</div>
<p class="months" aria-hidden="true">${months.map(({ d, i }) => `<span style="--i:${i}">${i === 0 ? day.long(d.k).replace(/([A-Z][a-z]{2})[a-z]+/, '$1') : day.month(d.k).slice(0, 3)}</span>`).join('')}</p>
<div class="read"></div></div>
<script type="application/json" id="days">${JSON.stringify(data).replace(/</g, '\\u003c')}</script><script type="application/json" id="says">${JSON.stringify({ lead: w.lead, none: w.none, gone: w.gone, total: L.reports.length })}</script></section>`; };

export const many = (n) => { const w = W.many, s = F.many, by = [...Map.groupBy(s.reports, (r) => r.lang)].sort((a, b) => (b[0] === 'en') - (a[0] === 'en') || b[1].length - a[1].length), SHOW = 3; return `<section data-s="${s.subject}" aria-labelledby="many-h">${tag(n, w)}${head(w, 'many-h')}
<div class="pane glass ${GLASS[lux(s.outlets)]} many"><p class="who"><b>${esc(SUBJECTS[s.subject])}</b> ${W.today.when}</p><h3>${own(s.head[0], 'en')}</h3><p class="who">${esc(s.head[1])}’s headline</p>${counts(s.outlets, s.languages, s.reports.length)}
<div class="langs" role="group" aria-label="Language of the reports">${by.map(([l, r]) => `<button class="pill" type="button" data-read="${l}" aria-pressed="${l === 'en'}"><span lang="${l}">${LANGS[l][0]}</span> ${r.length}<span class="vh"> ${r.length === 1 ? 'report' : 'reports'} in ${LANGS[l][1]}</span></button>`).join('')}</div>
${by.map(([l, r]) => `<div class="tongue" data-tongue="${l}"${l === 'en' ? '' : ' hidden'}><ol class="reps">${r.slice(0, SHOW).map((x) => report(x, F.day.date)).join('')}</ol>${r.length > SHOW ? `<details><summary class="pill">${w.more(r.length - SHOW)}${icon.down}</summary><ol class="reps">${r.slice(SHOW).map((x) => report(x, F.day.date)).join('')}</ol></details>` : ''}</div>`).join('')}</div>
<p class="who after"><a href="${LIVE}/sources">${esc(w.counted)}</a></p></section>`; };

export const trust = (n) => { const w = W.trust, r = w.rows, x = F.lead, q = x.quotes[0], t = F.live.titled; assert.equal(t.by, 'prism'); assert.equal(t.reports, x.reports.length);
  const line = ([k, says], thing) => `<div><dt>${k}</dt><dd><p>${esc(says)}</p><div class="thing">${thing}</div></dd></div>`;
  return `<section class="trust" aria-labelledby="trust-h">${tag(n, w)}${head(w, 'trust-h')}<dl>
${line(r.quotes, `<blockquote>“${esc(q.text)}”</blockquote><p class="who"><b>${esc(q.who)}</b>, ${esc(q.role)}, in <a href="${web(q.from.url)}" target="_blank" rel="noopener">${esc(q.from.outlet)}</a></p>`)}
${line(r.heads, `${own(t.title, 'en', 'p')}<p class="who">Prism’s headline, from ${t.reports} reports</p>`)}
${line(r.counts, `<p class="own">Reported by ${x.outlets} outlets in ${x.languages} languages</p><p class="who"><a href="${LIVE}/sources">All ${F.outlets} outlets Prism reads</a></p>`)}
${line(r.fixes, `<p class="own">${esc(w.fixes)}</p><p class="who"><a href="${LIVE}/corrections">All corrections</a></p>`)}
${line(r.who, `<p class="own"><a href="${LIVE}/grievance">Write to the Grievance Officer</a></p>`)}
</dl></section>`; };

export const ask = (n) => `<section aria-labelledby="ask-h">${tag(n, W.ask)}${head(W.ask, 'ask-h')}${note('Held back until its screen is drawn in the new look. One question that was really asked will stand here with its answer, the date, and a number on each sentence that leads to its report.', 'tall')}</section>`;
export const questions = (n) => `<section class="qs" aria-labelledby="qs-h">${tag(n, W.questions)}<h2 id="qs-h">${W.questions.h}</h2>${W.questions.list.map(([q, a]) => `<details><summary><h3>${esc(q)}</h3>${icon.down}</summary><p>${esc(a)}</p></details>`).join('')}</section>`;

export const start = (n) => { const w = W.start, to = (h, t, c = '', s = '') => `<li><a class="way touch" ${s ? `data-s="${s}" ` : ''}href="${h}">${s ? '<i class="dot"></i>' : ''}${t}${c ? ` <span class="who">${c}</span>` : ''}</a></li>`;
  const path = (s) => (s === 'education' || s === 'civic' ? `/subject/${s}` : `/sector/${s}`), group = (h, items, note = '') => `<h3>${h}${note ? ` <span class="who">${note}</span>` : ''}</h3><ul class="ways">${items.join('')}</ul>`;
  return `<section class="start" aria-labelledby="start-h">${tag(n, w)}<h2 id="start-h">${w.h}</h2><div class="acts">${go()}<p class="free">${W.free}</p></div><p class="lead">${esc(w.p)}</p>
${group(w.subject, Object.entries(SUBJECTS).map(([s, t]) => to(LIVE + path(s), esc(t), '', s)))}
${group(w.state, F.live.states.slice(0, 6).map((s) => to(`${LIVE}/state/${s.slug}`, esc(s.name), s.multi_outlet.toLocaleString('en-IN'))).concat(to(`${LIVE}/state`, 'All states')), esc(w.per))}
${group(w.date, [to(`${LIVE}/archive/${F.day.date}`, day.long(F.day.date)), to(`${LIVE}/archive`, 'Every day')])}
${group(w.language, PICK.map((l) => to(`${APP}?lang=${l}`, `<span lang="${l}">${LANGS[l][0]}</span>`)))}</section>`; };

const LOGO = '<a class="logo" href="#top" aria-label="readPrism.news, top of the page"><i></i></a>';
const FOOT = [['Outlets', '/sources'], ['All corrections', '/corrections'], ['Archive', '/archive'], ['For publishers', '/for-publishers'], ['Press', '/press'], ['Sign in', '/signin'], ['Privacy', '/privacy'], ['Terms', '/terms'], ['Grievance Officer', '/grievance']];
const footer = `<footer>${LOGO}<ul>${FOOT.map(([t, h]) => `<li><a href="${LIVE}${h}">${t}</a></li>`).join('')}<li><a href="mailto:hello@readprism.news">Contact</a></li></ul><div class="langs" role="group" aria-label="Appearance">${[['', 'System'], ['light', 'Light'], ['dark', 'Dark']].map(([v, t]) => `<button class="pill" type="button" data-look="${v}">${t}</button>`).join('')}</div><p class="who">${W.foot.firm}<br>${W.foot.by}</p></footer>`;

const PROMISE = fs.readFileSync(new URL('fonts/promise.b64', HERE), 'utf8');
const shell = (title, body, script = '') => `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>${esc(title)}</title>
<meta name="description" content="${esc(W.about)}">
<script>(function(){var q=new URLSearchParams(location.search),t=q.get('theme'),s,d=document.documentElement;try{s=JSON.parse(localStorage.getItem('a.look'))}catch(e){}d.dataset.theme=t||s||(matchMedia('(prefers-color-scheme:light)').matches?'light':'dark');if(q.get('notes')==='off')d.dataset.notes='off'})()</script>
<style>@font-face{font-family:Promise;font-weight:330;font-stretch:112%;src:url(data:font/woff2;base64,${PROMISE}) format("woff2")}</style>
<link rel="stylesheet" href="${APP}css/tokens.css">
<link rel="stylesheet" href="${APP}css/glass.css">
<link rel="stylesheet" href="${APP}css/logo.css">
<link rel="stylesheet" href="css/scripts.css">
<link rel="stylesheet" href="css/page.css">
</head>
<body data-s="tech" id="top">
${body}
${script}
</body>
</html>
`;
const page = shell(W.title, `<a class="skip" href="#main">Skip to the page</a>
<header class="bar">${LOGO}<a class="pill lit go touch" href="${TODAY}" hidden>${W.bar}</a></header>
<main id="main" tabindex="-1">
${[today, one, long, many, trust, ask, questions, start].map((s, i) => s(i + 1)).join('\n')}
</main>
${footer}
<p id="live" class="vh" role="status"></p>`, '<script type="module" src="js/page.js"></script>');
assert(!/undefined|NaN|\[object/.test(page), 'a value is missing');
assert(!/first to report|independent|unbiased|AI-powered|Sources<|\bbps\b/i.test(page.replace(/<ol class="re[\s\S]*?<\/ol>|<script[\s\S]*?<\/script>/g, '')), 'a word this page may not say');
assert(!/\b(events?|sources?|articles?)\b/i.test(JSON.stringify(W)), 'outlet, report, story and development are the words');
assert(!/<img|background-image:url\(http/.test(page), 'no photograph on this page');
fs.writeFileSync(new URL('scope.html', HERE), page);
fs.writeFileSync(new URL('index.html', HERE), shell('Landing page: the scope', `<main id="main"><section><h1>The landing page, all eight sections in order</h1><p class="lead">Read it from top to bottom and say yes or no to the sections and their order. This is the content, not the final design. The three designs come after.</p>
<ul class="ways"><li><a class="way" href="scope.html">Open the page</a></li><li><a class="way" href="scope.html?theme=light">In light</a></li><li><a class="way" href="scope.html?notes=off">Without the notes</a></li></ul>
<p class="lead">The news on it was saved on 15 December 2026, when Prism last read the outlets. Amar Ujala’s hours are left out, because they are read 12 hours early at present. Its dates are right.</p></section></main>`));
/* The letters each script needs, for fonts.py. */
const need = {}; for (const [, l, t] of page.matchAll(/lang="(\w\w)"[^>]*>([^<]+)/g)) if (l !== 'en') need[l] = [...new Set((need[l] || '') + t.replace(/&#39;/g, "'").replace(/&\w+;/g, ''))].join('');
L.days.forEach((d) => { if (d.lead && d.lead.lang !== 'en') need[d.lead.lang] = [...new Set((need[d.lead.lang] || '') + d.lead.own)].join(''); });
const work = new URL('../../../../../.context/tmp/t083d/', HERE); fs.mkdirSync(work, { recursive: true }); fs.writeFileSync(new URL('need.json', work), JSON.stringify(need));
console.log('scope.html', (page.length / 1024).toFixed(1), 'KB;', L.reports.length, 'reports in the long story;', Object.keys(need).join(' '));
