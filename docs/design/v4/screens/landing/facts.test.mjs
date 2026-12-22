// node facts.test.mjs : the data rules, on cases made for them. Then the real data goes through them, which stops if a count disagrees.
import assert from 'node:assert/strict';
import { settle, trusted, clocks, facts } from './facts.mjs';
const r = (outlet, t, own = 'x') => ({ outlet, t, own });
assert(!trusted('Amar Ujala', '2026-12-14T05:00:00Z') && !trusted('NDTV', '2026-12-14T00:00:00+00:00') && !trusted('NDTV', null) && trusted('NDTV', '2026-12-14T00:00:01+00:00'));
const s = settle([r('Amar Ujala', '2026-12-14T01:00:00Z'), r('NDTV', '2026-12-14T09:00:00Z'), r('NDTV', '2026-12-14T09:00:00+00:00', 'again'), r('BBC', '2026-12-14T08:00:00Z'), r('BBC', null), r('BBC', '2026-12-14T19:00:00Z')]);
assert.deepEqual(s.map((x) => [x.outlet, x.day, x.hour]), [['BBC', '2026-12-14', true], ['NDTV', '2026-12-14', true], ['Amar Ujala', '2026-12-14', false], ['BBC', '2026-12-15', true], ['BBC', null, false]]);
const morning = Array.from({ length: 10 }, (_, i) => r('A', `2026-12-${10 + i}T02:00:00Z`));
assert.throws(() => clocks(settle(morning)), /none after noon/); clocks(settle(morning.slice(1)));
const { long: l, one, many, lead } = facts;
for (const x of [one, l, many, lead]) console.log((x.label || x.head[0]).slice(0, 70), '|', x.subject, x.reports.length, 'reports', x.outlets, 'outlets', x.languages, 'languages', x.reports.filter((y) => !y.hour).length, 'without an hour');
console.log('long:', l.days.length, 'days, dropped', l.dropped, '\n from', l.from.day, l.from.outlet, '|', l.from.own, '\n to  ', l.to.day, l.to.outlet, '|', l.to.own, '\n rest', l.days[l.rest].k, l.days[l.rest].r.length, '|', l.days[l.rest].lead.outlet, l.days[l.rest].lead.own);
console.log('days with none', l.days.filter((d) => !d.r.length).length, 'leads not English', l.days.filter((d) => d.lead && d.lead.lang !== 'en').length);
console.log(facts.day.top.map((i) => `${i.o} ${i.l.length} ${i.s} ${i.h.en[0]} (${i.h.en[1]}) | ${i.h.hi?.[1]} | ${i.h.kn?.[1]}`).join('\n'));
for (const x of [one, lead]) console.log('quotes', x.quotes.length, x.quotes.slice(0, 3).map((q) => `${q.text} — ${q.who}, ${q.role}, ${q.from.outlet}`));
console.log('ok');
