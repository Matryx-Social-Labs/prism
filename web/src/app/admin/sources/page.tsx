"use client";

/**
 * Every source Prism reads, and whether it is worth its cost (T-015): seven
 * UTC days of counters from api/routes/admin.py, one row per source, sortable
 * by any counted column. A share is "k of n" below 30 (format.share); a
 * counter with nothing to count is "—", named "Not counted yet" (DESIGN-v2
 * content rules; as People prints an absent value), never 0. Pause asks for a
 * reason (it is where a legal hold is written) and resume shows it again;
 * every change is audited server-side. An added source is collected from the
 * collector's next cycle, with no deploy.
 */

import { Fragment, useCallback, useEffect, useRef, useState } from "react";

import { AdminHead, Quiet, useAdmin } from "@/components/admin/AdminShell";
import { dayLabel, figure, share } from "@/components/admin/charts/format";
import { Act, Badge, Confirm } from "@/components/admin/ui";
import { ArrowDown, ArrowUp } from "@/components/icons";
import { Alert, SelectField, TextField } from "@/components/ui";
import { addSource, fetchSources, istTime, setSourceEnabled, usd, type AdminSource, type KofN, type Sources } from "@/lib/admin";
import { LANG_NATIVE, langName } from "@/lib/languages";

type Key = "slug" | "fetched" | "rejected" | "duplicate" | "snippet" | "median" | "attached" | "cost" | "checked" | "fails";
type Sort = { key: Key; dir: "ascending" | "descending" };

const ratio = (c: KofN) => (c ? c.k / c.n : null);
/** The value a column sorts by; null sorts last either way. */
const VALUE: Record<Key, (s: AdminSource) => number | string | null> = {
  slug: (s) => s.slug,
  fetched: (s) => s.fetched,
  rejected: (s) => ratio(s.rejected),
  duplicate: (s) => ratio(s.duplicate),
  snippet: (s) => ratio(s.snippet),
  median: (s) => s.median_words?.value ?? null,
  attached: (s) => ratio(s.attached),
  cost: (s) => s.cost_usd,
  checked: (s) => s.checked_at,
  fails: (s) => s.fail_count,
};
const COUNTERS: Array<{ key: Key; label: string; of: (s: AdminSource) => KofN }> = [
  { key: "rejected", label: "Rejected", of: (s) => s.rejected },  // at the gate or at extraction
  { key: "duplicate", label: "Duplicate", of: (s) => s.duplicate },
  { key: "snippet", label: "Snippet only", of: (s) => s.snippet },
];

/** "—", read aloud as "Not counted yet": nothing in the window to count. */
const NOT_COUNTED = (
  <span aria-label="Not counted yet" style={{ color: "var(--ink-3)" }}>
    {figure(null)}
  </span>
);

function sorted(rows: AdminSource[], { key, dir }: Sort): AdminSource[] {
  const sign = dir === "ascending" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const [x, y] = [VALUE[key](a), VALUE[key](b)];
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
    return (x < y ? -1 : x > y ? 1 : 0) * sign;
  });
}

/** Fetched per UTC day, one ink bar each, scaled to the row's busiest day. */
function FetchedStrip({ fetched, byDay }: { fetched: number; byDay: Array<{ day: string; fetched: number }> }) {
  const top = Math.max(1, ...byDay.map((d) => d.fetched));
  const label = `${fetched.toLocaleString("en-IN")} fetched in ${byDay.length} days: ${byDay
    .map((d) => `${dayLabel(d.day)} ${d.fetched}`)
    .join(", ")}`;
  return (
    <div role="img" aria-label={label} className="flex h-5 items-end gap-[2px]">
      {byDay.map((d) => (
        <span
          key={d.day}
          className="w-[6px]"
          style={{ height: d.fetched ? `${Math.max(12, (d.fetched / top) * 100)}%` : 1, background: d.fetched ? "var(--ink)" : "var(--line-strong)" }}
        />
      ))}
    </div>
  );
}

function Head({ k, label, sort, onSort, num }: { k: Key; label: string; sort: Sort; onSort: (k: Key) => void; num?: boolean }) {
  const on = sort.key === k;
  const Icon = sort.dir === "ascending" ? ArrowUp : ArrowDown;
  return (
    <th scope="col" aria-sort={on ? sort.dir : undefined} style={num ? { textAlign: "right" } : undefined}>
      <button type="button" className="p-hit inline-flex items-center gap-1 whitespace-nowrap uppercase" onClick={() => onSort(k)}>
        {label}
        {on && <Icon />}
      </button>
    </th>
  );
}

export default function SourcesPage() {
  const { session } = useAdmin();
  const [data, setData] = useState<Sources | null>(null);
  const [error, setError] = useState("");
  const [sort, setSort] = useState<Sort>({ key: "slug", dir: "ascending" });
  const [asking, setAsking] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const table = useRef<HTMLTableElement>(null);
  const confirm = useRef<HTMLDivElement>(null);
  // The row whose button gets focus back once its confirm closes.
  const returnTo = useRef<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await fetchSources(session));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the sources");
    }
  }, [session]);

  useEffect(() => {
    void load();
  }, [load]);

  // Open: focus the reason (pause) or the yes (resume). Closed: back to the row's button.
  useEffect(() => {
    if (asking) {
      confirm.current?.querySelector<HTMLElement>("input, button")?.focus();
    } else if (returnTo.current) {
      table.current?.querySelector<HTMLElement>(`td[data-action="${returnTo.current}"] button`)?.focus();
      returnTo.current = null;
    }
  }, [asking]);

  const onSort = (key: Key) =>
    setSort((s) => ({ key, dir: s.key === key ? (s.dir === "ascending" ? "descending" : "ascending") : key === "slug" ? "ascending" : "descending" }));
  const ask = (slug: string) => {
    setAsking(slug);
    setReason("");
  };
  const close = () => {
    returnTo.current = asking;
    setAsking(null);
  };
  const change = async (s: AdminSource) => {
    setBusy(true);
    setError("");
    try {
      await setSourceEnabled(session, s.slug, !s.enabled, s.enabled ? reason.trim() : undefined);
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : "That change was refused");
    }
    setBusy(false);
    await load();
  };

  const rows = data ? sorted(data.sources, sort) : [];
  const collecting = rows.filter((s) => s.enabled).length;
  // Source, State, Fetched, the strip, the counters, Median, Attached, Cost, Last checked, Fails, Action.
  const columns = COUNTERS.length + 10;

  return (
    <>
      <AdminHead
        title="Sources"
        line={data ? `LAST ${data.days} UTC DAYS · ${rows.length} SOURCES · ${collecting} COLLECTING` : null}
      />
      {error && <Alert tone="error">{error}</Alert>}
      {!data && !error && <Quiet>Loading…</Quiet>}
      {data && (
        <p className="text-[13.5px] leading-[1.45]" style={{ color: "var(--ink-2)" }}>
          Attributed cost counts only the stages that carry a source (the gate, the classifier, extraction), from the day it shipped:{" "}
          {data.cost_recorded_days} of the last {data.days} days are recorded. A dash is not counted yet: nothing in the window to count.
        </p>
      )}
      {data?.counters_unavailable && (
        <p className="text-[13.5px] leading-[1.45]" style={{ color: "var(--ink-2)" }}>
          The counters could not be read this time (the query ran out of time). Every source and its controls are still here.
        </p>
      )}
      {data?.sources.length === 0 && <Quiet>No sources yet.</Quiet>}
      {data && rows.length > 0 && (
        <div role="region" aria-label="Sources table" tabIndex={0} className="min-w-0 overflow-x-auto overflow-y-hidden overscroll-x-contain">
          <table ref={table} className="p-table">
            <thead>
              <tr>
                <Head k="slug" label="Source" sort={sort} onSort={onSort} />
                <th scope="col">State</th>
                <Head k="fetched" label="Fetched" sort={sort} onSort={onSort} num />
                <th scope="col">Last {data.days} days</th>
                {COUNTERS.map((c) => (
                  <Head key={c.key} k={c.key} label={c.label} sort={sort} onSort={onSort} num />
                ))}
                <Head k="median" label="Median words" sort={sort} onSort={onSort} num />
                <Head k="attached" label="Attached" sort={sort} onSort={onSort} num />
                <Head k="cost" label="Attributed cost" sort={sort} onSort={onSort} num />
                <Head k="checked" label="Last checked" sort={sort} onSort={onSort} />
                <Head k="fails" label="Fails" sort={sort} onSort={onSort} num />
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <Fragment key={s.slug}>
                  <SourceRow s={s} onAsk={() => ask(s.slug)} />
                  {asking === s.slug && (
                    <tr>
                      <td colSpan={columns}>
                        <div ref={confirm} className="grid max-w-[640px] gap-2.5">
                          {s.enabled && <TextField label="Why pause it?" value={reason} maxLength={500} onChange={setReason} />}
                          <Confirm
                            yes={s.enabled ? "Yes, pause" : "Yes, resume"}
                            busy={busy || (s.enabled && !reason.trim())}
                            onYes={() => void change(s)}
                            onNo={close}
                          >
                            {s.enabled
                              ? `Stop collecting ${s.name}? The reason is kept on the source.`
                              : `Paused because: ${s.paused_reason ?? "no reason was written"}. Collect ${s.name} again from the next cycle?`}
                          </Confirm>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && <AddForm onAdded={load} />}
    </>
  );
}

function SourceRow({ s, onAsk }: { s: AdminSource; onAsk: () => void }) {
  return (
    <tr>
      <th scope="row" className="min-w-[160px] text-left" style={{ fontWeight: 500, padding: 10, borderBottom: "1px solid var(--line)", verticalAlign: "top" }}>
        <span className="block text-[14px]" style={{ color: "var(--ink)" }}>{s.name}</span>
        <span className="p-count block">{s.slug}</span>
      </th>
      <td className="min-w-[140px]">
        {s.enabled ? <Badge tone="ink">COLLECTING</Badge> : <Badge tone="dashed">{s.url ? "PAUSED" : "OFF · NO FEED"}</Badge>}
        {!s.enabled && s.paused_reason && (
          <span className="mt-1 block text-[13px] leading-[1.4]" style={{ color: "var(--ink-2)" }}>{s.paused_reason}</span>
        )}
      </td>
      <td className="num">{s.fetched === null ? NOT_COUNTED : s.fetched.toLocaleString("en-IN")}</td>
      <td>{s.fetched === null || !s.fetched_by_day ? NOT_COUNTED : <FetchedStrip fetched={s.fetched} byDay={s.fetched_by_day} />}</td>
      {COUNTERS.map((c) => {
        const v = c.of(s);
        return <td key={c.key} className="num">{v ? share(v.k, v.n) : NOT_COUNTED}</td>;
      })}
      <td className="num whitespace-nowrap">
        {s.median_words ? (
          <>
            {s.median_words.value.toLocaleString("en-IN")}
            <span className="p-count block">n {s.median_words.n.toLocaleString("en-IN")}</span>
          </>
        ) : (
          NOT_COUNTED
        )}
      </td>
      <td className="num">{s.attached ? share(s.attached.k, s.attached.n) : NOT_COUNTED}</td>
      <td className="num">{s.cost_usd === null ? NOT_COUNTED : usd(s.cost_usd)}</td>
      <td className="num whitespace-nowrap" style={{ textAlign: "left" }}>
        {s.checked_at && istTime(s.checked_at)}
        {s.ok_at && <span className="p-count block">OK {istTime(s.ok_at)}</span>}
      </td>
      <td className="num">{s.fail_count}</td>
      {/* One button that changes its words, so focus survives a pause or a resume. */}
      <td data-action={s.slug}>
        {(s.enabled || s.url) && (
          <Act variant={s.enabled ? "ghost" : "secondary"} label={`${s.enabled ? "Pause" : "Resume"} ${s.slug}`} onClick={onAsk}>
            {s.enabled ? "Pause" : "Resume"}
          </Act>
        )}
      </td>
    </tr>
  );
}

const LANGUAGES = Object.keys(LANG_NATIVE).map((code) => ({ value: code, label: langName(code) }));
const EMPTY = { slug: "", name: "", url: "", country: "IN", language: "en", publisher: "", state: "" };

/** Inline add: the API checks it again (and that the host is public); its refusal is shown in its words. */
function AddForm({ onAdded }: { onAdded: () => Promise<void> }) {
  const { session } = useAdmin();
  const [f, setF] = useState(EMPTY);
  const [error, setError] = useState("");
  const [added, setAdded] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof EMPTY) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setAdded("");
    try {
      const { publisher, state, ...rest } = f;
      await addSource(session, { ...rest, publisher: publisher || undefined, state: state || undefined });
      setAdded(f.slug);
      setF(EMPTY);
      await onAdded();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The source was not added");
    }
    setBusy(false);
  };
  return (
    <form className="admin-panel grid max-w-[640px] content-start gap-3" aria-labelledby="add-source" onSubmit={(e) => void submit(e)}>
      <h2 id="add-source" style={{ font: "var(--t-title-s)" }}>Add a source</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="Slug" required pattern="[a-z0-9_]{2,40}" hint="Lowercase letters, digits and _" value={f.slug} onChange={set("slug")} />
        <TextField label="Name" required maxLength={200} value={f.name} onChange={set("name")} />
      </div>
      <TextField label="Feed address" type="url" required maxLength={2000} value={f.url} onChange={set("url")} />
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="Country" required pattern="[A-Z]{2}" hint="Two letters, as IN" value={f.country} onChange={set("country")} />
        <SelectField label="Language" value={f.language} onChange={set("language")} options={LANGUAGES} />
        <TextField label="Publisher (optional)" pattern="[a-z0-9_]{2,40}" hint="The masthead's slug, when it has other feeds" value={f.publisher} onChange={set("publisher")} />
        <TextField label="State (optional)" pattern="IN-[A-Z]{2}" hint="When the feed is one state's desk, as IN-KA" value={f.state} onChange={set("state")} />
      </div>
      <p className="text-[13px] leading-[1.5]" style={{ color: "var(--ink-3)" }}>
        Collected from the next cycle. No sector: the gate and the classifier decide what its reports are about.
      </p>
      {error && <Alert tone="error">{error}</Alert>}
      {added && <Alert>{`Added ${added}. The collector reads it on its next cycle.`}</Alert>}
      <div>
        <button type="submit" className="p-btn p-btn--secondary" disabled={busy}>
          {busy ? "Adding…" : "Add"}
        </button>
      </div>
    </form>
  );
}
