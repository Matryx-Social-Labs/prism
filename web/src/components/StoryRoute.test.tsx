import { transferableAbortController } from "node:util";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import { StoryRoute, useStoryRoute } from "@/components/StoryRoute";
import { resolveStory } from "@/lib/storyMembership";

// Exercise the typed client, including the unfiltered, headerless page shape.
const request = vi.fn<(request: Request) => Promise<Response>>();
beforeEach(() => {
  // Vitest pairs Node's Request with jsdom's incompatible AbortSignal.
  vi.stubGlobal("AbortController", transferableAbortController().constructor);
  vi.stubGlobal("fetch", request);
});
afterEach(() => {
  vi.unstubAllGlobals();
  request.mockReset();
});

const id = (n: number) => `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, "0")}`;
const row = (n: number) => ({
  id: id(n), title: `Row ${n}`, first_published_at: new Date(n * 1000).toISOString(),
  is_current: n === 3, facet: n === 1 ? "event" : "response", source_count: 1,
});
const page = (numbers: number[], next_before: string | null = null) => ({ developments: numbers.map(row), next_before });
const full = {
  id: id(10), label: "Story label", slug: "s", canonical_slug: "s", status: "dormant", boundary_status: "verified",
  indexable: false, counts: { developments: 3 }, first: row(1), latest: row(3), ...page([3, 2, 1]),
};
const partial = { ...full, ...page([3, 2], "c+1") };
const reply = (body: unknown) => request.mockResolvedValueOnce(Response.json(body));
const resolve = (current?: string) => resolveStory("s", new AbortController().signal, current);

function RecordRoute({ slug = "s", current = id(1) }) {
  const story = useStoryRoute(slug, current);
  return story && <StoryRoute story={story} />;
}

describe("StoryRoute", () => {
  it("walks the canonical slug, checks all members, then marks the survivor on the older page", async () => {
    reply(partial);
    reply(page([1]));
    let finish!: (r: Response) => void;
    request.mockReturnValueOnce(new Promise((r) => { finish = r; }));
    const { container } = render(<RecordRoute slug="old" current={id(1).toUpperCase()} />);
    await waitFor(() => expect(request).toHaveBeenCalledTimes(3));
    expect(container).toBeEmptyDOMElement();
    expect(request.mock.calls.map(([r]) => {
      const url = new URL(r.url);
      return url.pathname + url.search;
    })).toEqual([
      "/api/v1/trending/old", "/api/v1/trending/s/developments?before=c%2B1", "/api/v1/trending/s?limit=100",
    ]);
    expect(request.mock.calls.every(([r]) => r.cache === "no-store")).toBe(true);
    await act(async () => finish(Response.json({ ...full, label: "Final label" })));
    expect(screen.getByText("Final label")).toBeVisible();
    expect(screen.getByText("Reading now").closest("li")).toHaveAttribute("aria-current", "step");
    expect(screen.getByRole("link", { name: /Later.*Row 2/ })).toHaveAttribute("href", `/story/${id(2)}`);
    expect(screen.queryByText("Row 3")).toBeNull();
    expect(screen.getByRole("button", { name: "View all 3 records" })).toBeVisible();
  });

  it.each([[2, 1], [2, 2], [3, 2], [37, 1], [37, 18], [37, 37], [100, 100]])(
    "shows only immediate neighbours for %i records at position %i", async (total, current) => {
      const rows = Array.from({ length: total }, (_, i) => total - i);
      const detail = { ...full, latest: row(total), counts: { developments: total } };
      if (total > 30) {
        reply({ ...detail, ...page(rows.slice(0, 30), "more") });
        for (let i = 30; i < total; i += 30) reply(page(rows.slice(i, i + 30), i + 30 < total ? String(i) : null));
      }
      reply({ ...detail, ...page(rows) });
      render(<RecordRoute current={id(current)} />);
      expect(await screen.findByText(`${current} of ${total}`)).toBeVisible();
      expect(screen.getAllByRole("listitem").map(li => li.textContent?.match(/Row \d+/)?.[0])).toEqual(
        [current - 1, current, current + 1].filter(i => i && i <= total).map(i => `Row ${i}`));
      expect(screen.getByRole("button", { name: `View all ${total} records` })).toBeVisible();
      expect(screen.queryByText("Earlier") !== null).toBe(current > 1);
      expect(screen.queryByText("Later") !== null).toBe(current < total);
      expect(request).toHaveBeenCalledTimes(total > 30 ? Math.ceil(total / 30) + 1 : 1);
    },
  );

  it("derives latest and selected from first report and UUID, including a story with no open record", async () => {
    const tie = { ...row(1), first_published_at: row(2).first_published_at };
    const detail = { ...full, first: null, latest: null, developments: [tie, row(3), row(2)] };
    reply(detail);
    expect(await resolve(id(2))).toMatchObject({
      members: [{ id: id(1) }, { id: id(2) }, { id: id(3) }], latest: { id: id(3) }, selected: { id: id(2) },
    });
    reply(detail);
    expect(await resolve()).toMatchObject({ selected: null, latest: { id: id(3), is_current: false } });
  });

  it("matches the server's UUID order at both ends and inside a story regardless of locale", async () => {
    const a = row(2);
    const b = { ...row(3), id: id(3).replace(/^aa/, "b2"), first_published_at: a.first_published_at };
    // Danish collates 'aa' after 'b'. Exercise that default even on English CI.
    const danish = new Intl.Collator("da-DK");
    const compare = vi.spyOn(String.prototype, "localeCompare").mockImplementation(function (this: string, other) {
      return danish.compare(this, other);
    });
    try {
      for (const ordered of [[a, b], [row(1), a, b, row(4)]]) {
        const first = ordered[0], latest = ordered.at(-1)!;
        reply({ ...full, first, latest, counts: { developments: ordered.length }, developments: [...ordered].reverse() });
        expect(await resolve(a.id)).toMatchObject({
          members: ordered.map(({ id }) => ({ id })), selected: { id: a.id }, latest: { id: latest.id },
        });
      }
    } finally {
      compare.mockRestore();
    }
  });

  it("preserves publication order within a millisecond before breaking ties by UUID", async () => {
    const developments = [1, 2, 3].map((n) => ({ ...row(n), first_published_at: `2026-01-01T00:00:00.12300${4 - n}Z` }));
    reply({ ...full, first: null, latest: null, developments });
    expect(await resolve(id(2))).toMatchObject({ members: [{ id: id(3) }, { id: id(2) }, { id: id(1) }], latest: { id: id(1) } });
  });

  it.each([
    { status: "shadow" }, { boundary_status: undefined }, { id: "invalid" }, { slug: "unrelated" },
    { canonical_slug: "" }, { counts: { developments: 1 }, ...page([1]) },
    { counts: { developments: 2 } }, { counts: { developments: 4 } }, { next_before: undefined },
    { next_before: "extra" }, { developments: [row(3), row(2), { ...row(1), id: "" }] },
    { developments: [row(3), row(1), { ...row(1), id: id(1).toUpperCase() }] },
    { developments: [row(3), { ...row(2), first_published_at: null, occurred_at: row(2).first_published_at }, row(1)] },
    { first: row(2) }, { latest: row(2) }, { developments: [row(3), { ...row(2), title: "" }, row(1)] },
  ])("rejects an invalid detail %# without paging", async (change) => {
    reply({ ...full, ...change });
    expect(await resolve(id(1))).toBeNull();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("requires a valid open UUID present among the members", async () => {
    expect(await resolve("bad")).toBeNull();
    expect(request).not.toHaveBeenCalled();
    reply(full);
    expect(await resolve(id(4))).toBeNull();
  });

  it.each([
    page([]), page([2]), page([1, 2]), page([1], "another"), page([1], ""), { developments: [row(1)] },
  ])("rejects a malformed or inconsistent continuation %#", async (more) => {
    reply(partial);
    reply(more);
    expect(await resolve(id(1))).toBeNull();
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("rejects a repeated survivor across pages even when case changes and the total fits", async () => {
    reply(partial);
    reply({ developments: [{ ...row(2), id: id(2).toUpperCase() }], next_before: null });
    expect(await resolve(id(3))).toBeNull();
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("stops at a repeated cursor even with fresh IDs", async () => {
    reply({ ...full, ...page([3], "loop") });
    reply(page([2], "loop"));
    expect(await resolve(id(1))).toBeNull();
    expect(request).toHaveBeenCalledTimes(2);
  });

  it.each([
    { id: id(11) }, { canonical_slug: "moved" }, { boundary_status: "provisional" },
    { counts: { developments: 4 } }, { developments: [row(3), { ...row(2), id: id(4) }, row(1)] },
    { developments: [row(3), { ...row(2), first_published_at: row(1).first_published_at }, row(1)] },
  ])("discards a changed story on the closing detail %#", async (change) => {
    reply(partial);
    reply(page([1]));
    reply({ ...full, ...change });
    expect(await resolve(id(1))).toBeNull();
    expect(request).toHaveBeenCalledTimes(3);
  });

  it("follows successive older cursors until the terminal page", async () => {
    reply({ ...full, ...page([3], "a") });
    reply(page([2], "b"));
    reply(page([1]));
    reply(full);
    expect(await resolve(id(1))).toMatchObject({ selected: { id: id(1) } });
    expect(request.mock.calls.slice(1, 3).map(([r]) => new URL(r.url).search)).toEqual(["?before=a", "?before=b"]);
  });

  it("bounds work for oversized groups and tiny pages with endless unique cursors", async () => {
    reply({ ...partial, counts: { developments: 101 } });
    expect(await resolve(id(1))).toEqual({ kind: "link", slug: "s", indexable: false });
    expect(request).toHaveBeenCalledTimes(1);
    reply({ ...partial, counts: { developments: 100 } });
    for (const n of [4, 5, 6]) reply(page([n], String(n)));
    expect(await resolve(id(1))).toBeNull();
    expect(request).toHaveBeenCalledTimes(5);
  });

  it("aborts on unmount and never continues an abandoned walk", async () => {
    reply(partial);
    let finish!: (r: Response) => void;
    request.mockReturnValueOnce(new Promise((r) => { finish = r; }));
    const { unmount } = render(<RecordRoute />);
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
    unmount();
    expect(request.mock.calls[1][0].signal.aborted).toBe(true);
    await act(async () => finish(Response.json(page([1]))));
    expect(request).toHaveBeenCalledTimes(2);
  });
});
