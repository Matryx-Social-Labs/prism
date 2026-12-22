// Every month has a colour, and a day wears its month's colour, turning a little from the first of the month to the last.
// The change comes at the turn of the month, all at once: neighbouring months are far apart, so it can be felt, and
// no run of days ever passes through the hues in between.
// [ the colour, the second light mixed into it, the hue it is built on in the dark (a dark yellow is only brown) ]
const MONTH = [[300, 262, 300], [20, 350, 14], [108, 150, 142], [215, 180, 226], [325, 290, 330], [50, 15, 26], [140, 180, 152], [196, 160, 202], [262, 300, 268], [355, 318, 350], [72, 36, 34], [190, 236, 206]];
const DAY = 864e5, IST = 198e5, DRIFT = 9;

export function hues(t) { // h: the light, s: the second light, d: the dark ground
  const x = new Date(ms(t) + IST), turn = ((x.getUTCDate() - 1) / 30 - .5) * 2 * DRIFT;
  return MONTH[x.getUTCMonth()].map(v => +(v + turn).toFixed(1));
}
export const tint = t => { const [h, s, d] = hues(t); return `--h:${h};--s:${s};--d:${d}`; };
export function wear(el, t) { const [h, s, d] = hues(t); el.style.setProperty('--h', h); el.style.setProperty('--s', s); el.style.setProperty('--d', d); }

export const ms = t => typeof t === 'number' ? t : Date.parse(t.length === 10 ? t + 'T00:00:00+05:30' : t);
export const dayStart = t => Math.floor((ms(t) + IST) / DAY) * DAY - IST;
export const addDays = (t, n) => ms(t) + n * DAY;
export const dayDiff = (a, b) => Math.round((dayStart(a) - dayStart(b)) / DAY);
const f = o => { const x = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', ...o }); return t => x.format(ms(t)).replace(/\bSept\b/, 'Sep'); };
export const dayMonth = f({ day: 'numeric', month: 'short' });
export const dayMonthLong = f({ day: 'numeric', month: 'long' });
export const weekday = f({ weekday: 'long' });
export const month = f({ month: 'long' });
export const monthShort = f({ month: 'short' });
export const dayNum = f({ day: 'numeric' });
export const clock = f({ hour: '2-digit', minute: '2-digit', hour12: false });
export const year = f({ year: 'numeric' });

// Yellow is only yellow when it is light and blue only blue when it is deep, so lightness leans with the hue.
const lean = h => Math.cos((h - 98) * Math.PI / 180);
const ok = (l, c, h, a) => `oklch(${l.toFixed(3)} ${c.toFixed(3)} ${h}${a === undefined ? '' : ` / ${a}`})`;

// The ground a date stands on, and a sheet of its glass: quiet days are pale, busy days are full. a = 0..1
export const air = (t, dark, second) => {
  const [h, two, d] = hues(t);
  if (second) return dark ? ok(.24, .1, two) : ok(.755 + .03 * lean(two), .125, two);
  return dark ? ok(.31, .1, d) : ok(.79 + .055 * lean(h), .122 + .02 * lean(h), h);
};
export function sheet(t, a, dark) {
  const [h, , d] = hues(t), y = lean(h);
  return dark ? ok(.4 + .3 * a, .09 + .08 * a, d + (h - d) * a) : ok(.93 - (.19 - .1 * y) * a, .05 + .11 * a, h);
}
export const amount = n => n ? Math.min(1, .3 + Math.sqrt(n) / 7) : 0;
