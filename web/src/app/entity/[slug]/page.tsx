import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ChartRow } from "@/components/ChartRow";
import { EntityQuotes } from "@/components/reading/EntityQuotes";
import { MetaLine, PageTitle, ReadingColumns } from "@/components/reading/parts";
import { SectionHead } from "@/components/SectionHead";
import { ArrowLeft, ArrowRight } from "@/components/icons";
import { BackBar, EmptyState } from "@/components/ui";
import { fetchEntity, type EntityPage as EntityPayload } from "@/lib/api";
import { SCHEMA_KIND } from "@/lib/entities";
import { stateBySlug } from "@/lib/regions";
import { breadcrumbLd, entityLd, jsonLd, quotationsLd, robotsUnless, social } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

// An actor and every record it appears in. The cast of a record was already
// extracted and folded to one identity; until now those names linked at
// `/search`, which is noindex, so the most-linked anchors on the site pointed
// nowhere an engine would keep (audit H29).
//
// A page exists for every actor a chip names — a link that 404s is worse than a
// thin page — but only one in four or more records asks to be indexed. The
// floor is the API's (`INDEXABLE_MIN_RECORDS`) and arrives as `indexable`.
//
// Rendered per request by decision: no route `revalidate`, no generateStaticParams.
// scripts/check-cache-windows.mjs says why, and fails the build if that changes.

// null only for a page that does not exist (or a malformed cursor); an outage throws (a 5xx, not a 404).
const load = (slug: string, before?: string): Promise<EntityPayload | null> => fetchEntity(slug, before);

type Params = { params: Promise<{ slug: string }>; searchParams?: Promise<{ page?: string | string[]; before?: string | string[] }> };

/**
 * Older records are read by the API's cursor (`?before=`, T-032-b). The offset
 * pages they replaced (`?page=N`, indexed until 2026-12) 308 to the first page
 * before anything is fetched; a cursor cannot say which page N was.
 */
const cursorOf = async (slug: string, searchParams: Params["searchParams"]): Promise<string | undefined> => {
  const q = await searchParams;
  if (q?.page !== undefined) permanentRedirect(entityPath(slug));
  if (Array.isArray(q?.before)) notFound(); // a repeated ?before= names no one page
  return q?.before || undefined;
};
/** Encoded once: a slug can be in an Indian script and Node refuses a raw non-ASCII Location,
 *  but Next 15 hands the segment over already percent-encoded. The URL parser encodes the
 *  raw characters and leaves an existing %XX alone. */
const entityPath = (slug: string) => new URL(`/entity/${slug}`, SITE_URL).pathname;
const olderHref = (slug: string, cursor: string) => `${entityPath(slug)}?before=${encodeURIComponent(cursor)}`;

/**
 * A state's own name has one page, its hub: /entity/karnataka and
 * /state/karnataka competed for "Karnataka news" (audit 02, P1-1), so the
 * actor address 308s there before anything is fetched, and the entities
 * sitemap leaves it out (api/routes/entity.sitemap_entities).
 */
function deferToStateHub(slug: string): void {
  const hub = stateBySlug(slug);
  if (hub) permanentRedirect(`/state/${hub.slug}`);
}

export async function generateMetadata({ params, searchParams }: Params): Promise<Metadata> {
  const { slug } = await params;
  deferToStateHub(slug);
  const before = await cursorOf(slug, searchParams);
  const page = await load(slug, before);
  if (!page) return { title: "Not found", robots: { index: false, follow: true } };
  const { entity, record_count, indexable } = page;
  const said = (page.quotes?.length ?? 0) >= SAID_IN_TITLE;
  const base = said ? `${entity.name} — what was said, and every record` : `${entity.name} — every record`;
  const title = before ? `${base}, older records` : base;
  const description = said
    ? saidDescription(entity.name, page.quote_count ?? 0, page.reported_count ?? 0, page.quoted_records ?? 0)
    : `Every Prism record naming ${entity.name}: ${record_count} ${record_count === 1 ? "story" : "stories"} from monitored Indian outlets, each with its reports, what changed and who said what.`;
  return {
    title,
    description,
    // Canonical on the first page (T-032-b default; a self canonical is the alternative — it also changes the social URL below).
    alternates: { canonical: entityPath(entity.slug) },
    ...social(title, description, entityPath(entity.slug)),
    // A stub, or a page of older records, still resolves for the reader and still
    // passes its links on; it simply does not ask for the crawl budget the records need.
    ...robotsUnless(indexable && !before),
  };
}

/** From this many shown quotes the title and description lead with what was said (P0-3). */
const SAID_IN_TITLE = 3;

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The meta description once the page carries quotes: quotes and reported speech counted apart, as the page prints them. */
function saidDescription(name: string, quotes: number, reported: number, records: number): string {
  const where = `in ${count(records, "Prism record", "Prism records")}, with every outlet that reported them.`;
  if (quotes === 0) return `${count(reported, "statement", "statements")} by ${name} as the articles report them, checked against the article, ${where}`;
  const said = `${count(quotes, "quote", "quotes")} from ${name}, word for word`;
  return reported
    ? `${said}, and ${count(reported, "reported statement", "reported statements")}, all checked against the article, ${where}`
    : `${said} and checked against the article, ${where}`;
}

export default async function EntityHubPage({ params, searchParams }: Params) {
  const { slug } = await params;
  deferToStateHub(slug);
  const before = await cursorOf(slug, searchParams);
  const page = await load(slug, before);
  if (!page || (before && page.records.length === 0)) notFound();
  const { entity, record_count, records } = page;
  const url = `${SITE_URL}/entity/${entity.slug}`;
  const kind = SCHEMA_KIND[entity.schema_type];
  const stories = `${record_count} ${record_count === 1 ? "story" : "stories"}`;
  const quoteCount = page.quote_count ?? 0;
  const reportedCount = page.reported_count ?? 0;
  const quotesLd = quotationsLd(page.quotes ?? [], url);

  // Claude Design · ReadingB Entity. The role, the quote count and the quotes
  // (a section here, not the design's tab) come from the API; what the design
  // also draws and the API does not carry is left out, never estimated:
  // "Named alongside", stories per day, and Follow (the watchlist follows
  // tickers and sectors only).
  return (
    <>
      {/* The CollectionPage's url is the first page's: a page of older records lists nothing under it. */}
      {!before && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(entityLd(entity, url, record_count, records, quotesLd)) }} />}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd([{ name: "Prism", url: `${SITE_URL}/` }, { name: entity.name, url }])) }} />
      <div className="contents lg:hidden">
        <BackBar label="Today" href="/feed" />
      </div>
      <ReadingColumns
        main={
          <>
            <header className="grid gap-2.5">
              {kind && <p className="p-eyebrow">{kind}</p>}
              <PageTitle>{entity.name}</PageTitle>
              {/* Who they are, as the articles put it — never a title we supplied. */}
              {page.role && <p style={{ font: "var(--t-body-s)", color: "var(--ink-2)" }}>As the reports put it: {page.role}</p>}
              <MetaLine items={[quoteCount > 0 && count(quoteCount, "quote", "quotes"), reportedCount > 0 && `${reportedCount} reported`, stories]} />
              {entity.aliases.length > 0 && (
                <p style={{ font: "400 13px/1.5 var(--font-read)", color: "var(--ink-3)" }}>Also written {entity.aliases.slice(0, 4).join(" · ")}</p>
              )}
            </header>
            <section aria-labelledby="entity-stories" className="grid grid-cols-[minmax(0,1fr)] gap-3">
              <SectionHead
                id="entity-stories"
                title="Stories"
                count={record_count}
                sub={before ? "older stories · newest first" : records.length < record_count ? `newest first · the latest ${records.length}` : records.length > 1 ? "newest first" : undefined}
              />
              {records.length === 0 ? (
                <EmptyState title={`No story names ${entity.name} yet`}>A story joins this page when a report on it names {entity.name}.</EmptyState>
              ) : (
                <ol className="p-print grid grid-cols-[minmax(0,1fr)] gap-3">
                  {records.map((item) => (
                    <ChartRow key={item.id} item={item} />
                  ))}
                </ol>
              )}
              {(before || page.next_before) && (
                <nav aria-label="More stories" className="flex flex-wrap justify-between gap-3 pt-2">
                  {before ? (
                    <Link href={entityPath(entity.slug)} className="p-link inline-flex min-h-11 items-center gap-1">
                      <ArrowLeft size={14} /> Newest stories
                    </Link>
                  ) : (
                    <span />
                  )}
                  {page.next_before && (
                    <Link href={olderHref(entity.slug, page.next_before)} className="p-link inline-flex min-h-11 items-center gap-1">
                      Older stories <ArrowRight size={14} />
                    </Link>
                  )}
                </nav>
              )}
            </section>
            {/* The quotes are read from the newest records: page one only, never repeated. */}
            {!before && <EntityQuotes page={page} />}
          </>
        }
      />
    </>
  );
}
