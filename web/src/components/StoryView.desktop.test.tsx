import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { StoryView } from "@/components/StoryView";
import type { EventDetail } from "@/lib/api";
import { resizeObservers } from "../../vitest.setup";

vi.mock("next/navigation", () => ({ usePathname: () => "/story/e1", useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return { ...actual, fetchBrief: vi.fn(async () => null), fetchQuestions: vi.fn(async () => []) };
});
vi.mock("@/lib/lenses", () => ({
  useLenses: () => [{ slug: "reader", short: "Reader", color: "#111", bg: "#eee", tagline: "t" }],
  lensMeta: () => ({ slug: "reader", short: "Reader", color: "#111", bg: "#eee", tagline: "t" }),
}));

const EVENT = {
  id: "e1",
  title: "A story",
  summary: "A summary.",
  sector: "politics",
  subsector: null,
  image_url: null,
  regions: [],
  occurred_at: "2026-07-01T00:00:00Z",
  last_updated_at: "2026-07-01T00:00:00Z",
  projection: {},
  lens_briefs: { reader: "The reader take." },
  lens_points: {},
  available_lenses: ["reader"],
  coverage: null,
  entities: [],
  sources: [{ article_id: "s1", source_name: "The Hindu", source_slug: "thehindu", url: "https://x.test/a", title: "A report" }],
  perspectives: [],
  impacts: [],
  claims: [],
} as unknown as EventDetail;

beforeEach(() => localStorage.clear());

/**
 * jsdom has no viewport, so both trees render and a plain getByText proves
 * nothing about which width sees a thing. What DOES carry the width is the
 * class: anything inside `.lg:hidden` is invisible on desktop. So these assert
 * on ancestry rather than presence.
 */
function hiddenOnDesktop(el: HTMLElement | null): boolean {
  return Boolean(el?.closest(".lg\\:hidden"));
}

describe("the desktop story page", () => {
  it("measures the article on resize and moves the same navigation below the folded mast", async () => {
    render(<StoryView event={EVENT} />);
    const bar = screen.getByRole("progressbar", { name: "Reading progress" });
    expect(bar).toHaveAttribute("aria-valuenow", "0");
    const article = bar.closest("article")!;
    const brief = document.getElementById("lens-brief")!;
    let height = innerHeight + 600;
    article.getBoundingClientRect = () => new DOMRect(0, -300, 800, height);
    brief.getBoundingClientRect = () => new DOMRect(0, 120, 800, 300);
    const resize = () => act(async () => {
      fireEvent.resize(window);
      await new Promise(resolve => requestAnimationFrame(resolve));
    });
    await resize();
    expect(bar).toHaveAttribute("aria-valuenow", "50");
    expect(bar).not.toHaveAttribute("aria-live");
    const nav = screen.getByRole("navigation", { name: "Sections" });
    expect(nav.closest("#record-sections")).toBeNull();
    expect(within(nav).getByRole("link", { name: "The brief" })).toHaveAttribute("aria-current", "true");
    height = innerHeight + 300;
    await resize();
    expect(bar).toHaveAttribute("aria-valuenow", "100");
    height = innerHeight - 100;
    await resize();
    expect(bar).toHaveAttribute("aria-valuenow", "100");
    expect(bar.style.transform).toBe("scaleX(1)");
    height = innerHeight + 600;
    await resize();
    expect(bar).toHaveAttribute("aria-valuenow", "50");

    const more = screen.getByRole("button", { name: "Sections and navigation" });
    within(nav).getByRole("link", { name: "The brief" }).focus();
    brief.getBoundingClientRect = () => new DOMRect(0, 400, 800, 300);
    await resize();
    expect(more).toHaveFocus();
    fireEvent.click(more);
    screen.getByRole("link", { name: "The brief" }).focus();
    brief.getBoundingClientRect = () => new DOMRect(0, 120, 800, 300);
    await resize();
    expect(more).toHaveFocus();
    expect(screen.getAllByRole("navigation", { name: "Sections" })).toHaveLength(1);
    fireEvent.keyDown(more, { key: "Escape" });
    expect(more).toHaveFocus();
  });

  it("keeps pointer targets still and recenters on both keyboard and pointer exits to More", async () => {
    render(<StoryView event={EVENT} />);
    const article = screen.getByRole("progressbar").closest("article")!;
    article.getBoundingClientRect = () => new DOMRect(0, -300, 800, innerHeight + 600);
    document.getElementById("lens-brief")!.getBoundingClientRect = () => new DOMRect(0, 120, 800, 300);
    fireEvent.scroll(window);
    const nav = await screen.findByRole("navigation", { name: "Sections" });
    const brief = within(nav).getByRole("link", { name: "The brief" });
    const coverage = within(nav).getByRole("link", { name: /Coverage/ });
    Object.defineProperties(nav, { clientWidth: { value: 300 }, scrollWidth: { value: 600 } });
    Object.defineProperties(brief, { offsetLeft: { value: 120 }, offsetWidth: { value: 100 } });
    Object.defineProperties(coverage, { offsetLeft: { value: 320 }, offsetWidth: { value: 100 } });

    // jsdom has no pointer/keyboard modality for :focus-visible.
    const more = screen.getByRole("button", { name: "Sections and navigation" });
    let keyboard = false;
    for (const element of [brief, coverage, more]) {
      const matches = element.matches.bind(element);
      vi.spyOn(element, "matches").mockImplementation(q => q === ":focus-visible" ? keyboard : matches(q));
    }
    coverage.focus();
    expect(nav.scrollLeft).toBe(0);
    keyboard = true;
    brief.focus();
    expect(nav.scrollLeft).toBe(20);
    coverage.focus();
    expect(nav.scrollLeft).toBe(220);
    more.focus();
    expect(more).toHaveFocus();
    expect(brief).toHaveAttribute("aria-current", "true");
    expect(nav.scrollLeft).toBe(20);
    coverage.focus();
    expect(nav.scrollLeft).toBe(220);
    keyboard = false;
    more.focus();
    expect(more).toHaveFocus();
    expect(nav.scrollLeft).toBe(20);
  });

  it.each(["settled", "wheel", "keyboard", "session"])("corrects just one shift above an explicit jump (%s)", reason => {
    render(<StoryView event={EVENT} />);
    const about = document.getElementById("record-about")!;
    const scroll = vi.fn();
    about.scrollIntoView = scroll;
    let top = 500;
    about.getBoundingClientRect = () => new DOMRect(0, top, 320, 80);
    fireEvent.click(screen.getByRole("button", { name: "Sections and navigation" }));
    fireEvent.click(screen.getByRole("link", { name: "About this record" }));
    expect(about.querySelector("summary")).toHaveFocus();
    expect(scroll).toHaveBeenCalledOnce();
    const reflow = () => act(() => {
      for (const observer of resizeObservers) {
        if (!observer.disconnected) observer.cb([], {} as ResizeObserver);
      }
    });
    reflow();
    expect(scroll).toHaveBeenCalledOnce();
    if (reason === "wheel") fireEvent.wheel(window);
    if (reason === "keyboard") fireEvent.keyDown(window, { key: "ArrowUp" });
    if (reason === "session") window.dispatchEvent(new Event("prism-session"));
    top += 179;
    reflow();
    top += 40;
    reflow();
    expect(scroll).toHaveBeenCalledTimes(reason === "settled" ? 2 : 1);
    if (reason === "settled") expect(scroll).toHaveBeenLastCalledWith({ block: "start", behavior: "instant" });
  });

  it("replaces the site mast only while the event is mounted and retains navigation in overflow", () => {
    const site = document.createElement("header");
    const main = document.createElement("main");
    main.dataset.record = "";
    const style = document.createElement("style");
    style.textContent = readFileSync(join(__dirname, "story/record.css"), "utf8");
    document.head.append(style);
    document.body.append(site, main);
    try {
      const { rerender } = render(<StoryView event={EVENT} />, { container: main });
      expect(site).not.toBeVisible();
      const bar = within(main.querySelector<HTMLElement>(".record-mast")!);
      expect(bar.getByRole("button", { name: "Prism · Back to top" })).toBeVisible();
      expect(bar.getByRole("link", { name: "Back to Today" })).toHaveAttribute("href", "/feed");
      fireEvent.keyDown(document, { key: "/" });
      expect(bar.getByRole("searchbox")).toHaveFocus();
      expect(bar.getByRole("navigation", { name: "Primary" })).toBeVisible();
      expect(bar.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/signin");
      const theme = bar.getByRole("button", { name: /theme/ });
      expect(theme).toBeVisible();
      // WebKit can move focus to this ancestor on pointer down.
      const panel = theme.closest<HTMLElement>(".record-menu")!;
      expect(panel).toHaveAttribute("tabindex", "-1");
      panel.focus();
      expect(theme).toBeVisible();
      fireEvent.keyDown(document, { key: "Escape" });
      const trigger = bar.getByRole("button", { name: "Sections and navigation" });
      expect(trigger).toHaveFocus();
      expect(panel).toContainElement(trigger);
      fireEvent.click(trigger);
      panel.focus();
      fireEvent.click(trigger);
      expect(trigger).toHaveAttribute("aria-expanded", "false");

      rerender(<div className="reading-options" />);
      expect(site).toBeVisible();
      delete main.dataset.record;
      rerender(<article />);
      expect(site).toBeVisible();
    } finally {
      site.remove();
      style.remove();
    }
  });

  // REGRESSION: StoryDesktop was mounted self-closing, so the `children` slot
  // built to carry the evidence layer got nothing, and every source lived only
  // inside the lg:hidden mobile tree. Desktop rendered a headline, a brief and
  // a lens board and then stopped — a story page with 35 sources showed none of
  // them. The whole web suite stayed green because these tests were scoped to
  // the mobile tree. (Perspectives and What to expect were retired in the
  // redesign — D4 — so Sources is the evidence section that remains here.)
  it.each(["Coverage", "The brief"])(
    "renders %s outside the mobile-only tree, so desktop can see it",
    (heading) => {
      render(<StoryView event={EVENT} />);
      const found = heading === "Coverage" ? screen.getByRole("region", { name: heading }) : screen
        .getAllByRole("heading")
        .find((h) => h.textContent?.includes(heading));
      expect(found, `no "${heading}" heading rendered at all`).toBeDefined();
      expect(
        hiddenOnDesktop(found as HTMLElement),
        `"${heading}" is inside .lg:hidden — invisible on desktop`,
      ).toBe(false);
    },
  );

  it("reaches the reports themselves on desktop, not just the heading", () => {
    render(<StoryView event={EVENT} />);
    const report = screen.getByRole("link", { name: /^The Hindu ·.*Open original/ });
    expect(report).toHaveAttribute("href", "https://x.test/a");
    expect(hiddenOnDesktop(report)).toBe(false);
  });

  // REGRESSION: Ask had exactly one desktop mount and it sat in a rail marked
  // `hidden lg:flex` INSIDE the lg:hidden wrapper — a subtree that renders at no
  // width at all. The grounded agent was unreachable on desktop.
  it("gives desktop a way to reach Ask", () => {
    render(<StoryView event={EVENT} />);
    const asks = screen.getAllByText(/Ask/i).map((e) => e as HTMLElement);
    expect(asks.some((a) => !hiddenOnDesktop(a))).toBe(true);
  });
});

/**
 * Tailwind display at a breakpoint, read off the class list: base `hidden`,
 * `lg:flex`, `xl:hidden`… applied in breakpoint order, last one wins; any
 * ancestor at display:none hides the element. jsdom cannot tell us this.
 */
const BPS = ["sm", "md", "lg", "xl"];
function visibleAt(el: HTMLElement | null, bp: string): boolean {
  const upTo = BPS.slice(0, BPS.indexOf(bp) + 1);
  for (let n = el; n; n = n.parentElement) {
    let shown = true;
    for (const c of n.className.split(/\s+/)) {
      const [pre, name] = c.includes(":") ? c.split(":") : ["", c];
      if (pre && !upTo.includes(pre)) continue;
      if (name === "hidden") shown = false;
      else if (/^(block|flex|grid|inline-flex|inline|contents)$/.test(name)) shown = true;
    }
    if (!shown) return false;
  }
  return true;
}

describe("the two-column width (1024–1279px)", () => {
  // A single source list remains reachable on both sides of the breakpoint.
  it.each(["lg", "xl"])("still shows the reports at %s", (bp) => {
    render(<StoryView event={EVENT} />);
    const copies = screen.getAllByRole("link", { name: /^The Hindu ·.*Open original/ }).map((e) => e.closest("a, li") as HTMLElement);
    expect(copies.some((c) => visibleAt(c, bp)), `no copy of the reports is visible at ${bp}`).toBe(true);
  });
});

describe("the reading column below 1024px", () => {
  // REGRESSION: the 640px cap was `lg:` only, so a tablet read lines ~975px long.
  it.each(["base", "sm", "md"])("caps the column at --reading and centres it at %s", (bp) => {
    render(<StoryView event={EVENT} />);
    const cls = document.querySelector("#lens-brief")!.className.split(/\s+/);
    const at = (name: RegExp) => cls.some((c) => {
      const [pre, n] = c.includes(":") ? c.split(":") : ["", c];
      return (pre === "" || (bp !== "base" && BPS.indexOf(pre) <= BPS.indexOf(bp))) && name.test(n);
    });
    expect(at(/^max-w-\[var\(--reading\)\]$/)).toBe(true);
    expect(at(/^mx-auto$/)).toBe(true);
  });
});
