// The parts the three pages share. A part gets its words and figures from the data passed in (build.mjs), so a count can never be typed.
import fs from 'node:fs';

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

  const page = ({ file, subject, light, from, title, about, hero, body }) => `<!doctype html>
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
<link rel="stylesheet" href="css/${file}.css">
<link rel="preload" href="fonts/ui.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="css/scripts.css" media="print" onload="this.media='all'">
<noscript><link rel="stylesheet" href="css/scripts.css"></noscript>
</head>
<body data-s="${subject}">
<a class="skip" href="#main">Skip to the page</a>
<div id="room" aria-hidden="true"><b class="sun" style="${sun(light)}${from ? `;${sun(from).match(/--sx.*/)[0].replace('--sx', '--sx0').replace('--sy', '--sy0')}` : ''}"></b><i></i></div>
<header class="bar"><a class="brand" href="${APP}" aria-label="readPrism.news, today’s stories">read<b>Prism</b>.news</a><nav aria-label="Main"><a class="plain first" href="${LIVE}/sources">Outlets</a><a class="plain" href="${LIVE}/corrections">Corrections</a></nav></header>
<main id="main" tabindex="-1">
${hero}
${body}
</main>
${footer}
<p id="live" class="vh" role="status"></p>
<script type="module" src="js/${file}.js"></script>
</body>
</html>
`;

  const acts = (second) => `<p class="acts"><a class="pill lit go touch" href="${APP}">Read today’s stories</a>${second}</p><p class="note">Free to read. No account needed.</p>`;
  /* The end of a sentence that a phone's first screen has no room for. */
  const more = (t) => `<span class="wide">${t}</span>`;
  const promise = '<h1 id="promise">Follow the <br class="b3">story, <br class="b2">not the <br class="b3">headlines.</h1>';

  /* A day of the story: its date, its count, the report that leads it and the same day in other languages. */
  function dayRow({ k, r }, { photo = true } = {}) {
    const size = new Map(); r.forEach((x) => size.set(x.dev, (size.get(x.dev) || 0) + 1));
    const most = [...size].sort((a, b) => b[1] - a[1])[0][0], of = [...r.filter((x) => x.dev === most), ...r.filter((x) => x.dev !== most)];
    const lead = of.find((x) => x.lang === 'en') || of[0], seen = new Set([lead.lang]);
    const others = of.filter((x) => !seen.has(x.lang) && seen.add(x.lang)).slice(0, 3), shown = 1 + others.length, slim = Math.min(shown, 2);   // a phone shows one other language, a desktop up to three
    const pic = photo && lead.img && thumb(lead.img, 640);
    return `<li class="day"><h3><b>${day.num(k)}</b><span>${day.week(k)}<br>${day.long(k).replace(/^\d+ /, '')}</span><small>${count(r.length, 'report')}</small></h3>
<div class="day-in"><a class="rep first touch glass ${GLASS[lux(lead.wide)]}${pic ? ' pic' : ''}" href="${web(lead.url)}" target="_blank" rel="noopener"><span class="words"><span class="who"><b>${esc(lead.name)}</b> ${time(lead.t)}</span>${own(lead)}</span>${pic ? `<img src="${esc(pic)}" alt="" width="320" height="180" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ''}${icon.out}</a>
${others.map((x) => `<a class="rep touch glass unlit" href="${web(x.url)}" target="_blank" rel="noopener"><span class="words"><span class="who"><b>${esc(x.name)}</b> ${time(x.t)}</span>${own(x)}</span>${icon.out}</a>`).join('\n')}
${r.length > slim ? `<p class="left"><span class="slim">and ${count(r.length - slim, 'more report')} that day</span>${r.length > shown ? `<span class="wide">and ${count(r.length - shown, 'more report')} that day</span>` : ''}</p>` : ''}</div></li>`;
  }

  const languages = (h2, id = 'languages') => `<section class="langs-in" id="${id}" aria-labelledby="${id}-h"><div class="wrap">
<div class="head"><h2 id="${id}-h">${h2}</h2><p>Choose a language. Stories reported in it come first, each under a headline one of its own outlets wrote.</p></div>
<ul>${byLang.map(({ lang, outlets }) => `<li><a class="glass unlit touch" href="${APP}?lang=${lang}" hreflang="${lang}"><b lang="${lang}">${LANGS[lang][0]}</b><span>${LANGS[lang][1]}</span><small>${count(outlets, 'outlet')}</small></a></li>`).join('')}</ul>
<p class="source">Prism reads ${src.outlets} outlets, and some publish in more than one language. Counted on ${ON} from <a href="${LIVE}/sources">the public list of outlets</a>.</p></div></section>`;

  const follow = (s) => `<section class="follow-in" aria-labelledby="follow-h"><div class="wrap">
<div class="head"><h2 id="follow-h">Follow a story. Come back when it moves.</h2><p>Press Follow on any story and it stays under Following, with the latest report first. It works without an account.</p></div>
<div class="kept glass ${GLASS[lux(s.outlets)]}"><p class="subject">${SUBJECTS[s.subject]}</p><h3><a href="${openStory(s)}">${esc(s.label)}</a></h3>${facts(s)}
<div class="latest"><p class="who">Latest report, ${on(s.latest.day)}</p>${own(s.latest, 'p')}<p class="who">${esc(s.latest.name)}, ${time(s.latest.t)}</p></div>
<div class="acts"><button class="pill follow" data-slug="${s.slug}" aria-pressed="false">${icon.follow}${icon.followed}<span>Follow</span></button><a class="pill" href="${openStory(s)}">Open the story</a></div></div></div></section>`;

  const trust = `<section class="trust" id="who" aria-labelledby="who-h"><div class="wrap">
<div class="head"><h2 id="who-h">Who answers for it</h2><p>Prism is published in India by Prism Media Intelligence LLP.</p></div>
<dl>
<div><dt>Headlines</dt><dd>A report keeps its outlet’s own headline and opens on that outlet’s site. Where software wrote a headline or a summary for Prism, the page says so.</dd></div>
<div><dt>Quotes</dt><dd>A quote appears only when the report prints those exact words.</dd></div>
<div><dt>Corrections</dt><dd>A correction is shown on the story, with its date and the reason, and listed on <a href="${LIVE}/corrections">one public page</a>. That page listed none on ${ON}.</dd></div>
<div><dt>Complaints</dt><dd>Something wrong? <a href="${LIVE}/grievance">Write to the Grievance Officer</a>. Every complaint gets a reference number.</dd></div>
</dl></div></section>`;

  /* The way in: the most widely reported story of three other subjects. No politics, and no story about deaths, is used to invite a stranger. */
  const start = (not) => { const three = ['business', 'tech', 'sports', 'entertainment'].filter((x) => x !== not).map((x) => index.filter((s) => s.subject === x).sort((a, b) => b.outlets - a.outlets || b.reports - a.reports)[0]);
    return `<section class="start" aria-labelledby="start-h"><div class="wrap"><div class="head"><h2 id="start-h">Start with one of these</h2><p class="acts"><a class="pill lit go touch" href="${APP}">Read today’s stories</a></p></div>
<ul>${three.map((s) => `<li><a class="card touch glass ${GLASS[lux(s.outlets)]}" data-s="${s.subject}" href="${openStory(s)}"><span class="subject">${SUBJECTS[s.subject]}</span><span class="name">${esc(s.label)}</span><span class="facts">${U.n(s.outlets, 'outlet')}${U.n(s.languages, 'language')}${U.n(s.days, 'day')}</span></a></li>`).join('')}</ul></div></section>`; };

  const link = ([t, h]) => `<li><a href="${h.startsWith('/') ? LIVE + h : h}">${t}</a></li>`;
  const footer = `<footer><div class="wrap"><div class="mark"><a class="brand" href="${APP}">read<b>Prism</b>.news</a><p>Prism Media Intelligence LLP<br>Built with Matrix Social Labs</p>
<div class="look" role="group" aria-label="Appearance"><button data-look="">System</button><button data-look="light">Light</button><button data-look="dark">Dark</button></div></div>
<nav aria-label="About Prism"><h2>About Prism</h2><ul>${[['How it works', '/about'], ['What’s live', '/about#status'], ['Outlets', '/sources'], ['Corrections', '/corrections'], ['States', '/state'], ['Archive', '/archive'], ['Plus', '/plus?from=footer']].map(link).join('')}</ul></nav>
<nav aria-label="Policies and contact"><h2>Policies and contact</h2><ul>${[['Privacy', '/privacy'], ['Terms', '/terms'], ['Refunds', '/refunds'], ['Delivery', '/delivery'], ['Grievance', '/grievance'], ['Press', '/press'], ['For publishers', '/for-publishers'], ['Contact', 'mailto:hello@readprism.news']].map(link).join('')}</ul></nav></div></footer>`;

  /* What a page's own script needs: when, language, outlet, headline, address, how many outlets carried it. */
  const compact = (rs) => rs.map((r) => [Date.parse(r.t), r.lang, r.name, r.own, r.url, r.wide]);
  return { more, on, own, facts, tally, sun, page, acts, promise, dayRow, languages, follow, trust, start, compact, openStory, dayKey };
}

/* A publisher's photograph at the size it is shown. Only the hosts that can cut one down; the rest are asked for nothing. */
export function thumb(url, w) {
  const h = Math.round(w * 9 / 16), toi = url.match(/toiimg\.com\/photo\/msid-(\d+)/);
  if (toi) return `https://static.toiimg.com/thumb/msid-${toi[1]},width-${w},height-${h},resizemode-75.cms`;
  if (/cf-images\.assettype\.com/.test(url)) return `${url.split('?')[0]}?w=${w}&auto=format,compress`;
  return null;
}
