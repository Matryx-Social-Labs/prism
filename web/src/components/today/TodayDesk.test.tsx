import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import type { FeedItem, TrendingStory } from "@/lib/api";
import { TodayDesk } from "@/components/today/TodayDesk";

const resolveStory = vi.hoisted(() => vi.fn());
vi.mock("@/lib/storyMembership", () => ({ resolveStory }));

const item = (over: Partial<FeedItem>): FeedItem =>
  ({
    id: "e1", title: "A story on the chart", headline_lang: "en", available_languages: [], summary: null, sector: "politics",
    subsector: null, regions: [], image_url: null, is_regional: false, coverage: null, event_type: null, source_count: 3,
    cvss_score: null, cvss_severity: null, kev_listed: false, cve_ids: [], tickers: [], catalyst: null, outlets: [],
    ...over,
  }) as FeedItem;

const story = { slug: "s1", label: "ಕಾವೇರಿ ನೀರು ಹಂಚಿಕೆ", boundary_status: "verified", developments: 3, source_count: 4, last_updated_at: null } as unknown as TrendingStory;

// The :lang() rules in globals.css (Indic line-height and type) reach a title only through its own lang.
describe("TodayDesk — a title's language", () => {
  it("tags a ranked row's Kannada title and a developing story's Kannada name", () => {
    const layout = { lead: item({}), next: [item({ id: "e2", title: "ಬೆಂಗಳೂರು ಮಳೆ ಸುದ್ದಿ", headline_lang: "kn" })], sections: [] };
    render(<TodayDesk layout={layout} developing={[story]} primaryLang="en" lastOpened={null} />);
    expect(screen.getByText("ಬೆಂಗಳೂರು ಮಳೆ ಸುದ್ದಿ")).toHaveAttribute("lang", "kn");
    expect(screen.getByText("ಕಾವೇರಿ ನೀರು ಹಂಚಿಕೆ")).toHaveAttribute("lang", "kn");
    // A span, not a heading: .p-headline is what lets globals.css give it the Indic line-height floor.
    expect(screen.getByText("ಬೆಂಗಳೂರು ಮಳೆ ಸುದ್ದಿ")).toHaveClass("p-headline");
    expect(screen.getByText("ಕಾವೇರಿ ನೀರು ಹಂಚಿಕೆ")).toHaveClass("p-headline");
  });
});

it("appends four records, focuses the first addition and announces the partial final batch", async () => {
  const user = userEvent.setup();
  const all = Array.from({ length: 10 }, (_, i) => item({ id: String(i), title: `Record ${i + 1}` }));
  const section = { key: "politics", title: "Politics", href: null, all, items: all.slice(0, 6), total: all.length };
  const desk = (rows: FeedItem[]) => <TodayDesk layout={{ lead: item({ id: "lead" }), next: [],
    sections: [{ ...section, all: rows, items: rows.slice(0, 4) }] }} primaryLang="en" developing={[]} lastOpened={null} />;
  const mounted = render(desk(all));
  const more = screen.getByRole("button", { name: "Load four more" });
  more.focus();
  await user.keyboard("{Enter}");
  expect(screen.getByText("Record 5").closest("a")).toHaveFocus();
  expect(screen.getByText("Record 4").closest("li")).not.toHaveClass("today-arrival");
  const delay = (n: number) => screen.getByText(`Record ${n}`).closest("li")?.style.getPropertyValue("--today-arrival-delay");
  expect([5, 6, 7, 8].map(delay)).toEqual(["0ms", "40ms", "80ms", "120ms"]);
  expect(screen.getByRole("status")).toHaveTextContent("5–8 of 10");
  await user.click(screen.getByRole("button", { name: "Show 2 more" }));
  expect(screen.getByText("Record 9").closest("a")).toHaveFocus();
  expect([9, 10].map(delay)).toEqual(["0ms", "40ms"]);
  expect(screen.getByRole("status")).toHaveTextContent("9–10 of 10. End of section.");
  expect(screen.getAllByRole("link", { name: /Record \d/ })).toHaveLength(10);
  mounted.rerender(desk([...all].reverse()));
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});

it("revalidates a replaced lead and never publishes a late or failed association", async () => {
  const original = item({ id: "lead", story_slug: "linked", available_lenses: ["reader"], indexable: false });
  const desk = (lead: FeedItem) => <TodayDesk layout={{ lead, next: [item({ id: "other", story_slug: "unopened" })], sections: [] }}
    primaryLang="en" developing={[]} lastOpened={null} />;
  const verified = { kind: "verified", selected: original };
  resolveStory.mockReset().mockResolvedValueOnce(verified);
  const mounted = render(desk(original));
  expect(await screen.findByRole("link", { name: "Story timeline" })).toHaveAttribute("rel", "nofollow");
  expect(screen.getByRole("link", { name: "Brief" })).toHaveAttribute("rel", "nofollow");
  let finish!: (value: typeof verified) => void;
  resolveStory.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  mounted.rerender(desk({ ...original }));
  expect(screen.queryByRole("link", { name: "Story timeline" })).toBeNull();
  mounted.rerender(desk({ ...original, story_slug: null, available_lenses: [] }));
  await act(async () => finish(verified));
  expect(screen.queryByRole("link", { name: "Story timeline" })).toBeNull();
  expect(screen.queryByRole("link", { name: "Brief" })).toBeNull();
  resolveStory.mockRejectedValueOnce(new Error("unavailable"));
  mounted.rerender(desk({ ...original, story_slug: "replacement" }));
  await waitFor(() => expect(resolveStory).toHaveBeenCalledTimes(3));
  expect(screen.queryByRole("link", { name: "Story timeline" })).toBeNull();
  expect(resolveStory.mock.calls.map(([slug]) => slug)).toEqual(["linked", "linked", "replacement"]);
});
