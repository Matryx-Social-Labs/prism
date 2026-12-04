import type { StoryDevelopment } from "@/lib/api";
/** Counts as the repo prints them: grouped the Indian way, Latin digits, never abbreviated. */
export const fmt = (n: number): string => n.toLocaleString("en-IN");

export const plural = (n: number, one: string, many: string): string => `${fmt(n)} ${n === 1 ? one : many}`;

/** A whole-story count: 0 or null means the API did not count it, never "0". */
export const counted = (n: number | null | undefined): n is number => n != null && n > 0;

/** "41 outlets · 6 languages": the header's panel, the rail and Latest print reach the same way; an uncounted part is left out. */
export const reach = (outlets: number | null, languages: number | null): string =>
  [counted(outlets) && plural(outlets, "outlet", "outlets"), counted(languages) && plural(languages, "language", "languages")].filter(Boolean).join(" · ");

/** The wrapper every "Where it stands" figure sits in: a 44px target when it is a link or button. */
export const FIGURE_BOX = "grid min-h-[44px] min-w-[44px] content-start text-left";

/**
 * One figure of "Where it stands" (the landing's counted-figures pattern: the
 * figure in the record voice, its label beneath). The space between them keeps
 * the accessible name "5,690 developments". Uncounted: a dash, and says so.
 */
export function Figure({ n, one, many }: { n: number | null; one: string; many: string }) {
  const known = counted(n);
  return (
    <>
      <span className="text-[24px] font-semibold leading-none" style={{ fontFamily: "var(--font-record)" }}>{known ? fmt(n) : "—"}</span>{" "}
      <span className="mt-1 text-[13px] font-medium leading-[1.3]" style={{ color: "var(--ink-3)" }}>{known && n === 1 ? one : many}</span>
      {!known && <span style={{ font: "var(--t-body-s)", color: "var(--ink-3)" }}>Not counted yet</span>}
    </>
  );
}

/** No development is "here" on the story's own page: that mark belongs to a record.
 *  Lives here, not in a "use client" module, because the server component calls it. */
export const notHere = (d: StoryDevelopment): StoryDevelopment => (d.is_current ? { ...d, is_current: false } : d);
