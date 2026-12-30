import type { ReactElement } from "react";
import { ImageResponse as SatoriResponse } from "next/og";
import { ImageResponse } from "takumi-js/response";

import { EVENT_ID, fetchArchiveDay, fetchEntity, fetchEvent, fetchSources, fetchStateHub, fetchTrendingStory } from "@/lib/api";
import { verifiedMembers } from "@/lib/arc";
import { shortDate } from "@/lib/dateline";
import { dayRevalidate, istToday, longDay, parseDay } from "@/lib/archive";
import { monitoredText } from "@/lib/coverage";
import { SCHEMA_KIND } from "@/lib/entities";
import { headlineByline } from "@/lib/headline";
import { LANG_NATIVE, langName, languageList } from "@/lib/languages";
import {
  CARD_TEXT, type CardFormat, CollectionCard, type Figure, FORMATS, QuoteCard, SITE_HEADLINE, SITE_LINE, SiteCard,
  StoryCard, stamp, tally,
} from "@/lib/ogCard";
import { type OgFont, URDU_FAMILIES, ogFonts } from "@/lib/ogFonts";
import { findRecordQuote } from "@/lib/quotes";
import { stateBySlug } from "@/lib/regions";
import { sectorGroup } from "@/lib/sectors";
import { indexSources, reportEvidence } from "@/lib/sources";

// Every share card, built once for any shape: the link preview (each route's
// opengraph-image) and Instagram's post and Story (/card/<format>/<path>, for
// the founders' Marketing page). A builder returns the card and the words it
// draws (for the font subset), or null when its page cannot be read, and then
// the brand card is served uncached, never a stand-in. No LLM, Node runtime.

type Built = { el: ReactElement; text: string[] } | null;

const counted = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

/**
 * A record (founder decision D-18: the labelled headline plus counts, no other
 * generated text): the story it belongs to, its headline at poster scale and
 * whose words it is, the counted bar, who reported it.
 */
export async function storyCard(id: string, format: CardFormat): Promise<Built> {
  const e = await fetchEvent(id);
  if (!e.title?.trim()) return null;
  const { index, outlets, languages } = reportEvidence(e.sources);
  // Use the same first article positions as citations, before excluding raw
  // feeds from the origin legend. A display name is not a masthead ID.
  const reports = e.sources.filter((s, i) => index.get(s.article_id) === i + 1);
  const news = reports.filter((s) => s.source_slug !== "nvd" && s.source_slug !== "cisa_kev");
  const t = tally(outlets == null ? [] : news);
  // The page links its story whenever the record has one; the card can name it only once it
  // loads, and does not when the story is named after this record: the same sentence twice.
  const label = e.story_slug ? ((await fetchTrendingStory(e.story_slug).catch(() => null))?.label ?? null) : null;
  const story = label && label.trim() !== e.title.trim() ? label : null;
  const byline = reports.length ? headlineByline({ headline_by: e.headline_by, sources: reports }) : "";
  const count = [
    outlets ? `Reported by ${counted(outlets, "outlet")}` : "",
    languages ? `${outlets ? "in" : "Reported in"} ${counted(languages, "language")}` : "",
  ].filter(Boolean).join(" ");
  const path = `/story/${e.id || id}`;
  return {
    el: <StoryCard path={path} story={story} headline={e.title} byline={byline} tally={t} count={count} format={format} />,
    text: [story ? `Story: ${story}` : "", e.title, byline, count, path],
  };
}

/**
 * A trending group: its status, subject and span, its headline, and — for a
 * complete verified arc only — its first-seen date span; a provisional group is
 * related coverage, never a chronology (PRODUCT.md), so it gets no route.
 */
export async function trendingCard(slug: string, format: CardFormat): Promise<Built> {
  const [s, set] = await Promise.all([fetchTrendingStory(slug).catch(() => null), fetchSources()]);
  if (!s?.label?.trim() || s.status === "shadow") return null;
  const verified = s.boundary_status === "verified";
  const t = tally((s.outlets ?? []).map((o) => o.outlet));
  const devs = s.counts.developments;
  const days = s.counts.days;
  const group = verifiedMembers(s);
  const dates = group?.members.map((d) => d.first_published_at);
  const span = dates?.every((d): d is string => !!d)
    ? [shortDate(dates[0]), shortDate(dates[dates.length - 1])].join(" – ") : "";
  const meta = [sectorGroup(s.sector)?.name ?? "", days ? counted(days, "day") : "", span];
  const unit = verified ? (devs === 1 ? "development" : "developments") : devs === 1 ? "story" : "stories";
  const count = `${devs} ${unit} · ${monitoredText(s.counts.outlets ?? t.outlets, set?.outlets)}`;
  const path = `/trending/${s.canonical_slug || slug}`;
  const status = verified ? "Verified" : "Grouping under review";
  return {
    el: <StoryCard path={path} status={status} meta={meta} headline={s.label} tally={t} count={count} format={format} />,
    text: [s.label, status, ...meta, count, path],
  };
}

/**
 * The quote card (docs/archive/PLAN-LAUNCH.md §6): the sentence as the article printed it, who
 * said it, and OUTLET · [n] · DATE · LANGUAGE — the language it was PRINTED in, in its own
 * script, because the verbatim check is against the article, not the speaker.
 */
/** A language in its own script; English, and any language without a native label, by its English name. */
const printedIn = (code: string) => (code !== "en" && LANG_NATIVE[code]) || langName(code);

export async function quoteCard(id: string, n: string, format: CardFormat): Promise<Built> {
  const e = await fetchEvent(id);
  const q = findRecordQuote(e, id, n);
  if (!q?.claim.quote_text?.trim() || !q.speaker?.trim() || !q.claim.source_name?.trim()) return null;
  const cite = indexSources(e.sources).get(q.claim.article_id);
  const meta = [q.claim.source_name, cite ? `[${cite}]` : "", q.claim.published_at && Number.isFinite(Date.parse(q.claim.published_at)) ? stamp(q.claim.published_at) : "", q.claim.lang ? printedIn(q.claim.lang).toUpperCase() : ""];
  const path = `/story/${e.id || id}/quote/${q.id}`;
  return {
    el: (
      <QuoteCard path={path} quote={q.claim.quote_text} speaker={q.speaker} role={q.role} meta={meta} translated={q.claim.translated ?? false}
        reported={q.claim.speech === "reported"} format={format} />
    ),
    text: [q.claim.quote_text, q.speaker, q.role ?? "", ...meta, path],
  };
}

/** A person or organisation: what the page says they are, and its counts as the page prints them. */
export async function entityCard(slug: string, format: CardFormat): Promise<Built> {
  if (stateBySlug(slug)) return stateCard(slug, format); // the actor address 308s to the state's hub
  const page = await fetchEntity(slug);
  if (!page?.entity.name?.trim()) return null;
  const quotes = page.quote_count ?? 0;
  const reported = page.reported_count ?? 0;
  const figures: Figure[] = [
    { n: page.record_count, label: page.record_count === 1 ? "story that names them" : "stories that name them" },
    ...(quotes ? [{ n: quotes, label: quotes === 1 ? "quote, word for word" : "quotes, word for word" }] : []),
    ...(reported ? [{ n: reported, label: reported === 1 ? "reported statement" : "reported statements" }] : []),
  ];
  const meta = [SCHEMA_KIND[page.entity.schema_type] ?? ""];
  const line = page.role ? `As the articles put it: ${page.role}` : null;
  const path = `/entity/${page.entity.slug}`;
  return {
    el: <CollectionCard path={path} meta={meta} title={page.entity.name} line={line} figures={figures} format={format} />,
    text: [page.entity.name, ...meta, line ?? "", ...figures.map((f) => `${f.n} ${f.label}`), path],
  };
}

/** A state's hub: its stories from two or more outlets in the window, all its records, the outlets with a desk there. */
export async function stateCard(slug: string, format: CardFormat): Promise<Built> {
  const hub = stateBySlug(slug);
  if (!hub) return null;
  const s = await fetchStateHub(hub.code);
  if (!s) return null;
  const figures: Figure[] = [
    { n: s.multi_outlet, label: s.multi_outlet === 1 ? "story from two or more outlets" : "stories from two or more outlets" },
    { n: s.records, label: s.records === 1 ? "story, one outlet or more" : "stories, one outlet or more" },
    { n: s.desks.length, label: s.desks.length === 1 ? "outlet with a desk here" : "outlets with a desk here" },
  ];
  const meta = [hub.kind, `Last ${s.window_days} days`];
  const line = s.languages.length ? `Reported in ${languageList(s.languages)}` : null;
  const path = `/state/${hub.slug}`;
  return {
    el: <CollectionCard path={path} meta={meta} title={hub.name} line={line} figures={figures} format={format} />,
    text: [hub.name, ...meta, line ?? "", ...figures.map((f) => `${f.n} ${f.label}`), path],
  };
}

/** One IST day's record: its stories from two or more outlets, those from one, its languages; or that Prism was not reading. */
export async function dayCard(date: string, format: CardFormat): Promise<Built> {
  const day = parseDay(date);
  if (!day || day === istToday()) return null;
  const d = await fetchArchiveDay(day, dayRevalidate(day));
  if (!d) return null;
  const figures: Figure[] = d.read
    ? [
        ...(d.multi_outlet != null ? [{ n: d.multi_outlet, label: d.multi_outlet === 1 ? "story from two or more outlets" : "stories from two or more outlets" }] : []),
        ...(d.single_source != null ? [{ n: d.single_source, label: d.single_source === 1 ? "story from one outlet" : "stories from one outlet" }] : []),
        ...(d.languages != null ? [{ n: d.languages, label: d.languages === 1 ? "language" : "languages" }] : []),
      ]
    : [];
  const line = !d.read
    ? "Prism was not reading on this day, so nothing on it was counted."
    : d.whole_day && d.settled ? null : "Prism read part of this day, so this count is not all of it.";
  const meta = ["The day", "IST"];
  const title = longDay(day);
  const path = `/feed/${day}`;
  return {
    el: <CollectionCard path={path} meta={meta} title={title} line={line} figures={figures} format={format} />,
    text: [title, ...meta, line ?? "", ...figures.map((f) => `${f.n} ${f.label}`), path],
  };
}

/** The brand card: the promise and one sentence, on Paper. */
export async function siteCard(format: CardFormat): Promise<Built> {
  return { el: <SiteCard headline={SITE_HEADLINE} line={SITE_LINE} format={format} />, text: [SITE_HEADLINE, SITE_LINE] };
}

// The shapes of what a card path may name, checked before anything is fetched:
// a slug (any script's letters: common/text.slugify) and a quote's id; a record's
// id is EVENT_ID from lib/api, the shape fetchEvent itself insists on.
const SLUG = /^[\p{L}\p{M}\p{N}-]{1,120}$/u;
const QUOTE_ID = /^[A-Za-z0-9-]{1,64}$/;

/** The card a page's path shares, for /card/<format>/<path>; `site` is the brand
 *  card; null for anything that is not a real page's card. */
export function cardForPath(segments: string[], format: CardFormat): Promise<Built> {
  const [first, a, b, c, ...rest] = segments;
  const none = Promise.resolve(null);
  if (rest.length || segments.some((segment) => !segment)) return none;
  if (first === "site" && !a) return siteCard(format);
  if (!a || (b && first !== "story")) return none;
  if (first === "story") {
    if (!EVENT_ID.test(a)) return none;
    if (!b) return storyCard(a, format);
    return b === "quote" && c && QUOTE_ID.test(c) ? quoteCard(a, c, format) : none;
  }
  if (!SLUG.test(a)) return none;
  if (first === "trending") return trendingCard(a, format);
  if (first === "entity") return entityCard(a, format);
  if (first === "state") return stateCard(a, format);
  if (first === "feed") return dayCard(a, format);
  return none;
}

/**
 * The count and the story's name on a card move, so the CDN (s-maxage) and a
 * browser keep it this many seconds (in dev, not at all); a production deploy
 * empties the CDN's copies anyway.
 */
const CARD_MAX_AGE = 3600;
const CARD_CACHE = process.env.NODE_ENV === "development" ? "no-cache, no-store" : `public, max-age=${CARD_MAX_AGE}, s-maxage=${CARD_MAX_AGE}`;

/**
 * Renders with Takumi, which shapes Indic conjuncts and Nastaliq and sets Urdu
 * right to left. If it fails, the card is still served, by next/og as before
 * Takumi, without the Urdu faces (Satori throws on Nastaliq). next/og cannot
 * draw an Urdu card either way: it fetches a Google Arabic face for the letters
 * it lacks and Satori throws on that face ("lookupType: 5 - substFormat: 3"),
 * so the image body errors; when that fetch fails it draws the letters as boxes.
 */
async function render(el: ReactElement, format: CardFormat, fonts: OgFont[], given?: Record<string, string>): Promise<Response> {
  const { width, height } = FORMATS[format];
  const headers = { "cache-control": CARD_CACHE, ...given };
  try {
    // Our own log below, not Takumi's default one as well.
    const res = new ImageResponse(el, { width, height, fonts, headers, onError: () => {} });
    await res.ready;
    return res;
  } catch (error) {
    console.error("share card: Takumi failed to render, serving it with next/og", error);
    const kept = fonts.filter((f) => !URDU_FAMILIES.includes(f.name));
    // Never cached, whatever the caller asked: a CDN would keep the unshaped card.
    return new SatoriResponse(el, { width, height, fonts: kept.length ? kept : undefined, headers: { ...headers, "cache-control": "no-store" } });
  }
}

/**
 * The image for a built card. A card whose page could not be read is the brand
 * card, uncached: a generic card served as a 200 would be kept by the scraper
 * for days. `headers` for the Instagram shapes, which a founder downloads
 * and may download again once the counts move.
 */
export async function cardImage(build: Promise<Built>, format: CardFormat, headers?: Record<string, string>): Promise<Response> {
  const card = await build.catch(() => null);
  if (!card) {
    const { fonts } = await ogFonts(SITE_HEADLINE, SITE_LINE, CARD_TEXT);
    return render(<SiteCard headline={SITE_HEADLINE} line={SITE_LINE} format={format} />, format, fonts, { "cache-control": "no-store" });
  }
  const { fonts, complete } = await ogFonts(...card.text, CARD_TEXT);
  if (complete) return render(card.el, format, fonts, headers);
  // A face that failed to download draws the card in the wrong one: served, never cached.
  console.error("share card: drawn without every face it asked for, not cached");
  return render(card.el, format, fonts, { ...headers, "cache-control": "no-store" });
}
