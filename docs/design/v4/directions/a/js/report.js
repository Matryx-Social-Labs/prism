import { $, esc, web, icon, time, dayShort, after, count, LANGS, node, wide } from './util.js';

/* What the story did just before this development, and just after: the way on without going back. */
function around(view, d) {
  const all = view.data.devs, k = all.indexOf(d), near = [['Before this', all[k + 1]], ['After this', all[k - 1]]].filter(([, x]) => x);
  return near.length ? `<div class="around">${near.map(([t, x]) => `<p>${t}, ${dayShort(x.at)}</p><div class="rep touch glass"><a href="#/s/${view.s.slug}/${x.id.slice(0, 8)}/0"><span class="own" style="margin:0">${esc(x.t)}</span><span class="who" style="margin-top:6px">${esc((view.data.outlets[x.r[0][0]] || [x.r[0][0]])[0])}</span></a></div>`).join('')}</div>` : '';
}

function body(view, d, i) {
  const x = d.r[i], [name] = view.data.outlets[x[0]] || [x[0]], q = d.q.filter((c) => c[0] === i);
  const t0 = d.r[0][2], place = d.r.length === 1 ? 'The only report of this development so far.'
    : i === 0 ? `The first of ${count(d.r.length, 'report')} of this development.`
      : x[2] && t0 ? `Report ${i + 1} of ${d.r.length}, ${after(new Date(x[2]) - new Date(t0))} after the first.` : `Report ${i + 1} of ${d.r.length}.`;
  const direct = q.filter((c) => !c[5]), told = q.filter((c) => c[5]);
  const quote = (c, lit) => `<figure class="quote glass${lit ? ' lit' : ''}"><blockquote lang="${c[4]}">“${esc(c[3].replace(/^["“”']+|["“”']+$/g, ''))}”</blockquote><p><b>${esc(c[1])}</b>${c[2] ? `, ${esc(c[2])}` : ''}</p></figure>`;
  const reported = (c) => `<div class="quote glass"><p style="margin:0 0 6px"><b>${esc(c[1])}</b>${c[2] ? `, ${esc(c[2])}` : ''}, as ${esc(name)} reports it</p><blockquote lang="${c[4]}">${esc(c[3])}</blockquote></div>`;
  return `<div class="grab"></div><header><div><p class="outlet">${esc(name)}</p><p class="when">${x[2] ? `${dayShort(x[2])}, ${time(x[2])}` : 'Time not given'} · <span lang="${x[4]}">${LANGS[x[4]]?.[0] || x[4]}</span></p></div><button class="x touch glass" data-act="close" aria-label="Close the report">${icon.x}</button></header>
    ${x[5] ? `<div class="shot"><img src="${web(x[5])}" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></div>` : ''}
    <h2 class="own" lang="${x[4]}">${esc(x[1])}</h2><p class="place">${place}</p>
    ${direct.length ? `<h3 class="said-h">In quotation marks in this report</h3>${direct.map((c, k) => quote(c, k === 0)).join('')}` : ''}
    ${told.length ? `<h3 class="said-h">What people are reported to have said</h3>${told.map(reported).join('')}` : ''}
    ${q.length ? '' : '<p class="nothing">Prism found no statement by a named person in this report.</p>'}${around(view, d)}`;
}

export function buildReport(view, d, i) {
  const x = d.r[i], [name] = view.data.outlets[x[0]] || [x[0]];
  const el = node(`<aside class="report glass" data-s="${view.s.subject}" role="dialog" aria-label="Report by ${esc(name)}" tabindex="-1"><div class="scroll" tabindex="0" aria-label="The report">${body(view, d, i)}</div>
    <div class="leave"><button class="pill step glass touch" data-step="-1" aria-label="Previous report"${i ? '' : ' disabled'}>${icon.back}</button><button class="pill step glass touch" data-step="1" aria-label="Next report"${i < d.r.length - 1 ? '' : ' disabled'}>${icon.next}</button><a class="pill lit go touch glass" href="${web(x[3])}" target="_blank" rel="noopener">Read at ${esc(name)} ${icon.out}</a></div></aside>`);
  return { el, d, i, url: x[3], name, id: `${d.id}:${i}` };
}
/* Next and previous change what the same sheet holds. */
export function turn(rep, view, i, still) {
  const next = buildReport(view, rep.d, i), dir = i > rep.i ? 1 : -1, sc = $('.scroll', rep.el);
  sc.replaceWith($('.scroll', next.el)); $('.leave', rep.el).replaceWith($('.leave', next.el));
  rep.el.setAttribute('aria-label', next.el.getAttribute('aria-label'));
  if (!still) [...$('.scroll', rep.el).children].slice(1).forEach((e, k) => e.animate([{ opacity: 0, transform: `translateX(${dir * 26}px)` }, { opacity: 1, transform: 'none' }], { duration: 300, delay: Math.min(k, 4) * 25, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'backwards' }));
  return { ...next, el: rep.el };
}
