"use client";

/**
 * The pipeline's daily quality figures, per UTC day (common/quality.py): the
 * spend ledger and the timings counters are keyed by UTC day. A day not counted
 * reads "not counted", never 0; below 30 a share is "k of n", at 30 or more a
 * rate with its count. Today's UTC day is partial on every figure. Newest day
 * first, as pipeline prints its days (the API sends oldest first).
 */

import { useEffect, useState } from "react";

import { AdminHead, AdminSection, Quiet, useAdmin } from "@/components/admin/AdminShell";
import { CountedIn, DataTable, InfoButton } from "@/components/admin/charts/ChartPanel";
import { SMALL_N, share } from "@/components/admin/charts/format";
import { Alert } from "@/components/ui";
import { fetchQuality, usd, type Quality, type QualityDay, type QualityFigure } from "@/lib/admin";

const DAYS = 7;
const NONE_COUNTED = "Not counted on any of these days.";

type WatchedDay = QualityDay & { stories: number };

const rate = (k: number, n: number) => (n < SMALL_N ? share(k, n) : `${share(k, n)} · ${k} of ${n}`);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
// Five places: a cost per article is a fraction of a cent, which usd's four would round to $0.0000.
const perArticle = (v: number) => `$${v.toFixed(5)}`;

function ratio(d: QualityDay): string {
  if (d.num === null || d.n === null) return "not counted";
  return d.n === 0 ? "none to count" : rate(d.num, d.n);
}

function cost(d: QualityDay): string {
  if (d.num === null || d.n === null) return "not counted";
  return d.n === 0 ? `${usd(d.num)} spent · no articles fetched` : `${perArticle(d.num / d.n)} · ${plural(d.n, "article", "articles")}`;
}

function watchedDay(d: WatchedDay): string {
  if (!d.n) return "none matched";
  // Matched but in no served story: the API sends num 0 and value null, not a share of 0.
  if (d.num === null || d.value === null) return `${d.n} matched · none placed in a story`;
  return `${rate(d.num, d.n)} in the largest story · ${plural(d.stories, "story", "stories")}`;
}

/** Day | figure, newest first, today marked as partial. */
function Days<D extends QualityDay>({ head, days, end, text }: { head: string; days: D[]; end: string; text: (d: D) => string }) {
  const rows = days.toReversed().map((d) => [d.day, `${text(d)}${d.provisional ? " · may still change" : ""}${d.day === end ? " · so far" : ""}`]);
  return <DataTable fit table={{ columns: ["Day (UTC)", head], rows }} />;
}

function body(f: QualityFigure, end: string): React.ReactNode {
  if ("days" in f) {
    if (!f.days.some((d) => d.num !== null)) return <Quiet>{NONE_COUNTED}</Quiet>;
    return f.unit === "usd" ? <Days head="Cost" days={f.days} end={end} text={cost} /> : <Days head="Share" days={f.days} end={end} text={ratio} />;
  }
  if ("watched" in f) {
    if (!f.watched.some((w) => w.days.some((d) => d.n))) return <Quiet>{NONE_COUNTED}</Quiet>;
    return f.watched.map((w) => {
      const name = w.name.replaceAll("_", " ");
      return (
        <div key={w.name} role="group" aria-label={name} className="grid gap-1.5">
          <h3 className="p-count">{name}</h3>
          {w.days.some((d) => d.n) ? <Days head="Share" days={w.days} end={end} text={watchedDay} /> : <Quiet>None matched on any of these days.</Quiet>}
        </div>
      );
    });
  }
  // Absent, or a shape this page does not know yet: either way not readable here.
  return <Quiet>Could not be read just now. The other figures still answered.</Quiet>;
}

/** One figure: its section, with where it is counted behind the ⓘ, as spend does it. */
function Figure({ f, end }: { f: QualityFigure; end: string }) {
  const [info, setInfo] = useState(false);
  const title = f.label.charAt(0).toUpperCase() + f.label.slice(1);
  const floor = "floor" in f && f.floor !== undefined ? `Pairs counted at a judge score of ${f.floor} or above`.toUpperCase() : undefined;
  return (
    <AdminSection title={title} sub={floor} right={<InfoButton label={title} open={info} onToggle={() => setInfo((v) => !v)} />}>
      {info && <CountedIn source={f.source} note={f.note} />}
      {body(f, end)}
    </AdminSection>
  );
}

export default function QualityPage() {
  const { session } = useAdmin();
  const [data, setData] = useState<Quality | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    setError("");
    setData(null);
    fetchQuality(session, DAYS)
      .then((d) => current && setData(d))
      .catch((e: unknown) => current && setError(e instanceof Error ? e.message : "Could not load the figures"));
    return () => {
      current = false;
    };
  }, [session]);

  return (
    <>
      <AdminHead title="Quality" line={`Daily pipeline figures · per UTC day · last ${DAYS} days`.toUpperCase()} />
      {error && <Alert tone="error">{error}</Alert>}
      {!data && !error && (
        <div role="status">
          <Quiet>Loading the figures… each one is read in turn, so this can take a while.</Quiet>
        </div>
      )}

      {data && (
        <>
          {data.figures.length ? data.figures.map((f) => <Figure key={f.key} f={f} end={data.range.end} />) : <Quiet>No figures came back.</Quiet>}
          <AdminSection title="Not measured yet">
            <Quiet>Wrong-attach rate · Story attach precision</Quiet>
            <Quiet>Both need a labelled daily sample. Not measured yet, so not shown.</Quiet>
          </AdminSection>
        </>
      )}
    </>
  );
}
