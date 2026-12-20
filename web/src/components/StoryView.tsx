"use client";

import { Ago } from "@/components/Ago";
import Link from "next/link";
import { track } from "@/lib/analytics";
import { cameFromInside } from "@/lib/nav";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchBrief, fetchQuestions, type BriefResult, type CyberLens, type EventDetail, type FinanceLens, type OutletRef, type TrendingStoryDetail } from "@/lib/api";
import { headlineByline } from "@/lib/headline";
import { useStateNames } from "@/lib/useStateName";
import { useRouter } from "next/navigation";

import { lensMeta, useLenses } from "@/lib/lenses";
import { ArrowDown, ArrowLeft, ArrowUp, Dash, ForwardArrow, BackArrow } from "@/components/icons";
import { useSession } from "@/lib/session";
import { loadProfile } from "@/lib/profile";
import { AskPanel } from "@/components/AskPanel";
import { UpgradeSheet } from "@/components/UpgradeSheet";
import { AskBar } from "@/components/AskBar";
import { AskContext, type AskOpen } from "@/components/AskContext";
import { SelectionAsk } from "@/components/SelectionAsk";
import { CoverageBar, CoverageLegend, MonogramStack, coverageText, languageNames, languagesOf, publishers } from "@/components/Coverage";
import { monitoredText } from "@/lib/coverage";
import { confidenceWords } from "@/lib/reading";
import { EntityText } from "@/components/EntityText";
import { ShareButton } from "@/components/ShareButton";
import { CentredBrand } from "@/components/ui";
import { StatusPill } from "@/components/StatusPill";
import { ReportProblem } from "@/components/ReportProblem";
import { ArrivalNote, ReaderQuestion } from "@/components/story/ReaderPrompts";
import { RecordHistory } from "@/components/RecordHistory";
import { StoryRoute } from "@/components/StoryRoute";
import { RelatedRoutes } from "@/components/RelatedRoutes";
import { FollowUps } from "@/components/FollowUps";
import { Said } from "@/components/Said";
import { Clips } from "@/components/Clips";
import { X_POSTS, XPosts } from "@/components/XPosts";
import { SectionHead as Head } from "@/components/SectionHead";
import { SourceList, indexSources } from "@/components/SourceList";
import { PhotoDeck } from "@/components/PhotoDeck";
import { ReadingKey } from "@/components/ReadingKey";
import { detectScript, headlineLang, textAttrs } from "@/lib/languages";
import { Rail } from "@/components/Rail";
import { Reveal } from "@/components/Reveal";
import { BriefText, ListenBox, useNarration } from "@/components/BriefPlayer";
import { FollowSignals } from "@/components/FollowSignals";
import { ChangeTimeline } from "@/components/story/ChangeTimeline";
import { Impacts } from "@/components/story/Impacts";
import { LensBrief, LensLocked, LensSwitch, LensUsed, LensWriting } from "@/components/story/LensBrief";
import { ReadProgress, SectionRail, SectionTabs, jumpTo, type NavItem } from "@/components/story/StoryNav";
import { StoryActionBar } from "@/components/story/StoryActionBar";
import { istTime, shortDate } from "@/lib/dateline";
import { entityHref, entityRel } from "@/lib/entities";
import { stateByCode, stateBySlug, stateName } from "@/lib/regions";
import { subjectTrail, type TrailStep } from "@/lib/sectors";
import { firstReportedAt, followRel } from "@/lib/seo";
import { SubjectTrail } from "@/components/reading/parts";
import { isReported, quoteOutlets, saidCount } from "@/lib/quotes";
import { sentences } from "@/lib/sentences";

/**
 * The story record (Design System v2 · Pages v3 · Story). One order at every
 * width — Summary · Latest reports · Who said what · From podcasts · Posts on X · How it
 * unfolded · Why it matters · Who reported it · Ask about this story — each section only when the
 * record has its data, the nav counting what is there. The header answers
 * what happened, how current it is and how well supported before anything
 * else, with counted stats that jump to their section. The lens flip keeps its
 * mechanics (the locked flip, the gate, keys 1/2/3). Phone: back bar, sticky
 * section tabs, the Ask/Share thumb bar.
 * Desk: "On this story" beside the record, the reports and the named beside it.
 */

function regionName(code: string): string {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

const SOURCES_FOLD = 8;

/** Registered-source facts from the event's own report list (one per report). */
function outletsOf(event: EventDetail): OutletRef[] {
  return event.sources
    .filter((s) => s.code && s.origin)
    .map((s) => ({ slug: s.source_slug, publisher: s.publisher ?? s.source_slug, name: s.source_name, code: s.code!, origin: s.origin!, language: s.language ?? null, domain: s.domain ?? null }));
}

/**
 * `hubs`: which state hubs ask to be indexed (code → yes), from the story page;
 * a region chip links its hub only then, and a state's own name follows it no
 * further than the hub does (audit 02, P1-1). Absent: region chips stay plain.
 */
export function StoryView({ event, checkedAt, trail, hubs }: { event: EventDetail; checkedAt?: string | null; trail?: TrailStep[]; hubs?: Record<string, boolean> }) {
  // ONE index for [n]: the report list and the citation under every quote read
  // the same map, so the two can never number one article differently.
  const sourceIndex = indexSources(event.sources);
  // `?? []` is load-bearing: the web and the API deploy from two pipelines and
  // /events is cached 60s, so a new page meets an old payload for a window.
  const claims = event.claims ?? [];
  const quoteCount = claims.reduce((n, sp) => n + sp.claims.length, 0);
  // Quotes and reported words are counted apart (founder decision 28 Sep): the
  // header's stat counts the quotes, or the reported words when there are none.
  const reportedCount = claims.reduce((n, sp) => n + sp.claims.filter(isReported).length, 0);
  const outlets = outletsOf(event);
  const outletCount = outlets.length ? publishers(outlets).length : new Set(event.sources.map((s) => s.source_slug)).size;

  const [lens, setLens] = useState("reader");
  const [briefs, setBriefs] = useState<Record<string, string>>(event.lens_briefs ?? {});
  // Every block after the first the reader picks flips in (LensBrief).
  const [flipped, setFlipped] = useState(false);
  const [points, setPoints] = useState<Record<string, string[]>>(event.lens_points ?? {});
  // A professional lens's facts, by lens, from its /brief answer: the page is
  // fetched anonymously, so the record never carries them. A lens here has
  // been opened on this page.
  const [facts, setFacts] = useState<Record<string, CyberLens | FinanceLens | null>>({});
  const cyber = (facts.cyber as CyberLens | null | undefined) ?? event.projection?.cyber ?? null;
  const finance = (facts.markets as FinanceLens | null | undefined) ?? event.projection?.finance ?? null;
  const [briefLoading, setBriefLoading] = useState(false);
  // Which paywall wall this lens hit, if any. Null means the lens is readable.
  const [gateState, setGateState] = useState<
    | { lens: string; kind: "signin"; used: number | null }
    | { lens: string; kind: "limit"; used: number | null; limit: number | null }
    | null
  >(null);
  const [questions, setQuestions] = useState<string[]>([]);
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
  // Did the READER ask for this lens, or did it come back from their profile?
  // The locked-lens guard below has to tell those apart, and `lens` alone can't.
  const readerPicked = useRef(false);
  // The lenses counted on this page: once each, when the server has answered.
  const counted = useRef(new Set<string>());
  const countLens = (slug: string, locked: boolean) => {
    if (counted.current.has(slug)) return;
    counted.current.add(slug);
    track("Lens", { lens: slug, locked });
  };
  // The lens wall's upgrade sheet; `reask` asks for the brief again once Plus is on.
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [reask, setReask] = useState(0);

  const registry = useLenses();
  const registrySlugs = registry.map((m) => m.slug);
  const offered = event.available_lenses?.length
    ? registrySlugs.filter((slug) => event.available_lenses.includes(slug))
    : registrySlugs;

  // The lens meter is the server's (common/quota.py): a few professional
  // readings a session without an account, more a day with one, every lens on
  // Plus. A lens is locked here only once the server has said so.
  const session = useSession();
  const router = useRouter();
  const isLocked = (slug: string) => gateState?.lens === slug;

  useEffect(() => {
    const profile = loadProfile();
    setMyRegion(profile?.region ?? null);
    const preferred = profile?.lens && offered.includes(profile.lens) ? profile.lens : "reader";
    setLens(preferred);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchQuestions(event.id, lens, session?.token).then((qs) => !cancelled && setQuestions(qs));
    // Each paywall outcome gets its own affordance. Collapsing them into "no
    // brief" is what made the first version show an empty panel to a reader
    // who just needed to sign in.
    const apply = (res: BriefResult | null) => {
      if (cancelled || !res || res.state === "unavailable") return;
      // Counted on the answer, not the tap: only the server says whether the
      // lens was locked (the tap read the gate as it stood before it asked).
      // The anonymous wall is its own Plus prompt; an account's opens the sheet, which counts itself.
      if (readerPicked.current && !counted.current.has(lens)) {
        if (res.state === "signin_required") track("Subscribe", { stage: "prompt", from: "lens-signin" });
        countLens(lens, res.state === "signin_required" || res.state === "limit");
      }
      if (res.state === "signin_required") return setGateState({ lens, kind: "signin", used: res.used });
      if (res.state === "limit") return setGateState({ lens, kind: "limit", used: res.used, limit: res.limit });
      setGateState(null);
      setFacts((prev) => ({ ...prev, [lens]: res.facts ?? null }));
      if (res.brief) setBriefs((prev) => ({ ...prev, [lens]: res.brief! }));
      if (res.points?.length) setPoints((prev) => ({ ...prev, [lens]: res.points! }));
    };
    // A professional lens is opened once on a page (its facts come with it);
    // the Reader brief is usually on the page already.
    const fetching = lens === "reader" ? !briefs[lens] : !(lens in facts) || isLocked(lens);
    setBriefLoading(fetching);
    if (fetching) {
      (async () => {
        // Facts first: what is written comes back at once, and only when the
        // prose is not written yet does a second request wait on the model.
        let res = await fetchBrief(event.id, lens, session?.token, false);
        if (res?.state === "ok" && res.pending) {
          apply(res);
          res = await fetchBrief(event.id, lens, session?.token, true);
        }
        apply(res);
        if (!cancelled) setBriefLoading(false);
      })();
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lens, event.id, session, reask]);

  // Snap back to the reader lens only when a locked pro lens arrived from the
  // PROFILE rather than from a tap. A deliberate pick is allowed to stay so the
  // reader sees the flip and what would open it. (History of this guard:
  // git log -S readerPicked — two regressions, both about signed-out readers.)
  useEffect(() => {
    if (isLocked(lens) && !readerPicked.current) setLens("reader");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gateState, lens]);

  const meta = lensMeta(lens);
  const brief = briefs[lens];
  const lensPoints = points[lens] ?? [];
  const pointsHeading =
    lens === "cyber" ? "What to check" : lens === "markets" ? "What to watch" : "What to watch next";
  const cvss = cyber?.cvss ?? {};
  const exploitation = cyber?.exploitation ?? {};
  const coverageEntries = Object.entries(event.coverage?.origins ?? {}).sort((a, b) => b[1] - a[1]);
  const coveredOrigins = coverageEntries.map(([iso]) => iso);
  const gapText =
    myRegion && coverageEntries.length > 0 && !coveredOrigins.includes(myRegion)
      ? `No ${regionName(myRegion)} outlet has covered this yet.`
      : null;
  // Loaded by StoryRoute from the story owner. Missing/older payloads fail
  // closed: they are related coverage, never verified chronology.
  const [routeStory, setRouteStory] = useState<TrendingStoryDetail | null>(null);
  const boundaryVerified = routeStory?.boundary_status === "verified";

  const sourceCount = event.sources.length;
  const firstReported = firstReportedAt(event);
  // Corroboration is outlets, not reports: one newsroom's five reports are still one source.
  const single = outletCount <= 1;
  // Where the record sits, root first (lib/sectors.subjectTrail; the page passes it labelled).
  const place = trail ?? subjectTrail(event.subject_path, null, event.sector);
  const subject = place.at(-1);
  const reports = [...event.sources].sort((a, b) => (b.published_at ?? "").localeCompare(a.published_at ?? ""));

  // "On this story", in the order the sections appear. A nav that lists
  // sections in another order than they appear is a small lie the reader
  // notices on the second tap.
  const clips = event.clips ?? [];
  // Gated here, not inside the component: a section head with nothing under it
  // would advertise the kill switch.
  const xposts = X_POSTS ? (event.x_posts ?? []) : [];
  const developments = boundaryVerified ? (routeStory?.counts.developments ?? 0) : 0;
  const navItems: NavItem[] = [
    { id: "lens-brief", label: "Summary" },
    ...(reports.length > 1 ? [{ id: "changed", label: "Latest reports", count: reports.length }] : []),
    // Only when there is something to jump to: 55% of stories have no attributed
    // quote, and a permanent "0" would advertise absence on every other page.
    ...(quoteCount > 0 ? [{ id: "said", label: "Who said what", count: quoteCount }] : []),
    ...(clips.length > 0 ? [{ id: "heard", label: "From podcasts", count: clips.length }] : []),
    ...(xposts.length > 0 ? [{ id: "on-x", label: "Posts on X", count: xposts.length }] : []),
    ...(event.story_slug ? [{ id: "route", label: boundaryVerified ? "How it unfolded" : "Provisional grouping", count: developments > 1 ? developments : undefined }] : []),
    ...(event.impacts.length > 0 ? [{ id: "so-what", label: "Why it matters", count: event.impacts.length }] : []),
    { id: "sources", label: "Who reported it", count: outletCount },
    { id: "ask", label: "Ask" },
  ];

  const [askOpen, setAskOpen] = useState(false);
  // What opened Ask and with what (AskContext); the nonce makes a repeat new.
  const [askRequest, setAskRequest] = useState<(AskOpen & { nonce: number }) | null>(null);
  const openAsk = useCallback((o: AskOpen) => {
    setAskRequest({ ...o, nonce: Date.now() });
    setAskOpen(true);
  }, []);
  const [allSources, setAllSources] = useState(false);

  // Picking a lens must SHOW the result: on the phone the record text can be
  // off-screen, so the flip happens where nobody can see it and the tap reads
  // as a dead button. Keys never scroll ("layout never moves").
  function pickLens(slug: string, scroll = true) {
    readerPicked.current = true;
    setFlipped(true);
    setLens(slug);
    // A professional lens is counted when the server answers (the brief effect);
    // the Reader lens is never gated, so its tap is its answer.
    if (slug === "reader") countLens(slug, false);
    if (!scroll) return;
    document.getElementById("lens-brief")?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start",
    });
  }

  // Desktop has no thumb zone, so the flip binds to the keyboard: 1 / 2 / 3, no
  // modifier. Zero-travel and repeatable — repeatability is what turns the flip
  // from a trick into the thing a reader shows a colleague.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      const idx = Number(e.key) - 1;
      if (!Number.isInteger(idx) || idx < 0 || idx >= offered.length) return;
      e.preventDefault();
      pickLens(offered[idx], false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offered]);
  // The summary's lines, read aloud one at a time; another lens stops the voice.
  const lensPointsRaw = points[lens];
  const briefSentences = useMemo(() => (brief ? sentences(brief) : []), [brief]);
  const narrationBlocks = useMemo(() => [...briefSentences, ...(lensPointsRaw ?? [])], [briefSentences, lensPointsRaw]);
  const narration = useNarration(narrationBlocks, `${lens}|${brief ?? ""}`);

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

  // The header's counted stats: only what the record has, each a way to its section.
  const langCount = outlets.length ? languagesOf(outlets).length : 0;
  const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
  const stats: { n: number; label: string; to: string }[] = [
    { n: outletCount, label: plural(outletCount, "outlet", "outlets"), to: "sources" },
    ...(langCount > 0 ? [{ n: langCount, label: plural(langCount, "language", "languages"), to: "sources" }] : []),
    { n: sourceCount, label: plural(sourceCount, "report", "reports"), to: reports.length > 1 ? "changed" : "sources" },
    ...(quoteCount > reportedCount
      ? [{ n: quoteCount - reportedCount, label: plural(quoteCount - reportedCount, "quote", "quotes"), to: "said" }]
      : quoteCount > 0 ? [{ n: reportedCount, label: "reported", to: "said" }] : []),
    ...(developments > 1 ? [{ n: developments, label: "developments", to: "route" }] : []),
  ];
  const reportWord = plural(sourceCount, "report", "reports");
  // By masthead, as the header counts: The Times of India and its Delhi desk are one outlet.
  const outletOf = (id: string) => event.sources.find((x) => x.article_id === id);
  const saidOutlets = quoteOutlets(claims.flatMap((sp) => sp.claims), (id) => outletOf(id)?.publisher);
  const saidLangs = new Set(claims.flatMap((sp) => sp.claims.map((c) => c.lang)).filter(Boolean)).size;

  // Facts first — they are the record; the brief beneath is a reading of it.
  const lensFacts = (
    <>
      {lens === "cyber" && cyber && (
        <div className="grid gap-3.5">
          <div className="flex flex-wrap items-center gap-2">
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
      {lens === "markets" && finance && (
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

  // The lens block's body, by state. OUT OF READINGS WITH AN ACCOUNT is a
  // different wall from WITHOUT ONE, and the reader needs a different next
  // step for each: Plus, or an account. Facts print first; only the prose
  // waits behind a skeleton.
  const ready = !isLocked(lens) && !!brief;
  const lensBody =
    gateState?.lens === lens && gateState.kind === "limit" ? (
      <LensUsed used={gateState.used} limit={gateState.limit} onPlus={() => setUpgradeOpen(true)} onReader={() => setLens("reader")} />
    ) : gateState?.lens === lens ? (
      <LensLocked meta={meta} used={gateState.used} back={`/story/${event.id}`} onSignIn={() => router.push(`/signin?next=/story/${event.id}`)} />
    ) : briefLoading && !brief ? (
      <>
        {lensFacts}
        <LensWriting meta={meta} />
      </>
    ) : brief ? (
      <>
        {lensFacts}
        <BriefText sentences={briefSentences} points={lensPoints} active={narration.active} meta={meta} pointsHeading={pointsHeading} entities={cast} claims={claims} />
        {lens === "reader" && lensPoints.length > 0 && (
          <p className="text-[13px] leading-[1.4]" style={{ color: "var(--ink-3)" }}>The points restate the reports; where one says why it matters, that is Prism&apos;s reading, not a reported fact.</p>
        )}
      </>
    ) : (
      <>
        {lensFacts}
        <p style={{ font: "var(--t-body-s)", color: "var(--ink-2)" }}>No {meta.short} reading of this story yet.</p>
      </>
    );
  const lensIntro =
    lens === "reader"
      ? `Written by software from ${sourceCount} ${reportWord}.`
      : `The same reports, read for ${meta.plain ?? meta.short.toLowerCase()}.`;

  const lensOffered = offered.map((slug) => lensMeta(slug));
  // A section: its head under the 3px rule, then the body.
  const sec = "scroll-mt-[110px] pt-8 lg:pt-11";

  return (
    <AskContext.Provider value={openAsk}>
      <ReadProgress />
      {/* Phone back bar: the way back as an arrow, the lockup centred (marketing
          screenshots the record; founder pick B, 2026-09-28). The thumb bar carries
          Ask and Share; the tab bar is hidden on the record. Full-bleed by being
          OUTSIDE the padded shell, never by negative margins (a sideways scroll, 2026-09-21). */}
      <div
        className="sticky top-0 z-30 flex h-[var(--masthead)] items-center gap-2 border-b px-2 lg:hidden"
        style={{ borderColor: "var(--line)", background: "color-mix(in srgb, var(--paper) 92%, transparent)", backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)" }}
      >
        <Link
          href="/feed"
          scroll={false}
          className="inline-flex h-11 w-11 items-center justify-center"
          style={{ color: "var(--ink)" }}
          aria-label="Back to today"
          onClick={(e) => {
            // Came here from inside Prism: real back, so the list they left is
            // the one they return to, at the place they left it.
            if (cameFromInside()) {
              e.preventDefault();
              router.back();
            }
          }}
        >
          <ArrowLeft size={18} />
        </Link>
        <CentredBrand />
      </div>
      <SectionTabs items={navItems} />

      <div className="mx-auto max-w-[var(--shell)] px-[var(--gutter)] pb-[calc(env(safe-area-inset-bottom)+96px)] pt-3.5 lg:grid lg:grid-cols-[var(--rail)_minmax(0,1fr)] lg:gap-x-10 lg:pb-16 lg:pt-7 xl:grid-cols-[var(--rail)_minmax(0,var(--reading))_var(--evidence)] xl:justify-between">
        <SectionRail items={navItems} />

        <article className="mx-auto flex min-w-0 max-w-[var(--reading)] flex-col lg:mx-0">
          {/* A first visit by a shared link: one line on what this page is (04 P2-3). */}
          <ArrivalNote key={`note-${event.id}`} className="mb-3" />
          {/* ── The header: what happened, how current, how well supported ── */}
          <header>
            <SubjectTrail steps={place} className="mb-2.5 hidden lg:block" />
            <div className="meta-line p-meta flex-wrap normal-case">
              {single && <StatusPill status="single" label="One source so far" />}
              {routeStory && event.story_slug && (
                <StatusPill status={boundaryVerified ? "verified" : "provisional"} title={boundaryVerified ? "Story boundary verified; developments below are in sequence." : "Grouping provisional; related reporting is shown without implying chronology."} />
              )}
              {(event.corrections?.length ?? 0) > 0 && (
                <a href="#history"><StatusPill status="corrected" label={`Corrected ${shortDate(event.corrections![0].created_at)}`} /></a>
              )}
              <span className="p-meta__prov">Updated <Ago iso={event.last_updated_at} /></span>
              {/* The date the JSON-LD publishes (datePublished), on the newsroom clock. */}
              {firstReported && (
                <>
                  <span className="p-meta__sep" />
                  <span className="p-meta__prov">First reported {shortDate(firstReported)}, {istTime(firstReported)} IST</span>
                </>
              )}
              {subject && (
                <>
                  <span className="p-meta__sep" />
                  <Link href={subject.href} className="p-meta__subject underline-offset-4 hover:underline">{subject.name}</Link>
                </>
              )}
              {(cyber?.cve_ids ?? []).slice(0, 3).map((cve) => (
                <span key={cve} className="p-meta__prov" style={{ color: "var(--ink)" }}>{cve}</span>
              ))}
            </div>
            <h1 {...textAttrs(headlineLang(event.title))} className="mt-3 text-balance" style={{ font: "var(--t-display-l)", letterSpacing: "var(--track-display)", overflowWrap: "anywhere" }}>
              {event.title}
            </h1>
            <p className="mt-2 text-[13px] font-medium leading-[1.3]" style={{ color: "var(--ink-3)" }}>{headlineByline(event)}</p>
            {event.summary && (
              <div {...textAttrs(detectScript(event.summary))}>
                <EntityText as="p" text={event.summary} entities={cast} claims={claims} className="mt-3" style={{ font: "var(--t-body-l)", color: "var(--ink)", textWrap: "pretty" }} />
              </div>
            )}
            <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(92px,1fr))] gap-2">
              {stats.map((st, i) => (
                <Reveal key={st.label} delay={i * 50}>
                  <button type="button" className="sc-stat w-full" onClick={() => jumpTo(st.to)}>
                    <b>{st.n}</b>
                    <span>{st.label}</span>
                  </button>
                </Reveal>
              ))}
            </div>
            {/* How sure: the count out of the monitored set, never out of
                everyone who covered it, and when the outlets were last read. */}
            <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-2">
              <MonogramStack outlets={outlets} limit={4} size={24} />
              <CoverageBar outlets={outlets} fallbackCount={outletCount} size="lg" width={220} draw className="lg:!hidden" />
              <CoverageBar outlets={outlets} fallbackCount={outletCount} size="lg" width={360} draw className="!hidden lg:!inline-flex" />
              <span className="font-mono text-[12px] leading-[1.5]" style={{ color: "var(--ink-3)" }}>
                <Link href="/sources" className="hover:underline">{monitoredText(outletCount, event.monitored_outlets)}</Link> · {sourceCount} {reportWord}
                {outlets.length > 0 && ` · ${languageNames(languagesOf(outlets))}`}
                {checkedAt && <> · checked <Ago iso={checkedAt} /></>}
              </span>
            </div>
            {outlets.length > 0 && <ReadingKey className="mt-1" />}
          </header>

          {/* The deck: under the header at every width, so the headline comes first. */}
          <div className="mt-[18px] empty:hidden">
            <PhotoDeck sources={event.sources} />
          </div>

          {/* ── Brief: the lens switch, the lens block, the player ── */}
          <section id="lens-brief" data-askable className="scroll-mt-[110px] pt-5">
            <div className="flex flex-wrap items-center gap-3">
              <LensSwitch lenses={lensOffered} value={lens} isLocked={isLocked} onPick={(slug) => pickLens(slug)} />
              <span className="ml-auto hidden lg:inline-flex"><ShareButton url={`/story/${event.id}`} title={event.title} /></span>
            </div>
            <div className="mt-2.5">
              <LensBrief key={lens} meta={meta} flip={flipped} intro={lensIntro}>
                {lensBody}
              </LensBrief>
              {ready && <ListenBox narration={narration} />}
            </div>
          </section>

          {/* ── Latest reports: every report, newest first ── */}
          {reports.length > 1 && (
            <section id="changed" className={sec} aria-labelledby="changed-title">
              <Head id="changed-title" title="Latest reports" hint="Every report on this story, newest first. Times are when each outlet published." />
              <div className="mt-3"><ChangeTimeline reports={reports} sourceIndex={sourceIndex} /></div>
            </section>
          )}

          {/* ── Who said what ── */}
          {claims.length > 0 && (
            <section id="said" data-askable className={sec} aria-labelledby="said-title">
              <Head
                id="said-title"
                title="Who said what"
                // One speaker's card already counts the same; the strip is for the section.
                sub={claims.length > 1 ? `${saidCount(claims.flatMap((sp) => sp.claims))} · ${saidOutlets} ${plural(saidOutlets, "outlet", "outlets")}${saidLangs > 1 ? ` · ${saidLangs} languages` : ""}` : undefined}
                hint="Only words found exactly in the report are shown, attributed and linked to the line they came from."
              />
              <div className="mt-3">
                <Said claims={claims} sourceIndex={sourceIndex} outletOf={outletOf} eventId={event.id} />
              </div>
            </section>
          )}

          {/* ── From podcasts: what the news podcasts said, in their words ── */}
          {clips.length > 0 && (
            <section id="heard" className={sec} aria-labelledby="heard-title">
              <Head
                id="heard-title"
                title="From podcasts"
                sub={`${new Set(clips.map((c) => c.show.name)).size} ${plural(new Set(clips.map((c) => c.show.name)).size, "show", "shows")}`}
                hint="News podcasts that discussed this story, in the hosts' own words. Plays the publisher's audio from the clip; the transcript is of that stretch only."
              />
              <div className="mt-3"><Clips clips={clips} /></div>
            </section>
          )}

          {/* ── Posts on X: what the official accounts said, as written ── */}
          {xposts.length > 0 && (
            <section id="on-x" className={sec} aria-labelledby="on-x-title">
              <Head id="on-x-title" title="Posts on X" hint="Posts from the official accounts named in this story, as written. Posts, not news reports: never counted among the outlets." />
              <div className="mt-3"><XPosts posts={xposts} sources={event.sources} /></div>
            </section>
          )}

          {/* ── How it unfolded: the story this event belongs to ── */}
          {event.story_slug && (
            <section id="route" className={sec} aria-labelledby="route-title">
              <Head
                id="route-title"
                title={boundaryVerified ? "How it unfolded" : "Provisional grouping"}
                sub={developments > 1 ? `${developments} developments` : undefined}
                hint={boundaryVerified
                  ? "Every development in this story, counted: what came first, what followed, what branched off."
                  : "These reports may belong together. Prism has not confirmed an order of events."}
              />
              <div className="mt-3"><StoryRoute slug={event.story_slug} currentId={event.id} onLoad={setRouteStory} /></div>
            </section>
          )}

          {/* ── Why it matters ── */}
          {event.impacts.length > 0 && (
            <section id="so-what" className={sec} aria-labelledby="sowhat-title">
              <Head id="sowhat-title" title="Why it matters" hint="Who is affected first and what likely follows, with a direction and a horizon. Extracted from the reports, never invented." />
              <div className="mt-2"><Impacts impacts={event.impacts} /></div>
            </section>
          )}

          {/* ── Who reported it: the legend, where it was filed from, who is named, the reports ── */}
          <section id="sources" className={sec} aria-labelledby="sources-title">
            <Head id="sources-title" title="Who reported it" sub={coverageText(outlets, outletCount)} />
            <div className="mt-3 grid gap-3">
              {outlets.length > 0 && <CoverageLegend outlets={outlets} />}
              {(coverageEntries.length > 0 || gapText || event.coverage?.single_origin) && (
                <p className="flex flex-wrap gap-x-4 gap-y-1" style={{ font: "var(--t-body-s)", color: "var(--ink-2)" }}>{coverageLine}</p>
              )}
              {namedIn.length > 0 && (
                <p className="xl:hidden" style={{ font: "var(--t-body-s)", color: "var(--ink-2)" }}>
                  <span className="p-eyebrow mr-1.5">Named</span>
                  {namedIn.map((n) => n.label).join(" · ")}
                </p>
              )}
              <div className="xl:hidden">
                <SourceList sources={allSources ? event.sources : event.sources.slice(0, SOURCES_FOLD)} sourceIndex={sourceIndex} compact />
                {!allSources && event.sources.length > SOURCES_FOLD && (
                  <button type="button" onClick={() => setAllSources(true)} className="p-btn p-btn--secondary p-btn--sm mt-3">
                    All {event.sources.length} reports
                  </button>
                )}
              </div>
              <p className="hidden xl:block" style={{ font: "var(--t-body-s)", color: "var(--ink-3)" }}>The {sourceCount} {sourceCount === 1 ? "report is" : "reports are"} listed beside the story.</p>
            </div>
          </section>

          {/* One question at most, once the reader has scrolled past the coverage (06 §2.1, §2.3). */}
          <ReaderQuestion key={`ask-${event.id}`} />

          {/* ── Earlier and later: other records linked to this one as developments ── */}
          <FollowUps followUps={event.follow_ups} className={sec} />

          {/* ── Related stories: different stories that touch this one ── */}
          {(routeStory?.related?.length ?? 0) > 0 && (
            <section className={sec} aria-labelledby="related-title">
              <Head id="related-title" title="Related stories" hint="Different stories that touch this one, by the people and organisations they share or a causal note across the boundary. Not part of this story." />
              <div className="mt-2"><RelatedRoutes related={routeStory!.related} indexable={boundaryVerified} /></div>
            </section>
          )}

          {/* ── Corrections and every earlier version, kept ── */}
          <section id="history" className={sec} aria-labelledby="history-title">
            <Head id="history-title" title="Corrections" hint="A correction says what was wrong and why. Every earlier headline and summary of this story is kept." />
            <div className="mt-3"><RecordHistory eventId={event.id} corrections={event.corrections ?? []} /></div>
          </section>

          {/* ── Something wrong: structured reports, never comments ── */}
          <section id="report" className={sec} aria-labelledby="report-title">
            <Head id="report-title" title="Something wrong?" hint="Say what, and it arrives with this story's address filled in. A correction is welcome." />
            <div className="mt-2 max-w-[420px]"><ReportProblem path={`/story/${event.id}`} /></div>
          </section>

          {/* ── Ask: the heading, the bar, the story's questions ── */}
          <section id="ask" className={sec} aria-labelledby="ask-title">
            <Head id="ask-title" title="Ask about this story" />
            <div className="mt-3"><AskBar suggestions={questions} sourceCount={sourceCount} /></div>
          </section>
          {/* The clip that is playing docks here on a desk (Clips portals its
              bar into this slot), riding the foot of the viewport. */}
          <div id="story-foot-slot" className="z-20 hidden pt-3 empty:hidden lg:sticky lg:bottom-4 lg:block" />

          <p className="flex flex-wrap justify-between gap-4 pb-6 pt-7 text-[14.5px] font-semibold">
            <Link href="/feed" style={{ color: "var(--accent)" }}><BackArrow /> Today</Link>
            {event.story_slug && (
              <Link href={`/trending/${event.story_slug}`} rel={routeStory ? followRel(boundaryVerified) : undefined} style={{ color: "var(--accent)" }}>{boundaryVerified ? "The whole story" : "Open the grouping"} <ForwardArrow /></Link>
            )}
          </p>
        </article>

        {/* ── Beside the record (desk): the reports, who is named ── */}
        <Rail className="hidden xl:grid xl:content-start xl:gap-7" label="Evidence">
          <section>
            <h2 className="p-eyebrow mb-2.5 border-b-[3px] pb-2" style={{ borderColor: "var(--ink)" }}>
              Reports · <span className="font-mono">{sourceCount}</span>
            </h2>
            {/* The whole list, no inner scroll: the rail scrolls with the page (Rail). */}
            <SourceList sources={event.sources} sourceIndex={sourceIndex} compact />
          </section>
          {namedIn.length > 0 && (
            <section>
              <h2 className="p-eyebrow mb-2.5 border-b-[3px] pb-2" style={{ borderColor: "var(--ink)" }}>Named in the reports</h2>
              <div className="flex flex-wrap gap-1.5">
                {namedIn.slice(0, 12).map((n) =>
                  n.href ? (
                    <Link key={n.label} href={n.href} rel={n.rel} className="p-chip">{n.label}</Link>
                  ) : (
                    <span key={n.label} className="p-chip">{n.label}</span>
                  ),
                )}
              </div>
            </section>
          )}
        </Rail>
      </div>

      <StoryActionBar reports={sourceCount} onAsk={() => openAsk({ via: "thumb" })} url={`/story/${event.id}`} title={event.title} />

      {/* ── Ask — one sheet at every width. */}
      <AskPanel
        eventId={event.id}
        sourceCount={sourceCount}
        suggestedQuestions={questions}
        open={askOpen}
        onOpenChange={setAskOpen}
        launcher={false}
        request={askRequest}
        sources={event.sources}
      />
      <SelectionAsk />
      {/* The lens wall a free account meets: Plus in place, then the lens re-asked. */}
      <UpgradeSheet
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        reason="lens-limit"
        used={gateState?.kind === "limit" ? gateState.used ?? undefined : undefined}
        limit={gateState?.kind === "limit" ? gateState.limit ?? undefined : undefined}
        lensName={meta.short}
        back={`/story/${event.id}`}
        onSubscribed={() => {
          setGateState(null);
          setReask((n) => n + 1);
        }}
      />
    </AskContext.Provider>
  );
}
