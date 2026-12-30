import { describe, expect, it } from "vitest";
import { chartOrder } from "./chart";
import { confidenceWords, readingContext } from "./reading";

describe("A model's confidence is printed in words, never as its number", () => {
  it.each([
    [0, "low confidence"],
    [0.49, "low confidence"],
    [0.5, "moderate confidence"],
    [0.74, "moderate confidence"],
    [0.75, "high confidence"],
    [1, "high confidence"],
  ])("%s → %s", (c, words) => {
    expect(confidenceWords(c)).toBe(words);
  });
});

describe("readingContext", () => {
  const id = (n: number) => `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, "0")}`;
  const first = "2026-01-01T09:00:00+05:30";
  const later = "2026-01-01T04:00:00Z";
  const occurrence = "2025-12-31T00:00:00Z";
  const revision = "2026-01-02T00:00:00Z";
  const current = { id: id(1), first_published_at: first, occurred_at: occurrence, is_current: false };
  const other = { id: id(2), first_published_at: later, occurred_at: null, is_current: true };
  const sources = [
    { article_id: "a", source_slug: "x", publisher: "p", language: "hi", published_at: later },
    { article_id: "b", source_slug: "y", publisher: "p", language: "en", published_at: first },
  ];
  const event = { ...current, sources, story_slug: "old", last_updated_at: revision, x_posts: [{ id: "c" }] };
  const story = {
    id: id(3), slug: "old", canonical_slug: "new", boundary_status: "verified",
    next_before: null, counts: { developments: 2 }, developments: [other, current],
  };
  const selection = { story, perspective: "reader", reportId: "b" };

  it("uses the survivor and canonical slug, orders by first publication and changes only the selected perspective", () => {
    const before = readingContext(event, selection);
    expect(before).toEqual({
      eventId: current.id, reportId: "b", revision, perspective: "reader",
      story: { id: story.id, slug: "new", members: [
        { id: current.id, firstReportedAt: first }, { id: other.id, firstReportedAt: later },
      ] },
      counts: { reports: 2, outlets: 1, languages: 2, developments: 2 },
      firstReportedAt: first, updatedAt: later,
    });
    expect(readingContext(event, { ...selection, perspective: "markets" })).toEqual({ ...before, perspective: "markets" });
    expect(story.developments).toEqual([other, current]);
  });

  it("keeps standalone evidence without attaching a stale report, social post or story", () => {
    const standalone = { ...event, story_slug: null };
    expect(readingContext(standalone, { ...selection, reportId: "c" })).toMatchObject({
      eventId: event.id, reportId: null, story: null,
      counts: { reports: 2, outlets: 1, languages: 2, developments: null },
    });
    expect(readingContext({ ...event, id: "" }, selection)).toBeNull();
  });

  it.each([
    { boundary_status: "provisional" }, { boundary_status: undefined }, { id: "" }, { canonical_slug: "" },
    { slug: "unrelated" }, { next_before: "cursor" }, { counts: { developments: 3 } },
    { developments: [current], counts: { developments: 1 } },
    { developments: [current, current] }, { developments: [current, { ...other, id: current.id.toUpperCase() }] },
    { developments: [other, { ...current, id: id(4) }] }, { developments: [current, { ...other, id: " " }] },
  ])("rejects unproven membership %# without losing the record", (change) => {
    expect(readingContext(event, { ...selection, story: { ...story, ...change } }))
      .toEqual(readingContext(event, { perspective: "reader", reportId: "b" }));
  });

  it("keeps each valid served publication ahead of fallback evidence", () => {
    const latest = "2026-01-01T06:00:00Z";
    const served = { ...event, first_published_at: later, projection: { latest_published_at: latest } };
    const context = readingContext(served, selection);
    expect(context).toMatchObject({ firstReportedAt: later, updatedAt: latest, revision });
    expect(context?.story?.members[0]).toEqual({ id: current.id, firstReportedAt: first });
    const missing = { ...story, developments: [other, { ...current, first_published_at: null }] };
    expect(readingContext(served, { ...selection, story: missing })?.story?.members[0])
      .toEqual({ id: current.id, firstReportedAt: later });
  });

  it.each([null, "2026-01-01T05:00:00Z"])("uses the open article time %s without substituting occurrence or revision", (published_at) => {
    const legacy = { ...event, first_published_at: null, sources: [{ ...sources[0], published_at }] };
    const missing = { ...story, developments: [{ ...current, first_published_at: null }, other] };
    const context = readingContext(legacy, { ...selection, story: missing });
    expect(context).toMatchObject({ firstReportedAt: published_at, updatedAt: published_at ?? revision, revision });
    expect(context?.story?.members).toEqual([
      { id: other.id, firstReportedAt: later }, { id: current.id, firstReportedAt: published_at },
    ]);
  });

  it("uses the earliest valid article only for its own member and puts undated UUIDs last in stable order", () => {
    const legacy = { ...event, first_published_at: "invalid" };
    const developments = [
      { ...other, id: id(4), first_published_at: "invalid" },
      { ...current, first_published_at: null },
      { ...other, first_published_at: null, occurred_at: occurrence },
    ];
    const context = readingContext(legacy, { ...selection, story: { ...story, developments, counts: { developments: 3 } } });
    expect(context?.firstReportedAt).toBe(first);
    expect(context?.story?.members).toEqual([
      { id: current.id, firstReportedAt: first },
      { id: other.id, firstReportedAt: null },
      { id: id(4), firstReportedAt: null },
    ]);
  });

  it("preserves an explicit zero when source detail is unavailable", () => {
    const missing = { ...event, sources: undefined };
    expect(readingContext(missing, selection)?.counts).toMatchObject({ reports: null, outlets: null, languages: null });
    expect(readingContext({ ...missing, projection: { source_count: 0 } }, selection)?.counts.outlets).toBe(0);
    expect(readingContext({ ...event, sources: [] }, selection)?.counts).toMatchObject({ reports: 0, outlets: 0, languages: 0 });
  });

  it("keeps chart rank by outlet count, then latest report, independent of first publication and revision", () => {
    const a = { source_count: 1, first_published_at: later, latest_published_at: later, last_updated_at: later };
    const b = { ...a, latest_published_at: first, last_updated_at: revision };
    const c = { ...b, source_count: 2 };
    expect(chartOrder([b, a, c])).toEqual([c, a, b]);
  });
});
