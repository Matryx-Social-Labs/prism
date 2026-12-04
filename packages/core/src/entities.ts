import { stateBySlug } from "./regions";

/**
 * Finds the story's named entities inside a run of text so the record can
 * mark them (DESIGN.md § Entity marks). Rules, all about reading comfort:
 *
 * - Longest name first, so "Indian Navy" wins over "India" inside it.
 * - Whole words only, Unicode-aware: a vowel sign, a virama or a joiner next
 *   to the name means it is inside a longer word ("भारत" in "भारती").
 * - Case-sensitive for names shorter than four characters (so "US" never
 *   marks "us") and case-insensitive otherwise — but the name's own spelling
 *   comes first, and a mention spelled exactly as another entity's name is
 *   that entity's ("India" is not the INDIA bloc).
 * - ONE mark per entity per passage: the first mention in the name's own
 *   spelling, else the first in any case. A paragraph in which
 *   every "India" is underlined is a paragraph nobody finishes. A passage
 *   rendered as several blocks (the read-along splits sentences) goes through
 *   markBlocks, which is pure — no set mutated during render, which React's
 *   strict-mode double render would otherwise turn into vanishing marks.
 * - Never inside another mark; never overlapping.
 *
 * Pure function over strings; the component decides how a mark looks.
 */
export type Segment<E = { name: string }> = { text: string; entity?: E };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const isWord = (ch: string | undefined) => ch != null && /[\p{L}\p{N}\p{M}\u200C\u200D]/u.test(ch);

export function markEntities<E extends { name: string }>(text: string, entities: readonly E[], seen?: Set<string>): Segment<E>[] {
  if (!text || entities.length === 0) return [{ text }];
  const names = [...new Map(entities.map((e) => [e.name.trim(), e])).values()]
    .filter((e) => e.name.trim().length >= 2)
    .sort((a, b) => b.name.length - a.name.length);
  const spellings = new Set(names.map((e) => e.name.trim()));
  const taken: [number, number, E][] = [];
  for (const e of names) {
    const name = e.name.trim();
    if (seen?.has(name)) continue; // already marked earlier in this passage
    const re = new RegExp(escape(name), name.length < 4 ? "g" : "gi");
    let hit: [number, number] | undefined;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      const start = m.index;
      const end = start + m[0].length;
      if (isWord(text[start - 1]) || isWord(text[end])) continue; // inside a word
      if (taken.some(([s, t]) => start < t && end > s)) continue; // overlaps a longer name
      if (m[0] === name) {
        hit = [start, end];
        break; // its own spelling: look no further
      }
      if (!spellings.has(m[0])) hit ??= [start, end]; // any other case, unless it is another entity's spelling
    }
    if (!hit) continue;
    taken.push([...hit, e]);
    seen?.add(name);
  }
  if (taken.length === 0) return [{ text }];
  taken.sort((a, b) => a[0] - b[0]);
  const out: Segment<E>[] = [];
  let cursor = 0;
  for (const [s, t, e] of taken) {
    if (s > cursor) out.push({ text: text.slice(cursor, s) });
    out.push({ text: text.slice(s, t), entity: e });
    cursor = t;
  }
  if (cursor < text.length) out.push({ text: text.slice(cursor) });
  return out;
}

/** Several blocks of one passage: each entity marked once across all of them, in reading order. */
export function markBlocks<E extends { name: string }>(texts: readonly string[], entities: readonly E[]): Segment<E>[][] {
  const seen = new Set<string>();
  return texts.map((t) => markEntities(t, entities, seen));
}

/**
 * rel for a link to an actor's page: nofollow where that page is a stub asking
 * not to be indexed (the API's rule, api/routes/entity.indexable_sql). 85% of
 * the entity pages crawlers fetched were stubs (2026-09-27). Unknown: plain.
 */
export function entityRel(e: { indexable?: boolean }): "nofollow" | undefined {
  return e.indexable === false ? "nofollow" : undefined;
}

/**
 * An actor's page — except a state's own name, whose page is the state's hub:
 * /entity/karnataka 308s to /state/karnataka so the two never compete for
 * "<state> news" (audit 02, P1-1), and a link goes straight there.
 */
export function entityHref(slug: string): string {
  return stateBySlug(slug) ? `/state/${slug}` : `/entity/${slug}`;
}

/** A reader's word for the pipeline's type: "government|subject" → "Government". */
export function entityKind(e: { entity_type?: string | null }): string {
  const t = (e.entity_type || "").split("|")[0].replace(/_/g, " ");
  const KIND: Record<string, string> = {
    person: "Person", organization: "Organisation", government: "Government", company: "Company",
    location: "Place", place: "Place", event: "Event", product: "Product", party: "Political party",
  };
  return KIND[t] ?? (t ? t[0].toUpperCase() + t.slice(1) : "Named");
}

/** An actor page's eyebrow (and its share card's) by schema.org type — only the
 *  kinds the API maps with confidence ("Thing" says nothing). */
export const SCHEMA_KIND: Record<string, string> = {
  Person: "Person",
  Organization: "Organisation",
  GovernmentOrganization: "Organisation",
  NewsMediaOrganization: "Organisation",
  Place: "Place",
  Country: "Place",
  Product: "Product",
};
