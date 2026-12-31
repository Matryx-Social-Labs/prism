import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const fetchVersions = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", async () => ({ ...(await vi.importActual<typeof import("@/lib/api")>("@/lib/api")), fetchVersions }));

import { RecordHistory, correctionNotes } from "@/components/RecordHistory";

afterEach(() => fetchVersions.mockReset());

describe("RecordHistory — corrections always, versions on request", () => {
  it("prints each correction with its date and reason in words, and loads nothing until asked", () => {
    render(<RecordHistory current={{ title: "Current headline" }} onVersions={vi.fn()} eventId="e1" corrections={[{ created_at: "2026-09-24T06:00:00Z", reason: "prism_error", note: "The headline named the wrong district." }]} />);
    expect(screen.getByRole("heading", { name: "Correction" })).toBeVisible();
    expect(document.querySelector("#history time")).toHaveAttribute("dateTime", "2026-09-24T06:00:00Z");
    expect(screen.getByText("Prism corrected its own error.", { exact: false })).toBeVisible();
    expect(screen.getByText("The headline named the wrong district.")).toBeInTheDocument();
    expect(fetchVersions).not.toHaveBeenCalled();
  });

  it("compares a public earlier reading with the current record when asked", async () => {
    fetchVersions.mockResolvedValue({ corrections: [], versions: [{ replaced_at: "2026-09-23T06:00:00Z", title: "Old headline", summary: null, brief: "First point. Second point." }] });
    render(<RecordHistory current={{ title: "Current headline" }} onVersions={vi.fn()} eventId="e1" corrections={[]} />);
    await userEvent.click(screen.getByText("About this record"));
    await userEvent.click(screen.getByRole("button", { name: "Compare earlier readings" }));
    expect(await screen.findByText("Old headline")).toBeInTheDocument();
    expect(screen.getByText(/Second point/)).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Current reading" })).getByText("Current headline")).toBeVisible();
    expect(fetchVersions).toHaveBeenCalledWith("e1");
  });

  it("distinguishes an empty snapshot list from a claim that the record never changed", async () => {
    fetchVersions.mockResolvedValue({ corrections: [], versions: [] });
    render(<RecordHistory current={{ title: "Current headline" }} onVersions={vi.fn()} eventId="e1" corrections={[]} />);
    await userEvent.click(screen.getByText("About this record"));
    await userEvent.click(screen.getByRole("button", { name: "Compare earlier readings" }));
    expect(await screen.findByText(/No earlier snapshots/)).toBeInTheDocument();
  });

  it("labels the server window and keeps unserved fields out of the reading", async () => {
    const versions = Array.from({ length: 50 }, (_, i) => ({
      replaced_at: new Date(Date.UTC(2026, 0, 1, 0, 0, 50 - i)).toISOString(),
      title: String(i), summary: "Available summary", brief: null, specialist: "Restricted text",
    }));
    fetchVersions.mockResolvedValue({ corrections: [], versions });
    render(<RecordHistory current={{ title: "Current headline" }} onVersions={vi.fn()} eventId="e1" />);
    expect(screen.queryByText(/correction information|no corrections/i)).toBeNull();
    await userEvent.click(screen.getByText("About this record"));
    await userEvent.click(screen.getByRole("button", { name: "Compare earlier readings" }));
    expect(await screen.findByText("Showing the latest 50 earlier snapshots.")).toBeVisible();
    await userEvent.selectOptions(screen.getByLabelText("Earlier snapshot"), "49");
    expect(within(screen.getByRole("region", { name: "Earlier reading" })).getByText("49")).toBeVisible();
    expect(screen.queryByText("Restricted text")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Hide earlier readings" }));
    expect(screen.queryByRole("region", { name: "Earlier reading" })).toBeNull();
    expect(fetchVersions).toHaveBeenCalledTimes(1);
  });

  it("keeps tied public snapshots independently selectable for comparison", async () => {
    const replaced_at = "2026-01-01T00:00:00.001Z";
    const versions = ["First headline", "Second headline"].map(title => ({ title, replaced_at, summary: null, brief: null }));
    fetchVersions.mockResolvedValue({ corrections: [], versions });
    render(<RecordHistory current={{ title: "Current headline" }} onVersions={vi.fn()} eventId="e1" />);
    await userEvent.click(screen.getByText("About this record"));
    await userEvent.click(screen.getByRole("button", { name: "Compare earlier readings" }));
    const options = screen.getAllByRole("option");
    expect(options[0]).toHaveTextContent("First headline");
    expect(options[1]).toHaveTextContent("Second headline");
    await userEvent.selectOptions(screen.getByLabelText("Earlier snapshot"), options[1]);
    expect(within(screen.getByRole("region", { name: "Earlier reading" })).getByText("Second headline")).toBeVisible();
  });
});

it("renders each supplied nonblank note and preserves the canonical fragment without notes", () => {
  const props = { current: { title: "Current headline" }, eventId: "e1", onVersions: vi.fn() };
  const { rerender } = render(<RecordHistory {...props} />);
  const note = { created_at: "2026-09-24T06:00:00Z", reason: "prism_error" as const, note: "Current headline" };
  for (const corrections of [undefined, [], [{ ...note, note: " " }], [note], [note, { ...note, note: "Old headline" }]]) {
    rerender(<RecordHistory {...props} corrections={correctionNotes(corrections)} />);
    const expected = corrections?.filter(c => c.note.trim()).map(c => c.note) ?? [];
    expect(Array.from(document.querySelectorAll(".record-correction p"), p => p.textContent)).toEqual(expected);
    expect(screen.queryAllByRole("heading", { name: "Correction" })).toHaveLength(expected.length);
    expect(document.querySelectorAll(".record-correction time")).toHaveLength(expected.length);
    expect(document.getElementById("history")).toBeInTheDocument();
    expect(screen.queryByText(/no corrections|correction information is unavailable/i)).toBeNull();
  }
});

it("keeps distinct corrections through partial or overlapping history, including tied and unusable dates", () => {
  const first = { created_at: "2026-09-24T06:00:00Z", reason: "prism_error" as const, note: "First note" };
  const tied = { ...first, reason: "source_correction" as const };
  const undated = { ...first, created_at: "invalid", note: "Undated note" };
  const current = [first, undated];
  expect(correctionNotes(current, [])).toEqual(current);
  expect(correctionNotes(current, [undated])).toEqual(current);
  const notes = correctionNotes(current, [first, tied, undated]);
  expect(notes).toEqual([...current, tied]);
  render(<RecordHistory current={{ title: "Current headline" }} eventId="e1" corrections={notes} onVersions={vi.fn()} />);
  const sections = document.querySelectorAll<HTMLElement>(".record-correction");
  expect(sections[0]).toHaveTextContent("Prism corrected its own error.");
  expect(sections[1]).toHaveTextContent(undated.note);
  expect(sections[1].querySelector("time")).toBeNull();
  expect(sections[2]).toHaveTextContent("The outlet corrected its report.");
});
