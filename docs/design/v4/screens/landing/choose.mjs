// Which story a page opens on. A rule over fields the public API has, or figures counted from its reports; nothing is picked by hand (notes.md, "The rule").
const most = (a, f) => a.reduce((x, y) => (f(y) > f(x) ? y : x));
const fits = (stories) => stories.filter((s) => s.subject !== 'politics');
const outlets = (rs) => new Set(rs.map((r) => r.pub)).size;
const index = (s, k) => s.span.findIndex((d) => d.k === k);

/* The development most outlets reported that day, and its reports from that day in order. */
export function lead(d) {
  const by = Map.groupBy(d.r, (r) => r.dev);
  return d.r.length ? most([...by.values()], outlets) : [];
}
const english = (rs) => rs.find((r) => r.lang === 'en') || rs[0];
const COMMON = new Set('the and for with from after over into its his her has have will who how why what not but are was were amid says say said new that this out can may'.split(' '));
const words = (t) => new Set((t.toLowerCase().match(/[a-z0-9]{3,}/g) || []).filter((w) => !COMMON.has(w)));
const shared = (a, b) => { const B = words(b); return [...words(a)].filter((w) => B.has(w)).length; };

/* The days from one report to another, as a story of their own; the whole story stays in `whole`. The report shown at rest led the last day before the second one. */
function between(s, from, to) {
  const span = s.span.slice(index(s, from.day), index(s, to.day) + 1), all = span.flatMap((d) => d.r), inner = span.slice(1, -1).filter((d) => d.r.length);
  return { whole: s, from, to, span, all, mid: english(lead(inner.at(-1))) };
}

/* 1 · The headline changed. One outlet, two days 3 to 6 days apart; on each its report is of the development most outlets carried that day (3 or more). The two
   headlines share two words, so both are about the same thing. First the pair whose quieter day had the most outlets, then the most reports between. */
export function changed(stories) {
  const found = fits(stories).flatMap((s) => {
    const pairs = [], leads = s.span.map(lead);
    for (let a = 0; a < leads.length; a += 1) for (let b = a + 3; b <= a + 6 && b < leads.length; b += 1) {
      const A = leads[a], B = leads[b], strength = Math.min(outlets(A), outlets(B)), reports = s.span.slice(a, b + 1).reduce((n, d) => n + d.r.length, 0);
      if (strength < 3 || reports < 20 || A[0].dev === B[0].dev || !s.span.slice(a + 1, b).some((d) => d.r.length)) continue;
      for (const from of A.filter((r) => r.lang === 'en')) {
        const to = B.find((r) => r.pub === from.pub && r.lang === 'en');
        if (to && shared(from.own, to.own) >= 2) pairs.push({ from, to, strength, reports, voice: s.all.filter((r) => r.pub === from.pub).length });
      }
    }
    return pairs.length ? [{ s, ...pairs.sort((x, y) => y.strength - x.strength || y.reports - x.reports || y.voice - x.voice || (x.from.t < y.from.t ? -1 : 1))[0] }] : [];
  });
  return found.sort((x, y) => y.strength - x.strength || y.reports - x.reports).map((p) => ({ ...between(p.s, p.from, p.to), same: true }));
}
/* No story fits: the most widely reported story with reports on three of its last six days, from the first of those days to the latest. The page says so in its own words. */
export function nearest(stories) {
  const week = (s) => s.span.slice(-6).filter((d) => d.r.length), s = most(fits(stories).filter((x) => week(x).length > 2), (x) => x.outlets), days = week(s);
  return { ...between(s, english(lead(days[0])), english(lead(days.at(-1)))), same: false };
}

/* 2 · Everyone was reporting it. The day on which the most outlets reported one story, among days with 20 outlets and 8 languages. */
export function oneDay(stories) {
  return fits(stories).flatMap((s) => s.span.map((d) => ({ s, d, outlets: outlets(d.r), languages: new Set(d.r.map((r) => r.lang)).size })))
    .filter((x) => x.outlets >= 20 && x.languages >= 8).sort((a, b) => b.outlets - a.outlets || b.languages - a.languages);
}

/* 3 · It had been coming. A story of 60 days and 100 reports with two loud days at least 40 days apart, each three times louder than anything in the weeks between. */
export function twoRises(stories) {
  return fits(stories).filter((s) => s.span.length >= 60 && s.reports >= 100).flatMap((s) => {
    const n = s.span.map((d) => d.r.length), top = n.indexOf(Math.max(...n)), far = n.map((v, i) => (Math.abs(i - top) >= 40 ? v : 0)), other = far.indexOf(Math.max(...far));
    const [a, b] = [top, other].sort((x, y) => x - y), quiet = s.span.slice(a + 3, b - 2), rest = quiet.length ? most(quiet, (d) => d.r.length) : null;
    return rest && Math.min(n[a], n[b]) >= 3 * rest.r.length ? [{ s, a, b, rest, strength: Math.min(n[a], n[b]) }] : [];
  }).sort((x, y) => y.strength - x.strength);
}
export { english };
