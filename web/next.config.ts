import { readFileSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

import { RETURNING_COOKIE } from "./src/lib/returning";

// The Content-Security-Policy, REPORT-ONLY first (audit H4): a wrong allowance
// breaks sign-in or checkout silently, so it reports to the API for a while
// before anything is enforced. Every origin here is one the browser really
// loads: Google's sign-in script and frame, Razorpay's checkout script, frames
// and calls, publishers' photographs and podcast audio (any https host), and
// our API. Next.js inlines its RSC payload, so script-src keeps 'unsafe-inline'
// until nonces are wired; the report still catches any unexpected host.
const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
// Browser error reports (lib/reportError) go to the DSN's host; the report-only
// CSP would otherwise log every one of them as a violation.
const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN ?? "";
const SENTRY = SENTRY_DSN ? ` ${new URL(SENTRY_DSN).origin}` : "";
export const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://accounts.google.com https://checkout.razorpay.com",
  "style-src 'self' 'unsafe-inline' https://accounts.google.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' https:",
  "font-src 'self' data:",
  `connect-src 'self' ${API} https://accounts.google.com https://api.razorpay.com https://lumberjack.razorpay.com${SENTRY}`,
  "frame-src https://accounts.google.com https://api.razorpay.com https://checkout.razorpay.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  // `next dev` evaluates code (React refresh) and would report every page load;
  // a dev server pointed at the production API must not fill its report log.
  ...(process.env.NODE_ENV === "development" ? [] : [`report-uri ${API}/api/v1/csp-report`]),
].join("; ");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  env: {
    // The release every error report carries: the repo's VERSION file.
    NEXT_PUBLIC_RELEASE: readFileSync(path.join(__dirname, "..", "VERSION"), "utf8").trim(),
    // Always defined, so an unset DSN inlines as "" and the SDK import in
    // lib/reportError is dead code: no Sentry chunk is built.
    NEXT_PUBLIC_SENTRY_DSN: SENTRY_DSN,
  },
  // Takumi's renderer (share cards, lib/cards) is a native addon: Node loads it, the bundler cannot.
  // @sentry/node (instrumentation.ts) patches Node's module loader, so Node loads it too.
  serverExternalPackages: ["@takumi-rs/core", "@sentry/node"],
  // npm workspaces (root package.json): packages/* ship TypeScript source, so
  // Next compiles them, and file tracing starts at the repo root, where the one
  // lockfile and the hoisted node_modules live.
  transpilePackages: ["@prism/api-client", "@prism/core", "@prism/icons", "@prism/tokens"],
  outputFileTracingRoot: path.join(__dirname, ".."),
  // Metadata is never streamed: every user agent gets title, canonical and
  // robots in <head>, where Google accepts a canonical at all. A route-level
  // loading.tsx streamed them into <body> for Googlebot and every answer
  // engine on /story and /trending, and flushed a 200 before notFound()
  // (audit 2026-09-29) — both routes dropped theirs; this keeps it so.
  htmlLimitedBots: /.*/,
  images: {
    // Thumbnails come from arbitrary news CDNs discovered at ingest time. Vercel's
    // server-side optimizer gets blocked by those CDNs (datacenter IP / hotlink
    // protection) and 404s every thumbnail — so serve them directly from the
    // browser (which the CDNs allow: real UA + referer). onError hides the few that
    // still fail. Trade-off: no server resize, but 92–120px news JPGs are small.
    unoptimized: true,
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
  // `/` is the landing for a first visitor and the chart for everyone else
  // (founder decision D5 revised). The rule lives in routing so the landing
  // stays prerendered and served from the CDN with no function in the way
  // (T-055-e: as middleware it was a cold function start on most requests).
  // Every query word goes on to /feed: UsageBeacon reads the first value of a
  // word and /feed reads none on the server. `permanent: false` is a 307.
  async redirects() {
    return [{ source: "/", has: [{ type: "cookie", key: RETURNING_COOKIE }], destination: "/feed", permanent: false }];
  },
  async headers() {
    return [
      {
        // Every page. No framing (the account page's cancel and refund are one
        // click each — an overlay on a framed page would be a clickjack), no MIME
        // sniffing, a year of HSTS, and the browser features the site never uses
        // switched off, and the CSP in report-only mode (above).
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self)" },
          { key: "Content-Security-Policy-Report-Only", value: CSP },
        ],
      },
      {
        // Defence in depth for the labelling surface. The credential is already
        // kept out of the URL and sent in a header, so there is nothing in the
        // address bar worth leaking — but a labelling link gets pasted into chat
        // apps and opened beside other tabs, and `no-referrer` means the batch key
        // is not announced to any third party the page happens to reach.
        source: "/label/:path*",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
    ];
  },
};

export default nextConfig;
