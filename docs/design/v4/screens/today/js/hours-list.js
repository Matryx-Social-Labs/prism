/* Everything reported in the day, by the hour it was first reported. Latest hour first, so the list carries on from the midnight above it. */
import { $, $$, node, esc, SUBJECTS, LANGS, kind, time, day, dayShort, count } from './sys.js';
import { DAY, headline, headAttr, readOf, recordLink } from './data.js';
import { hourName, DAY_MIN, clamp } from './hours-rule.js';

const mins = (item, S) => Math.floor((Date.parse(item.a) - S) / 6e4);
const tally = (items, of) => [...items.reduce((m, i) => { for (const k of of(i)) m.set(k, (m.get(k) ?? 0) + 1); return m; }, new Map())].sort((a, b) => b[1] - a[1]);

export function row(item, date, d, S) {
  const h = headline(item), m = mins(item, S);
  return `<li data-item="${esc(item.id)}" data-m="${clamp(m, 0, DAY_MIN - 1)}"><a class="row" data-s="${esc(item.s)}" ${recordLink(item.id, d)}>
    <span class="k"><b>${item.o}</b><span>${item.o === 1 ? 'outlet' : 'outlets'}</span></span>
    <span class="t"><span class="hl" data-vt="h" ${headAttr(h)}>${esc(h.text)}</span>
      <span class="meta"><span>${SUBJECTS[item.s]}</span>${item.k ? kind(item.k) : ''}<span class="of">${item.st ? `Part of <span>${esc(item.st[1])}</span>` : 'Not part of a longer story'}</span>${readOf(date).has(item.id) ? '<b class="seen">Read</b>' : ''}</span></span>
    <span class="at">${m < 0 ? `${dayShort(item.a)}, ` : ''}${time(item.a)}</span></a></li>`;
}

/** `st` keeps the two filters; `max` is the last minute read. */
export function everything(d, { S, max, st }) {
  const all = d.items.map((i) => ({ i, m: mins(i, S) })).sort((a, b) => b.m - a.m), more = d.records - d.items.length;
  const chips = (set, list, name) => `<div class="chips" role="group" aria-label="${set === 'subj' ? 'Subject' : 'Language'}" data-scroller>
    <button class="pill glass" type="button" data-set="${set}" data-v="" aria-pressed="${!st[set]}">${set === 'subj' ? 'All subjects' : 'All languages'} <span>${all.length}</span></button>
    ${list.map(([k, c]) => `<button class="pill glass" type="button" data-set="${set}" data-v="${esc(k)}" aria-pressed="${st[set] === k}">${name(k)} <span>${c}</span></button>`).join('')}</div>`;
  const el = node(`<section class="all" aria-labelledby="all-h"><header><h2 id="all-h">Everything reported ${d.date === DAY ? 'today' : `on ${day.long(d.date)}`}</h2>
    <p class="lede">${count(all.length, 'story', 'stories')}, by the hour each was first reported, latest first.${more > 0 ? ` ${more.toLocaleString('en-IN')} more came from one outlet each and are not listed.` : ''}</p></header>
    ${chips('subj', tally(d.items, (i) => [i.s]), (k) => SUBJECTS[k])}${chips('lang', tally(d.items, (i) => i.l), (k) => `<span lang="${esc(k)}">${esc(LANGS[k]?.[0] ?? k)}</span>`)}
    <p class="found" role="status"></p><div class="hours"></div></section>`), host = $('.hours', el);

  const group = (h, rows) => { const [k, ap = ''] = h < 0 ? ['Earlier'] : hourName(h).split(' ');
    return `<section class="hr" style="--n:${rows.length}"><h3><b>${k}</b>${ap ? `<i>${ap}</i>` : ''}<span>${count(rows.length, 'story', 'stories')}</span></h3><ol>${rows.map((x) => row(x.i, d.date, d, S)).join('')}</ol></section>`; };
  const gap = (from, to) => `<p class="gap">${st.subj || st.lang ? 'None' : 'No new story'} from ${hourName(from)} to ${hourName(to + 1)}</p>`;
  function draw() {
    const rows = all.filter(({ i }) => (!st.subj || i.s === st.subj) && (!st.lang || i.l.includes(st.lang))), by = Map.groupBy ? Map.groupBy(rows, (x) => Math.max(-1, Math.floor(x.m / 60))) : rows.reduce((m, x) => { const h = Math.max(-1, Math.floor(x.m / 60)); return m.set(h, [...(m.get(h) ?? []), x]); }, new Map());
    let out = '', hole = null;
    for (let h = Math.min(23, Math.floor((max - 1) / 60)); h >= -1; h--) {
      const r = by.get(h);
      if (!r) { if (h >= 0) hole = [h, hole ? hole[1] : h]; if (h > 0) continue; }
      if (hole) { out += gap(...hole); hole = null; }
      if (r) out += group(h, r);
    }
    host.innerHTML = rows.length ? out : '<p class="gap">No story matches both.</p>';
    $('.found', el).textContent = st.subj || st.lang ? `${count(rows.length, 'story', 'stories')} of ${all.length}` : '';
    // A subject takes its colour when it is chosen: eight at once would be a strip of hues.
    $$('.chips .pill', el).forEach((b) => { const on = (st[b.dataset.set] ?? '') === b.dataset.v; b.setAttribute('aria-pressed', on); if (b.dataset.set === 'subj' && b.dataset.v) { if (on) b.dataset.s = b.dataset.v; else delete b.dataset.s; } });
  }
  el.addEventListener('click', (e) => { const b = e.target.closest('[data-set]'); if (!b) return; st[b.dataset.set] = b.dataset.v || null; const top = el.getBoundingClientRect().top; draw(); if (top < 0) $('.found', el).scrollIntoView({ block: 'center' }); });
  // A chip reached by the keyboard comes to the middle of its strip; one that is pressed stays under the finger.
  el.addEventListener('focusin', (e) => { const c = e.target.closest('.chips'); if (!c || !e.target.matches(':focus-visible')) return; const r = e.target.getBoundingClientRect(); c.scrollBy({ left: r.left - (c.clientWidth - r.width) / 2, behavior: 'instant' }); });
  draw();
  return { el, host,
    /** The minute of the row on the reading line, or null between rows. */
    at(y) { const r = document.elementFromPoint(innerWidth * 0.66, y)?.closest?.('.hours li'); return r ? +r.dataset.m : null; },
    /** Bring the first story reported by this minute to the reading line. */
    seek(m, y) { const r = $$('li', host).find((li) => +li.dataset.m <= m) ?? $('li:last-child', host); if (r) scrollBy(0, r.getBoundingClientRect().top + r.offsetHeight / 2 - y); },
  };
}
