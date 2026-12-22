// The open report: one development, its reports in the order they were published, one of them open.
import { $, $$, ICON, LANGS, esc, plural, clock, stamp, date, depth, kindTag, dayOf } from "./core.js";

const words = (t) => t.replace(/^[\s"'“”‘’«»]+|[\s"'“”‘’«»]+$/g, "");
function statement(q, withOutlet) {
  const direct = q.speech === "direct";
  return `<div class="st">${direct ? "" : `<span class="tag">Reported by ${esc(q.outlet)}, not a direct quote</span>`}
    ${direct ? `<blockquote class="t" lang="${q.lang}">“${esc(words(q.quote))}”</blockquote>` : `<p class="rp t" lang="${q.lang}">${esc(q.quote)}</p>`}
    <footer><b>${esc(q.speaker)}</b>${q.role ? `, ${esc(q.role)}` : ""}${withOutlet && direct ? ` in ${esc(q.outlet)}` : ""}</footer></div>`;
}
// A statement belongs to the report whose outlet and publication time it carries; failing the time, to the outlet's only report.
function split(dev) {
  const by = dev.reports.map(() => []), rest = [];
  for (const q of dev.quotes) {
    let i = dev.reports.findIndex((r) => r.outlet === q.outlet && r.at === q.at);
    if (i < 0) { const same = dev.reports.flatMap((r, j) => (r.outlet === q.outlet ? [j] : [])); if (same.length === 1) i = same[0]; }
    i < 0 ? rest.push(q) : by[i].push(q);
  }
  return { by, rest };
}
const lang = (l) => (l === "en" ? "English" : `<span lang="${l}">${LANGS[l]?.[0] ?? l}</span>`);
const when = (r, dev) => (r.at && dayOf(r.at) === dev.day ? clock(r.at) : stamp(r.at));
const goLink = (r) => `<a class="btn btn-solid go" href="${esc(r.url)}" target="_blank" rel="noopener"><span>Read it at ${esc(r.outlet)}</span>${ICON.out}</a>`;

export function readerHTML(dev, i, slug) {
  const { by, rest } = split(dev), r = dev.reports[i], langs = new Set(dev.reports.map((x) => x.lang)).size;
  const said = by.findIndex((x) => x.length);
  const own = dev.reports.length === 1 && r.lang === "en" && r.title === dev.title;
  return `<article class="reader slab" data-k="${dev.kind}" data-d="3" aria-label="Reports of one development">
    <div class="grab"><div class="rhead">${kindTag(dev.kind)}<button class="btn icon-btn btn-glass" data-step="-1" aria-label="Previous report" ${i ? "" : "disabled"}>${ICON.up}</button><button class="btn icon-btn btn-glass" data-step="1" aria-label="Next report" ${i < dev.reports.length - 1 ? "" : "disabled"}>${ICON.down}</button><button class="btn icon-btn btn-glass" data-act="close" aria-label="Close the report">${ICON.close}</button></div></div>
    <div class="scroll">
    <div class="what">${own ? "" : `<h2>${esc(dev.title)}</h2>`}<p>${own ? "" : `Headline by Prism from ${plural(dev.reports.length, "report")}. `}${date(dev.at)}, ${plural(dev.outlets, "outlet")}${langs > 1 ? ` in ${plural(langs, "language")}` : ""}</p></div>
    <ol class="all">${dev.reports.map((x, j) => (j === i ? `<li class="one night open" data-i="${j}">
        <div class="who"><div><b>${esc(x.outlet)}</b><span>${lang(x.lang)}</span></div><span class="r n">${when(x, dev)}${dev.reports.length > 1 ? `<br>${j === 0 && x.at ? "First to publish" : `Report ${j + 1} of ${dev.reports.length}`}` : ""}</span></div>
        <h3 class="t" lang="${x.lang}" tabindex="-1" autofocus>${esc(x.title)}</h3>
        ${by[j].length ? `<div class="stmts"><h3>${by[j].length === 1 ? "One statement" : `${by[j].length} statements`} in this report</h3>${by[j].map((q) => statement(q)).join("")}</div>` : said >= 0 ? `<button class="btn btn-glass toq" data-goto="${said}">${dev.quotes.length === 1 ? "One statement is" : `${dev.quotes.length} statements are`} in other reports ${ICON.down}</button>` : ""}
        ${goLink(x)}</li>` : `<li class="one night"><button data-i="${j}"><span class="o">${esc(x.outlet)}</span><span class="w n">${when(x, dev)}</span><span class="t" lang="${x.lang}">${esc(x.title)}</span></button></li>`)).join("")}</ol>
    ${rest.length ? `<div class="also"><h3>Also said in this development</h3><div class="stmts">${rest.map((q) => statement(q, true)).join("")}</div></div>` : ""}
    </div></article><div class="foot float night" data-k="${dev.kind}">${goLink(r)}<button class="btn icon-btn" data-act="copy" aria-label="Copy the link to this report">${ICON.link}</button></div>`;
}
