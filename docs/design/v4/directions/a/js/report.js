import { $, esc, tongue, web, icon, time, dayShort, after, count, LANGS, node, litFrom, lightUp, kind, named } from './util.js';
import { watchPhotos } from './list.js';

const nameOf = (view, x) => named(view.data.outlets[x[0]]);

/* The record gives a speaker's name and what they are. Where one says the other again ("Donetsk Police, Donetsk Police"), the fuller of the two is printed, once. */
const said = (t) => new Set((t.toLowerCase().replace(/[’']s\b/g, '').match(/\p{L}+/gu) || []).filter((w) => !/^(of|the|for|and|in)$/.test(w)).map((w) => w.replace(/s$/, '')));
export function speaker(who, role) {
  if (!role) return [who];
  const a = said(who), b = said(role), within = (p, q) => [...p].every((w) => q.has(w));
  return within(b, a) ? [who] : within(a, b) ? [role] : [who, role];
}

/* What was reported just before this development and just after it, each in that outlet's own words: the way on without going back. */
function around(view, d) {
  const all = view.data.devs, k = all.indexOf(d), near = [['Just before this', all[k + 1]], ['Just after this', all[k - 1]]].filter(([, x]) => x);
  return near.map(([t, v]) => {
    const x = v.r[0], name = nameOf(view, x), pic = x[5];
    return `<h3 class="said-h">${t}</h3><a class="near touch glass unlit" style="${litFrom(x[2] || v.at)}" href="#/s/${view.s.slug}/${v.id.slice(0, 8)}/0"><span><span class="who">${esc(name)} <time>${x[2] ? `${dayShort(x[2])}, ${time(x[2])}` : 'time not given'}</time></span><span class="own" ${tongue(x[4], x[1])}>${esc(x[1])}</span></span>${pic ? `<img src="${web(pic)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}</a>`;
  }).join('');
}

/* Three parts, always: a header of glass, the sheet that is read, and the bar that leads out. The sheet is solid, so no word of a report lies on moving blur. */
const frame = (title, when, sheet, leave = '') => `<header><div><p class="outlet">${title}</p><p class="when">${when}</p></div><button class="x touch glass" data-act="close" aria-label="Close the report">${icon.x}</button></header>
  <div class="scroll" tabindex="0" aria-label="The report">${sheet}</div><div class="leave chrome glass">${leave}</div>`;

function filled(view, d, i) {
  const x = d.r[i], name = nameOf(view, x), q = d.q.filter((c) => c[0] === i);
  const t0 = d.r[0][2], place = d.r.length === 1 ? 'The only report of this development so far.'
    : i === 0 ? `The first of ${count(d.r.length, 'report')} of this development.`
      : x[2] && t0 ? `Report ${i + 1} of ${d.r.length}, ${after(new Date(x[2]) - new Date(t0))} after the first.` : `Report ${i + 1} of ${d.r.length}.`;
  const direct = q.filter((c) => !c[5]), told = q.filter((c) => c[5]);
  const by = (c) => speaker(c[1], c[2]).map((t, k) => (k ? `, ${esc(t)}` : `<b>${esc(t)}</b>`)).join('');
  const quote = (c) => `<figure class="quote glass"><blockquote ${tongue(c[4], c[3])}>“${esc(c[3].replace(/^["“”']+|["“”']+$/g, ''))}”</blockquote><p>${by(c)}</p></figure>`;
  const reported = (c) => `<div class="quote told glass"><p>${by(c)}, as ${esc(name)} reports it</p><blockquote ${tongue(c[4], c[3])}>${esc(c[3])}</blockquote></div>`;
  return frame(esc(name), `${x[2] ? `${dayShort(x[2])}, ${time(x[2])}` : 'Time not given'} · ${LANGS[x[4]]?.[1] || x[4]}`, `${x[5] ? `<div class="shot"><img src="${web(x[5])}" alt="" referrerpolicy="no-referrer"></div>` : ''}
    <h2 class="own" ${tongue(x[4], x[1])}>${esc(x[1])}</h2><p class="place">${kind(d.k)}<span>${place}</span></p>
    ${direct.length ? `<h3 class="said-h">In quotation marks in this report</h3>${direct.map(quote).join('')}` : ''}
    ${told.length ? `<h3 class="said-h">What people are reported to have said</h3>${told.map(reported).join('')}` : ''}
    ${q.length ? '' : '<p class="nothing">Prism found no statement by a named person in this report.</p>'}${around(view, d)}`,
  `<button class="pill step touch" data-step="-1" aria-label="Previous report"${i ? '' : ' disabled'}>${icon.back}</button><button class="pill step touch" data-step="1" aria-label="Next report"${i < d.r.length - 1 ? '' : ' disabled'}>${icon.next}</button><a class="pill lit go touch glass" href="${web(x[3])}" target="_blank" rel="noopener">Read at ${esc(name)} ${icon.out}</a>`);
}

const pane = (view, html, label, at) => {
  const el = node(`<aside class="report" data-s="${view.s.subject}" style="${litFrom(at)}" role="dialog" aria-label="${esc(label)}" tabindex="-1">${html}</aside>`);
  watchPhotos(el); return el;
};
const swap = (el, html, label) => { el.innerHTML = html; el.setAttribute('aria-label', label); };
const about = (view, d, i) => ({ d, i, state: null, url: d.r[i][3], name: nameOf(view, d.r[i]), id: `${d.id}:${i}` });

export function buildReport(view, d, i) {
  return { el: pane(view, filled(view, d, i), `Report by ${nameOf(view, d.r[i])}`, d.r[i][2] || d.at), ...about(view, d, i) };
}
/* A report asked for by its address, before its story is here, or when it cannot be shown: the same pane, saying so. */
const NOTES = {
  wait: ['Loading the report', '<div class="ghosts" aria-hidden="true"><i class="ghost g-shot" style="--i:0"></i><i class="ghost g-line" style="--i:1"></i><i class="ghost g-line" style="--i:2"></i><i class="ghost g-line short" style="--i:3"></i></div>'],
  failed: ['This report did not load', '<div class="empty" role="alert"><h2>This report did not load</h2><p>Check your connection, then try again.</p><button class="pill" data-act="retry">Try again</button></div>'],
  gone: ['This report is not here', '<div class="empty" role="alert"><h2>This report is not here</h2><p>The link may be old, or part of it is missing.</p><button class="pill" data-act="close">See the story</button></div>'],
};
export function noteReport(view, state, rep) {
  const [label, sheet] = NOTES[state], html = frame(state === 'wait' ? 'Loading' : 'Report', esc(view.s.label), sheet), held = rep?.el.contains(document.activeElement);
  if (rep) swap(rep.el, html, label);
  const el = rep?.el || pane(view, html, label, view.s.at);
  if (held) ($('.empty button', el) || el).focus({ preventScroll: true });
  return { ...rep, el, state, d: null, i: 0, id: null, url: null };
}
/* Next and previous change what the same sheet holds. */
export function turn(rep, view, i, still, d = rep.d) {
  const dir = d === rep.d ? (i > rep.i ? 1 : -1) : rep.d && d.at < rep.d.at ? 1 : -1, held = rep.el.contains(document.activeElement), by = document.activeElement?.dataset.step;
  swap(rep.el, filled(view, d, i), `Report by ${nameOf(view, d.r[i])}`);
  if (held) ((by && $(`.leave [data-step="${by}"]:not([disabled])`, rep.el)) || (rep.d ? $('.scroll', rep.el) : rep.el)).focus({ preventScroll: true });
  lightUp(rep.el, d.r[i][2] || d.at);
  if (!still) [...$('.scroll', rep.el).children].forEach((e, k) => e.animate([{ opacity: 0, transform: `translateX(${rep.d ? dir * 26 : 0}px)` }, { opacity: 1, transform: 'none' }], { duration: 300, delay: Math.min(k, 4) * 25, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'backwards' }));
  return { ...rep, ...about(view, d, i) };
}
