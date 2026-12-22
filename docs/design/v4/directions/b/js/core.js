// Shared facts and formatting. Data is frozen in data/; nothing here invents a value.
const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

// The order is fixed everywhere: what happened and what it did (warm), what was done about it (cool), who (violet, pink).
export const KINDS = {
  event: { label: "What happened", icon: I('<circle cx="12" cy="12" r="3.4" fill="currentColor" stroke="none"/><path d="M12 3v2.6M12 18.4V21M3 12h2.6M18.4 12H21M5.6 5.6l1.9 1.9M16.5 16.5l1.9 1.9M18.4 5.6l-1.9 1.9M7.5 16.5l-1.9 1.9"/>') },
  impact: { label: "Impact", icon: I('<path d="M3 17l6-6 4 4 8-9"/><path d="M15 6h6v6"/>') },
  reactions: { label: "Reactions", icon: I('<path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.1A8 8 0 1 1 20 12z"/>') },
  response: { label: "Response", icon: I('<path d="M4 20h16M5 9h14L12 4 5 9zM7 9v8M12 9v8M17 9v8"/>') },
  diplomacy: { label: "Talks", icon: I('<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/>') },
  investigation: { label: "Investigation", icon: I('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>') },
  politics: { label: "Politics", icon: I('<path d="M5 21V4M5 4.5c4-2.4 8 2.4 14 0v9c-6 2.4-10-2.4-14 0"/>') },
  people: { label: "People", icon: I('<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1-4 4-6 7.5-6s6.500 2 7.500 6"/>') },
  explainer: { label: "Explainer", icon: I('<path d="M12 6.500C10 4.800 7 4.500 3.500 5v13.500c3.500-.5 6.500-.2 8.500 1.500 2-1.700 5-2 8.500-1.500V5C17 4.500 14 4.800 12 6.500zM12 6.500V20"/>') },
};
export const ICON = {
  search: I('<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>'),
  back: I('<path d="M15 5l-7 7 7 7"/>'), next: I('<path d="M9 5l7 7-7 7"/>'),
  close: I('<path d="M6 6l12 12M18 6L6 18"/>'), up: I('<path d="M5 14l7-7 7 7"/>'), down: I('<path d="M5 10l7 7 7-7"/>'),
  out: I('<path d="M7 17L17 7M9 7h8v8"/>'),
  follow: `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="plus" d="M12 5v14M5 12h14"/><path class="tick" d="M5 12.500l4.500 4.500L19 7.500"/></svg>`,
  link: I('<path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1"/>'),
  sun: I('<circle cx="12" cy="12" r="4"/><path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M18.700 5.300l-1.400 1.400M6.700 17.300l-1.400 1.400"/>'),
  moon: I('<path d="M20 14.500A8 8 0 1 1 9.500 4a6.500 6.500 0 0 0 10.500 10.500z"/>'),
  stories: I('<rect x="3.500" y="4" width="9" height="16" rx="2.500"/><rect x="15" y="4" width="5.500" height="6.500" rx="2"/><rect x="15" y="13.500" width="5.500" height="6.500" rx="2"/>'),
  following: I('<path d="M6 4.500h12a1 1 0 0 1 1 1V20l-7-4.500L5 20V5.500a1 1 0 0 1 1-1z"/>'),
  latest: I('<path d="M12 19V6M6 11.500L12 5.500l6 6M5 21h14"/>'),
};
export const LANGS = { en: ["English", "English"], hi: ["हिन्दी", "Hindi"], ta: ["தமிழ்", "Tamil"], te: ["తెలుగు", "Telugu"], ml: ["മലയാളം", "Malayalam"], kn: ["ಕನ್ನಡ", "Kannada"], bn: ["বাংলা", "Bengali"], mr: ["मराठी", "Marathi"], gu: ["ગુજરાતી", "Gujarati"], pa: ["ਪੰਜਾਬੀ", "Punjabi"], or: ["ଓଡ଼ିଆ", "Odia"], as: ["অসমীয়া", "Assamese"], ur: ["اردو", "Urdu"] };

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const num = (n) => Number(n).toLocaleString("en-IN");
export const plural = (n, one, many = one + "s") => `${num(n)} ${n === 1 ? one : many}`;
export const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
export const phone = () => matchMedia("(max-width:899px)").matches;

const TZ = "Asia/Kolkata", fmt = (o) => new Intl.DateTimeFormat("en-IN", { timeZone: TZ, ...o });
const fDay = fmt({ day: "numeric", month: "short" }), fClock = fmt({ hour: "numeric", minute: "2-digit", hour12: true }), fWeek = fmt({ weekday: "long" }), fMonth = fmt({ month: "short" }), fNum = fmt({ day: "numeric" });
export const dayOf = (iso) => new Date(Date.parse(iso) + 198e5).toISOString().slice(0, 10); // IST calendar day
export const clock = (iso) => (iso ? fClock.format(new Date(iso)) : "time not given");
export const date = (iso) => fDay.format(new Date(iso));
export const stamp = (iso) => (iso ? `${date(iso)}, ${clock(iso)}` : "time not given");
const noon = (d) => new Date(`${d}T12:00:00+05:30`);
export const dayParts = (d) => ({ n: fNum.format(noon(d)), m: fMonth.format(noon(d)), w: fWeek.format(noon(d)), short: fDay.format(noon(d)) });
export const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

// One scale for the whole product: colour is stronger the more outlets reported it.
export const depth = (outlets) => (outlets >= 25 ? 3 : outlets >= 10 ? 2 : outlets >= 3 ? 1 : 0);
export const kindTag = (k) => `<span class="kind"><span class="bead">${KINDS[k].icon}</span>${KINDS[k].label}</span>`;

// Where the subject of a photograph stands, in per cent from the left, for the ones a narrow crop would cut out. Set by eye, keyed by the end of the slug.
const FOCUS = { "e79c85": 85, "8791a7": 65, "5c03dc": 0, "017a6f": 10, "ba87e0": 58, "449f45": 85, "cf4194": 97, "494c30": 90, "2ca58e": 40, "68e33d": 85, "c2e841": 75, "be3b50": 40, "f14e77": 30, "e60078": 65, "5697a8": 4, "24bd67": 35 };
export const crop = (s) => (s.slug.slice(-6) in FOCUS ? `--pos:${FOCUS[s.slug.slice(-6)]}% 30%;` : "");

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window: the choice lasts for this visit */ } };
export const state = { kind: null, q: "", lang: read("b.lang", ""), follows: new Set(read("b.follows", [])), listY: 0, from: null };
export const setLang = (l) => { state.lang = l; write("b.lang", l); };
export const toggleFollow = (slug) => { state.follows.has(slug) ? state.follows.delete(slug) : state.follows.add(slug); write("b.follows", [...state.follows]); return state.follows.has(slug); };
export const say = (t) => { $("#say").textContent = t; };

export const LIST = window.PRISM.stories.slice().sort((a, b) => b.counts.outlets - a.counts.outlets || b.counts.reports - a.counts.reports);

// What a story is led by: Prism's English label, or an outlet's own headline when no English outlet has it (or the reader chose a language).
export function lead(s) {
  const own = state.lang && state.lang !== "en" ? s.langs[state.lang] && state.lang : !s.langs.en && Object.keys(s.langs).sort((a, b) => (s.langs[a].at < s.langs[b].at ? 1 : -1))[0];
  return own ? { text: s.langs[own].t, lang: own, by: s.langs[own].o, sub: s.label } : { text: s.label, lang: "en" };
}

const cache = new Map();
export async function loadStory(slug) {
  if (cache.has(slug)) return cache.get(slug);
  const meta = LIST.find((s) => s.slug === slug);
  if (!meta) return null;
  let raw;
  if (meta.shared) {
    if (!window.STORIES) await new Promise((ok, no) => { const s = Object.assign(document.createElement("script"), { src: "../../../v3/screens/story/data/stories.js", onload: ok, onerror: () => no(new Error("stories.js did not load")) }); document.head.append(s); });
    raw = window.STORIES.stories[meta.shared];
  } else {
    const r = await fetch(`data/s/${slug}.json`);
    if (!r.ok) throw new Error(`${r.status} for ${slug}`);
    raw = await r.json();
  }
  const developments = raw.developments.map((d) => ({
    id: d.id, short: d.id.slice(0, 8), title: d.title, kind: KINDS[d.facet] ? d.facet : "event", at: d.at, day: dayOf(d.at), outlets: d.source_count, quotes: d.quotes,
    reports: d.reports.map(([o, title, at, url, lang]) => ({ outlet: raw.outlets[o]?.name ?? o, title, at, url, lang })),
  }));
  const byDay = new Map();
  for (const d of developments) (byDay.get(d.day) ?? byDay.set(d.day, []).get(d.day)).push(d);
  const news = [...byDay.keys()].sort(), first = news[0], last = news.at(-1);
  const days = Array.from({ length: daysBetween(first, last) + 1 }, (_, i) => { const d = addDays(first, i); return { d, devs: byDay.get(d) ?? [] }; });
  const story = { ...meta, developments, days, news, first, last };
  cache.set(slug, story);
  return story;
}
