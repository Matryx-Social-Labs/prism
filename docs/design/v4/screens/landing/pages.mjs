// The three compositions. Each makes a different argument on its first screen; what follows answers what that argument leaves open. The story comes from choose.mjs.
import { parts, thumb, APP } from './parts.mjs';
import { changed, english, lead, nearest, oneDay, twoRises } from './choose.mjs';

const GROUPS = 'News apps group a day’s articles about a topic.';

export function pages(world) {
  const { U, stories } = world, P = parts(world), { esc, web, icon, count, day, time, LANGS, GLASS, lux } = U;
  const lit = (r) => GLASS[lux(r.wide)];
  const asWhen = (r) => `<span class="when">${day.week(r.day)} <i>${day.long(r.day)}, ${time(r.t)}</i></span>`;

  /* 1 · The headline changed: one outlet on two days, and the days between. */
  function headlines({ file, pick, photos }) {
    const { whole, from, to, span, all, mid, same } = pick, t0 = Date.parse(from.t), t1 = Date.parse(to.t), [A, B] = [from, to].map((r) => day.week(r.day)), most = Math.max(...span.map((d) => d.r.length));
    const shown = photos && [from, to].every((r) => thumb(r.img, 960));   // a photograph on both panes or on neither
    const end = (r, cls) => `<a class="end ${cls} glass touch${shown ? '' : ` ${lit(r)}`}" href="${web(r.url)}" target="_blank" rel="noopener">${shown ? `<img src="${thumb(r.img, 960)}" srcset="${thumb(r.img, 320)} 320w, ${thumb(r.img, 960)} 960w" sizes="(min-width:1000px) 760px, 120px" alt="" width="960" height="540" decoding="async" referrerpolicy="no-referrer">` : ''}<span class="slab ${lit(r)}"><b class="num" aria-hidden="true">${day.num(r.day)}</b>${asWhen(r)}${P.own(r)}<span class="who">${esc(r.name)}${shown ? '<span class="credit">, report and photo</span>' : ''}</span></span></a>`;
    const place = (r) => Math.max(0, Math.min(1, (Date.parse(r.t) - t0) / (t1 - t0))).toFixed(3);
    return {
      file, story: whole, data: P.compact(all),
      html: P.page({
        kind: 'headlines', file, subject: whole.subject, light: mid.t, title: 'readPrism.news: follow the story, not the headlines',
        about: `Prism is a news reader for India. It keeps each story’s reports in the order they came out, from ${world.src.outlets} outlets in ${world.byLang.length} languages. Free to read.`,
        hero: `<section class="hero" aria-labelledby="promise"><div class="say">${P.promise}<div class="lead"><p>Prism is a news reader for India. It keeps a story’s reports in the order they came out${P.more(same ? `, so you can see how ${A}’s headline became ${B}’s` : `, so you can see how it got from ${A} to ${B}`)}.</p>${P.acts('<a class="quiet" href="#between">See the days between</a>')}</div></div>
<div class="gap ${shown ? 'photos' : 'bare'}">${end(from, 'from')}
<div class="between glass chrome"><div class="cols" style="--most:${most};--per:${Math.ceil(most / 24)};--days:${span.length}" role="slider" tabindex="0" aria-label="Reports in the order they came out" aria-valuemin="1" aria-valuemax="${all.length}" aria-valuenow="${all.indexOf(mid) + 1}" aria-valuetext="${esc(`${mid.name}, ${P.on(mid.day)}, ${time(mid.t)}: ${mid.own}`)}">${span.map(({ k, r }) => `<div class="col"><div>${r.map((x) => `<i data-n="${all.indexOf(x)}" class="${lit(x)}${x === mid ? ' on' : ''}" style="--t:${place(x)}"></i>`).join('')}</div><span><b>${day.num(k)}</b> ${day.week(k).slice(0, 3)}</span></div>`).join('')}</div>
${P.facts(P.tally(all))}</div>
<a class="loupe glass ${lit(mid)} touch" href="${web(mid.url)}" target="_blank" rel="noopener">${asWhen(mid)}${P.own(mid)}<span class="who">${esc(mid.name)}</span></a>
${end(to, 'to')}</div></section>`,
        body: `<section class="days" id="between" aria-labelledby="between-h"><div class="wrap"><div class="head"><h2 id="between-h">What happened in between</h2><p>${GROUPS} Prism keeps the story, so ${A}’s report is still in its place on ${B}. The words below are each outlet’s own.</p></div>
<ol>${span.filter((d) => d.r.length).map(P.dayRow).join('\n')}</ol><p class="more"><a class="pill" href="${P.openStory(whole)}">Open the whole story, ${whole.reports} reports</a></p></div></section>
${P.languages}
${P.follow(whole)}
${P.trust}
${P.start(whole.subject)}`,
      }),
    };
  }

  /* 2 · Everyone was reporting it: one day, each language lit at the minute its first report came. */
  function languages({ s, d }) {
    const heard = [...Map.groupBy(d.r, (r) => r.lang).values()].map((r) => r[0]).sort((a, b) => (a.t < b.t ? -1 : 1)), M = P.tally(d.r), last = heard.at(-1), onDay = P.on(d.k);
    const minute = (t) => Math.floor((Date.parse(t) + 198e5) % 864e5 / 6e4), half = Array.from({ length: 48 }, (_, i) => d.r.filter((r) => Math.floor(minute(r.t) / 30) === i).length), top = Math.max(...half), at = minute(last.t);
    const mine = Object.entries(s.langs).filter(([l]) => l !== 'en').sort((a, b) => b[1] - a[1])[0][0];
    /* The story with the most reports of three other subjects, among those of 30 days or more. */
    const months = Object.values(Object.groupBy(stories.filter((x) => x.subject !== 'politics' && x.subject !== s.subject && x.span.length >= 30), (x) => x.subject)).map((g) => g.sort((a, b) => b.reports - a.reports)[0]).sort((a, b) => b.reports - a.reports).slice(0, 3);
    const range = []; for (let k = months.map((x) => x.first.day).sort()[0], end = months.map((x) => x.latest.day).sort().at(-1); k <= end; k = day.next(k)) range.push(k);   // one row of days under all three
    return {
      file: 'languages', story: s, data: P.compact(s.all),
      html: P.page({
        kind: 'languages', file: 'languages', subject: s.subject, light: last.t, from: heard[0].t, title: 'readPrism.news: one story, in every language that reported it',
        about: `Prism is a news reader for India. It keeps one story’s reports together, in the order they came out, across ${world.byLang.length} languages. Free to read.`,
        hero: `<section class="hero" aria-labelledby="promise"><div class="say">${P.promise}<div class="lead"><p>Prism is a news reader for India. On ${onDay}, ${M.outlets} outlets reported this story in ${M.languages} languages.${P.more(` Prism kept all ${M.reports} reports together, in the order they came out.`)}</p>${P.acts('<a class="quiet" href="#thread">Read it in one language</a>')}</div></div>
<div class="clock glass chrome"><p><span class="vh">Time: </span><b>${time(last.t).split(/\s/)[0]}</b> <span class="ap">${time(last.t).split(/\s/)[1]}</span></p><div class="hours" role="slider" tabindex="0" aria-label="Time on ${onDay}" aria-valuemin="0" aria-valuemax="1439" aria-valuenow="${at}" aria-valuetext="${time(last.t)}, ${heard.length} languages" data-day="${Date.parse(last.t)}" style="--f:${(at / 1440).toFixed(4)};--f0:${(minute(heard[0].t) / 1440).toFixed(4)}"><span class="bars">${half.map((n) => `<i data-n="${n}" style="--v:${(n / top).toFixed(3)}"></i>`).join('')}</span><u></u></div><p class="so"><b>${heard.length}</b> languages <b class="r">${d.r.filter((r) => r.t <= last.t).length}</b> reports</p></div>
<ol class="wall">${heard.map((r) => `<li data-lang="${r.lang}" data-m="${minute(r.t)}"${r === last ? ' class="now"' : ''} style="--t:${((minute(r.t) - minute(heard[0].t)) / Math.max(1, at - minute(heard[0].t))).toFixed(3)}"><a class="tongue glass touch ${lit(r)}" href="${web(r.url)}" target="_blank" rel="noopener"><span class="when"><b lang="${r.lang}">${LANGS[r.lang][0]}</b><i>${time(r.t)}</i></span>${P.own(r)}<span class="who">${esc(r.name)}</span></a></li>`).join('')}</ol>
<div class="picks" role="group" aria-label="First report in each language">${heard.map((r) => `<button class="pill" data-m="${minute(r.t)}" data-lang="${r.lang}" aria-pressed="${r === last}"><b lang="${r.lang}">${LANGS[r.lang][0]}</b></button>`).join('')}</div></section>`,
        body: `<section class="thread" id="thread" aria-labelledby="thread-h"><div class="wrap"><div class="head"><h2 id="thread-h">Stay in your language, or read across</h2><p>The same story, one language at a time. The words are each outlet’s own, and a report opens on its outlet’s site.</p></div>
<div class="row" role="group" aria-label="Language">${Object.entries(s.langs).sort((a, b) => b[1] - a[1]).map(([l, n]) => `<button class="pill" data-lang="${l}" aria-pressed="${l === mine}"><b lang="${l}">${LANGS[l][0]}</b> <small>${n}</small></button>`).join('')}</div>
<ol class="lines">${s.all.filter((r) => r.lang === mine).slice(0, 6).map((r) => `<li><a href="${web(r.url)}" target="_blank" rel="noopener"><time>${time(r.t)}</time><span class="who">${esc(r.name)}</span>${P.own(r)}${icon.out}</a></li>`).join('')}</ol><p class="more"><a class="pill" href="${P.openStory(s)}">Open the whole story, ${s.reports} reports</a></p></div></section>
<section class="months" aria-labelledby="months-h"><div class="wrap"><div class="head"><h2 id="months-h">Some stories run for months</h2><p>${GROUPS} Prism keeps the story. A column is one day, and its height is that day’s reports.</p></div>
<ul style="--all:${range.length}">${months.map((x) => { const most = Math.max(...x.span.map((v) => v.r.length)), from = range.indexOf(x.first.day); return `<li><a class="run glass touch ${GLASS[lux(x.outlets)]}" data-s="${x.subject}" href="${P.openStory(x)}"><span class="name">${esc(x.label)}</span>${P.facts(x).replace('<p', '<span').replace('</p>', '</span>')}<span class="spark" role="img" aria-label="${x.reports} reports from ${day.long(x.first.day)} to ${day.long(x.latest.day)}, up to ${most} in a day" style="--from:${from};--len:${x.span.length}">${x.span.map((v) => `<i style="--v:${(v.r.length / most).toFixed(3)}"></i>`).join('')}</span><span class="ends">Up to ${most} a day</span></a></li>`; }).join('')}</ul>
<p class="names" aria-hidden="true" style="--all:${range.length}">${range.map((k, i) => (i && day.num(k) !== 1 ? '' : `<span style="--i:${i}">${i ? day.month(k) : `${day.num(k)} ${day.month(k)}`}</span>`)).join('')}</p></div></section>
${P.languages}
${P.follow(s)}
${P.trust}
${P.start(s.subject)}`,
      }),
    };
  }

  /* 3 · It had been coming: weeks of one story, a column a day, and the promise standing in the quiet weeks between its two loud days. */
  function weeks({ s, a, b, rest }) {
    const span = s.span, N = span.length, peak = Math.max(...span.map((d) => d.r.length)), ends = [a, b].map((i) => ({ i, d: span[i], r: english(lead(span[i])) })), calm = english(lead(rest)), at = span.indexOf(rest), only = ends[1].d;
    const glass = (d) => (d.r.length ? GLASS[lux(Math.max(...d.r.map((r) => r.wide)))] : 'none'), months = span.map((d, i) => ({ d, i })).filter(({ d, i }) => i === 0 || day.num(d.k) === 1);
    /* The three minutes of the second loud day in which the most reports came out. */
    const min = (r) => Math.floor(Date.parse(r.t) / 6e4), M = [...new Set(only.r.map(min))].map((m) => only.r.filter((r) => min(r) >= m && min(r) < m + 3)).sort((x, y) => y.length - x.length)[0], T = P.tally(M);
    return {
      file: 'weeks', story: s, data: P.compact(s.all),
      html: P.page({
        kind: 'weeks', file: 'weeks', subject: s.subject, light: ends[1].r.t, title: 'readPrism.news: see how a story got here',
        about: 'Prism is a news reader for India. It keeps a story’s reports in the order they came out, for as long as it runs. Free to read.',
        hero: `<section class="hero" aria-labelledby="promise" style="--days:${N};--peak:${peak};--a:${a};--b:${b}"><div class="field"><div class="axis" role="slider" tabindex="0" aria-label="Day" aria-valuemin="1" aria-valuemax="${N}" aria-valuenow="${at + 1}" aria-valuetext="${P.on(rest.k)}, ${count(rest.r.length, 'report')}" data-only="${b}" data-from="${Date.parse(s.first.t)}">${span.map((d, i) => `<i class="${glass(d)}${d === rest ? ' on' : ''}" style="--n:${d.r.length};--i:${i}"></i>`).join('')}</div>
<p class="names" aria-hidden="true">${months.map(({ d, i }) => `<span style="--i:${i}">${i ? day.month(d.k) : `${day.num(d.k)} ${day.month(d.k)}`}</span>`).join('')}</p>${ends.map(({ i, d, r }, x) => `<p class="peak ${x ? 'after' : 'before'}" style="--i:${i};--n:${d.r.length}"><b>${day.long(d.k)}</b> <span>${count(d.r.length, 'report')}</span>${P.own(r)}</p>`).join('')}</div>
<div class="say">${P.promise}<p class="sub"><span data-for="whole">Prism is a news reader for India. This is one story${P.more(`, “${esc(s.label)}”`)}: ${s.reports} reports over ${N} days, in the order they came out.</span><span data-for="day" hidden>This is what one day shows: ${only.r.length} articles, and nothing of what led to them or came after.</span></p>
<div class="seg" role="group" aria-label="Show"><button aria-pressed="false" data-show="day">${day.long(only.k)} only</button><button aria-pressed="true" data-show="whole">The whole story</button></div>${P.acts()}</div>
<a class="loupe glass chrome touch" href="${web(calm.url)}" target="_blank" rel="noopener"><span class="date"><b>${day.num(rest.k)}</b> ${day.long(rest.k).replace(/^\d+ /, '')}</span><span class="what"><span class="who"><b>${esc(calm.name)}</b> ${time(calm.t)}</span>${P.own(calm)}</span><span class="n">${count(rest.r.length, 'report')} that day</span>${icon.out}</a></section>`,
        body: `<section class="days" id="how" aria-labelledby="how-h"><div class="wrap"><div class="head"><h2 id="how-h">How it got from ${day.long(ends[0].d.k)} to ${day.long(only.k)}</h2><p>${GROUPS} Prism keeps the story, with what was said before the news and what it led to. The words below are each outlet’s own.</p></div>
<ol>${[...new Set([span[0], ends[0].d, rest, only, span.at(-1)])].map(P.dayRow).join('\n')}</ol><p class="more"><a class="pill" href="${P.openStory(s)}">Open the whole story, ${s.reports} reports</a></p></div></section>
<section class="minutes" aria-labelledby="min-h"><div class="wrap"><div class="head"><h2 id="min-h">Three minutes on ${day.long(only.k)}</h2><p>${T.reports} reports from ${T.outlets} outlets in ${T.languages} languages, from ${time(M[0].t)} to ${time(M.at(-1).t)}. Prism puts each at its own minute.</p></div>
<ol class="lines">${M.slice(0, 10).map((r) => `<li><a href="${web(r.url)}" target="_blank" rel="noopener"><time>${time(r.t)}</time><span class="who">${esc(r.name)}</span>${P.own(r)}${icon.out}</a></li>`).join('')}</ol></div></section>
${P.languages}
${P.follow(s)}
${P.trust}
${P.start(s.subject)}`,
      }),
    };
  }

  const [first, second] = changed(stories);
  return [
    headlines({ file: 'headlines', pick: first, photos: true }),
    headlines({ file: 'headlines-no-photo', pick: first, photos: false }),      // the same story with its photographs withheld
    headlines({ file: 'headlines-next', pick: second, photos: false }),         // the rule's second story: no person in it, no photograph
    headlines({ file: 'headlines-no-fit', pick: nearest(stories), photos: false }),   // a day on which no story passes the rule
    languages(oneDay(stories)[0]),
    weeks(twoRises(stories)[0]),
  ];
}

const FORMS = [
  ['sports', 'headlines', 'The headline changed', 'One outlet on two days, saying different things, with the days between.', [['headlines-no-photo', 'Photographs withheld'], ['headlines-next', 'The rule’s second story'], ['headlines-no-fit', 'No story fits the rule']]],
  ['tech', 'languages', 'Everyone was reporting it', 'One day in ten languages, each lit at the minute its first report came.', []],
  ['business', 'weeks', 'It had been coming', 'Twelve weeks of one story, a column a day.', []],
];
export const chooser = () => `<!doctype html><html lang="en" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>The landing page, three compositions</title>
<link rel="stylesheet" href="${APP}css/tokens.css"><link rel="stylesheet" href="${APP}css/glass.css"><link rel="stylesheet" href="css/base.css"></head><body data-s="sports"><main class="wrap choose"><h1>The landing page, three ways to open it</h1><ul>
${FORMS.map(([s, f, h, p, more]) => `<li><a class="card touch glass lit" data-s="${s}" href="${f}.html"><span class="name">${h}</span><span>${p}</span></a><p><a href="${f}.html?theme=dark">Dark</a> <a href="${f}.html?theme=light">Light</a></p>${more.map(([m, t]) => `<p><a href="${m}.html">${t}</a></p>`).join('')}</li>`).join('')}</ul></main></body></html>`;
