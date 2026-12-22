// Routes, the bar, and every click. #/ list, #/following, #/s/<story>, #/s/<story>/<development>/<report>
import { $, $$, ICON, LANGS, LIST, state, esc, num, setLang, toggleFollow, loadStory, calm, phone, say } from "./core.js";
import { renderList, refilter } from "./list.js";
import * as S from "./story.js";

const bar = $("#bar"), root = document.documentElement;
const parse = () => { const p = location.hash.replace(/^#\/?/, "").split("/"); return p[0] === "s" ? { page: "story", slug: p[1], dev: p[2], i: +(p[3] ?? 0) } : { page: p[0] === "following" ? "following" : "list" }; };
let here = { page: null }, depthIn = 0;

// ---------- the bar ----------
const mark = `<a class="mark" href="#/" aria-label="readPrism.news, all stories"><span>read</span><b>Prism</b><span>.news</span></a>`;
const themeBtn = () => { const d = root.dataset.theme === "dark"; return `<button class="tool" data-act="theme" aria-label="Switch to the ${d ? "light" : "dark"} theme">${d ? ICON.sun : ICON.moon}</button>`; };
const langBtn = () => `<button class="tool" data-act="lang" aria-haspopup="menu" aria-expanded="false" aria-label="Headlines in ${state.lang ? LANGS[state.lang][1] : "English"}. Change language"><span lang="${state.lang || "en"}">${phone() ? (state.lang && state.lang !== "en" ? LANGS[state.lang][0].slice(0, 1) : "A") : LANGS[state.lang || "en"][0]}</span>${phone() ? "" : ICON.down.replace("<svg", '<svg style="width:16px;height:16px"')}</button>`;
const followBtn = (slug) => { const on = state.follows.has(slug); return `<button class="btn follow" data-act="follow" aria-pressed="${on}">${ICON.follow}<span>${on ? "Following" : "Follow"}</span></button>`; };
const find = () => `<label class="find">${ICON.search}<span class="vh">Search stories</span><input type="search" placeholder="Search stories" value="${esc(state.q)}" enterkeyhint="search" autocomplete="off"></label>`;
function drawBar(searching = false) {
  const p = here.page, story = p === "story" && S.view?.story, n = state.follows.size;
  const tab = (href, icon, label, on, count) => `<a class="tab" href="${href}" ${on ? 'aria-current="page"' : ""}>${icon}${label}${count ? ` <span class="n">${count}</span>` : ""}</a>`;
  bar.innerHTML = `<div class="bar-d float">${story ? `<div class="crumb">${mark}<a class="tool back" href="#/" data-act="back">${ICON.back} Stories</a><strong>${esc(story.label)}</strong></div>${story.news.length > 3 ? `<div class="mini"><div class="strip" data-k="${story.latest.facet}"></div></div>` : "<span></span>"}` : `${mark}<nav class="tabs" aria-label="Main">${tab("#/", "", "Stories", p === "list")}${tab("#/following", "", "Following", p === "following", n)}</nav>`}
      <div class="tools">${story ? "" : find()}${langBtn()}${themeBtn()}</div></div>
    <div class="bar-t">${mark}${themeBtn()}</div>
    <div class="bar-b float">${story ? `<a class="tool back" href="#/" data-act="back" aria-label="Back to stories">${ICON.back}</a><div class="swap${story.news.length > 3 ? " two" : ""}"><div class="pre">${followBtn(story.slug)}<button class="btn icon-btn" data-act="copy" aria-label="Copy the link to this story">${ICON.link}</button></div>${story.news.length > 3 ? `<div class="mini"><span class="when"></span><div class="strip" data-k="${story.latest.facet}"></div></div>` : ""}</div><button class="tool up" data-act="top" aria-label="Go to the latest day">${ICON.latest}</button>`
      : searching ? `${find()}<button class="tool" style="flex:none;width:52px" data-act="unsearch" aria-label="Close search">${ICON.close}</button>`
        : `${tab("#/", ICON.stories, "Stories", p === "list")}${tab("#/following", ICON.following, n ? `Following ${n}` : "Following", p === "following")}<button class="tool" data-act="lang" aria-haspopup="menu" aria-expanded="false"><span style="height:22px;font-size:19px;font-weight:700;line-height:22px" lang="${state.lang || "en"}">${{ "": "A", en: "A", hi: "अ", mr: "अ", ta: "அ", te: "అ", ml: "അ", kn: "ಅ", bn: "অ", as: "অ", gu: "અ", pa: "ੳ", or: "ଅ", ur: "ا" }[state.lang]}</span>Language</button><button class="tool" data-act="search">${ICON.search}Search</button>`}</div>`;
  if (story && story.news.length > 3) { const host = $(phone() ? ".bar-b .strip" : ".bar-d .strip"); S.addStrip(host, { compact: true, whenEl: $(".bar-b .when") }); }
}
const onScroll = () => { const h = $(".stripbox") ?? $(".hero"); root.classList.toggle("scrolled", !!h && here.page === "story" && h.getBoundingClientRect().bottom < 96); };
addEventListener("scroll", onScroll, { passive: true });

// ---------- routes ----------
const paint = (fn, slab) => {
  if (calm() && !document.startViewTransition || !document.startViewTransition || !here.page) return fn();
  if (slab) slab.style.viewTransitionName = "slab";
  const vt = document.startViewTransition(() => { if (slab) slab.style.viewTransitionName = ""; fn(); });
  vt.ready.catch(() => {}); return vt.finished.catch(() => {});
};
async function route() {
  const to = parse(), was = here;
  if (to.page === "story") {
    if (was.page === "story" && was.slug === to.slug) { here = to; if (to.dev) S.openReport(to.dev, to.i); else S.closeReport(); return; }
    const t = $(`.tile[data-slug="${CSS.escape(to.slug)}"]`); t?.setAttribute("aria-busy", "true"); t?.classList.add("down");
    let story; try { story = await loadStory(to.slug); } catch (e) { console.error(e); }
    t?.classList.remove("down");
    if (!story) { failed(); return; }
    if (was.page && was.page !== "story") { state.listY = scrollY; state.from = was.page; }
    const go = () => { here = to; $("#main").replaceChildren(); S.renderStory(story); scrollTo(0, 0); drawBar(); document.title = `${story.label} · readPrism.news`; onScroll(); };
    await paint(go, t);
    if (to.dev) S.openReport(to.dev, to.i); else if (was.page) $("#main").focus({ preventScroll: true });
    return;
  }
  const back = was.page === "story", slug = was.slug;
  const go = () => {
    S.leaveStory(); here = to; renderList(to.page === "following", !was.page); drawBar(); document.title = `readPrism.news · ${to.page === "following" ? "Following" : "Stories"}`; onScroll();
    scrollTo(0, back ? state.listY : 0);
    if (back) { const t = $(`.tile[data-slug="${CSS.escape(slug)}"]`); if (t) { t.style.viewTransitionName = "slab"; t.focus({ preventScroll: true }); } }
  };
  const done = () => { const t = back && $(`.tile[data-slug="${CSS.escape(slug)}"]`); if (t) t.style.viewTransitionName = ""; };
  await paint(go); done();
}
function failed() { $("#main").innerHTML = `<div class="wrap" style="padding-top:120px"><div class="none slab" data-k="event" data-d="1"><h2>That story did not load</h2><p>Check the connection and try again.</p><div class="acts"><button class="btn btn-solid" data-act="retry">Try again</button><button class="btn btn-glass" data-act="home">See all stories</button></div></div></div>`; here = { page: "error" }; drawBar(); }
addEventListener("hashchange", () => { depthIn++; route(); });

// ---------- actions ----------
const menu = $("#menu"); menu.className = "float";
function langMenu(btn) {
  const c = {}; for (const s of LIST) for (const l in s.langs) c[l] = (c[l] || 0) + 1;
  menu.innerHTML = `<p>Lead every story with the newest headline in your language, as its outlet wrote it.</p><div role="menu">${Object.keys(LANGS).filter((l) => c[l]).sort((a, b) => (a === "en" ? -1 : b === "en" ? 1 : c[b] - c[a])).map((l) => `<button role="menuitemradio" aria-checked="${(state.lang || "en") === l}" data-lang="${l}"><span lang="${l}">${LANGS[l][0]}</span><small>${l === "en" ? "" : `${LANGS[l][1]}, `}${c[l]} stories</small></button>`).join("")}</div>`;
  menu.showPopover();
  if (!phone()) { const r = btn.getBoundingClientRect(); menu.style.top = `${r.bottom + 12}px`; menu.style.left = `${Math.min(innerWidth - menu.offsetWidth - 24, r.right - menu.offsetWidth)}px`; menu.style.bottom = "auto"; }
  btn.setAttribute("aria-expanded", "true"); $("[aria-checked=true]", menu)?.focus();
}
menu.addEventListener("toggle", (e) => { if (e.newState === "closed") $$("[data-act=lang]").forEach((b) => b.setAttribute("aria-expanded", "false")); });
menu.addEventListener("keydown", (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const b = $$("button", menu); b[(b.indexOf(document.activeElement) + d + b.length) % b.length].focus(); });

const back = () => { if (depthIn > 0 && history.length > 1) history.back(); else location.hash = "#/"; };
const following = () => here.page === "following";
async function copy(btn) {
  const url = here.page === "story" ? `https://readprism.news/trending/${here.slug}` : location.href;
  let ok = true; try { await navigator.clipboard.writeText(url); } catch { ok = false; }
  const was = btn.innerHTML; btn.innerHTML = ok ? ICON.follow.replace('class="plus"', 'class="plus" style="opacity:0"').replace('class="tick"', 'class="tick" style="stroke-dashoffset:0"') : ICON.close; say(ok ? "Link copied" : "The link could not be copied"); setTimeout(() => { btn.innerHTML = was; }, 1300);
}
const ACT = {
  theme() { root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark"; try { localStorage.setItem("b.theme", root.dataset.theme); } catch { /* lasts for this visit */ } $$("[data-act=theme]").forEach((b) => (b.outerHTML = themeBtn())); S.view?.strips.forEach((s) => s.recolor()); say(`${root.dataset.theme} theme`); },
  lang: (b) => langMenu(b),
  search() { drawBar(true); $(".bar-b input").focus(); }, unsearch() { state.q = ""; drawBar(); refilter(following(), { drain: false }); },
  clear() { state.q = ""; state.kind = null; drawBar(); refilter(following()); }, home() { state.q = ""; state.kind = null; location.hash = "#/"; if (here.page === "list") refilter(false); }, retry: () => route(),
  follow() { const on = toggleFollow(S.view.story.slug); $$(".follow").forEach((b) => { b.setAttribute("aria-pressed", on); $("span", b).textContent = on ? "Following" : "Follow"; }); say(on ? "You follow this story" : "You no longer follow this story"); },
  copy, close: () => back(), day: (b) => S.openDay(b.dataset.day), older: () => S.step(-1), newer: () => S.step(1),
  top() { scrollTo({ top: 0, behavior: calm() ? "instant" : "smooth" }); },
};
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act],[data-kind],[data-lang],[data-step],[data-goto],.one>button,.rep,.dev .more"); if (!el) return;
  if (el.dataset.act === "back") { if (state.from && !here.dev) { e.preventDefault(); location.hash = state.from === "following" ? "#/following" : "#/"; } return; }
  if (el.dataset.act) return ACT[el.dataset.act]?.(el);
  if (el.dataset.kind) { if (S.view) return S.setKind(el.dataset.kind); state.kind = state.kind === el.dataset.kind ? null : el.dataset.kind; return refilter(following()); }
  if (el.dataset.lang) { setLang(el.dataset.lang === "en" ? "" : el.dataset.lang); menu.hidePopover(); if (here.page === "story") { const y = scrollY, s = S.view.story, d = here; S.renderStory(s); drawBar(); scrollTo(0, y); if (d.dev) S.openReport(d.dev, d.i, false); } else { drawBar(); refilter(following()); } $$("[data-act=lang]").find((b) => b.checkVisibility())?.focus({ preventScroll: true }); say(`Headlines in ${LANGS[el.dataset.lang][1]}`); return; }
  // moving between the reports of one development replaces the address, so Back still returns to the timeline
  const swap = (i) => { e.preventDefault(); const p = here.dev ?? S.view.dev.short; history.replaceState(null, "", `#/s/${here.slug}/${p}/${i}`); here = parse(); S.openReport(p, i); };
  if (el.dataset.goto) return swap(+el.dataset.goto);
  if (el.dataset.step) return swap(here.i + +el.dataset.step);
  if (el.matches(".one>button")) return swap(+el.dataset.i);
  if (here.dev && el.dataset.dev) { e.preventDefault(); if (el.dataset.dev === here.dev && el.dataset.i === String(here.i)) return back(); const [, , sl, dv, i] = el.getAttribute("href").split("/"); history.replaceState(null, "", el.getAttribute("href")); here = parse(); S.openReport(dv, +i); }
});
let typing; document.addEventListener("input", (e) => { if (!e.target.matches(".find input")) return; state.q = e.target.value; clearTimeout(typing); typing = setTimeout(() => refilter(following(), { drain: false }), 90); });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && here.dev && !$("#sheet").open && !menu.matches(":popover-open")) back();
  if (e.key === "/" && !e.target.matches("input") && here.page !== "story") { e.preventDefault(); (phone() ? ACT.search() : $(".bar-d input").focus()); }
  if (here.dev && ["j", "k"].includes(e.key) && !e.target.matches("input")) $(`[data-step="${e.key === "j" ? 1 : -1}"]:not([disabled])`)?.click();
});

// the light follows a mouse: one listener, one rim at a time
if (matchMedia("(hover:hover) and (pointer:fine)").matches) document.addEventListener("pointermove", (e) => { const s = e.target.closest?.(".lift.slab,.dev"); if (!s) return; const r = s.getBoundingClientRect(); s.style.setProperty("--mx", `${e.clientX - r.left}px`); s.style.setProperty("--my", `${e.clientY - r.top}px`); }, { passive: true });

// ---------- the sheet follows the finger ----------
const sheet = $("#sheet");
sheet.addEventListener("cancel", (e) => { e.preventDefault(); back(); });
sheet.addEventListener("click", (e) => { if (e.target === sheet) back(); });
// From the handle at once; from the text only when it is already at its top and the finger goes down.
const pull = { y0: 0, y: 0, v: 0, t: 0, last: 0, on: false };
// A sheet caught on its way up is held where it is.
const pullStart = (y, t) => { const live = new DOMMatrix(getComputedStyle(sheet).transform).m42; Object.assign(pull, { y0: y - live, y: live, v: 0, t, last: y, on: true }); };
function pullTo(y, t) { pull.y = y - pull.y0; if (pull.y < 0) pull.y = -((-pull.y) ** 0.72); pull.v = 0.6 * ((y - pull.last) / Math.max(1, t - pull.t)) + 0.4 * pull.v; pull.t = t; pull.last = y; sheet.classList.add("dragging"); sheet.style.setProperty("--dy", `${pull.y}px`); sheet.style.setProperty("--pull", Math.max(0, pull.y / sheet.offsetHeight).toFixed(3)); }
function pullEnd(t) {
  if (!pull.on) return; pull.on = false; sheet.classList.remove("dragging");
  const v = t - pull.t > 80 ? 0 : pull.v; // a finger that stopped before it lifted throws nothing
  if (v > -0.1 && (pull.y > sheet.offsetHeight * 0.28 || (v > 0.45 && pull.y > 20))) { sheet.style.setProperty("--out", `${Math.round(Math.max(160, Math.min(380, (sheet.offsetHeight - pull.y) / Math.max(v, 1.6))))}ms`); back(); } else { sheet.style.setProperty("--dy", "0px"); sheet.style.setProperty("--pull", 0); }
}
sheet.addEventListener("pointerdown", (e) => {
  if (e.button || !e.target.closest(".grab") || e.target.closest("button")) return;
  const held = new AbortController(), o = { signal: held.signal }, end = (ev) => { held.abort(); pullEnd(ev.timeStamp); };
  sheet.setPointerCapture(e.pointerId); pullStart(e.clientY, e.timeStamp);
  sheet.addEventListener("pointermove", (ev) => pullTo(ev.clientY, ev.timeStamp), o); sheet.addEventListener("pointerup", end, o); sheet.addEventListener("pointercancel", end, o);
});
let touch0 = null;
sheet.addEventListener("touchstart", (e) => { const s = e.target.closest(".scroll"); touch0 = s && e.touches.length === 1 && s.scrollTop <= 0 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
sheet.addEventListener("touchmove", (e) => {
  if (!touch0) return; const { clientX: x, clientY: y } = e.touches[0];
  if (!pull.on) { const dy = y - touch0[1]; if (dy < -4 || Math.abs(x - touch0[0]) > Math.abs(dy) + 4) { touch0 = null; return; } if (dy < 6) return; pullStart(y, e.timeStamp); }
  if (e.cancelable) e.preventDefault(); pullTo(y, e.timeStamp);
}, { passive: false });
for (const t of ["touchend", "touchcancel"]) sheet.addEventListener(t, (e) => { if (touch0) { touch0 = null; pullEnd(e.timeStamp); } });

let wasPhone = phone(); addEventListener("resize", () => { if (phone() === wasPhone) return; wasPhone = phone(); if (S.view) { const d = here; if ($("#sheet").open) $("#sheet").close(); S.renderStory(S.view.story); drawBar(); if (d.dev) S.openReport(d.dev, d.i, false); } else drawBar(); });
history.scrollRestoration = "manual";
route();
