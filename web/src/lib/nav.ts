// A referrer or a tab-wide "last path" can belong to a different visit.
// Mark only entries reached by a client navigation in this document. Keep
// the router's state intact so Back and Forward still use the App Router.
let currentPath: string | undefined;
export function notePath(pathname: string): void {
  const previous = currentPath;
  currentPath = pathname;
  if (arrivedByTraversal() || !previous || previous === pathname) return;
  if (pathname.startsWith("/story/")) rememberEntry({ prismInternal: true });
  if (previous === "/trending" && pathname.startsWith("/trending/")) {
    rememberEntry({ prismStories: true });
  }
}

export function rememberEntry(fields: Record<string, unknown>) {
  try {
    history.replaceState({ ...history.state, ...fields }, "");
  } catch {
    // Sandboxed browsers and Safari rate limits must not block navigation.
  }
}

export function cameFromInside(): boolean {
  return history.length > 1 && history.state?.prismInternal === true;
}

// Next calls onNavigate only for a local, same-tab navigation. A shared
// arc still links to Stories, even if earlier tabs visited other lists.
export function backToStories(event: { preventDefault(): void }) {
  if (history.state?.prismStories && history.length > 1) {
    event.preventDefault();
    history.back();
  }
}

// Was this page reached by a history traversal (back/forward)? Only then may a
// list restore its scroll; a link, a typed URL or a reload start at the top.
// Holds the URL the traversal landed on, so a back that lands on a page with
// nothing to restore cannot carry over to the next link navigation. Seeded by a
// document loaded through back/forward (a cold back from a record page), then
// by every client-side popstate. Module scope: this file loads on every page
// (NavMemory in the root layout), so the listener is always registered.
const here = () => window.location.pathname + window.location.search;
let traversedTo: string | null = null;
if (typeof window !== "undefined") {
  const entry = window.performance?.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined;
  if (entry?.type === "back_forward") traversedTo = here();
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) traversedTo = here();
  });
  window.addEventListener("popstate", () => {
    traversedTo = here();
  });
}

/** True while the reader is on the URL a back/forward landed on. Leaving it
 *  (notePath) or changing the URL in place (a search term) ends the traversal. */
export function arrivedByTraversal(): boolean {
  if (traversedTo !== here()) traversedTo = null;
  return traversedTo !== null;
}

type Modifiers = { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean };

/** A modified click opens a tab or window, not a navigation in this one. */
export function withModifier(e: Modifiers): boolean {
  return e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;
}

/** Observe only ordinary local navigations. Leave clicks and history to Next. */
export function navigationLink(event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0 || withModifier(event)) return;
  const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
  if (!(link instanceof HTMLAnchorElement) || (link.target && link.target !== "_self") ||
      link.hasAttribute("download") || link.hasAttribute("data-no-progress")) return;
  if (link.origin === location.origin && link.pathname + link.search !== here()) return link;
}

/** A plain tap on the link to the page already shown: Next scrolls to the top only after the server round trip. */
export function topIfHere(e: Modifiers, pathname: string | null, href: string): void {
  if (pathname === href && !withModifier(e)) window.scrollTo(0, 0);
}

export const destinations = [
  { href: "/feed", label: "Today", icon: "today", routes: ["/feed", "/sector"] },
  { href: "/trending", label: "Stories", icon: "stories", routes: ["/trending"] },
  { href: "/search", label: "Search", icon: "search", routes: ["/search"] },
  { href: "/watchlist", label: "Following", icon: "following", routes: ["/watchlist", "/pulse"] },
  { href: "/you", label: "You", icon: "you", routes: ["/you", "/interests"] },
] as const;

export function readerDestination(pathname: string | null) {
  // Dated editions and individual arcs have their own Back bar.
  return destinations.find(({ routes }) => routes.some((route) =>
    pathname === route || (route !== "/feed" && route !== "/trending" && pathname?.startsWith(route + "/"))
  ));
}
