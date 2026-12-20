import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Public content is crawlable — by search engines and by the answer engines'
// CITING crawlers (OAI-SearchBot and ChatGPT-User, Claude-SearchBot and
// Claude-User, PerplexityBot), all under "*": being read and cited is the point
// of a record. The TRAINING crawlers are refused (founder decision 2026-09-22):
// they feed pretraining corpora, not answers, so blocking them forgoes no
// citation and no Search ranking — Google-Extended governs Gemini training, not
// Googlebot or AI Overviews — while Prism's own synthesis, the one thing here
// that is Prism's, stays out of the next foundation model's data. GPTBot and
// ClaudeBot joined the list 2026-09-29: OpenAI and Anthropic document both as
// their TRAINING crawlers (search and user fetches have their own agents), so
// the first list, which called them citing, broke the rule it was written for.
// A citing crawler stays in "*" rather than a named group: a named group
// replaces the "*" rules, and PRIVATE would have to be repeated in each. Exa is
// the one exception (below). User-specific pages are not crawlable (nothing to
// index, and they need auth anyway); internal search results and the
// labelling tool are not pages. "/label" (no trailing slash) covers the
// labeller workspace and every batch under it — "/label/" left the workspace
// itself crawlable. "/admin" is the founders' dashboard. "/card/" is a page's
// share card in Instagram's shapes, for the founders to download: an image a
// crawler has no use for, and each one is rendered on request (Vercel CPU).
// "/go/" stays open: a platform's link preview follows the short link to its
// page's card, and X's respects robots.txt. "/grievance?" closes the complaint
// form prefilled for one record (four per story) and leaves /grievance itself,
// the IT Rules page, open: Claude-SearchBot was rendering those forms as pages,
// 43% of all Vercel renders (2026-11-02).
const PRIVATE = ["/account", "/signin", "/auth/", "/onboarding", "/interests", "/watchlist", "/you", "/search", "/label", "/admin", "/plus/welcome", "/card/", "/grievance?"];
// Reflectionbot is an AI lab's crawler with no answer product that cites.
const TRAINING_CRAWLERS = ["Google-Extended", "CCBot", "Applebot-Extended", "Bytespider", "meta-externalagent", "GPTBot", "ClaudeBot", "Reflectionbot"];
// SEO tools' crawlers: they sell other sites' marketers a backlink index and never
// send a reader, and were 13% of Vercel renders on 2026-11-02.
const SEO_TOOL_CRAWLERS = ["AhrefsBot", "SERankingBacklinksBot"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      // "/you" folds account + interests + watchlist into one hub and renders the
      // signed-in email, so it belongs alongside its siblings here.
      { userAgent: "*", allow: "/", disallow: PRIVATE },
      ...[...TRAINING_CRAWLERS, ...SEO_TOOL_CRAWLERS].map((userAgent) => ({ userAgent, disallow: "/" })),
      // ExaSearchBot (Exa, an answer engine that cites) and ExaSearchBot-Images were 51% of
      // Vercel renders and 47% of origin bytes (request-log sample of 4,000 rows,
      // 2026-12-19/20): entity pages, quote pages, entity share images and story pages. A cited
      // answer lands on a story, so Exa keeps story and trending pages; entity stubs, quote
      // pages and share images are refused (T-092, 2026-12-20).
      // Images first: a matcher that takes the first group whose name is a substring would give it ExaSearchBot's.
      { userAgent: "ExaSearchBot-Images", disallow: "/" },
      { userAgent: "ExaSearchBot", allow: "/", disallow: [...PRIVATE, "/entity/", "/story/*/quote/"] },
    ],
    sitemap: [`${SITE_URL}/sitemap.xml`, `${SITE_URL}/news-sitemap.xml`, `${SITE_URL}/records-sitemap.xml`, `${SITE_URL}/entities-sitemap.xml`],
    host: SITE_URL,
  };
}
