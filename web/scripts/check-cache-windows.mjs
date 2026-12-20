// Every cached route refreshes on the clock it declares (caching plan,
// 2026-09-27). Next 15 re-renders a route at its SHORTEST fetch `revalidate`,
// so a page's own setting can be silently undercut: both sitemaps declared an
// hour and fifteen minutes and re-rendered every minute, because they read the
// feed at the feed's 60 s. A route missing from the manifest is rendered on
// every request — /about was, as force-dynamic.
//
// Reads what `next build` wrote: .next/prerender-manifest.json.

import { readFileSync } from "node:fs";

const EXPECTED = {
  // The landing: prerendered since the returning reader's redirect moved to a redirects() rule in next.config.ts.
  "/": 60,
  "/feed": 60,
  "/sector/politics": 60,
  "/trending": 120,
  // An hour: its live example may be an hour old (ruled 2026-12-20, T-092); its record fetches carry the same clock.
  "/about": 3600,
  "/sources": 300,
  "/corrections": 300,
  "/sitemap.xml": 3600,
  // The state hubs and the archive index (audit 02, P1): ten minutes and an hour.
  "/state": 600,
  "/state/karnataka": 600,
  "/archive": 3600,
  // Prerendered at the monthly count's clock; the form reads its query in the browser (T-092: crawlers
  // and scrapers rendered it on every request, a tenth of the web's function runs).
  "/grievance": 300,
};

// Rendered per request by decision (the error message below gives the measurement).
const UNCACHED = ["/entity/[slug]"];

const { routes, dynamicRoutes } = JSON.parse(readFileSync(".next/prerender-manifest.json", "utf8"));
const wrong = Object.entries(EXPECTED).filter(([route, want]) => routes[route]?.initialRevalidateSeconds !== want);
for (const [route, want] of wrong) {
  const got = routes[route]?.initialRevalidateSeconds;
  console.error(`check-cache-windows: ${route} refreshes ${got ? `every ${got}s` : "on every request"}, expected every ${want}s`);
}
const cached = UNCACHED.filter((route) => route in routes || route in dynamicRoutes);
for (const route of cached) {
  console.error(
    `check-cache-windows: ${route} is cached, but caching it was measured twice to cost more than it saves ` +
      "(2026-09-27, CHANGELOG 0.0.100.0; 2026-11-24: 18,286 different pages in 19,409 renders, 47 repeats within 5 min). " +
      "Redo the measurement before adding generateStaticParams.",
  );
}
if (wrong.length || cached.length) process.exit(1);
console.log(`check-cache-windows: ${Object.keys(EXPECTED).length} routes on their declared clocks, ${UNCACHED.length} uncached by decision.`);
