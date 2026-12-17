"use client";

/**
 * The pipeline's daily quality figures, per UTC day (common/quality.py): the
 * spend ledger and the timings counters are keyed by UTC day. A day not counted
 * reads "not counted", never 0; below 30 a share is "k of n", at 30 or more a
 * rate with its count. Today's UTC day is partial on every figure.
 */

import { useEffect, useState } from "react";

import { AdminHead, AdminSection, Quiet, useAdmin } from "@/components/admin/AdminShell";
import { ChartPanel, DataTable } from "@/components/admin/charts/ChartPanel";
import { SMALL_N, share } from "@/components/admin/charts/format";
import { Alert } from "@/components/ui";
import { fetchQuality, usd, type Quality, type QualityDay, type QualityFigure } from "@/lib/admin";

const DAYS = 7;
const NONE_COUNTED = "Not counted on any of these days.";

type WatchedDay = QualityDay & { stories: number };

const rate = (k: number, n: number) => (n < SMALL_N ? share(k, n) : `${share(k, n)} · ${k} of ${n}`);

function ratio(d: QualityDay): string {
  if (d.num === null || d.n === null) return "not counted";
  return d.n === 0 ? "none to count" : rate(d.num, d.n);
}

function cost(d: QualityDay): string {
  if (d.num === null || d.n === null) return "not counted";
  return d.n === 0 ? `${usd(d.num)} spent · no articles fetched` : `${usd(d.num / d.n)} · ${d.n} articles`;
}

function watchedDay(d: WatchedDay): string {
  if (!d.n) return "none matched";
  // Matched but in no served story: the API sends num 0 and value null, not a share of 0.
  if (d.num === null || d.value === null) return `${d.n} matched · none placed in a story`;
  return `${rate(d.num, d.n)} in the largest story · ${d.stories} ${d.stories === 1 ? "story" : "stories"}`;
}

const marks = (d: QualityDay, end: string) => `${d.provisional ? " · may still change" : ""}${d.day === end ? " · so far" : ""}`;

function Figure({ f, end }: { f: QualityFigure; end: string }) {
  const panel = { title: f.label, source: f.source, note: f.note };
  if ("absent" in f) return <ChartPanel {...panel} empty="Could not be read just now. The other figures still answered.">{null}</ChartPanel>;

  if ("watched" in f) {
    const counted = f.watched.some((w) => w.days.some((d) => d.n));
    const rows = (f.watched[0]?.days ?? []).map((d, i) => [d.day, ...f.watched.map((w) => watchedDay(w.days[i]) + marks(w.days[i], end))]);
    return (
      <ChartPanel {...panel} empty={counted ? null : NONE_COUNTED}>
        <DataTable table={{ columns: ["Day (UTC)", ...f.watched.map((w) => w.name.replaceAll("_", " "))], rows }} />
      </ChartPanel>
    );
  }

  const text = f.unit === "usd" ? cost : ratio;
  return (
    <ChartPanel {...panel} empty={f.days.some((d) => d.num !== null) ? null : NONE_COUNTED}>
      {f.floor !== undefined && <p className="p-count">{`Pairs counted at a judge score of ${f.floor} or above`.toUpperCase()}</p>}
      <DataTable table={{ columns: ["Day (UTC)", f.label], rows: f.days.map((d) => [d.day, text(d) + marks(d, end)]) }} />
    </ChartPanel>
  );
}

export default function QualityPage() {
  const { session } = useAdmin();
  const [data, setData] = useState<Quality | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    setError("");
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
      {!data && !error && <Quiet>Loading the figures… each one is read in turn, so this can take a while.</Quiet>}

      {data && (
        <>
          <div className="grid gap-5 lg:gap-6">
            {data.figures.map((f) => (
              <Figure key={f.key} f={f} end={data.range.end} />
            ))}
          </div>
          <AdminSection title="Not measured yet">
            <Quiet>Wrong-attach rate · Story attach precision</Quiet>
            <Quiet>Both need a labelled daily sample. Not measured yet, so not shown.</Quiet>
          </AdminSection>
        </>
      )}
    </>
  );
}
