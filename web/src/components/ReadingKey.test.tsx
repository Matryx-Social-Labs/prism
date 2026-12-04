import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ReadingKey } from "@/components/ReadingKey";
import { ORIGINS, ORIGIN_LABEL } from "@/lib/coverage";

describe("ReadingKey", () => {
  it("is a closed disclosure titled 'How to read this' that names every kind of outlet the bar counts", () => {
    const { container } = render(<ReadingKey />);
    expect(container.querySelector("details")).not.toHaveAttribute("open");
    expect(container.querySelector("summary")).toHaveTextContent("How to read this");
    const key = container.querySelector("details [data-nosnippet]");
    for (const k of ORIGINS) expect(key).toHaveTextContent(ORIGIN_LABEL[k]);
  });

  // Today's rows print two-letter language codes; the record prints language names, so it gets no codes sentence.
  it("explains the language codes only where a surface prints them", () => {
    const { unmount } = render(<ReadingKey />);
    expect(screen.queryByText(/two-letter codes are the languages/)).toBeNull();
    unmount();
    render(<ReadingKey codes />);
    expect(screen.getByText(/two-letter codes are the languages/)).toBeInTheDocument();
  });
});
