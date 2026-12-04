"use client";

// One page view per route change, and one arrival per tab per IST day. The
// tab's first arrival says where this visit came from (the referrer's host,
// never its path) or which Share button sent it (the `?s=` marker a shared link
// carries), plus the campaign word its link carried (`?ref=`, lib/attribution)
// and a founder link's code, whose tab then counts a 2nd story and the Plus page
// against it. The API counts a view as a reader's only when the same browser
// arrived that IST day, so a tab still open on a later day arrives again, as
// `s: "tab"` and nothing else — the link and campaign were counted on the day
// they were followed. `tab` marks an arrival that is not a new visit: a tab
// opened from our own pages, or one left open from an earlier day.
// /admin is never counted — the founders reading their own dashboard are not
// usage. Also, per tab: the 2nd and 5th story read (does a visit go past one story?), and any click on an
// element marked `data-cta` — the landing's buttons, which are server-rendered
// and cannot hold a handler (the API keeps only the words on its list).

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { pageKind, send } from "@/lib/analytics";
import { istToday } from "@/lib/archive";
import { campaignWord, isShareMarker, linkCode, linkGoal, rememberLink, withoutCampaign } from "@/lib/attribution";

// "share" when the visit arrived by a shared link, so its 2nd story also
// counts as `depth:2:share` (the share loop, 06 §2.2b); "1" otherwise.
const ARRIVED = "prism.arrived";
const ARRIVED_DAY = "prism.arrived.day"; // the IST day of the tab's last arrival
const DEPTH = "prism.depth";
const DEPTHS = new Set([2, 5]); // common/usage.DEPTHS

// The same day, kept for this page load only, when sessionStorage is blocked:
// a view without an arrival would be counted as automated, so the arrival is
// sent once per load rather than never.
let loadArrivedDay: string | null = null;

/** The tab's first arrival: where it came from, its campaign word and founder link. */
function firstArrival(params: URLSearchParams, s: string) {
  let ref = "";
  let own = false;
  try {
    const from = new URL(document.referrer);
    own = from.host === window.location.host;
    if (!own) ref = from.hostname;
  } catch {
    /* no referrer */
  }
  // Opened from our own pages: not a new visit, unless a real share marker says otherwise.
  send("arrival", "", { ref, s: own && !isShareMarker(s) ? "tab" : s });
  const campaign = campaignWord(params);
  if (campaign) send("campaign", campaign);
  const code = linkCode(params);
  if (code) {
    rememberLink(code);
    send("link", code);
  }
}

export function UsageBeacon() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;
    const params = new URLSearchParams(window.location.search);
    const s = params.get("s") ?? "";
    const today = istToday();
    let stored: string | null = null; // null: storage holds no arrival (or cannot be read)
    try {
      stored = sessionStorage.getItem(ARRIVED) ? (sessionStorage.getItem(ARRIVED_DAY) ?? "") : null;
    } catch {
      /* unreadable: this page load's own memory decides */
    }
    // Arrived today if either memory says so; otherwise what storage says, then
    // the page load's. Old Safari reads in private mode and throws on every
    // write, so storage alone would read "not arrived yet" on every page.
    const last = loadArrivedDay === today ? today : (stored ?? loadArrivedDay);
    try {
      if (last === null) sessionStorage.setItem(ARRIVED, isShareMarker(s) ? "share" : "1");
      if (last !== today) sessionStorage.setItem(ARRIVED_DAY, today);
    } catch {
      loadArrivedDay = today; // storage will not remember, so the page load does
    }
    if (last === null) firstArrival(params, s);
    else if (last !== today) send("arrival", "", { s: "tab" });
    // Counted (or not) above; either way the word leaves the address bar, so a
    // link copied from here does not credit the campaign twice.
    try {
      const clean = withoutCampaign(window.location.href);
      if (clean) window.history.replaceState(window.history.state, "", clean);
    } catch {
      /* history blocked: the address keeps its word, nothing else changes */
    }
    const kind = pageKind(pathname);
    send("view", kind);
    if (kind === "plus") linkGoal("plus");
    if (kind !== "story") return;
    try {
      const n = Number(sessionStorage.getItem(DEPTH) ?? 0) + 1;
      sessionStorage.setItem(DEPTH, String(n));
      if (DEPTHS.has(n)) send("depth", String(n));
      if (n === 2) linkGoal("read2");
      if (n === 2 && sessionStorage.getItem(ARRIVED) === "share") send("depth", "2:share");
    } catch {
      /* storage blocked: depth goes uncounted */
    }
  }, [pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const cta = e.target instanceof Element ? e.target.closest("[data-cta]")?.getAttribute("data-cta") : null;
      if (cta) send("cta", cta);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  return null;
}
