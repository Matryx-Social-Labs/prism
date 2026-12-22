export const SUBJECTS = {
  politics: 'Politics', civic: 'Civic & Safety', business: 'Business & Markets', sports: 'Sports',
  tech: 'Tech & Cyber', health: 'Health & Science', education: 'Education', entertainment: 'Entertainment',
};
export const LANGS = {
  en: ['English', 'English'], hi: ['हिन्दी', 'Hindi'], ml: ['മലയാളം', 'Malayalam'], kn: ['ಕನ್ನಡ', 'Kannada'], ta: ['தமிழ்', 'Tamil'],
  te: ['తెలుగు', 'Telugu'], mr: ['मराठी', 'Marathi'], or: ['ଓଡ଼ିଆ', 'Odia'], ur: ['اردو', 'Urdu'], bn: ['বাংলা', 'Bengali'],
  gu: ['ગુજરાતી', 'Gujarati'], pa: ['ਪੰਜਾਬੀ', 'Punjabi'], as: ['অসমীয়া', 'Assamese'],
};
export const $ = (q, r = document) => r.querySelector(q);
export const $$ = (q, r = document) => [...r.querySelectorAll(q)];
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
export const web = (u) => (/^https?:\/\//.test(u || '') ? esc(u) : '#');
export const node = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
export const n = (k, one, many = one + 's') => `<span><b>${k.toLocaleString('en-IN')}</b> ${k === 1 ? one : many}</span>`;
export const count = (k, one, many = one + 's') => `${k.toLocaleString('en-IN')} ${k === 1 ? one : many}`;

const TZ = 'Asia/Kolkata';
const F = (o) => new Intl.DateTimeFormat('en-IN', { timeZone: TZ, ...o });
const DAYKEY = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const [T, DM, DMON, MON, WD] = [F({ hour: 'numeric', minute: '2-digit' }), F({ day: 'numeric', month: 'short' }), F({ day: 'numeric', month: 'long' }), F({ month: 'short' }), F({ weekday: 'long' })];
export const time = (t) => T.format(new Date(t)).toLowerCase();
export const dayKey = (t) => DAYKEY.format(new Date(t));
export const dayShort = (t) => DM.format(new Date(t));
const noon = (k) => new Date(k + 'T12:00:00+05:30');
export const day = { num: (k) => +k.slice(8), long: (k) => DMON.format(noon(k)), month: (k) => MON.format(noon(k)), week: (k) => WD.format(noon(k)), next: (k) => dayKey(noon(k).getTime() + 864e5) };
export const at = (t, onDay) => (!t ? 'time not given' : dayKey(t) === onDay ? time(t) : `${dayShort(t)}, ${time(t)}`);
export function after(ms) {
  const m = Math.round(ms / 6e4), h = Math.floor(m / 60), d = Math.floor(h / 24);
  if (m < 1) return 'within a minute';
  if (m < 60) return count(m, 'minute');
  if (h < 48) return count(h, 'hour') + (m % 60 && h < 6 ? ` ${count(m % 60, 'minute')}` : '');
  return count(d, 'day');
}
/* Where the light stands at an hour of the day in India: left at midnight, high at noon, right at the end of the evening. */
const hourOf = (t) => { const m = new Date(new Date(t).getTime() + 198e5); return m.getUTCHours() + m.getUTCMinutes() / 60; };
/* The light has a colour for each hour as well as a place. A day has four stations and every subject names its own colour for each (tokens.css):
   --a and --b are the stations either side of the hour, --m how far it is from the first to the second. --hx is where it enters along the top of a pane. */
const STATIONS = ['night', 'dawn', 'noon', 'dusk', 'night'];
const hourLight = (t) => { const h = hourOf(t), q = h / 6, i = Math.floor(q); return { '--hx': `${(6 + (h / 24) * 88).toFixed(0)}%`, '--a': `var(--${STATIONS[i]})`, '--b': `var(--${STATIONS[i + 1]})`, '--m': `${((q - i) * 100).toFixed(0)}%` }; };
export const litFrom = (t) => Object.entries(hourLight(t)).map((e) => e.join(':')).join(';');
export const lightUp = (el, t) => Object.entries(hourLight(t)).forEach(([k, v]) => el.style.setProperty(k, v));
export function lightAt(t) {
  const h = hourOf(t);
  return `translate3d(${(4 + (h / 24) * 92).toFixed(1)}vw,${(82 - Math.sin((h / 24) * Math.PI) * 66).toFixed(1)}vh,0) scale(${wide.matches ? 22 : 15})`;
}
export const lux = (outlets) => (outlets >= 10 ? 3 : outlets >= 3 ? 2 : 1);
export const GLASS = { 3: 'lit', 2: 'half', 1: 'unlit' };
export const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
export const wide = matchMedia('(min-width:1000px)');
export const saved = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('a.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('a.' + k, JSON.stringify(v)); } catch { /* private mode: the choice lasts for this visit */ } },
};
export const say = (t) => { $('#live').textContent = t; };

const S = (d, extra = '') => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" ${extra}>${d}</svg>`;
const L = (d) => S(d, 'fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"');
export const icon = {
  stories: S('<rect x="3" y="3.5" width="13.5" height="11.5" rx="3.6" fill="currentColor" opacity=".38"/><rect x="7.5" y="9" width="13.5" height="11.5" rx="3.6" fill="currentColor"/>'),
  following: S('<path d="M9.4 3h8a2 2 0 0 1 2 2v11.6l-3.6-2.2" fill="currentColor" opacity=".38"/><path d="M6.6 6h7.8a2 2 0 0 1 2 2v13l-5.9-3.7L4.6 21V8a2 2 0 0 1 2-2Z" fill="currentColor"/>'),
  search: S('<circle cx="10.5" cy="10.5" r="7" fill="currentColor" opacity=".38"/><path d="m15.8 15.8 4.4 4.4M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'),
  settings: S('<path d="M4 8h16M4 16h16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" opacity=".38"/><circle cx="9" cy="8" r="3.4" fill="currentColor"/><circle cx="15.5" cy="16" r="3.4" fill="currentColor"/>'),
  follow: L('<path d="M7 4h10a1.6 1.6 0 0 1 1.6 1.6V20L12 15.8 5.4 20V5.600A1.6 1.6 0 0 1 7 4Z"/>'),
  followed: S('<path d="M7 3h10a2.6 2.6 0 0 1 2.600 2.6v15.900L12 17 4.400 21.500V5.600A2.600 2.600 0 0 1 7 3Z" fill="currentColor"/>'),
  back: L('<path d="m14.500 5-7 7 7 7"/>'), next: L('<path d="m9.500 5 7 7-7 7"/>'), down: L('<path d="m5 9.500 7 7 7-7"/>'), up: L('<path d="m5 14.500 7-7 7 7"/>'),
  out: L('<path d="M7.500 16.500 16.500 7.500M9 7.500h7.500V15"/>'), x: L('<path d="m6.500 6.500 11 11M17.500 6.500l-11 11"/>'),
  sun: L('<circle cx="12" cy="12" r="4"/><path d="M12 3v1.500M12 19.500V21M3 12h1.500M19.500 12H21M5.600 5.600l1.100 1.100M17.300 17.300l1.100 1.100M5.600 18.400l1.100-1.100M17.300 6.700l1.100-1.100"/>'),
  moon: L('<path d="M20 14.200A8.300 8.300 0 0 1 9.800 4a8.300 8.300 0 1 0 10.200 10.200Z"/>'),
};
