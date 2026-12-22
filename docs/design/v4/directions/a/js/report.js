import { $, esc, web, icon, time, dayShort, after, count, LANGS, node, litFrom, lightUp, kind, named } from './util.js';

const nameOf = (view, x) => named(view.data.outlets[x[0]]);

/* What was reported just before this development and just after it, each in that outlet's own words: the way on without going back. */
function around(view, d) {
  const all = view.data.devs, k = all.indexOf(d), near = [['Just before this', all[k + 1]], ['Just after this', all[k - 1]]].filter(([, x]) => x);
  return near.map(([t, v]) => {
    const x = v.r[0], name = nameOf(view, x), pic = x[5];
    return `<h3 class="said-h">${t}</h3><a class="near touch glass unlit" style="${litFrom(x[2] || v.at)}" href="#/s/${view.s.slug}/${v.id.slice(0, 8)}/0"><span><span class="who">${esc(name)} <time>${x[2] ? `${dayShort(x[2])}, ${time(x[2])}` : 'time not given'}</time></span><span class="own" lang="${x[4]}">${esc(x[1])}</span></span>${pic ? `<img src="${web(pic)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</a>`;
  }).join('');
}

function body(view, d, i) {
  const x = d.r[i], name = nameOf(view, x), q = d.q.filter((c) => c[0] === i);
  const t0 = d.r[0][2], place = d.r.length === 1 ? 'The only report of this development so far.'
    : i === 0 ? `The first of ${count(d.r.length, 'report')} of this development.`
      : x[2] && t0 ? `Report ${i + 1} of ${d.r.length}, ${after(new Date(x[2]) - new Date(t0))} after the first.` : `Report ${i + 1} of ${d.r.length}.`;
  const direct = q.filter((c) => !c[5]), told = q.filter((c) => c[5]);
  const quote = (c) => `<figure class="quote glass"><blockquote lang="${c[4]}">“${esc(c[3].replace(/^["“”']+|["“”']+$/g, ''))}”</blockquote><p><b>${esc(c[1])}</b>${c[2] ? `, ${esc(c[2])}` : ''}</p></figure>`;
  const reported = (c) => `<div class="quote glass"><p style="margin:0 0 6px"><b>${esc(c[1])}</b>${c[2] ? `, ${esc(c[2])}` : ''}, as ${esc(name)} reports it</p><blockquote lang="${c[4]}">${esc(c[3])}</blockquote></div>`;
  return `<div class="grab"></div><header><div><p class="outlet">${esc(name)}</p><p class="when">${x[2] ? `${dayShort(x[2])}, ${time(x[2])}` : 'Time not given'} · <span lang="${x[4]}">${LANGS[x[4]]?.[0] || x[4]}</span></p></div><button class="x touch glass" data-act="close" aria-label="Close the report">${icon.x}</button></header>
    ${x[5] ? `<div class="shot"><img src="${web(x[5])}" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></div>` : ''}
    <h2 class="own" lang="${x[4]}">${esc(x[1])}</h2><p class="place">${kind(d.k)}<span>${place}</span></p>
    ${direct.length ? `<h3 class="said-h">In quotation marks in this report</h3>${direct.map(quote).join('')}` : ''}
    ${told.length ? `<h3 class="said-h">What people are reported to have said</h3>${told.map(reported).join('')}` : ''}
    ${q.length ? '' : '<p class="nothing">Prism found no statement by a named person in this report.</p>'}${around(view, d)}`;
}

export function buildReport(view, d, i) {
  const x = d.r[i], name = nameOf(view, x);
  const el = node(`<aside class="report glass" data-s="${view.s.subject}" style="${litFrom(x[2] || d.at)}" role="dialog" aria-label="Report by ${esc(name)}" tabindex="-1"><div class="scroll" tabindex="0" aria-label="The report">${body(view, d, i)}</div>
    <div class="leave"><button class="pill step glass touch" data-step="-1" aria-label="Previous report"${i ? '' : ' disabled'}>${icon.back}</button><button class="pill step glass touch" data-step="1" aria-label="Next report"${i < d.r.length - 1 ? '' : ' disabled'}>${icon.next}</button><a class="pill lit go touch glass" href="${web(x[3])}" target="_blank" rel="noopener">Read at ${esc(name)} ${icon.out}</a></div></aside>`);
  el.addEventListener('scroll', (e) => e.target.style.setProperty('--past', Math.min(1, e.target.scrollTop / 56).toFixed(2)), { capture: true, passive: true });
  return { el, d, i, url: x[3], name, id: `${d.id}:${i}` };
}
/* Next and previous change what the same sheet holds. */
export function turn(rep, view, i, still, d = rep.d) {
  const next = buildReport(view, d, i), dir = d === rep.d ? (i > rep.i ? 1 : -1) : d.at < rep.d.at ? 1 : -1, sc = $('.scroll', rep.el);
  const by = document.activeElement?.dataset.step;
  sc.replaceWith($('.scroll', next.el)); $('.leave', rep.el).replaceWith($('.leave', next.el));
  if (by) ($(`.leave [data-step="${by}"]:not([disabled])`, rep.el) || $('.scroll', rep.el)).focus({ preventScroll: true });
  rep.el.setAttribute('aria-label', next.el.getAttribute('aria-label'));
  lightUp(rep.el, d.r[i][2] || d.at);
  if (!still) [...$('.scroll', rep.el).children].slice(1).forEach((e, k) => e.animate([{ opacity: 0, transform: `translateX(${dir * 26}px)` }, { opacity: 1, transform: 'none' }], { duration: 300, delay: Math.min(k, 4) * 25, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'backwards' }));
  return { ...rep, ...next, el: rep.el };
}
