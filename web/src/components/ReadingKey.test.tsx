import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ReadingKey } from "@/components/ReadingKey";
import { ORIGINS, ORIGIN_LABEL } from "@/lib/coverage";

describe("ReadingKey", () => {
  it("is a closed disclosure titled 'How to read this' that names every kind of outlet the bar counts", () => {
    const { container } = render(<ReadingKey />);
    expect(container.querySelector("details")).not.toHaveAttribute("open");
    expect(container.querySelector("summary")).toHaveTextContent("How to read this");
    const key = container.querySelector("details p");
    for (const k of ORIGINS) expect(key).toHaveTextContent(ORIGIN_LABEL[k]);
  });

  // Today's rows print codes such as EN·HI; the record prints language names, so it gets no codes sentence.
  it("explains the language codes only where a surface prints them", () => {
    const { unmount } = render(<ReadingKey />);
    expect(screen.queryByText(/Codes such as EN·HI/)).toBeNull();
    unmount();
    render(<ReadingKey codes />);
    expect(screen.getByText(/Codes such as EN·HI/)).toBeInTheDocument();
  });
});
