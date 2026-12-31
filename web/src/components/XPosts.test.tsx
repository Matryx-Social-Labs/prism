import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { XPostOut } from "@/lib/api";
import { XPosts, visibleXPosts } from "@/components/XPosts";

const post = (over: Partial<XPostOut> = {}): XPostOut => ({
  post_id: "1001",
  handle: "RBI",
  name: "Reserve Bank of India",
  tier: "official",
  profile_image_url: "https://pbs.example/rbi.jpg",
  url: "https://x.com/RBI/status/1001",
  text: "RBI announces an OMO sale of Government of India securities\nfor ₹20,000 crore",
  created_at: "2026-09-21T09:00:00+00:00",
  method: "judge",
  score: 0.91,
  ...over,
});

describe("the row X's display rules and the record agree on", () => {
  it("prints the author linking to the profile, the text as written, the time linking to the post, and View on X", () => {
    render(<XPosts posts={[post()]} />);
    const profile = screen.getByRole("link", { name: "Reserve Bank of India @RBI" });
    expect(profile).toHaveAttribute("href", "https://x.com/RBI");
    expect(profile.querySelector("img")).toHaveAttribute("alt", "");
    expect(screen.getAllByRole("link")).toHaveLength(3);
    // Verbatim, line break and all — never truncated, never "smartened".
    expect(screen.getByText(/OMO sale of Government of India securities/).textContent).toBe(post().text);
    expect(screen.getByRole("link", { name: "View on X" })).toHaveAttribute("href", "https://x.com/RBI/status/1001");
    expect(document.querySelector("time")?.closest("a")).toHaveAttribute("href", "https://x.com/RBI/status/1001");
    expect(screen.getByLabelText("X")).toBeInTheDocument();
  });

  it("renders nothing for an empty list — a head with nothing under it would advertise absence", () => {
    const { container } = render(<XPosts posts={[]} />);
    expect(container.innerHTML).toBe("");
  });
});

it("preserves ranked full posts and falls back to the account initials on image error", () => {
  const rtl = post({ text: "ع".repeat(400) + "\n" + "ب".repeat(400) });
  const second = post({ post_id: "1002", url: "https://x.com/RBI/status/1002" });
  const rows = visibleXPosts([second, post({ text: " " }), post({ url: "javascript:void(0)" }), rtl]);
  expect(rows).toEqual([second, rtl]);
  const { container } = render(<XPosts posts={rows} />);
  expect(container.querySelectorAll("li p")[1]).toHaveAttribute("dir", "auto");
  expect(container.querySelectorAll("li p")[1].textContent).toBe(rtl.text);
  fireEvent.error(container.querySelector("img")!);
  expect(screen.getByText("RB")).toBeVisible();
  expect(screen.getAllByRole("link", { name: "View on X" })[0]).toHaveAttribute("rel", "noopener noreferrer");
  expect(screen.queryByText(/first on X/i)).toBeNull();
});

it.each(["https://x.com/other/status/1001", "https://x.com/RBI/status/1002"])(
  "hides a post whose supplied original %s disagrees with its account or ID",
  url => expect(visibleXPosts([post({ url })])).toEqual([]),
);
