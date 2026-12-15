import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import EditionAdminPage from "@/app/admin/edition/page";
import { AdminError } from "@/lib/admin";

const fetchAdminEdition = vi.hoisted(() => vi.fn());
const setEditionOverride = vi.hoisted(() => vi.fn());
const clearEditionOverride = vi.hoisted(() => vi.fn());
const ADMIN = vi.hoisted(() => ({ session: { token: "t", userId: "u", email: "f@example.test" }, email: "f@example.test" }));
vi.mock("@/components/admin/AdminShell", async (orig) => ({ ...(await orig<typeof import("@/components/admin/AdminShell")>()), useAdmin: () => ADMIN }));
vi.mock("@/lib/admin", async (orig) => ({ ...(await orig<typeof import("@/lib/admin")>()), fetchAdminEdition, setEditionOverride, clearEditionOverride }));

const item = (id: string, over = {}) => ({
  id, subject: "politics", outlets: 6, languages: 2, latest_published_at: "2026-12-14T03:00:00Z",
  headline: { text: `Headline ${id}`, lang: "en", outlet: "The Hindu" },
  quote: null, story: null, photo: null, pinned: false, ...over,
});

const doc = (over = {}) => ({
  date: "2026-12-14", lang: "en", outlets_read: 40, switch: "shadow", edition_hour: 6,
  stored: { version: 3, updated_at: "2026-12-14T01:10:00Z" },
  items: [
    item("a", { pinned: true, quote: { text: "We will rebuild", lang: "en", speaker: "A Minister", role: null, outlet: "The Hindu", published_at: null } }),
    item("b", { story: { slug: "floods", name: "Assam floods", developments: 4 } }),
    item("c", { headline: null }),
  ],
  runners_up: [{ id: "r1", title: "Runner one", subject: "sport", outlets: 2, languages: 1 }],
  overrides: [
    { event_id: "a", action: "pin", actor: "f@example.test", created_at: "2026-12-14T02:00:00Z", title: "Headline a" },
    { event_id: "x", action: "remove", actor: "f@example.test", created_at: "2026-12-14T02:05:00Z", title: "Removed one" },
  ],
  ...over,
});

beforeEach(() => {
  // The page opens on today's IST date; the fixtures are 2026-12-14, so pin the clock (only Date: userEvent needs real timers).
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-14T06:00:00Z"));
  fetchAdminEdition.mockReset().mockResolvedValue(doc());
  setEditionOverride.mockReset().mockResolvedValue({});
  clearEditionOverride.mockReset().mockResolvedValue({});
});
afterEach(() => vi.useRealTimers());

const section = (name: string) => screen.getByRole("region", { name });

describe("admin edition", () => {
  it("prints the day's items in order with their counts, the pinned mark, the quote, and what is stored", async () => {
    render(<EditionAdminPage />);
    const items = within(await screen.findByRole("list", { name: "The edition" })).getAllByRole("listitem");
    expect(items.map((li) => within(li).queryByRole("link")?.textContent ?? "")).toEqual(["Headline a", "Headline b", ""]);
    expect(within(items[0]).getByText("Pinned")).toBeInTheDocument();
    expect(within(items[0]).getByText(/6 outlets · 2 languages/)).toBeInTheDocument();
    expect(within(items[0]).getByText(/We will rebuild/)).toBeInTheDocument();
    expect(within(items[0]).getByText(/A Minister/)).toBeInTheDocument();
    expect(within(items[1]).queryByText("Pinned")).toBeNull();
    expect(within(items[1]).getByText(/Assam floods/)).toBeInTheDocument();
    expect(within(items[2]).getByText(/No outlet headline/)).toBeInTheDocument();
    expect(screen.getByText(/SHADOW/)).toBeInTheDocument();
    expect(screen.getByText(/VERSION 3/)).toBeInTheDocument();
    expect(fetchAdminEdition).toHaveBeenCalledWith(ADMIN.session, expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), "en");
  });

  it("says when the day has not been written yet", async () => {
    fetchAdminEdition.mockResolvedValue(doc({ stored: null, items: [], runners_up: [], overrides: [] }));
    render(<EditionAdminPage />);
    expect(await screen.findByText(/NOT WRITTEN YET/)).toBeInTheDocument();
    expect(screen.getByText(/No record of this day's window is eligible/)).toBeInTheDocument();
  });

  it("removes an item, pins a runner-up, and reads the day again after each", async () => {
    render(<EditionAdminPage />);
    const b = (await screen.findByRole("link", { name: "Headline b" })).closest("li")!;
    await userEvent.click(within(b).getByRole("button", { name: "Remove" }));
    expect(setEditionOverride).toHaveBeenCalledWith(ADMIN.session, "2026-12-14", "b", "remove");
    await userEvent.click(within(b).getByRole("button", { name: "Pin" }));
    expect(setEditionOverride).toHaveBeenCalledWith(ADMIN.session, "2026-12-14", "b", "pin");
    await userEvent.click(within(section("Runners-up")).getByRole("button", { name: "Pin" }));
    expect(setEditionOverride).toHaveBeenCalledWith(ADMIN.session, "2026-12-14", "r1", "pin");
    expect(fetchAdminEdition).toHaveBeenCalledTimes(4);
  });

  it("a pinned item offers Unpin, which clears its pin", async () => {
    render(<EditionAdminPage />);
    const a = (await screen.findByRole("link", { name: "Headline a" })).closest("li")!;
    expect(within(a).queryByRole("button", { name: "Pin" })).toBeNull();
    await userEvent.click(within(a).getByRole("button", { name: "Unpin" }));
    expect(clearEditionOverride).toHaveBeenCalledWith(ADMIN.session, "2026-12-14", "a");
  });

  it("clears an override, and takes 'none there' as already cleared", async () => {
    clearEditionOverride.mockRejectedValueOnce(new AdminError(404, "No pin or remove on that record that day"));
    render(<EditionAdminPage />);
    const overrides = await screen.findByRole("list", { name: "Pins and removes" });
    const removed = within(overrides).getByText(/Removed one/).closest("li")!;
    expect(within(removed).getByText(/^Removed by f@example.test/)).toBeInTheDocument();
    await userEvent.click(within(removed).getByRole("button", { name: "Clear" }));
    expect(clearEditionOverride).toHaveBeenCalledWith(ADMIN.session, "2026-12-14", "x");
    expect(fetchAdminEdition).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows a refusal as an error", async () => {
    setEditionOverride.mockRejectedValueOnce(new AdminError(404, "Not a record this day's edition can hold"));
    render(<EditionAdminPage />);
    await userEvent.click(within(await screen.findByRole("region", { name: "Runners-up" })).getByRole("button", { name: "Pin" }));
    expect(await screen.findByText("Not a record this day's edition can hold")).toBeInTheDocument();
  });

  it("drops a slower answer for a day no longer picked, so a Pin lands on the day shown", async () => {
    let first!: (d: unknown) => void;
    fetchAdminEdition
      .mockReset()
      .mockReturnValueOnce(new Promise((r) => { first = r; }))
      .mockResolvedValue(doc({ date: "2026-12-11", items: [item("eleven")] }));
    render(<EditionAdminPage />);
    fireEvent.change(screen.getByLabelText("Day"), { target: { value: "2026-12-11" } });
    const eleven = (await screen.findByRole("link", { name: "Headline eleven" })).closest("li")!;
    first(doc()); // today's answer arrives last
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByRole("link", { name: "Headline a" })).toBeNull();
    await userEvent.click(within(eleven).getByRole("button", { name: "Pin" }));
    expect(setEditionOverride).toHaveBeenCalledWith(ADMIN.session, "2026-12-11", "eleven", "pin");
  });

  it("reads another day and another language when they are picked", async () => {
    render(<EditionAdminPage />);
    await screen.findByRole("link", { name: "Headline a" });
    fireEvent.change(screen.getByLabelText("Day"), { target: { value: "2026-12-10" } });
    await userEvent.selectOptions(screen.getByLabelText("Language"), "hi");
    expect(fetchAdminEdition).toHaveBeenLastCalledWith(ADMIN.session, "2026-12-10", "hi");
  });
});
