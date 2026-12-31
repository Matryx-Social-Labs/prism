import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render, renderHook, screen } from "@testing-library/react";
import { notePath } from "@/lib/nav";
import { useScrollRestore } from "@/lib/useScrollRestore";
import { resizeObservers } from "../../vitest.setup";

const KEY = "test:scrollY";

// Restoring is for a history back/forward only (lib/nav arrivedByTraversal); a
// client-side one arrives as popstate. Every restore case starts with one.
function back() {
  window.dispatchEvent(new PopStateEvent("popstate"));
}
// The reader leaves the page (NavMemory notes the new path), which ends a traversal.
function leave() {
  window.history.pushState(null, "", "/elsewhere");
  notePath("/elsewhere");
  window.history.replaceState(null, "", "/");
}
// The traversal flag is module state: never let one test's leak into the next.
afterEach(leave);

function scrollTo(y: number) {
  window.scrollTo(0, y);
}
// The saver is rAF-throttled; flush it.
async function flushSave() {
  await act(async () => {
    await new Promise((r) => requestAnimationFrame(() => r(null)));
  });
}
function growDocument() {
  act(() => {
    for (const o of resizeObservers) {
      if (!o.disconnected) o.cb([], {} as ResizeObserver);
    }
  });
}

describe("useScrollRestore — saving", () => {
  it("persists the reader's position as they scroll", async () => {
    renderHook(() => useScrollRestore(KEY, true));
    scrollTo(640);
    await flushSave();
    expect(sessionStorage.getItem(KEY)).toBe("640");
  });

  it("never persists 0 — the router scrolls the still-mounted list to top on nav away", async () => {
    // Nothing saved, so the restore never arms and `restoring` stays false —
    // otherwise the restore guard blocks the write and this passes without ever
    // exercising the `> 0` check it claims to cover.
    renderHook(() => useScrollRestore(KEY, true));
    scrollTo(640);
    await flushSave();
    expect(sessionStorage.getItem(KEY)).toBe("640");

    scrollTo(0); // tapping into a story yanks the still-mounted list to top
    await flushSave();
    expect(sessionStorage.getItem(KEY)).toBe("640");
  });

  // The `> 0` guard rejects the router's spurious zero, but an intentional
  // scroll back to top is also zero. Ignoring it stranded the reader at a stale
  // offset when they returned. Dwell tells them apart.
  it("forgets the saved offset when the reader scrolls back to top and stays", async () => {
    vi.useFakeTimers();
    try {
      renderHook(() => useScrollRestore(KEY, true));
      scrollTo(640);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(20);
      });
      expect(sessionStorage.getItem(KEY)).toBe("640");

      scrollTo(0);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(300);
      });
      expect(sessionStorage.getItem(KEY)).toBeNull(); // "640" => stale offset survives
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps the offset when the router yanks the list to top on nav away", async () => {
    vi.useFakeTimers();
    try {
      const { unmount } = renderHook(() => useScrollRestore(KEY, true));
      scrollTo(640);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(20);
      });

      scrollTo(0); // router resets the still-mounted list
      unmount(); // ...and immediately tears it down — no dwell at 0
      await act(async () => {
        await vi.advanceTimersByTimeAsync(300);
      });
      expect(sessionStorage.getItem(KEY)).toBe("640");
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not let a mid-restore clamped position overwrite the target", async () => {
    sessionStorage.setItem(KEY, "900");
    back();
    renderHook(() => useScrollRestore(KEY, true));
    // Restore is in flight; a short page clamps scrollTo to 300.
    scrollTo(300);
    await flushSave();
    expect(sessionStorage.getItem(KEY)).toBe("900");
  });
});

describe("useScrollRestore — restoring", () => {
  it("does nothing until the list's data is ready", () => {
    sessionStorage.setItem(KEY, "500");
    back();
    renderHook(() => useScrollRestore(KEY, false));
    expect(window.scrollY).toBe(0);
  });

  it("restores once the data arrives", () => {
    sessionStorage.setItem(KEY, "500");
    back();
    const { rerender } = renderHook(({ ready }) => useScrollRestore(KEY, ready), {
      initialProps: { ready: false },
    });
    rerender({ ready: true });
    expect(window.scrollY).toBe(500);
  });

  it("re-asserts as late-loading images grow the document", () => {
    sessionStorage.setItem(KEY, "1200");
    back();
    renderHook(() => useScrollRestore(KEY, true));
    // Page was still short, so the browser clamped the restore.
    act(() => {
      Object.defineProperty(window, "scrollY", { value: 800, writable: true, configurable: true });
    });
    growDocument();
    expect(window.scrollY).toBe(1200);
  });

  it("stops fighting the reader the moment they scroll themselves", () => {
    sessionStorage.setItem(KEY, "1200");
    back();
    renderHook(() => useScrollRestore(KEY, true));
    act(() => {
      window.dispatchEvent(new Event("touchstart"));
    });
    act(() => {
      Object.defineProperty(window, "scrollY", { value: 300, writable: true, configurable: true });
    });
    growDocument(); // would re-assert 1200 if we were still armed
    expect(window.scrollY).toBe(300);
  });

  // teardown() clears `restoring`. Without that, the flag stays true forever
  // after the first restore, the save guard drops every later scroll, and the
  // NEXT return-nav restores a stale offset — the exact failure this hook exists
  // to prevent.
  it("resumes saving once the reader takes over", async () => {
    sessionStorage.setItem(KEY, "1200");
    back();
    renderHook(() => useScrollRestore(KEY, true));
    expect(window.scrollY).toBe(1200);

    act(() => {
      window.dispatchEvent(new Event("touchstart"));
    });
    scrollTo(300);
    await flushSave();
    expect(sessionStorage.getItem(KEY)).toBe("300");
  });
});

describe("useScrollRestore — regressions", () => {
  // The re-arm exists for StrictMode's double-mount, but `ready` also flips
  // true->false when the reader changes a filter. Re-arming there yanked the
  // newly filtered list back to the previous list's offset.
  it("does not re-restore when a filter change resets the list", () => {
    sessionStorage.setItem(KEY, "700");
    back();
    const { rerender } = renderHook(({ ready }) => useScrollRestore(KEY, ready), {
      initialProps: { ready: true },
    });
    expect(window.scrollY).toBe(700);

    act(() => {
      Object.defineProperty(window, "scrollY", { value: 0, writable: true, configurable: true });
    });
    rerender({ ready: false }); // setStories(null) — new filter is loading
    rerender({ ready: true }); // filtered results arrive

    expect(window.scrollY).toBe(0); // 700 here means the stale-offset bug is back
  });

  // Next keeps the component mounted when only a dynamic segment changes, so
  // /sector/a -> /sector/b reuses these refs. Latching on the instance instead
  // of the key meant sector B never restored its own offset.
  it("re-arms when the key changes, as on /sector/a -> /sector/b", () => {
    sessionStorage.setItem("sector:a:scrollY", "400");
    sessionStorage.setItem("sector:b:scrollY", "900");
    back();
    const { rerender } = renderHook(({ k }) => useScrollRestore(k, true), {
      initialProps: { k: "sector:a:scrollY" },
    });
    expect(window.scrollY).toBe(400);

    // Settle sector A first — the reader touching the page is what makes this
    // bite. While unsettled the teardown's re-arm masks it, so a test that
    // switches keys immediately passes with or without the key latch.
    act(() => {
      window.dispatchEvent(new Event("touchstart"));
    });

    back(); // the reader goes back to sector B
    rerender({ k: "sector:b:scrollY" });
    expect(window.scrollY).toBe(900); // 400 => the key latch is back
  });

  it("does not restore a key that has nothing saved", () => {
    sessionStorage.setItem("sector:a:scrollY", "400");
    back();
    const { rerender } = renderHook(({ k }) => useScrollRestore(k, true), {
      initialProps: { k: "sector:a:scrollY" },
    });
    expect(window.scrollY).toBe(400);
    rerender({ k: "sector:fresh:scrollY" });
    expect(window.scrollY).toBe(400); // no saved offset => leave the page alone
  });

  // The other half of the same branch: StrictMode's dev double-mount tears the
  // restore down before it settles, and the re-arm is what lets the remount
  // finish it. Without this, scroll restore could be dead in dev unnoticed.
  it("still restores through StrictMode's double-mount", () => {
    sessionStorage.setItem(KEY, "700");
    back();
    function Feed() {
      useScrollRestore(KEY, true);
      return React.createElement("main", null, "story list");
    }
    render(React.createElement(Feed), { reactStrictMode: true });
    expect(window.scrollY).toBe(700);

    // Asserting the position alone proves nothing: the FIRST mount already set
    // it. What the re-arm actually buys is a live observer on the second mount,
    // so late-loading images still get corrected. Drift the position and grow
    // the document — only a connected observer pulls it back.
    act(() => {
      Object.defineProperty(window, "scrollY", { value: 250, writable: true, configurable: true });
    });
    growDocument();
    expect(window.scrollY).toBe(700);
  });

  // Blocked storage throws instead of returning null (in-app webviews — the
  // WhatsApp/Instagram browsers this app is shared into). An unguarded throw
  // inside the effect unwinds React and blanks the whole route, so assert on
  // the tree surviving rather than on the call not throwing: renderHook
  // swallows effect errors, which would make a .not.toThrow() assertion vacuous.
  it("survives storage being blocked, as in an in-app webview", async () => {
    const boom = () => {
      throw new DOMException("denied", "SecurityError");
    };
    // Stub the global, not Storage.prototype: jsdom's sessionStorage does not
    // route through the prototype, so a spyOn there is never called.
    vi.stubGlobal("sessionStorage", { getItem: boom, setItem: boom, clear: () => {} });
    // React logs a caught render error; keep the suite output clean.
    vi.spyOn(console, "error").mockImplementation(() => {});

    function Feed() {
      useScrollRestore(KEY, true);
      return React.createElement("main", null, "story list");
    }
    render(React.createElement(Feed));
    expect(screen.getByText("story list")).toBeInTheDocument();

    scrollTo(400);
    await flushSave();
    // Still mounted => the throw never escaped the hook.
    expect(screen.getByText("story list")).toBeInTheDocument();
  });
});

// Restoring on every mount landed a reader who tapped "Today" mid-page
// (CLS 0.587 against 0.017). Only a back/forward may restore.
describe("useScrollRestore — only on history traversal", () => {
  it("a plain mount with a saved offset starts at the top", () => {
    sessionStorage.setItem(KEY, "800");
    const spy = vi.spyOn(window, "scrollTo");
    renderHook(() => useScrollRestore(KEY, true));
    expect(spy).not.toHaveBeenCalled();
    expect(window.scrollY).toBe(0);
  });

  it("a back navigation restores the saved offset", () => {
    sessionStorage.setItem(KEY, "800");
    back();
    renderHook(() => useScrollRestore(KEY, true));
    expect(window.scrollY).toBe(800);
  });

  it("the traversal ends with the page: a later plain mount does not restore", () => {
    sessionStorage.setItem(KEY, "800");
    back();
    const first = renderHook(() => useScrollRestore(KEY, true));
    expect(window.scrollY).toBe(800);
    first.unmount();
    leave(); // away and back by link
    act(() => {
      Object.defineProperty(window, "scrollY", { value: 0, writable: true, configurable: true });
    });
    const spy = vi.spyOn(window, "scrollTo");
    renderHook(() => useScrollRestore(KEY, true));
    expect(spy).not.toHaveBeenCalled();
  });

  it("a key change by link (no traversal) does not restore the new key", () => {
    sessionStorage.setItem("sector:b:scrollY", "900");
    const { rerender } = renderHook(({ k }) => useScrollRestore(k, true), {
      initialProps: { k: "sector:a:scrollY" },
    });
    rerender({ k: "sector:b:scrollY" });
    expect(window.scrollY).toBe(0);
  });
});

// The traversal is held per URL, not per key: a page whose key settles after
// its first render (FrontPage loads the saved scope) keeps the back it was
// reached by; a new URL takes a fresh answer.
describe("useScrollRestore — traversal held per URL", () => {
  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("same URL, new key: the held traversal restores under the new key", () => {
    sessionStorage.setItem("feed:x:today:mine", "500");
    back();
    const { rerender } = renderHook(({ k }) => useScrollRestore(k, true), {
      initialProps: { k: "feed:x:today:all" }, // nothing saved under the default scope
    });
    rerender({ k: "feed:x:today:mine" }); // the saved scope loads
    expect(window.scrollY).toBe(500); // 0 => the traversal was dropped with the key
  });

  it("/sector/a -> /sector/b by link does not restore", () => {
    window.history.replaceState(null, "", "/sector/a");
    sessionStorage.setItem("sector:a:scrollY", "400");
    sessionStorage.setItem("sector:b:scrollY", "900");
    back();
    const { rerender } = renderHook(({ k }) => useScrollRestore(k, true), {
      initialProps: { k: "sector:a:scrollY" },
    });
    expect(window.scrollY).toBe(400);
    act(() => {
      window.dispatchEvent(new Event("touchstart"));
    });
    window.history.pushState(null, "", "/sector/b");
    rerender({ k: "sector:b:scrollY" });
    expect(window.scrollY).toBe(400);
  });

  it("back from /sector/b to /sector/a restores a", () => {
    window.history.replaceState(null, "", "/sector/b");
    sessionStorage.setItem("sector:a:scrollY", "400");
    const { rerender } = renderHook(({ k }) => useScrollRestore(k, true), {
      initialProps: { k: "sector:b:scrollY" },
    });
    window.history.pushState(null, "", "/sector/a");
    back();
    rerender({ k: "sector:a:scrollY" });
    expect(window.scrollY).toBe(400);
  });

  it("the search page typing a new term does not restore", () => {
    window.history.replaceState(null, "", "/search?q=mon");
    sessionStorage.setItem("search:mon", "300");
    sessionStorage.setItem("search:monsoon", "700");
    back();
    const { rerender } = renderHook(({ k }) => useScrollRestore(k, true), {
      initialProps: { k: "search:mon" },
    });
    expect(window.scrollY).toBe(300);
    act(() => {
      window.dispatchEvent(new Event("touchstart"));
    });
    window.history.replaceState(null, "", "/search?q=monsoon"); // router.replace
    rerender({ k: "search:monsoon" });
    expect(window.scrollY).toBe(300);
  });
});

describe("the selected row on a traversal", () => {
  it("captures a fresh bounded timeline on pagehide without a local link or a session fallback", () => {
    const pane = document.createElement("div");
    const ref = { current: pane };
    history.replaceState({ router: true }, "");
    const view = renderHook(() => useScrollRestore(KEY, true, ref));
    pane.scrollTop = 850;
    scrollTo(220);
    window.dispatchEvent(new Event("pagehide"));
    expect(history.state).toMatchObject({ router: true, prismPlace: { key: KEY, y: 220, inner: 850 } });
    view.unmount();
    pane.scrollTop = 0;
    scrollTo(0);
    back();
    renderHook(() => useScrollRestore(KEY, true, ref));
    expect(pane.scrollTop).toBe(850);
    expect(window.scrollY).toBe(220);
  });

  it("keeps the page and bounded timeline independent, accounts for insertions and stops on input", () => {
    const pane = document.createElement("div");
    const row = document.createElement("a");
    row.href = "/story/selected";
    row.onclick = e => e.preventDefault();
    pane.append(row);
    document.body.append(pane);
    const ref = { current: pane };
    let offset = 400;
    vi.spyOn(pane, "getBoundingClientRect").mockImplementation(() => new DOMRect(0, 200, 300, 320));
    vi.spyOn(row, "getBoundingClientRect").mockImplementation(() => new DOMRect(0, 200 + offset - pane.scrollTop, 300, 44));
    try {
      history.replaceState({ router: true }, "");
      const { unmount } = renderHook(() => useScrollRestore(KEY, true, ref));
      pane.scrollTop = 300;
      scrollTo(700);
      row.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true }));
      expect(history.state.prismPlace).toBeUndefined();
      row.click();
      window.dispatchEvent(new Event("pagehide"));
      expect(history.state.prismPlace.href).toBe(row.pathname);
      expect(history.state.router).toBe(true);
      unmount();
      pane.scrollTop = 0;
      scrollTo(0);
      offset += 80;
      back();
      renderHook(() => useScrollRestore(KEY, true, ref));
      expect(row).toHaveFocus();
      expect(row).toHaveAttribute("data-restored-row");
      expect(pane.scrollTop).toBe(380);
      expect(window.scrollY).toBe(700);
      offset += 60;
      growDocument();
      expect(pane.scrollTop).toBe(440);
      window.dispatchEvent(new Event("wheel"));
      pane.scrollTop = 32;
      growDocument();
      expect(pane.scrollTop).toBe(32);
    } finally {
      pane.remove();
    }
  });
});

it.each([0, 110])("replaces an old row with the reader's new Y=%i on later traversals", async y => {
  vi.useFakeTimers();
  const main = document.createElement("main");
  const row = document.createElement("a");
  row.href = "/story/selected";
  main.append(row);
  document.body.append(main);
  try {
    history.replaceState({ router: true, prismPlace: { key: KEY, y: 600, href: row.pathname, top: 80 } }, "");
    vi.spyOn(row, "getBoundingClientRect").mockImplementation(() => new DOMRect(0, 680 - window.scrollY, 160, 44));
    back();
    const first = renderHook(() => useScrollRestore(KEY, true));
    expect(row).toHaveFocus();
    expect(window.scrollY).toBe(600);
    window.dispatchEvent(new Event("wheel"));
    scrollTo(y);
    await act(async () => vi.advanceTimersByTimeAsync(300));
    expect(history.state.prismPlace).toMatchObject({ key: KEY, y });
    expect(history.state.prismPlace.href).toBeUndefined();
    expect(history.state.router).toBe(true);
    expect(row).not.toHaveAttribute("data-restored-row");
    first.unmount();
    row.blur();
    scrollTo(0);
    sessionStorage.setItem(KEY, "999"); // a different visit to the same list
    back();
    renderHook(() => useScrollRestore(KEY, true));
    expect(window.scrollY).toBe(y);
    expect(row).not.toHaveFocus();
  } finally {
    main.remove();
    vi.useRealTimers();
  }
});

it("does not let a delayed position update erase a newly opened row", async () => {
  vi.useFakeTimers();
  const main = document.createElement("main");
  const link = document.createElement("a");
  link.href = "/story/new";
  link.onclick = event => event.preventDefault();
  main.append(link);
  document.body.append(main);
  try {
    history.replaceState({ prismPlace: { key: KEY, y: 500 } }, "");
    back();
    renderHook(() => useScrollRestore(KEY, true));
    window.dispatchEvent(new Event("touchstart"));
    scrollTo(120);
    expect(history.state.prismPlace.y).toBe(120);
    scrollTo(150);
    link.click();
    scrollTo(0);
    await act(async () => vi.advanceTimersByTimeAsync(500));
    expect(history.state.prismPlace).toMatchObject({ y: 150, href: link.pathname });
  } finally {
    main.remove();
    vi.useRealTimers();
  }
});

it("keeps the last frame for the outgoing entry when traversal beats the idle save", async () => {
  vi.useFakeTimers();
  try {
    history.replaceState({ list: 1, prismPlace: { key: KEY, y: 1450 } }, "", "/feed");
    back();
    const first = renderHook(() => useScrollRestore(KEY, true));
    const replace = vi.spyOn(history, "replaceState");
    window.dispatchEvent(new Event("wheel"));
    for (let i = 1; i <= 20; i++) {
      scrollTo(1450 - i * 65);
      await act(async () => vi.advanceTimersByTimeAsync(16));
    }
    await act(async () => vi.advanceTimersByTimeAsync(75));
    expect(window.scrollY).toBe(150);
    expect(replace).toHaveBeenCalledOnce();
    const outgoing = history.state;

    // popstate sees the destination. Even another visit to the same list
    // must retain its own position, independent of the shared session key.
    const other = { list: 2, prismPlace: { key: KEY, y: 900 } };
    history.pushState(other, "", "/feed");
    back();
    first.unmount();
    const second = renderHook(() => useScrollRestore(KEY, true));
    await act(async () => vi.advanceTimersByTimeAsync(250));
    expect(window.scrollY).toBe(900);
    expect(history.state).toEqual(other);
    expect(replace).toHaveBeenCalledOnce();
    second.unmount();

    sessionStorage.setItem(KEY, "900");
    history.pushState(outgoing, "", "/feed");
    back();
    renderHook(() => useScrollRestore(KEY, true));
    expect(window.scrollY).toBe(150);
    expect(history.state).toMatchObject({ list: 1, prismPlace: { key: KEY, y: 150 } });
    expect(replace).toHaveBeenCalledTimes(2);
  } finally {
    vi.useRealTimers();
  }
});

it("returns a Today sheet navigation to the opener at the pre-sheet offset", () => {
  const main = document.createElement("main");
  const page = document.createElement("div");
  page.className = "today-front";
  main.append(page);
  const opener = document.createElement("button");
  opener.id = "today-details-a";
  opener.dataset.returnTop = "225";
  const action = document.createElement("a");
  action.href = "/story/a";
  action.dataset.todayOrigin = opener.id;
  action.onclick = event => event.preventDefault();
  page.append(opener, action);
  document.body.append(main);
  try {
    const key = "feed:all:today:all:scrollY";
    const first = renderHook(() => useScrollRestore(key, true));
    action.click();
    expect(history.state.prismPlace).toMatchObject({ todayTarget: opener.id, top: 225, href: "/story/a" });
    first.unmount();
    action.remove();
    back();
    renderHook(() => useScrollRestore(key, true));
    expect(opener).toHaveFocus();
  } finally {
    main.remove();
  }
});

it.each(["wheel", "touchstart", "keydown"])("respects %s on Today before the returned slice is ready", event => {
  const key = "feed:all:today:all:scrollY";
  history.replaceState({ prismPlace: { key, y: 400 } }, "");
  back();
  const interrupted = { current: false };
  const hook = renderHook(({ ready }) => useScrollRestore(key, ready, undefined, interrupted), { initialProps: { ready: false } });
  window.dispatchEvent(new Event(event));
  expect(interrupted.current).toBe(true);
  scrollTo(125);
  hook.rerender({ ready: true });
  expect(window.scrollY).toBe(125);
});
