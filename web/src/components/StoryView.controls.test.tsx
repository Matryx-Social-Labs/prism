import { afterEach, describe, expect, it, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { resizeObservers } from "../../vitest.setup";
import { ReaderAudioProvider } from "./ReaderAudio";
import { StoryView } from "@/components/StoryView";
import type { EventDetail } from "@/lib/api";

const fetchBrief = vi.hoisted(() => vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => null));

const routerBack = vi.hoisted(() => vi.fn());
const cameFromInside = vi.hoisted(() => vi.fn(() => false));
vi.mock("next/navigation", () => ({ usePathname: () => "/story/e1", useRouter: () => ({ push: vi.fn(), back: routerBack }) }));
vi.mock("@/lib/nav", async (actual) => ({ ...await actual<typeof import("@/lib/nav")>(), cameFromInside }));
vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return { ...actual, fetchBrief, fetchQuestions: vi.fn(async () => []) };
});
vi.mock("@/lib/lenses", async () => ({
  ...(await vi.importActual<typeof import("@/lib/lenses")>("@/lib/lenses")),
  useLenses: () => [
    { slug: "reader", short: "Reader", color: "#111", bg: "#eee", tagline: "t" },
    { slug: "cyber", short: "Cyber", color: "#06B6D4", bg: "#e0f7fa", tagline: "t" },
  ],
  lensMeta: (slug: string) =>
    slug === "cyber"
      ? { slug: "cyber", short: "Cyber", color: "#06B6D4", bg: "#e0f7fa", tagline: "t" }
      : { slug: "reader", short: "Reader", color: "#111", bg: "#eee", tagline: "t" },
}));


// All widths share this article and its controls.
function record() {
  const root = document.querySelector("article");
  if (!root) throw new Error("record not found");
  return within(root as HTMLElement);
}

const READER_BRIEF = "The reader take on this story.";
const CYBER_BRIEF = "The cyber take on this story.";

function event(over: Partial<EventDetail> = {}): EventDetail {
  return {
    id: "e1",
    title: "A story",
    summary: "A summary.",
    sector: "cybersecurity",
    subsector: null,
    image_url: null,
    regions: [],
    occurred_at: "2026-07-01T00:00:00Z",
    last_updated_at: "2026-07-01T00:00:00Z",
    projection: {},
    lens_briefs: { reader: READER_BRIEF, cyber: CYBER_BRIEF },
    lens_points: {},
    available_lenses: ["reader", "cyber"],
    coverage: null,
    entities: [],
    sources: [],
    perspectives: [],
    impacts: [],
  claims: [],
    ...over,
  } as unknown as EventDetail;
}

// jsdom implements no scrollIntoView, and the pinned rail calls it on every
// pick — without this the tap throws instead of flipping.
const scrollIntoView = vi.fn();

beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, "", "/story/e1");
  fetchBrief.mockReset().mockResolvedValue({ state: "ok", lens: "cyber", brief: CYBER_BRIEF });
  scrollIntoView.mockClear();
  Element.prototype.scrollIntoView = scrollIntoView;
});

describe("lens flip — keyboard", () => {
  // The record binds to 1/2/3 in picker order.
  // It routes through the same pickLens as the tabs, so ISSUE-004's dead-button
  // regression killed it too — and nothing covered it.
  it("flips a signed-out reader with the number key, no scroll", async () => {
    render(<StoryView event={event()} />);
    expect(await record().findByText(READER_BRIEF)).toBeInTheDocument();

    await userEvent.keyboard("2");

    await waitFor(() =>
      expect(screen.getAllByRole("tab", { name: /Cyber/ })[0]).toHaveAttribute(
        "aria-selected",
        "true",
      ),
    );
    await waitFor(() => expect(fetchBrief).toHaveBeenCalledWith("e1", "cyber", undefined, false, expect.any(AbortSignal)));
    // "layout never moves": a key press must not yank the page.
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  // ⌘2 is "second browser tab", ⌥2 types a character — and the handler calls
  // preventDefault(), so a missing modifier guard doesn't just flip the lens,
  // it eats the reader's own shortcut. ⌘1 can't show this: index 0 is Reader,
  // which is already selected, so both branches look identical.
  it.each(["{Meta>}2{/Meta}", "{Control>}2{/Control}", "{Alt>}2{/Alt}"])(
    "ignores %s — the modifier belongs to the browser",
    async (keys) => {
      render(<StoryView event={event()} />);
      expect(await record().findByText(READER_BRIEF)).toBeInTheDocument();

      await userEvent.keyboard(keys);

      expect(screen.getAllByRole("tab", { name: /General/ })[0]).toHaveAttribute(
        "aria-selected",
        "true",
      );
      expect(record().getByText(READER_BRIEF)).toBeInTheDocument();
    },
  );

  // The header prints the keys this story actually offers. Anything outside that
  // range must fall through to the page — pickLens(offered[8]) is `undefined`,
  // which reads as "no lens" and empties the brief the reader was reading.
  it.each(["0", "9"])("ignores %s, which is no lens at all", async (key) => {
    render(<StoryView event={event()} />);
    expect(await record().findByText(READER_BRIEF)).toBeInTheDocument();

    await userEvent.keyboard(key);

    expect(record().getByText(READER_BRIEF)).toBeInTheDocument();
    expect(screen.getAllByRole("tab", { name: /General/ })[0]).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("leaves the keys alone while the reader is typing", async () => {
    render(
      <>
        <input aria-label="search" />
        <StoryView event={event()} />
      </>,
    );
    await record().findByText(READER_BRIEF);

    await userEvent.type(screen.getByLabelText("search"), "2");

    expect(screen.getByLabelText("search")).toHaveValue("2");
    expect(screen.getAllByRole("tab", { name: /General/ })[0]).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

});

describe("reading position on an explicit switch", () => {
  function viewport(lineTop: number) {
    const scroll = vi.fn();
    vi.stubGlobal("scrollBy", scroll);
    const create = document.createRange.bind(document);
    vi.spyOn(document, "createRange").mockImplementation(() => Object.assign(create(), {
      getClientRects: () => [new DOMRect(16, lineTop, 280, 27)],
    }));
    return scroll;
  }

  it("keeps the visible reading in place on re-tap and manual activation", async () => {
    const scroll = viewport(360);
    render(<StoryView event={event()} />);
    await userEvent.click(screen.getByRole("tab", { name: "General" }));
    await userEvent.keyboard("{ArrowRight}{Enter}");
    expect(await screen.findByText(CYBER_BRIEF)).toBeVisible();
    expect(scroll).not.toHaveBeenCalled();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it.each([false, true])("reveals only the obscured line (reduced motion %s)", async reduced => {
    vi.stubGlobal("matchMedia", () => ({ matches: reduced, addEventListener() {}, removeEventListener() {} }));
    const scroll = viewport(window.innerHeight + 5);
    render(<StoryView event={event()} />);
    await userEvent.click(screen.getByRole("tab", { name: /Cyber/ }));
    await screen.findByText(CYBER_BRIEF);
    await waitFor(() => expect(scroll).toHaveBeenCalledExactlyOnceWith({ top: 32, behavior: reduced ? "instant" : "smooth" }));
  });

  it.each(["wheel", "touchstart"])("yields to %s before a delayed answer", async type => {
    const scroll = viewport(window.innerHeight);
    let finish!: (value: unknown) => void;
    fetchBrief.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    render(<StoryView event={event()} />);
    await userEvent.click(screen.getByRole("tab", { name: /Cyber/ }));
    fireEvent(window, new Event(type));
    await act(async () => finish({ state: "ok", lens: "cyber", brief: CYBER_BRIEF }));
    await new Promise(requestAnimationFrame);
    expect(screen.getByText(CYBER_BRIEF)).toBeVisible();
    expect(scroll).not.toHaveBeenCalled();
  });
});

describe("locked lens", () => {
  // Free tier discipline: past the meter a tap asks once, for what is written,
  // and never for a brief to be generated. Every signed-out visitor tapping
  // Cyber would otherwise bill an LLM call.
  it("asks a signed-out reader past the meter to sign in, and generates nothing", async () => {
    render(<StoryView event={event({ lens_briefs: { reader: READER_BRIEF } } as Partial<EventDetail>)} />);
    await record().findByText(READER_BRIEF);
    fetchBrief.mockClear();
    fetchBrief.mockResolvedValue({ state: "signin_required", used: 3, limit: 3 });

    await userEvent.click(screen.getAllByRole("tab", { name: /Cyber/ })[0]);

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Sign in to keep reading" })).toBeInTheDocument(),
    );
    expect(fetchBrief.mock.calls).toEqual([["e1", "cyber", undefined, false, expect.any(AbortSignal)]]);
  });
});

describe("story timeline ownership", () => {
  // The event page used to render StoryTimeline off story_timeline(event_id) —
  // the LIVE partition — while /trending/[slug] renders the same arc off the
  // story's FROZEN member_event_ids. Two member sets for one story, so the two
  // pages could disagree about which developments exist. The story page owns the
  // arc now. This test is the boundary: it fails the moment the event page starts
  // rendering a timeline again, even from a payload that still carries one.
  const STORY_WITH_SIBLINGS = {
    developments: [
      { id: "e0", title: "How it started", sector: null, occurred_at: "2026-06-28T00:00:00Z", image_url: null, is_current: false, why: null },
      { id: "e1", title: "A story", sector: null, occurred_at: "2026-07-01T00:00:00Z", image_url: null, is_current: true, why: null },
    ],
    cast: ["Someone"],
  };

  it("renders no timeline even when the payload carries sibling developments", async () => {
    // Passed through the cast, so a server still emitting `story` cannot revive
    // the section by accident — the component has to ignore it.
    render(<StoryView event={event({ story: STORY_WITH_SIBLINGS } as unknown as Partial<EventDetail>)} />);
    // Wait for a real render before asserting an absence, or this passes vacuously.
    expect(await record().findByText(READER_BRIEF)).toBeInTheDocument();

    expect(screen.queryByText("The story so far")).not.toBeInTheDocument();
    expect(screen.queryByText("How it started")).not.toBeInTheDocument();
    expect(document.getElementById("story-so-far")).toBeNull();
  });

  it("keeps the section out of the mobile anchor nav", async () => {
    render(<StoryView event={event({ story: STORY_WITH_SIBLINGS } as unknown as Partial<EventDetail>)} />);
    expect(await record().findByText(READER_BRIEF)).toBeInTheDocument();

    // The brief still anchors, so the nav itself is proven to render.
    fireEvent.click(screen.getByRole("button", { name: "Sections and navigation" }));
    const nav = screen.getByRole("complementary", { name: "On this story" });
    expect(within(nav).getByRole("link", { name: /The brief/ })).toBeInTheDocument();
    expect(within(nav).queryByRole("link", { name: /The story so far/ })).not.toBeInTheDocument();
  });
});

describe("the record's phone bar", () => {
  it("is an arrow back to Today and the lockup", () => {
    render(<StoryView event={event()} />);
    const back = screen.getByRole("link", { name: "Back to Today" });
    expect(back).toHaveAttribute("href", "/feed");
    expect(back).not.toHaveTextContent("Today");
    expect(back.parentElement).toContainElement(screen.getByRole("button", { name: "Prism · Back to top" }));
  });

  it("goes really back, not to /feed, when the reader came from inside Prism", async () => {
    cameFromInside.mockReturnValue(true);
    routerBack.mockClear();
    render(<StoryView event={event()} />);
    const link = screen.getByRole("link", { name: "Back" });
    const followed = vi.fn((e: MouseEvent) => e.defaultPrevented);
    document.addEventListener("click", followed);
    await userEvent.click(link);
    document.removeEventListener("click", followed);
    cameFromInside.mockReturnValue(false);
    expect(routerBack).toHaveBeenCalledTimes(1);
    expect(followed).toHaveReturnedWith(true);
  });
});

describe("brief narration", () => {
  function setupSpeech() {
    const speak = vi.fn();
    const cancel = vi.fn();
    vi.stubGlobal("SpeechSynthesisUtterance", class {});
    vi.stubGlobal("speechSynthesis", { speak, cancel });
    return { speak, cancel };
  }
  const page = (changes?: Partial<EventDetail>) =>
    <ReaderAudioProvider><StoryView event={event(changes)} /></ReaderAudioProvider>;
  const listen = () => userEvent.click(screen.getByRole("button", { name: "Listen to this read aloud" }));

  function viewport() {
    const view = Object.assign(new EventTarget(), { scale: 1, offsetTop: 0, height: 670 });
    vi.stubGlobal("innerHeight", 670);
    vi.stubGlobal("visualViewport", view);
    return view;
  }

  it("opens legacy Ask links in the editable conversation", async () => {
    history.replaceState(null, "", "/story/e1#ask");
    render(page());
    expect(await screen.findByRole("textbox", { name: "Ask" })).toHaveFocus();
    expect(document.querySelector("section#ask")).toBeNull();
    await userEvent.keyboard("Draft ४२{Escape}");
    localStorage.setItem("prism.session.v1", JSON.stringify({ userId: "a", email: "a@example.test" }));
    fireEvent(window, new Event("prism-session"));
    expect(screen.queryByRole("textbox", { name: "Ask" })).toBeNull();
    localStorage.removeItem("prism.session.v1");
    fireEvent(window, new Event("prism-session"));
    expect(screen.queryByRole("textbox", { name: "Ask" })).toBeNull();
    history.replaceState(history.state, "", "#history");
    fireEvent.popState(window);
    history.replaceState(history.state, "", "#ask");
    fireEvent.popState(window);
    fireEvent(window, new Event("hashchange"));
    expect(screen.getByRole("textbox", { name: "Ask" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "Ask" })).toHaveFocus();
  });

  it("keeps one masthead opener and resumes the same draft through the section menu", async () => {
    render(page());
    const mast = screen.getByRole("button", { name: /Ask Prism ·/ });
    expect(mast.querySelector("[data-orb=breathing]")).toBeTruthy();
    expect(mast).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("textbox", { name: /Ask/ })).toBeNull();
    expect(screen.queryByText("Open conversation")).toBeNull();
    await userEvent.click(mast);
    expect(mast).toHaveAttribute("aria-expanded", "true");
    await userEvent.keyboard("Draft ४२{Escape}");
    expect(mast).toHaveAttribute("aria-expanded", "false");
    expect(document.querySelector(".ask-field, .ask-inline")).toBeNull();
    screen.getByRole("article").getBoundingClientRect = () => new DOMRect(0, -400, 800, 2400);
    document.getElementById("lens-brief")!.getBoundingClientRect = () => new DOMRect(0, 120, 800, 300);
    fireEvent.scroll(window);
    const strip = await screen.findByRole("navigation", { name: "Sections" });
    expect(within(strip).queryByRole("link", { name: "Ask" })).toBeNull();
    const more = screen.getByRole("button", { name: "Sections and navigation" });
    await userEvent.click(more);
    const shortcut = screen.getByRole("link", { name: "Ask" });
    expect(shortcut).toHaveAttribute("href", "#ask");
    await userEvent.click(shortcut);
    expect(more).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("textbox", { name: "Ask" })).toHaveValue("Draft ४२");
    expect(screen.getByRole("textbox", { name: "Ask" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(more).toHaveFocus());
  });

  it("keeps keyboard clearance when narration ends in the conversation", async () => {
    const { speak } = setupSpeech();
    const view = viewport();
    const { unmount } = render(page());
    await listen();
    await userEvent.click(screen.getByRole("button", { name: /Ask Prism ·/ }));
    const input = screen.getByRole("textbox", { name: "Ask" });
    await userEvent.type(input, "Why? ४२");
    view.height = 370;
    view.dispatchEvent(new Event("resize"));
    const style = document.documentElement.style;
    expect(style.getPropertyValue("--audio-keyboard")).toBe("300px");
    act(() => speak.mock.calls[0][0].onend());
    expect(screen.queryByRole("region", { name: "Read aloud" })).toBeNull();
    expect(input).toHaveFocus();
    expect(input).toHaveValue("Why? ४२");
    expect(style.getPropertyValue("--audio-keyboard")).toBe("300px");
    view.height = 670;
    view.dispatchEvent(new Event("resize"));
    expect(style.getPropertyValue("--audio-keyboard")).toBe("0px");
    unmount();
    expect(style.getPropertyValue("--audio-keyboard")).toBe("");
  });

  it("only yields pause to a whole target between the mast and keyboard", async () => {
    setupSpeech();
    const view = viewport();
    render(page());
    await listen();
    const mast = document.querySelector(".record-mast")!;
    const mastRect = vi.spyOn(mast, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 320, 61));
    const button = document.querySelector(".audio-reading button")!;
    const rect = vi.spyOn(button, "getBoundingClientRect");
    for (const [y, visible] of [[6, false], [61, true], [626, true], [669, false], [1004, false]] as const) {
      rect.mockReturnValue(new DOMRect(16, y, 44, 44));
      fireEvent.scroll(window);
      expect(button.hasAttribute("data-in-view")).toBe(visible);
    }
    // The strip can appear after the last scroll, covering a stationary Pause.
    rect.mockReturnValue(new DOMRect(16, 79, 44, 44));
    fireEvent.scroll(window);
    expect(button).toHaveAttribute("data-in-view");
    mastRect.mockReturnValue(new DOMRect(0, 0, 320, 104));
    act(() => {
      for (const o of resizeObservers) if (!o.disconnected) o.cb([], {} as ResizeObserver);
    });
    expect(button).not.toHaveAttribute("data-in-view");
    rect.mockReturnValue(new DOMRect(16, 340, 44, 44));
    view.height = 370;
    view.dispatchEvent(new Event("resize"));
    expect(button).not.toHaveAttribute("data-in-view");
    view.height = 670;
    view.dispatchEvent(new Event("resize"));
    expect(button).toHaveAttribute("data-in-view");
  });

  describe("brief pages", () => {
    beforeEach(() => {
      HTMLDialogElement.prototype.showModal = function () { this.open = true; };
      HTMLDialogElement.prototype.close = function () { this.open = false; };
    });
    afterEach(() => {
      Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
      Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
    });

    it("preserves paragraphs and supplied points, including the interpretation disclosure", async () => {
      const paragraph = [READER_BRIEF, READER_BRIEF, READER_BRIEF].join(" ");
      render(page({ lens_briefs: { reader: paragraph + "\r\n\r\n" + READER_BRIEF }, lens_points: { reader: [READER_BRIEF] } }));
      const brief = within(screen.getByRole("tabpanel", { name: "General" }));
      expect(brief.getAllByRole("paragraph").map(p => p.textContent).slice(0, 2)).toEqual([paragraph, READER_BRIEF]);
      expect(brief.getAllByRole("listitem")).toHaveLength(1);
      expect(brief.getByText(/The points restate the reports/)).toBeVisible();
      expect(fetchBrief).not.toHaveBeenCalled();
      await userEvent.click(brief.getByRole("button", { name: "Reading view" }));
      const dialog = within(screen.getByRole("dialog", { name: "General reading" }));
      expect(dialog.getAllByRole("listitem")).toHaveLength(1);
      expect(dialog.getByText(/The points restate the reports/)).toBeVisible();
      await userEvent.click(dialog.getByRole("button", { name: "Close" }));
    });

    async function selectPassage() {
      await userEvent.click(screen.getByRole("button", { name: "Reading view" }));
      const dialog = within(screen.getByRole("dialog", { name: "General reading" }));
      dialog.getByRole("button", { name: "Close" }).focus();
      const selection = document.getSelection()!;
      const range = document.createRange();
      range.selectNodeContents(dialog.getByText(READER_BRIEF));
      // jsdom supplies ranges but no geometry, including on a cloned range.
      const clone = range.cloneRange.bind(range);
      range.getBoundingClientRect = () => new DOMRect(25, 170, 110, 20);
      range.cloneRange = () => Object.assign(clone(), { getBoundingClientRect: range.getBoundingClientRect });
      selection.removeAllRanges();
      selection.addRange(range);
      fireEvent(document, new Event("selectionchange"));
      const action = await dialog.findByRole("button", { name: "Ask about this" });
      return { action, selection };
    }

    it.each([true, false])("keeps the real passage through WebKit focus transfer (backward %s)", async backward => {
      render(page());
      await userEvent.click(screen.getByRole("button", { name: /Ask Prism ·/ }));
      await userEvent.keyboard("Why? ४२{Escape}");
      const { action, selection } = await selectPassage();
      vi.spyOn(action, "focus").mockImplementationOnce(() => {
        selection.removeAllRanges();
        HTMLElement.prototype.focus.call(action);
      });
      await userEvent.tab({ shift: backward });
      expect(action).toHaveFocus();
      expect(selection.toString()).toBe(READER_BRIEF);
      await userEvent.keyboard("{Enter}");
      expect(screen.getByRole("textbox", { name: "Ask" })).toHaveValue("Why? ४२");
      expect(screen.getByText(/About this line/)).toHaveTextContent(READER_BRIEF);
      expect(screen.queryByRole("dialog", { name: "General reading" })).toBeNull();
      expect(fetchBrief).not.toHaveBeenCalled();
    });

    it("keeps a saved passage off the focused picker before and after narration", async () => {
      setupSpeech();
      render(page());
      const { action } = await selectPassage();
      await userEvent.click(action);
      await userEvent.keyboard("Why? ४२{Escape}");
      const bar = document.querySelector<HTMLElement>(".ask-inline")!;
      Object.defineProperties(bar, { offsetTop: { value: 798 }, offsetHeight: { value: 44 } });
      const head = vi.spyOn(document.querySelector(".brief-head")!, "getBoundingClientRect");
      const strip = vi.spyOn(document.querySelector("#lens-brief .p-seg")!, "getBoundingClientRect");
      const scroll = vi.fn();
      vi.stubGlobal("scrollBy", scroll);
      for (const afterStop of [false, true]) {
        if (afterStop) {
          await listen();
          await userEvent.click(screen.getByRole("button", { name: "Stop narration" }));
        }
        head.mockReturnValue(new DOMRect(16, 742, 358, 44));
        strip.mockReturnValue(new DOMRect(16, 794, 330, 50));
        fireEvent.scroll(window);
        screen.getByRole("button", { name: "Listen to this read aloud" }).focus();
        await userEvent.tab();
        expect(screen.getByRole("tab", { name: "General" })).toHaveFocus();
        const shift = Number(bar.style.transform.match(/-?\d+/)?.[0] ?? 0);
        expect(bar.offsetTop + shift + bar.offsetHeight).toBeLessThan(742);
        head.mockReturnValue(new DOMRect(16, 200, 358, 44));
        strip.mockReturnValue(new DOMRect(16, 252, 330, 50));
        fireEvent.scroll(window);
        expect(bar.style.transform).toBe("");
      }
      expect(scroll).not.toHaveBeenCalled();
      await userEvent.click(screen.getByRole("button", { name: /Resume Ask Prism/ }));
      expect(screen.getByRole("textbox", { name: "Ask" })).toHaveValue("Why? ४२");
    });

    it("fits both pairs of actions beside expanded Compare and releases the dock on dismissal", async () => {
      setupSpeech();
      render(page());
      const { action } = await selectPassage();
      await userEvent.click(action);
      await userEvent.keyboard("Why? ४२{Escape}");
      await userEvent.click(screen.getByRole("button", { name: "Compare perspectives" }));
      await listen();
      const bar = document.querySelector<HTMLElement>(".ask-inline")!;
      const dock = document.querySelector<HTMLElement>(".audio-dock")!;
      vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(520);
      Object.defineProperties(bar, { offsetTop: { value: 268 }, offsetHeight: { value: 44 } });
      Object.defineProperties(dock, { offsetTop: { value: 250 }, offsetHeight: { value: 62 } });
      const rect = (selector: string, box: DOMRect) =>
        vi.spyOn(document.querySelector(selector)!, "getBoundingClientRect").mockReturnValue(box);
      rect(".record-mast", new DOMRect(0, 0, 520, 60));
      rect(".record-counts", new DOMRect(16, 121, 488, 44));
      rect(".brief-head", new DOMRect(16, 193, 488, 145));
      rect("#lens-brief .p-seg", new DOMRect(16, 345, 488, 50));
      rect("#lens-brief > [role=group]", new DOMRect(16, 410, 488, 54));
      rect(".brief-head [aria-expanded=true]", new DOMRect(360, 244, 144, 44));
      rect(".audio-reading button", new DOMRect(136, 294, 64, 44));
      act(() => {
        for (const o of resizeObservers) if (!o.disconnected) o.cb([], {} as ResizeObserver);
      });
      fireEvent.scroll(window);
      for (const row of [bar, dock]) {
        expect(row).toHaveAttribute("data-compact");
        expect(row).not.toHaveAttribute("data-flow");
        expect(parseInt(row.style.left) + 88).toBeLessThan(360);
      }
      expect(Math.abs(parseInt(bar.style.left) - parseInt(dock.style.left))).toBeGreaterThanOrEqual(88);
      await userEvent.click(screen.getByRole("button", { name: "Clear passage" }));
      expect(dock).not.toHaveAttribute("data-compact");
      expect(dock.style.left).toBe("");
      expect(dock.style.transform).toBe("");
      expect(screen.getByRole("button", { name: "Close comparison" })).toBeVisible();
    });

    it("fits the measured name boxes before exposing the next sentence", async () => {
      const entities = ["The reader", "The cyber"].map(name => ({
        name, entity_type: "person", slug: name.split(" ")[1],
      })) as EventDetail["entities"];
      render(page({ entities, lens_briefs: { reader: READER_BRIEF + " " + CYBER_BRIEF } }));
      const probe = document.querySelector<HTMLElement>(".brief-probe")!;
      Object.defineProperties(probe, { clientWidth: { value: 320 }, clientHeight: { value: 70 } });
      const rect = HTMLElement.prototype.getBoundingClientRect;
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
        if (this === probe) return new DOMRect(0, 0, 320, 70);
        if (this.closest(".brief-probe")) {
          // Two ordinary lines would fit. Two rows containing names do not.
          return new DOMRect(0, 0, 320, Math.max(26, this.querySelectorAll(".brief-name").length * 46));
        }
        return rect.call(this);
      });
      act(() => {
        for (const o of resizeObservers) if (!o.disconnected) o.cb([], {} as ResizeObserver);
      });
      const reading = within(screen.getByRole("tabpanel", { name: "General" }));
      expect(reading.getByRole("link", { name: "The reader" })).toHaveAttribute("href", "/entity/reader");
      expect(reading.queryByRole("link", { name: "The cyber" })).toBeNull();
      await userEvent.click(reading.getByRole("button", { name: "Next brief page" }));
      expect(reading.getByRole("link", { name: "The cyber" })).toHaveAttribute("href", "/entity/cyber");
      expect(probe).toBeEmptyDOMElement();
      expect(fetchBrief).not.toHaveBeenCalled();
    });

    it("hands an entity question from the full brief to the existing editable draft", async () => {
      const name = "Reader";
      render(page({ lens_briefs: { reader: READER_BRIEF }, entities: [
        { name, entity_type: "person", slug: "reader" } as EventDetail["entities"][number],
      ] }));
      await userEvent.click(screen.getByRole("button", { name: /Ask Prism ·/ }));
      await userEvent.keyboard("Why?{Escape}");
      await userEvent.click(screen.getByRole("button", { name: "Reading view" }));
      const full = within(screen.getByRole("dialog", { name: "General reading" }));
      const word = full.getByRole("link", { name: "reader" });
      await userEvent.hover(word);
      act(() => full.getByRole("button", { name: /Ask about Reader/ }).focus());
      await userEvent.keyboard("{Escape}");
      expect(word).toHaveFocus();
      expect(full.queryByRole("tooltip")).toBeNull();
      await userEvent.hover(word);
      await userEvent.click(full.getByRole("button", { name: /Ask about Reader/ }));
      expect(screen.queryByRole("dialog", { name: "General reading" })).toBeNull();
      expect(screen.getByRole("textbox", { name: "Ask" })).toHaveValue("Why?");
      expect(screen.getByText("What do the reports say about Reader on this story?")).toBeVisible();
    });

    it("keeps the live utterance and reflows only the unspoken tail without a Segmenter", async () => {
      const { speak, cancel } = setupSpeech();
      const unit = "क्‍ष";
      const sentence = unit.repeat(4);
      render(page({ lens_briefs: { reader: [sentence, sentence].join("\n") } }));
      await listen();
      expect(speak).toHaveBeenCalledTimes(1);
      const probe = document.querySelector<HTMLElement>(".brief-probe")!;
      Object.assign(probe.style, { lineHeight: "20px", paddingBottom: "0px" });
      Object.defineProperties(probe, { clientWidth: { value: 320 }, clientHeight: { value: 40 } });
      const rect = HTMLElement.prototype.getBoundingClientRect;
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
        if (this === probe) return new DOMRect(0, 0, 320, 40);
        if (this.closest(".brief-probe")) {
          this.style.lineHeight = "20px";
          this.style.paddingBottom = "0px";
          return new DOMRect(0, 0, 320, 80);
        }
        return rect.call(this);
      });
      const create = document.createRange.bind(document);
      vi.spyOn(document, "createRange").mockImplementation(() => {
        const range = create();
        range.getBoundingClientRect = () => new DOMRect(0, range.startOffset / unit.length * 20, 20, 20);
        return range;
      });
      vi.stubGlobal("Intl", Object.create(Intl, { Segmenter: { value: undefined } }));
      act(() => {
        for (const o of resizeObservers) if (!o.disconnected) o.cb([], {} as ResizeObserver);
      });
      expect(cancel).not.toHaveBeenCalled();
      expect(speak).toHaveBeenCalledTimes(1);
      expect(document.querySelector("[data-spoken]")).toHaveTextContent(sentence);
      for (const i of [1, 2]) {
        act(() => speak.mock.calls[i - 1][0].onend());
        expect(screen.getByText(`${i + 1} / 3`, { selector: ".brief-pages span" })).toBeVisible();
        expect(document.querySelector("[data-spoken]")?.textContent).toBe(unit.repeat(2));
      }
      act(() => speak.mock.calls[2][0].onend());
      expect(speak).toHaveBeenCalledTimes(3);
      expect(screen.getByText("4 / 4")).toBeVisible();
    });

    it("pages complete sentences, follows speech, and restores the chosen page without a specialist fetch", async () => {
      const { speak } = setupSpeech();
      const text = [READER_BRIEF, READER_BRIEF, READER_BRIEF].join(" ");
      render(page({ lens_briefs: { reader: text } }));
      // jsdom has no text layout. Give the column room for two sentences.
      const probe = document.querySelector<HTMLElement>(".brief-probe")!;
      Object.defineProperties(probe, { clientWidth: { value: 320 }, clientHeight: { value: 60 } });
      const rect = HTMLElement.prototype.getBoundingClientRect;
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
        if (this === probe) return new DOMRect(0, 0, 320, 60);
        if (this.closest(".brief-probe")) return new DOMRect(0, 0, 320, (this.textContent?.match(/\./g)?.length ?? 0) * 30);
        return rect.call(this);
      });
      act(() => {
        for (const o of resizeObservers) if (!o.disconnected) o.cb([], {} as ResizeObserver);
      });
      const next = screen.getByRole("button", { name: "Next brief page" });
      const previous = screen.getByRole("button", { name: "Previous brief page" });
      expect(previous).toHaveAttribute("aria-disabled", "true");
      await userEvent.click(next);
      expect(next).toHaveFocus();
      expect(next).toHaveAttribute("aria-disabled", "true");
      expect(screen.getByText("2 / 2")).toBeVisible();
      await userEvent.keyboard("{ArrowLeft}");
      expect(screen.getByText("1 / 2")).toBeVisible();
      await userEvent.click(next);
      const full = screen.getByRole("button", { name: "Read full brief" });
      await userEvent.click(full);
      expect(screen.getByRole("dialog")).toHaveTextContent(text);
      fireEvent(screen.getByRole("dialog"), new Event("cancel"));
      expect(full).toHaveFocus();
      expect(screen.getByText("2 / 2")).toBeVisible();
      await listen();
      expect(screen.getByText("1 / 2")).toBeVisible();
      act(() => speak.mock.calls[0][0].onend());
      act(() => speak.mock.calls[1][0].onend());
      expect(screen.getByText("2 / 2")).toBeVisible();
      expect(document.querySelector("[data-spoken]")).toHaveTextContent(READER_BRIEF);
      expect(fetchBrief).not.toHaveBeenCalled();
    });
  });

  it("cancels the previous voice on lens choice, revision, owner and history departure", async () => {
    const { speak, cancel } = setupSpeech();
    const { rerender } = render(page());
    expect(speak).not.toHaveBeenCalled();
    await listen();
    await userEvent.keyboard("2");
    expect(cancel).toHaveBeenCalledTimes(1);
    await screen.findByText(CYBER_BRIEF);
    await listen();
    rerender(page({ last_updated_at: "2026-07-02T00:00:00Z" }));
    expect(cancel).toHaveBeenCalledTimes(2);
    await listen();
    localStorage.setItem("prism.session.v1", JSON.stringify({ userId: "1", email: "a@example.test" }));
    fireEvent(window, new Event("prism-session"));
    expect(cancel).toHaveBeenCalledTimes(3);
    await listen();
    history.pushState(null, "", "/feed");
    fireEvent(window, new PopStateEvent("popstate"));
    expect(cancel).toHaveBeenCalledTimes(4);
    for (const [u] of speak.mock.calls) u.onend();
    expect(speak).toHaveBeenCalledTimes(4);
  });

  it("returns focus to Listen if Speed disappears at the end of the reading", async () => {
    const { speak } = setupSpeech();
    render(page());
    await listen();
    screen.getByRole("combobox", { name: "Narration speed" }).focus();
    act(() => speak.mock.calls[0][0].onend());
    expect(screen.getByRole("button", { name: "Listen to this read aloud" })).toHaveFocus();
  });

  it("exposes speech failure, retry and stop without losing the reading", async () => {
    const { speak } = setupSpeech();
    speak.mockImplementationOnce(() => { throw Error(); });
    render(page());
    await listen();
    expect(screen.getByText(/Couldn’t read aloud/)).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Retry narration" }));
    screen.getByRole("button", { name: "Stop narration" }).focus();
    await userEvent.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "Listen to this read aloud" })).toHaveFocus();
    speak.mock.calls[1][0].onerror();
    expect(record().getByText(READER_BRIEF)).toBeVisible();
    expect(record().getByRole("button", { name: /Listen/ })).toBeEnabled();
  });

  it("keeps the text readable when speech is unavailable", async () => {
    vi.stubGlobal("speechSynthesis", undefined);
    render(page());
    expect(await record().findByText(/isn’t supported/)).toBeVisible();
    expect(record().getByText(READER_BRIEF)).toBeVisible();
  });
});
