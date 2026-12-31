import { createRef } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AskBar, Composer } from "@/components/AskBar";
import { AskContext } from "@/components/AskContext";
import { SelectionAsk } from "@/components/SelectionAsk";
import { Said } from "@/components/Said";
import { EntityMark } from "@/components/EntityText";

/**
 * The four ways into Ask besides the sheet itself. Each hands the panel a
 * question (AskContext) and says where it came from; none renders where no
 * panel is mounted, so the landing and the explainer stay as they were.
 */
const claim = { article_id: "a1", speaker: "Priya Rao", quote_text: "The bridge was inspected in March.", source_name: "The Hindu", url: "https://h/x", published_at: null } as never;
const speakers = [{ speaker: "Priya Rao", role: "engineer", claims: [claim] }] as never;
const entity = { name: "Priya Rao", kind: "person", role: null } as never;

describe("Ask entry points", () => {
  it("keeps an editable single line and never submits a composing Enter", () => {
    const submit = vi.fn();
    const change = vi.fn();
    render(<Composer inline draft={{ text: "क्यों", via: "bar" }} change={change}
      input={createRef()} busy={false} submit={submit} />);
    const input = screen.getByRole("textbox", { name: "Ask about this story" });
    fireEvent.keyDown(input, { key: "Enter", isComposing: true });
    expect(submit).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(submit).toHaveBeenCalledOnce();
  });

  it("keeps the floating field focused through a press, activating only on click", async () => {
    const submit = vi.fn();
    const change = vi.fn();
    const user = userEvent.setup();
    render(<Composer inline draft={{ text: "why?", passage: "context", via: "selection" }}
      input={createRef()} busy={false} submit={submit} change={change} />);
    const input = screen.getByRole("textbox");
    input.focus();
    for (const name of ["Clear passage", "Ask"]) {
      await user.pointer({ target: screen.getByRole("button", { name }), keys: "[MouseLeft>]" });
      expect(input).toHaveFocus();
      expect(submit).not.toHaveBeenCalled();
      await user.pointer("[/MouseLeft]");
      expect(input).toHaveFocus();
    }
    expect(change).toHaveBeenCalledExactlyOnceWith({ text: "why?", via: "foot" });
    expect(submit).toHaveBeenCalledOnce();
  });

  // The design (v2 · AskBar) prints the story's questions under the bar at
  // the foot of the record; one tap sends it, marked as a chip.
  it("the bar offers the story's suggested questions and sends one as a chip", async () => {
    const open = vi.fn();
    render(<AskContext.Provider value={open}><AskBar suggestions={["Why now?"]} sourceCount={3} /></AskContext.Provider>);
    await userEvent.click(screen.getByRole("button", { name: "Why now?" }));
    expect(open).toHaveBeenCalledWith({ prefill: "Why now?", submit: true, via: "chip" });
  });

  it("opens the conversation from the footer without sending", async () => {
    const open = vi.fn();
    render(<AskContext.Provider value={open}><AskBar suggestions={[]} sourceCount={3} /></AskContext.Provider>);
    await userEvent.click(screen.getByRole("button", { name: "Open conversation" }));
    expect(open).toHaveBeenCalledWith({ via: "bar" });
  });

  it("a quote card offers to ask about the quote, with the quote and speaker in the question", async () => {
    const open = vi.fn();
    render(<AskContext.Provider value={open}><Said claims={speakers} sourceIndex={new Map([["a1", 1]])} /></AskContext.Provider>);
    await userEvent.click(screen.getByRole("button", { name: "Ask about this quote" }));
    const q = open.mock.calls[0][0];
    expect(q.via).toBe("quote");
    expect(q.prefill).toContain("The bridge was inspected in March.");
    expect(q.prefill).toContain("Priya Rao");
    expect(q.submit).toBeUndefined();
  });

  it("reported words go into the question without quotation marks, as the article's report", async () => {
    const open = vi.fn();
    const reported = [{ speaker: "Priya Rao", role: "engineer", claims: [{ ...(claim as object), speech: "reported" }] }] as never;
    render(<AskContext.Provider value={open}><Said claims={reported} sourceIndex={new Map([["a1", 1]])} /></AskContext.Provider>);
    await userEvent.click(screen.getByRole("button", { name: "Ask about this" }));
    const q = open.mock.calls[0][0];
    expect(q.prefill).toContain("what the report says The bridge was inspected in March.");
    expect(q.prefill).not.toMatch(/[“”]/);
  });

  it("an entity card counts the speaker's quotes and reported words apart", async () => {
    const said = [{ speaker: "Priya Rao", role: null, claims: [claim, { ...(claim as object), speech: "reported" }] }] as never;
    render(<p><EntityMark label="Priya Rao" entity={entity} claims={said} /></p>);
    await userEvent.click(screen.getByText("Priya Rao"));
    expect(await screen.findByText(/1 quote · 1 reported on this story/)).toBeInTheDocument();
  });

  it("an entity card offers to ask about the entity on this story", async () => {
    const open = vi.fn();
    render(<AskContext.Provider value={open}><p><EntityMark label="Priya Rao" entity={entity} /></p></AskContext.Provider>);
    await userEvent.click(screen.getByText("Priya Rao"));
    await userEvent.click(await screen.findByRole("button", { name: /Ask about Priya Rao on this story/ }));
    expect(open).toHaveBeenCalledWith({ prefill: "What do the reports say about Priya Rao on this story?", via: "entity" });
  });

  it("without a panel mounted, none of the entry points render", () => {
    render(<><AskBar suggestions={[]} sourceCount={1} /><Said claims={speakers} sourceIndex={new Map([["a1", 1]])} /><SelectionAsk /></>);
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button", { name: "Ask about this quote" })).toBeNull();
  });

  it("selecting a line of the brief offers to ask about it, quoted into the question", async () => {
    const open = vi.fn();
    render(
      <AskContext.Provider value={open}>
        <p data-askable>The bridge was inspected in March and cleared for traffic.</p>
        <p>Chrome text that is not part of the record at all.</p>
        <SelectionAsk />
      </AskContext.Provider>,
    );
    // jsdom has no layout: give ranges a rectangle so the chip can be placed.
    Range.prototype.getBoundingClientRect = () => ({ left: 100, top: 200, width: 120, height: 20, right: 220, bottom: 220, x: 100, y: 200, toJSON: () => ({}) });
    const select = (el: Element) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const sel = document.getSelection()!;
      sel.removeAllRanges();
      sel.addRange(range);
      act(() => { document.dispatchEvent(new Event("selectionchange")); });
    };
    // Outside the record: nothing.
    select(screen.getByText(/Chrome text/));
    await act(async () => { await new Promise((r) => requestAnimationFrame(() => r(null))); });
    expect(screen.queryByRole("button", { name: /Ask about this/ })).toBeNull();
    // Inside it: the chip, and the line goes into the question.
    select(screen.getByText(/The bridge/));
    await act(async () => { await new Promise((r) => requestAnimationFrame(() => r(null))); });
    fireEvent.click(await screen.findByRole("button", { name: /Ask about this/ }));
    expect(open).toHaveBeenCalledWith({ prefill: "About this line: “The bridge was inspected in March and cleared for traffic.” — ", via: "selection" });
  });
});
