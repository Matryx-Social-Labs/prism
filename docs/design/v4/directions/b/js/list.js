// The stories a reader lands on: a mosaic on a desktop, a stack of glass on a phone.
import { $, $$, KINDS, ICON, LANGS, LIST, state, esc, num, plural, stamp, date, depth, kindTag, lead, calm, phone, say, dayParts, daysBetween } from "./core.js";

// Tile sizes by rank. The list is ordered by outlets, so the largest pieces are the most widely reported.
const SIZES = ["lead", "tall", "", "", "", "", "wide", "", "", "", "", "wide", "", "", "third", "third", "third", "", "", "wide", "", "", "", ""];
const sizeOf = (i, n) => (n < 5 ? (i === 0 && n > 1 ? "wide" : "third") : i < SIZES.length ? SIZES[i] : ["third", "third", "third", "", "", "", ""][(i - SIZES.length) % 7]);
const PHOTO_ON_PHONE = (i) => i === 0 || i % 4 === 2;

export function matches(following) {
  const q = state.q.trim().toLocaleLowerCase();
  let l = LIST;
  if (following) l = l.filter((s) => state.follows.has(s.slug));
  if (state.kind) l = l.filter((s) => s.latest.facet === state.kind);
  if (q) l = l.filter((s) => [s.label, s.latest.title, ...Object.values(s.langs).map((x) => x.t)].join(" ").toLocaleLowerCase().includes(q));
  if (state.lang && state.lang !== "en") l = [...l.filter((s) => s.langs[state.lang]), ...l.filter((s) => !s.langs[state.lang])];
  return l;
}

function tile(s, i, n, prev) {
  const size = sizeOf(i, n), k = s.latest.facet, L = lead(s), big = size === "lead" || size === "tall";
  const wantsPhoto = s.photo && (size === "lead" || size === "tall" || size === "wide"), pm = s.photo && PHOTO_ON_PHONE(i);
  const pic = wantsPhoto || pm, missing = state.lang && state.lang !== "en" && !s.langs[state.lang];
  const lc = { lead: 3, tall: 4, wide: 3, third: 3 }[size] ?? 3;
  const late = s.latest.title !== s.label && (big || !L.by && (size === "wide" ? L.text.length < 42 : L.text.length < 64 && s.latest.title.length < 90));
  return `<a class="tile slab lift${wantsPhoto ? " ph" : pm ? " ph only-phone" : ""}${pm ? " pm" : ""}" data-s="${size}" data-k="${k}" data-d="${missing ? 0 : depth(s.counts.outlets)}" data-slug="${s.slug}" href="#/s/${s.slug}" style="--i:${i};${prev ? `--prev:oklch(var(--kL-${prev}) var(--kC-${prev}) ${{ event: 33, impact: 63, reactions: 99, response: 148, diplomacy: 197, investigation: 248, politics: 300, people: 344, explainer: 95 }[prev]})` : ""}">
    ${pic ? `<span class="photo"><img src="${esc(s.photo.url)}" alt="" loading="${i < 3 ? "eager" : "lazy"}" decoding="async" referrerpolicy="no-referrer"></span><span class="lens"><img src="${esc(s.photo.url)}" alt="" loading="${i < 3 ? "eager" : "lazy"}" decoding="async" referrerpolicy="no-referrer"></span><span class="credit">Photo: ${esc(s.photo.outlet)}</span>` : ""}
    <span class="rim"></span>
    <div class="in">
      <div class="top">${kindTag(k)}<span class="meta n">${big || size === "wide" ? stamp(s.latest.at) : date(s.latest.at)}</span></div>
      ${L.by ? `<p class="by">${esc(L.by)}${missing ? "" : ` in ${LANGS[L.lang][1]}`}</p>` : ""}
      <h2 class="t clamp" lang="${L.lang}" style="--lc:${lc}">${esc(L.text)}</h2>
      ${missing ? `<p class="late">No report in ${LANGS[state.lang][1]} yet</p>` : L.sub && size !== "" && size !== "wide" ? `<p class="late clamp" style="--lc:2">${esc(L.sub)}</p>` : late ? `<p class="late clamp" style="--lc:2"><b>Latest</b> ${esc(s.latest.title)}</p>` : ""}
      <div class="foot"><span class="fig">${num(s.counts.outlets)}</span><span class="meta"><b>${s.counts.outlets === 1 ? "outlet" : "outlets"}</b>${plural(s.counts.languages, "language")}</span>${pieces(s, size)}</div>
    </div></a>`;
}

// What a story is made of: one pane of glass per kind of development, as wide as its share, each with its icon.
// The lead story has room for its whole life instead: a column per day, a brick per development, quiet days left empty.
const ORDER = Object.keys(KINDS);
function pieces(s, size) {
  const ds = Object.keys(s.days).sort();
  if (size === "lead" && ds.length > 12) {
    const kindsOn = (d) => ORDER.flatMap((k) => Array(s.days[d][k] ?? 0).fill(k)), H = Math.max(...ds.map((d) => kindsOn(d).length)), W = daysBetween(ds[0], ds.at(-1)) + 1;
    const bricks = ds.flatMap((d) => kindsOn(d).map((k, y) => `<rect data-k="${k}" x="${daysBetween(ds[0], d) + 0.03}" y="${H - 1 - y + 0.03}" width=".94" height=".94" rx=".22"/>`)).join("");
    return `<span class="axis"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${bricks}</svg><span class="meta n"><span>${dayParts(ds[0]).short}</span><span>${num(s.counts.developments)} developments</span><span>${dayParts(ds.at(-1)).short}</span></span></span>`;
  }
  const most = ORDER.filter((k) => s.facets[k]).sort((a, b) => s.facets[b] - s.facets[a]).slice(0, size === "wide" || size === "third" ? 5 : 4);
  const shown = ORDER.filter((k) => most.includes(k));
  return `<span class="pieces" aria-hidden="true">${shown.map((k, j) => `<i data-k="${k}"${most.indexOf(k) > 2 ? ' class="least"' : ""} style="flex-grow:${s.facets[k]};--j:${j - (shown.length - 1) / 2}">${KINDS[k].icon}</i>`).join("")}</span>`;
}

const kindCounts = (following) => { const c = {}; for (const s of LIST) if (!following || state.follows.has(s.slug)) c[s.latest.facet] = (c[s.latest.facet] || 0) + 1; return c; };

function grid(following) {
  const l = matches(following);
  if (!l.length) return `<div class="none slab" data-k="explainer" data-d="0"><h2>${state.q ? `Nothing here matches “${esc(state.q)}”` : following ? "You are not following a story yet" : "No story of this kind right now"}</h2><p>${state.q ? "Try a person, a place or a word from a headline, in any language." : following ? "Open a story and press Follow. It will wait for you here, with what is new." : ""}</p><button class="btn btn-solid" data-act="${state.q || state.kind ? "clear" : "home"}">${state.q || state.kind ? "Show every story" : "See all stories"}</button></div>`;
  return l.map((s, i) => tile(s, i, l.length, i ? l[i - 1].latest.facet : null)).join("");
}

export function renderList(following, enter) {
  const c = kindCounts(following), total = Object.values(c).reduce((a, b) => a + b, 0);
  const newest = LIST.map((s) => s.latest.at).sort().at(-1);
  $("#main").innerHTML = `<div class="wrap${enter && !calm() ? " enter" : ""}">
    <div class="mast"><h1>${following ? "Following" : "Stories"}</h1>
      <p>${following ? `${plural(total, "story", "stories")} you follow, the most widely reported first.` : `<b>${total} stories, the most widely reported first.</b> The colour is what just happened. Stronger colour, more outlets.`}</p></div>
    ${total > 1 ? `<div class="key${state.kind ? " some" : ""}" role="group" aria-label="Show one kind of news">${Object.keys(KINDS).filter((k) => c[k]).map((k, i) => `<button class="slab lift" data-k="${k}" data-kind="${k}" aria-pressed="${state.kind === k}" style="--n:${2 + c[k] / 6};--i:${i}"><span class="bead">${KINDS[k].icon}</span>${KINDS[k].label}<span class="n">${c[k]}</span></button>`).join("")}</div>` : ""}
    <div class="mosaic">${grid(following)}</div>
    <p class="end">Read from Prism on 22 December 2026. The newest report here was published on ${stamp(newest)}. Times are Indian Standard Time.</p></div>`;
  photos(); fit();
}

// A tile has a fixed height and a headline can be in any script: what does not fit gives way, the least important first.
export function fit() {
  if (phone()) return;
  const tight = () => $$(".mosaic .in").filter((t) => t.scrollHeight > t.clientHeight + 1);
  for (const t of tight()) $(".late", t)?.remove();
  for (let i = 0; i < 2; i++) for (const t of tight()) { const h = $("h2", t); h.style.setProperty("--lc", h.style.getPropertyValue("--lc") - 1); }
}
document.fonts.addEventListener("loadingdone", fit);
let sized; addEventListener("resize", () => { clearTimeout(sized); sized = setTimeout(fit, 120); });

// A publisher's photograph can fail: the tile then stands as plain coloured glass.
export function photos(root = $("#main")) {
  for (const im of $$(".photo img", root)) im.addEventListener("error", () => { const t = im.closest(".ph"); t.classList.remove("ph", "pm"); $$(".photo,.lens,.credit", t).forEach((x) => x.remove()); }, { once: true });
}

// Choosing a kind: the others drain to clear glass, then the mosaic closes up around what is left.
let busy = 0;
export function refilter(following, { drain = true } = {}) {
  const run = ++busy, keep = new Set(matches(following).map((s) => s.slug)), mosaic = $(".mosaic");
  const key = $(".key");
  if (key) { key.classList.toggle("some", !!state.kind); $$("[data-kind]", key).forEach((b) => b.setAttribute("aria-pressed", b.dataset.kind === state.kind)); }
  $$(".tile", mosaic).forEach((t) => t.classList.toggle("off", !keep.has(t.dataset.slug)));
  const swap = () => {
    if (run !== busy) return;
    const paint = () => { mosaic.innerHTML = grid(following); photos(mosaic); fit(); };
    const seen = (set) => $$(".tile", mosaic).filter((t) => { const r = t.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }).slice(0, 16).forEach((t) => { t.style.viewTransitionName = set ? `t-${t.dataset.slug.replace(/[^a-z0-9-]/gi, "")}` : ""; });
    if (calm() || !document.startViewTransition || !drain) paint();
    else { seen(true); const vt = document.startViewTransition(() => { paint(); seen(true); }); vt.finished.finally(() => seen(false)); }
    say(`${plural(keep.size, "story", "stories")} shown`);
  };
  drain && !calm() ? setTimeout(swap, 190) : swap();
}
