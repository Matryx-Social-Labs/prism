import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RouteProgress } from "@/components/RouteProgress";

const mockPathname = vi.fn<() => string>();
vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname(),
  useSearchParams: () => new URLSearchParams(),
}));

const line = () => document.querySelector(".p-route-progress");

// Next's Link prevents the browser's navigation; so do these, so jsdom does not try.
function page(href: string, extra: Record<string, string> = {}) {
  return (
    <>
      <RouteProgress />
      <a href={href} {...extra} onClick={(e) => e.preventDefault()}>go</a>
    </>
  );
}
const tap = (init: MouseEventInit = {}) => fireEvent.click(document.querySelector("a")!, init);
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
  mockPathname.mockReturnValue("/");
});
afterEach(() => vi.useRealTimers());

describe("RouteProgress", () => {
  it("shows nothing for the first 150 ms after tapping an internal link", () => {
    render(page("/story/a"));
    tap();
    wait(149);
    expect(line()).toBeNull();
  });

  it("shows the line after 150 ms while the next page is on its way", () => {
    render(page("/story/a"));
    tap();
    wait(150);
    expect(line()).not.toBeNull();
  });

  it.each([
    ["a modified click", "/story/a", {}, { metaKey: true }],
    ["an external link", "https://example.com/x", {}, {}],
    ["a link to the current URL", "/", {}, {}],
    ["a new-tab link", "/story/a", { target: "_blank" }, {}],
  ])("does not show for %s", (_, href, attrs, init) => {
    render(page(href, attrs));
    tap(init);
    wait(500);
    expect(line()).toBeNull();
  });

  it("hides once the path changes", () => {
    const { rerender } = render(page("/story/a"));
    tap();
    wait(150);
    expect(line()).not.toBeNull();
    mockPathname.mockReturnValue("/story/a");
    rerender(page("/story/a"));
    expect(line()).toBeNull();
  });

  it("never sticks: hides after 10 s regardless", () => {
    render(page("/story/a"));
    tap();
    wait(10_000);
    expect(line()).toBeNull();
  });
});
