import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PRE_PAINT } from "./prePaint";

// The script runs in <head> before first paint; here it runs against jsdom's document and storage.
const run = (search: string) => {
  window.history.replaceState(null, "", `/today${search}`);
  new Function(PRE_PAINT)();
};
const root = document.documentElement;

describe("the pre-paint script", () => {
  beforeEach(() => {
    localStorage.clear();
    delete root.dataset.ds;
    delete root.dataset.theme;
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it("leaves the page on v2 by default: no data-ds", () => {
    run("");
    expect(root.dataset.ds).toBeUndefined();
    expect(root.classList.contains("js")).toBe(true);
  });

  it("?ds=v3 turns the preview on and it stays on without the query", () => {
    run("?ds=v3");
    expect(root.dataset.ds).toBe("v3");
    delete root.dataset.ds;
    run("?x=1");
    expect(root.dataset.ds).toBe("v3");
  });

  it("?ds=v2 turns it off", () => {
    run("?ds=v3");
    delete root.dataset.ds;
    run("?a=1&ds=v2");
    expect(root.dataset.ds).toBeUndefined();
    expect(localStorage.getItem("prism.ds")).toBeNull();
  });

  it("ignores a look-alike parameter", () => {
    run("?ds=v33&xds=v3");
    expect(root.dataset.ds).toBeUndefined();
  });

  it("takes ds=v3 after another parameter", () => {
    run("?a=1&ds=v3");
    expect(root.dataset.ds).toBe("v3");
  });

  it.each(["?ds=V3", "?ds=v3x"])("leaves %s off: the value is exact and lower case", (search) => {
    run(search);
    expect(root.dataset.ds).toBeUndefined();
  });

  it("survives storage that throws (private mode, blocked cookies): js is set, no data-ds", () => {
    const fail = () => {
      throw new Error("storage blocked");
    };
    vi.stubGlobal("localStorage", { getItem: fail, setItem: fail, removeItem: fail });
    root.classList.remove("js");
    expect(() => run("?ds=v3")).not.toThrow();
    expect(root.classList.contains("js")).toBe(true);
    expect(root.dataset.ds).toBeUndefined();
  });

  it("still restores the saved theme", () => {
    localStorage.setItem("prism.theme", "light");
    run("");
    expect(root.dataset.theme).toBe("light");
  });

  // v3's theme-less tokens are dark; v2's theme-less page is light, so the preview without a theme put pale ink on paper.
  it("opens the v3 preview dark when no theme is saved, without saving one", () => {
    run("?ds=v3");
    expect(root.dataset.theme).toBe("dark");
    expect(localStorage.getItem("prism.theme")).toBeNull();
  });

  it("keeps a saved light theme under the v3 preview", () => {
    localStorage.setItem("prism.theme", "light");
    run("?ds=v3");
    expect(root.dataset.theme).toBe("light");
  });

  it("sets no theme on v2 when none is saved", () => {
    run("");
    expect(root.hasAttribute("data-theme")).toBe(false);
  });
});
