// Onboarding-lite profile persisted in localStorage: role lens, home
// region, and sector/sub-domain interests ("sports:cricket" or "politics").
// Replaced by real accounts + user_profiles when auth lands (roadmap 1.4).

import type { Schema } from "@prism/api-client";

import { api } from "@/lib/api";
import { reportError } from "@/lib/reportError";
import { KEY as SCOPE_KEY, loadScope, saveScope } from "@/lib/scope";
import { loadSession, SIGN_IN_ASKED } from "@/lib/session";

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
// The magic link's lifetime (common/config.py `prism_magic_token_ttl_min`): an older request signed nobody in.
const SIGN_IN_ASKED_TTL_MS = 15 * 60_000;
const stored = () => `${window.localStorage.getItem(KEY)}|${window.localStorage.getItem(SCOPE_KEY)}`;

/** Once per account per browser, for a signed-in reader (T-035): the account's profile wins where
 *  it has a value. Only when this browser asked to sign in do its profile and scope fill the
 *  account's blanks (one PUT, only those fields), and only for the first account synced here;
 *  after another account, nothing of that account's profile is kept but lens and region.
 *  `region` has no server field and stays here; consent is never sent from here (T-050).
 *  Resolves true when it changed this browser's profile or scope. */
export async function syncProfileOnce(): Promise<boolean> {
  const session = loadSession();
  if (!session) return false;
  try {
    const synced = window.localStorage.getItem(SYNCED);
    if (synced === session.userId) return false;
    const { data: server, response } = await api.GET("/api/v1/me/profile", { credentials: "include" });
    if (!response.ok || !server) {
      if (response.status !== 401) reportError(new Error(`profile sync ${response.status}`));
      return false;
    }
    const before = stored();
    const [at, who] = (window.localStorage.getItem(SIGN_IN_ASKED) ?? "").split(" ");
    const asked = who === session.email.toLowerCase() && Date.now() - Number(at) < SIGN_IN_ASKED_TTL_MS;
    const local = loadProfile();
    const own = synced ? null : local; // this browser's own profile, never another account's
    const scope = synced ? null : loadScope();
    const saved = own && (JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Partial<Profile>).languages;
    const fill: Schema<"ProfileUpdate"> = {
      ...(!server.lens && own?.lens ? { lens: own.lens } : {}),
      ...(!server.state && own?.state ? { state: own.state } : {}),
      ...(!server.interests.length && own?.interests.length ? { interests: own.interests } : {}),
      ...(!server.languages.length && saved?.length ? { languages: saved } : {}),
      ...(!server.scope && scope ? { scope } : {}),
    };
    if (own && asked && Object.keys(fill).length) {
      const put = await api.PUT("/api/v1/me/profile", { credentials: "include", body: fill });
      if (!put.response.ok) {
        reportError(new Error(`profile sync ${put.response.status}`));
        // A refused value would be refused forever: only a 422 lets the sync finish.
        if (put.response.status !== 422) return false;
      }
    }
    // A new device has no lens saved, and an account older than the server's lens has none there:
    // the plain reader lens, so the account's state, interests and languages still land here.
    const held = server.state || server.interests.length || server.languages.length;
    const lens = server.lens ?? local?.lens ?? (held ? "reader" : null);
    if (lens) {
      saveProfile({
        lens,
        region: local?.region ?? null,
        state: server.state ?? own?.state ?? null,
        interests: server.interests.length ? server.interests : own?.interests ?? [],
        languages: server.languages.length ? server.languages : own?.languages ?? ["en"],
      });
    }
    const merged = server.scope ?? scope;
    if (merged) saveScope(merged);
    else window.localStorage.removeItem(SCOPE_KEY);
    window.localStorage.setItem(SYNCED, session.userId);
    window.localStorage.removeItem(SIGN_IN_ASKED);
    return before !== stored();
  } catch (e) {
    reportError(e);
    return false;
  }
}
