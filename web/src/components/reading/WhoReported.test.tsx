import { describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { WhoReported } from "@/components/reading/WhoReported";
import type { StoryOutlet } from "@/lib/api";

const o = (name: string, language: string | null, origin: string, reports: number, publisher = name): StoryOutlet => ({
  outlet: { slug: name, publisher, name, code: name.slice(0, 2), origin, language }, reports,
});

// One entry per (masthead, language), most reports first, as the API sends them:
// The Hindu has an English and a Tamil edition, so 9 entries are 8 outlets.
const outlets = [
  o("Dainik Bhaskar", "hi", "regional", 7), o("Amar Ujala", "hi", "regional", 7), o("The Hindu", "en", "national", 5),
  o("Dinamani", "ta", "regional", 4), o("Hindu Tamil Thisai", "ta", "national", 3, "The Hindu"), o("Prajavani", "kn", "regional", 3),
  o("NDTV", "en", "national", 2), o("Dinamalar", "ta", "regional", 2), o("Reuters", null, "wire", 1),
];

function open() {
  render(<ul><WhoReported outlets={outlets} counts={{ outlets: 8, languages: 4 }} /></ul>);
  const button = screen.getByRole("button", { name: "8 outlets" });
  fireEvent.click(button);
  return { button, dialog: screen.getByRole("dialog", { name: "Who reported it" }) };
}

describe("Who reported it", () => {
  it("opens from either figure as a dialog named for it", () => {
    render(<ul><WhoReported outlets={outlets} counts={{ outlets: 8, languages: 4 }} /></ul>);
    fireEvent.click(screen.getByRole("button", { name: "4 languages" }));
    expect(screen.getByRole("dialog", { name: "Who reported it" })).toHaveAttribute("aria-modal", "true");
  });

  it("counts outlets from counts and splits distinct mastheads by kind, in words", () => {
    const { dialog } = open();
    expect(within(dialog).getByText("8 outlets · 4 languages")).toBeInTheDocument();
    expect(within(dialog).getByText("English national 2 · Indian-language 5 · Wire / agency 1")).toBeInTheDocument();
  });

  it("groups outlets by language, most outlets first and ties by name; a null language is English", () => {
    const { dialog } = open();
    const heads = within(dialog).getAllByRole("heading", { level: 3 });
    expect(heads.map((h) => h.textContent)).toEqual(["English3 outlets", "தமிழ்3 outlets", "हिंदी2 outlets", "ಕನ್ನಡ1 outlet"]);
    expect(within(heads[2]).getByText("हिंदी")).toHaveAttribute("lang", "hi");
  });

  it("lists each group's outlets by reports, most first and ties by name; a two-language masthead is in both", () => {
    const { dialog } = open();
    const rows = (list: HTMLElement) => within(list).getAllByRole("listitem").map((li) => li.textContent);
    const [en, ta, hi] = within(dialog).getAllByRole("list");
    expect(rows(en)).toEqual([expect.stringMatching(/The Hindu5 reports$/), expect.stringMatching(/NDTV2 reports$/), expect.stringMatching(/Reuters1 report$/)]);
    expect(rows(ta)).toEqual([expect.stringMatching(/Dinamani4 reports$/), expect.stringMatching(/Hindu Tamil Thisai3 reports$/), expect.stringMatching(/Dinamalar2 reports$/)]);
    expect(rows(hi)).toEqual([expect.stringMatching(/Amar Ujala7 reports$/), expect.stringMatching(/Dainik Bhaskar7 reports$/)]);
  });

  it("closes on Escape and returns focus to the button that opened it", () => {
    const { button } = open();
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(button).toHaveFocus();
  });

  it("makes the page behind inert while open, and lets it go on close and on unmount", () => {
    const { button, dialog } = open();
    const page = button.closest("body > *")!;
    expect(page).toHaveAttribute("inert");
    expect(dialog.closest("body > *")).not.toHaveAttribute("inert");
    expect(within(dialog).getByRole("region", { name: "Who reported it" })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(page).not.toHaveAttribute("inert");
    fireEvent.click(button);
    expect(page).toHaveAttribute("inert");
    cleanup();
    expect(document.querySelectorAll("[inert]")).toHaveLength(0);
  });

  it("keeps Tab inside the dialog", () => {
    const { dialog } = open();
    const close = screen.getByRole("button", { name: "Close" });
    const focusable = dialog.querySelectorAll<HTMLElement>("button, [tabindex='0']");
    focusable[focusable.length - 1].focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(close).toHaveFocus();
  });
});
