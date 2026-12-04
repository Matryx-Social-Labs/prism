import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// A custom property resolves where it is declared. The voice stacks
// (--font-record/--font-read/--font-mono) and the type scale (--t-body: … var(--font-read))
// are generated onto :root, so the next/font family variables they reference must live on
// <html> — the same element. Put them on <body> and every stack on :root computes to
// nothing: the reading voice silently falls back to the system sans (it shipped that way
// for two days in September). This pins both halves.
describe("the three voices resolve", () => {
  const css = readFileSync(path.resolve(__dirname, "globals.css"), "utf8");
  const layout = readFileSync(path.resolve(__dirname, "layout.tsx"), "utf8");
  const root = css.slice(css.indexOf(":root,"), css.indexOf("\n}", css.indexOf(":root,")));

  it("declares the voice stacks and the type scale on :root", () => {
    expect(root).toMatch(/--font-read:\s*var\(--font-anek-latin\)/);
    expect(root).toMatch(/--font-record:\s*var\(--font-newsreader\)/);
    expect(root).toMatch(/--font-mono:\s*var\(--font-geist-mono\)/);
    expect(root).toMatch(/--t-body:\s*400 16px\/1\.6 var\(--font-read\)/);
  });

  it("puts every next/font variable on <html>, not <body>", () => {
    expect(layout).toMatch(/<html[^>]*className=\{FONT_VARIABLES\}/);
    expect(layout).not.toMatch(/<body[^>]*FONT_VARIABLES/);
  });
});

// A rail scrolls one way. `overflow-x: auto` silently computes `overflow-y` to auto too, so a
// rail with 1–12px of vertical overflow (the story tabs' underline, the sub-topic chips, a card
// rising in) became a two-axis scroller: a sideways swipe on a phone moved it diagonally, and
// the end of a rail handed the swipe to the page. Every horizontal scroller pins its own
// vertical axis and keeps its overscroll to itself.
describe("horizontal rails scroll one way", () => {
  const css = readFileSync(path.resolve(__dirname, "globals.css"), "utf8");
  const SRC = path.resolve(__dirname, "..");
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const p = path.join(dir, name);
      if (statSync(p).isDirectory()) return walk(p);
      return name.endsWith(".tsx") && !name.includes(".test.") ? [p] : [];
    });

  it.each([".p-hide-scroll, .hide-scroll", ".sc-rail", ".sc-tabs"])("%s locks the vertical axis", (selector) => {
    const rule = css.match(new RegExp(`^${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`, "m"))?.[1];
    expect(rule, `no rule for ${selector}`).toBeDefined();
    expect(rule).toMatch(/overflow-y:\s*hidden/);
    expect(rule).toMatch(/overscroll-behavior-x:\s*contain/);
  });

  it("every overflow-x-auto class list is a rail or pins overflow-y", () => {
    const loose = walk(SRC).flatMap((file) =>
      (readFileSync(file, "utf8").match(/["'`][^"'`]*\boverflow-x-auto\b[^"'`]*["'`]/g) ?? [])
        .filter((cls) => !/\b(p-)?hide-scroll\b|\boverflow-y-hidden\b/.test(cls))
        .map((cls) => `${path.relative(SRC, file)}: ${cls}`),
    );
    expect(loose).toEqual([]);
  });
});

// The Noto Serif Indic and Urdu faces have no italic and need taller lines than Latin;
// the record's quote and heading tokens are set as inline `font:` shorthands, so the
// overrides live in :lang() rules that must win over them.
describe("Indic and Urdu typography", () => {
  const css = readFileSync(path.resolve(__dirname, "globals.css"), "utf8");
  const rule = (selector: RegExp) => css.match(new RegExp(`${selector.source}[^{]*\\{([^}]*)\\}`, "m"))?.[1] ?? "";

  it("sets Indic and Urdu text upright, over the inline quote shorthand", () => {
    const body = rule(/^:is\(:lang\(hi\)[^{]*:lang\(ur\)/m);
    expect(body).toMatch(/font-style:\s*normal\s*!important/);
  });

  it("gives Indic headings a line-height floor", () => {
    // .p-headline: a headline that is not h1–h3 or a row title (a span or link set in a title token).
    const body = rule(/^:is\(:lang\(hi\)[^{]*\)\s*:is\(h1, h2, h3, \.p-row__title, \.p-headline\)/m);
    expect(body).toMatch(/line-height:\s*1\.35\s*!important/);
  });

  // The direction comes from the text, not the tag: an Urdu outlet\x27s English headline stays left to right.
  it("runs Urdu and Arabic text in its own direction on taller lines", () => {
    const body = rule(/^:is\(:lang\(ur\), :lang\(ar\)\)(?=\s*\{)/m);
    expect(body).toMatch(/unicode-bidi:\s*plaintext/);
    expect(body).not.toMatch(/direction:/);
    expect(body).toMatch(/line-height:\s*2/);
    expect(css).toMatch(/^:is\(:lang\(ur\), :lang\(ar\)\)\s*:is\(h1, h2, h3, \.p-row__title, \.p-headline\)\s*\{[^}]*line-height:\s*1\.8/m);
  });
});

// A chip focused by keyboard scrolls flush to the edge, under the fade; the padding keeps it clear.
describe("scroll cue", () => {
  it("keeps a focused chip out of the faded gutter", () => {
    const css = readFileSync(path.resolve(__dirname, "globals.css"), "utf8");
    expect(css.match(/^\.p-scroll-cue\s*\{([^}]*)\}/m)?.[1]).toMatch(/scroll-padding-inline:\s*var\(--gutter\)/);
  });
});

// A tapped row answered with nothing until the next page arrived (1.5–5 s).
describe("pressed rows", () => {
  const css = readFileSync(path.resolve(__dirname, "globals.css"), "utf8");
  // Only a link row is pressed: .p-row also frames cards that go nowhere (the pulse page).
  it("dims a link row while pressed, as the tab bar does", () => {
    expect(css).toMatch(/^a\.p-row:active, \.p-pressable:active\s*\{\s*opacity:\s*\.65;\s*\}/m);
  });
  // A stale row (.62) must dim further when pressed, not brighten to .65 — after the stale rule.
  it("dims a pressed stale row below its resting opacity", () => {
    const stale = css.search(/^\.p-row--stale\s*\{/m);
    const pressed = css.search(/^a\.p-row--stale:active, \.p-pressable\.p-row--stale:active\s*\{\s*opacity:\s*\.45;\s*\}/m);
    expect(stale).toBeGreaterThan(-1);
    expect(pressed).toBeGreaterThan(stale);
  });
  it("holds the route progress line still under reduced motion", () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.p-route-progress::before\s*\{[^}]*animation:\s*none/);
  });
});
