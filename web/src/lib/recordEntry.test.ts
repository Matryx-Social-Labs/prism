import { afterEach, expect, it, vi } from "vitest";
import { watchRecordEntry } from "./recordEntry";

afterEach(() => {
  history.replaceState(null, "", "/");
  document.querySelector("main")?.remove();
  Reflect.deleteProperty(document.documentElement, "animate");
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
  const animate = vi.fn(() => {
    let cancel: () => void;
    const finished = new Promise<void>((_, reject) => {
      cancel = () => reject(new DOMException("Canceled", "AbortError"));
    });
    return { finished, cancel: vi.fn(cancel!) };
  });
  Object.defineProperty(document.documentElement, "animate", { configurable: true, value: animate });
  const watcher = watchRecordEntry();
  return { tap, animate, watcher };
}

it("leaves the feed interactive while waiting and fades the composed page once at commit", () => {
  vi.useFakeTimers();
  const { tap, animate, watcher } = setup();
  try {
    tap();
    vi.advanceTimersByTime(1200);
    expect(animate).not.toHaveBeenCalled();
    watcher.commit("/story/id");
    expect(animate).toHaveBeenCalledExactlyOnceWith([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
    window.dispatchEvent(new Event("popstate"));
    expect(animate.mock.results[0].value.cancel).toHaveBeenCalledOnce();
    watcher.commit("/story/id");
    expect(animate).toHaveBeenCalledOnce();
  } finally { watcher.dispose(); }
});

it("does not animate keyboard, modified, reduced-motion or interrupted entries", () => {
  const { tap, animate, watcher } = setup();
  try {
    for (const options of [{ detail: 0 }, { metaKey: true }, { button: 1 }]) {
      tap(options);
      watcher.commit("/story/id");
    }
    for (const type of ["popstate", "pagehide", "keydown", "pointerdown"]) {
      tap();
      window.dispatchEvent(new Event(type));
      watcher.commit("/story/id");
    }
    tap();
    watcher.commit("/trending");
    watcher.commit("/story/id");
    expect(animate).not.toHaveBeenCalled();
  } finally { watcher.dispose(); }

  vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList);
  const reduced = watchRecordEntry();
  try {
    tap();
    reduced.commit("/story/id");
    expect(animate).not.toHaveBeenCalled();
  } finally { reduced.dispose(); }
});
