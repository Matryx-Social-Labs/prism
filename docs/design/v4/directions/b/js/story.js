// One story: its slab, the strip of days, and the days themselves with their reports.
import { $, $$, KINDS, ICON, LANGS, LIST, state, esc, num, plural, stamp, date, clock, depth, kindTag, lead, crop, dayParts, daysBetween, dayOf, calm, phone, say } from "./core.js";
import { Strip } from "./strip.js";
import { readerHTML } from "./reader.js";
import * as ride from "./ride.js";

const PER_DAY = 4;
export let view = null; // the story on screen

const ordered = (dev) => (state.lang ? [...dev.reports.keys()].sort((a, b) => (dev.reports[b].lang === state.lang) - (dev.reports[a].lang === state.lang) || a - b) : [...dev.reports.keys()]);

function devHTML(slug, d, few) {
  const solo = d.reports.length === 1, r0 = d.reports[0], show = solo ? 1 : d.outlets >= 5 ? 3 : 2, idx = ordered(d).slice(0, show), left = d.reports.length - idx.length;
  const langs = new Set(d.reports.map((r) => r.lang)).size, href = (i) => `#/s/${slug}/${d.short}/${i}`;
  const same = solo && r0.lang === "en"; // one English report: the outlet's own headline is enough
  const q = few && d.quotes.find((x) => x.quote.length < 520);
  return `<article class="dev slab${solo ? " solo" : ""}" id="d-${d.short}" data-k="${d.kind}" data-d="${depth(d.outlets)}"><span class="rim"></span>
    <div class="top">${kindTag(d.kind)}<span class="meta n">${clock(d.at)}</span></div>
    ${same ? "" : `<h3${solo ? ' style="font-size:17px;font-weight:600;letter-spacing:-.01em"' : ""}>${esc(d.title)}</h3>`}
    ${solo ? "" : `<p class="sum"><b>${plural(d.reports.length, "report")}</b> from ${plural(d.outlets, "outlet")}${langs > 1 ? ` in ${plural(langs, "language")}` : ""}</p>`}
    <div class="reps">${idx.map((i) => { const r = d.reports[i]; return `<a class="rep" href="${href(i)}" data-dev="${d.short}" data-i="${i}"><span class="o"><b>${esc(r.outlet)}</b><span class="n">${solo && r.at && clock(r.at) === clock(d.at) ? "" : r.at && dayOf(r.at) === d.day ? clock(r.at) : r.at ? date(r.at) : ""}</span></span><span class="t" lang="${r.lang}">${esc(r.title)}</span></a>`; }).join("")}</div>
    ${q ? `<div class="said"><p class="t" lang="${q.lang}">${q.speech === "direct" ? `“${esc(q.quote)}”` : esc(q.quote)}</p><footer>${esc(q.speaker)}${q.speech === "direct" ? "" : `, as reported by ${esc(q.outlet)}`}</footer></div>` : ""}
    ${few && solo ? `<a class="btn btn-solid go" href="${esc(r0.url)}" target="_blank" rel="noopener">Read it at ${esc(r0.outlet)} ${ICON.out}</a>` : ""}
    ${left ? `<a class="more" href="${href(idx.includes(0) ? idx.length : 0)}" data-dev="${d.short}">All ${num(d.reports.length)} reports ${ICON.next.replace("<svg", '<svg width="17" height="17"')}</a>` : ""}
  </article>`;
}

// The newest day comes first in the page, so the keyboard starts where the reader is and goes back in time. On a desktop it stands at the right.
const order = (i) => (phone() ? "" : `;order:${-2 * i}`);
function dayHTML(v, day, i, few) {
  const p = dayParts(day.d), devs = day.devs.filter((d) => !v.kind || d.kind === v.kind), open = v.open.has(day.d);
  const top = open || devs.length <= PER_DAY + 1 ? devs : devs.slice().sort((a, b) => b.outlets - a.outlets).slice(0, PER_DAY).sort((a, b) => (a.at < b.at ? 1 : -1));
  const reports = devs.reduce((n, d) => n + d.reports.length, 0);
  // all of a busy day on a desktop: more columns, not a taller one. The newest stands at the right, as the days do.
  const each = !phone() && !few && top.length > PER_DAY + 1 ? Math.ceil(top.length / Math.ceil(top.length / PER_DAY)) : top.length, stacks = []; for (let j = 0; j < top.length; j += each) stacks.push(top.slice(j, j + each));
  return `<section class="day${day.d === v.story.last ? " last" : ""}${stacks.length > 1 ? " wide" : ""}" data-day="${day.d}" style="--i:${i}${order(i)}" aria-label="${p.w} ${p.short}">
    <header><h2 class="n">${p.n}</h2><p><b>${p.m}, ${p.w}</b>${day.d === v.story.last ? "Latest day. " : day.d === v.story.first ? "First day. " : ""}${plural(reports, "report")}</p></header>
    <div class="stacks">${stacks.map((s, j) => `<div class="stack" style="${order(j)}"><div class="rise"><div class="devs">${s.map((d) => devHTML(v.story.slug, d, few)).join("")}</div>
    ${top.length < devs.length ? `<button class="more" data-act="day" data-day="${day.d}">Show all ${devs.length} developments</button>` : ""}</div></div>`).join("")}</div></section>`;
}

function boardHTML(v) {
  const list = v.story.days.filter((d) => d.devs.some((x) => !v.kind || x.kind === v.kind)), few = list.length <= 4;
  v.shown = list.map((d) => d.d);
  const seq = list.slice().reverse(), out = [];
  seq.forEach((day, i) => {
    if (i) { const quiet = Math.abs(daysBetween(seq[i - 1].d, day.d)) - 1; if (quiet > 1 && !v.kind) out.push(`<p class="gap" style="${order(i - 0.5)}"><b>${quiet}</b> days with no report</p>`); }
    out.push(dayHTML(v, day, i, few));
  });
  return `<div class="board${few ? " few" : ""}" tabindex="-1">${out.join("")}</div>`;
}

export function renderStory(story) {
  view?.strips.forEach((s) => s.destroy());
  const v = (view = { story, kind: null, open: new Set(), strips: [], shown: [], day: story.last, dev: null });
  const k = story.latest.facet, L = lead(story), facets = Object.keys(KINDS).filter((x) => story.facets[x]).sort((a, b) => story.facets[b] - story.facets[a]);
  const long = story.news.length > 3;
  $("#main").innerHTML = `<div class="story" data-k="${k}" data-d="3">
    <div class="wrap">
      <header class="hero slab" data-k="${k}" data-d="${depth(story.counts.outlets)}" style="${crop(story)}">
        ${story.photo ? `<span class="photo"><img src="${esc(story.photo.url)}" alt="" referrerpolicy="no-referrer"></span><span class="lens"><img src="${esc(story.photo.url)}" alt="" referrerpolicy="no-referrer"></span><span class="credit">Photo: ${esc(story.photo.outlet)}</span>` : ""}
        <div class="in">
          <div class="top">${kindTag(k)}</div>
          ${L.by ? `<p class="meta"><b>${esc(L.by)}</b> in ${LANGS[L.lang][1]}</p>` : ""}
          <h1 class="t" lang="${L.lang}">${esc(L.text)}</h1>
          <p class="late">${L.sub ? esc(L.sub) : story.latest.title !== story.label ? `<b>Latest, ${stamp(story.latest.at)}</b> ${esc(story.latest.title)}` : `<b>Latest report</b> ${stamp(story.latest.at)}`}</p>
          <div class="row"><dl class="facts">${[[story.counts.outlets, "outlet"], [story.counts.languages, "language"], [story.counts.reports, "report"], [story.counts.days, "day"]].map(([n, w]) => `<div><dt>${n === 1 ? w : w + "s"}</dt><dd class="fig">${num(n)}</dd></div>`).join("")}</dl>
          <div class="acts"><button class="btn btn-glass follow" data-act="follow" aria-pressed="${state.follows.has(story.slug)}">${ICON.follow}<span>${state.follows.has(story.slug) ? "Following" : "Follow"}</span></button><button class="btn btn-glass icon-btn" style="width:48px;height:48px" data-act="copy" aria-label="Copy the link to this story">${ICON.link}</button></div></div>
        </div>
      </header>
      ${long ? `<div class="stripbox"><p class="bubble"></p><div class="strip" data-k="${k}"></div><div class="ends"><button class="btn icon-btn float" data-act="older" aria-label="Earlier days">${ICON.back}</button><span>Began ${date(story.first + "T06:00:00Z")}</span><span>Latest ${date(story.last + "T06:00:00Z")}</span><button class="btn icon-btn float" data-act="newer" aria-label="Later days">${ICON.next}</button></div></div>` : ""}
      ${facets.length > 1 ? `<div class="kinds" role="group" aria-label="Show one kind of development">${facets.map((x) => `<button class="chip pick" data-k="${x}" data-kind="${x}" aria-pressed="false"><span class="bead">${KINDS[x].icon}</span>${KINDS[x].label}<span class="n">${num(story.facets[x])}</span></button>`).join("")}</div>` : ""}
    </div>
    <div class="boardwrap"><div class="hold${calm() ? "" : " enter"}">${boardHTML(v)}</div></div>
  </div>`;
  $(".photo img")?.addEventListener("error", () => { const h = $(".hero"); $$(".photo,.credit,.lens img", h).forEach((x) => x.remove()); });
  if (long) addStrip($(".stripbox .strip"), { bubble: $(".stripbox .bubble") });
  settle();
  return v;
}

export function addStrip(host, { compact = false, bubble, whenEl } = {}) {
  if (!view || !host) return;
  const v = view, s = new Strip(host, v.story, { compact, kind: v.kind, onTravel: (p, live) => travel(p, live, compact) });
  s.onDraw = (cx, W) => {
    const day = v.story.days[Math.round(s.p)], w = dayParts(day.d), n = day.devs.filter((d) => !v.kind || d.kind === v.kind);
    const by = {}; for (const d of n) by[d.kind] = (by[d.kind] ?? 0) + 1; // named, so the strip can be read without its colours
    if (bubble) { bubble.innerHTML = `${w.short}<small>${n.length ? Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, phone() ? 2 : 4).map(([k, c]) => `${c} ${KINDS[k].label}`).join(", ") + (Object.keys(by).length > (phone() ? 2 : 4) ? `, ${n.length - Object.values(by).sort((a, b) => b - a).slice(0, phone() ? 2 : 4).reduce((a, b) => a + b, 0)} more` : "") : "no report"}</small>`; const bw = bubble.offsetWidth; bubble.style.transform = `translateX(${Math.max(4, Math.min(W - bw - 4, cx - bw / 2))}px)`; }
    if (whenEl) whenEl.innerHTML = `${w.short}<small>${n.length ? plural(n.length, "item") : "quiet"}</small>`;
  };
  v.strips.push(s); s.set(idx(v.day)); return s;
}
const idx = (d) => daysBetween(view.story.first, d);
const setStrips = (p, live) => view.strips.forEach((s) => (live ? s.set(p) : s.glide(p)));

// ---- the strip and the board are one position ----
const board = () => $(".board");
const cols = () => $$(".board .day");
function near(d) { const s = view.shown; let best = s[0]; for (const x of s) if (Math.abs(daysBetween(x, d)) < Math.abs(daysBetween(best, d))) best = x; return best; }
const place = (day) => ride.stand($(`.day[data-day="${day}"]`)); // where the board stands to show it
// While the loupe is dragged the board moves with it, not a day at a time: its place lies between the two nearest days that have news.
function between(p) {
  const at = view.shown.map(idx), j = at.findIndex((i) => i >= p);
  if (j <= 0) return place(view.shown[j < 0 ? at.length - 1 : 0]);
  const t = (p - at[j - 1]) / (at[j] - at[j - 1]), a = place(view.shown[j - 1]);
  return a + (place(view.shown[j]) - a) * t;
}
let steering = 0, letGo = null;
const steer = (el) => { letGo?.abort(); const c = (letGo = new AbortController()); steering = Infinity; const done = () => { if (c.signal.aborted) return; c.abort(); steering = performance.now() + 120; }; el.addEventListener("scrollend", done, { signal: c.signal }); setTimeout(done, 1600); };
// Days off screen are only estimated in height, so a long jump is checked against the real one until it holds.
function land(day, tries = 6) { const c = $(`.day[data-day="${day}"]`); if (!c || !tries) return; const off = c.getBoundingClientRect().top - 12; if (Math.abs(off) > 1) scrollBy({ top: off, behavior: "instant" }); requestAnimationFrame(() => land(day, tries - 1)); }
function travel(p, live, fromBar) {
  const d = near(view.story.days[Math.round(p)].d), col = $(`.day[data-day="${d}"]`); if (!col) return;
  live ? (steering = performance.now() + 220) : steer(phone() || ride.pinned() ? window : board());
  setStrips(live ? p : idx(d), live); view.day = d;
  if (phone()) {
    if (live && !fromBar) return; // the large strip is on the page itself: moving the page would pull it from under the finger
    const dy = col.getBoundingClientRect().top - 12, far = Math.abs(dy) > innerHeight * 3;
    scrollBy({ top: dy, behavior: live || far || calm() ? "instant" : "smooth" });
    if (far && !live) land(d);
    if (far && !live && !calm()) $(`.day[data-day="${d}"]`).animate([{ opacity: 0, transform: `translateY(${dy > 0 ? 40 : -40}px)` }, { opacity: 1, transform: "none" }], { duration: 360, easing: "cubic-bezier(.23,1,.32,1)" });
  }
  else if (ride.riding()) {
    const b = board(), left = live ? between(p) : place(d), dx = left - b.scrollLeft, far = Math.abs(dx) > b.clientWidth * 2, how = live || far || calm() ? "instant" : "smooth";
    if (live) ride.go(left); else if (ride.pinned()) ride.goPlace(ride.placeOf(col), how); else b.scrollTo({ left, behavior: how });
    if (far && !live && !calm()) $(".hold").animate([{ opacity: 0, transform: `translateX(${dx > 0 ? 60 : -60}px)` }, { opacity: 1, transform: "none" }], { duration: 360, easing: "cubic-bezier(.23,1,.32,1)" });
  }
  if (!live) say(`${dayParts(d).w} ${dayParts(d).short}`);
}
function follow() { // the board moved: the loupe goes with it
  if (!view || performance.now() < steering) return;
  const c = cols(); if (!c.length) return;
  let i;
  if (phone()) { const y = innerHeight * 0.38; i = c.findIndex((x) => x.getBoundingClientRect().bottom > y); if (i < 0) i = c.length - 1; if (c[0].getBoundingClientRect().top > y) i = 0; }
  else { // the day being read: the one a jump puts there, and near either end of the story the one at that end
    const b = board(), w = b.clientWidth, x = b.scrollLeft, late = b.scrollWidth - w - x, f = x + late < 1 ? 1 : b.scrollWidth < 3 * w ? x / (x + late) : 0.32 * Math.min(1, x / w) + 0.68 * Math.max(0, 1 - late / w);
    i = c.findIndex((e) => e.offsetLeft <= x + f * w); if (i < 0) i = c.length - 1;
  }
  const d = c[i].dataset.day; if (d !== view.day) { view.day = d; setStrips(idx(d)); }
  arrows();
}
function arrows() { const b = board(), a = $(".ends"); if (!a || phone()) return; const [l, r] = $$("button", a); l.disabled = b.scrollLeft < 4; r.disabled = b.scrollLeft > b.scrollWidth - b.clientWidth - 4; }
function settle(day) {
  const b = board(); if (!b) return;
  ride.mount(Infinity); if (day && ride.riding()) ride.go(place(day));
  b.addEventListener("scroll", () => { ride.swept(); requestAnimationFrame(follow); }, { passive: true });
  b.addEventListener("focusin", (e) => ride.focused(e, view.day));
  arrows();
}
addEventListener("scroll", () => { if (view && phone()) requestAnimationFrame(follow); }, { passive: true });
export const step = (dir) => { const b = board(); b.scrollBy({ left: dir * Math.min(b.clientWidth * 0.8, 1056), behavior: calm() ? "instant" : "smooth" }); };

export function setKind(k) {
  const v = view; v.kind = v.kind === k ? null : k; v.open.clear();
  const bar = $(".kinds"); $$(".chip", bar).forEach((c) => c.setAttribute("aria-pressed", c.dataset.kind === v.kind));
  const day = v.day;
  $(".hold").classList.remove("enter"); $(".hold").innerHTML = boardHTML(v); if (!calm()) $(".hold").animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 160, easing: "ease-out" });
  v.strips.forEach((s) => (s.kind = v.kind));
  const d = near(day); settle(d);
  v.day = d; setStrips(idx(d));
  say(v.kind ? `${KINDS[v.kind].label}: ${v.story.facets[v.kind]} developments` : "Every kind of development");
}
export function openDay(d) {
  const v = view, el = $(`.day[data-day="${d}"]`); v.open.add(d);
  const had = new Set($$(".dev", el).map((x) => x.id)), t = document.createElement("div");
  t.innerHTML = dayHTML(v, v.story.days[idx(d)], 0, false); const fresh = t.firstElementChild; el.replaceWith(fresh); fresh.style.order = el.style.order; fresh.style.animation = "none"; ride.refit();
  $$(".dev", fresh).filter((x) => !had.has(x.id)).forEach((x, i) => { if (!calm()) x.animate([{ opacity: 0, transform: "translateY(-12px) scale(.98)" }, { opacity: 1, transform: "none" }], { duration: 320, delay: i * 26, easing: "cubic-bezier(.23,1,.32,1)", fill: "backwards" }); });
  const next = $(".rep", $$(".dev", fresh).find((x) => !had.has(x.id))); next?.focus({ preventScroll: true }); if (next) ride.show(next);
}

// ---- opening a report ----
// Columns glide from where they stood to where the change puts them.
function glide(change, duration) {
  const parts = () => $$(".board>:not(.slot)"), was = new Map(parts().map((c) => [c, c.getBoundingClientRect().left])), rises = () => $$(".board .rise"), up = new Map(rises().map((x) => [x, x.style.transform || "none"]));
  const hold = $(".hold"), head = $(".story>.wrap"), y = (e) => e.getBoundingClientRect().top, hold0 = y(hold), head0 = y(head), low = head.style.position;
  change();
  if (calm()) return;
  // a low board goes up to make room for the report, and the head of the story goes up with it; closing brings both back
  const dy = hold0 - y(hold), by = low && !head.style.position ? head0 - y(head) : dy, move = (e, a, z) => e.animate([{ transform: `translateY(${a}px)` }, { transform: `translateY(${z}px)` }], { duration, easing: "cubic-bezier(.23,1,.32,1)" });
  if (Math.abs(dy) > 1) { move(hold, dy, 0); move(head, by, by - dy); }
  for (const c of parts()) {
    c.getAnimations().filter((a) => a.id === "glide").forEach((a) => a.cancel());
    const r = c.getBoundingClientRect(), x = was.get(c), dx = x - r.left;
    if (Math.abs(dx) < 1 || Math.max(r.right, x + r.width) < 0 || Math.min(r.left, x) > innerWidth) continue;
    c.animate([{ transform: `translateX(${dx}px)` }, { transform: "none" }], { id: "glide", duration, easing: "cubic-bezier(.23,1,.32,1)" });
  }
  for (const x of rises()) { const to = x.style.transform || "none"; if (up.has(x) && up.get(x) !== to) x.animate([{ transform: up.get(x) }, { transform: to }], { duration, easing: "cubic-bezier(.23,1,.32,1)" }); }
}
// The reader that leaves fades where it stood, over the board, while the columns close up under it.
function fade(slot) {
  if (calm()) return slot.remove();
  const w = $(".hold"), a = slot.getBoundingClientRect(), o = w.getBoundingClientRect();
  slot.className = "ghost"; slot.inert = true; slot.style.cssText = `left:${a.left - o.left}px;top:${a.top - o.top}px;width:${a.width}px`;
  w.append(slot); slot.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(.985)" }], { duration: 160, easing: "ease-out", fill: "forwards" }).finished.then(() => slot.remove());
}
const mark = () => { $$(".rep[aria-current],.dev.on").forEach((x) => { x.removeAttribute("aria-current"); x.classList.remove("on"); }); if (!view.dev) return; const el = $(`#d-${view.dev.short}`); el?.classList.add("on"); $(`.rep[data-i="${view.i}"]`, el ?? document)?.closest(".dev.on") && $(`#d-${view.dev.short} .rep[data-i="${view.i}"]`).setAttribute("aria-current", "true"); };
export function openReport(short, i, focus = true) {
  const v = view, dev = v.story.developments.find((d) => d.short === short); if (!dev) return false;
  i = Math.min(Math.max(0, i), dev.reports.length - 1);
  if (v.kind && dev.kind !== v.kind) setKind(v.kind);
  if (!$(`#d-${short}`)) openDay(dev.day);
  const same = v.dev?.short === short; v.dev = dev; v.i = i; mark();
  if (phone()) {
    const sh = $("#sheet"); const keep = same && sh.open;
    if (keep) { const was = $(".scroll", sh).scrollTop; sh.innerHTML = readerHTML(dev, i, v.story.slug); $(".scroll", sh).scrollTop = was; $(".one.open", sh).scrollIntoView({ block: "nearest", behavior: calm() ? "instant" : "smooth" }); }
    else { sh.innerHTML = readerHTML(dev, i, v.story.slug); if (!sh.open) sh.showModal(); if (i) $(".one.open", sh).scrollIntoView({ block: "center", behavior: "instant" }); }
  } else {
    ride.ride();
    const old = $(".slot"), b = board(), tile = $(`#d-${short}`), day = tile.closest(".day"), col = day.matches(".wide") ? tile.closest(".stack") : day;
    const slotIn = old?.previousElementSibling === col;
    const slot = slotIn ? old : Object.assign(document.createElement("div"), { className: "slot" });
    slot.innerHTML = readerHTML(dev, i, v.story.slug); $(".foot", slot).remove();
    if (!same || !slotIn) { const top = b.getBoundingClientRect().top + 8, at = tile.getBoundingClientRect(), want = Math.max(0, Math.min(at.top - top, Math.max(0, 104 - top) + 24)); slot.style.marginTop = `${want}px`; slot.firstElementChild.style.setProperty("--from", `${Math.max(40, at.top - top - want + Math.min(60, at.height / 2))}px`); }
    if (!old) v.x0 = { day: dev.day, ...ride.mark() };
    if (!slotIn) {
      steering = performance.now() + 900;
      glide(() => {
        if (old) fade(old);
        slot.style.order = col.style.order; col.after(slot); ride.beside(tile, col, slot);
      }, 420);
      v.day = dev.day; setStrips(idx(dev.day)); arrows();
    } else { slot.firstElementChild.style.animation = "none"; ride.hold(tile); }
    if (ride.riding()) { if (!ride.pinned()) ride.pin(calm() || !focus ? "instant" : "smooth"); }
    else { const seat = slot.getBoundingClientRect().top; if (!same && seat > innerHeight * 0.42) scrollTo({ top: scrollY + seat - 112, behavior: calm() || !focus ? "instant" : "smooth" }); }
    if (focus) $(".one.open h3", slot).focus({ preventScroll: true });
    const text = $(".scroll", slot), one = $(".one.open", slot), y = one.getBoundingClientRect().top - text.getBoundingClientRect().top;
    if (ride.riding()) { if (i) text.scrollTop += y - 12; } else if (same && slotIn) one.scrollIntoView({ block: "nearest", behavior: calm() ? "instant" : "smooth" });
  }
  say(`Report ${i + 1} of ${dev.reports.length}, ${dev.reports[i].outlet}`);
  return true;
}
export function closeReport() {
  const v = view; if (!v?.dev) return; const { dev, i } = v; v.dev = null;
  const el = $(`#d-${dev.short}`), back = $(`.rep[data-i="${i}"]`, el) ?? $(".rep", el);
  const sh = $("#sheet"); if (sh.open) { sh.close(); setTimeout(() => { for (const p of ["--dy", "--out", "--pull"]) sh.style.removeProperty(p); }, 400); }
  const slot = $(".slot");
  if (slot) {
    // back to where the board and the page stood; after a switch, to the tile last read
    const home = v.x0?.day === dev.day; steering = performance.now() + 500;
    glide(() => { fade(slot); ride.hold(null); ride.refit(); if (home) ride.restore(v.x0); else ride.show(el); }, 340);
    if ((home || !ride.riding()) && Math.abs(scrollY - v.x0.y) > 1) scrollTo({ top: v.x0.y, behavior: calm() ? "instant" : "smooth" });
    arrows();
  }
  mark(); back?.focus({ preventScroll: true });
  if (!calm()) { el.classList.remove("seen"); void el.offsetWidth; el.classList.add("seen"); setTimeout(() => el.classList.remove("seen"), 1200); }
}
export function leaveStory() { ride.stop(); view?.strips.forEach((s) => s.destroy()); view = null; const sh = $("#sheet"); if (sh.open) sh.close(); }
