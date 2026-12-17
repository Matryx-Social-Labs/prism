import type { Metadata } from "next";
import { social } from "@/lib/seo";
import { Landing } from "@/components/Landing";

// `/` is the landing for a first visitor and the chart for everyone else
// (founder decision D5 revised, 2026-09-16). "Everyone else" is anyone who has
// reached the chart once — FrontPage sets the cookie — so the pitch is read
// once and the product is what the domain opens to after that. The redirect
// is a routing rule in next.config.ts, not here: the landing is the page crawlers and first
// visitors hit, so it reads no cookie and no query, is prerendered and served
// from the CDN, and a returning reader is redirected before it (no flash of
// marketing; a crawler, with no cookie, always gets the landing).
// The one address a first crawl lands on had no canonical while every other
// route did (audit); the landing is `/`, the chart is `/feed`.
// The search title names the category (several products are called Prism);
// the share card keeps the promise, as the landing's H1 does.
const DESCRIPTION = "One page per Indian news story, from a public list of outlets in English and Indian languages: every report, who covered it, and who said what, word for word.";
export const metadata: Metadata = {
  title: { absolute: "Prism: India's verifiable news record" },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  ...social("Prism: Follow the story, not the headlines.", DESCRIPTION, "/"),
};

export default function Page() {
  return Landing();
}
