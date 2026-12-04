import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ReadingKey } from "@/components/ReadingKey";
import { ORIGINS, ORIGIN_LABEL } from "@/lib/coverage";

describe("ReadingKey", () => {
  it("names every kind of outlet the coverage bar counts", () => {
    render(<ReadingKey />);
    expect(screen.getByText("How to read this")).toBeInTheDocument();
    for (const k of ORIGINS) expect(screen.getByText(ORIGIN_LABEL[k])).toBeInTheDocument();
  });
});
