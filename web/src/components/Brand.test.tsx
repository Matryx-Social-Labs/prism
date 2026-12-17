import { render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";
import { Brand } from "@/components/Brand";

// next/link rendered as a plain anchor that prints its `prefetch` prop.
vi.mock("next/link", () => ({
  default: ({ prefetch, ...rest }: ComponentProps<"a"> & { prefetch?: boolean | null }) => (
    <a data-prefetch={String(prefetch)} {...rest} />
  ),
}));

/**
 * The wordmark is the address (Design System v2 · screens/Wordmark.html, adopted
 * 2026-09-28). prism.news belongs to someone else, so a lockup reading "Prism"
 * alone teaches readers to type the bare name and land on a parked page — the
 * getdropbox.com problem. The lockup spells readprism.news; Prism carries the weight.
 */
describe("Brand", () => {
  it("names the link by its visible text, the address, with no aria-label hiding it", () => {
    render(<Brand />);
    const link = screen.getByRole("link", { name: "readPrism.news" });
    expect(link).toHaveAttribute("href", "/");
    expect(link).not.toHaveAttribute("aria-label");
  });

  it("sets read and .news quiet (regular, ink-3) around a full-ink Prism", () => {
    render(<Brand />);
    const word = screen.getByRole("link").querySelector("span")!;
    const [read, news] = [...word.querySelectorAll("span")];
    for (const [el, text] of [[read, "read"], [news, ".news"]] as const) {
      expect(el).toHaveTextContent(text);
      expect(el.style.color).toBe("var(--ink-3)");
      expect(el).toHaveClass("font-normal");
    }
    expect(word).toHaveClass("font-semibold");
    expect(word.style.color).toBe("");
  });

  // `/` is prerendered; a prefetched landing is reused by the client router for
  // five minutes, so a reader who has since reached the chart would be shown the
  // pitch without the redirect (next.config.ts) ever running.
  it("never prefetches the landing, and leaves other addresses on the default", () => {
    const { unmount } = render(<Brand />);
    expect(screen.getByRole("link")).toHaveAttribute("data-prefetch", "false");
    unmount();
    render(<Brand href="/feed" />);
    expect(screen.getByRole("link")).toHaveAttribute("data-prefetch", "undefined");
  });

  // On /feed the logo's `/` is redirected straight back to /feed for a returning
  // reader, so the route never changes and RouteProgress would hold its line for 10 s.
  it("opts out of the route progress line", () => {
    render(<Brand />);
    expect(screen.getByRole("link")).toHaveAttribute("data-no-progress");
  });
});
