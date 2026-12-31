import { useSyncExternalStore } from "react";
import { canonicalUuid } from "./arc";
import { arrivedByTraversal, rememberEntry } from "./nav";
import { loadSession } from "./session";
import type { ResolvedStory } from "./storyMembership";

type Story = Extract<ResolvedStory, { kind: "verified" }>;
type Choice = { event: string; lens: string };
type Transfer = Choice & { origin: string; story: string; slug: string };

// An opaque history marker identifies *this visit* within this document only.
// Neither the URL nor browser storage carries a lens, credential or response.
const returns = new Map<string, Choice>();
let pending: Choice | Transfer | undefined;
let owner: string | undefined;

// Use the existing session identity. A frozen page can miss storage events
// while away, so check the owner again on a browser-cache restoration.
function currentOwner() { return loadSession()?.userId; }

function subscribe(notify: () => void) {
  const events = ["storage", "prism-session", "pageshow"];
  for (const event of events) window.addEventListener(event, notify);
  return () => {
    for (const event of events) window.removeEventListener(event, notify);
  };
}

export function useReadingOwner() {
  return useSyncExternalStore(subscribe, currentOwner, () => undefined);
}

// The router tree can arrive after a newer traversal. The browser address,
// not the pathname observed when that tree mounted, identifies the visit.
export function isReadingVisit(event: string, user?: string) {
  return location.pathname === `/story/${event}` && currentOwner() === user;
}

function subscribeToPath(notify: () => void) {
  window.addEventListener("popstate", notify);
  window.addEventListener("pageshow", notify);
  return () => {
    window.removeEventListener("popstate", notify);
    window.removeEventListener("pageshow", notify);
  };
}

export function useRecordPath() {
  return useSyncExternalStore(subscribeToPath, () => location.pathname, () => null);
}

function syncOwner() {
  const next = currentOwner();
  if (next !== owner) {
    owner = next;
    returns.clear();
    pending = undefined;
  }
  return owner;
}

export function cancelReadingIntent() { pending = undefined; }

// Next may keep the outgoing record mounted while loading a history entry.
// End its work synchronously, independently of the destination's pending intent.
export function watchReadingVisit(id: string, user: string | undefined, leave: () => void, resume: () => void) {
  const checkOwner = () => { if (currentOwner() !== user) leave(); };
  const controller = new AbortController();
  const { signal } = controller;
  // A section fragment can traverse history without leaving this record.
  window.addEventListener("popstate", () => {
    if (isReadingVisit(id, user)) resume();
    else leave();
  }, { signal });
  window.addEventListener("pageshow", event => {
    if (event.persisted && isReadingVisit(id, user)) resume();
  }, { signal });
  window.addEventListener("pagehide", leave, { signal });
  window.addEventListener("storage", checkOwner, { signal });
  window.addEventListener("prism-session", checkOwner, { signal });
  return () => controller.abort();
}

if (typeof window !== "undefined") {
  window.addEventListener("prism-session", syncOwner);
  window.addEventListener("storage", syncOwner);
  window.addEventListener("pageshow", syncOwner);
  window.addEventListener("pagehide", cancelReadingIntent);
  // A traversal is a single intent. A later refresh on the same URL, even
  // with the same history marker, is not another request for a paid read.
  window.addEventListener("popstate", () => {
    syncOwner();
    pending = returns.get(history.state?.prismReading);
  });
  document.addEventListener("click", cancelReadingIntent, true);
}

export function rememberReading(event: string, lens: string, user?: string) {
  if (syncOwner() !== user || !isReadingVisit(event, user)) return;
  const previous = history.state?.prismReading;
  if (previous) returns.delete(previous);
  if (lens === "reader") return;
  const key = crypto.randomUUID();
  returns.set(key, { event, lens });
  if (returns.size > 64) returns.delete(returns.keys().next().value!);
  rememberEntry({ prismReading: key });
}

function connects(story: Story, current: string, other: string) {
  return current !== other && story.selected?.id === current &&
    story.members.some(m => m.id === current && m.is_current) &&
    story.members.some(m => m.id === other && !m.is_current);
}

// Called only by Next's same-tab onNavigate on a labelled timeline link.
export function carryReading(story: Story, event: string, target: string, lens: string, user?: string) {
  const origin = canonicalUuid(event);
  if (syncOwner() !== user || !origin || !isReadingVisit(origin, user) || !connects(story, origin, target)) return;
  const intent = { origin, event: target, story: story.id, slug: story.slug, lens };
  pending = intent;
  window.setTimeout(() => { if (pending === intent) cancelReadingIntent(); }, 30000);
}

export function takeReading(event: string, user?: string) {
  if (syncOwner() !== user || !isReadingVisit(event, user)) return;
  const traversal = arrivedByTraversal();
  const intent = pending;
  if (!intent || intent.event !== event) return;
  cancelReadingIntent();
  if ("origin" in intent) {
    if (!traversal && !location.search && intent.event === canonicalUuid(event)) return intent;
  } else if (traversal) {
    return intent;
  }
}

export function acceptsReading(intent: Choice | Transfer, story: Story | null) {
  if (!("origin" in intent)) return true;
  return story?.id === intent.story && story.slug === intent.slug && connects(story, intent.event, intent.origin);
}
