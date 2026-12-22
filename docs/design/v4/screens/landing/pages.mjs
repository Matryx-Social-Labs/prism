// The three compositions. Each makes a different argument on its first screen; what follows it answers what that argument leaves open.
import { parts, thumb, APP } from './parts.mjs';

export function pages(world) {
  const { U, story } = world, P = parts(world), { esc, web, icon, count, day, time, LANGS, GLASS, lux } = U;
  const by = (r, q) => r.find((x) => x.own.startsWith(q)) || (() => { throw new Error(`no report "${q}"`); })();

  /* 1 · The headline changed: one newspaper on Thursday and on Tuesday, and the days between. */
  const wfi = story('wfi-suspends'), thu = by(wfi.all, 'Vinesh Phogat suspended for six months by WFI'), tue = by(wfi.all, 'WFI suspension stay: Delhi HC'), mid = by(wfi.all, 'Delhi high court allows Vinesh Phogat to take part');
  const t0 = Date.parse(wfi.first.t), t1 = Date.parse(wfi.latest.t);
  const end = (r, cls) => `<a class="end ${cls} glass touch" href="${web(r.url)}" target="_blank" rel="noopener"><img src="${thumb(r.img, 960)}" srcset="${thumb(r.img, 320)} 320w, ${thumb(r.img, 960)} 960w" sizes="(min-width:1000px) 760px, 120px" alt="" width="960" height="540" decoding="async" referrerpolicy="no-referrer"><span class="slab ${GLASS[lux(r.wide)]}"><span class="when">${day.week(r.day)} <i>${day.long(r.day)}, ${time(r.t)}</i></span>${P.own(r)}<span class="who">${esc(r.name)}</span></span></a>`;
  const headlines = {
    file: 'headlines', story: wfi, data: P.compact(wfi.all),
    html: P.page({
      file: 'headlines', subject: wfi.subject, light: mid.t, title: 'readPrism.news: follow the story, not the headlines',
      about: `Prism is a news reader for India. It keeps each story’s reports in the order they came out, from ${world.src.outlets} outlets in ${world.byLang.length} languages. Free to read.`,
      hero: `<section class="hero" aria-labelledby="promise"><div class="say">${P.promise}<div class="lead"><p>Prism is a news reader for India. It keeps a story’s reports in the order they came out${P.more(', so you can see how Thursday’s headline became Tuesday’s')}.</p>${P.acts('<a class="quiet" href="#between">See the days between</a>')}</div></div>
<div class="gap">${end(thu, 'from')}
<div class="between"><a class="loupe glass ${GLASS[lux(mid.wide)]} touch" href="${web(mid.url)}" target="_blank" rel="noopener"><span class="when">${day.week(mid.day)} <i>${day.long(mid.day)}, ${time(mid.t)}</i></span>${P.own(mid)}<span class="who">${esc(mid.name)}</span></a>
<div class="cols" style="--most:${Math.max(...wfi.span.map((d) => d.r.length))}" role="slider" tabindex="0" aria-label="Reports in the order they came out" aria-valuemin="1" aria-valuemax="${wfi.reports}" aria-valuenow="${wfi.all.indexOf(mid) + 1}" aria-valuetext="${esc(`${mid.name}, ${P.on(mid.day)}, ${time(mid.t)}`)}">${wfi.span.map(({ k, r }) => `<div class="col"><div>${r.map((x) => `<i data-n="${wfi.all.indexOf(x)}" class="${GLASS[lux(x.wide)]}${x === thu || x === tue ? ' ends' : ''}${x === mid ? ' on' : ''}" style="--t:${((Date.parse(x.t) - t0) / (t1 - t0)).toFixed(3)}"></i>`).join('')}</div><span><b>${day.num(k)}</b> ${day.week(k).slice(0, 3)}</span></div>`).join('')}</div>
${P.facts(wfi)}</div>
${end(tue, 'to')}</div></section>`,
      body: `<section class="days" id="between" aria-labelledby="between-h"><div class="wrap"><div class="head"><h2 id="between-h">What happened in between</h2><p>News apps group a day’s articles about a topic. Prism keeps the story, so Thursday’s report is still in its place on Tuesday. The words below are each outlet’s own.</p></div>
<ol>${wfi.span.map((d) => P.dayRow(d, { photo: false })).join('\n')}</ol><p class="more"><a class="pill" href="${P.openStory(wfi)}">Open all ${wfi.reports} reports</a></p></div></section>
${P.languages(`${world.src.outlets} outlets, ${world.byLang.length} languages`)}
${P.follow(wfi)}
${P.trust}
${P.start('sports')}`,
    }),
  };

  /* 2 · Everyone was reporting it: one Monday, ten scripts, each lit at the minute its first report came. */
  const az = story('microsoft-cloud'), monday = az.span[0], heard = [...new Map(az.all.map((r) => [r.lang, r]).reverse())].map(([, r]) => r).sort((a, b) => (a.t < b.t ? -1 : 1));
  const M = P.tally(monday.r), last = heard.at(-1), half = Array.from({ length: 48 }, (_, i) => monday.r.filter((r) => Math.floor((Date.parse(r.t) + 198e5) % 864e5 / 18e5) === i).length), top = Math.max(...half);
  const minute = (t) => Math.floor((Date.parse(t) + 198e5) % 864e5 / 6e4);
  const months = ['ipl-2027', 'rbi-may', 'bihar-seeks'].map((x) => story(x));
  const languages = {
    file: 'languages', story: az, data: P.compact(az.all),
    html: P.page({
      file: 'languages', subject: az.subject, light: last.t, from: heard[0].t, title: 'readPrism.news: one story, in every language that reported it',
      about: `Prism is a news reader for India. It keeps one story’s reports together, in the order they came out, across ${world.byLang.length} languages. Free to read.`,
      hero: `<section class="hero" aria-labelledby="promise"><div class="say">${P.promise}<div class="lead"><p>Prism is a news reader for India. On Monday 14 December, ${M.outlets} outlets reported one outage in ${M.languages} languages. ${P.more(`Prism kept all ${M.reports} reports together, in the order they came out.`)}</p>${P.acts('<a class="quiet" href="#thread">Read it in one language</a>')}</div></div>
<ol class="wall">${heard.map((r) => `<li data-lang="${r.lang}" data-m="${minute(r.t)}"${r === last ? ' class="now"' : ''} style="--t:${((minute(r.t) - minute(heard[0].t)) / (minute(last.t) - minute(heard[0].t))).toFixed(3)}"><a class="tongue glass touch ${GLASS[lux(r.wide)]}" href="#thread"><span class="when"><b lang="${r.lang}">${LANGS[r.lang][0]}</b><i>${time(r.t)}</i></span>${P.own(r)}<span class="who">${esc(r.name)}</span></a></li>`).join('')}</ol>
<div class="picks" role="group" aria-label="First report in each language">${heard.map((r) => `<button class="pill" data-m="${minute(r.t)}" aria-pressed="${r === last}"><b lang="${r.lang}">${LANGS[r.lang][0]}</b></button>`).join('')}</div>
<div class="clock glass chrome"><p><span class="vh">Time: </span><b>${time(last.t).split(/\s/)[0]}</b> <span class="ap">${time(last.t).split(/\s/)[1]}</span></p><div class="hours" role="slider" tabindex="0" aria-label="Time on Monday 14 December" aria-valuemin="0" aria-valuemax="1439" aria-valuenow="${minute(last.t)}" aria-valuetext="${time(last.t)}, ${heard.length} languages" data-day="${Date.parse(last.t)}" style="--f:${(minute(last.t) / 1440).toFixed(4)};--f0:${(minute(heard[0].t) / 1440).toFixed(4)}"><span class="bars">${half.map((n) => `<i data-n="${n}" style="--v:${(n / top).toFixed(3)}"></i>`).join('')}</span><u></u></div><p class="so"><b>${heard.length}</b> languages <b class="r">${monday.r.filter((r) => r.t <= last.t).length}</b> reports</p></div></section>`,
      body: `<section class="thread" id="thread" aria-labelledby="thread-h"><div class="wrap"><div class="head"><h2 id="thread-h">Stay in your language, or read across</h2><p>The same story, one language at a time. The words are each outlet’s own, and a report opens on its outlet’s site.</p></div>
<div class="row" role="group" aria-label="Language">${heard.map((r) => r.lang).sort((a, b) => az.langs[b] - az.langs[a]).map((l) => `<button class="pill" data-lang="${l}" aria-pressed="${l === 'hi'}"><b lang="${l}">${LANGS[l][0]}</b> <small>${az.langs[l]}</small></button>`).join('')}</div>
<ol class="lines">${az.all.filter((r) => r.lang === 'hi').slice(0, 6).map((r) => `<li><a href="${web(r.url)}" target="_blank" rel="noopener"><time>${time(r.t)}</time><span class="who">${esc(r.name)}</span>${P.own(r)}${icon.out}</a></li>`).join('')}</ol><p class="more"><a class="pill" href="${P.openStory(az)}">Open all ${az.reports} reports</a></p></div></section>
<section class="months" aria-labelledby="months-h"><div class="wrap"><div class="head"><h2 id="months-h">Some stories run for months</h2><p>News apps group a day’s articles about a topic. Prism keeps the story. A column is one day, and its height is that day’s reports.</p></div>
<ul>${months.map((s) => { const most = Math.max(...s.span.map((d) => d.r.length)); return `<li><a class="run glass touch ${GLASS[lux(s.outlets)]}" data-s="${s.subject}" href="${P.openStory(s)}"><span class="name">${esc(s.label)}</span>${P.facts(s).replace('<p', '<span').replace('</p>', '</span>')}<span class="spark" role="img" aria-label="${s.reports} reports from ${day.long(s.first.day)} to ${day.long(s.latest.day)}, up to ${most} in a day">${s.span.map((d) => `<i style="--v:${(d.r.length / most).toFixed(3)}"></i>`).join('')}</span><span class="ends"><span>${day.long(s.first.day)}</span><span>up to ${most} a day</span><span>${day.long(s.latest.day)}</span></span></a></li>`; }).join('')}</ul></div></section>
${P.languages(`${world.src.outlets} outlets, ${world.byLang.length} languages`)}
${P.trust}
${P.follow(az)}
${P.start('tech')}`,
    }),
  };

  /* 3 · It had been coming: twelve weeks of one story, a column a day, and the promise standing in the quiet weeks. */
  const rbi = story('rbi-may'), hike = by(rbi.all, 'RBI Raises Repo Rate To 6%'), first = by(rbi.all, 'RBI raises repo rate by 25 points'), warned = by(rbi.all, 'Inflation tops RBI’s 6% ceiling'), peak = Math.max(...rbi.span.map((d) => d.r.length));
  const lit = (d) => (d.r.length ? GLASS[lux(Math.max(...d.r.map((r) => r.wide)))] : 'none'), only = rbi.span.find((d) => d.k === hike.day), rest = rbi.span.find((d) => d.k === warned.day);
  const early = rbi.all.filter((r) => r.day === hike.day && /^10:0[345]\sam$/.test(time(r.t))), E = P.tally(early);
  const months3 = rbi.span.filter((d, i) => i === 0 || day.num(d.k) === 1);
  const weeks = {
    file: 'weeks', story: rbi, data: P.compact(rbi.all),
    html: P.page({
      file: 'weeks', subject: rbi.subject, light: hike.t, title: 'readPrism.news: see how a story got here',
      about: `Prism is a news reader for India. It keeps a story’s reports in the order they came out, for as long as it runs. Free to read.`,
      hero: `<section class="hero" aria-labelledby="promise" style="--days:${rbi.span.length};--peak:${peak}"><div class="field"><div class="axis" role="slider" tabindex="0" aria-label="Day" aria-valuemin="1" aria-valuemax="${rbi.span.length}" aria-valuenow="${rbi.span.indexOf(rest) + 1}" aria-valuetext="${P.on(rest.k)}, ${count(rest.r.length, 'report')}" data-only="${rbi.span.indexOf(only)}" data-from="${Date.parse(rbi.first.t)}">${rbi.span.map((d, i) => `<i class="${lit(d)}${d === rest ? ' on' : ''}" style="--n:${d.r.length};--i:${i}"></i>`).join('')}</div>
<p class="names" aria-hidden="true">${months3.map((d) => `<span style="--i:${rbi.span.indexOf(d)}">${rbi.span.indexOf(d) ? day.month(d.k) : `${day.num(d.k)} ${day.month(d.k)}`}</span>`).join('')}</p>${[[first, 'before'], [hike, 'after']].map(([r, side]) => { const i = rbi.span.findIndex((d) => d.k === r.day); return `<p class="peak ${side}" style="--i:${i};--n:${rbi.span[i].r.length}"><b>${day.long(r.day)}</b> <span>${count(rbi.span[i].r.length, 'report')}</span>${P.own(r)}</p>`; }).join('')}</div>
<div class="say">${P.promise}<p class="sub" data-whole="Prism is a news reader for India. This is one story, about the RBI’s interest rate: ${rbi.reports} reports over ${rbi.span.length} days, in the order they came out." data-day="This is what one day shows: ${only.r.length} articles, and nothing of what led to them or came after.">Prism is a news reader for India. This is one story, about the RBI’s interest rate: ${rbi.reports} reports over ${rbi.span.length} days, in the order they came out.</p>
<div class="seg" role="group" aria-label="Show"><i></i><button aria-pressed="false" data-show="day">${day.long(only.k)} only</button><button aria-pressed="true" data-show="whole">The whole story</button></div>${P.acts('')}</div>
<a class="loupe glass chrome touch" href="${web(warned.url)}" target="_blank" rel="noopener"><span class="date"><b>${day.num(rest.k)}</b> ${day.long(rest.k).replace(/^\d+ /, '')}</span><span class="what"><span class="who"><b>${esc(warned.name)}</b> ${time(warned.t)}</span>${P.own(warned)}</span><span class="n">${count(rest.r.length, 'report')} that day</span>${icon.out}</a></section>`,
      body: `<section class="days" id="how" aria-labelledby="how-h"><div class="wrap"><div class="head"><h2 id="how-h">From a forecast to a bigger EMI</h2><p>News apps group a day’s articles about a topic. Prism keeps the story, with what was said before the news and what it led to. The words below are each outlet’s own.</p></div>
<ol>${['2026-09-27', first.day, '2026-11-13', hike.day, rbi.latest.day].map((k) => P.dayRow(rbi.span.find((d) => d.k === k), { photo: false })).join('\n')}</ol><p class="more"><a class="pill" href="${P.openStory(rbi)}">Open all ${rbi.reports} reports</a></p></div></section>
<section class="minutes" aria-labelledby="min-h"><div class="wrap"><div class="head"><h2 id="min-h">Three minutes on ${day.long(hike.day)}</h2><p>${E.reports} reports from ${E.outlets} outlets in ${E.languages} languages, between 10:03 and 10:05 in the morning. Prism puts each at its own minute.</p></div>
<ol class="lines">${early.map((r) => `<li><a href="${web(r.url)}" target="_blank" rel="noopener"><time>${time(r.t)}</time><span class="who">${esc(r.name)}</span>${P.own(r)}${icon.out}</a></li>`).join('')}</ol></div></section>
${P.languages(`${world.src.outlets} outlets, ${world.byLang.length} languages`)}
${P.follow(rbi)}
${P.trust}
${P.start('business')}`,
    }),
  };
  return [headlines, languages, weeks];
}

export const chooser = () => `<!doctype html><html lang="en" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>The landing page, three compositions</title>
<link rel="stylesheet" href="${APP}css/tokens.css"><link rel="stylesheet" href="${APP}css/glass.css"><link rel="stylesheet" href="css/base.css"></head><body data-s="sports"><main class="wrap choose"><h1>The landing page, three ways to open it</h1><ul>
${[['sports', 'headlines', 'The headline changed', 'One newspaper on Thursday and on Tuesday, with the days between.'], ['tech', 'languages', 'Everyone was reporting it', 'One Monday, ten languages, each lit at the minute its first report came.'], ['business', 'weeks', 'It had been coming', 'Twelve weeks of one story, a column a day.']].map(([s, f, h, p]) => `<li><a class="card touch glass lit" data-s="${s}" href="${f}.html"><span class="name">${h}</span><span>${p}</span></a><p><a href="${f}.html?theme=dark">Dark</a> <a href="${f}.html?theme=light">Light</a></p></li>`).join('')}</ul></main></body></html>`;
