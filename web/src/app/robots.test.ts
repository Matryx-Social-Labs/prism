import { describe, expect, it } from "vitest";
import robots from "./robots";

const rules = [robots().rules].flat();
const group = (agent: string) => rules.find((r) => [r.userAgent].flat().includes(agent));
const list = (v: string | string[] | undefined) => [v ?? []].flat();

// robots.txt matching as crawlers apply it: a pattern is a path prefix, `*` any run of characters.
const matches = (pattern: string, path: string) =>
  new RegExp("^" + pattern.split("*").map((s) => s.replace(/[.?+^$()[\]{}|\\]/g, "\\$&")).join(".*")).test(path);
const refused = (agent: string, path: string) => list(group(agent)?.disallow).some((p) => matches(p, path));

describe("robots", () => {
  it("refuses Exa the private pages, entity stubs and quote pages", () => {
    const disallow = list(group("ExaSearchBot")?.disallow);
    expect(disallow).toEqual(expect.arrayContaining([...list(group("*")?.disallow), "/entity/", "/story/*/quote/"]));
    expect(group("ExaSearchBot")?.allow).toBe("/");
  });

  it("refuses Exa's image crawler everything", () => {
    expect(list(group("ExaSearchBot-Images")?.disallow)).toEqual(["/"]);
    // A matcher taking the first group whose name is a substring of the agent must reach the image group first.
    expect(rules.findIndex((r) => "ExaSearchBot-Images".includes(String(r.userAgent)))).toBe(rules.indexOf(group("ExaSearchBot-Images")!));
  });

  it("keeps story and trending pages open to Exa", () => {
    expect(refused("ExaSearchBot", "/entity/some-slug")).toBe(true);
    expect(refused("ExaSearchBot", "/story/abc/quote/2")).toBe(true);
    expect(refused("ExaSearchBot", "/story/abc")).toBe(false);
    expect(refused("ExaSearchBot", "/trending/some-slug")).toBe(false);
  });

  it("leaves search engines and the citing crawlers under *", () => {
    for (const agent of ["Googlebot", "Bingbot", "OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "Claude-User", "PerplexityBot"]) {
      expect(group(agent)).toBeUndefined();
    }
    expect(group("*")?.allow).toBe("/");
  });
});
