// One story: its slab, the strip of days, and the days themselves with their reports.
import { $, $$, KINDS, ICON, LANGS, LIST, state, esc, num, plural, stamp, date, clock, depth, kindTag, lead, crop, dayParts, daysBetween, dayOf, calm, phone, say } from "./core.js";
import { Strip } from "./strip.js";
import { readerHTML } from "./reader.js";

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

function dayHTML(v, day, i, few) {
  const p = dayParts(day.d), devs = day.devs.filter((d) => !v.kind || d.kind === v.kind), open = v.open.has(day.d);
  const top = open || devs.length <= PER_DAY + 1 ? devs : devs.slice().sort((a, b) => b.outlets - a.outlets).slice(0, PER_DAY).sort((a, b) => (a.at < b.at ? 1 : -1));
  const reports = devs.reduce((n, d) => n + d.reports.length, 0);
  return `<section class="day${day.d === v.story.last ? " last" : ""}" data-day="${day.d}" style="--i:${i}" aria-label="${p.w} ${p.short}">
    <header><h2 class="n">${p.n}</h2><p><b>${p.m}, ${p.w}</b>${day.d === v.story.last ? "Latest day. " : day.d === v.story.first ? "First day. " : ""}${plural(reports, "report")}</p></header>
    <div class="devs">${top.map((d) => devHTML(v.story.slug, d, few)).join("")}</div>
    ${top.length < devs.length ? `<button class="more" data-act="day" data-day="${day.d}">Show all ${devs.length} developments</button>` : ""}</section>`;
}

function boardHTML(v) {
  const list = v.story.days.filter((d) => d.devs.some((x) => !v.kind || x.kind === v.kind)), few = list.length <= 4;
  v.shown = list.map((d) => d.d);
  const seq = phone() ? list.slice().reverse() : list, out = [];
  seq.forEach((day, i) => {
    if (i) { const quiet = Math.abs(daysBetween(seq[i - 1].d, day.d)) - 1; if (quiet > 1 && !v.kind) out.push(`<p class="gap"><b>${quiet}</b> days with no report</p>`); }
    out.push(dayHTML(v, day, phone() ? i : seq.length - 1 - i, few));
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
  settle(true);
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
const middle = (day) => { const c = $(`.day[data-day="${day}"]`), b = board(); return c.offsetLeft - (b.clientWidth - c.offsetWidth) / 2; };
// While the loupe is dragged the board moves with it, not a day at a time: its place lies between the two nearest days that have news.
function between(p) {
  const at = view.shown.map(idx), j = at.findIndex((i) => i >= p);
  if (j <= 0) return middle(view.shown[j < 0 ? at.length - 1 : 0]);
  const t = (p - at[j - 1]) / (at[j] - at[j - 1]), a = middle(view.shown[j - 1]);
  return a + (middle(view.shown[j]) - a) * t;
}
let steering = 0, letGo = null;
const steer = (el) => { letGo?.abort(); const c = (letGo = new AbortController()); steering = Infinity; const done = () => { if (c.signal.aborted) return; c.abort(); steering = performance.now() + 120; }; el.addEventListener("scrollend", done, { signal: c.signal }); setTimeout(done, 1600); };
// Days off screen are only estimated in height, so a long jump is checked against the real one until it holds.
function land(day, tries = 6) { const c = $(`.day[data-day="${day}"]`); if (!c || !tries) return; const off = c.getBoundingClientRect().top - 12; if (Math.abs(off) > 1) scrollBy({ top: off, behavior: "instant" }); requestAnimationFrame(() => land(day, tries - 1)); }
function travel(p, live, fromBar) {
  const d = near(view.story.days[Math.round(p)].d), col = $(`.day[data-day="${d}"]`); if (!col) return;
  live ? (steering = performance.now() + 220) : steer(phone() ? window : board());
  setStrips(live ? p : idx(d), live); view.day = d;
  if (phone()) {
    if (live && !fromBar) return; // the large strip is on the page itself: moving the page would pull it from under the finger
    const dy = col.getBoundingClientRect().top - 12, far = Math.abs(dy) > innerHeight * 3;
    scrollBy({ top: dy, behavior: live || far || calm() ? "instant" : "smooth" });
    if (far && !live) land(d);
    if (far && !live && !calm()) $(`.day[data-day="${d}"]`).animate([{ opacity: 0, transform: `translateY(${dy > 0 ? 40 : -40}px)` }, { opacity: 1, transform: "none" }], { duration: 360, easing: "cubic-bezier(.23,1,.32,1)" });
  }
  else {
    const b = board(), left = live ? between(p) : middle(d), dx = left - b.scrollLeft, far = Math.abs(dx) > b.clientWidth * 2;
    b.classList.toggle("drag", live); b.scrollTo({ left, behavior: live || far || calm() ? "instant" : "smooth" });
    if (far && !live && !calm()) $(".hold").animate([{ opacity: 0, transform: `translateX(${dx > 0 ? 60 : -60}px)` }, { opacity: 1, transform: "none" }], { duration: 360, easing: "cubic-bezier(.23,1,.32,1)" });
  }
  if (!live) say(`${dayParts(d).w} ${dayParts(d).short}`);
}
function follow() { // the board moved: the loupe goes with it
  if (!view || performance.now() < steering) return;
  const c = cols(); if (!c.length) return;
  let i;
  if (phone()) { const y = innerHeight * 0.38; i = c.findIndex((x) => x.getBoundingClientRect().bottom > y); if (i < 0) i = c.length - 1; if (c[0].getBoundingClientRect().top > y) i = 0; }
  else { const b = board(), max = b.scrollWidth - b.clientWidth, f = max > 0 ? b.scrollLeft / max : 1, x = b.scrollLeft + f * b.clientWidth; i = c.findIndex((e) => e.offsetLeft + e.offsetWidth > x); if (i < 0) i = c.length - 1; }
  const d = c[i].dataset.day; if (d !== view.day) { view.day = d; setStrips(idx(d)); }
  arrows();
}
function arrows() { const b = board(), a = $(".ends"); if (!a || phone()) return; const [l, r] = $$("button", a); l.disabled = b.scrollLeft < 4; r.disabled = b.scrollLeft > b.scrollWidth - b.clientWidth - 4; }
export function settle(first) {
  const b = board(); if (!b) return;
  b.addEventListener("scroll", () => requestAnimationFrame(follow), { passive: true });
  if (first && !phone()) b.scrollLeft = b.scrollWidth;
  arrows();
}
addEventListener("scroll", () => { if (view && phone()) requestAnimationFrame(follow); }, { passive: true });
export const step = (dir) => { const b = board(); b.scrollBy({ left: dir * Math.min(b.clientWidth * 0.8, 1056), behavior: calm() ? "instant" : "smooth" }); };

export function setKind(k) {
  const v = view; v.kind = v.kind === k ? null : k; v.open.clear();
  const bar = $(".kinds"); $$(".chip", bar).forEach((c) => c.setAttribute("aria-pressed", c.dataset.kind === v.kind));
  const day = v.day;
  $(".hold").classList.remove("enter"); $(".hold").innerHTML = boardHTML(v); if (!calm()) $(".hold").animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 160, easing: "ease-out" });
  settle(false); v.strips.forEach((s) => (s.kind = v.kind));
  const d = near(day); if (!phone()) { const c = $(`.day[data-day="${d}"]`), b = board(); b.scrollLeft = c.offsetLeft - (b.clientWidth - c.offsetWidth) / 2; }
  v.day = d; setStrips(idx(d));
  say(v.kind ? `${KINDS[v.kind].label}: ${v.story.facets[v.kind]} developments` : "Every kind of development");
}
export function openDay(d) {
  const v = view, el = $(`.day[data-day="${d}"]`); v.open.add(d);
  const had = new Set($$(".dev", el).map((x) => x.id)), t = document.createElement("div");
  t.innerHTML = dayHTML(v, v.story.days[idx(d)], 0, false); const fresh = t.firstElementChild; el.replaceWith(fresh); fresh.style.setProperty("--i", 0); fresh.style.animation = "none";
  $$(".dev", fresh).filter((x) => !had.has(x.id)).forEach((x, i) => { if (!calm()) x.animate([{ opacity: 0, transform: "translateY(-12px) scale(.98)" }, { opacity: 1, transform: "none" }], { duration: 320, delay: i * 26, easing: "cubic-bezier(.23,1,.32,1)", fill: "backwards" }); });
  $(".rep", $$(".dev", fresh).find((x) => !had.has(x.id)))?.focus({ preventScroll: true });
}

// ---- opening a report ----
// Columns glide from where they stood to where the change puts them.
function glide(change, duration) {
  const parts = () => $$(".board>:not(.slot)"), was = new Map(parts().map((c) => [c, c.getBoundingClientRect().left]));
  change();
  if (calm()) return [];
  const moving = [];
  for (const c of parts()) {
    c.getAnimations().filter((a) => a.id === "glide").forEach((a) => a.cancel());
    const r = c.getBoundingClientRect(), x = was.get(c), dx = x - r.left;
    if (Math.abs(dx) < 1 || Math.max(r.right, x + r.width) < 0 || Math.min(r.left, x) > innerWidth) continue;
    moving.push(c.animate([{ transform: `translateX(${dx}px)` }, { transform: "none" }], { id: "glide", duration, easing: "cubic-bezier(.23,1,.32,1)" }));
  }
  return moving;
}
// The reader that leaves fades where it stood, over the board, while the columns close up under it.
function fade(slot) {
  if (calm()) return slot.remove();
  const w = $(".boardwrap"), a = slot.getBoundingClientRect(), o = w.getBoundingClientRect();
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
    const old = $(".slot"), b = board(), col = $(`#d-${short}`).closest(".day");
    const slotIn = old?.previousElementSibling === col;
    const slot = slotIn ? old : Object.assign(document.createElement("div"), { className: "slot" });
    slot.innerHTML = readerHTML(dev, i, v.story.slug); $(".foot", slot).remove();
    if (!same || !slotIn) { const top = b.getBoundingClientRect().top + 8, tile = $(`#d-${short}`).getBoundingClientRect(), want = Math.max(0, Math.min(tile.top - top, Math.max(0, 104 - top) + 24)); slot.style.marginTop = `${want}px`; const at = tile.top - top - want + Math.min(60, tile.height / 2); slot.firstElementChild.style.setProperty("--from", `${Math.max(40, at)}px`); }
    if (!slotIn) {
      if (!old) v.x0 = { day: dev.day, left: b.scrollLeft };
      glide(() => {
        if (old) fade(old);
        col.after(slot); b.classList.add("drag");
        const wide = col.offsetWidth + slot.offsetWidth + 20; steering = performance.now() + 900; b.scrollLeft = col.offsetLeft - Math.max(b.clientWidth - wide, 64) / 2;
      }, 420);
      v.day = dev.day; setStrips(idx(dev.day)); arrows();
    } else slot.firstElementChild.style.animation = "none";
    const seat = slot.getBoundingClientRect().top; if (!slotIn && !old) v.y0 = scrollY; if (!same && seat > innerHeight * 0.42) scrollTo({ top: scrollY + seat - 112, behavior: calm() || !focus ? "instant" : "smooth" });
    if (focus) $(".one.open h3", slot).focus({ preventScroll: true });
    if (same && slotIn) $(".one.open", slot).scrollIntoView({ block: "nearest", behavior: calm() ? "instant" : "smooth" });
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
    // back to where the board stood; after a switch, to the start of the day last read. Both are places it snaps to.
    // Snapping waits for the glide to end: columns on the move widen the board, and it would snap to a place that is about to go.
    const moving = glide(() => {
      const b = board(), col = el.closest(".day"); fade(slot);
      b.scrollLeft = v.x0?.day === dev.day ? v.x0.left : col.offsetLeft - parseFloat(getComputedStyle(b).scrollPaddingInlineStart);
      steering = performance.now() + 500;
    }, 340);
    Promise.allSettled(moving.map((a) => a.finished)).then(() => { if (!$(".slot")) board()?.classList.remove("drag"); });
    if (v.y0 != null) { scrollTo({ top: v.y0, behavior: calm() ? "instant" : "smooth" }); v.y0 = null; }
    arrows();
  }
  mark(); back?.focus({ preventScroll: true });
  if (!calm()) { el.classList.remove("seen"); void el.offsetWidth; el.classList.add("seen"); setTimeout(() => el.classList.remove("seen"), 1200); }
}
export function leaveStory() { view?.strips.forEach((s) => s.destroy()); view = null; const sh = $("#sheet"); if (sh.open) sh.close(); }
