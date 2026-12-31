"use client";

import { Ago } from "@/components/Ago";
import Link from "next/link";
import { cancelReadingIntent, carryReading, useReadingOwner, useRecordPath } from "@/lib/readingNavigation";
import { coverageSources, reportEvidence } from "@/lib/sources";
import { reportUrl } from "@/lib/images";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { type BriefResult, type CyberLens, type EventDetail, type FinanceLens, type OutletRef, type RecordCorrection, type RecordVersion } from "@/lib/api";
import { headlineByline } from "@/lib/headline";
import { useStateNames } from "@/lib/useStateName";
import { useRouter } from "next/navigation";

import { useReadings } from "@/components/story/useReadings";
import { ArrowDown, ArrowUpRight, ChevronDown, ReaderIcon, ArrowUp, Dash, ForwardArrow } from "@/components/icons";
import { loadProfile } from "@/lib/profile";
import { AskPanel } from "@/components/AskPanel";
import { UpgradeSheet } from "@/components/UpgradeSheet";
import type { Phase } from "@/components/AskBar";
import { AskContext, type AskOpen } from "@/components/AskContext";
import { SelectionAsk } from "@/components/SelectionAsk";
import { CoverageBar, CoverageLegend, MonogramStack, languagesOf } from "@/components/Coverage";
import { monitoredText } from "@/lib/coverage";
import { confidenceWords } from "@/lib/reading";
import { EntityMark } from "@/components/EntityText";
import { StatusPill } from "@/components/StatusPill";
import { ReportProblem } from "@/components/ReportProblem";
import { ArrivalNote, ReaderQuestion } from "@/components/story/ReaderPrompts";
import { RecordHistory, correctionNotes } from "@/components/RecordHistory";
import { StoryRoute, storyPosition, useStoryRoute } from "@/components/StoryRoute";
import { RelatedRoutes } from "@/components/RelatedRoutes";
import { FollowUps } from "@/components/FollowUps";
import { Said } from "@/components/Said";
import { Clips, PODCAST_CLIPS } from "@/components/Clips";
import { visibleXPosts, XPosts } from "@/components/XPosts";
import { SectionHead as Head } from "@/components/SectionHead";
import { groupOutlets, OriginalReports, OutletDirectory, OutletReports, RecordReports, ReportLanguages } from "@/components/story/ReportEvidence";
import { ReaderSheet } from "@/components/story/Sheet";
import { PhotoDeck } from "@/components/PhotoDeck";
import { ReadingKey } from "@/components/ReadingKey";
import { ReaderButton } from "@/components/reader/Actions";
import { detectScript, headlineLang, textAttrs } from "@/lib/languages";
import { briefParts, BriefText, ListenBox, useNarration } from "@/components/BriefPlayer";
import { FollowSignals } from "@/components/FollowSignals";
import { Impacts } from "@/components/story/Impacts";
import { lensVars, recordLenses, revealReading, LensBrief, LensLocked, LensSwitch, LensUsed, LensWriting } from "@/components/story/LensBrief";
import { jumpTo, useCorrectionLink, useSectionEntry, type NavItem } from "@/components/story/StoryNav";
import { StoryActionBar } from "@/components/story/StoryActionBar";
import { canonicalUuid, isStorySlug, publication } from "@/lib/arc";
import { billingDay, istTime, newsTime } from "@/lib/dateline";
import { entityHref, entityRel, markEntities } from "@/lib/entities";
import { stateByCode, stateBySlug, stateName } from "@/lib/regions";
import { subjectTrail, type TrailStep } from "@/lib/sectors";
import { firstReportedAt, followRel, recordCoverage } from "@/lib/seo";
import { SubjectTrail } from "@/components/reading/parts";
import { isReported } from "@/lib/quotes";

import "./story/record.css";

function regionName(code: string): string {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}


// Let prose wrap naturally. Keep a few words with a name only when its
// touch target crosses a previous one, then reserve full rows if needed.
function RecordLead({ text, entities, claims }: {
  text: string;
  entities: EventDetail["entities"];
  claims: EventDetail["claims"];
}) {
  const paragraph = useRef<HTMLParagraphElement>(null);
  const missed = useRef<Element | null>(null);
  const segments = useMemo(() => markEntities(text, entities), [text, entities]);
  useLayoutEffect(() => {
    const box = paragraph.current!;
    const links = Array.from(box.querySelectorAll<HTMLElement>(".p-ent"));
    // Leads with a detected script already reserve full rows in CSS.
    if (links.length < 2 || box.parentElement?.lang) return;
    const phrases = links.map(link => link.closest(".record-phrase"));
    const reset = () => {
      delete box.dataset.wrap;
      for (const phrase of phrases) phrase?.removeAttribute("data-keep");
    };
    const bounds = () => links.map(link => link.getBoundingClientRect());
    const crosses = (r: DOMRect, i: number, rects: DOMRect[]) => rects.some((other, j) =>
      j < i && other.bottom > r.top && other.top < r.bottom && other.right > r.left && other.left < r.right);
    const fit = () => {
      reset();
      const natural = bounds();
      const crossed = phrases.filter((_, i) => crosses(natural[i], i, natural));
      if (!crossed.length) return;
      if (crossed.includes(null)) {
        box.dataset.wrap = "dense";
        return;
      }
      for (const phrase of crossed) phrase?.setAttribute("data-keep", "");
      // A phrase that pushes a name to another line defeats the purpose.
      const grouped = bounds();
      if (grouped.some(crosses) || grouped.some((r, i) => r.bottom > natural[i].bottom + 1)) {
        reset();
        box.dataset.wrap = "dense";
      }
    };
    fit();
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    });
    observer.observe(box);
    for (const link of links) observer.observe(link);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      reset();
    };
  }, [segments]);

  // Chromium can emulate a hover from mouseout on the previous
  // element, before either mouseover or click on a snapped touch.
  const allowHover = () => !missed.current;
  const words = [];
  let consumed = 0;
  let phrase = "";
  for (const [i, { text, entity }] of segments.entries()) {
    const next = segments[i + 1];
    if (!entity) {
      const plain = text.slice(consumed);
      phrase = i > 0 && next?.entity ? plain.match(/(?:^|\s)(\S+\s+(?:\S+\s+)?)$/u)?.[1] ?? "" : "";
      words.push(plain.slice(0, plain.length - phrase.length));
      continue;
    }
    // Closing punctuation travels with the name but stays outside the link.
    const suffix = next && !next.entity ? next.text.match(/^[\p{Pe}\p{Pf}\p{Po}]+/u)?.[0] ?? "" : "";
    consumed = suffix.length;
    const mark = <EntityMark key={i} allowHover={allowHover} label={text} entity={entity} claims={claims} />;
    const term = suffix ? <span key={i} className="record-term">{mark}{suffix}</span> : mark;
    words.push(phrase ? <span key={i} className="record-phrase">{phrase}{term}</span> : term);
    phrase = "";
  }
  const clearMiss = () => { missed.current = null; };
  return (
    <p ref={paragraph}
      onPointerOver={clearMiss}
      onPointerCancel={clearMiss}
      onKeyDown={clearMiss}
      onPointerDown={e => {
        clearMiss();
        const target = e.target as Element;
        if (e.pointerType !== "touch" || !target.matches(".p-ent")) return;
        // Suppress touch focus before the first tap opens the card. As on
        // the photo, Chromium can snap a tap outside the link onto it.
        e.preventDefault();
        if (!target.contains(document.elementFromPoint(e.clientX, e.clientY))) missed.current = target;
      }}
      onClickCapture={e => {
        if (e.target === missed.current) {
          clearMiss();
          e.preventDefault();
          e.stopPropagation();
        }
      }}>
      {words}
    </p>
  );
}

/** Registered-source facts from the event's own report list (one per report). */
function outletsOf(sources: EventDetail["sources"]): OutletRef[] {
  return sources
    .filter((s) => s.code && s.origin && (s.publisher || s.source_slug))
    .map((s) => ({ slug: s.source_slug, publisher: s.publisher || s.source_slug, name: s.source_name, code: s.code!, origin: s.origin!, language: s.language ?? null, domain: s.publisher ? s.domain : null }));
}

/**
 * `hubs`: which state hubs ask to be indexed (code → yes), from the story page;
 * a region chip links its hub only then, and a state's own name follows it no
 * further than the hub does (audit 02, P1-1). Absent: region chips stay plain.
 */
type RecordProps = { event: EventDetail; checkedAt?: string | null; trail?: TrailStep[]; hubs?: Record<string, boolean> };

type VisitProps = RecordProps & {
  owner?: string;
  initialRecord: React.RefObject<string | null>;
  sectionEntry: ReturnType<typeof useSectionEntry>;
};

export function StoryView(props: RecordProps) {
  const { event } = props;
  const owner = useReadingOwner();
  // Consume direct fragments once, even if sign-in remounts the reading.
  const initialRecord = useRef<string | null>(null);
  const sectionEntry = useSectionEntry(event.id);
  // Never reuse private readings across owners, revisions or a change to
  // the source positions that bind the evidence on this record.
  const revision = JSON.stringify([event.id, owner, event.last_updated_at, event.story_slug,
    event.available_lenses, event.sources.map(s => s.article_id)]);
  return <RecordVisit key={revision} {...props} owner={owner} initialRecord={initialRecord} sectionEntry={sectionEntry} />;
}

// Back and Forward can overtake a slow Next response. Hide the stale tree
// immediately. A tree that was already visible is just departing. Only a
// newly committed wrong record needs a corrective navigation.
function RecordVisit(props: VisitProps) {
  const path = useRecordPath();
  const router = useRouter();
  const expected = `/story/${props.event.id}`;
  const wasVisible = useRef(false);
  const attempted = useRef(false);
  useLayoutEffect(() => {
    if (location.pathname === expected) wasVisible.current = true;
  }, [path, expected]);

  const mismatch = path?.startsWith("/story/") && path !== expected;
  useEffect(() => {
    if (!path || !mismatch || wasVisible.current || attempted.current || !canonicalUuid(path.slice("/story/".length))) return;
    const timer = window.setTimeout(() => {
      if (location.pathname !== path || wasVisible.current) return;
      attempted.current = true;
      cancelReadingIntent();
      router.replace(path + location.search + location.hash, { scroll: false });
    }, 100);
    return () => window.clearTimeout(timer);
  }, [mismatch, path, router]);

  if (mismatch) return (
    <article data-reader="" className="record-page">
      <p id="record-title" role="status" className="record-wrap">Opening record…</p>
    </article>
  );
  return <RecordPage {...props} />;
}

function RecordPage({ event, checkedAt, trail, hubs, owner, initialRecord, sectionEntry }: VisitProps) {
  // Keep citation numbers in API order, including gaps left by duplicate reports.
  const evidence = useMemo(() => reportEvidence(event.sources), [event.sources]);
  const { index: sourceIndex, outlets: outletCount } = evidence;
  const coverage = recordCoverage(evidence);
  const sources = useMemo(() => event.sources.filter((s, i) => sourceIndex.get(s.article_id) === i + 1), [event.sources, sourceIndex]);
  // `?? []` is load-bearing: the web and the API deploy from two pipelines and
  // /events is cached 60s, so a new page meets an old payload for a window.
  const claims = event.claims ?? [];
  const statementCount = claims.reduce((n, sp) => n + sp.claims.length, 0);
  // Quotes and reported words are counted apart (founder decision 28 Sep): the
  // section menu counts quotes, or reported words when there are none.
  const reportedCount = claims.reduce((n, sp) => n + sp.claims.filter(isReported).length, 0);
  const quoteCount = statementCount - reportedCount;
  const { news, feeds } = useMemo(() => coverageSources(sources), [sources]);
  const outlets = outletsOf(feeds);
  const languages = languagesOf(news.filter((s) => s.publisher || s.language).map((s) => ({ language: s.language ?? null })));

  const route = useStoryRoute(event.story_slug, event.id);
  const { article, currentVisit, offered: available, primary, pair, request, notice, choose, scan, questions } = useReadings(event, owner, route);
  const offered = recordLenses(available);
  const lens = primary.lens;
  const meta = offered.find(m => m.slug === lens)!;
  const pending = offered.find(m => m.slug === request?.lens);
  const comparison = offered.find(m => m.slug === pair?.lens);
  const gated = notice?.state === "limit" || notice?.state === "signin_required";
  const [versions, setVersions] = useState<RecordVersion[] | null>(null);
  const [comparing, setComparing] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const router = useRouter();
  const [myRegion, setMyRegion] = useState<string | null>(null);
  // Country codes and the 33 hub states resolve locally (lib/regions), so their
  // chips are in the server HTML; any other state code needs the regions list,
  // and until it arrives the code is left out rather than printed raw.
  const stateNames = useStateNames(event.regions);
  const regionChips = event.regions
    .map((code, i) => ({ code, label: stateName(code) ?? stateNames[i] ?? code }))
    .filter((r) => !/^[A-Z]{2}-[A-Z0-9]{1,3}$/.test(r.label))
    .map((r) => ({ code: r.code, label: r.label.includes("-") ? r.label : regionName(r.label) }));
  // The cast, with a state's own name as indexable as its hub: its link goes there (lib/entities.entityHref).
  const cast = useMemo(
    () => event.entities.map((en) => {
      const hub = en.slug ? stateBySlug(en.slug) : null;
      return hub && hubs ? { ...en, indexable: hubs[hub.code] === true } : en;
    }),
    [event.entities, hubs],
  );
  useEffect(() => { setMyRegion(loadProfile()?.region ?? null); }, []);

  const coverageEntries = Object.entries(event.coverage?.origins ?? {}).sort((a, b) => b[1] - a[1]);
  const coveredOrigins = coverageEntries.map(([iso]) => iso);
  const gapText =
    myRegion && coverageEntries.length > 0 && !coveredOrigins.includes(myRegion)
      ? `No ${regionName(myRegion)} outlet has covered this yet.`
      : null;
  const routeStory = route?.kind === "verified" ? route : null;
  const position = routeStory && storyPosition(routeStory).label;
  // While the status is unknown, the server-rendered link makes no claim.
  const routeSlug = route === undefined ? event.story_slug : route?.slug;

  const sourceCount = sources.length;
  const firstReported = firstReportedAt(event, evidence);
  const byline = sourceCount > 0 && headlineByline({ headline_by: event.headline_by, sources });
  const firstStamp = firstReported && `${billingDay(firstReported, { tag: false })} · ${istTime(firstReported)} IST`;
  const original = sourceCount === 1 && reportUrl(sources[0].url) ? sources[0].url : null;
  const summary = event.summary?.trim();
  const showSummary = summary && summary !== event.title.trim() && summary !== event.lens_briefs?.reader?.trim();
  // The projection can bound a report window. A rebuild only dates a legacy
  // record when neither the projection nor its reports carry a publication.
  const updatedAt = newsTime({
    latest_published_at: publication(event.projection?.latest_published_at) ?? evidence.latest,
    last_updated_at: event.last_updated_at,
  });
  // Where the record sits, root first (lib/sectors.subjectTrail; the page passes it labelled).
  const place = trail ?? subjectTrail(event.subject_path, null, event.sector);
  const subject = place.at(-1);
  const reportOpener = useRef<HTMLElement>(null);
  const [allSources, setAllSources] = useState(false);
  const [directory, setDirectory] = useState(false);
  const [revisedNotes, setRevisedNotes] = useState<RecordCorrection[]>();
  const notes = useMemo(() => correctionNotes(event.corrections, revisedNotes, event.id), [event.corrections, revisedNotes, event.id]);
  const groups = useMemo(() => groupOutlets(feeds), [feeds]);
  const hasCoverage = groups.length > 0;
  const clips = PODCAST_CLIPS ? event.clips ?? [] : [];
  // Gated here, not inside the component: a section head with nothing under it
  // would advertise the kill switch.
  const xposts = visibleXPosts(event.x_posts);
  const [askOpen, setAskOpen] = useState(false);
  const navItems: NavItem[] = [
    { id: "lens-brief", label: "The brief" },
    ...(routeStory ? [{ id: "route", label: "Story timeline" }] : []),
    ...(hasCoverage ? [{ id: "sources", label: "Coverage", count: outletCount ?? undefined }] : []),
    ...(clips.length > 0 ? [{ id: "heard", label: "Podcasts", count: clips.length }] : []),
    ...(statementCount > 0 ? [{ id: "said", label: quoteCount ? "Quotes" : "Reported speech", count: quoteCount || reportedCount }] : []),
    ...(xposts.length > 0 ? [{ id: "on-x", label: "On X" }] : []),
    ...(notes.length ? [{ id: "history", label: "Correction" }] : []),
    { id: "record-about", label: "About this record" },
  ];

  useCorrectionLink(sectionEntry, !askOpen && notes.length > 0, route !== undefined ? navItems : undefined, currentVisit);
  useEffect(() => {
    // A same-record link from Ask needs the full-width article before anchoring.
    if (!askOpen && sectionEntry.pending.current && route !== undefined && currentVisit()) {
      sectionEntry.pending.current(navItems);
    }
  });

  const [expanded, setExpanded] = useState<string>();
  useLayoutEffect(() => {
    if (expanded && expanded !== lens && expanded !== pair?.lens) setExpanded(undefined);
  }, [expanded, lens, pair?.lens]);
  const [askPhase, setAskPhase] = useState<Phase>("breathing");
  // What opened Ask and with what (AskContext); the nonce makes a repeat new.
  const [askRequest, setAskRequest] = useState<(AskOpen & { nonce: number }) | null>(null);
  const openAsk = useCallback((o: AskOpen) => {
    setExpanded(undefined);
    // Originals can be stacked over the directory or a quote inspection.
    // Dismiss their native top layers before focusing the conversation.
    setAllSources(false);
    setDirectory(false);
    if (o.via === "bar" || o.via === "selection") {
      article.current?.querySelector("#said dialog[open]")?.dispatchEvent(new Event("cancel", { cancelable: true }));
    }
    setAskRequest(last => ({ ...o, nonce: (last?.nonce ?? 0) + 1 }));
    setAskOpen(true);
  }, [article]);
  useEffect(() => {
    if (!currentVisit() || initialRecord.current === event.id) return;
    initialRecord.current = event.id;
    if (location.hash === "#ask") openAsk({ via: "bar" });
  }, [currentVisit, event.id, initialRecord, openAsk]);

  // Only a deliberate switch can reveal text. Never pull a reader back
  // after they scroll or navigate while a request is in flight.
  const reveal = useRef<{ lens: string; cancel: AbortController } | null>(null);
  useLayoutEffect(() => () => reveal.current?.cancel.abort(), []);
  useLayoutEffect(() => {
    const intent = reveal.current;
    if (!intent) return;
    if (request) {
      if (notice && notice.state !== "loading" && notice.state !== "writing") intent.cancel.abort();
      return;
    }
    // The child finishes fitting this page in its layout effect.
    const frame = requestAnimationFrame(() => {
      if (!intent.cancel.signal.aborted && intent.lens === lens && currentVisit() && article.current) {
        revealReading(article.current);
      }
      intent.cancel.abort();
    });
    return () => cancelAnimationFrame(frame);
  }, [article, currentVisit, lens, request, notice]);

  function pickLens(slug: string) {
    if (!currentVisit()) return;
    reveal.current?.cancel.abort();
    if (slug !== lens) {
      narration.stop();
      const cancel = new AbortController();
      reveal.current = { lens: slug, cancel };
      cancel.signal.onabort = () => { reveal.current = null; };
      for (const type of ["scroll", "wheel", "touchstart", "pointerdown", "keydown", "pagehide", "popstate"]) {
        window.addEventListener(type, () => cancel.abort(), { passive: true, signal: cancel.signal });
      }
    }
    setComparing(false);
    choose(slug);
  }

  // Numeric shortcuts follow the visible order. Leave typing and overlays alone.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.repeat || e.defaultPrevented ||
          document.querySelector('[role="dialog"], dialog[open]')) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      const idx = Number(e.key) - 1;
      if (!Number.isInteger(idx) || idx < 0 || idx >= offered.length || !currentVisit()) return;
      e.preventDefault();
      pickLens(offered[idx].slug);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offered]);
  const readingPages = useRef(new Map<string, number>());
  const { brief, points } = primary;
  // A missing embedded General can arrive from the public reader endpoint.
  // Keep that baseline within this keyed record, never a specialist answer.
  const [general, setGeneral] = useState(event.lens_briefs?.reader);
  const publicText = lens === "reader" ? brief : pair?.lens === "reader" ? pair.brief : null;
  if (publicText && publicText !== general) setGeneral(publicText);
  const parts = useMemo(() => briefParts(brief ?? "", points), [brief, points]);
  const second = useMemo(() => pair && briefParts(pair.brief ?? "", pair.points), [pair]);
  const narrationKey = useMemo(() => JSON.stringify([lens, brief, points]), [lens, brief, points]);
  const narration = useNarration(parts, narrationKey, currentVisit);

  // A place links its state's hub only when the hub asks to be indexed (audit
  // 02, P1-1); other places stay plain. The cast links out (audit H29 — these
  // chips used to point at /search, which is noindex). The slug is the
  // server's: identity is folded there, not here.
  const namedIn: { label: string; href: string | null; rel?: "nofollow" }[] = [
    ...regionChips.map((r) => {
      const hub = stateByCode(r.code);
      return { label: r.label, href: hub && hubs?.[r.code] ? `/state/${hub.slug}` : null };
    }),
    ...cast.map((en) => ({ label: en.name, href: en.slug ? entityHref(en.slug) : null, rel: entityRel(en) })),
  ].filter((x, i, all) => all.findIndex((y) => y.label === x.label) === i);
  const coverageLine = (
    <>
      {coverageEntries.length > 0 && (
        <span>
          {coverageEntries.length === 1 ? <>All filed from <b className="font-semibold" style={{ color: "var(--ink)" }}>{regionName(coverageEntries[0][0])}</b></> : <>Filed from {coverageEntries.map(([iso, n]) => `${regionName(iso)} ×${n}`).join(", ")}</>}
          {(event.coverage?.unknown ?? 0) > 0 && <> · {event.coverage!.unknown} of unknown origin</>}
        </span>
      )}
      {gapText && <span className="inline-flex items-center gap-2"><Dash /> {gapText}</span>}
      {event.coverage?.single_origin && <span className="font-mono text-[11px]" style={{ color: "var(--ink-3)" }}>Single origin</span>}
    </>
  );

  const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
  const reportWord = plural(sourceCount, "report", "reports");
  // By masthead, as the header counts: The Times of India and its Delhi desk are one outlet.
  const reportMap = useMemo(() => new Map(sources.map(s => [s.article_id, s])), [sources]);
  const outletOf = (id: string) => reportMap.get(id);
  function openReportSheet(from: HTMLElement) {
    reportOpener.current = from;
    setAllSources(true);
  }

  function lensFacts(lens: string, facts: Extract<BriefResult, { state: "ok" }>["facts"]) {
    if (!facts) return null;
    const cyber = lens === "cyber" ? facts as CyberLens : null;
    const finance = lens === "markets" ? facts as FinanceLens : null;
    const cvss = cyber?.cvss ?? {};
    const exploitation = cyber?.exploitation ?? {};
    return (
      <>
        {cyber && (
          <div className="grid gap-3.5">
            <div className="flex flex-wrap items-center gap-2">
              {(cyber.cve_ids ?? []).slice(0, 3).map(cve => <span key={cve}>{cve}</span>)}
              {cvss.score != null && <span className="p-badge font-mono" style={{ background: "var(--lens-soft)", color: "var(--lens)" }}>CVSS {cvss.score.toFixed(1)}</span>}
              {exploitation.kev_listed && <span className="p-badge font-mono" style={{ background: "var(--lens-soft)", color: "var(--lens)" }}>KEV listed</span>}
              {exploitation.poc_public && <span className="p-badge font-mono" style={{ background: "var(--lens-soft)", color: "var(--lens)" }}>PoC public</span>}
              {cvss.vector && <span className="p-count" style={{ overflowWrap: "anywhere" }}>{cvss.vector}</span>}
            </div>
            {(cyber.affected ?? []).length > 0 && (
              <div>
                <h3 className="p-eyebrow mb-1.5">Affected products</h3>
                <ul className="grid gap-1" style={{ font: "var(--t-body-s)", color: "var(--ink-2)" }}>
                  {(cyber.affected ?? []).map((a, i) => (
                    <li key={i}>
                      {a.vendor} {a.product}{" "}
                      {a.versions && <span className="font-mono text-xs">({a.versions})</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {cyber.remediation?.action && (
              <div className="rounded-[var(--r-md)] px-4 py-3" style={{ background: "var(--lens-soft)", color: "var(--ink)", font: "var(--t-body-s)" }}>
                <strong>Required action:</strong> {cyber.remediation.action}
              </div>
            )}
            {(cyber.control_mapping ?? []).length > 0 && (
              <div className="p-hide-scroll overflow-x-auto">
                <table className="p-table">
                  <thead>
                    <tr><th>Framework</th><th>Control</th><th>Why it matters here</th></tr>
                  </thead>
                  <tbody>
                    {(cyber.control_mapping ?? []).map((cm, i) => (
                      <tr key={i}>
                        <td className="font-mono text-xs">{cm.framework}</td>
                        <td className="font-semibold">{cm.control}</td>
                        <td style={{ color: "var(--ink-2)" }}>{cm.relevance}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
        {finance && (
          <div className="grid gap-3">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11.5px]" style={{ color: "var(--ink-2)" }}>
              {(finance.tickers ?? []).map((t) => <span key={t} className="p-badge font-mono" style={{ background: "var(--lens-soft)", color: "var(--lens)" }}>{t}</span>)}
              {finance.catalyst && <span>catalyst · {finance.catalyst.replaceAll("_", " ")}</span>}
              {finance.price_impact?.direction && (
                <span className="inline-flex items-center gap-1">
                  · price read
                  <span className="inline-flex" aria-label={finance.price_impact.direction}>
                    {finance.price_impact.direction === "up" ? <ArrowUp /> : finance.price_impact.direction === "down" ? <ArrowDown /> : <Dash />}
                  </span>
                  {finance.price_impact.magnitude ?? ""}
                  {finance.price_impact.confidence != null && ` · ${confidenceWords(finance.price_impact.confidence)}`}
                </span>
              )}
            </div>
            <FollowSignals tickers={finance.tickers ?? []} sector={finance.sector ?? null} />
          </div>
        )}
      </>
    );
  }

  function reading(answer: typeof primary, content: typeof parts) {
    const { lens } = answer;
    const m = offered.find(item => item.slug === lens)!;
    return (
      <LensBrief key={lens} meta={m} flip={scan === lens} paired={comparing}>
        {lensFacts(lens, answer.facts)}
        {content.length ? (
          <BriefText parts={content} narration={answer === primary ? narration : undefined} positions={readingPages}
            full={expanded === lens} setExpanded={setExpanded}
            general={pair ? "" : general ?? ""}
            multiple={offered.length > 1}
            meta={m} pointsHeading={lens === "cyber" ? "What to check" : lens === "markets" ? "What to watch" : "What to watch next"}
            entities={cast} claims={claims} />
        ) : !request && <p>No General reading of this story yet.</p>}
      </LensBrief>
    );
  }

  const readingStatus = request && pending && notice && (
    <div className={notice.state === "loading" && brief ? "sr-only" : "grid min-w-0 gap-2 py-3"} role="status" style={lensVars(pending)}>
      {gated && <p className="reader-meta">{pending.short} reading</p>}
      {notice.state === "limit" ? (
        <LensUsed used={notice.used} limit={notice.limit} onPlus={() => setUpgradeOpen(true)} onReader={() => pickLens("reader")} />
      ) : notice.state === "signin_required" ? (
        <LensLocked meta={pending} used={notice.used} back={`/story/${event.id}`} onSignIn={() => router.push(`/signin?next=/story/${event.id}`)} />
      ) : notice.state === "writing" ? (
        <>{lensFacts(request.lens, notice.facts)}<LensWriting meta={pending} /></>
      ) : notice.state === "loading" ? (
        <p className="reader-meta">Checking the {pending.short} reading…</p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <p className="reader-meta">{notice.state === "failed" ? `Couldn’t load the ${pending.short} reading.` : `No ${pending.short} reading available yet.`}</p>
          <ReaderButton variant="text" label="Try again" onClick={() => choose(request.lens, request.compare)} />
        </div>
      )}
    </div>
  );

  return (
    <AskContext.Provider value={openAsk}>
      <article ref={article} data-reader="" className="record-page" style={lensVars(meta)} aria-labelledby="record-title">
        <StoryActionBar items={navItems} linked={isStorySlug(event.story_slug)} storyLink={routeSlug ?
          <Link href={`/trending/${routeSlug}`} prefetch={false} rel={followRel(route?.indexable)}>
            {routeStory ? "The whole story" : "Open the grouping"}
          </Link> : null} reports={sourceCount} askOpen={askOpen} phase={askPhase}
          onAsk={via => openAsk({ via })} url={`/story/${event.id}`} title={event.title} />
        <ArrivalNote className="record-wrap" />
        <header className="record-hero" id="record-top">
          <div className="record-copy">
            <SubjectTrail steps={place} className="hidden lg:block" />
            <div className="meta-line">
              {subject && <Link href={subject.href} className="record-subject flex lg:hidden">{subject.name}</Link>}
              {firstReported ? (
                <details className="record-date">
                  <summary aria-label={`First reported ${firstStamp} · Record details`}>
                    <time dateTime={firstReported}>{firstStamp}</time>
                    <ChevronDown size={14} />
                  </summary>
                  <span>Updated <Ago iso={updatedAt} /></span>
                  {byline && <p>{byline}</p>}
                </details>
              ) : <span>Updated <Ago iso={updatedAt} /></span>}
              {outletCount === 1 && !original && <StatusPill status="single" label="One source so far" />}
            </div>
            <h1 id="record-title" {...textAttrs(headlineLang(event.title))}>{event.title}</h1>
            {!firstReported && byline && <p className="record-byline">{byline}</p>}
            {showSummary && (
              <div className="record-dek" {...textAttrs(detectScript(summary))}
                onKeyDown={(e) => {
                  if (e.key !== "Escape") return;
                  // Return to the word before the card removes its focused action.
                  const card = (e.target as Element).closest('[role="tooltip"]');
                  if (card?.previousElementSibling instanceof HTMLElement) card.previousElementSibling.focus({ preventScroll: true });
                }}>
                <RecordLead text={summary} entities={cast} claims={claims} />
              </div>
            )}
            <div className="record-counts">
              {original && outletCount === 1 ? (
                <a href={original} target="_blank" rel="noopener noreferrer" aria-label={`One source so far · Open report from ${sources[0].source_name}`}>
                  <MonogramStack outlets={outlets} size={26} />
                  <span>One source so far</span> <ArrowUpRight size={15} />
                </a>
              ) : hasCoverage && coverage && (
                <button type="button" onClick={() => jumpTo("sources")}>
                  <MonogramStack outlets={outlets} size={26} />
                  {coverage} <ForwardArrow />
                </button>
              )}
              {position && <button type="button" className="route-jump" onClick={() => jumpTo("route")}
                aria-label={`Story timeline · Reading ${position}`}>
                <ReaderIcon name="timeline" size={17} /> Timeline · {position}
              </button>}
            </div>
          </div>
          <PhotoDeck hero sources={sources} />
        </header>

        <div className="record-body">
          <div className="record-overview">
            <section id="lens-brief" data-askable aria-label="The brief" className="mx-auto max-w-[var(--reading)]">
              <div className="brief-head">
                <h2>The brief</h2>
                <div className="brief-tools">
                  {offered.length > 1 && brief && (
                    <ReaderButton variant="text" icon="compare" label={comparing ? "Close comparison" : "Compare"}
                      aria-label={comparing ? "Close comparison" : "Compare perspectives"}
                      aria-expanded={comparing} onClick={() => {
                        choose(lens);
                        setComparing(!comparing);
                      }} />
                  )}
                  {brief && <ListenBox narration={narration} />}
                </div>
              </div>
              {offered.length > 1 && (
                <LensSwitch lenses={offered} value={lens} busy={!request?.compare && notice?.state === "loading" ? request?.lens : undefined}
                  isLocked={slug => gated && request?.lens === slug} onPick={pickLens} />
              )}
              {comparing && <div role="group" aria-label={`Compare ${meta.short} with`} className="flex flex-wrap items-center gap-2">
                <span className="reader-meta">Compare with</span>
                {offered.filter(m => m.slug !== lens).map(m => (
                  <ReaderButton key={m.slug} variant="chip" label={m.short} aria-label={`Compare with ${m.short}`}
                    aria-pressed={pair?.lens === m.slug} pendingLabel={m.short}
                    state={request?.compare && request.lens === m.slug && notice?.state === "loading" ? "pending" : "ready"}
                    onClick={() => choose(m.slug, true)} />
                ))}
              </div>}
              {comparing && <p className="reader-meta py-2">Both readings use the same reports. Each specialist reading may count toward your allowance.</p>}
              {readingStatus}
              <div id="record-reading" role="tabpanel" aria-label={meta.short}>
                <div className={pair ? "reading-pair" : undefined}>
                  {reading(primary, parts)}
                  {pair && second && reading(pair, second)}
                </div>
              </div>
              {brief && <p className="reader-meta brief-credit">Written by software{sourceCount ? ` from ${sourceCount} ${reportWord}` : ""}.</p>}
            </section>

            {routeStory && (
              <StoryRoute story={routeStory} options={offered} carry={lens !== "reader" && (!gated || request?.compare) ? {
                label: meta.short,
                navigate: target => carryReading(routeStory, event.id, target, lens, owner),
              } : undefined} />
            )}

            <OutletReports groups={groups} open={from => { reportOpener.current = from; setDirectory(true); }} />
          </div>
          <ReaderQuestion />
          {directory && <ReaderSheet expandable title="Coverage" onClose={() => setDirectory(false)} returnTo={reportOpener}>
            <OutletDirectory groups={groups} />
            <ReaderButton label={`View ${sourceCount} original ${reportWord}`} variant="text" aria-haspopup="dialog"
              onClick={e => openReportSheet(e.currentTarget)} />
          </ReaderSheet>}
          {allSources && <ReaderSheet expandable title="All reports" onClose={() => setAllSources(false)} returnTo={reportOpener}>
            <OriginalReports sources={sources} index={sourceIndex} />
          </ReaderSheet>}

          {/* ── From podcasts: what the news podcasts said, in their words ── */}
          {clips.length > 0 && (
            <section id="heard" className="record-section" aria-labelledby="heard-title">
              <Clips eventId={event.id} clips={clips} />
            </section>
          )}

          {statementCount > 0 && (
            <section id="said" data-askable className="record-section" aria-labelledby="said-title">
              <RecordReports.Provider value={{ reports: reportMap, openSheet: openReportSheet }}>
                <Said key={event.id} claims={claims} sourceIndex={sourceIndex} outletOf={outletOf} eventId={event.id}
                  totalQuotes={quoteCount} />
              </RecordReports.Provider>
            </section>
          )}

          {xposts.length > 0 && (
            <section id="on-x" className="record-section" aria-labelledby="on-x-title">
              <Head id="on-x-title" title="On X" />
              <div className="mt-3"><XPosts posts={xposts} /></div>
            </section>
          )}

          <RecordHistory eventId={event.id} corrections={notes}
            current={{ title: event.title, summary: event.summary, brief: event.lens_briefs?.reader, updated: event.last_updated_at }}
            onVersions={(loaded, updatedNotes) => {
              setVersions(loaded);
              setRevisedNotes(updatedNotes);
            }}
            feedback={<details id="report"><summary>Report a problem</summary>
              <ReportProblem context={{ sources: news, versions, updated: event.last_updated_at }} path={`/story/${event.id}`} />
            </details>}>
            {sourceCount > 0 && (
              <div className="record-provenance">
                <span>
                  {!!outletCount && <><Link href="/sources">{monitoredText(outletCount, event.monitored_outlets)}</Link> · </>}
                  {sourceCount} {reportWord}
                  {checkedAt && <> · checked <Ago iso={checkedAt} /></>}
                </span>
                {outlets.length > 0 && <ReadingKey />}
              </div>
            )}
            {outlets.length > 0 && (
              <>
                <CoverageBar outlets={outlets} size="lg" />
                <CoverageLegend outlets={outlets} />
              </>
            )}
            <ReportLanguages sources={news} languages={languages} count={evidence.languages} index={sourceIndex} />
            {(coverageEntries.length > 0 || gapText || event.coverage?.single_origin) && (
              <p className="reader-meta flex flex-wrap gap-x-4 gap-y-1">{coverageLine}</p>
            )}
            {namedIn.length > 0 && (
              <div>
                <h3 className="reader-meta mb-2 font-semibold">Named in the reports</h3>
                <div className="flex flex-wrap gap-1.5">
                  {namedIn.map((n) => n.href ? (
                    <Link key={n.label} href={n.href} rel={n.rel} className="p-chip">{n.label}</Link>
                  ) : (
                    <span key={n.label} className="p-chip">{n.label}</span>
                  ))}
                </div>
              </div>
            )}
            {sourceCount > 0 && <ReaderButton label={`View ${sourceCount} original ${reportWord}`} variant="text" aria-haspopup="dialog"
              onClick={e => openReportSheet(e.currentTarget)} />}
            {/* ── Why it matters ── */}
            {event.impacts.length > 0 && (
              <section id="so-what" className="record-section" aria-labelledby="sowhat-title">
                <Head id="sowhat-title" title="Why it matters" />
                <div className="mt-2"><Impacts impacts={event.impacts} entities={cast} claims={claims} /></div>
              </section>
            )}

            {/* ── Earlier and later: other records linked to this one as developments ── */}
            <FollowUps followUps={event.follow_ups} className="record-section" />

            {/* ── Related stories: different stories that touch this one ── */}
            {routeStory && (routeStory.related?.length ?? 0) > 0 && (
              <section className="record-section" aria-labelledby="related-title">
                <Head id="related-title" title="Related stories" />
                <div className="mt-2"><RelatedRoutes related={routeStory.related} /></div>
              </section>
            )}

            <Link href="/corrections">Corrections log</Link>
          </RecordHistory>
        </div>
      </article>

      {/* ── Ask — one sheet at every width. */}
      <AskPanel
        eventId={event.id}
        sourceCount={sourceCount}
        suggestedQuestions={questions}
        open={askOpen}
        onSectionEntry={sectionEntry.queue}
        onOpenChange={setAskOpen}
        onPhaseChange={setAskPhase}
        lensStyle={lensVars(meta)}
        launcher={false}
        request={askRequest}
        sources={event.sources}
      />
      {(!expanded || (expanded !== lens && expanded !== pair?.lens)) && <SelectionAsk sources={event.sources} />}
      {/* The lens wall a free account meets: Plus in place, then the lens re-asked. */}
      <UpgradeSheet
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        reason="lens-limit"
        used={notice?.state === "limit" ? notice.used ?? undefined : undefined}
        limit={notice?.state === "limit" ? notice.limit ?? undefined : undefined}
        lensName={pending?.short ?? comparison?.short ?? meta.short}
        back={`/story/${event.id}`}
        onSubscribed={() => {
          if (request && notice?.state === "limit") choose(request.lens, request.compare);
        }}
      />
    </AskContext.Provider>
  );
}
