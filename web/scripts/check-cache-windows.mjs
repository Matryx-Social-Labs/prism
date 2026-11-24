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
  // The landing: prerendered since the returning reader's redirect moved to middleware.ts.
  "/": 60,
  "/feed": 60,
  "/sector/politics": 60,
  "/trending": 120,
  "/about": 60,
  "/sources": 300,
  "/corrections": 300,
  "/sitemap.xml": 3600,
  // The state hubs and the archive index (audit 02, P1): ten minutes and an hour.
  "/state": 600,
  "/state/karnataka": 600,
  "/archive": 3600,
};

// Rendered per request by decision, so never cached. Entity pages were measured
// twice and caching costs more than it saves: 2026-09-27 (CHANGELOG 0.0.100.0),
// and 2026-11-24, when 19,409 renders in six hours hit 18,286 different pages and
// 47 were fetched again within five minutes — every cached page is a paid write.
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
