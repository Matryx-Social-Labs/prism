// The landing page's facts: saved public data, under the advisor's data rules. Every figure and headline on the page is read or counted here.
import fs from 'node:fs';
import assert from 'node:assert/strict';

const HERE = new URL('.', import.meta.url), A = new URL('../../directions/a/data/', HERE), T = new URL('../today/data/', HERE);
const read = (u) => JSON.parse(fs.readFileSync(u, 'utf8'));
const IST = 5.5 * 36e5, clock = (t) => new Date(Date.parse(t) + IST).toISOString();
const uniq = (rs, k) => new Set(rs.map((r) => r[k])).size;
const most = (a, f) => a.reduce((x, y) => (f(y) > f(x) ? y : x));

/* Rule 1. These hours are not to be trusted: an outlet the pipeline reads 12 hours early (T-102), and a stamp of midnight exactly, which is a date with no hour. */
const EARLY = new Set(['Amar Ujala']);
export const trusted = (outlet, t) => !!t && !EARLY.has(outlet) && !/T00:00:00(\.0+)?(Z|\+00:00)$/.test(t);

/* Rules 1 and 3 on one list of { outlet, t, ... }: one report for one outlet in one second; then by day, by hour, a report without a trusted hour last in its day. */
export function settle(list) {
  const seen = new Set();
  const kept = list.filter((r) => { if (!r.t) return true; const k = `${r.outlet}|${Date.parse(r.t)}`; return !seen.has(k) && seen.add(k); })
    .map((r) => ({ ...r, own: r.own.replace(/\s+/g, ' ').trim(), day: r.t ? clock(r.t).slice(0, 10) : null, hour: trusted(r.outlet, r.t) }));
  const key = (r) => `${r.day ?? '9999'}|${r.hour ? clock(r.t) : '~'}`;
  return kept.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
}

/* Rule 4. An outlet with ten or more reports whose hours are printed, and none of them after noon, is another clock read wrong: the build stops. */
export function clocks(reports) {
  for (const [outlet, rs] of Map.groupBy(reports.filter((r) => r.hour), (r) => r.outlet)) assert(rs.length < 10 || rs.some((r) => +clock(r.t).slice(11, 13) >= 12), `${outlet}: ${rs.length} reports and none after noon`);
}
const tally = (rs) => ({ outlets: uniq(rs, 'outlet'), languages: uniq(rs, 'lang') });

/* ---- the day: every story two outlets or more reported, the most reported first ---- */
const day = read(new URL('day-2026-12-14.json', T));
const rank = [...day.items].sort((a, b) => b.o - a.o || b.l.length - a.l.length || b.r - a.r);
assert.equal(day.items.length, day.multi);

function record(id) {
  const full = day.items.find((i) => i.id.startsWith(id)), r = read(new URL(`records/${full.id[0]}.json`, T))[full.id];
  const raw = r.r.map(([outlet, edition, lang, own, t, url]) => ({ outlet, edition, lang, own, t, url })), reports = settle(raw), n = tally(reports);
  assert.equal(n.outlets, full.o, `${id}: outlets`); assert.equal(n.languages, full.l.length, `${id}: languages`);
  /* An exact quote: direct, in English, short enough to read whole, by somebody who holds no office. The plainest one, counted by its abbreviations, comes first. */
  const quotes = r.q.filter((q) => !q[4] && !q[6] && !q[7] && q[3] === 'en' && q[1] && !/minister|party|president|government/i.test(q[1]) && q[2].length > 50 && q[2].length < 170)
    .map(([who, role, text, , , i]) => ({ who, role, text: text.replace(/,$/, ''), from: raw[i] })).sort((x, y) => (x.text.match(/\b[A-Z]{2,}\b/g) || []).length - (y.text.match(/\b[A-Z]{2,}\b/g) || []).length || x.text.length - y.text.length);
  return { id: full.id, subject: full.s, head: full.h.en, reports, ...n, quotes };
}

/* ---- the long story, a column a day ---- */
function story(start) {
  const s = read(new URL('index.json', A)).stories.find((x) => x.slug.startsWith(start)), d = read(new URL(`${s.slug}.json`, A));
  const raw = d.devs.flatMap((v) => { const wide = new Set(v.r.map((r) => d.outlets[r[0]][2])).size; return v.r.map((r) => ({ outlet: d.outlets[r[0]][3], edition: d.outlets[r[0]][4], lang: r[4], own: r[1], t: r[2], url: r[3], dev: v.id, wide })); });
  const reports = settle(raw), n = tally(reports);
  assert.equal(raw.length, s.reports); assert.equal(n.outlets, s.outlets); assert.equal(n.languages, s.languages);
  const days = []; for (let t = Date.parse(reports[0].day); t <= Date.parse(reports.at(-1).day); t += 864e5) { const k = new Date(t).toISOString().slice(0, 10); days.push({ k, r: reports.filter((r) => r.day === k) }); }
  /* What stands for a day: a report, in English if there is one, of the development the most outlets reported that day. Its hour must be one we trust. */
  days.forEach((x) => { const ok = x.r.filter((r) => r.hour), dev = [...Map.groupBy(ok, (r) => r.dev).values()].sort((a, b) => uniq(b, 'outlet') - uniq(a, 'outlet'))[0] || []; x.lead = dev.find((r) => r.lang === 'en') || dev[0] || x.r[0]; });
  /* The two ends: one outlet, its first English headline and its latest, as far apart as any outlet's; then the outlet with the most between.
     An outlet whose first or latest is somebody's statement, set in quotation marks, is passed over: the page says "latest", so another of its headlines cannot stand in. */
  const en = [...Map.groupBy(reports.filter((r) => r.hour && r.lang === 'en'), (r) => r.outlet).values()].filter((r) => r.length > 2 && ![r[0], r.at(-1)].some((x) => /["“‘]|(^|\s)'/.test(x.own)));
  const ends = most(en, (r) => (Date.parse(r.at(-1).day) - Date.parse(r[0].day)) / 864e5 * 1000 + r.length);
  return { slug: s.slug, subject: s.subject, label: s.label, reports, ...n, days, dropped: raw.length - reports.length, from: ends[0], to: ends.at(-1), rest: days.indexOf(most(days, (x) => x.r.length)) };
}

const outlets = read(new URL('data/sources.json', HERE)), live = read(new URL('data/live.json', HERE));
export const facts = {
  day: { date: day.date, stories: day.multi, top: rank.slice(0, 5), whole: day.whole }, one: record('f8918033'), long: story('ipl-2027'), many: record('68403feb'), lead: record('f62f94fa'),
  outlets: outlets.outlets, languages: Object.keys(outlets.languages), live,
};
[facts.one, facts.long, facts.many, facts.lead].forEach((x) => clocks(x.reports));
assert(facts.long.days.length >= 30 && facts.long.reports.length >= 100 && facts.languages.length === 13);
assert(facts.long.from.hour && facts.long.to.hour);
