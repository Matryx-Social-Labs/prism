import { expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import StoryError from "@/app/trending/[slug]/error";
import { reportError } from "@/lib/reportError";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({ refresh }) }));
vi.mock("@/lib/reportError", () => ({ reportError: vi.fn() }));

it("says the story could not load, retries, and offers every story", () => {
  const reset = vi.fn();
  render(<StoryError error={new Error("boom")} reset={reset} />);
  expect(screen.getByRole("heading", { name: "This story could not load." })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "All stories" })).toHaveAttribute("href", "/trending");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(reset).toHaveBeenCalledOnce();
});

it("announces the failure, and prints the reference after the message", () => {
  render(<StoryError error={Object.assign(new Error("boom"), { digest: "ref-123" })} reset={() => {}} />);
  const alert = screen.getByRole("alert");
  expect(alert).toHaveTextContent("This story could not load.");
  const heading = screen.getByRole("heading", { level: 1 });
  expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Reading options");
  expect(heading.compareDocumentPosition(screen.getByText(/ref-123/)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it("reports a browser error, and leaves a server error (it has a digest) to the server", () => {
  const error = new Error("boom");
  render(<StoryError error={error} reset={() => {}} />);
  expect(reportError).toHaveBeenCalledExactlyOnceWith(error);
  render(<StoryError error={Object.assign(new Error("boom"), { digest: "ref-123" })} reset={() => {}} />);
  expect(reportError).toHaveBeenCalledOnce();
});
