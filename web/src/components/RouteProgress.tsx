"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { navigationLink } from "@/lib/nav";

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
      if (!navigationLink(e)) return;
      clearTimeout(show);
      clearTimeout(hide);
      show = setTimeout(() => setShownOn(here), SHOW_AFTER_MS);
      hide = setTimeout(() => setShownOn(null), GIVE_UP_MS);
    };
    const cancel = () => {
      clearTimeout(show);
      clearTimeout(hide);
      setShownOn(null);
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", cancel);
    window.addEventListener("pagehide", cancel);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", cancel);
      window.removeEventListener("pagehide", cancel);
      cancel();
    };
  }, [here]);

  return shownOn === here ? <div aria-hidden className="p-route-progress" /> : null;
}
