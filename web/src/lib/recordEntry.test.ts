import { afterEach, expect, it, vi } from "vitest";
import { watchRecordEntry } from "./recordEntry";

afterEach(() => {
  history.replaceState(null, "", "/");
  document.querySelector("main")?.remove();
  vi.useRealTimers();
});

function setup() {
  history.replaceState(null, "", "/feed");
  const main = document.createElement("main");
  const a = document.createElement("a");
  a.href = "/story/id";
  a.onclick = event => event.preventDefault();
  main.append(a);
  document.body.append(main);
  const tap = (options: MouseEventInit = {}) =>
    a.dispatchEvent(new MouseEvent("click", { detail: 1, bubbles: true, cancelable: true, ...options }));
  const skip = vi.fn();
  const start = vi.fn((update: () => Promise<void>) => ({ skipTransition: skip, finished: update() }));
  Object.defineProperty(document, "startViewTransition", { configurable: true, value: start });
  const watcher = watchRecordEntry();
  return { tap, start, skip, watcher, dispose() {
    watcher.dispose();
    Reflect.deleteProperty(document, "startViewTransition");
  } };
}

it("composes a single root transition for pointer entry and releases on commit", async () => {
  const { tap, start, skip, watcher, dispose } = setup();
  try {
    tap({ detail: 0 });
    tap({ metaKey: true });
    tap({ button: 1 });
    expect(start).not.toHaveBeenCalled();
    tap();
    expect(start).toHaveBeenCalledOnce();
    expect(document.documentElement).toHaveAttribute("data-open-record");
    watcher.commit("/story/id");
    await start.mock.results[0].value.finished;
    expect(document.documentElement).not.toHaveAttribute("data-open-record");
    expect(skip).not.toHaveBeenCalled();
  } finally { dispose(); }
});

it("releases interrupted transitions without replaying them", () => {
  vi.useFakeTimers();
  const { tap, skip, watcher, dispose } = setup();
  try {
    tap();
    window.dispatchEvent(new Event("popstate"));
    watcher.commit("/story/id");
    expect(skip).toHaveBeenCalledOnce();
    tap();
    vi.advanceTimersByTime(400);
    expect(skip).toHaveBeenCalledTimes(2);
    expect(document.documentElement).not.toHaveAttribute("data-open-record");
  } finally { dispose(); }
});
