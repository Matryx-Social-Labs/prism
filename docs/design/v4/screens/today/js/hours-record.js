/* The record page: every report in the order it was published. The count climbs and the languages join as the reader goes down. */
import { $, $$, esc, web, SUBJECTS, LANGS, GLASS, lux, kind, time, day, dayKey, dayShort, at, after, count, still, wide } from './sys.js';
import { loadRecord, findItem, headline, headAttr, photo, midnight, markRead, storyLink, recordLink, storiesReady, upTo, bind } from './data.js';
import { place, room, icons, dayHref, failed, share, wayBack } from './chrome.js';
import { clamp, held, rule } from './hours-rule.js';
import { whose, tongue } from './hours-band.js';

const HOUR = 36e5, lang = (l) => LANGS[l] ?? [l, l];
const bones = `<article class="rec"><div class="lead"><div class="pane bone"></div></div></article>`;

export async function record(r, { from, back, same, live }, { main, st, morph, followBtn }) {
  const via = from?.page === 'today' || history.state?.from === 'today';
  if (!same) { place({ kind: 'record', via }); main.innerHTML = bones; }
  let item, d, x;
  try { ({ item, day: d } = await findItem(r.id, st.date ?? undefined)); x = await loadRecord(r.id); await storiesReady; } catch {
    if (!live()) return null;
    main.innerHTML = '<article class="rec"><div class="fail"></div></article>'; let life = null;
    failed($('.fail'), 'This story could not load.', async () => { life = await record(r, { from, back, same, live }, { main, st, morph, followBtn }); }); return { end() { life?.end(); } };
  }
  return live() ? build(item, d, x, { via, main, morph, followBtn }) : null;
}

function build(item, d, x, { via, main, morph, followBtn }) {
  const end = midnight(d.date), cut = upTo(x.reports, end), all = new Set(x.reports.map((q) => q.pub)).size, h = headline(item), n = d.seven.indexOf(item), next = n >= 0 ? d.seven[n + 1] : null;
  const langs = [...new Set(x.reports.map((q) => q.lang))], dated = x.reports.filter((q) => q.at), loose = x.reports.filter((q) => !q.at), tomorrow = day.long(day.next(d.date));
  const late = [cut.laterOutlets && count(cut.laterOutlets, 'more outlet'), cut.laterReports && count(cut.laterReports, 'more report')].filter(Boolean).join(', '), lateOn = dated.length && dayKey(dated.at(-1).at) === day.next(d.date) ? `On ${tomorrow}` : 'After that';
  const split = cut.outlets && [late && `${lateOn}: ${late}.`, cut.untimed && `${count(cut.untimed, 'report has', 'reports have')} no certain time.`].filter(Boolean).join(' ');
  document.title = `${h.text} · readPrism.news`;
  markRead(d.date, item.id);
  const nextHead = next && headline(next);
  place({ kind: 'record', via, act: next ? `<a class="act glass" href="#/r/${esc(next.id)}" data-next><span>Next, ${n + 2} of ${d.seven.length}</span></a>` : `<button class="act glass" type="button" data-share><span>Share this story</span></button>` });

  /* ---- the reports, down the page ---- */
  const seen = new Set(), steps = []; let k = 0, last = null, crossed = false, out = '';
  const said = (q) => { const mine = x.quotes.filter((z) => z.from === q); return mine.map((z) => `<blockquote class="say${z.reported ? ' told' : ''}"><p lang="${esc(z.lang)}"${z.lang === 'ur' ? ' dir="rtl"' : ''}>${z.reported ? esc(z.text) : `“${esc(z.text)}”`}</p><footer><b>${esc(z.who)}</b>${z.role ? `, ${esc(z.role)}` : ''}${z.reported ? '<span>Reported, not a direct quote</span>' : ''}${z.translated ? '<span>The outlet’s own translation</span>' : ''}</footer></blockquote>`).join(''); };
  /* An outlet's first report stands on its own glass, as lit as the count it brings the story to. A later one from it lies on the room. */
  const rep = (q, first, k, on = false) => `<li class="rep ${first ? 'first' : 'again'}${on ? ' in' : ''}"${first ? ` data-g="${GLASS[lux(k)]}"` : ''}><div class="${first ? `slab glass ${on ? GLASS[lux(k)] : 'unlit'}` : 'slab'}"><span class="mark" aria-hidden="true">${first ? k : '<i class="bead ring"></i>'}</span>
    <div><p class="src"><b>${esc(q.name)}</b><span>${esc(tongue(q.lang))}</span><span class="at">${q.at ? at(q.at, d.date) : 'no certain time'}</span></p>
    <a class="hl touch" href="${web(q.url)}" target="_blank" rel="noopener"><span lang="${esc(q.lang)}"${q.lang === 'ur' ? ' dir="rtl"' : ''}>${esc(q.title)}</span>${icons.out}<span class="vh">, opens ${esc(q.name)}</span></a>${said(q)}</div></div></li>`;
  for (const q of dated) {
    const t = Date.parse(q.at), first = !seen.has(q.pub); seen.add(q.pub); if (first) k += 1;
    const over = !crossed && t >= end; if (over) crossed = true;
    if (last && t - last >= HOUR) out += `<li class="gap">${after(t - last)} with no report</li>`;
    if (over) out += `<li class="mid"><b>Midnight</b><span>${last ? `What came on ${tomorrow}` : `Reported on ${tomorrow}`}</span></li>`;
    steps.push({ t, k, q, langs: new Set([...(steps.at(-1)?.langs ?? []), q.lang]) }); out += rep(q, first, k); last = t;
  }
  const tail = loose.map((q) => rep(q, false, k, true)).join('');   // with no certain time a report is nobody's first and raises no count

  const a = steps[0]?.t ?? end, z = steps.at(-1)?.t ?? a, span = Math.max(1, (z - a) / 6e4), mid = (end - a) / 6e4, wall = (t) => time(t).replace(/:00 /, ' ');
  const labels = [[0, wall(a)], ...(mid > span * 0.3 && mid < span * 0.7 ? [[mid, 'midnight']] : []), [span, dayKey(z) === dayKey(a) ? wall(z) : `${dayShort(z)}, ${wall(z)}`]];
  const near = [['later', 'After this'], ['earlier', 'Before this']].filter(([w]) => x.near[w]).map(([w, l]) => { const o = x.near[w], it = d.by.get(o.id), hh = it && headline(it); return `<li><p>${l}<span>${at(o.at, d.date)}</span></p><a class="touch" ${recordLink(o.id, d)}>${it ? `<span ${headAttr(hh)}>${esc(hh.text)}</span>` : `<span>${esc(o.title)}</span>`}</a><p class="whose">${it ? esc(whose(hh)) : 'Headline by Prism'}</p></li>`; });

  main.innerHTML = `<article class="rec" data-s="${esc(item.s)}" data-item="${esc(item.id)}">
    <div class="acts"><a class="pill glass touch" href="#/" data-back aria-label="${wayBack().name}">${icons.back}${wayBack().word}</a><button class="pill glass touch" type="button" data-share>Share this story</button></div>
    <header class="lead"><div class="pane glass ${GLASS[lux(all)]}"><div class="clip"><div class="pic" data-vt="p">${photo(item.p, '', true)}</div></div>
      <p class="meta">${n >= 0 ? `<span>${n + 1} of ${d.seven.length}</span>` : ''}<span>${SUBJECTS[item.s]}</span>${item.k ? kind(item.k) : ''}</p>
      <h1 data-vt="h" ${headAttr(h)}>${esc(h.text)}</h1><p class="whose">${esc(whose(h))}</p>
      ${split ? '<p class="cut">By midnight</p>' : ''}<dl>${[[split ? cut.outlets : all, 'outlet'], [split ? cut.langs.length : langs.length, 'language'], [split ? cut.reports : x.reports.length, 'report']].map(([v, w]) => `<div><dt>${w}${v === 1 ? '' : 's'}</dt><dd>${v}</dd></div>`).join('')}</dl>
      ${split ? `<p class="split">${bind(split)}</p>` : ''}
      ${item.p?.[1] ? `<p class="credit">Photo: ${esc(item.p[1])}</p>` : ''}</div>
      ${x.summary ? `<div class="sumy"><h2>Summary</h2><p>${esc(x.summary)}</p><p>Written by software from ${count(x.reports.length, 'report')}.</p></div>` : ''}</header>
    <section class="climb" aria-labelledby="climb-h"><h2 id="climb-h">Every report, in the order it was published</h2>
      <div class="fig"><div class="figbar chrome glass" aria-hidden="true"></div><p class="big"><b>${steps[0]?.k ?? all}</b><span><span class="o">outlets</span> <span class="t"></span></span></p>
        <ul class="langs" aria-label="Languages, in the order they joined">${langs.map((l) => `<li data-l="${esc(l)}"><i class="bead one"></i><span lang="${esc(l)}">${esc(lang(l)[0])}</span>${l === 'en' ? '' : `<small>${esc(lang(l)[1])}</small>`}</li>`).join('')}</ul></div>
      <ol class="reps" role="list">${out}${tail ? `<li class="mid"><b>No certain time</b><span>${count(loose.length, 'report')}</span></li>${tail}` : ''}</ol></section>
    <div class="foot">
      <section aria-labelledby="in-h"><h2 id="in-h">${item.st ? 'Where it sits in its story' : 'On its own'}</h2>
        ${item.st ? `<div class="part"><p>Part of <a ${storyLink(item.st[0])}>${esc(item.st[1])}</a><span>${count(item.st[2], 'development')}</span></p>${followBtn(item.st[0])}</div>${near.length ? `<ul class="near">${near.join('')}</ul>` : ''}` : '<p>Not part of a longer story.</p>'}</section>
      <section aria-labelledby="fix-h"><h2 id="fix-h">Corrections</h2>${x.fixed.length ? `<ul class="fixes">${x.fixed.map((f) => `<li>${esc(typeof f === 'string' ? f : f.text ?? f.note ?? f[1])}${f.at ? `<span>${at(f.at, d.date)}</span>` : ''}</li>`).join('')}</ul>` : '<p>No corrections.</p>'}</section>
      ${next ? `<a class="nxt glass touch ${GLASS[lux(next.o)]}" data-s="${esc(next.s)}" href="#/r/${esc(next.id)}" data-next><span class="meta"><span>Next, ${n + 2} of ${d.seven.length}</span><span>${SUBJECTS[next.s]}</span></span><span class="hl" ${headAttr(nextHead)}>${esc(nextHead.text)}</span><span class="whose">${esc(whose(nextHead))}</span></a>`
    : `<div class="nxt plain"><p>${n >= 0 ? `That was the last of the ${d.seven.length}.` : `First reported on ${day.long(dayKey(item.a))}.`}</p><a class="pill glass touch" ${dayHref(d.date)}>Everything reported on ${day.long(d.date)}</a></div>`}
    </div></article>`;
  morph($('.rec', main));

  /* ---- the climb ---- */
  const fig = $('.fig'), big = $('.big b'), word = $('.big .o'), when = $('.big .t'), beads = $$('.langs li'), reps = $$('.reps .rep').slice(0, steps.length);
  const life = new AbortController(), line = () => (wide.matches ? innerHeight * 0.42 : 260);
  let i = -1, driving = 0, ruler = null;
  const draw = (v) => { ruler?.set(v); room.set({ t: a + v * 6e4 }); };
  const hour = held({ max: span, value: 0, draw });
  const lit = (el, on, slow) => {
    if (!el) return; el.classList.toggle('in', on); const g = el.dataset.g, slab = el.firstElementChild; if (!g || g === 'unlit') return;
    slab.classList.toggle('unlit', !on); slab.classList.toggle(g, on); if (on && slow) slab.animate([{ filter: 'brightness(.7)' }, { filter: 'none' }], { duration: 420, easing: 'ease-out' });
  };
  const show = (j) => {
    if (j === i || !steps[j]) return; const s = steps[j];
    for (let q = Math.min(i, j) + 1; q <= Math.max(i, j); q++) lit(reps[q], q <= j, !still() && Math.abs(j - i) < 4);
    i = j; big.textContent = s.k; word.textContent = s.k === 1 ? 'outlet' : 'outlets'; when.textContent = `by ${at(s.t, d.date)}`;
    beads.forEach((b) => { const on = s.langs.has(b.dataset.l); b.classList.toggle('in', on); $('.bead', b).classList.toggle('in', on); });
    ruler?.say((s.t - a) / 6e4);
  };
  const find = (y) => { let lo = 0, hi = reps.length - 1; while (lo < hi) { const c = (lo + hi + 1) >> 1; if (reps[c].getBoundingClientRect().top <= y) lo = c; else hi = c - 1; } return lo; };
  let tick = 0; const scroll = () => { if (tick) return; tick = requestAnimationFrame(() => { tick = 0; const j = find(line()); show(j); if (!driving && steps[j]) hour.to((steps[j].t - a) / 6e4, 90); const r = fig.getBoundingClientRect(); fig.classList.toggle('stuck', r.top <= 9 && r.bottom > 60);   /* once the bar has gone up with its section, the mark takes its own glass back */ }); };
  if (steps.length > 2 && span > 30) {
    ruler = rule({ max: span, span, labels, ticks: Math.min(36, Math.max(2, Math.round(span / 60))), label: 'The time of the report being read', step: 30, page: 120,
      text: (v) => { const s = steps[clamp(i, 0, steps.length - 1)]; return `${at(a + v * 6e4, d.date)}, ${count(s.k, 'outlet')} by then`; },
      on: (v, glide) => { clearTimeout(driving); driving = setTimeout(() => { driving = 0; }, 260); hour.to(v, glide); let j = 0; while (steps[j + 1] && steps[j + 1].t <= a + v * 6e4 + 3e4) j++; scrollBy({ top: reps[j].getBoundingClientRect().top - line() + 24, behavior: 'instant' }); show(j); } });
    fig.append(ruler.el);
  }
  addEventListener('scroll', scroll, { signal: life.signal, passive: true });
  document.addEventListener('click', (e) => { if (e.target.closest('[data-share]')) share(h.text); }, { signal: life.signal });
  room.set({ s: item.s, t: a, img: $('.lead img') }); if (!item.p) room.set({ img: null });
  if (steps.length) { show(0); hour.now(0); }
  return { life, end() { life.abort(); hour.end(); } };
}
