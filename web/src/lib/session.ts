"use client";

// The session is an HttpOnly cookie the API sets at sign-in (audit C5): no
// script on the page can read it, so an injected one cannot steal it. What the
// page keeps in localStorage is only who is signed in (user id and email), for
// the header and the gates; every API call sends the cookie with
// `credentials: "include"`. A page signed in before the cookie still holds its
// old bearer token until adoptCookie() swaps it for the cookie and deletes it.

import { track } from "@/lib/analytics";
import { useEffect, useState } from "react";

import { api } from "@/lib/api";
import type { Schema } from "@prism/api-client";

export interface Session {
  userId: string;
  email: string;
  /** Only on a page signed in before the cookie, until adoptCookie() runs. Never written. */
  token?: string;
}

const KEY = "prism.session.v1";
const EVENT = "prism-session";
/** "<ms> <email>": when this browser asked to sign in, and as whom. Only then, and only into that
 *  account, may the profile sync push this browser's state (someone else's link must not collect it). */
export const SIGN_IN_ASKED = "prism.signin.asked.v1";
const markAsked = (email: string) =>
  window.localStorage.setItem(SIGN_IN_ASKED, `${Date.now()} ${email.trim().toLowerCase()}`);

export function loadSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<Session>;
    if (!p.userId || !p.email) return null;
    return p.token ? { userId: p.userId, email: p.email, token: p.token } : { userId: p.userId, email: p.email };
  } catch {
    return null;
  }
}

export function saveSession(s: Session): void {
  // Who, never the credential: the cookie is the credential.
  window.localStorage.setItem(KEY, JSON.stringify({ userId: s.userId, email: s.email }));
  window.dispatchEvent(new Event(EVENT));
}

let adopting: Promise<void> | null = null;
/** A page signed in before the cookie: trade its stored bearer token for the
 *  HttpOnly cookie (same session), then forget the token. Once per page load. */
export function adoptCookie(): Promise<void> {
  const s = loadSession();
  if (!s?.token || typeof window === "undefined") return Promise.resolve();
  adopting ??= api
    .POST("/api/v1/auth/cookie", {
      headers: { Authorization: `Bearer ${s.token}` },
      credentials: "include",
    })
    .then(({ response }) => {
      if (response.ok) saveSession(s);
      else if (response.status === 401) {
        window.localStorage.removeItem(KEY);
        window.dispatchEvent(new Event(EVENT));
      }
    })
    .catch(() => undefined);
  return adopting;
}

export function clearSession(): void {
  const token = loadSession()?.token;
  window.localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(EVENT));
  // Revoke server-side too: the row is gone, so the token is dead now rather
  // than at its 30-day expiry. Fire-and-forget — the local sign-out is the UX.
  void api.DELETE("/api/v1/auth/session", {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    credentials: "include",
    keepalive: true,
  }).catch(() => undefined);
}

/** The old bearer header, only for a page that has not adopted the cookie yet.
 *  Every gated call also sends `credentials: "include"`, which carries the cookie. */
export function authHeader(session: Session | null): Record<string, string> {
  return session?.token ? { Authorization: `Bearer ${session.token}` } : {};
}

/** The API's `detail` from an error reply the client already parsed (a JSON
 *  object, the raw text of a non-JSON body, or undefined), else the fallback. */
function detailOf(error: unknown, fallback: string): string {
  const detail = (error as { detail?: unknown } | null | undefined)?.detail;
  return typeof detail === "string" ? detail : fallback;
}

/** Email-first: we always send a link (same response for new + returning readers,
 * so an onlooker can't tell whether an email is registered). The profile is
 * collected after verify, so this call needs nothing but an email. */
/** `link`: the founder link this visit came by (lib/attribution.arrivedByLink); the email link carries it. */
export async function requestMagicLink(email: string, next?: string | null, link?: string | null): Promise<void> {
  const { error, response } = await api.POST("/api/v1/auth/request", {
    body: { email, next: next ?? undefined, link: link ?? undefined },
  });
  if (!response.ok) throw new Error(detailOf(error, "Could not send the sign-in link"));
  markAsked(email);
}

export interface VerifyResult {
  session: Session;
  needsProfile: boolean;
}

/** `link`: the founder link's code the email link carried (`&l=`), counted if this makes an account. */
export async function verifyMagicLink(token: string, link?: string | null): Promise<VerifyResult> {
  const { data: d, error, response } = await api.POST("/api/v1/auth/verify", {
    // Without it the browser drops the Set-Cookie on a cross-origin response.
    credentials: "include",
    body: { token, link: link ?? undefined },
  });
  if (!response.ok || !d) throw new Error(detailOf(error, "This sign-in link is invalid or expired"));
  // The link was asked for here, for this account: the clock restarts, so a slow click still syncs.
  if (window.localStorage.getItem(SIGN_IN_ASKED)?.split(" ")[1] === d.email.toLowerCase()) markAsked(d.email);
  track("Sign in", { method: "link" });
  return { session: { userId: d.user_id, email: d.email }, needsProfile: d.needs_profile };
}

/** The 6-digit code the same email carries → the session the link gives. Throws as verifyMagicLink,
 *  with the HTTP status as the error's `cause` (401 wrong/expired/used, 429 too many tries). `link` as verifyMagicLink's. */
export async function verifyCode(email: string, code: string, link?: string | null): Promise<VerifyResult> {
  const { data: d, error, response } = await api.POST("/api/v1/auth/verify-code", {
    credentials: "include",
    body: { email, code, link: link ?? undefined },
  });
  if (!response.ok || !d) throw new Error(detailOf(error, "This code is invalid or expired"), { cause: response.status });
  // The email's way in, as the link is: common/usage.SIGNIN_METHODS keeps only "link", "google" and "apple".
  track("Sign in", { method: "link" });
  return { session: { userId: d.user_id, email: d.email }, needsProfile: d.needs_profile };
}

/** A Google OAuth access token (from our button's token flow) → the same session a magic link gives.
 *  `link` as requestMagicLink's. */
export async function signInWithGoogle(accessToken: string, link?: string | null): Promise<VerifyResult> {
  const { data: d, error, response } = await api.POST("/api/v1/auth/google", {
    credentials: "include",
    body: { access_token: accessToken, link: link ?? undefined },
  });
  if (!response.ok || !d) throw new Error(detailOf(error, "Google sign-in failed"));
  track("Sign in", { method: "google" });
  markAsked(d.email);
  return { session: { userId: d.user_id, email: d.email }, needsProfile: d.needs_profile };
}

/** Who the session belongs to and the plan it is on (`plan`: free | plus). */
export async function fetchMe(session: Session): Promise<Schema<"MeResponse">> {
  const { data, response } = await api.GET("/api/v1/auth/me", { headers: authHeader(session), credentials: "include", cache: "no-store" });
  if (!response.ok || !data) throw new Error(`me ${response.status}`);
  return data;
}

/** The week's record by email: whether this account turned it on (off until it does). */
export async function fetchWeeklyDigest(session: Session): Promise<boolean> {
  const { data, response } = await api.GET("/api/v1/me/digest", { headers: authHeader(session), credentials: "include", cache: "no-store" });
  if (!response.ok || !data) throw new Error(`digest ${response.status}`);
  return data.on;
}

/** Turn it on (the consent, recorded with its time) or off (the withdrawal). Returns the saved state. */
export async function setWeeklyDigest(session: Session, on: boolean): Promise<boolean> {
  const { data, error, response } = await api.PUT("/api/v1/me/digest", {
    credentials: "include",
    headers: authHeader(session),
    body: { on },
  });
  if (!response.ok || !data) throw new Error(detailOf(error, "Could not save the email setting"));
  return data.on;
}

/** The session's plan, "free" until known; anonymous is "free". Cached per
 * account for the tab so the header does not ask on every route. */
const planCache = new Map<string, "free" | "plus">();
export function usePlan(session: Session | null): "free" | "plus" {
  const [plan, setPlan] = useState<"free" | "plus">(session ? planCache.get(session.userId) ?? "free" : "free");
  useEffect(() => {
    if (!session) return setPlan("free");
    const cached = planCache.get(session.userId);
    if (cached) return setPlan(cached);
    let live = true;
    fetchMe(session)
      .then((m) => {
        const p = m.plan === "plus" ? "plus" : "free";
        planCache.set(session.userId, p);
        if (live) setPlan(p);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [session]);
  return plan;
}

/** Complete onboarding for the signed-in reader (name, profession, location,
 * languages ordered by preference, consent). Requires a verified session. */
export async function setProfile(
  session: Session,
  body: { name: string; profession: string; state: string | null; languages: string[]; consent: boolean },
): Promise<void> {
  const { error, response } = await api.POST("/api/v1/auth/profile", {
    credentials: "include",
    headers: authHeader(session),
    body,
  });
  if (!response.ok) throw new Error(detailOf(error, "Could not save your profile"));
}

/** Reactive session: re-reads on sign-in/out (same tab) and on storage (other tabs). */
export function useSession(): Session | null {
  const [session, setSession] = useState<Session | null>(null);
  useEffect(() => {
    const sync = () => setSession(loadSession());
    sync();
    void adoptCookie();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return session;
}
