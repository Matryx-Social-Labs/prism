import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { fetchBrief, fetchQuestions, type BriefResult, type EventDetail } from "@/lib/api";
import { lensMeta, useLenses } from "@/lib/lenses";
import { acceptsReading, isReadingVisit, rememberReading, takeReading, watchReadingVisit } from "@/lib/readingNavigation";
import { loadSession } from "@/lib/session";
import type { ResolvedStory } from "@/lib/storyMembership";

type Request = { lens: string; compare: boolean; explicit: boolean };
type Answer = Extract<BriefResult, { state: "ok" }>;
type Notice = Exclude<BriefResult, Answer> | { state: "loading" } | { state: "writing"; facts: Answer["facts"] };
const general: Request = { lens: "reader", compare: false, explicit: false };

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
  const [scan, setScan] = useState<string>();
  const counted = useRef(new Set<string>());
  const active = useRef<AbortController | null>(null);
  const entry = useRef<ReturnType<typeof takeReading> | null>(null);

  const suggestions = useRef<AbortController | null>(null);
  const present = useRef(false);
  const article = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    present.current = isReadingVisit(event.id, user);
    if (article.current) article.current.inert = !present.current;
    const abort = () => {
      present.current = false;
      active.current?.abort();
      suggestions.current?.abort();
    };
    const stop = watchReadingVisit(event.id, user, () => {
      // A suspended router transition can leave the departing DOM on screen.
      if (article.current) article.current.inert = true;
      entry.current = undefined;
      abort();
    }, () => {
      if (present.current) return;
      present.current = true;
      if (article.current) article.current.inert = false;
      // A restored document accepts fresh choices, never a suspended request.
      if (active.current?.signal.aborted) {
        active.current = null;
        setRequest(null);
        setNotice(undefined);
      }
    });
    return () => {
      stop();
      abort();
    };
  }, [event.id, user]);

  const currentVisit = useCallback(() => present.current && isReadingVisit(event.id, user), [event.id, user]);

  function count(lens: string, locked: boolean) {
    if (counted.current.has(lens)) return;
    counted.current.add(lens);
    track("Lens", { lens, locked });
  }

  function choose(lens: string, compare = false) {
    if (!offered.some(m => m.slug === lens) || !currentVisit()) return;
    entry.current = undefined;
    active.current?.abort();
    setScan(undefined);
    if (!compare) setPair(undefined);
    setNotice(undefined);
    if (!compare && (notice?.state === "limit" || notice?.state === "signin_required")) {
      rememberReading(event.id, primary.lens, user);
    }
    if (lens === primary.lens && primary.brief) {
      setRequest(null);
      if (lens === "reader" && request) count(lens, false);
    } else if (lens === "reader" && reader.brief) {
      setScan(lens);
      if (compare) setPair(reader);
      else {
        setPrimary(reader);
        rememberReading(event.id, lens, user);
        count(lens, false);
      }
      setRequest(null);
    } else {
      setRequest({ lens, compare, explicit: true });
    }
  }

  // Consume the one-shot intent at mount, then wait for both independent
  // checks. A manual selection while they resolve always wins.
  useEffect(() => {
    if (!currentVisit()) return;
    if (entry.current === null) entry.current = takeReading(event.id, user);
    const intent = entry.current;
    if (!intent || !registry.length || ("origin" in intent && route === undefined)) return;
    entry.current = undefined;
    if (acceptsReading(intent, route?.kind === "verified" ? route : null)) choose(intent.lens);
  });

  useEffect(() => {
    if (!request || !currentVisit()) return;
    const { lens, compare, explicit } = request;
    const token = loadSession()?.token;
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    const stale = () => signal.aborted || !currentVisit();
    async function read() {
      setNotice({ state: "loading" });
      let answer = await fetchBrief(event.id, lens, token, false, signal);
      if (stale()) return;
      if (explicit && answer?.state === "ok" && answer.lens === lens && answer.pending) {
        setNotice({ state: "writing", facts: answer.facts });
        answer = await fetchBrief(event.id, lens, token, true, signal);
        if (stale()) return;
      }
      if (!answer || (answer.state === "ok" && answer.lens !== lens)) {
        setNotice({ state: "failed" });
        return;
      }
      if (!explicit && (answer.state === "limit" || answer.state === "signin_required")) {
        setNotice({ state: "unavailable" });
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
      if (explicit) setScan(lens);
      if (compare) setPair(answer);
      else {
        setPrimary(answer);
        if (explicit) rememberReading(event.id, lens, user);
      }
      setRequest(null);
      setNotice(undefined);
    }
    read().catch(() => { if (!stale()) setNotice({ state: "failed" }); }).finally(() => {
      // Only an unfinished request should be discarded on a persisted return.
      // A settled wall still explains the reader's explicit selection.
      if (active.current === controller && !signal.aborted) active.current = null;
    });
    return () => controller.abort();
  }, [request, event.id, currentVisit, user]);

  // Only an authorized primary reading changes Ask's suggestions.
  useEffect(() => {
    if (!currentVisit()) return;
    const controller = new AbortController();
    suggestions.current = controller;
    setQuestions([]);
    fetchQuestions(event.id, primary.lens, loadSession()?.token, 300, controller.signal).then(qs => {
      if (!controller.signal.aborted && currentVisit()) setQuestions(qs);
    }).catch(() => {});
    return () => controller.abort();
  }, [event.id, primary.lens, currentVisit]);

  return { article, currentVisit, offered, primary, pair, request, notice, choose, scan, questions };
}
