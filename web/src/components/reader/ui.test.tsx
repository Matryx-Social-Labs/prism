import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createRef, useState } from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ReaderSheet } from "../story/Sheet";
import { ReaderSkeleton } from "../Skeletons";
import { TextField } from "../ui";
import { ActionMenu, HintButton, ReaderButton, ReaderToggle, SourceLink, SplitActions } from "./Actions";
import { ReaderCalendar } from "./Calendar";
import { ReaderCombobox, ReaderFilters, SingleChoice } from "./Choices";
import { ConfirmRemoval, ReaderFeedback, ReaderNotice } from "./Feedback";
import { Waveform } from "./Waveform";

const button = (name: string) => screen.getByRole("button", { name });
const options = Array.from({ length: 6 }, (_, i) => ({ value: String(i), label: `Option ${i}` }));

it("keeps the action focused while pending and submits only an enabled attempt", async () => {
  const user = userEvent.setup();
  const action = vi.fn();
  const view = (state: "pending" | "retry", disabled = false) =>
    <ReaderButton label="Continue" state={state} pendingLabel="Updating" onClick={action} disabled={disabled} />;
  const { rerender } = render(view("pending"));
  await user.tab();
  const control = button("Updating");
  expect(control).toHaveAttribute("aria-busy", "true");
  await user.keyboard("{Enter} ");
  expect(action).not.toHaveBeenCalled();
  rerender(view("retry"));
  expect(button("Retry")).toHaveFocus();
  await user.keyboard("{Enter}");
  rerender(view("retry", true));
  await user.click(control);
  expect(action).toHaveBeenCalledOnce();
});

it.each(["follow", "save", "remove"] as const)("waits for confirmed %s state before offering reversal", (action) => {
  const change = vi.fn();
  const { rerender } = render(<ReaderToggle action={action} selected={false} onChange={change} />);
  const target = screen.getByRole("button");
  fireEvent.click(target);
  expect(change).toHaveBeenCalledWith(true);
  expect(target).toHaveAccessibleName(new RegExp(`^${action}$`, "i"));
  rerender(<ReaderToggle action={action} selected onChange={change} />);
  expect(target).toHaveAccessibleName({ follow: "Following", save: "Saved", remove: "Undo" }[action]);
  fireEvent.click(target);
  expect(change).toHaveBeenLastCalledWith(false);
});

it("separates source destinations, hidden actions, tooltips and menu keyboard commands", async () => {
  const user = userEvent.setup();
  const choose = vi.fn();
  render(<>
    <SourceLink href="/article">Publisher</SourceLink>
    <SplitActions saved={false} onSave={choose} onShare={choose} />
    <HintButton icon="quote" label="Credit" />
    <ActionMenu icon="share" label="Send" items={[
      { label: "Copy link", icon: "citation", onSelect: choose },
      { label: "Original", icon: "open-original", href: "/article" },
    ]} />
  </>);
  expect(screen.getByRole("link")).toHaveAttribute("href", "/article");
  expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
  await user.click(button("More"));
  await user.click(button("Save"));
  await user.keyboard("{Escape}");
  expect(button("More")).toHaveFocus();
  await user.tab();
  expect(screen.getByRole("tooltip")).toBeVisible();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("tooltip")).toBeNull();
  await user.tab();
  await user.keyboard("{ArrowUp}");
  const original = screen.getByRole("menuitem", { name: "Original" });
  expect(original).toHaveFocus();
  await user.keyboard("{Home}{End}{ArrowDown}");
  expect(screen.getByRole("menuitem", { name: "Copy link" })).toHaveFocus();
  await user.keyboard("{Escape}");
  expect(button("Send")).toHaveFocus();
  await user.keyboard("{Enter}{Enter}");
  expect(choose).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole("menu")).toBeNull();
});

it("converts popup edge corrections to zoomed local lengths", () => {
  render(<ActionMenu icon="more" label="More" items={[{ label: "Open", icon: "report", href: "/article" }]} />);
  fireEvent.click(button("More"));
  const menu = screen.getByRole("menu");
  Object.defineProperty(menu, "currentCSSZoom", { value: 2 });
  vi.spyOn(menu, "getBoundingClientRect").mockReturnValue(new DOMRect(window.innerWidth - 100, 0, 300, 120));
  fireEvent.resize(window);
  expect(menu.style.marginInlineStart).toBe("-104px");
  menu.style.direction = "rtl";
  fireEvent.resize(window);
  expect(menu.style.marginInlineStart).toBe("104px");
});

it.each([true, false])("limits and cancels suggestions, commits with focus retained (chip=%s)", async (chip) => {
  const user = userEvent.setup();
  function Search() {
    const [value, set] = useState("");
    return <ReaderCombobox label="Search" options={options} value={value} chip={chip} emptyLabel="Empty" onChange={set} />;
  }
  render(<Search />);
  const input = screen.getByRole("combobox");
  await user.click(input);
  expect(screen.getAllByRole("option")).toHaveLength(4);
  await user.keyboard("{ArrowUp}");
  expect(input).toHaveAttribute("aria-activedescendant", screen.getAllByRole("option")[3].id);
  await user.keyboard("{Escape}");
  expect(input).toHaveValue("");
  await user.keyboard("6");
  expect(screen.getByRole("status")).toHaveTextContent("Empty");
  await user.keyboard("{Backspace}5{ArrowDown}{Enter}");
  expect(input).toHaveFocus();
  expect(input).toHaveAttribute("aria-expanded", "false");
  if (chip) await user.click(button("Clear Option 5"));
  expect(input).toHaveValue(chip ? "" : "Option 5");
});

it("retains native selection, validity and time semantics", async () => {
  const user = userEvent.setup();
  const select = vi.fn(), seek = vi.fn();
  function Email() {
    const [value, set] = useState("");
    return <TextField label="Email" type="email" required value={value} onChange={set} validationMessage="Incomplete" />;
  }
  render(<>
    <Email />
    <SingleChoice label="Order" value="0" options={options} segmented onChange={select} />
    <Waveform label="Seek" levels={[]} value={1} max={2} time="1s" onChange={seek} />
  </>);
  const input = screen.getByLabelText("Email");
  await user.type(input, "a");
  expect(input).not.toHaveAttribute("aria-invalid");
  await user.tab();
  expect(input).toHaveAccessibleDescription("Incomplete");
  await user.keyboard("{ArrowRight}");
  expect(select).toHaveBeenCalledWith("1");
  await user.type(input, "@b.co");
  expect(screen.queryByRole("alert")).toBeNull();
  const slider = screen.getByRole("slider");
  expect(slider).toHaveAttribute("aria-valuetext", "1s");
  fireEvent.change(slider, { target: { value: "2" } });
  expect(seek).toHaveBeenCalledWith(2);
});

it("moves by day or week without committing unavailable dates", async () => {
  const user = userEvent.setup(), change = vi.fn();
  const days = Array.from({ length: 9 }, (_, i) => ({ day: i + 1, label: String(i), date: String(i), available: i !== 1 }));
  render(<div data-reader="">
    <style>{readFileSync(join(__dirname, "../../app/reader-controls.css"), "utf8")}</style>
    <ReaderCalendar label="Archive" weekdays={[]} days={days} offset={0} value="0" onChange={change} />
  </div>);
  await user.tab();
  expect(button("0")).toHaveFocus();
  await user.keyboard("{ArrowRight}{ArrowLeft}");
  expect(button("0")).toHaveFocus();
  expect(button("0")).toHaveAttribute("aria-pressed", "true");
  // The inset outline must use the contrasting paper token on the action fill.
  expect(getComputedStyle(button("0")).outlineColor).toBe("var(--reader-raised)");
  await user.keyboard("{ArrowRight}{Enter}");
  expect(button("1")).toHaveFocus();
  expect(change).not.toHaveBeenCalled();
  await user.keyboard("{ArrowDown}{Enter}");
  expect(change).toHaveBeenCalledWith("8");
});

it("keeps a persistent live slot and leaves undo and dismissal outside the announcement", () => {
  const undo = vi.fn(), dismiss = vi.fn();
  const { rerender } = render(<ReaderNotice />);
  const slot = screen.getByRole("status");
  rerender(<ReaderNotice message="Removed" undo={{ onClick: undo }} onDismiss={dismiss} />);
  expect(screen.getByRole("status")).toBe(slot);
  expect(slot.textContent).toBe("Removed");
  fireEvent.click(button("Undo"));
  fireEvent.click(button("Dismiss"));
  expect(undo).toHaveBeenCalledOnce();
  expect(dismiss).toHaveBeenCalledOnce();
  rerender(<ReaderSkeleton label="Loading" rows={3} />);
  expect(screen.getByRole("status")).toHaveAccessibleName("Loading");
  rerender(<ReaderFeedback kind="error" message="Failed" action={{ label: "Retry", onClick: undo }} />);
  expect(screen.getByRole("alert")).toHaveTextContent("Failed");
  expect(button("Retry")).toBeEnabled();
});

describe("reader sheets", () => {
  // jsdom lacks the modal API. Exercise browser focus traversal separately.
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    HTMLDialogElement.prototype.close = function () { this.open = false; };
  });
  afterAll(() => {
    Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
    Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  });

  it.each(["Save", "Share"])("returns from a %s sheet to More only when a sheet opened", async (action) => {
    const user = userEvent.setup();
    function Group() {
      const [open, setOpen] = useState(false);
      const [launch, setLaunch] = useState(false);
      function activate() {
        if (launch) setOpen(true);
        else setLaunch(true);
      }
      return <>
        <SplitActions saved={false} onSave={activate} onShare={activate} />
        <button>Next</button>
        {open && <ReaderSheet title="Details" onClose={() => setOpen(false)}>Details</ReaderSheet>}
      </>;
    }
    render(<Group />);
    await user.tab();
    await user.keyboard("{Enter}");
    if (action === "Share") await user.keyboard("{Tab}{Tab}");
    await user.keyboard("{Enter}");
    expect(button(action)).toHaveFocus();
    expect(button("More")).toHaveAttribute("aria-expanded", "true");
    await user.keyboard("{Enter}");
    // Simulate the browser's initial modal focus in jsdom.
    act(() => button("Close").focus());
    await user.click(button("Close"));
    expect(button("More")).toHaveFocus();
    expect(button("More")).toHaveAttribute("aria-expanded", "false");
    await user.tab();
    expect(button("Next")).toHaveFocus();
  });

  it("cancels a staged filter without mutating the committed count and supports Reset then Apply", () => {
    const apply = vi.fn();
    render(<ReaderFilters label="Filters" options={options} value={["0"]} onApply={apply} />);
    const trigger = button("Filters (1)");
    fireEvent.click(trigger);
    fireEvent.click(screen.getAllByRole("checkbox")[1]);
    fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
    expect(trigger).toHaveFocus();
    expect(apply).not.toHaveBeenCalled();
    fireEvent.click(trigger);
    expect(screen.getAllByRole("checkbox")[1]).not.toBeChecked();
    fireEvent.click(button("Reset"));
    fireEvent.click(button("Apply"));
    expect(apply).toHaveBeenCalledWith([]);
  });

  it("honours initial focus and restores a stable fallback when the opener disappears", () => {
    const opener = createRef<HTMLButtonElement>(), fallback = createRef<HTMLButtonElement>(), field = createRef<HTMLInputElement>();
    const view = (open: boolean, showTrigger: boolean) => <>
      <button ref={fallback}>Return</button>
      {showTrigger && <button ref={opener}>Open</button>}
      {open && <ReaderSheet title="Details" onClose={vi.fn()} initialFocus={field} returnTo={opener} fallback={fallback}>
        <input ref={field} aria-label="Find" />
      </ReaderSheet>}
    </>;
    const { rerender } = render(view(false, true));
    button("Open").focus();
    rerender(view(true, true));
    expect(screen.getByRole("textbox")).toHaveFocus();
    rerender(view(true, false));
    rerender(view(false, false));
    expect(button("Return")).toHaveFocus();
  });

  it("lists affected titles before committing and never treats dismissal as confirmation", () => {
    const confirm = vi.fn(), close = vi.fn();
    render(<ConfirmRemoval title="Clear" titles={["A", "B"]} onConfirm={confirm} onClose={close} returnTo={createRef()} />);
    const dialog = screen.getByRole("dialog", { name: "Clear (2)" });
    expect(within(dialog).getAllByRole("listitem")).toHaveLength(2);
    fireEvent.click(button("Cancel"));
    expect(close).toHaveBeenCalledOnce();
    expect(confirm).not.toHaveBeenCalled();
    fireEvent.click(button("Remove"));
    expect(confirm).toHaveBeenCalledOnce();
  });
});
