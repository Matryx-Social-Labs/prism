import { render, screen, within } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import type { ClaimOut, SpeakerClaims } from "@/lib/api";
import { Said } from "@/components/Said";

const claim = (
  quote_text: string,
  lang: string | null,
  source_name = "Outlet",
  extra: Partial<ClaimOut> = {},
): ClaimOut => ({
  id: quote_text,
  quote_text,
  quote_start: null,
  context_before: "",
  context_after: "",
  also_in: [],
  translated: false,
  speech: "direct",
  quote_end: null,
  article_id: quote_text,
  source_name,
  url: "https://o.example/a",
  published_at: null,
  lang,
  ...extra,
});

const index = (sp: SpeakerClaims) =>
  new Map(sp.claims.map((c, i) => [c.article_id, i + 1]));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
});
afterAll(() => {
  Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
});

afterEach(() => window.localStorage.clear());

describe("the quote card and the language its words were printed in", () => {
  it("names the language on every quote when the card holds more than one", () => {
    const sp: SpeakerClaims = {
      speaker: "Donald Trump",
      claims: [claim("what he said", "en", "Times of India"), claim("ಅವರು ಹೇಳಿದ್ದು", "kn", "TV9 Kannada")],
      languages: ["en", "kn"],
    };
    render(<Said claims={[sp]} sourceIndex={index(sp)} />);
    expect(screen.getByText("EN")).toBeInTheDocument();
    expect(screen.getByText("ಕನ್ನಡ")).toBeInTheDocument();
    expect(screen.getByText(/2 languages/)).toBeInTheDocument();
  });

  it("says nothing about language when every quote is in the same one", () => {
    // 43% of stored quotes are non-English ORIGINALS. A lone Kannada card is the
    // ordinary case and a label there answers a question nobody asked.
    const sp: SpeakerClaims = {
      speaker: "Siddaramaiah",
      claims: [claim("ಅವರು ಹೇಳಿದ್ದು", "kn", "Prajavani")],
      languages: ["kn"],
    };
    render(<Said claims={[sp]} sourceIndex={index(sp)} />);
    expect(screen.queryByText("ಕನ್ನಡ")).not.toBeInTheDocument();
    expect(screen.queryByText(/languages/)).not.toBeInTheDocument();
  });

  it("leads with the reader's own language and keeps the original on the card", () => {
    window.localStorage.setItem(
      "prism.profile.v1",
      JSON.stringify({ lens: "reader", region: null, state: null, interests: [], languages: ["kn"] }),
    );
    const sp: SpeakerClaims = {
      speaker: "Donald Trump",
      claims: [claim("what he said", "en"), claim("ಅವರು ಹೇಳಿದ್ದು", "kn")],
      languages: ["en", "kn"],
    };
    render(<Said claims={[sp]} sourceIndex={index(sp)} />);
    const quotes = screen.getAllByText(/“/).map((n) => n.textContent);
    expect(quotes[0]).toContain("ಅವರು ಹೇಳಿದ್ದು");
    // D-quote-2: the reader's rendering does not replace the original, it sits beside it.
    expect(quotes[1]).toContain("what he said");
  });
});

describe("one statement printed in two languages, and an outlet's translation", () => {
  it("shows one statement once, with the other rendering beside it — not as a second quote", () => {
    const sp: SpeakerClaims = {
      speaker: "Giorgia Meloni",
      claims: [
        claim("You must go to school with your face uncovered", "en", "Mint", { utterance: "u1" }),
        claim("ಶಾಲೆಗೆ ಮುಖ ಮುಚ್ಚದೆ ಬರಬೇಕು", "kn", "Prajavani", { utterance: "u1" }),
        claim("A measure will soon go to Cabinet", "en", "Mint"),
      ],
      languages: ["en", "kn"],
    };
    render(<Said claims={[sp]} sourceIndex={index(sp)} />);
    // Two STATEMENTS fit the fold, so the second distinct one is visible too —
    // the Kannada rendering no longer spends a place.
    expect(screen.getByText(/A measure will soon go to Cabinet/)).toBeInTheDocument();
    expect(screen.getByText(/ಶಾಲೆಗೆ ಮುಖ ಮುಚ್ಚದೆ ಬರಬೇಕು/)).toBeInTheDocument();
    expect(screen.getByText(/The same statement in 2 languages\. At most one is the words as spoken\./)).toBeInTheDocument();
    expect(screen.queryByText(/more quote/)).not.toBeInTheDocument();
  });

  it("labels an outlet's translation even when it is the only quote on the card", () => {
    // TV9 Kannada quoting Donald Trump in Kannada, nothing else on the story.
    const sp: SpeakerClaims = {
      speaker: "Donald Trump",
      claims: [claim("ಯುದ್ಧ ತಡೆದಿದ್ದೇನೆ", "kn", "TV9 Kannada", { translated: true })],
      languages: ["kn"],
    };
    render(<Said claims={[sp]} sourceIndex={index(sp)} />);
    expect(screen.getByText("ಕನ್ನಡ translation")).toBeInTheDocument();
  });
});

describe("one quote, every outlet that carried it", () => {
  // Live, the LPU record: the SSP's "When we reached here…" was four rows from
  // four outlets. The API now sends one row with the others in `also_in`.
  const also = (article_id: string, source_name: string) => ({ id: "w", article_id, source_name, url: null, published_at: null });
  const sp: SpeakerClaims = {
    speaker: "Gaurav Toora",
    claims: [claim("When we reached here, we came to know that there were rumours.", "en", "The Hindu", {
      id: "w",
      article_id: "hindu",
      also_in: [also("toi", "The Times of India"), also("et", "The Economic Times"), also("toi2", "The Times of India")],
    })],
    languages: ["en"],
  };
  const sources = new Map([["hindu", 1], ["toi", 2], ["et", 3], ["toi2", 4]]);

  it("prints the quote once and names the other outlets, each once", () => {
    render(<Said claims={[sp]} sourceIndex={sources} />);
    expect(screen.getAllByText(/When we reached here/)).toHaveLength(1);
    expect(screen.getByText("1 quote · 3 outlets")).toBeInTheDocument();
    const line = screen.getByText(/^Also in/);
    expect(line).toHaveTextContent("Also in [2] The Times of India · [3] The Economic Times");
  });

  it("counts and names the other outlets by masthead, as the header counts", () => {
    // The Times of India and its Delhi desk are one outlet.
    const toi: SpeakerClaims = {
      speaker: "Parvesh Verma",
      claims: [claim("When one of their workers started hurling abuses at my family", "en", "The Times of India", {
        id: "v", article_id: "toi",
        also_in: [also("toid", "The Times of India — Delhi"), also("hindu", "The Hindu")],
      })],
      languages: ["en"],
    };
    const publisher: Record<string, string> = { toi: "The Times of India", toid: "The Times of India", hindu: "The Hindu" };
    render(<Said claims={[toi]} sourceIndex={new Map([["toi", 1], ["toid", 2], ["hindu", 3]])} outletOf={(id) => ({ publisher: publisher[id] })} />);
    expect(screen.getByText("1 quote · 2 outlets")).toBeInTheDocument();
    expect(within(screen.getByText(/^Also in/)).getByText("The Hindu")).toBeVisible();
    expect(screen.queryByText("The Times of India — Delhi")).toBeNull();
  });

  it("shares the quote by its words' id, not its place on the card", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { share });
    render(<Said claims={[sp]} sourceIndex={sources} eventId="e1" />);
    await userEvent.click(screen.getByRole("button", { name: /Expand statement/ }));
    await userEvent.click(screen.getByText("Inspect report", { selector: "summary" }));
    await userEvent.click(screen.getByRole("button", { name: /share this quote/i }));
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: `${window.location.origin}/story/e1/quote/w?s=quote` }));
    vi.unstubAllGlobals();
  });
});

describe("reported speech on the card", () => {
  it("prints reported words without quotation marks, labelled, and counts them apart", () => {
    const sp: SpeakerClaims = {
      speaker: "Sangappa",
      claims: [
        claim("ನಗರವನ್ನು ಸ್ವಚ್ಛವಾಗಿಡುವಲ್ಲಿ ಪೌರಕಾರ್ಮಿಕ ಪಾತ್ರ ಅತ್ಯಂತ ಮಹತ್ವದ್ದಾಗಿದೆ", "kn", "Prajavani", { id: "r", speech: "reported" }),
        claim("ನಾವು ಕೆಲಸ ಮುಂದುವರಿಸುತ್ತೇವೆ ಎಂಬುದು ನಮ್ಮ ಭರವಸೆ", "kn", "Vijay Karnataka", { id: "q" }),
      ],
      languages: ["kn"],
    };
    render(<Said claims={[sp]} sourceIndex={index(sp)} />);
    const words = screen.getByText(/ಪೌರಕಾರ್ಮಿಕ ಪಾತ್ರ/);
    expect(words.textContent).not.toMatch(/[“”"]/);
    expect(words.closest("blockquote")).toBeNull();
    expect(screen.getByText(/ನಾವು ಕೆಲಸ/).textContent).toMatch(/^“.*”$/);
    expect(screen.getAllByText("reported")).toHaveLength(1);
    expect(screen.getByText("1 quote · 1 reported · 2 outlets")).toBeInTheDocument();
  });
});

// The Indic faces have no italic, so an untagged Indic quote must still carry a
// `lang` for the :lang() rule in globals.css to set it upright.
describe("an untagged Indian-language quote", () => {
  it("takes its lang from the script", () => {
    const sp: SpeakerClaims = { speaker: "Siddaramaiah", claims: [claim("ಅವರು ಹೇಳಿದ್ದು", null, "Prajavani")], languages: [] };
    render(<Said claims={[sp]} sourceIndex={index(sp)} />);
    expect(screen.getByText(/ಅವರು ಹೇಳಿದ್ದು/).closest("[lang]")).toHaveAttribute("lang", "kn");
  });
});

// Urdu runs right to left; the blockquote takes its direction from its own text.
describe("the quote's direction", () => {
  it("gives an Urdu quote dir=auto and a Kannada one none", () => {
    const sp: SpeakerClaims = {
      speaker: "Speaker",
      claims: [claim("شہر کی لائبریری پیر کو دوبارہ کھلے گی", "ur", "Inquilab"), claim("ಅವರು ಹೇಳಿದ್ದು", "kn", "Prajavani")],
      languages: ["ur", "kn"],
    };
    const { container } = render(<Said claims={[sp]} sourceIndex={index(sp)} />);
    const quotes = [...container.querySelectorAll("blockquote")];
    expect(quotes.find((q) => q.getAttribute("lang") === "ur")).toHaveAttribute("dir", "auto");
    expect(quotes.find((q) => q.getAttribute("lang") === "kn")).not.toHaveAttribute("dir");
  });
});

describe("the full speaker collection", () => {
  it("adds a passage to another edition only when its words ID matches", async () => {
    const editions = ["same", "different", ""].map((id, i) => ({
      id, source_name: `Desk ${i}`, article_id: String(i), published_at: null,
      url: `https://example.test/report?edition=${i}#section`,
    }));
    const sp = { speaker: "Speaker", languages: ["en"], claims: [
      claim("Words", "en", "Lead", { id: "same", also_in: editions }),
    ] };
    render(<Said claims={[sp]} sourceIndex={index(sp)} eventId="record" />);
    function check(root: ReturnType<typeof within>) {
      for (const edition of editions) {
        const expected = edition.id === "same" ? "https://example.test/report?edition=0#:~:text=Words" : edition.url;
        expect(root.getByRole("link", { name: edition.source_name })).toHaveAttribute("href", expected);
      }
    }
    expect(screen.queryByText(/^Also in/)).toBeNull();
    expect(screen.queryByRole("button", { name: "View all" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /Read full quote/ }));
    await userEvent.click(screen.getByText("Inspect report", { selector: "summary" }));
    check(within(screen.getByRole("dialog")));
  });

  it("keeps reported-only speech out of quotation counts and returns focus to its opener", async () => {
    const group: SpeakerClaims = { speaker: "Speaker", languages: ["ur"], claims: [claim("Words", "ur", "Desk", { speech: "reported" })] };
    render(<Said claims={[group]} sourceIndex={index(group)} eventId="record" />);
    expect(screen.getByRole("heading", { name: "Reported speech 1" })).toBeVisible();
    expect(screen.queryByRole("blockquote")).toBeNull();
    const opener = screen.getByRole("button", { name: /Read full statement/ });
    await userEvent.click(opener);
    expect(within(screen.getByRole("dialog", { name: "Reported speech" })).getByText("Words")).toHaveAttribute("dir", "auto");
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(opener).toHaveFocus();
  });

  it("uses the reported count and title throughout a reported-only collection", async () => {
    const sp = { speaker: "Speaker", languages: ["en"], claims: ["First", "Second"].map(words =>
      claim(words, "en", "Desk", { speech: "reported" })) };
    render(<Said claims={[sp]} sourceIndex={index(sp)} eventId="record" />);
    expect(screen.getByRole("heading", { name: "Reported speech 2" })).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "View all" }));
    const sheet = within(screen.getByRole("dialog", { name: "Reported speech" }));
    expect(sheet.getAllByText("reported")).toHaveLength(2);
    expect(sheet.queryByRole("blockquote")).toBeNull();
    expect(sheet.queryByText(/outlets?/)).toBeNull();
  });

  it("names the collection for its visible words through speaker shortcuts and filter changes", async () => {
    const reported = (words: string) => claim(words, "en", "Desk", { speech: "reported" });
    const groups = [
      { speaker: "A", languages: ["en"], claims: [claim("First", "en"), reported("Second")] },
      { speaker: "B", languages: ["en"], claims: [reported("Third"), reported("Fourth")] },
    ];
    render(<Said claims={groups} sourceIndex={new Map()} eventId="record" />);
    await userEvent.click(screen.getByRole("button", { name: "All 2 reported by B" }));
    const dialog = screen.getByRole("dialog", { name: "Reported speech" });
    const filter = within(dialog).getByLabelText("Speaker");
    expect(within(dialog).queryByRole("blockquote")).toBeNull();
    await userEvent.selectOptions(filter, "all");
    expect(dialog).toHaveAccessibleName("All quotes");
    expect(filter).toHaveDisplayValue("All speakers · 1 quote · 3 reported");
    await userEvent.selectOptions(filter, "0");
    expect(filter).toHaveDisplayValue("A · 1 quote · 1 reported");
    expect(dialog).toHaveAccessibleName("All quotes");
    expect(within(dialog).getByRole("blockquote")).toHaveTextContent("First");
    expect(within(dialog).getByText("reported")).toBeVisible();
    await userEvent.selectOptions(filter, "1");
    expect(dialog).toHaveAccessibleName("Reported speech");
    expect(filter).toHaveDisplayValue("B · 2 reported");
    await userEvent.selectOptions(filter, "all");
    expect(dialog).toHaveAccessibleName("All quotes");
  });

  it("moves keyboard focus between speakers including the solo endpoint", async () => {
    const groups = [
      { speaker: "A", languages: ["en"], claims: [claim("First", "en"), claim("Second", "en")] },
      { speaker: "B", languages: ["en"], claims: [claim("Last", "en")] },
    ];
    render(<Said claims={groups} sourceIndex={new Map()} eventId="record" />);
    const first = screen.getByRole("button", { name: "All 2 quotes by A" });
    const last = screen.getByRole("button", { name: /Read full quote by B/ });
    first.focus();
    await userEvent.keyboard("{Shift>}{ArrowRight}{/Shift}");
    expect(first).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}{End}");
    expect(last).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}{Home}");
    expect(first).toHaveFocus();
    await userEvent.keyboard("{End}{Enter}");
    expect(within(screen.getByRole("dialog")).getByRole("blockquote")).toHaveTextContent("Last");
  });

  it("starts with two statements and opens the complete speaker collection", async () => {
    const sp = { speaker: "Speaker", languages: ["en"], claims: Array.from({ length: 7 }, (_, i) => claim(String(i + 1), "en")) };
    const { container } = render(<Said claims={[sp]} sourceIndex={index(sp)} eventId="record" />);
    const words = () => Array.from(container.querySelectorAll("blockquote"), quote => quote.textContent);
    expect(words()).toEqual(["“1”", "“2”"]);
    expect(screen.queryByText(/Only words found|outlets|languages|How it was checked/i)).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "All 7 quotes by Speaker" }));
    expect(within(screen.getByRole("dialog")).getAllByRole("blockquote")).toHaveLength(7);
  });

  it("filters server groups independently and retains legacy positions for every rendering", async () => {
    const group = { speaker: "Speaker", languages: ["en"], claims: [claim("First", "en")] };
    const claims = [group, { ...group, role: "Observer", claims: [
      claim("Second", "en", "Desk", { utterance: "u" }),
      claim("Rendering", "ur", "Desk", { id: undefined, utterance: "u", translated: true, speech: "reported" }),
    ] }];
    const { unmount } = render(<Said claims={claims} sourceIndex={index(claims[1])} eventId="record" />);
    await userEvent.click(screen.getByRole("button", { name: "View all" }));
    const collection = within(screen.getByRole("dialog", { name: "All quotes" }));
    await userEvent.selectOptions(collection.getByLabelText("Speaker"), "1");
    expect(collection.queryByText("“First”")).toBeNull();
    expect(collection.getByText("Rendering")).toHaveAttribute("dir", "auto");
    expect(collection.getByText("reported")).toBeVisible();
    expect(collection.getByText(/translation/)).toBeVisible();
    for (const summary of collection.getAllByText("Inspect report", { selector: "summary" })) await userEvent.click(summary);
    expect(collection.getAllByRole("link", { name: "How it was checked" })[1]).toHaveAttribute("href", "/story/record/quote/1-1");
    unmount();
    render(<Said claims={[{ ...group, claims: [] }]} sourceIndex={new Map()} eventId="record" />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
