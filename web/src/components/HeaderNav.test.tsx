import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HeaderNav } from "@/components/HeaderNav";

const mockPathname = vi.fn<() => string>();
vi.mock("next/navigation", () => ({ usePathname: () => mockPathname(), useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/session", () => ({ useSession: () => null, usePlan: () => null }));

/**
 * The phone top bar on non-app pages (Claude Design · screens/PhoneBar.html, direction D):
 * lockup · spacer · one control. The theme toggle leaves the phone bar for the footer, and on
 * the landing the bar's button waits until the hero's own button has scrolled out, so no view
 * holds two primaries.
 */
let report: (visible: boolean) => void = () => {};
beforeEach(() => {
  // next/link observes too (prefetch), so bind to the observer that watches the hero's button.
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(private cb: IntersectionObserverCallback) {}
      observe(el: Element) {
        if (el.id !== "hero-cta") return;
        report = (visible) => this.cb([{ isIntersecting: visible } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
      }
      unobserve() {}
      disconnect() {}
      takeRecords() { return []; }
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.getElementById("hero-cta")?.remove();
});

const cta = () => screen.getByRole("link", { name: /today’s stories/i });

describe("HeaderNav — the phone bar", () => {
  it("keeps the landing's button out of the phone bar until the hero's button scrolls away", () => {
    const hero = Object.assign(document.createElement("a"), { id: "hero-cta" });
    document.body.append(hero);
    mockPathname.mockReturnValue("/");
    render(<HeaderNav />);
    expect(cta()).toHaveClass("max-sm:invisible");
    act(() => report(false));
    expect(cta()).not.toHaveClass("max-sm:invisible");
    act(() => report(true));
    expect(cta()).toHaveClass("max-sm:invisible");
  });

  // The header stays mounted across routes, so arriving on the landing must reset the wait.
  it("starts hidden again when the reader comes back to the landing from another page", () => {
    const hero = Object.assign(document.createElement("a"), { id: "hero-cta" });
    document.body.append(hero);
    mockPathname.mockReturnValue("/about");
    const { rerender } = render(<HeaderNav />);
    expect(cta()).not.toHaveClass("max-sm:invisible");
    mockPathname.mockReturnValue("/");
    rerender(<HeaderNav />);
    expect(cta()).toHaveClass("max-sm:invisible");
  });

  it("always shows the button on /about, which has no hero button", () => {
    mockPathname.mockReturnValue("/about");
    render(<HeaderNav />);
    expect(cta()).not.toHaveClass("max-sm:invisible");
  });

  it("leaves the theme toggle out of the phone bar (it lives in the footer there)", () => {
    mockPathname.mockReturnValue("/plus");
    render(<HeaderNav />);
    expect(screen.getByRole("button", { name: /theme/ }).parentElement).toHaveClass("hidden", "sm:flex");
  });
});

describe("HeaderNav — Today on Today", () => {
  // Next scrolls a same-URL navigation to the top only after the server round
  // trip; the tap itself must answer at once.
  it("tapping the current page's link jumps to the top", () => {
    mockPathname.mockReturnValue("/feed");
    render(<HeaderNav />);
    window.scrollTo(0, 900);
    fireEvent.click(screen.getByRole("link", { name: "Today" }));
    expect(window.scrollY).toBe(0);
  });

  // A modifier-click opens the page in a new tab; this one must stay where it is.
  it("a meta-click on the current page's link does not scroll", () => {
    mockPathname.mockReturnValue("/feed");
    render(<HeaderNav />);
    const spy = vi.spyOn(window, "scrollTo");
    fireEvent.click(screen.getByRole("link", { name: "Today" }), { metaKey: true });
    expect(spy).not.toHaveBeenCalled();
  });

  it("tapping another page's link leaves the scroll to the navigation", () => {
    mockPathname.mockReturnValue("/feed");
    render(<HeaderNav />);
    window.scrollTo(0, 900);
    fireEvent.click(screen.getByRole("link", { name: "Stories" }));
    expect(window.scrollY).toBe(900);
  });
});

describe("HeaderNav — search field focus", () => {
  it("draws the standard focus ring on the field's box when the input has focus", () => {
    mockPathname.mockReturnValue("/story/id");
    render(<HeaderNav />);
    const box = screen.getByRole("search");
    expect(box).toHaveClass(
      "focus-within:outline",
      "focus-within:outline-2",
      "focus-within:outline-offset-2",
      "focus-within:outline-[var(--focus-ring)]",
    );
  });
});

it.each(["/trending", "/search", "/feed", "/watchlist", "/you", "/trending/slug", "/account"])(
  "uses the five reader destinations at %s", (path) => {
    mockPathname.mockReturnValue(path);
    render(<HeaderNav />);
    const nav = screen.getByRole("navigation", { name: "Primary" });
    expect([...nav.querySelectorAll("a")].map(a => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Today", "/feed"], ["Stories", "/trending"], ["Search", "/search"], ["Following", "/watchlist"], ["You", "/you"],
    ]);
    const current = nav.querySelectorAll("[aria-current=page]");
    expect(current).toHaveLength(1);
    expect(current[0]).toHaveAttribute("href", path === "/account" ? "/you" : path.split("/").slice(0, 2).join("/"));
  },
);
