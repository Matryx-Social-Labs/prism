import { afterEach, beforeEach, describe, expect, it } from "vitest";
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
  afterEach(() => localStorage.clear());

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

  it("still restores the saved theme", () => {
    localStorage.setItem("prism.theme", "light");
    run("");
    expect(root.dataset.theme).toBe("light");
  });
});
