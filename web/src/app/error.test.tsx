import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { reportError } from "@/lib/reportError";
import RouteError from "./error";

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
