import type { EventDetail, OutletRef } from "@/lib/api";
import { langName } from "@/lib/languages";
import { publishers, languagesOf, type Origin } from "@prism/core/coverage";

/**
 * The counting lives in packages/core (one copy for the web and the app); this
 * path re-exports it so no import changes. The two helpers below stay here
 * because they read the web's language table and API types.
 *
 * No React here, so a SERVER component can call these. Coverage.tsx is
 * "use client"; a function imported from a client module into a server
 * component is a reference, not a function — calling it throws "Attempted to
 * call coverageText() from the server", which took the landing and /about down
 * for two days (2026-09-18 → 20).
 */
export * from "@prism/core/coverage";

/** The served count includes publishers without a registered masthead. */
export function feedCoverage(outlets: readonly OutletRef[], sourceCount: number) {
  const count = Math.max(sourceCount, publishers(outlets).length);
  const languages = languagesOf(outlets).length;
  const label = `${count} ${count === 1 ? "outlet" : "outlets"}`;
  return { count, label: languages > 1 ? `${label} · ${languages} languages` : label };
}

export function languageNames(codes: string[]): string {
  return codes.map(langName).join(", ");
}

/** Registered-source facts from a record's own report list, one per feed (three Mint reports are one outlet). */
export function outletsOf(event: EventDetail | null): OutletRef[] {
  if (!event) return [];
  return event.sources
    .filter((s, i, all) => s.code && s.origin && all.findIndex((t) => t.source_slug === s.source_slug) === i)
    .map((s) => ({ slug: s.source_slug, publisher: s.publisher ?? s.source_slug, name: s.source_name, code: s.code!, origin: s.origin as Origin, language: s.language ?? null, domain: s.domain ?? null }));
}
