"use client";

/**
 * The pipeline's daily quality figures, per UTC day (common/quality.py): the
 * spend ledger and the timings counters are keyed by UTC day. Cells hold counts
 * only: a day not counted is "—" (read aloud as "not counted", keyed under the
 * table), never 0; below 30 a share is "k of n", from 30 a rate with its count.
 * Provisional days and today (partial) are marked in the day cell. Newest day
 * first, as pipeline prints its days (the API sends oldest first).
 */

import { useEffect, useState } from "react";

import { AdminHead, AdminSection, Quiet, useAdmin } from "@/components/admin/AdminShell";
import { CountedIn, DataTable, InfoButton } from "@/components/admin/charts/ChartPanel";
import { SMALL_N, figure, share } from "@/components/admin/charts/format";
import { Alert } from "@/components/ui";
import { fetchQuality, usd, type Quality, type QualityDay, type QualityFigure, type QualityWatchedDay } from "@/lib/admin";

const DAYS = 7;
const NONE_COUNTED = "Not counted on any of these days.";
// Short column heads by figure key; a ratio figure added later reads "Share".
const HEAD: Record<string, string> = { copies_found: "Copies of new records", order_split: "Flipped of re-reads" };

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const storyName = (name: string) => capital(name.replaceAll("_", " "));
// Counts in the same form as the table's own numbers (5,000).
const rate = (k: number, n: number) => `${n >= SMALL_N ? `${share(k, n)} · ` : ""}${figure(k)} of ${figure(n)}`;
/** "—" on screen, the words to a screen reader. */
const dash = (words: string) => (
  <>
    <span aria-hidden="true">—</span>
    <span className="sr-only">{words}</span>
  </>
);
const NOT_COUNTED = dash("not counted");

const ratioCells = (d: QualityDay) => [d.num === null || d.n === null ? NOT_COUNTED : rate(d.num, d.n)];

function costCells(d: QualityDay): React.ReactNode[] {
  if (d.num === null || d.n === null) return [NOT_COUNTED, NOT_COUNTED, NOT_COUNTED];
  // Five places: a cost per article is a fraction of a cent, which usd's four would round to $0.0000.
  return [d.n ? `$${(d.num / d.n).toFixed(5)}` : dash("no articles fetched"), d.n, usd(d.num)];
}

// value is null when nothing matched (n 0) or none was placed (num 0); num null only ever comes with n 0.
const watchedCells = (d: QualityWatchedDay) => [
  d.n,
  d.num === null || d.value === null ? dash(d.n ? "none placed in a story" : "nothing matched") : rate(d.num, d.n),
  d.stories,
];

/** Day | counts, newest first; the day cell carries "provisional" and "so far"; a key line names each dash. */
function DaysTable<D extends QualityDay>(p: { caption: string; columns: string[]; days: D[]; end: string; cells: (d: D) => React.ReactNode[]; keys: Array<string | false> }) {
  // Only the date stays on one line; the marks may wrap under it, so four columns fit 390.
  const day = (d: D) => (
    <>
      <span className="whitespace-nowrap">{d.day}</span>
      {d.provisional && " · provisional"}
      {d.day === p.end && " · so far"}
    </>
  );
  const rows = [...p.days].reverse().map((d) => [day(d), ...p.cells(d)]);
  const keys = p.keys.filter(Boolean);
  return (
    <>
      <DataTable fit caption={p.caption} table={{ columns: ["Day (UTC)", ...p.columns], rows }} />
      {keys.length > 0 && <Quiet>{keys.map((k) => `— ${k}`).join(" · ")}</Quiet>}
    </>
  );
}

function Watched({ title, watched, end }: { title: string; watched: Array<{ name: string; days: QualityWatchedDay[] }>; end: string }) {
  const none = watched.filter((w) => !w.days.some((d) => d.n)).map((w) => storyName(w.name));
  return (
    <>
      {watched.filter((w) => w.days.some((d) => d.n)).map((w) => (
        <div key={w.name} className="grid gap-1.5">
          <h3 className="text-[14.5px] font-semibold leading-[1.3]" style={{ color: "var(--ink)" }}>{storyName(w.name)}</h3>
          <DaysTable caption={`${title} — ${storyName(w.name)}`} columns={["Matched", "In largest", "Stories"]} days={w.days} end={end}
            cells={watchedCells} keys={[w.days.some((d) => d.value === null) && "nothing matched, or none placed in a story"]} />
        </div>
      ))}
      {none.length > 0 && <Quiet>No record matched on these days: {none.join(", ")}.</Quiet>}
    </>
  );
}

function body(f: QualityFigure, title: string, end: string): React.ReactNode {
  if ("watched" in f) return <Watched title={title} watched={f.watched} end={end} />;
  // Absent, or a shape this page does not know yet: either way not readable here.
  if (!("days" in f)) return <Quiet>Could not be read just now. The other figures still answered.</Quiet>;
  if (!f.days.some((d) => d.num !== null)) return <Quiet>{NONE_COUNTED}</Quiet>;
  const notCounted = f.days.some((d) => d.num === null) && "not counted";
  if (f.unit === "usd")
    return <DaysTable caption={title} columns={["Per article", "Articles", "Spent"]} days={f.days} end={end} cells={costCells}
      keys={[notCounted, f.days.some((d) => d.n === 0) && "no articles fetched"]} />;
  return <DaysTable caption={title} columns={[HEAD[f.key] ?? "Share"]} days={f.days} end={end} cells={ratioCells} keys={[notCounted]} />;
}

/** One figure: its section, with where it is counted behind the ⓘ, as spend does it. */
function Figure({ f, end }: { f: QualityFigure; end: string }) {
  const [info, setInfo] = useState(false);
  const title = capital(f.label);
  const floor = "floor" in f && f.floor !== undefined
    ? `Judge score ${f.floor} or above · last two days provisional`.toUpperCase()
    : undefined;
  return (
    <AdminSection title={title} sub={floor} right={<InfoButton label={title} open={info} onToggle={() => setInfo((v) => !v)} />}>
      {info && <CountedIn source={f.source} note={f.note} />}
      {body(f, title, end)}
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
            <Quiet>Wrong-attach rate and story attach precision each need a labelled daily sample, so neither is shown.</Quiet>
          </AdminSection>
        </>
      )}
    </>
  );
}
