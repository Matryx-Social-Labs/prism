const LANG = { en: 'English', hi: 'Hindi', or: 'Odia', te: 'Telugu', kn: 'Kannada', ur: 'Urdu', ta: 'Tamil', ml: 'Malayalam', as: 'Assamese', pa: 'Punjabi', mr: 'Marathi', bn: 'Bengali', gu: 'Gujarati' };
export const lang = l => LANG[l] || l;
export const dir = l => l === 'ur' ? 'rtl' : 'ltr';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const plural = (n, one, many = one + 's') => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`;
export const safeUrl = u => /^https?:\/\//.test(u || '') ? esc(u) : '#';

const get = async p => { const r = await fetch(new URL(p, import.meta.url)); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); };
export const index = () => get('../data/stories.json');
const cache = new Map();
export function story(slug) {
  if (!cache.has(slug)) cache.set(slug, get(`../data/s/${slug}.json`).catch(e => { cache.delete(slug); throw e; }));
  return cache.get(slug);
}

const read = () => { try { return JSON.parse(localStorage.getItem('c.follow') || '[]'); } catch { return []; } };
export const following = slug => read().includes(slug);
export function toggleFollow(slug) {
  const next = following(slug) ? read().filter(s => s !== slug) : [...read(), slug];
  try { localStorage.setItem('c.follow', JSON.stringify(next)); } catch { /* private window: the choice lasts for this page only */ }
  return next.includes(slug);
}

const I = {
  back: '<path d="M12.5 4.5 7 10l5.5 5.5"/>', next: '<path d="M7.5 4.5 13 10l-5.5 5.5"/>', close: '<path d="m5 5 10 10M15 5 5 15"/>',
  out: '<path d="M7 5h8v8M15 5 5 15"/>', plus: '<path d="M10 4.5v11M4.5 10h11"/>', check: '<path d="m4.5 10.5 3.6 3.6 7.4-8"/>',
  sun: '<circle cx="10" cy="10" r="3.4"/><path d="M10 2.6v1.6M10 15.8v1.6M2.6 10h1.6M15.8 10h1.6M4.8 4.8l1.1 1.1M14.1 14.1l1.1 1.1M15.2 4.8l-1.1 1.1M5.9 14.1l-1.1 1.1"/>',
  moon: '<path d="M16 11.6A6.6 6.6 0 0 1 8.4 4a6.6 6.6 0 1 0 7.6 7.6Z"/>', search: '<circle cx="9" cy="9" r="5"/><path d="m12.8 12.8 3.7 3.7"/>',
  stories: '<rect x="3.5" y="9" width="13" height="7.5" rx="2"/><path d="M5.5 6.2h9M7.3 3.5h5.4"/>', follow: '<path d="M5.5 3.8h9v12.7L10 13l-4.5 3.5Z"/>',
  older: '<path d="M10 15.5v-11M5.5 9 10 4.5 14.5 9"/>', newer: '<path d="M10 4.5v11M5.5 11l4.5 4.5 4.5-4.5"/>',
};
export const icon = n => `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;
const dead = new Set(); // photographs the publisher would not give: never asked for twice
document.addEventListener('error', e => { if (e.target.matches?.('img.ph')) dead.add(e.target.getAttribute('src')); }, true);
export const alive = url => !!url && !dead.has(url);
export const photo = (url, outlet) => alive(url) ? `<img class="ph" src="${safeUrl(url)}" alt="" title="Photo: ${esc(outlet)}" decoding="async" referrerpolicy="no-referrer">` : '';
// A photograph shows itself only once it is decoded, so it never stops the frame it arrives in. Publishers send pictures many
// times the size of a card, and each one costs a frame as it scrolls in, so a card in the list keeps a small copy instead.
// shortcut: the small copy is made in the reader's browser; the product needs an image service that sends the right size.
const SMALL = 560; // px: covers the largest card picture on a double-density screen
async function small(img) {
  const k = SMALL / img.naturalWidth; if (k >= 1) return img;
  const cv = document.createElement('canvas'); cv.className = img.className; cv.title = img.title;
  cv.width = SMALL; cv.height = Math.round(img.naturalHeight * k);
  const c = cv.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(img, 0, 0, cv.width, cv.height);
  img.replaceWith(cv); return cv;
}
document.addEventListener('load', async e => {
  let ph = e.target; if (!ph.matches?.('img.ph')) return;
  try { await ph.decode(); if (ph.closest('.pic')) ph = await small(ph); } catch { /* not decodable: the picture's own error handler has removed it */ }
  requestAnimationFrame(() => { ph.dataset.in = 1; });
}, true);
