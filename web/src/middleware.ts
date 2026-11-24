import { NextResponse, type NextRequest } from "next/server";

import { RETURNING_COOKIE } from "@/lib/returning";

// `/` is the landing for a first visitor and the chart for everyone else
// (founder decision D5 revised, 2026-09-16); see app/page.tsx. The redirect
// lives here rather than in the page because the landing is the page crawlers
// and first visitors hit: with no cookie or query read inside it, it is
// prerendered and served from the CDN, and a returning reader is sent on before
// the request reaches it. Only `/` runs this.
export const config = { matcher: "/" };

/** The words a link to `/` carried that say where it came from; they go on to
 *  /feed with a returning reader, or the visit loses its link (UsageBeacon).
 *  A word given twice is dropped, as it was when the page read it. */
function carried(params: URLSearchParams): URLSearchParams {
  return new URLSearchParams(
    [...params].filter(([k]) => (k === "ref" || k === "s" || k.startsWith("utm_")) && params.getAll(k).length === 1),
  );
}

export function middleware(request: NextRequest) {
  if (!request.cookies.has(RETURNING_COOKIE)) return NextResponse.next();
  const to = request.nextUrl.clone();
  to.pathname = "/feed";
  to.search = carried(request.nextUrl.searchParams).toString();
  return NextResponse.redirect(to); // 307, as redirect() in the page was
}
