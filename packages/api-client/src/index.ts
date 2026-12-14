import type { components } from "./schema";

export type { components, paths } from "./schema";

/** One API model by its schema name: `Schema<"FeedItem">`. */
export type Schema<N extends keyof components["schemas"]> = components["schemas"][N];

export { createApiClient } from "./client";
