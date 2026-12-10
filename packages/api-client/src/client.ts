import createClient from "openapi-fetch";
import type { paths } from "./schema";

/** The fetch is injected: the caller owns caching (Next's `next:`) and the global lookup. */
export const createApiClient = (baseUrl: string, fetch: (request: Request) => Promise<Response>) =>
  createClient<paths>({ baseUrl, fetch });
