// @vitest-environment node
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { readerTokens } from "@prism/tokens/reader";
import readerPreset from "@prism/tokens/reader-preset";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { describe, expect, it } from "vitest";
import config from "../../tailwind.config";

const sheet = postcss.parse(readFileSync(createRequire(import.meta.url).resolve("@prism/tokens/reader.css"), "utf8"));
const { primitive, semantic, component } = readerTokens;

describe("reader foundations", () => {
  it("ships the reader stylesheet and delegates opt-in to the scoped main", () => {
    const layout = readFileSync(new URL("./layout.tsx", import.meta.url), "utf8");
    expect(layout).toContain('import "@prism/tokens/reader.css"');
    expect(layout).toContain("<ReaderMain>{children}</ReaderMain>");
    expect(layout).not.toMatch(/<\w+[^>]*\bdata-reader\b/);
    sheet.walkRules((rule) => {
      for (const selector of rule.selectors) expect(selector).toContain("[data-reader]");
    });
    sheet.walkDecls((decl) => {
      expect(decl.prop).toMatch(/^(--reader-|color-scheme$)/);
    });
  });

  it("keeps CSS references live while resolving native component aliases to numbers", () => {
    const aliases = new Map<string, string>();
    sheet.walkDecls((decl) => {
      if (decl.value.startsWith("var(")) aliases.set(decl.prop, decl.value);
    });
    expect(aliases.get("--reader-reading-title")).toBe("var(--reader-role-head)");
    expect(aliases.get("--reader-role-head")).toBe("var(--reader-font-size-headline)");
    expect(aliases.get("--reader-reading-inset")).toBe("var(--reader-inset)");
    expect(aliases.get("--reader-inset")).toBe("var(--reader-space-5)");
    expect(aliases.get("--reader-focus")).toBe("var(--reader-palette-reader)");
    expect(primitive.lineHeight).toEqual({ heading: 1.12, reading: 1.53, indic: 1.62, urdu: 2.15 });
    expect(primitive.fontWeight.head).toBe(500);
    expect(semantic.role).toEqual({ head: 34, body: 17, meta: 14, row: 15, quote: 21 });
    expect(component).toEqual({
      reading: { title: 34, body: 17, meta: 14, gap: 16, inset: 20 },
      panel: { corner: 24, edge: 1 },
      photo: { radius: 14 },
      control: { minTarget: 44, radius: 24, icon: 20 },
      field: { radius: 12 },
      row: { headline: 15, inset: 9, minimum: 56 },
      rail: { maxWidth: 1120 },
    });
  });

  it.each(["light", "dark", "lightContrast", "darkContrast"] as const)("links %s surfaces, actions and perspectives", (mode) => {
    const palette = primitive[mode];
    const roles = semantic[mode];
    expect(roles.ground).toBe(palette.bg);
    expect(roles.raised).toBe(palette.paper);
    expect(roles.focus).toBe(palette.reader);
    expect(roles.action).toBe(palette.reader);
    for (const lens of ["reader", "markets", "cyber"] as const) {
      expect(roles.lens[lens]).toEqual({ ink: palette[lens], surface: palette[`${lens}Tint`] });
    }
    if (mode.endsWith("Contrast")) {
      expect(roles.glass).toEqual({ opacity: 1, blur: 0 });
      expect(roles.elevation).toEqual({ rest: "none", raised: "none" });
    } else {
      expect(roles.glass).toEqual({ opacity: 0.84, blur: 18 });
    }
  });

  it("emits matching explicit and system palettes in normal and high contrast", () => {
    const palettes: string[] = [];
    sheet.walkRules((rule) => {
      const values = new Map<string, string>();
      rule.walkDecls((decl) => { values.set(decl.prop, decl.value); });
      if (!values.has("--reader-palette-bg")) return;
      const system = rule.parent?.type === "atrule" && rule.parent.params === "(prefers-color-scheme: dark)";
      const context = system ? rule.parent?.parent : rule.parent;
      const contrast = context?.type === "atrule" && context.params === "(prefers-contrast: more)";
      const dark = system || rule.selector.includes('[data-theme="dark"]');
      const mode = dark ? (contrast ? "darkContrast" : "dark") : (contrast ? "lightContrast" : "light");
      palettes.push(mode);
      for (const [key, color] of Object.entries(primitive[mode])) {
        const name = key.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
        expect(values.get(`--reader-palette-${name}`), mode).toBe(color);
      }
      expect(values.get("--reader-elevation-raised")).toBe(semantic[mode].elevation.raised);
    });
    expect(palettes).toEqual(["light", "dark", "dark", "lightContrast", "darkContrast", "darkContrast"]);
  });

  it("starts solid, enhances supported browsers, then respects accessibility preferences", () => {
    const conditions: string[] = [];
    sheet.walkDecls("--reader-glass", (decl) => {
      const at = decl.parent?.parent;
      conditions.push(at?.type === "atrule" ? at.params : "default");
      const enhanced = at?.type === "atrule" && at.name === "supports";
      const values = new Map<string, string>();
      decl.parent?.walkDecls((d) => { values.set(d.prop, d.value); });
      expect(decl.value).toEqual(enhanced ? expect.stringContaining("color-mix") : "var(--reader-raised)");
      expect(values.get("--reader-glass-filter")).toBe(enhanced ? "blur(var(--reader-glass-blur))" : "none");
      expect(values.get("--reader-glass-opacity")).toBe(enhanced ? "var(--reader-opacity-glass)" : "1");
      expect(values.get("--reader-glass-blur")).toBe(enhanced ? "var(--reader-blur-glass)" : "0px");
    });
    expect(conditions).toEqual([
      "default", expect.stringMatching(/backdrop-filter.*color-mix/),
      "(prefers-contrast: more), (prefers-reduced-transparency: reduce)",
    ]);
  });

  it("compiles the reader preset alongside existing utilities at the native thresholds", async () => {
    const { layout } = primitive;
    expect(layout).toMatchObject({
      medium: 600, expanded: 1024, compactInset: 18, mediumInset: 32, expandedInset: 56,
      mediumRail: 0, expandedRail: 0.36, measure: 1120,
    });
    const { screens, ...utilities } = readerPreset.theme.extend;
    expect(screens).toEqual({ "reader-medium": `${layout.medium}px`, "reader-expanded": `${layout.expanded}px` });
    const insets: [string, string][] = [];
    sheet.walkDecls("--reader-layout-inset", (decl) => {
      const at = decl.parent?.parent;
      insets.push([at?.type === "atrule" ? at.params : "default", decl.value]);
    });
    expect(insets).toEqual([
      ["default", "var(--reader-layout-compact-inset)"],
      [`(min-width: ${layout.medium}px)`, "var(--reader-layout-medium-inset)"],
      [`(min-width: ${layout.expanded}px)`, "var(--reader-layout-expanded-inset)"],
    ]);
    const names = new Set<string>();
    sheet.walkDecls((decl) => { names.add(`var(${decl.prop})`); });
    for (const group of Object.values(utilities)) {
      for (const [key, value] of Object.entries(group)) {
        expect(key).toMatch(/^reader-/);
        expect(names.has(value), key).toBe(true);
      }
    }
    const raw = "bg-ground bg-reader-raised text-reader-reading-title px-reader-layout-inset reader-medium:block reader-expanded:w-reader-rail";
    const { css } = await postcss([tailwindcss({ ...config, content: [{ raw }] })]).process("@tailwind utilities;", { from: undefined });
    expect(css).toContain("background-color: var(--ground)");
    expect(css).toContain("background-color: var(--reader-raised)");
    expect(css).toContain("font-size: var(--reader-reading-title)");
    expect(css).toContain("padding-left: var(--reader-layout-inset)");
    expect(css).toMatch(/min-width: 600px[^}]+display: block/);
    expect(css).toMatch(/min-width: 1024px[^}]+width: var\(--reader-rail-width\)/);
  });
});
