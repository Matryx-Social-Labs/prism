import { findQuote } from "@prism/core/quotes";
import type { EventDetail } from "./api";

export * from "@prism/core/quotes";

/** Legacy positions and their aliases belong to one event. Only a stable
 * quote ID can follow the words into a surviving event after a merge. */
export function findRecordQuote(event: Pick<EventDetail, "id" | "claims" | "quote_aliases">, requestedId: string, quoteId: string) {
  if (event.id !== requestedId) {
    return /^\d+-\d+$/.test(quoteId) ? null : findQuote(event.claims, quoteId);
  }
  return findQuote(event.claims, quoteId, event.quote_aliases);
}
