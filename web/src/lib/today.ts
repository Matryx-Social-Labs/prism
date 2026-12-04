// Moved to packages/core (shared with the app); this path re-exports it.
import type { FeedItem } from "@/lib/api";
import type { TodayLayout as CoreTodayLayout, TodaySection as CoreTodaySection } from "@prism/core/today";

export * from "@prism/core/today";
/** Today's shapes bound to the API's feed item (shadow the core generics). */
export type TodaySection = CoreTodaySection<FeedItem>;
export type TodayLayout = CoreTodayLayout<FeedItem>;
