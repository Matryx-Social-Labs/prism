import { expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import StoryError from "@/app/trending/[slug]/error";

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
  const heading = screen.getByRole("heading");
  expect(heading.compareDocumentPosition(screen.getByText(/ref-123/)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
