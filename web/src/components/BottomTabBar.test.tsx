import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { BottomTabBar } from "@/components/BottomTabBar";
import { ReaderMain, SiteHeader, SkipToContent } from "@/components/SiteHeader";

const mockPathname = vi.fn<() => string>();
vi.mock("next/navigation", () => ({ usePathname: () => mockPathname() }));
// HeaderNav pulls in session/lens fetching; the header's own routing logic is
// what's under test here.
vi.mock("@/components/HeaderNav", () => ({ HeaderNav: () => <nav>header nav</nav> }));

function at(path: string) {
  mockPathname.mockReturnValue(path);
}

describe("BottomTabBar — where it shows", () => {
  it.each(["/feed", "/trending", "/pulse", "/search", "/you", "/sector/business", "/watchlist"])(
    "shows on %s",
    (path) => {
      at(path);
      const { container } = render(<BottomTabBar />);
      expect(container.querySelector("nav")).not.toBeNull();
    }
  );

  it.each([
    ["/story/abc", "story pins its own lens rail + Share/Ask in the thumb zone"],
    ["/", "the landing — a first visitor is not inside the app yet"],
    ["/about", "about"],
    ["/onboarding", "onboarding"],
    ["/signin", "auth"],
  ])("hides on %s (%s)", (path) => {
    at(path);
    const { container } = render(<BottomTabBar />);
    expect(container.firstChild).toBeNull();
  });

  it("does not match a route that merely starts with a tab's name", () => {
    at("/feedback");
    const { container } = render(<BottomTabBar />);
    expect(container.firstChild).toBeNull();
  });
});

describe("BottomTabBar — active tab", () => {
  // /trending is the URL; "Stories" is the reader's word for it (2026-09-18).
  it("marks the current tab", () => {
    at("/trending");
    render(<BottomTabBar />);
    expect(screen.getByRole("link", { name: /stories/i })).toHaveAttribute("aria-current", "page");
  });

  // Asserting only the positive case lets an over-matching isActive ship green
  // (`() => true` lights every tab and still passes). Pin the count and a sibling.
  it("marks exactly one tab, and leaves the others alone", () => {
    at("/trending");
    render(<BottomTabBar />);
    const current = screen
      .getAllByRole("link")
      .filter((l) => l.getAttribute("aria-current") === "page");
    expect(current).toHaveLength(1);
    expect(screen.getByRole("link", { name: /today/i })).not.toHaveAttribute("aria-current");
  });

  // The chart is /feed, and a sector is the chart filtered (D5 revised, D6).
  it("keeps Today active across the chart's routes, and only there", () => {
    for (const path of ["/feed", "/sector/business"]) {
      at(path);
      const { unmount } = render(<BottomTabBar />);
      expect(screen.getByRole("link", { name: /today/i })).toHaveAttribute("aria-current", "page");
      unmount();
    }
    at("/trending");
    render(<BottomTabBar />);
    expect(screen.getByRole("link", { name: /today/i })).not.toHaveAttribute("aria-current");
  });

  it("keeps You active across the routes that fold into it", () => {
    for (const path of ["/you", "/interests"]) {
      at(path);
      const { unmount } = render(<BottomTabBar />);
      expect(screen.getByRole("link", { name: /you/i })).toHaveAttribute("aria-current", "page");
      unmount();
    }
  });

  // Pulse left the bar (five tabs is the ceiling); a markets reader reaches it
  // from Following, so the Following tab stays lit there.
  it("keeps Following active on Pulse", () => {
    for (const path of ["/watchlist", "/pulse"]) {
      at(path);
      const { unmount } = render(<BottomTabBar />);
      expect(screen.getByRole("link", { name: /following/i })).toHaveAttribute("aria-current", "page");
      expect(screen.getByRole("link", { name: /you/i })).not.toHaveAttribute("aria-current");
      unmount();
    }
  });

  // The flow boards draw a back bar and no tab bar on a detail page: a story
  // arc returns to Stories, the account to You.
  it("leaves a page with a back bar to its back bar", () => {
    for (const path of ["/trending/kerala-power-crisis", "/account", "/feed/2026-09-27"]) {
      at(path);
      const { container, unmount } = render(<BottomTabBar />);
      expect(container).toBeEmptyDOMElement();
      unmount();
    }
    at("/trending");
    render(<BottomTabBar />);
    expect(screen.getByRole("link", { name: /stories/i })).toHaveAttribute("aria-current", "page");
  });
});

describe("SiteHeader — the double-header fix", () => {
  it("hides the brand header on mobile for app routes that carry their own", () => {
    at("/feed");
    const { container } = render(<SiteHeader />);
    expect(container.querySelector("header")).toBeNull();
    expect(screen.getByRole("navigation")).toHaveTextContent("header nav");
  });

  it("hides it on a story detail route too", () => {
    at("/story/abc");
    const { container } = render(<SiteHeader />);
    expect(container.querySelector("header")?.className).toContain("hidden");
  });

  // 2026-09-29: the new pages draw their own back bar, and a phone showed two lockups.
  it("hides it on every page that draws its own back bar", () => {
    for (const path of ["/grievance", "/delivery", "/press", "/for-publishers", "/state", "/state/karnataka", "/archive", "/feed/2026-09-27", "/privacy"]) {
      at(path);
      const { container, unmount } = render(<SiteHeader />);
      expect(container.querySelector("header")?.className, path).toContain("hidden");
      unmount();
    }
  });

  it("keeps it on the landing, marketing and auth routes", () => {
    for (const path of ["/", "/about", "/signin"]) {
      at(path);
      const { container, unmount } = render(<SiteHeader />);
      expect(container.querySelector("header")?.className).not.toContain("hidden");
      unmount();
    }
  });
});

describe("BottomTabBar — Today on Today", () => {
  it("tapping the current tab jumps to the top", () => {
    at("/feed");
    render(<BottomTabBar />);
    window.scrollTo(0, 900);
    fireEvent.click(screen.getByRole("link", { name: /today/i }));
    expect(window.scrollY).toBe(0);
  });

  // A modifier-click opens the page in a new tab; this one must stay where it is.
  it("a meta-click on the current page's link does not scroll", () => {
    at("/feed");
    render(<BottomTabBar />);
    const spy = vi.spyOn(window, "scrollTo");
    fireEvent.click(screen.getByRole("link", { name: /today/i }), { metaKey: true });
    expect(spy).not.toHaveBeenCalled();
  });

  it("tapping another tab leaves the scroll to the navigation", () => {
    at("/feed");
    render(<BottomTabBar />);
    window.scrollTo(0, 900);
    fireEvent.click(screen.getByRole("link", { name: /stories/i }));
    expect(window.scrollY).toBe(900);
  });
});

describe("reader opt-in", () => {
  it.each(["/admin", "/admin/people", "/label", "/label/learn", "/signin", "/about", "/account", "/story/id"])(
    "does not style %s as a list or insert a dock", (path) => {
      at(path);
      const { container } = render(<><SiteHeader /><ReaderMain>Content</ReaderMain><BottomTabBar /></>);
      expect(container.querySelector("[data-reader]")).toBeNull();
      if (path.startsWith("/admin") || path.startsWith("/label")) {
        expect(container.querySelector("header, nav")).toBeNull();
      }
    },
  );

  it("skips in place without replacing the current history owner", () => {
    at("/trending");
    render(<><SkipToContent /><ReaderMain>Content</ReaderMain></>);
    const link = screen.getByRole("link", { name: "Skip to content" });
    const main = screen.getByRole("main");
    main.scrollIntoView = vi.fn();
    expect(link).toHaveAttribute("href", "#main-content");
    const previous = history.state;
    const entry = { prismInternal: true, prismPlace: { inner: 850 }, prismStoriesList: { group: "sports" } };
    try {
      history.replaceState(entry, "");
      expect(fireEvent.click(link)).toBe(false);
      expect(main).toHaveFocus();
      expect(main.scrollIntoView).toHaveBeenCalledOnce();
      expect(history.state).toEqual(entry);
    } finally {
      history.replaceState(previous, "");
    }
  });

  it("gives the feed a focusable, scoped skip target", () => {
    at("/feed");
    render(<ReaderMain>Content</ReaderMain>);
    const main = screen.getByRole("main");
    expect(main).toHaveAttribute("id", "main-content");
    expect(main).toHaveAttribute("tabindex", "-1");
    expect(main).toHaveAttribute("data-reader", "today");
  });
});

it.each([["/feed", "Today"], ["/trending", "Stories"], ["/search", "Search"], ["/watchlist", "Following"], ["/you", "You"]])(
  "retains all five named links with %s active", (path, name) => {
    at(path);
    render(<BottomTabBar />);
    expect(screen.getAllByRole("link").map(link => link.textContent)).toEqual(["Today", "Stories", "Search", "Following", "You"]);
    expect(screen.getByRole("link", { current: "page" })).toHaveAccessibleName(name);
  },
);

it("publishes the measured phone dock clearance to the player and releases it on unmount", () => {
  at("/feed");
  const media = vi.spyOn(window, "matchMedia").mockImplementation(query => ({
    matches: query === "(max-width: 599px)", media: query,
  } as MediaQueryList));
  const height = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(135);
  try {
    const { unmount } = render(<BottomTabBar />);
    expect(document.documentElement.style.getPropertyValue("--reader-nav-obstruction")).toBe("155px");
    unmount();
    expect(document.documentElement.style.getPropertyValue("--reader-nav-obstruction")).toBe("");
  } finally {
    height.mockRestore();
    media.mockRestore();
  }
});
