// Moved to packages/core (shared with the app); this path re-exports it.
import type { EntityOut } from "@/lib/api";
import type { Segment as CoreSegment } from "@prism/core/entities";

export * from "@prism/core/entities";
/** A run of text carrying the API's own entity (shadows the core generic). */
export type Segment = CoreSegment<EntityOut>;
