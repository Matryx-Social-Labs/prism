// The parts the three pages share. A part gets its words and figures from the data passed in (build.mjs), so a count can never be typed.
import fs from 'node:fs';
import { lead as leading } from './choose.mjs';

/* The logo, from the product's own file for each theme (css/base.css), never redrawn. */
const LOGO = '<a class="brand" href="#top" aria-label="readPrism.news"><i class="logo"></i></a>';
export const APP = '../../directions/a/', LIVE = 'https://www.readprism.news';
const PROMISE = fs.existsSync(new URL('fonts/promise.b64', import.meta.url)) ? fs.readFileSync(new URL('fonts/promise.b64', import.meta.url), 'utf8') : '';
const ON = '22 December 2026';

export function parts({ U, index, src, byLang }) {
  const { esc, web, icon, count, day, time, dayKey, LANGS, GLASS, lux, SUBJECTS } = U;
  const on = (k) => `${day.week(k)} ${day.long(k)}`;
  const openStory = (s) => `${APP}#/s/${s.slug}`;
  const own = (r, tag = 'span') => `<${tag} class="own" lang="${r.lang}">${esc(r.own)}</${tag}>`;
  const facts = (o) => `<p class="facts">${U.n(o.reports, 'report')}${U.n(o.outlets, 'outlet')}${U.n(o.languages, 'language')}</p>`;
  /* The hour's light in the room: where it stands and its colour (tokens.css names the colours). */
  const sun = (t) => { const [, x, y] = U.lightAt(t).match(/\(([\d.]+)vw,([\d.]+)vh/); return `${U.litFrom(t)};--sx:${x}vw;--sy:${y}vh`; };
  const tally = (rs) => ({ reports: rs.length, outlets: new Set(rs.map((r) => r.pub)).size, languages: new Set(rs.map((r) => r.lang)).size });

  /* `kind` names the composition (its style and script), `file` the page: one composition can stand on more than one story. */
  const page = ({ kind, file, subject, light, from, title, about, hero, body }) => `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>${esc(title)}</title>
<meta name="description" content="${esc(about)}">
<meta name="theme-color" content="#0d0f0d">
<script>(function(){var q=new URLSearchParams(location.search).get('theme'),s;try{s=JSON.parse(localStorage.getItem('a.look'))}catch(e){}document.documentElement.dataset.theme=q||s||(matchMedia('(prefers-color-scheme:light)').matches?'light':'dark')})()</script>
<style>@font-face{font-family:Promise;font-weight:330;font-stretch:112%;src:url(data:font/woff2;base64,${PROMISE}) format("woff2")}</style>
<link rel="stylesheet" href="${APP}css/tokens.css">
<link rel="stylesheet" href="${APP}css/glass.css">
<link rel="stylesheet" href="css/base.css">
<link rel="stylesheet" href="css/${kind}.css">
<link rel="preload" href="fonts/ui.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="css/scripts.css" media="print" onload="this.media='all'">
<noscript><link rel="stylesheet" href="css/scripts.css"></noscript>
</head>
<body data-s="${subject}" data-page="${file}">
<a class="skip" href="#main">Skip to the page</a>
<div id="room" aria-hidden="true"><b class="sun" style="${sun(light)}${from ? `;${sun(from).match(/--sx.*/)[0].replace('--sx', '--sx0').replace('--sy', '--sy0')}` : ''}"></b><i></i></div>
<header class="bar">${LOGO}<nav aria-label="Main"><a class="plain first" href="${LIVE}/sources">Outlets</a><a class="plain" href="${LIVE}/corrections">Corrections</a></nav></header>
<main id="main" tabindex="-1">
${hero}
${body}
</main>
${footer}
<p id="live" class="vh" role="status"></p>
<script type="module" src="js/${kind}.js"></script>
</body>
</html>
`;

  const acts = (second = '') => `<div class="acts"><a class="pill lit go touch" href="${APP}">Read today’s stories</a>${second}<p class="note">Free${more(' to read')}, without an account</p></div>`;
  /* The end of a sentence that a phone's first screen has no room for. */
  const more = (t) => `<span class="wide">${t}</span>`;
  const promise = '<h1 id="promise">Follow the <br class="b3">story, <br class="b2">not the <br class="b3">headlines.</h1>';

  /* A day of the story: its date, its count, the report that led it on glass, and the same day in other languages as plain lines under it. */
  function dayRow({ k, r }) {
    const main = leading({ r }), of = [...main, ...r.filter((x) => x.dev !== main[0].dev)], first = of.find((x) => x.lang === 'en') || of[0], seen = new Set([first.lang]);
    const others = of.filter((x) => !seen.has(x.lang) && seen.add(x.lang)).slice(0, 3), shown = 1 + others.length, slim = Math.min(shown, 2);   // a phone shows one other language, a desktop up to three
    return `<li class="day"><h3><b>${day.num(k)}</b><span>${day.week(k)}<br>${day.long(k).replace(/^\d+ /, '')}</span></h3>
<div class="day-in"><a class="rep touch glass ${GLASS[lux(first.wide)]}" href="${web(first.url)}" target="_blank" rel="noopener"><span class="words"><span class="who"><b>${esc(first.name)}</b> ${time(first.t)}</span>${own(first)}</span>${icon.out}</a>
${others.length ? `<div class="others">${others.map((x) => `<a class="line" href="${web(x.url)}" target="_blank" rel="noopener"><span class="who"><b>${esc(x.name)}</b> ${time(x.t)}</span>${own(x)}</a>`).join('')}</div>` : ''}
<p class="left"><b>${count(r.length, 'report')}</b> that day${r.length > slim ? `<span class="slim">, ${r.length - slim} more in the story</span>` : ''}${r.length > shown ? `<span class="wide">, ${r.length - shown} more in the story</span>` : ''}</p></div></li>`;
  }

  /* Each language by its own name, in its own script, as wide as the name is. How lit it is, is how many outlets Prism reads in it: the scale every report uses. */
  const languages = `<section class="langs-in" id="languages" aria-labelledby="languages-h"><div class="wrap">
<div class="head"><h2 id="languages-h">${src.outlets} outlets, ${byLang.length} languages</h2><p>Choose yours. Stories reported in it come first, each under a headline one of its own outlets wrote.</p></div>
<ul>${byLang.map(({ lang, outlets }) => `<li><a class="glass touch ${GLASS[lux(outlets)]}" href="${APP}?lang=${lang}" hreflang="${lang}"><b lang="${lang}">${LANGS[lang][0]}</b><span>${lang === 'en' ? '' : LANGS[lang][1]}<small>${count(outlets, 'outlet')}</small></span></a></li>`).join('')}</ul>
<p class="source">Some outlets publish in more than one language. Counted on ${ON} from <a href="${LIVE}/sources">the public list</a>.</p></div></section>`;

  const follow = (s) => `<section class="follow-in" aria-labelledby="follow-h"><div class="wrap split">
<div class="head"><h2 id="follow-h">Follow a story and come back when it moves</h2><p>Press Follow on any story. It stays under Following with its latest report first, and works without an account.</p></div>
<div class="kept glass ${GLASS[lux(s.outlets)]}"><h3><a href="${openStory(s)}">${esc(s.label)}</a></h3><p class="facts"><span class="subject">${esc(SUBJECTS[s.subject])}</span>${U.n(s.reports, 'report')}${U.n(s.outlets, 'outlet')}</p>
<div class="latest"><p class="who">Latest report, ${on(s.latest.day)}</p>${own(s.latest, 'p')}<p class="who">${esc(s.latest.name)}, ${time(s.latest.t)}</p></div>
<div class="acts"><button class="pill follow" data-slug="${s.slug}" aria-pressed="false">${icon.follow}${icon.followed}<span>Follow</span></button><a class="pill" href="${openStory(s)}">Open the story</a></div></div></div></section>`;

  const trust = `<section class="trust" id="who" aria-labelledby="who-h"><div class="wrap split">
<div class="head"><h2 id="who-h">Who answers for it</h2><p>Prism is published in India by Prism Media Intelligence LLP.</p></div>
<dl>
<div><dt>Headlines</dt><dd>A report keeps its outlet’s own headline and opens on that outlet’s site. The names of stories on this page were written by software for Prism. Wherever that is so, Prism says it.</dd></div>
<div><dt>Quotes</dt><dd>A quote appears only when the report prints those exact words.</dd></div>
<div><dt>Corrections</dt><dd>A correction is shown on the story with its date and the reason, and on <a href="${LIVE}/corrections">one public page</a>. That page listed none on ${ON}.</dd></div>
<div><dt>Complaints</dt><dd><a href="${LIVE}/grievance">Write to the Grievance Officer</a>. Every complaint gets a reference number.</dd></div>
</dl></div></section>`;

  /* The way in: the most widely reported story of three other subjects, politics left out. */
  const start = (not) => { const three = ['business', 'tech', 'sports', 'entertainment'].filter((x) => x !== not).map((x) => index.filter((s) => s.subject === x).sort((a, b) => b.outlets - a.outlets || b.reports - a.reports)[0]);
    return `<section class="start" aria-labelledby="start-h"><div class="wrap"><div class="head"><h2 id="start-h">Start with one of these</h2><p><a class="pill lit go touch" href="${APP}">Read today’s stories</a></p></div>
<ul>${three.map((s) => `<li><a class="card touch glass ${GLASS[lux(s.outlets)]}" data-s="${s.subject}" href="${openStory(s)}"><span class="name">${esc(s.label)}</span><span class="facts"><span class="subject">${esc(SUBJECTS[s.subject])}</span>${U.n(s.outlets, 'outlet')}${U.n(s.languages, 'language')}${U.n(s.days, 'day')}</span></a></li>`).join('')}</ul></div></section>`; };

  const link = ([t, h]) => `<li><a href="${h.startsWith('/') ? LIVE + h : h}">${t}</a></li>`;
  const footer = `<footer><div class="wrap"><div class="mark">${LOGO}<p>Prism Media Intelligence LLP<br>Built with Matrix Social Labs</p>
<div class="look" role="group" aria-label="Appearance"><button data-look="">System</button><button data-look="light">Light</button><button data-look="dark">Dark</button></div></div>
<nav aria-label="About Prism"><h2>About Prism</h2><ul>${[['How it works', '/about'], ['What’s live', '/about#status'], ['Outlets', '/sources'], ['Corrections', '/corrections'], ['States', '/state'], ['Archive', '/archive'], ['Plus', '/plus?from=footer']].map(link).join('')}</ul></nav>
<nav aria-label="Policies and contact"><h2>Policies and contact</h2><ul>${[['Privacy', '/privacy'], ['Terms', '/terms'], ['Refunds', '/refunds'], ['Delivery', '/delivery'], ['Grievance', '/grievance'], ['Press', '/press'], ['For publishers', '/for-publishers'], ['Contact', 'mailto:hello@readprism.news']].map(link).join('')}</ul></nav></div></footer>`;

  /* What a page's own script needs: when, language, outlet, headline, address, how many outlets carried it. */
  const compact = (rs) => rs.map((r) => [Date.parse(r.t), r.lang, r.name, r.own, r.url, r.wide]);
  return { more, on, own, facts, tally, sun, page, acts, promise, dayRow, languages, follow, trust, start, compact, openStory, dayKey };
}

/* A publisher's photograph at the size it is shown. Only the hosts that can cut one down; the rest are asked for nothing, and the page takes its form without one. */
export function thumb(url, w) {
  if (!url) return null;
  const h = Math.round(w * 9 / 16), toi = url.match(/toiimg\.com\/photo\/msid-(\d+)/);
  if (toi) return `https://static.toiimg.com/thumb/msid-${toi[1]},width-${w},height-${h},resizemode-75.cms`;
  if (/cf-images\.assettype\.com/.test(url)) return `${url.split('?')[0]}?w=${w}&auto=format,compress`;
  return null;
}
