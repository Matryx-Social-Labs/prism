// Builds the three landing pages from the prototype's own data: node build.mjs   (then: fonts.py, only when words in Indian scripts or the UI text changed)
// Every figure and every headline on the pages is read here. Nothing is typed into a page by hand, and the asserts stop the build if a count disagrees.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { pages, chooser } from './pages.mjs';

const HERE = new URL('.', import.meta.url), DATA = new URL('../../directions/a/data/', HERE);
globalThis.matchMedia = () => ({ matches: false });   // util.js asks for it when it loads
const system = await import('../../directions/a/js/util.js'), U = { ...system, time: (t) => system.time(t).replace(' ', '\u00a0') };   // an hour and its am or pm stay on one line
const read = (u) => JSON.parse(fs.readFileSync(u, 'utf8'));
const index = read(new URL('index.json', DATA)).stories;

/* One story as its reports in the order they were made. A report: when, language, publisher, edition, its own headline, address, photograph, how many outlets carried its development. */
function story(s) {
  const d = read(new URL(`${s.slug}.json`, DATA));
  const reports = d.devs.flatMap((v) => {
    const wide = new Set(v.r.map((r) => d.outlets[r[0]][2])).size;
    return v.r.map((r) => ({ t: r[2], day: U.dayKey(r[2]), lang: r[4], pub: d.outlets[r[0]][3], name: U.named(d.outlets[r[0]]), own: r[1].replace(/\s+/g, ' ').trim(), url: r[3], img: r[5], dev: v.id, wide }));
  }).sort((a, b) => (a.t < b.t ? -1 : 1));
  const uniq = (k) => new Set(reports.map((r) => r[k])).size;
  assert.equal(reports.length, s.reports, `${s.slug}: reports`);
  assert.equal(uniq('pub'), s.outlets, `${s.slug}: outlets`);
  assert.equal(uniq('lang'), s.languages, `${s.slug}: languages`);
  const span = []; for (let k = reports[0].day; k <= reports.at(-1).day; k = U.day.next(k)) span.push({ k, r: reports.filter((r) => r.day === k) });
  return { ...s, all: reports, span, first: reports[0], latest: reports.at(-1) };
}
/* The outlets Prism reads, as its public API lists them; saved with the time it was read. */
const src = read(new URL('data/sources.json', HERE));
const byLang = Object.entries(src.languages).map(([lang, outlets]) => ({ lang, outlets })).sort((a, b) => b.outlets - a.outlets || (U.LANGS[a.lang][1] < U.LANGS[b.lang][1] ? -1 : 1));
assert.equal(byLang.length, 13);

const world = { U, index, stories: index.map(story), src, byLang };
const need = {};   // the words set in each script, for fonts.py
const hear = (lang, text) => { if (lang !== 'en') need[lang] = [...new Set((need[lang] || '') + text)].join(''); };
Object.entries(U.LANGS).forEach(([l, [own]]) => hear(l, own));
for (const p of pages(world)) {
  assert(!/undefined|NaN|\[object/.test(p.html), `${p.file}: a value is missing`);
  fs.writeFileSync(new URL(`${p.file}.html`, HERE), p.html);
  fs.writeFileSync(new URL(`data/${p.file}.json`, HERE), JSON.stringify(p.data));
  p.data.forEach((r) => hear(r[1], r[3])); hear(p.story.latest.lang, p.story.latest.own);
  console.log(p.file, `${(p.html.length / 1024).toFixed(1)} KB`, `data ${(JSON.stringify(p.data).length / 1024).toFixed(1)} KB`);
}
fs.writeFileSync(new URL('index.html', HERE), chooser(world));
const work = new URL('../../../../../.context/tmp/t083d/', HERE); fs.mkdirSync(work, { recursive: true });
fs.writeFileSync(new URL('need.json', work), JSON.stringify(need));
