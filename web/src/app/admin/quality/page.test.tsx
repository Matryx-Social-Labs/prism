import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";

import QualityPage from "@/app/admin/quality/page";
import type { Quality, QualityDay, QualityFigure } from "@/lib/admin";

const fetchQuality = vi.hoisted(() => vi.fn());
const SESSION = vi.hoisted(() => ({ token: "t", userId: "u", email: "f@example.test" }));
const ADMIN = vi.hoisted(() => ({ session: SESSION, email: "f@example.test" }));
vi.mock("@/components/admin/AdminShell", async (orig) => ({ ...(await orig<typeof import("@/components/admin/AdminShell")>()), useAdmin: () => ADMIN }));
vi.mock("@/lib/admin", async (orig) => ({ ...(await orig<typeof import("@/lib/admin")>()), fetchQuality }));

const DAYS = ["2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17"];
// The API's _point: value is num/n, null when n is 0 or nothing was counted.
const pt = (day: string, num: number | null, n: number | null): QualityDay => ({ day, num, n, value: num !== null && n ? num / n : null });
const META = { source: "src", note: "note" };

// Shapes as common/quality.py returns them for 2026-12-17, oldest day first (range.end is today, UTC).
const quality: Quality = {
  range: { days: 7, start: "2026-12-11", end: "2026-12-17", tz: "UTC" },
  figures: [
    {
      key: "cost_per_article", label: "Model cost per article", unit: "usd", ...META,
      days: [
        pt(DAYS[0], null, null), pt(DAYS[1], 0.5, 0), pt(DAYS[2], 1.2, 600), pt(DAYS[3], 0.02, 500), pt(DAYS[4], 0.0005, 1),
        pt(DAYS[5], 1.2, 600), pt(DAYS[6], 1.2, 600),
      ],
    },
    {
      // The API sends this label in lower case.
      key: "copies_found", label: "copies the judges found", unit: "ratio", ...META, floor: 0.65,
      days: [
        pt(DAYS[0], null, null), pt(DAYS[1], 3, 40), pt(DAYS[2], 0, 4), pt(DAYS[3], 2, 29), pt(DAYS[4], 3, 30),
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
            { ...pt(DAYS[0], null, 0), n: 0, stories: 0 },
            // Matched but none placed: the API sends num 0 (max of nothing) and value null.
            { day: DAYS[1], num: 0, n: 5, value: null, stories: 0 },
            ...DAYS.slice(2).map((d) => ({ ...pt(d, 3, 5), n: 5, stories: 2 })),
          ],
        },
        { name: "asian_games", days: DAYS.map((d) => ({ ...pt(d, null, 0), n: 0, stories: 0 })) },
      ],
    },
  ],
};

const COST = "Model cost per article";
const COPIES = "Copies the judges found";
const SPLIT = "Re-reads whose two orders disagree";
const FRAG = "Share of a watched story's records in its largest story";
const section = async (name: string) => (await screen.findByRole("heading", { level: 2, name })).closest("section") as HTMLElement;
const panel = async (name: string) => within(await section(name));
const row = async (name: string, day: string) => (await panel(name)).getByRole("row", { name: new RegExp(day) });
const cells = async (name: string, day: string) => within(await row(name, day)).getAllByRole("cell");
const dayCell = async (name: string, day: string) => within(await row(name, day)).getByRole("rowheader");
const story = async (name: string) => within((await panel(FRAG)).getByRole("table", { name: `${FRAG} — ${name}` }));
const storyCells = async (name: string, day: string) => within((await story(name)).getByRole("row", { name: new RegExp(day) })).getAllByRole("cell");
const withFigure = (key: string, change: Partial<QualityFigure>): Quality => ({
  ...quality,
  figures: quality.figures.map((f) => (f.key === key ? ({ ...f, ...change } as QualityFigure) : f)),
});

beforeEach(() => {
  ADMIN.session = SESSION;
  fetchQuality.mockReset().mockResolvedValue(quality);
});

describe("the quality page", () => {
  it("prints a share below 30 as k of n, and from 30 on a rate with its count", async () => {
    render(<QualityPage />);
    expect((await cells(COPIES, DAYS[3]))[0]).toHaveTextContent(/^2 of 29$/);
    expect((await cells(COPIES, DAYS[4]))[0]).toHaveTextContent(/^10% · 3 of 30$/);
    expect((await cells(COPIES, DAYS[1]))[0]).toHaveTextContent(/^8% · 3 of 40$/);
  });

  it("says the days are UTC days", async () => {
    render(<QualityPage />);
    expect(await screen.findByText(/UTC DAY/)).toBeInTheDocument();
  });

  it("titles each figure with the API's label, first letter capitalised, and heads its columns in short", async () => {
    render(<QualityPage />);
    const copies = await panel(COPIES);
    expect(copies.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Day (UTC)", "Copies of new records"]);
    expect((await panel(COST)).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Day (UTC)", "Per article", "Articles", "Spent"]);
  });

  it("heads a ratio figure it has no short head for as Share", async () => {
    fetchQuality.mockResolvedValue(withFigure("order_split", { key: "a_new_ratio", days: [pt(DAYS[6], 1, 4)] } as Partial<QualityFigure>));
    render(<QualityPage />);
    expect((await panel(SPLIT)).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Day (UTC)", "Share"]);
  });

  it("lists the newest day first", async () => {
    render(<QualityPage />);
    const rows = (await panel(COPIES)).getAllByRole("row").slice(1);
    expect(rows[0]).toHaveTextContent(DAYS[6]);
    expect(rows[6]).toHaveTextContent(DAYS[0]);
    expect((await story("Iran war")).getAllByRole("row")[1]).toHaveTextContent(DAYS[6]);
  });

  it("prints a day not counted as a dash read as not counted, never 0, with its key under the table", async () => {
    render(<QualityPage />);
    for (const name of [COST, COPIES]) {
      for (const cell of await cells(name, DAYS[0])) {
        expect(cell).toHaveTextContent(/^—not counted$/);
        expect(within(cell).getByText("—")).toHaveAttribute("aria-hidden", "true");
      }
      expect((await panel(name)).getByText(/— not counted/)).toBeInTheDocument();
    }
  });

  it("prints large counts in a share with the table's thousands separator", async () => {
    fetchQuality.mockResolvedValue(withFigure("copies_found", { days: [pt(DAYS[5], 2, 5000), pt(DAYS[6], 2000, 4000)] } as Partial<QualityFigure>));
    render(<QualityPage />);
    expect((await cells(COPIES, DAYS[5]))[0]).toHaveTextContent(/^0% · 2 of 5,000$/);
    expect((await cells(COPIES, DAYS[6]))[0]).toHaveTextContent(/^50% · 2,000 of 4,000$/);
  });

  it("prints a real zero as 0 of n", async () => {
    render(<QualityPage />);
    expect((await cells(COPIES, DAYS[2]))[0]).toHaveTextContent(/^0 of 4$/);
  });

  it("prints a day with nothing to count as 0 of 0, since it was counted", async () => {
    fetchQuality.mockResolvedValue(withFigure("order_split", { days: [pt(DAYS[5], 1, 4), pt(DAYS[6], 0, 0)] } as Partial<QualityFigure>));
    render(<QualityPage />);
    expect((await cells(SPLIT, DAYS[6]))[0]).toHaveTextContent(/^0 of 0$/);
    expect((await panel(SPLIT)).getAllByRole("columnheader")[1]).toHaveTextContent("Flipped of re-reads");
  });

  it("still prints the table, with no key line, when every day is a real 0 of n", async () => {
    fetchQuality.mockResolvedValue(withFigure("copies_found", { days: DAYS.map((d) => pt(d, 0, 4)) } as Partial<QualityFigure>));
    render(<QualityPage />);
    expect((await cells(COPIES, DAYS[3]))[0]).toHaveTextContent(/^0 of 4$/);
    expect((await panel(COPIES)).queryByText(/— not counted/)).not.toBeInTheDocument();
  });

  it("prints cost per article to five places, articles and spend as numbers, and a dash when no article was fetched", async () => {
    render(<QualityPage />);
    const text = async (day: string) => (await cells(COST, day)).map((c) => c.textContent);
    expect(await text(DAYS[2])).toEqual(["$0.00200", "600", "$1.20"]);
    expect(await text(DAYS[3])).toEqual(["$0.00004", "500", "$0.0200"]);
    expect(await text(DAYS[4])).toEqual(["$0.00050", "1", "$0.0005"]);
    expect(await text(DAYS[1])).toEqual(["—no articles fetched", "0", "$0.5000"]);
    expect((await panel(COST)).getByText(/— no articles fetched/)).toBeInTheDocument();
  });

  it("says a figure that could not be read is unavailable, and the others still render", async () => {
    render(<QualityPage />);
    const split = await panel(SPLIT);
    expect(split.getByText(/could not be read just now/i)).toBeInTheDocument();
    expect(split.queryByRole("table")).not.toBeInTheDocument();
    expect((await cells(COPIES, DAYS[2]))[0]).toHaveTextContent("0 of 4");
  });

  it("treats a figure of a shape it does not know as unavailable instead of failing", async () => {
    const future = { key: "future", label: "A later figure", unit: "ratio", ...META, series: [] } as unknown as QualityFigure;
    fetchQuality.mockResolvedValue({ ...quality, figures: [future, ...quality.figures] });
    render(<QualityPage />);
    expect((await panel("A later figure")).getByText(/could not be read just now/i)).toBeInTheDocument();
    expect((await cells(COPIES, DAYS[2]))[0]).toHaveTextContent("0 of 4");
  });

  it("prints one line and no table for a figure with no day counted, and folds stories nothing matched", async () => {
    const empty: Quality = {
      ...quality,
      figures: quality.figures.map((f) =>
        "days" in f ? { ...f, days: f.days.map((d) => pt(d.day, null, null)) }
        : "watched" in f ? { ...f, watched: f.watched.map((w) => ({ ...w, days: w.days.map((d) => ({ ...d, num: null, n: 0, value: null, stories: 0 })) })) }
        : f,
      ),
    };
    fetchQuality.mockResolvedValue(empty);
    render(<QualityPage />);
    const cost = await panel(COST);
    expect(cost.getByText("Not counted on any of these days.")).toBeInTheDocument();
    expect(cost.queryByRole("table")).not.toBeInTheDocument();
    const frag = await panel(FRAG);
    expect(frag.getByText("No record matched on these days: Iran war, Asian games.")).toBeInTheDocument();
    expect(frag.queryByRole("table")).not.toBeInTheDocument();
  });

  it("says so when no figure came back", async () => {
    fetchQuality.mockResolvedValue({ ...quality, figures: [] });
    render(<QualityPage />);
    expect(await screen.findByText("No figures came back.")).toBeInTheDocument();
  });

  it("marks provisional days and today in the day cell, never among the counts, and says why under the title", async () => {
    render(<QualityPage />);
    expect(await dayCell(COPIES, DAYS[6])).toHaveTextContent(/^2026-12-17 · provisional · so far$/);
    expect(await dayCell(COPIES, DAYS[5])).toHaveTextContent(/^2026-12-16 · provisional$/);
    expect(await dayCell(COPIES, DAYS[4])).toHaveTextContent(/^2026-12-15$/);
    // Only the date is kept on one line; the marks after it may wrap under it at 390.
    const date = within(await dayCell(COPIES, DAYS[6])).getByText("2026-12-17");
    expect(date).toHaveClass("whitespace-nowrap");
    expect(date).toHaveTextContent(/^2026-12-17$/);
    expect((await cells(COPIES, DAYS[6]))[0]).toHaveTextContent(/^2 of 6$/);
    const sub = (await panel(COPIES)).getByText(/0\.65/);
    expect(sub).toHaveTextContent(/^judge score 0\.65 or above · last two days provisional$/i);
  });

  it("marks only range.end as so far", async () => {
    fetchQuality.mockResolvedValue({ ...quality, range: { ...quality.range, end: DAYS[5] } });
    render(<QualityPage />);
    expect(await dayCell(COST, DAYS[5])).toHaveTextContent("so far");
    expect(await dayCell(COST, DAYS[6])).not.toHaveTextContent("so far");
    expect((await story("Iran war")).getByRole("row", { name: new RegExp(DAYS[6]) })).not.toHaveTextContent("so far");
  });

  it("gives each matched story a table of counts under its name, and folds the stories nothing matched", async () => {
    render(<QualityPage />);
    const frag = await panel(FRAG);
    expect(frag.getByRole("heading", { level: 3, name: "Iran war" })).toBeInTheDocument();
    expect((await story("Iran war")).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Day (UTC)", "Matched", "In largest", "Stories"]);
    const text = async (day: string) => (await storyCells("Iran war", day)).map((c) => c.textContent);
    expect(await text(DAYS[2])).toEqual(["5", "3 of 5", "2"]);
    expect(await text(DAYS[1])).toEqual(["5", "—none placed in a story", "0"]);
    expect(await text(DAYS[0])).toEqual(["0", "—nothing matched", "0"]);
    expect(frag.getByText("— nothing matched, or none placed in a story")).toBeInTheDocument();
    expect(frag.getByText("No record matched on these days: Asian games.")).toBeInTheDocument();
    expect(frag.queryByRole("heading", { level: 3, name: "Asian games" })).not.toBeInTheDocument();
  });

  it("prints a placed share of 0 as 0 of n, not as none placed", async () => {
    const frag = quality.figures[3] as Extract<QualityFigure, { watched: unknown }>;
    const watched = [{ name: "iran_war", days: [{ day: DAYS[6], num: 0, n: 5, value: 0, stories: 1 }] }];
    fetchQuality.mockResolvedValue(withFigure(frag.key, { watched } as Partial<QualityFigure>));
    render(<QualityPage />);
    expect((await storyCells("Iran war", DAYS[6]))[1]).toHaveTextContent(/^0 of 5$/);
  });

  it("names the two sampled precisions as not measured yet, in one line", async () => {
    render(<QualityPage />);
    expect((await panel("Not measured yet")).getByText("Wrong-attach rate and story attach precision each need a labelled daily sample, so neither is shown.")).toBeInTheDocument();
  });

  it("asks for 7 days", async () => {
    render(<QualityPage />);
    await panel(COPIES);
    expect(fetchQuality).toHaveBeenCalledWith(ADMIN.session, 7);
  });

  it("says it is loading, to a screen reader too, before the answer arrives", async () => {
    fetchQuality.mockReturnValue(new Promise(() => {}));
    render(<QualityPage />);
    expect(screen.getByRole("status")).toHaveTextContent(/Loading the figures/);
  });

  it("shows the API's message when the call fails", async () => {
    fetchQuality.mockRejectedValue(new Error("API 500"));
    render(<QualityPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("API 500");
    expect(screen.queryByText(/Loading the figures/)).not.toBeInTheDocument();
  });

  it("drops the figures it showed when a later read fails, rather than leaving them beside the error", async () => {
    const { rerender } = render(<QualityPage />);
    await panel(COPIES);
    fetchQuality.mockRejectedValue(new Error("API 500"));
    ADMIN.session = { ...SESSION, token: "t2" };
    rerender(<QualityPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("API 500");
    expect(screen.queryByRole("heading", { level: 2, name: COPIES })).not.toBeInTheDocument();
  });

  it("keeps the newer answer when an older read comes back last", async () => {
    let older: (q: Quality) => void = () => {};
    let newer: (q: Quality) => void = () => {};
    fetchQuality
      .mockReturnValueOnce(new Promise<Quality>((r) => { older = r; }))
      .mockReturnValueOnce(new Promise<Quality>((r) => { newer = r; }));
    const { rerender } = render(<QualityPage />);
    ADMIN.session = { ...SESSION, token: "t2" };
    rerender(<QualityPage />);
    await act(async () => newer({ ...quality, figures: [{ ...quality.figures[2], label: "The newer answer" } as QualityFigure] }));
    await act(async () => older(quality));
    expect(screen.getByRole("heading", { level: 2, name: "The newer answer" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 2, name: COPIES })).not.toBeInTheDocument();
  });
});
