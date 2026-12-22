// Builds data/ from answers of Prism's public API saved earlier. It asks nothing of the network.
//   node tools/build-data.mjs <folder>   the folder holds ar-<day>.json (/archive/{day}), ev/<id>.json (/events/{id}), st/<slug>.json (/trending/{slug})
// The edition is not served yet (404 for every day), so it is chosen here by the repository's own rule (correlation/edition.py: two outlets or more,
// most outlets, then most languages, two to a subject, seven at most). One difference: the rule's window is 6 am to 6 am, and no public field says
// when Prism first saw a record, so the window here is the archive's, midnight to midnight, India time.
import fs from 'fs';
import assert from 'assert';
const IN = process.argv[2], OUT = new URL('../data/', import.meta.url).pathname;
const J = (f) => JSON.parse(fs.readFileSync(`${IN}/${f}`));
const LANG = { hi: 'Hindi', bn: 'Bengali', gu: 'Gujarati', mr: 'Marathi', ta: 'Tamil', te: 'Telugu', ur: 'Urdu' };
const SECTOR = { politics: 'politics', business: 'business', finance: 'business', technology: 'tech', cybersecurity: 'tech', sports: 'sports', health: 'health', science: 'health', entertainment: 'entertainment' };
/* Photographs chosen by hand for the seven of 14 December: [which report's, focal point]. The rest take the first one a report carries. */
const PHOTO = { f62f94fa: [3, '50% 40%'], '68403feb': [16, '50% 40%'], f40cb184: [9, '72% 30%'], d9aecc9c: [17, '50% 60%'], f8918033: [7, '60% 45%'], '37fee055': [5, '50% 40%'], '0bb2422c': [13, '50% 20%'] };
const REFUSES = /^https?:\/\/(\w+\.ndtvimg\.com|img-mm\.manoramaonline\.com|etimg\.etb2bimg\.com|www\.dharitri\.com)\//;   // the first two do not serve other sites; the last two send thumbnails
const picture = (u) => (URL.canParse(u || '') && !REFUSES.test(u) ? u.replace(/&amp;/g, '&').replace(/(mathrubhumi\.com.*)\?w=384$/, '$1?w=1200').replace(/(assettype\.com.*)\?w=\d+$/, '$1?w=1200') : null);

/* A feed's printed name: its publisher, then the edition when the publisher has several. BBC · Telugu; The Hindu · Kerala. */
/* Prism has read this outlet's 12-hour clock without its "pm", so an afternoon report is stored 12 hours early and a morning one is not, and nothing says which is which.
   Until that is repaired its reports carry no time here: they are listed and counted, never placed at an hour and never first. Then empty this set and build again. */
const CLOCK_WRONG = new Set(['Amar Ujala']);
const all = fs.readdirSync(`${IN}/ev`).map((f) => J(`ev/${f}`)), main = new Map();
for (const e of all) for (const x of [...e.sources, ...e.claims.flatMap((g) => g.claims)]) if (CLOCK_WRONG.has(x.source_name)) x.published_at = null;
for (const e of all) for (const s of e.sources) if (s.source_slug === s.publisher) main.set(s.publisher, s.source_name);
const named = (s) => {
  if (s.publisher === 'bbc') return ['BBC', LANG[s.language]];
  const own = main.get(s.publisher) ?? s.source_name.split(' — ')[0], [, second] = s.source_name.split(' — ');
  return [own, second ?? (s.source_name === own ? null : s.source_name)];
};
const say = ([p, e]) => (e ? `${p} · ${e}` : p);

const stories = new Map(fs.readdirSync(`${IN}/st`).map((f) => { const s = J(`st/${f}`); return [f.slice(0, -5), s]; }));
const shard = {}, timesOf = (e) => e.sources.map((s) => s.published_at).filter(Boolean).sort();
const firstAt = (d) => { const e = all.find((x) => x.id === d.id); return e ? timesOf(e)[0] ?? null : d.first_published_at; };   // a development that is not in this folder keeps the time Prism gave
function record(e) {
  const src = [...e.sources].sort((a, b) => ((a.published_at || '9') < (b.published_at || '9') ? -1 : 1)), st = stories.get(e.story_slug);
  const devs = st?.developments ?? [], i = devs.findIndex((d) => d.id === e.id), brief = (d) => d && [d.id, d.title, firstAt(d), d.facet];
  const quotes = e.claims.flatMap((g) => g.claims.map((c) => {
    const k = src.findIndex((x) => x.article_id === c.article_id);
    return [g.speaker, g.role, c.quote_text, c.lang, c.speech === 'reported' ? 1 : 0, k, c.translated ? 1 : 0, k < 0 ? [c.source_name, c.published_at, c.url] : 0];
  }));
  return {
    id: e.id, summary: e.summary, brief: e.lens_briefs.reader ?? null, fixed: e.corrections,
    r: src.map((x) => [...named(x), x.language, x.title, x.published_at, x.url, picture(x.image_url)]), q: quotes,
    near: i < 0 ? null : { later: brief(devs[i - 1]), earlier: brief(devs[i + 1]) },
  };
}
function item(e) {
  const pubs = new Set(e.sources.map((s) => s.publisher)), langs = {}; e.sources.forEach((s) => { langs[s.language] = (langs[s.language] || 0) + 1; });
  const bySlug = new Map(e.sources.map((s) => [s.source_slug, s])), heads = {};
  for (const h of e.projection.headlines ?? []) { const s = bySlug.get(h.source_slug); if (s && h.title) heads[h.lang] = [h.title, say(named(s))]; }
  if (!Object.keys(heads).length) e.sources.forEach((s) => { heads[s.language] ??= [s.title, say(named(s))]; });
  const own = PHOTO[e.id.slice(0, 8)], p = own ? e.sources[own[0]] : e.sources.find((s) => picture(s.image_url)), st = stories.get(e.story_slug), dev = st?.developments.find((d) => d.id === e.id);
  const times = timesOf(e);
  return {
    id: e.id, s: SECTOR[e.sector] ?? (e.subject_path ?? 'civic').split('.')[0], o: pubs.size, l: Object.keys(langs).sort((a, b) => langs[b] - langs[a]), r: e.sources.length,
    a: times[0] ?? null, z: times.at(-1) ?? null, k: dev?.facet ?? null, st: st ? [st.slug, st.label, st.counts.developments] : null, p: p ? [picture(p.image_url), say(named(p)), own?.[1] ?? '50% 24%'] : null, h: heads,
  };
}
const DAYS = { '2026-12-14': [], '2026-12-15': JSON.parse(fs.readFileSync(`${IN}/feed100.json`)).items.filter((i) => i.source_count === 1).slice(0, 24).map((i) => i.id) };
const byId = new Map(all.map((e) => [e.id, e]));
for (const [day, singles] of Object.entries(DAYS)) {
  const a = J(`ar-${day}.json`), root = (e) => (e.subject_path ? e.subject_path.split('.')[0] : null);
  const items = [...a.items.map((i) => i.id), ...singles].filter((i) => byId.has(i)).map((i) => item(byId.get(i))).sort((x, y) => y.o - x.o || y.l.length - x.l.length || (y.z ?? '').localeCompare(x.z ?? ''));
  const seven = [], per = {};
  for (const i of items) { const r = root(byId.get(i.id)); if (seven.length === 7) break; if (i.o < 2 || (r && per[r] >= 2)) continue; per[r] = (per[r] || 0) + 1; seven.push(i.id); }
  items.forEach((i) => { const r = record(byId.get(i.id)); (shard[i.id[0]] ??= {})[i.id] = r; });
  fs.writeFileSync(`${OUT}day-${day}.json`, JSON.stringify({ date: day, whole: a.whole_day, from: a.read_from, to: a.read_to, records: a.records, multi: a.multi_outlet, single: a.single_source, languages: a.languages, read: byId.get(seven[0]).monitored_outlets, prev: a.prev, next: a.next, edition: seven, items }));
  console.log(day, items.length, 'items', seven.map((i) => { const x = items.find((y) => y.id === i); return `${x.o}/${x.l.length} ${x.s} ${x.k} "${x.h.en?.[0]?.slice(0, 50)}"`; }).join('\n   '));
}
fs.writeFileSync(`${OUT}day-2026-12-16.json`, JSON.stringify({ date: '2026-12-16', whole: false, read_none: true, prev: J('ar-2026-12-16.json').prev, next: J('ar-2026-12-16.json').next, edition: [], items: [] }));
let named_ok = 0; for (const s of Object.values(shard)) for (const r of Object.values(s)) { const pubs = new Set(r.r.map((x) => x[0])).size; assert.equal(pubs, new Set(byId.get(r.id).sources.map((x) => x.publisher)).size); named_ok++; }   // the outlets named are the outlets counted
fs.rmSync(`${OUT}records`, { recursive: true, force: true }); fs.mkdirSync(`${OUT}records`);
for (const k in shard) fs.writeFileSync(`${OUT}records/${k}.json`, JSON.stringify(shard[k]));
console.log(named_ok, 'records: outlets named = outlets counted');
