// Moved to packages/core (shared with the app); this path re-exports it.
import type { ArchiveReading } from "@/lib/api";
import type { CalendarDay as CoreCalendarDay } from "@prism/core/archive";

export * from "@prism/core/archive";
/** A calendar cell carrying the API's own reading (shadows the core generic). */
export type CalendarDay = CoreCalendarDay<ArchiveReading>;
