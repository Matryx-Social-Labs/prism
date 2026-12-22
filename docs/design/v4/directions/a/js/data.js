import { saved, dayKey, daysBefore } from './util.js';

const cache = new Map();
/* These publishers do not serve their photographs to other sites, so the page does not ask for them. */
const REFUSES = /^https:\/\/(\w+\.ndtvimg\.com|img-mm\.manoramaonline\.com)\//;
const usable = (j) => ({ ...j, devs: j.devs.map((d) => ({ ...d, r: d.r.map((x) => (REFUSES.test(x[5]) ? x.slice(0, 5) : x)) })) });
export const DAYS = 14;   // how far back a story may have its newest report and still be among the latest; the columns on a pane are these days
export const db = { stories: [], bySlug: new Map(), read_at: null, at: null };   // at: when the newest report of any story was published
export const state = {
  tab: 'stories', subject: null, query: '', sort: saved.get('sort', 'wide'),
  lang: new URLSearchParams(location.search).get('lang') || saved.get('lang', 'en'),
  look: new URLSearchParams(location.search).get('theme') || saved.get('look', null),   // the theme the reader chose, if they chose one
  glass: saved.get('glass', 'clear'), followed: new Set(saved.get('followed', [])),
};

/* From the day of the first report to the day of the newest, both counted, as the day ruler shows them. */
const span = (by) => { const k = Object.keys(by).sort(); return Math.round((Date.parse(k.at(-1)) - Date.parse(k[0])) / 864e5) + 1; };
export async function loadIndex() {
  const j = await (await fetch('data/index.json')).json();
  /* A story stands at the development its timeline opens on, so a pane names what opening it shows. Whether it has gone quiet is told by its newest report. */
  db.at = j.stories[0].at; const first = daysBefore(dayKey(db.at), DAYS - 1);
  db.stories = j.stories.map((s) => ({ ...s, at: s.new[2], days: span(s.by), old: dayKey(s.at) < first })); db.read_at = j.read_at; db.bySlug = new Map(db.stories.map((s) => [s.slug, s]));
}
export function loadStory(slug) {
  if (!cache.has(slug)) {
    cache.set(slug, fetch(`data/${slug}.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(usable)
      .catch((e) => { cache.delete(slug); throw e; }));
  }
  return cache.get(slug);
}
export function toggleFollow(slug) {
  const next = new Set(state.followed);
  const on = !next.delete(slug); if (on) next.add(slug);
  state.followed = next; saved.set('followed', [...next]);
  return on;
}
/* A story's headline in the reader's language is a report's own headline, never a translation. It may be about one part of the story, so the story's own name goes with it. */
export function headline(s, lang = state.lang) {
  const h = lang !== 'en' && s.heads[lang];
  return h ? { text: h[1], lang, by: h[0], story: s.label } : { text: s.label, lang: 'en', by: null };
}
const ORDER = { wide: (a, b) => a.old - b.old || b.outlets - a.outlets || b.reports - a.reports, new: (a, b) => (a.at < b.at ? 1 : -1) };
export function visible(subject = state.subject) {
  const q = state.query.trim().toLocaleLowerCase();
  return [...db.stories].sort(ORDER[state.sort]).filter((s) => (state.tab !== 'following' || state.followed.has(s.slug))
    && (!subject || s.subject === subject)
    && (!q || s.label.toLocaleLowerCase().includes(q) || Object.values(s.heads).some((h) => h[1].toLocaleLowerCase().includes(q))));
}
