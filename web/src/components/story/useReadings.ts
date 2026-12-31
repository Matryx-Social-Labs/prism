import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { fetchBrief, fetchQuestions, type BriefResult, type EventDetail } from "@/lib/api";
import { lensMeta, useLenses } from "@/lib/lenses";
import { acceptsReading, rememberReading, takeReading } from "@/lib/readingNavigation";
import { loadSession } from "@/lib/session";
import type { ResolvedStory } from "@/lib/storyMembership";

type Request = { lens: string; compare: boolean };
type Answer = Extract<BriefResult, { state: "ok" }>;
type Notice = Exclude<BriefResult, Answer> | { state: "loading" } | { state: "writing"; facts: Answer["facts"] };
const general: Request = { lens: "reader", compare: false };

// One mounted event revision and identity. The primary reading stays intact
// until a complete answer replaces it. A comparison never becomes the primary.
export function useReadings(event: EventDetail, user: string | undefined, route: ResolvedStory | null | undefined) {
  const registry = useLenses(true);
  const offered = [
    { ...(registry.find(m => m.slug === "reader") ?? lensMeta("reader")), short: "General" },
    ...registry.filter(m => m.slug !== "reader" && Array.isArray(event.available_lenses) && event.available_lenses.includes(m.slug)),
  ];
  const [reader, setReader] = useState<Answer>({
    state: "ok", lens: "reader", brief: event.lens_briefs?.reader ?? null,
    points: event.lens_points?.reader ?? [], cached: true, pending: false,
  });
  const [primary, setPrimary] = useState<Answer>(reader);
  const [pair, setPair] = useState<Answer>();
  const [request, setRequest] = useState<Request | null>(reader.brief ? null : general);
  const [notice, setNotice] = useState<Notice>();
  const [questions, setQuestions] = useState<string[]>([]);
  const [flipped, setFlipped] = useState(false);
  const counted = useRef(new Set<string>());
  const active = useRef<AbortController | null>(null);
  const entry = useRef<ReturnType<typeof takeReading> | null>(null);

  function count(lens: string, locked: boolean) {
    if (counted.current.has(lens)) return;
    counted.current.add(lens);
    track("Lens", { lens, locked });
  }

  function choose(lens: string, compare = false) {
    if (!offered.some(m => m.slug === lens) || user !== loadSession()?.userId) return;
    entry.current = undefined;
    active.current?.abort();
    setPair(undefined);
    setNotice(undefined);
    if (!compare && (notice?.state === "limit" || notice?.state === "signin_required")) {
      rememberReading(event.id, primary.lens, user);
    }
    if (lens === primary.lens && primary.brief) {
      setRequest(null);
      if (lens === "reader" && request) count(lens, false);
    } else if (lens === "reader" && reader.brief) {
      if (compare) setPair(reader);
      else {
        setFlipped(true);
        setPrimary(reader);
        rememberReading(event.id, lens, user);
        count(lens, false);
      }
      setRequest(null);
    } else {
      setRequest({ lens, compare });
    }
  }

  // Consume the one-shot intent at mount, then wait for both independent
  // checks. A manual selection while they resolve always wins.
  useEffect(() => {
    if (entry.current === null) entry.current = takeReading(event.id, user);
    const intent = entry.current;
    if (!intent || !registry.length || ("origin" in intent && route === undefined)) return;
    entry.current = undefined;
    if (acceptsReading(intent, route?.kind === "verified" ? route : null)) choose(intent.lens);
  });

  useEffect(() => {
    if (!request || user !== loadSession()?.userId) return;
    const { lens, compare } = request;
    const token = loadSession()?.token;
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    const stale = () => signal.aborted || user !== loadSession()?.userId;
    async function read() {
      setNotice({ state: "loading" });
      let answer = await fetchBrief(event.id, lens, token, false, signal);
      if (stale()) return;
      if (answer?.state === "ok" && answer.lens === lens && answer.pending) {
        setNotice({ state: "writing", facts: answer.facts });
        answer = await fetchBrief(event.id, lens, token, true, signal);
        if (stale()) return;
      }
      if (!answer || (answer.state === "ok" && answer.lens !== lens)) {
        setNotice({ state: "failed" });
        return;
      }
      if (answer.state !== "ok") {
        if (answer.state === "signin_required" || answer.state === "limit") {
          if (answer.state === "signin_required" && !counted.current.has(lens)) {
            track("Subscribe", { stage: "prompt", from: "lens-signin" });
          }
          count(lens, true);
          if (!compare) rememberReading(event.id, lens, user);
        }
        setNotice(answer);
        return;
      }
      if (!answer.brief?.trim() || answer.pending) {
        setNotice({ state: "unavailable" });
        return;
      }
      if (lens !== "reader") count(lens, false);
      else setReader(answer);
      if (compare) setPair(answer);
      else {
        setFlipped(lens !== "reader");
        setPrimary(answer);
        rememberReading(event.id, lens, user);
      }
      setRequest(null);
      setNotice(undefined);
    }
    read().catch(() => { if (!stale()) setNotice({ state: "failed" }); });
    return () => controller.abort();
  }, [request, event.id, user]);

  // Only an authorized primary reading changes Ask's suggestions.
  useEffect(() => {
    if (user !== loadSession()?.userId) return;
    const controller = new AbortController();
    setQuestions([]);
    fetchQuestions(event.id, primary.lens, loadSession()?.token, 300, controller.signal).then(qs => {
      if (!controller.signal.aborted && user === loadSession()?.userId) setQuestions(qs);
    }).catch(() => {});
    return () => controller.abort();
  }, [event.id, primary.lens, user]);

  return { offered, primary, pair, request, notice, choose, flipped, questions };
}
