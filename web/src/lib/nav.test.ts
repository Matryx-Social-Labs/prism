import { afterEach, describe, expect, it, vi } from "vitest";
import { arrivedByTraversal, cameFromInside, notePath } from "@/lib/nav";

describe("nav memory", () => {
  afterEach(() => {
    history.replaceState(null, "", "/");
    window.sessionStorage.clear();
  });

  it("a first load has no previous path: not from inside", () => {
    sessionStorage.setItem("prism.nav.prev.v1", "/feed");
    notePath("/story/abc");
    expect(cameFromInside()).toBe(false);
  });

  it("a second client navigation remembers where it came from", () => {
    notePath("/feed");
    notePath("/story/abc");
    Object.defineProperty(window.history, "length", { value: 2, configurable: true });
    expect(cameFromInside()).toBe(true);
  });

  it("re-noting the same path (a re-render) changes nothing", () => {
    notePath("/story/abc");
    notePath("/story/abc");
    expect(cameFromInside()).toBe(false);
  });
});

// Scroll restore must only run on a history traversal (back/forward). A link,
// a typed URL or a reload start at the top: restoring there was a 0.587 CLS jump.
describe("history traversal", () => {
  afterEach(() => {
    // never leak a pending traversal into the next test: leave the page
    window.history.pushState(null, "", "/elsewhere");
    notePath("/elsewhere");
    window.history.replaceState(null, "", "/");
  });

  it("a plain load or link navigation is not a traversal", () => {
    expect(arrivedByTraversal()).toBe(false);
  });

  it("a popstate (client back/forward) is a traversal while the reader stays on its page", () => {
    window.dispatchEvent(new PopStateEvent("popstate"));
    expect(arrivedByTraversal()).toBe(true);
    expect(arrivedByTraversal()).toBe(true); // a re-check (StrictMode, a key change) reads the same
  });

  it("a URL change in place (a new search term) ends the traversal, even back to the same URL", () => {
    window.history.replaceState(null, "", "/search?q=mon");
    window.dispatchEvent(new PopStateEvent("popstate"));
    window.history.replaceState(null, "", "/search?q=monsoon");
    expect(arrivedByTraversal()).toBe(false);
    window.history.replaceState(null, "", "/search?q=mon");
    expect(arrivedByTraversal()).toBe(false);
  });

  // REGRESSION (T-008 review): back to the list, a tap away before the list was ready
  // (so nothing took the traversal), then a LINK to the list restored its old scroll.
  it("a traversal nobody took ends when the reader leaves the page it landed on", () => {
    window.history.replaceState(null, "", "/feed");
    window.dispatchEvent(new PopStateEvent("popstate"));
    window.history.pushState(null, "", "/story/b");
    notePath("/story/b");
    window.history.pushState(null, "", "/feed"); // a link back to the list
    expect(arrivedByTraversal()).toBe(false);
  });

  it("a traversal is kept while the reader is still on the page it landed on", () => {
    window.history.replaceState(null, "", "/feed");
    window.dispatchEvent(new PopStateEvent("popstate"));
    notePath("/feed");
    expect(arrivedByTraversal()).toBe(true);
  });

  it("a back that landed elsewhere does not carry to the next link navigation", () => {
    window.history.replaceState(null, "", "/story/b");
    window.dispatchEvent(new PopStateEvent("popstate"));
    window.history.pushState(null, "", "/feed"); // then a link to /feed
    expect(arrivedByTraversal()).toBe(false);
  });

  it("a document loaded by back/forward is a traversal for its first page only", async () => {
    vi.resetModules();
    vi.spyOn(performance, "getEntriesByType").mockReturnValue([
      { type: "back_forward" } as PerformanceNavigationTiming,
    ]);
    const fresh = await import("@/lib/nav");
    expect(fresh.arrivedByTraversal()).toBe(true);
    window.history.pushState(null, "", "/story/b");
    fresh.notePath("/story/b");
    window.history.pushState(null, "", "/"); // a link back
    expect(fresh.arrivedByTraversal()).toBe(false);
  });

  it("a reload is not a traversal", async () => {
    vi.resetModules();
    vi.spyOn(performance, "getEntriesByType").mockReturnValue([
      { type: "reload" } as PerformanceNavigationTiming,
    ]);
    const fresh = await import("@/lib/nav");
    expect(fresh.arrivedByTraversal()).toBe(false);
  });
});

it("recognizes a persisted pageshow even when no client popstate fires", () => {
  window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
  expect(arrivedByTraversal()).toBe(true);
  history.replaceState(null, "", "/other");
  notePath("/other");
  history.replaceState(null, "", "/");
});

it("returns to the actual Stories entry but leaves shared arcs to their link", async () => {
  const { backToStories, notePath } = await import("./nav");
  const back = vi.spyOn(history, "back").mockImplementation(() => {});
  const event = { preventDefault: vi.fn() };
  history.replaceState(null, "", "/trending/arc");
  backToStories(event);
  expect(event.preventDefault).not.toHaveBeenCalled();
  expect(back).not.toHaveBeenCalled();
  history.replaceState({}, "", "/trending");
  notePath("/trending");
  history.pushState({}, "", "/trending/arc");
  notePath("/trending/arc");
  backToStories(event);
  expect(event.preventDefault).toHaveBeenCalledOnce();
  expect(back).toHaveBeenCalledOnce();
  history.replaceState(null, "", "/");
});
