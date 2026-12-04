// Did the reader arrive here from inside Prism? `document.referrer` cannot
// say (it is frozen at the document's first load, and a single-page app never
// reloads), so the layout notes the previous path on every client navigation.
// The story page's back bar reads it: a previous path means real `back()` —
// the list they left, at the place they left it — otherwise /feed.
const KEY = "prism.nav.prev.v1";

export function notePath(pathname: string): void {
  // A traversal nobody took (the list never became ready) ends with the page it landed on.
  if (traversedTo !== null && traversedTo !== here()) traversedTo = null;
  try {
    const cur = window.sessionStorage.getItem(`${KEY}:cur`);
    if (cur === pathname) return;
    if (cur) window.sessionStorage.setItem(KEY, cur);
    window.sessionStorage.setItem(`${KEY}:cur`, pathname);
  } catch {
    /* blocked storage: the back bar falls back to /feed */
  }
}

export function cameFromInside(): boolean {
  try {
    return !!window.sessionStorage.getItem(KEY) && window.history.length > 1;
  } catch {
    return false;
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
  window.addEventListener("popstate", () => {
    traversedTo = here();
  });
}

/** True once if the current URL was reached by back/forward; consumes the flag. */
export function takeTraversal(): boolean {
  const hit = traversedTo !== null && traversedTo === here();
  traversedTo = null;
  return hit;
}
