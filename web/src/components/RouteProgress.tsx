"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { withModifier } from "@/lib/nav";

// The App Router has no route events, so a tap on a link to another page is
// noticed here: a 2px line at the top if the next page is not up in 150 ms.
const SHOW_AFTER_MS = 150;
const GIVE_UP_MS = 10_000; // never stuck, whatever happened to the navigation

export function RouteProgress() {
  // useSearchParams in the root layout needs a Suspense boundary.
  return <Suspense fallback={null}><Line /></Suspense>;
}

function Line() {
  const here = `${usePathname()}?${useSearchParams().toString()}`;
  // The route the line was shown on: a route change hides it by no longer matching.
  const [shownOn, setShownOn] = useState<string | null>(null);

  useEffect(() => {
    let show: ReturnType<typeof setTimeout> | undefined;
    let hide: ReturnType<typeof setTimeout> | undefined;
    // Capture phase: Link calls preventDefault on its own click, so in bubble every link looks handled.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || withModifier(e)) return;
      // The target can be a text node or the document, which have no closest().
      const a = e.target instanceof Element ? e.target.closest("a") : null;
      // data-no-progress: a link whose tap may open something instead of navigating (EntityText's card).
      if (!a || a.target === "_blank" || a.hasAttribute("download") || a.hasAttribute("data-no-progress")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname + url.search === location.pathname + location.search) return;
      clearTimeout(show);
      clearTimeout(hide);
      show = setTimeout(() => setShownOn(here), SHOW_AFTER_MS);
      hide = setTimeout(() => setShownOn(null), GIVE_UP_MS);
    };
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      clearTimeout(show);
      clearTimeout(hide);
      // The route changed: without this the line would be back, and stuck, on a return to this route.
      setShownOn(null);
    };
  }, [here]);

  return shownOn === here ? <div aria-hidden className="p-route-progress" /> : null;
}
