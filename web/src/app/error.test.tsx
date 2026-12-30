import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { reportError } from "@/lib/reportError";
import NotFound from "./not-found";
import RouteError from "./error";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({ refresh }) }));
vi.mock("@/lib/reportError", () => ({ reportError: vi.fn() }));
beforeEach(() => vi.clearAllMocks());

describe("the route error boundary", () => {
  it("reports a browser error and still renders the error page", () => {
    const error = new Error("boom");
    render(<RouteError error={error} reset={() => {}} />);
    expect(reportError).toHaveBeenCalledWith(error);
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("does not report a server error twice: a digest means the server already did", () => {
    render(<RouteError error={Object.assign(new Error("boom"), { digest: "abc123" })} reset={() => {}} />);
    expect(reportError).not.toHaveBeenCalled();
    expect(screen.getByText(/abc123/)).toBeInTheDocument();
  });
});

it.each([undefined, "digest"])("retries with a fresh payload only for server failures (%s)", (digest) => {
  const reset = vi.fn();
  render(<RouteError error={Object.assign(new Error("private"), { digest })} reset={reset} />);
  expect(screen.getByRole("alert")).not.toHaveTextContent("private");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(reset).toHaveBeenCalledOnce();
  expect(refresh).toHaveBeenCalledTimes(digest ? 1 : 0);
});

it("offers search and reading options on missing links without calling them outages", () => {
  render(<NotFound />);
  expect(screen.getByRole("status")).toHaveTextContent("Page not found");
  expect(screen.getByRole("search")).toHaveAttribute("action", "/search");
  expect(screen.getByRole("searchbox")).toHaveAttribute("name", "q");
  expect(screen.getByRole("link", { name: "Browse the archive" })).toHaveAttribute("href", "/archive");
  expect(screen.getByRole("link", { name: "Read Today" })).toHaveAttribute("href", "/feed");
  expect(screen.getByRole("link", { name: "Report a problem" })).toHaveAttribute("href", "/grievance");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
