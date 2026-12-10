// Client for the watchlist API (read-only follows of tickers/sectors). All
// calls are bearer-authenticated with the current session.

import type { Schema } from "@prism/api-client";

import { api } from "@/lib/api";
import { authHeader, type Session } from "@/lib/session";

export type WatchItem = Schema<"WatchItem">;
export type WatchEvent = Schema<"WatchEvent">;

// Content-Type on every verb, GET and DELETE included, as before the typed client (T-032 D3).
const init = (session: Session | null) => ({
  credentials: "include" as const,
  headers: { "Content-Type": "application/json", ...authHeader(session) },
});

function items<T>({ data, response }: { data?: { items: T[] }; response: Response }): T[] {
  if (!response.ok || !data) throw new Error(`watchlist ${response.status}`);
  return data.items;
}

export async function getWatchlist(session: Session | null): Promise<WatchItem[]> {
  return items(await api.GET("/api/v1/watchlist", init(session)));
}

export async function follow(session: Session | null, kind: string, value: string): Promise<WatchItem[]> {
  return items(await api.POST("/api/v1/watchlist", { ...init(session), body: { kind, value } }));
}

export async function unfollow(session: Session | null, kind: string, value: string): Promise<WatchItem[]> {
  return items(await api.DELETE("/api/v1/watchlist", { ...init(session), params: { query: { kind, value } } }));
}

export async function watchlistEvents(session: Session | null): Promise<WatchEvent[]> {
  return items(await api.GET("/api/v1/watchlist/events", init(session)));
}
