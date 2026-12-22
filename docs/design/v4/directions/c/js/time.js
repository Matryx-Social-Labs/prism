// Every date has a colour. Each month has a hue; the 15th sits on it and the days between turn from one to the next.
// Neighbouring months are 66 to 122 degrees apart, always turning the same way, so a gradient over dates never runs back.
export const MONTH_HUE = [300, 20, 110, 215, 320, 50, 130, 196, 262, 355, 70, 192];
const DAY = 864e5, IST = 198e5;
const EPOCH = 2026 * 12;

const turned = new Map();
function anchor(m) { // m = year * 12 + month; the hue unwrapped, so it only ever grows
  if (turned.has(m)) return turned.get(m);
  const step = k => ((MONTH_HUE[(k + 1) % 12] - MONTH_HUE[k % 12]) % 360 + 360) % 360;
  let h = MONTH_HUE[0];
  if (m >= EPOCH) for (let k = EPOCH; k < m; k++) h += step(k);
  else for (let k = EPOCH - 1; k >= m; k--) h -= step(k);
  turned.set(m, h);
  return h;
}
export function hue(ms) {
  const d = new Date(ms + IST), y = d.getUTCFullYear(), mo = d.getUTCMonth();
  const mid = Date.UTC(y, mo, 15), t = ms + IST, m = y * 12 + mo;
  const [a, b, from, to] = t < mid ? [m - 1, m, Date.UTC(y, mo - 1, 15), mid] : [m, m + 1, mid, Date.UTC(y, mo + 1, 15)];
  return +(anchor(a) + (anchor(b) - anchor(a)) * (t - from) / (to - from)).toFixed(1);
}

export const ms = t => typeof t === 'number' ? t : Date.parse(t.length === 10 ? t + 'T00:00:00+05:30' : t);
export const dayStart = t => Math.floor((ms(t) + IST) / DAY) * DAY - IST;
export const addDays = (t, n) => ms(t) + n * DAY;
export const dayDiff = (a, b) => Math.round((dayStart(a) - dayStart(b)) / DAY);
const f = o => { const x = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', ...o }); return t => x.format(ms(t)).replace('Sept', 'Sep'); };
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

// How a sheet of coloured glass is painted: quiet days are pale, busy days are full. a = 0..1
export function sheet(h, a, dark) {
  const y = lean(h);
  return dark ? `oklch(${(.42 + (.36 + .05 * y) * a).toFixed(3)} ${(.05 + .105 * a).toFixed(3)} ${h})`
              : `oklch(${(.89 - (.2 - .125 * y) * a).toFixed(3)} ${(.055 + .115 * a).toFixed(3)} ${h})`;
}
export const air = (h, dark) => dark ? `oklch(${(.32 + .05 * lean(h)).toFixed(3)} ${(.088 + .008 * lean(h)).toFixed(3)} ${h})` : `oklch(${(.79 + .085 * lean(h)).toFixed(3)} ${(.118 + .02 * lean(h)).toFixed(3)} ${h})`;
export const jewel = (h, a) => `oklch(${(.72 + .06 * lean(h) + .1 * a).toFixed(3)} ${(.13 + .03 * a).toFixed(3)} ${h})`;
export const amount = n => n ? Math.min(1, .3 + Math.sqrt(n) / 7) : 0;
