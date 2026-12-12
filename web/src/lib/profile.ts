// Onboarding-lite profile persisted in localStorage: role lens, home
// region, and sector/sub-domain interests ("sports:cricket" or "politics").
// Replaced by real accounts + user_profiles when auth lands (roadmap 1.4).

import type { Schema } from "@prism/api-client";

import { api } from "@/lib/api";
import { reportError } from "@/lib/reportError";
import { loadScope, saveScope } from "@/lib/scope";
import { loadSession } from "@/lib/session";

export interface Profile {
  lens: string;
  region: string | null;
  state: string | null; // ISO 3166-2 (e.g. IN-KA) — surfaces local news first
  interests: string[];
  // ponytail: UI + localStorage only for now — feed ranking/localisation wiring deferred.
  languages?: string[]; // preference order, first = primary
}

const KEY = "prism.profile.v1";

export function loadProfile(): Profile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Profile>;
    if (!parsed.lens) return null;
    // migrate legacy profiles (pre-state)
    return {
      lens: parsed.lens,
      region: parsed.region ?? null,
      state: parsed.state ?? null,
      interests: parsed.interests ?? [],
      languages: parsed.languages?.length ? parsed.languages : ["en"],
    };
  } catch {
    return null;
  }
}

export function saveProfile(profile: Profile): void {
  window.localStorage.setItem(KEY, JSON.stringify(profile));
}

const SYNCED = "prism.profile.synced.v1";

/** Once per account per browser, for a signed-in reader (T-035): the account's profile wins where
 *  it has a value; this browser's profile and scope fill its blanks (one PUT, only those fields),
 *  unless another account synced here first, when it is that account's profile and fills nothing.
 *  `region` has no server field and stays here; consent is never sent from here (T-050). */
export async function syncProfileOnce(): Promise<void> {
  const session = loadSession();
  const synced = window.localStorage.getItem(SYNCED);
  if (!session || synced === session.userId) return;
  try {
    const { data: server, response } = await api.GET("/api/v1/me/profile", { credentials: "include" });
    if (!response.ok || !server) {
      if (response.status !== 401) reportError(new Error(`profile sync ${response.status}`));
      return;
    }
    const local = loadProfile();
    const scope = loadScope();
    const fill: Schema<"ProfileUpdate"> = {
      ...(!server.lens && local?.lens ? { lens: local.lens } : {}),
      ...(!server.state && local?.state ? { state: local.state } : {}),
      ...(!server.interests.length && local?.interests.length ? { interests: local.interests } : {}),
      ...(!server.languages.length && local?.languages?.length ? { languages: local.languages } : {}),
      ...(!server.scope && scope ? { scope } : {}),
    };
    if (!synced && Object.keys(fill).length) {
      const put = await api.PUT("/api/v1/me/profile", { credentials: "include", body: fill });
      if (!put.response.ok) {
        reportError(new Error(`profile sync ${put.response.status}`));
        // A refused value would be refused forever: only a 422 lets the sync finish.
        if (put.response.status !== 422) return;
      }
    }
    const lens = server.lens ?? local?.lens;
    if (lens) {
      saveProfile({
        lens,
        region: local?.region ?? null,
        state: server.state ?? local?.state ?? null,
        interests: server.interests.length ? server.interests : local?.interests ?? [],
        languages: server.languages.length ? server.languages : local?.languages ?? ["en"],
      });
    }
    const merged = server.scope ?? scope;
    if (merged) saveScope(merged);
    window.localStorage.setItem(SYNCED, session.userId);
  } catch (e) {
    reportError(e);
  }
}
