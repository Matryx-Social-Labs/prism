import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Masthead, ReaderTitle } from "@/components/Masthead";

vi.mock("@/components/ThemeToggle", () => ({ ThemeToggle: () => null }));

it("keeps the reader wordmark and focused Today link mounted as the masthead folds", () => {
  render(<Masthead dateline="Today" />);
  const brand = screen.getByRole("link", { name: "Prism · Today" });
  expect(brand).toHaveAttribute("href", "/feed");
  expect(brand).toHaveTextContent(/^Prism$/);
  expect(brand.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  brand.focus();
  act(() => window.scrollTo(0, 100));
  expect(brand).toHaveFocus();
  expect(brand.closest("header")).toHaveAttribute("data-folded", "true");
});

describe("Masthead dateline ladder", () => {
  const rungs = (c: HTMLElement) => ["l", "m", "s"].map((k) => c.querySelector(`.p-dateline__${k}`)?.textContent);

  it("prints each rung it is given", () => {
    const { container } = render(<Masthead dateline="Mon, 28 Sep" datelineM="28 Sep" datelineS="28" />);
    expect(rungs(container)).toEqual(["Mon, 28 Sep", "28 Sep", "28"]);
  });

  it("falls back to the next longer rung when a short one is not given", () => {
    const { container } = render(<Masthead dateline="Search" />);
    expect(rungs(container)).toEqual(["Search", "Search", "Search"]);
    const { container: c2 } = render(<Masthead dateline="Stories · 14:32 IST" datelineM="14:32 IST" />);
    expect(rungs(c2)).toEqual(["Stories · 14:32 IST", "14:32 IST", "14:32 IST"]);
  });
});

it("collapses after the threshold and only reverses after deliberate movement", () => {
  const { container } = render(<ReaderTitle.Provider value="Today"><Masthead dateline="Date" /></ReaderTitle.Provider>);
  expect(container.querySelector(".reader-title")).toHaveTextContent("Today");
  const header = container.querySelector("header");
  for (const [y, folded] of [[38, false], [55, true], [51, true], [49, false], [100, true], [0, false]] as const) {
    act(() => window.scrollTo(0, y));
    expect(header).toHaveAttribute("data-folded", String(folded));
  }
});
