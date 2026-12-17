import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";

import QualityPage from "@/app/admin/quality/page";
import type { Quality, QualityDay } from "@/lib/admin";

const fetchQuality = vi.hoisted(() => vi.fn());
const ADMIN = vi.hoisted(() => ({ session: { token: "t", userId: "u", email: "f@example.test" }, email: "f@example.test" }));
vi.mock("@/components/admin/AdminShell", async (orig) => ({ ...(await orig<typeof import("@/components/admin/AdminShell")>()), useAdmin: () => ADMIN }));
vi.mock("@/lib/admin", async (orig) => ({ ...(await orig<typeof import("@/lib/admin")>()), fetchQuality }));

const DAYS = ["2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17"];
// The API's _point: value is num/n, null when n is 0 or nothing was counted.
const pt = (day: string, num: number | null, n: number | null): QualityDay => ({ day, num, n, value: num !== null && n ? num / n : null });
const META = { source: "src", note: "note" };

// Shapes as common/quality.py returns them for 2026-12-17 (range.end is today, UTC).
const quality: Quality = {
  range: { days: 7, start: "2026-12-11", end: "2026-12-17", tz: "UTC" },
  figures: [
    {
      key: "cost_per_article", label: "Model cost per article", unit: "usd", ...META,
      days: [pt(DAYS[0], null, null), pt(DAYS[1], 0.5, 0), ...DAYS.slice(2).map((d) => pt(d, 1.2, 600))],
    },
    {
      key: "copies_found", label: "copies the judges found", unit: "ratio", ...META, floor: 0.65,
      days: [
        pt(DAYS[0], null, null), pt(DAYS[1], 3, 40), pt(DAYS[2], 0, 4), pt(DAYS[3], 2, 4), pt(DAYS[4], 1, 4),
        { ...pt(DAYS[5], 1, 5), provisional: true }, { ...pt(DAYS[6], 2, 6), provisional: true },
      ],
    },
    { key: "order_split", label: "Re-reads whose two orders disagree", unit: "ratio", ...META, absent: "unavailable" },
    {
      key: "fragmentation", label: "Share of a watched story's records in its largest story", unit: "ratio", ...META,
      watched: [
        {
          name: "iran_war",
          days: [
            { ...pt(DAYS[0], null, 0), stories: 0 },
            // Matched but none placed: the API sends num 0 (max of nothing) and value null.
            { day: DAYS[1], num: 0, n: 5, value: null, stories: 0 },
            ...DAYS.slice(2).map((d) => ({ ...pt(d, 3, 5), stories: 2 })),
          ],
        },
        { name: "asian_games", days: DAYS.map((d) => ({ ...pt(d, null, 0), stories: 0 })) },
      ],
    },
  ],
};

const panel = async (name: string) => within(await screen.findByRole("region", { name }));
const row = async (panelName: string, day: string) => (await panel(panelName)).getByRole("row", { name: new RegExp(day) });
const COPIES = "copies the judges found";
const FRAG = "Share of a watched story's records in its largest story";

beforeEach(() => {
  fetchQuality.mockReset().mockResolvedValue(quality);
});

describe("the quality page", () => {
  it("prints a share below 30 as k of n, and a rate at 30 or more with its count", async () => {
    render(<QualityPage />);
    expect(await row(COPIES, DAYS[3])).toHaveTextContent("2 of 4");
    expect(await row(COPIES, DAYS[3])).not.toHaveTextContent("%");
    expect(await row(COPIES, DAYS[1])).toHaveTextContent("8% · 3 of 40");
  });

  it("says the days are UTC days", async () => {
    render(<QualityPage />);
    expect(await screen.findByText(/UTC DAY/)).toBeInTheDocument();
  });

  it("prints a day not counted as not counted, never 0", async () => {
    render(<QualityPage />);
    for (const name of ["Model cost per article", COPIES]) {
      const r = await row(name, DAYS[0]);
      expect(r).toHaveTextContent("not counted");
      expect(r).not.toHaveTextContent(/\$0|\b0 of/);
    }
  });

  it("prints a real zero as 0 of n, not as not counted", async () => {
    render(<QualityPage />);
    const r = await row(COPIES, DAYS[2]);
    expect(r).toHaveTextContent("0 of 4");
    expect(r).not.toHaveTextContent("not counted");
  });

  it("prints the cost per article with its article count, and spend on a day with no article fetched", async () => {
    render(<QualityPage />);
    expect(await row("Model cost per article", DAYS[2])).toHaveTextContent("$0.0020 · 600 articles");
    expect(await row("Model cost per article", DAYS[1])).toHaveTextContent("$0.5000 spent · no articles fetched");
  });

  it("says a figure that could not be read is unavailable, and the others still render", async () => {
    render(<QualityPage />);
    const split = await panel("Re-reads whose two orders disagree");
    expect(split.getByText(/could not be read just now/i)).toBeInTheDocument();
    expect(split.queryByRole("table")).not.toBeInTheDocument();
    expect(await row(COPIES, DAYS[3])).toHaveTextContent("2 of 4");
  });

  it("prints one line and no table for a figure with no day counted", async () => {
    const empty: Quality = {
      ...quality,
      figures: quality.figures.map((f) =>
        "days" in f ? { ...f, days: f.days.map((d) => pt(d.day, null, null)) }
        : "watched" in f ? { ...f, watched: f.watched.map((w) => ({ ...w, days: w.days.map((d) => ({ ...pt(d.day, null, 0), stories: 0 })) })) }
        : f,
      ),
    };
    fetchQuality.mockResolvedValue(empty);
    render(<QualityPage />);
    for (const name of ["Model cost per article", FRAG]) {
      const p = await panel(name);
      expect(p.getByText("Not counted on any of these days.")).toBeInTheDocument();
      expect(p.queryByRole("table")).not.toBeInTheDocument();
    }
  });

  it("marks the provisional copies days and prints the floor", async () => {
    render(<QualityPage />);
    expect(await row(COPIES, DAYS[5])).toHaveTextContent("1 of 5 · may still change");
    expect(await row(COPIES, DAYS[4])).not.toHaveTextContent("may still change");
    expect((await panel(COPIES)).getByText(/0\.65/)).toBeInTheDocument();
  });

  it("prints each watched story per day, and says none placed rather than 0", async () => {
    render(<QualityPage />);
    const p = await panel(FRAG);
    expect(p.getByRole("columnheader", { name: "iran war" })).toBeInTheDocument();
    const placed = within(p.getByRole("row", { name: new RegExp(DAYS[2]) }));
    expect(placed.getAllByRole("cell")[0]).toHaveTextContent("3 of 5 in the largest story · 2 stories");
    const none = within(p.getByRole("row", { name: new RegExp(DAYS[1]) })).getAllByRole("cell");
    expect(none[0]).toHaveTextContent("5 matched · none placed in a story");
    expect(none[0]).not.toHaveTextContent(/\b0\b/);
    expect(none[1]).toHaveTextContent("none matched");
  });

  it("marks today's UTC day as so far, and only that day", async () => {
    render(<QualityPage />);
    for (const name of ["Model cost per article", COPIES, FRAG]) {
      expect(await row(name, DAYS[6])).toHaveTextContent("so far");
      expect(await row(name, DAYS[5])).not.toHaveTextContent("so far");
    }
  });

  it("names the two sampled precisions as not measured yet", async () => {
    render(<QualityPage />);
    const section = await panel("Not measured yet");
    expect(section.getByText(/Wrong-attach rate/)).toBeInTheDocument();
    expect(section.getByText(/Story attach precision/)).toBeInTheDocument();
    expect(section.queryByText(/\d/)).not.toBeInTheDocument();
  });

  it("asks for 7 days", async () => {
    render(<QualityPage />);
    await panel(COPIES);
    expect(fetchQuality).toHaveBeenCalledWith(ADMIN.session, 7);
  });

  it("says it is loading before the answer arrives", async () => {
    fetchQuality.mockReturnValue(new Promise(() => {}));
    render(<QualityPage />);
    expect(screen.getByText(/Loading the figures/)).toBeInTheDocument();
  });

  it("shows the API's message when the call fails", async () => {
    fetchQuality.mockRejectedValue(new Error("API 500"));
    render(<QualityPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("API 500");
    expect(screen.queryByText(/Loading the figures/)).not.toBeInTheDocument();
  });
});
