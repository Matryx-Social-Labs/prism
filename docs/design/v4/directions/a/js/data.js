import { saved } from './util.js';

const cache = new Map();
export const db = { stories: [], bySlug: new Map(), read_at: null };
export const state = {
  tab: 'stories', subject: null, query: '',
  lang: new URLSearchParams(location.search).get('lang') || saved.get('lang', 'en'),
  glass: saved.get('glass', 'clear'), followed: new Set(saved.get('followed', [])),
};

export async function loadIndex() {
  const j = await (await fetch('data/index.json')).json();
  db.stories = j.stories; db.read_at = j.read_at; db.bySlug = new Map(j.stories.map((s) => [s.slug, s]));
}
export function loadStory(slug) {
  if (!cache.has(slug)) {
    cache.set(slug, fetch(`data/${slug}.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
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
/* A story's headline in the reader's language is a report's own headline, never a translation. */
export function headline(s, lang = state.lang) {
  const h = lang !== 'en' && s.heads[lang];
  return h ? { text: h[1], lang, by: h[0] } : { text: s.label, lang: 'en', by: null };
}
export function visible(subject = state.subject) {
  const q = state.query.trim().toLocaleLowerCase();
  return db.stories.filter((s) => (state.tab !== 'following' || state.followed.has(s.slug))
    && (!subject || s.subject === subject)
    && (!q || s.label.toLocaleLowerCase().includes(q) || Object.values(s.heads).some((h) => h[1].toLocaleLowerCase().includes(q))));
}
