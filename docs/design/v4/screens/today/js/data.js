import { A, LANGS, saved, dayKey, esc, web, count, time, dayShort } from './sys.js';

const q = new URLSearchParams(location.search);
export const DAY = '2026-12-14';          // the last day the archive marks as whole
let force = q.get('state');               // loading | error | offline | record-error | nophoto: to see a state on purpose
export const offline = force === 'offline';
export const pref = { lang: LANGS[q.get('lang')] ? q.get('lang') : saved.get('lang', 'en') };
export const setLang = (l) => { pref.lang = l; saved.set('lang', l); dispatchEvent(new Event('today:lang')); };

const files = new Map();
function get(path) {
  if (!files.has(path)) {
    files.set(path, fetch(path).then((r) => { if (!r.ok) throw new Error(`${path}: ${r.status}`); return r.json(); }).catch((e) => { files.delete(path); throw e; }));
  }
  return files.get(path);
}
const never = () => new Promise(() => {});
/* A retry is the reader's, so it clears the state that was asked for in the address. */
export const retry = () => { force = null; };

/** One day: the file as it is, with `by` (id to item), `seven` (the edition's items in order) and `on` (its date). */
export async function loadDay(date = DAY) {
  if (force === 'loading') return never();
  if (force === 'error') throw new Error('asked for');
  const d = await get(`data/day-${date}.json`);
  const by = new Map(d.items.map((i) => [i.id, i]));
  return { ...d, by, seven: d.edition.map((id) => by.get(id)) };
}
/** One record with its reports. `r` rows become objects, oldest first; a report with no time comes last. */
export async function loadRecord(id) {
  if (force === 'loading') return never();
  if (force === 'record-error') throw new Error('asked for');
  const f = await get(`data/records/${id[0]}.json`), x = Array.isArray(f) ? f.find((r) => r.id === id) : f[id];
  if (!x) throw new Error(`no record ${id}`);
  const reports = x.r.map(([pub, ed, lang, title, at, url, img], i) => ({ i, pub, ed, name: ed ? `${pub} · ${ed}` : pub, lang, title, at, url, img }))
    .sort((a, b) => (a.at ? Date.parse(a.at) : Infinity) - (b.at ? Date.parse(b.at) : Infinity));
  const byRow = new Map(reports.map((r) => [r.i, r]));
  const quotes = x.q.map(([who, role, text, lang, reported, row, translated, src]) => ({ who, role, text, lang, reported: !!reported, translated: !!translated,
    from: src ? { name: src[0], at: src[1], url: src[2] } : byRow.get(row) }));
  const near = Object.fromEntries(Object.entries(x.near ?? {}).filter(([, v]) => v).map(([k, [nid, title, at, kind]]) => [k, { id: nid, title, at, kind }]));
  return { id, summary: x.summary, brief: x.brief, fixed: x.fixed ?? [], reports, quotes, near };
}
/** The day item for a record, from whichever of the two days holds it. */
export async function findItem(id, date = DAY) {
  for (const d of [date, DAY, '2026-12-15']) { const day = await loadDay(d); if (day.by.has(id)) return { item: day.by.get(id), day }; }
  throw new Error(`no item ${id}`);
}

/* Counting. A count is of publishers, as Prism's API counts them, up to a moment. */
export const midnight = (date) => Date.parse(`${date}T00:00:00+05:30`) + 864e5;
/** Outlets, reports and languages by a moment (ms), and what came after it. A report with no time is never "by" a moment. */
export function upTo(reports, ms) {
  const names = (rs) => new Set(rs.map((r) => r.pub)), dated = reports.filter((r) => r.at), then = dated.filter((r) => Date.parse(r.at) < ms), pubs = names(then), known = names(dated);
  return { outlets: pubs.size, reports: then.length, langs: [...new Set(then.map((r) => r.lang))], laterOutlets: known.size - pubs.size, laterReports: dated.length - then.length,
    untimed: reports.length - dated.length, untimedOutlets: names(reports).size - known.size };   // outlets whose only report gives no time
}
/** In a sentence of counts, a number stays on the line of what it counts: "1 more outlet" never ends a line at "1". */
export const bind = (t) => t.replace(/\d (more )?/g, (m) => m.replaceAll(' ', '\u00a0'));
/** "latest 15 Dec, 10:33 am": says by itself that a count goes past the day being read. */
export const latest = (item, date) => `latest ${dayKey(item.z) === date ? '' : `${dayShort(item.z)}, `}${time(item.z)}`;
export const reportedBy = (item) => `Reported by ${count(item.o, 'outlet')} in ${count(item.l.length, 'language')}`;

/* A headline is an outlet's own, in the reader's language when an outlet wrote one in it. */
export function headline(item, lang = pref.lang) {
  const l = [lang, 'en', item.l[0], ...Object.keys(item.h)].find((k) => item.h[k]), [text, by] = item.h[l];
  return { text, lang: l, by, line: `${by}’s\u00a0headline${l === lang ? '' : ` in ${LANGS[l][1]}`}` };
}
export const headAttr = (h) => `lang="${esc(h.lang)}"${h.lang === 'ur' ? ' dir="rtl"' : ''}`;

/* What the reader has read stays on this device. */
const seen = new Map();
export const readOf = (date) => { if (!seen.has(date)) seen.set(date, new Set(saved.get(`today.read.${date}`, []))); return seen.get(date); };
export function markRead(date, id) {
  const s = readOf(date); if (s.has(id)) return false;
  seen.set(date, new Set([...s, id])); saved.set(`today.read.${date}`, [...readOf(date)]);
  dispatchEvent(new CustomEvent('today:read', { detail: { date, id } })); return true;
}
/* Time from the first item to the end, for one sitting of under 15 minutes; otherwise nothing is printed. */
let began = null;
export const begin = () => { began ??= Date.now(); };
export function sitting() { const m = began && (Date.now() - began) / 6e4; return !began || m >= 15 ? null : m < 1 ? 'under 1 min' : `${Math.floor(m)} min`; }

export const followed = () => new Set(saved.get('followed', []));
export function toggleFollow(slug) { const s = followed(), on = !s.has(slug); if (on) s.add(slug); else s.delete(slug); saved.set('followed', [...s]); return on; }

/* A story opens in the prototype when it is there, and on the live site when it is not. */
let inA = new Set();
export const storiesReady = get(`${A}data/index.json`).then((j) => { inA = new Set(j.stories.map((s) => s.slug)); }).catch(() => {});
export const storyLink = (slug) => (inA.has(slug) ? `href="${A}#/s/${esc(slug)}"` : `href="https://readprism.news/trending/${esc(slug)}" target="_blank" rel="noopener"`);
export const recordLink = (id, day) => (day?.by.has(id) ? `href="#/r/${esc(id)}"` : `href="https://readprism.news/story/${esc(id)}" target="_blank" rel="noopener"`);

/** A photograph in a box that does not move. `p` is [url, credit, focal point] or a url. */
export function photo(p, cls = '', eager = false) {
  const [src, , focus] = Array.isArray(p) ? p : [p];
  if (!src || force === 'nophoto') return `<div class="ph none ${cls}"></div>`;
  return `<div class="ph ${cls}"${focus ? ` style="--fp:${esc(focus)}"` : ''}><img src="${web(src)}" alt="" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" referrerpolicy="no-referrer"></div>`;
}
for (const [ev, cls] of [['load', 'in'], ['error', 'none']]) document.addEventListener(ev, (e) => { if (e.target.tagName === 'IMG') e.target.closest('.ph')?.classList.add(cls); }, true);
