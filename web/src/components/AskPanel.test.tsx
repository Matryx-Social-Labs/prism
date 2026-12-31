import { useCallback, useState } from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AskContext } from "./AskContext";
import { Orb } from "./AskBar";
import { AskPanel } from "@/components/AskPanel";
import type { AskCallbacks } from "@/lib/api";

const askQuestion = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", () => ({
  askQuestion,
  API_URL: "http://api.test",
  api: { GET: () => Promise.reject(new TypeError("offline")), POST: () => Promise.reject(new TypeError("offline")) },
}));

const PROPS = { eventId: "e1", sourceCount: 4, suggestedQuestions: ["What led to this?"] };

// Hand back the callbacks so a test can drive the stream by hand.
function streamController() {
  let cb: AskCallbacks;
  let release: () => void;
  let finish: () => void = () => {};
  const started = new Promise<void>((r) => (release = r));
  askQuestion.mockImplementation(async (_id, _q, _s, callbacks: AskCallbacks) => {
    cb = callbacks;
    release();
    await new Promise<void>((r) => (finish = r)); // stream stays open until finish()
  });
  return { started, cb: () => cb, finish: () => finish() };
}

beforeEach(() => askQuestion.mockReset());

describe("AskPanel — controlled mode", () => {
  it("renders nothing when closed and the launcher is suppressed", () => {
    const { container } = render(<AskPanel {...PROPS} open={false} onOpenChange={() => {}} launcher={false} />);
    expect(container.querySelector("button")).toBeNull();
  });

  it("shows the chat when the parent opens it", () => {
    render(<AskPanel {...PROPS} open onOpenChange={() => {}} launcher={false} />);
    expect(screen.getByText("Ask Prism")).toBeInTheDocument();
  });

  it("asks the parent to close rather than closing itself", async () => {
    const onOpenChange = vi.fn();
    render(<AskPanel {...PROPS} open onOpenChange={onOpenChange} launcher={false} />);
    await userEvent.click(screen.getByRole("button", { name: /close/i }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("manages its own open state when uncontrolled", async () => {
    render(<AskPanel {...PROPS} />);
    await userEvent.click(screen.getByRole("button", { name: /ask about this story/i }));
    expect(screen.getByRole("textbox", { name: "Ask" })).toBeInTheDocument();
  });

  it("states which sources the answers are grounded in", () => {
    render(<AskPanel {...PROPS} open onOpenChange={() => {}} launcher={false} />);
    expect(screen.getByText(/Plus can also search reports from related developments/i)).toBeInTheDocument();
  });
});

describe("AskPanel — submitting", () => {
  it("ignores an empty question", async () => {
    render(<AskPanel {...PROPS} open onOpenChange={() => {}} launcher={false} />);
    await userEvent.click(screen.getByRole("button", { name: /send/i }));
    expect(askQuestion).not.toHaveBeenCalled();
  });

  it("only sends a suggested question after an explicit edit and submit", async () => {
    askQuestion.mockResolvedValue(undefined);
    render(<AskPanel {...PROPS} open onOpenChange={() => {}} launcher={false} />);
    await userEvent.click(screen.getByRole("button", { name: "What led to this?" }));
    const input = screen.getByRole("textbox", { name: "Ask" });
    expect(input).toHaveValue("What led to this?");
    expect(input).toHaveFocus();
    expect(askQuestion).not.toHaveBeenCalled();
    await userEvent.keyboard(" Why?{Enter}");
    expect(askQuestion).toHaveBeenCalledWith("e1", "What led to this? Why?", null, expect.anything(), expect.anything(), undefined);
  });

  it("focuses the field when a suggestion disappears without stealing focus on completion", async () => {
    const stream = streamController();
    render(<><button>Reader</button><AskPanel {...PROPS} open /></>);
    const input = screen.getByRole("textbox", { name: "Ask" });
    screen.getByRole("button", { name: "What led to this?" }).focus();
    await userEvent.keyboard("{Enter}");
    expect(input).toHaveFocus();
    expect(askQuestion).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    const reader = screen.getByRole("button", { name: "Reader" });
    reader.focus();
    act(() => { stream.cb().onToken("Done."); stream.cb().onDone(); });
    expect(reader).toHaveFocus();
  });

  it.each([519, 520])("closes only Plus help on the first Escape at %i and restores the editable draft", async width => {
    const media = window.matchMedia;
    const match = vi.spyOn(window, "matchMedia").mockImplementation(query => ({
      ...media(query), matches: query === "(min-width: 520px)" && width >= 520,
    }));
    try {
      const stream = streamController();
      const onOpenChange = vi.fn();
      render(<AskPanel {...PROPS} open onOpenChange={onOpenChange} />);
      const input = screen.getByRole("textbox", { name: "Ask" });
      await userEvent.type(input, "draft{Enter}");
      act(() => stream.cb().onError("limit", { status: 503, plus_helps: true }));
      screen.getByRole("button", { name: "Plus stays on" }).focus();
      await userEvent.keyboard("{Enter}");
      expect(screen.getAllByRole("dialog")).toHaveLength(2);
      await userEvent.keyboard("{Escape}");
      expect(onOpenChange).not.toHaveBeenCalledWith(false);
      expect(screen.getAllByRole("dialog")).toHaveLength(1);
      expect(input).toHaveFocus();
      await userEvent.keyboard("?");
      expect(input).toHaveValue("draft?");
      await userEvent.keyboard("{Escape}");
      expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
      expect(askQuestion).toHaveBeenCalledOnce();
    } finally {
      match.mockRestore();
    }
  });

  // REGRESSION: the token was never passed, so every signed-in reader was
  // capped and modelled as an anonymous stranger (3 questions, the free model).
  it("sends the account's bearer token when the reader is signed in", async () => {
    window.localStorage.setItem("prism.session.v1", JSON.stringify({ token: "tok-1", userId: "u1", email: "a@b.c" }));
    askQuestion.mockResolvedValue(undefined);
    render(<AskPanel {...PROPS} open onOpenChange={() => {}} launcher={false} />);
    await userEvent.click(screen.getByRole("button", { name: "What led to this?" }));
    await userEvent.click(screen.getByRole("button", { name: "Send question" }));
    expect(askQuestion).toHaveBeenLastCalledWith("e1", "What led to this?", null, expect.anything(), expect.anything(), "tok-1");
    window.localStorage.removeItem("prism.session.v1");
  });

  it("renders a refused question as a limit with the way forward, not as an outage", async () => {
    const s = streamController();
    render(<AskPanel {...PROPS} open onOpenChange={() => {}} launcher={false} />);
    await userEvent.type(screen.getByRole("textbox", { name: "Ask" }), "why?{Enter}");
    await s.started;
    act(() => s.cb().onError("question limit reached", { status: 429, used: 3, limit: 3, signin_helps: true }));
    expect(await screen.findByText("Limit")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Sign in for 10 a day/ })).toHaveAttribute("href", expect.stringContaining("/signin?next="));
    expect(screen.queryByText(/Request failed/)).toBeNull();
  });

  it("prints [n] in the answer as a chip that opens the cited report", async () => {
    const s = streamController();
    render(<AskPanel {...PROPS} open onOpenChange={() => {}} launcher={false} />);
    await userEvent.type(screen.getByRole("textbox", { name: "Ask" }), "why?{Enter}");
    await s.started;
    act(() => {
      s.cb().onToken("Because of the contracts [1].");
      s.cb().onCitations([{ number: 1, article_id: "a", source_name: "The Hindu", url: "https://x" }]);
      s.cb().onDone();
    });
    await userEvent.click(screen.getByRole("button", { name: /Inspect report 1/ }));
    expect(screen.getByText("Open original")).toHaveAttribute("href", "https://x");
  });

  it("a second chunk number of the same report opens that report, and stray bold is not shown", async () => {
    const s = streamController();
    render(<AskPanel {...PROPS} open onOpenChange={() => {}} launcher={false} />);
    await userEvent.type(screen.getByRole("textbox", { name: "Ask" }), "why?{Enter}");
    await s.started;
    act(() => {
      s.cb().onToken("**Ninety-eight** [1], later [3].");
      s.cb().onCitations([{ number: 1, numbers: [1, 3], article_id: "a", source_name: "The Hindu", url: "https://x" }]);
      s.cb().onDone();
    });
    await userEvent.click(screen.getByRole("button", { name: /Inspect report 3/ }));
    expect(screen.getByText("Open original")).toHaveAttribute("href", "https://x");
    expect(screen.queryByText(/\*\*/)).toBeNull();
  });


  it("renders streamed tokens and their citations", async () => {
    const s = streamController();
    render(<AskPanel {...PROPS} open onOpenChange={() => {}} launcher={false} />);
    await userEvent.type(screen.getByRole("textbox", { name: "Ask" }), "why?{Enter}");
    await s.started;

    // The stream fires outside React's event loop, so flush the updates.
    act(() => {
      s.cb().onToken("Because ");
      s.cb().onToken("of the contracts.");
      s.cb().onCitations([{ number: 1, article_id: "a", source_name: "The Hindu", url: "https://x" }]);
      // Citations are deliberately withheld until the answer finishes, so the
      // reader never sees a half-formed claim with sources attached.
      s.cb().onDone();
    });
    expect(await screen.findByText(/Because of the contracts\./)).toBeInTheDocument();
    // The cited sources under the answer: [n] then the outlet (v2 · AskAnswer).
    expect(await screen.findByRole("list", { name: "Sources" })).toHaveTextContent(/\[1\].*The Hindu/);
  });

  // REGRESSION: `busy` was read from a render closure, so two taps in one React
  // batch both saw false. Both answers then targeted prev.length - 1, so the
  // first answer's tokens landed in the second's bubble and the second's
  // citations overwrote them — one answer's text under another's sources.
  it("collapses two taps in the same batch into one question", async () => {
    streamController();
    render(<AskPanel {...PROPS} open onOpenChange={() => {}} launcher={false} />);
    const input = screen.getByRole("textbox", { name: "Ask" });
    fireEvent.change(input, { target: { value: "why?" } });

    // Must be synchronous and unawaited: awaiting between clicks lets React
    // flush `busy`, which hides the bug. Two chips or Enter+Send land in one
    // batch on a touch screen, and both used to pass the state guard.
    const send = screen.getByRole("button", { name: /send/i });
    act(() => {
      fireEvent.click(send);
      fireEvent.click(send);
    });

    expect(askQuestion).toHaveBeenCalledTimes(1);
  });

  // REGRESSION: for Devanagari/Tamil/Telugu IMEs, Enter confirms the candidate.
  it("does not submit on the Enter that confirms an IME candidate", async () => {
    askQuestion.mockResolvedValue(undefined);
    render(<AskPanel {...PROPS} open onOpenChange={() => {}} launcher={false} />);
    const input = screen.getByRole("textbox", { name: "Ask" });
    fireEvent.change(input, { target: { value: "क्या" } });

    // Only the composing Enter — submitting anything first would leave the busy
    // guard to block this, and the test would pass with the IME guard removed.
    fireEvent.keyDown(input, { key: "Enter", isComposing: true });
    expect(askQuestion).not.toHaveBeenCalled();

    // The confirming Enter that follows composition does submit.
    fireEvent.keyDown(input, { key: "Enter" });
    expect(askQuestion).toHaveBeenCalledTimes(1);
  });

  it("surfaces a stream error in the answer bubble", async () => {
    askQuestion.mockImplementation(async (_i, _q, _s, cb: AskCallbacks) => {
      cb.onError("The agent is unavailable.");
    });
    render(<AskPanel {...PROPS} open onOpenChange={() => {}} launcher={false} />);
    await userEvent.type(screen.getByRole("textbox", { name: "Ask" }), "why?{Enter}");
    expect(await screen.findByText("The agent is unavailable.")).toBeInTheDocument();
  });

  it("recovers when the request itself throws", async () => {
    askQuestion.mockRejectedValue(new Error("network"));
    render(<AskPanel {...PROPS} open onOpenChange={() => {}} launcher={false} />);
    await userEvent.type(screen.getByRole("textbox", { name: "Ask" }), "why?{Enter}");
    expect(await screen.findByText("Connection failed.")).toBeInTheDocument();
  });

  // REGRESSION: navigating away mid-answer used to leave the read loop running —
  // metered data, a held connection, and tokens generated for nobody.
  it("aborts the stream when it unmounts", async () => {
    const s = streamController();
    const { unmount } = render(<AskPanel {...PROPS} open onOpenChange={() => {}} launcher={false} />);
    await userEvent.type(screen.getByRole("textbox", { name: "Ask" }), "why?{Enter}");
    await s.started;

    const signal = askQuestion.mock.calls[0][4] as AbortSignal;
    expect(signal.aborted).toBe(false);
    unmount();
    await waitFor(() => expect(signal.aborted).toBe(true));
  });
});

describe("AskPanel — the floating panel", () => {
  it("returns a visible ring to the mast Ask action after touch inspection and two Escapes", async () => {
    function RecordAsk() {
      const [open, setOpen] = useState(false);
      return <>
        <div className="record-mast">
          <button id="ask" className="reader-chip" onClick={() => setOpen(true)}><Orb />Ask Prism</button>
        </div>
        <AskPanel {...PROPS} open={open} onOpenChange={setOpen} launcher={false} />
      </>;
    }

    const user = userEvent.setup();
    const stream = streamController();
    render(<RecordAsk />);
    const opener = screen.getByRole("button", { name: "Ask Prism" });
    await user.tab();
    expect(opener).toHaveFocus();
    await user.keyboard("{Enter}why?{Enter}");
    act(() => {
      stream.cb().onToken("Answer [1].");
      stream.cb().onCitations([{ number: 1, article_id: "a", source_name: "Outlet", url: null }]);
      stream.cb().onDone();
    });
    const mark = screen.getByRole("button", { name: /Inspect report 1/ });
    await user.pointer({ target: mark, keys: "[TouchA]" });
    expect(mark).toHaveAttribute("aria-expanded", "true");
    await user.keyboard("{Escape}");
    expect(mark).toHaveFocus();
    expect(mark).toHaveAttribute("aria-expanded", "false");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(opener).toHaveFocus());
    // jsdom leaves the outline shorthand's custom properties unresolved.
    expect(getComputedStyle(opener).outline).toContain("var(--reader-stroke-focus) solid");
  });

  it("closes on Escape and on the scrim", async () => {
    const onOpenChange = vi.fn();
    render(<AskPanel {...PROPS} open onOpenChange={onOpenChange} launcher={false} />);
    await userEvent.keyboard("{Escape}");
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    fireEvent.click(document.querySelector('[aria-hidden="true"]')!);
    expect(onOpenChange).toHaveBeenCalledTimes(2);
  });

  it("lands the caret in the input when opened", () => {
    render(<AskPanel {...PROPS} open onOpenChange={() => {}} launcher={false} />);
    expect(screen.getByRole("textbox", { name: "Ask" })).toHaveFocus();
  });

  it("prints the source count on the launcher", () => {
    render(<AskPanel {...PROPS} />);
    expect(screen.getByRole("button", { name: /ask about this story\s*4 reports/i })).toBeInTheDocument();
  });
});

describe("AskPanel — the answer's anatomy", () => {
  it("renders the table and the honesty line after the prose; the follow-ups take the suggestion row and ask again", async () => {
    const s = streamController();
    render(<AskPanel {...PROPS} open onOpenChange={() => {}} launcher={false} />);
    await userEvent.type(screen.getByRole("textbox", { name: "Ask" }), "how many?{Enter}");
    await s.started;
    act(() => {
      s.cb().onToken("Ninety-eight villages [1].");
      s.cb().onStructure!({ kind: "numbers", columns: ["Figure", "What"], rows: [{ a: "98", b: "villages", n: "[2]" }], gaps: "No report gives the area.", followups: ["Which villages?"] });
      s.cb().onCitations([{ number: 1, article_id: "a", source_name: "The Hindu", url: "https://x" }, { number: 2, article_id: "b", source_name: "TOI", url: "https://y" }]);
      s.cb().onDone();
    });
    expect(await screen.findByRole("table", { name: "numbers" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Figure" })).toBeInTheDocument();
    expect(screen.getByText("No report gives the area.")).toBeInTheDocument();
    // The row's citation uses the same chip and opens the same report.
    await userEvent.click(screen.getByRole("button", { name: /Inspect report 2/ }));
    expect(screen.getByText("Open original")).toHaveAttribute("href", "https://y");
    await act(async () => s.finish());
    // The story's suggestions are gone; the answer's follow-ups sit above the input instead.
    expect(screen.queryByRole("button", { name: "What led to this?" })).toBeNull();
    const row = screen.getByLabelText("Follow-up questions");
    expect(row).toContainElement(screen.getByRole("button", { name: "Which villages?" }));
    askQuestion.mockClear();
    askQuestion.mockResolvedValue(undefined);
    screen.getByRole("button", { name: "Which villages?" }).focus();
    await userEvent.keyboard("{Enter}");
    expect(screen.getByRole("textbox", { name: "Ask" })).toHaveFocus();
    expect(screen.getByRole("textbox", { name: "Ask" })).toHaveValue("Which villages?");
    expect(askQuestion).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    expect(askQuestion).toHaveBeenCalledWith("e1", "Which villages?", null, expect.anything(), expect.anything(), undefined);
  });
});

describe("AskPanel — opened by an entry point", () => {
  it("keeps passage and original text recoverable when suggestions replace a draft", async () => {
    render(<AskPanel {...PROPS} open request={{ prefill: "Passage", via: "selection", nonce: 1 }} />);
    const input = screen.getByRole("textbox", { name: "Ask" });
    expect(screen.getByRole("button", { name: "Send question" })).toBeDisabled();
    await userEvent.type(input, "Why?");
    await userEvent.click(screen.getByRole("button", { name: "What led to this?" }));
    expect(input).toHaveValue("What led to this?");
    expect(screen.getByText("Passage")).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Clear passage" }));
    expect(screen.queryByText("Passage")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Restore previous draft" }));
    expect(input).toHaveValue("Why?");
    expect(input).toHaveFocus();
    expect(askQuestion).not.toHaveBeenCalled();
  });

  it("retains Undo after an interrupted retry and clearing a dismissed passage", async () => {
    const stream = streamController();
    render(<AskPanel {...PROPS} request={{ prefill: "Passage", via: "selection", nonce: 1 }} />);
    const open = () => userEvent.click(screen.getByRole("button", { name: /Ask about this story/ }));
    await open();
    await userEvent.keyboard("Why ४२?");
    await userEvent.click(screen.getByText("What led to this?"));
    await userEvent.keyboard("{Enter}");
    act(() => stream.cb().onError("Connection failed."));
    await userEvent.keyboard("{Enter}{Escape}");
    expect(askQuestion.mock.calls[1][4].aborted).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Clear passage" }));
    await open();
    expect(screen.getByRole("textbox")).toHaveValue("What led to this?");
    await userEvent.click(screen.getByRole("button", { name: "Restore previous draft" }));
    expect(screen.getByRole("textbox")).toHaveValue("Why ४२?");
    expect(askQuestion).toHaveBeenCalledTimes(2);
  });

  it("adds a headline to the existing draft only when picked", async () => {
    const source = { article_id: "one", title: "Matched headline", source_name: "Outlet" };
    render(<AskPanel {...PROPS} open sources={[source, source] as never} />);
    await userEvent.keyboard("Why?");
    expect(screen.queryByText(source.title)).toBeNull();
    await userEvent.click(screen.getByText("Add a report headline"));
    await userEvent.click(await screen.findByRole("button", { name: "Use headline" }));
    expect(screen.getByText("Outlet — Matched headline")).toBeVisible();
    const input = screen.getByRole("textbox", { name: "Ask" });
    expect(input).toHaveValue("Why?");
    expect(input).toHaveFocus();
    expect(askQuestion).not.toHaveBeenCalled();
  });

  it("puts a prefilled question in the input to finish, and does not send it", async () => {
    askQuestion.mockResolvedValue(undefined);
    render(<AskPanel {...PROPS} open onOpenChange={() => {}} launcher={false} request={{ prefill: "About this line: “x” — ", via: "selection", nonce: 2 }} />);
    expect(await screen.findByText(/About this line: “x”/)).toBeInTheDocument();
    expect(askQuestion).not.toHaveBeenCalled();
  });
});

describe("Ask visit and evidence boundaries", () => {
  const sid = "00000000-0000-4000-8000-000000000001";
  const replacement = "00000000-0000-4000-8000-000000000002";
  const field = () => screen.getByRole("textbox", { name: "Ask" });
  function send(text: string) {
    fireEvent.change(field(), { target: { value: text } });
    fireEvent.keyDown(field(), { key: "Enter" });
    return askQuestion.mock.calls.at(-1)![3] as AskCallbacks;
  }
  function identify(userId?: string) {
    if (userId) localStorage.setItem("prism.session.v1", JSON.stringify({ userId, email: "u@example.test" }));
    else localStorage.removeItem("prism.session.v1");
    act(() => { window.dispatchEvent(new Event("prism-session")); });
  }

  it("preserves the passage and edited draft through a limit, replaces the failed turn and respects 500 characters", () => {
    streamController();
    render(<AskPanel {...PROPS} open request={{ via: "selection", nonce: 1, prefill: "line" }} />);
    fireEvent.change(field(), { target: { value: "x".repeat(496) } });
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(askQuestion).not.toHaveBeenCalled();
    const first = send("why?");
    expect(askQuestion.mock.calls[0][1]).toBe("line why?");
    act(() => first.onError("limit", { status: 429, signin_helps: true }));
    expect(field()).toHaveValue("why?");
    expect(screen.getByText("line")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Clear passage" }));
    const second = send("🙂".repeat(500));
    expect(askQuestion.mock.calls[1][1]).toBe("🙂".repeat(500));
    act(() => { first.onToken("late."); second.onToken("First. More"); });
    expect(screen.queryByText("Limit")).toBeNull();
    expect(screen.getByText("First.")).toBeVisible();
    expect(screen.queryByText(/More|late\./)).toBeNull();
    act(() => { second.onCitations([]); second.onDone(); });
    expect(screen.getByText("First. More")).toBeVisible();
    expect(screen.getByText("Related questions")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "What led to this?" }));
    expect(field()).toHaveValue("What led to this?");
    expect(field()).toHaveFocus();
    expect(askQuestion).toHaveBeenCalledTimes(2);
  });

  it("stops following beyond 40px until Latest rejoins the live answer", () => {
    streamController();
    render(<AskPanel {...PROPS} open />);
    const cb = send("why?");
    expect(screen.getByRole("status").querySelector("svg")).toHaveAttribute("width", "64");
    const log = screen.getByRole("region", { name: "Conversation" });
    Object.defineProperties(log, { scrollHeight: { value: 300 }, clientHeight: { value: 100 } });
    log.scrollTop = 160;
    fireEvent.scroll(log);
    expect(screen.queryByText("Latest")).toBeNull();
    log.scrollTop--;
    fireEvent.scroll(log);
    act(() => cb.onToken("One. Two"));
    expect(log.scrollTop).toBe(159);
    fireEvent.click(screen.getByRole("button", { name: "Latest" }));
    expect(log).toHaveFocus();
    expect(log.scrollTop).toBe(300);
    expect(screen.queryByText("Latest")).toBeNull();
  });

  it("stops without submitting again when the same control becomes Send", async () => {
    streamController();
    render(<AskPanel {...PROPS} open />);
    const stopped = send("pause here");
    await userEvent.click(screen.getByRole("button", { name: "Stop answer" }));
    expect(askQuestion).toHaveBeenCalledOnce();
    expect(askQuestion.mock.calls[0][4].aborted).toBe(true);
    expect(field()).toHaveValue("pause here");
    act(() => { stopped.onSession!(sid); stopped.onToken("Late answer."); stopped.onDone(); });
    expect(screen.queryByText("Late answer.")).toBeNull();
    send("new");
    expect(askQuestion.mock.calls[1][2]).toBeNull();
  });

  it("aborts a working fragment on Back and does not replay it on Forward", async () => {
    function LinkedRecord() {
      const [open, show] = useState(true);
      const arrive = useCallback(() => show(true), []);
      return <AskContext.Provider value={arrive}>
        <AskPanel {...PROPS} open={open} onOpenChange={show} launcher={false} />
      </AskContext.Provider>;
    }
    const path = location.href;
    const state = history.state;
    history.replaceState({ keep: true }, "", "/story/e1#ask");
    try {
      streamController();
      render(<LinkedRecord />);
      const first = send("Why?");
      history.replaceState(history.state, "", "#history");
      fireEvent.popState(window);
      expect(askQuestion.mock.calls[0][4].aborted).toBe(true);
      expect(screen.queryByRole("dialog")).toBeNull();
      act(() => first.onToken("Late. More"));
      history.replaceState(history.state, "", "#ask");
      fireEvent.popState(window);
      fireEvent(window, new Event("hashchange"));
      expect(field()).toHaveFocus();
      expect(field()).toHaveValue("Why?");
      expect(screen.queryByText(/Late/)).toBeNull();
      expect(askQuestion).toHaveBeenCalledOnce();
      expect(history.state).toEqual({ keep: true });
    } finally {
      history.replaceState(state, "", path);
    }
  });

  it("keeps the same anonymous conversation on sign-in and accepts only a current replacement session", () => {
    const path = location.pathname;
    history.replaceState({}, "", "/story/e1");
    try {
      streamController();
      render(<AskPanel {...PROPS} open />);
      const first = send("one");
      act(() => { first.onSession!(sid); first.onToken("Earlier."); first.onDone(); });
      identify("a");
      const current = send("two");
      expect(askQuestion.mock.calls[1][2]).toBe(sid);
      act(() => {
        current.onSession!(replacement);
        first.onSession!(sid);
        current.onToken("Later.");
        current.onDone();
      });
      expect(screen.getByText("Earlier.")).toBeVisible();
      expect(screen.getByText("Later.")).toBeVisible();
      send("three");
      expect(askQuestion.mock.calls[2][2]).toBe(replacement);
    } finally {
      identify();
      history.replaceState({}, "", path);
    }
  });

  it.each(["signout", "account", "event"])("discards old turns, passage, stream and ID after %s", boundary => {
    identify("a");
    try {
      streamController();
      const request = { via: "entity" as const, nonce: 1, prefill: "entity context" };
      const { rerender } = render(<AskPanel {...PROPS} open request={request} />);
      fireEvent.change(field(), { target: { value: "private draft" } });
      fireEvent.click(screen.getByText("What led to this?"));
      expect(screen.getByLabelText("Restore previous draft")).toBeVisible();
      const previous = send("draft");
      act(() => previous.onSession!(sid));
      if (boundary === "event") rerender(<AskPanel {...PROPS} eventId="e2" open request={request} />);
      else identify(boundary === "account" ? "b" : undefined);
      expect(askQuestion.mock.calls[0][4].aborted).toBe(true);
      expect(field()).toHaveValue("");
      expect(screen.queryByText(/entity context/)).toBeNull();
      expect(screen.queryByLabelText("Restore previous draft")).toBeNull();
      const current = send("new");
      act(() => {
        previous.onToken("Retired.");
        previous.onSession!(sid);
        previous.onError("old error");
        previous.onDone();
        current.onToken("Current.");
        current.onDone();
      });
      expect(screen.queryByText(/Retired|old error/)).toBeNull();
      send("next");
      expect(askQuestion.mock.calls.slice(1).map(args => args[2])).toEqual([null, null]);
    } finally { identify(); }
  });

  it("binds aliases, headlines and direct links to each turn across suggestion changes", async () => {
    streamController();
    const sources = [{ article_id: "exact", source_name: "Outlet", title: "Matched headline" }] as never;
    const { rerender } = render(<AskPanel {...PROPS} open sources={sources} />);
    const a = send("one");
    act(() => {
      a.onToken("First [3].");
      a.onCitations([{ article_id: "exact", number: 1, numbers: [1, 3], source_name: "Outlet", url: "https://example.test/a" }]);
      a.onDone();
    });
    rerender(<AskPanel {...PROPS} open suggestedQuestions={["new"]} sources={sources} />);
    const b = send("two");
    act(() => {
      b.onToken("Second [3]. Unresolved [9].");
      b.onCitations([{ article_id: "other", number: 3, source_name: "Outlet", url: "javascript:void(0)" }]);
      b.onDone();
    });
    const marks = screen.getAllByRole("button", { name: /Inspect report/ });
    expect(marks).toHaveLength(2);
    await userEvent.click(marks[0]);
    expect(screen.getByRole("region", { name: "Original report 3" })).toHaveTextContent("Matched headline");
    expect(screen.getByText("Open original")).toHaveAttribute("href", "https://example.test/a");
    await userEvent.click(marks[1]);
    expect(screen.getByRole("region", { name: "Original report 3" })).not.toHaveTextContent("Matched headline");
    expect(screen.getByText("Original link unavailable")).toBeVisible();
  });
});
