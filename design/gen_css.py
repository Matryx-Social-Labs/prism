"""Write the legacy globals.css token block and the v3 and reader exports of @prism/tokens.

    uv run python design/gen_css.py          # rewrites the block between the markers and packages/tokens
    uv run python design/gen_css.py --check  # exit 1 if any output is stale (CI)

design/tokens.v3.json and design/tokens.reader.json have independent CSS, TS and Tailwind outputs.

tokens.json remains the source for the legacy CSS block.

Fonts: next/font puts one variable per family on <html> (web/src/app/layout.tsx),
named --font-<family-slug>. The voice stacks below are declared on :root, the same
element, so they resolve (a custom property resolves where it is declared — a stack
on :root that referenced variables living on <body> computed to nothing once).

Aliases keep two vocabularies painting: the v2 design-system names the Claude
Design components use (--paper, --cov-*, --link …) and the older names components
that were not rebuilt still read (--bg-elevated, --ink-muted …).
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from textwrap import indent

ROOT = Path(__file__).resolve().parent.parent
TOKENS = ROOT / "design" / "tokens.json"
CSS = ROOT / "web" / "src" / "app" / "globals.css"
BEGIN = "/* ── tokens:begin — generated from design/tokens.json by design/gen_css.py; do not edit ── */"
END = "/* ── tokens:end ── */"

GENERIC = {"serif", "sans-serif", "monospace", "system-ui", "ui-monospace", "Georgia", "SFMono-Regular", "Menlo"}

ALIASES = {
    # v2 design-system names
    "paper": "var(--bg)",
    "cov-national": "var(--coverage-national)",
    "cov-intl": "var(--coverage-intl)",
    "cov-regional": "var(--coverage-regional)",
    "cov-wire": "var(--coverage-wire)",
    "text-body": "var(--ink)",
    "text-secondary": "var(--ink-2)",
    "text-provenance": "var(--ink-3)",
    "surface-card": "var(--surface)",
    "surface-sheet": "var(--elevated)",
    "surface-well": "var(--sunken)",
    "border-hairline": "var(--line)",
    "border-control": "var(--line-strong)",
    "link": "var(--accent)",
    "link-hover": "var(--accent-strong)",
    "focus-ring": "var(--accent)",
    # older names
    "bg-elevated": "var(--surface)",
    "bg-sunken": "var(--sunken)",
    "ink-muted": "var(--ink-2)",
    "ink-faint": "var(--ink-3)",
    "lens-general": "var(--ink)",
    "lens-general-bg": "var(--sunken)",
    "lens-finance": "var(--lens-markets)",
    "lens-finance-bg": "var(--lens-markets-soft)",
    "lens-cyber-bg": "var(--lens-cyber-soft)",
    "danger-bg": "var(--danger-soft)",
    "up-bg": "color-mix(in srgb, var(--up) 12%, transparent)",
    "glass": "color-mix(in srgb, var(--bg) 92%, transparent)",
    "shadow-card": "var(--shadow-1)",
    "shadow-pop": "var(--shadow-2)",
    "app-header-h": "var(--masthead)",
    "font-display": "var(--font-record)",
    "font-ui": "var(--font-read)",
}


def slug(family: str) -> str:
    return "--font-" + family.lower().replace(" ", "-")


def stack(spec: dict) -> str:
    fams = [spec["family"], *spec["fallback"]]
    return ", ".join(f if f in GENERIC else f"var({slug(f)})" for f in fams)


def colors(t: dict, mode: str) -> list[str]:
    return [f"  --{k}: {v['value']};" for k, v in t["color"][mode].items()]


def type_scale(t: dict, i: int) -> list[str]:
    out = []
    for k, s in t["type"].items():
        style = "italic " if s.get("style") == "italic" else ""
        out.append(f"  --t-{k}: {style}{s['weight']} {s['size'][i]}px/{s['line'][i]} var(--font-{s['font']});")
    return out


def light(t: dict) -> str:
    m, lay = t["motion"], t["layout"]
    lines = colors(t, "light")
    lines += aliases()
    lines += [f"  --font-{k}: {stack(v)};" for k, v in t["font"].items()]
    lines += type_scale(t, 0)
    lines += [f"  --track-{k}: {v};" for k, v in t["tracking"].items()]
    lines += [f"  --s-{k}: {v}px;" for k, v in t["space"].items()]
    lines += [f"  --r-{k}: {v}px;" for k, v in t["radius"].items()]
    lines += [f"  --rule-{k}: {v}px;" for k, v in t["rule"].items()]
    lines += [
        f"  --shadow-1: {t['shadow']['1']};",
        f"  --shadow-2: {t['shadow']['2']};",
        "  --spectrum: linear-gradient(90deg, " + ", ".join(t["color"]["spectrum"]["stops"]) + ");",
        f"  --ease: {m['standard']['easing']};",
        f"  --ease-flip: {m['flip']['easing']};",
        f"  --t-micro: {m['micro']['ms']}ms;",
        f"  --t-std: {m['standard']['ms']}ms;",
        f"  --t-flip-min: {m['flip']['min_ms']}ms;",
        f"  --t-flip-max: {m['flip']['max_ms']}ms;",
    ]
    lines += [f"  --{k}: {lay[k]}px;" for k in ("shell", "reading", "rail", "evidence", "topbar", "masthead", "tabbar", "touch")]
    lines.append(f"  --gutter: {lay['gutter'][0]}px;")
    return "\n".join(lines)


def aliases() -> list[str]:
    return [f"  --{k}: {v};" for k, v in ALIASES.items()]


def dark(t: dict) -> str:
    return "\n".join(colors(t, "dark") + [
        f"  --shadow-1: {t['shadow']['dark-1']};",
        f"  --shadow-2: {t['shadow']['dark-2']};",
    ])


def scoped(t: dict, mode: str) -> str:
    """A theme on ANY element (a dark section on a light page, and back): the colours and,
    re-declared, every alias — an alias resolves where it is declared, so the :root copy
    would carry the page's theme into the section."""
    extra = [f"  --shadow-1: {t['shadow']['dark-1']};", f"  --shadow-2: {t['shadow']['dark-2']};"] if mode == "dark" else [
        f"  --shadow-1: {t['shadow']['1']};", f"  --shadow-2: {t['shadow']['2']};"]
    return "\n".join(colors(t, mode) + aliases() + extra)


def render(t: dict) -> str:
    lay = t["layout"]
    desk = "\n".join("  " + line for line in type_scale(t, 1))
    d = dark(t)
    return f"""{BEGIN}
:root,
:root[data-theme="light"] {{
  color-scheme: light;
{light(t)}
}}
@media (min-width: 640px) {{ :root {{ --gutter: {lay['gutter'][1]}px; }} }}
@media (min-width: 1024px) {{
  :root {{
    --gutter: {lay['gutter'][2]}px;
{desk}
  }}
}}
@media (min-width: {lay['wide']['min']}px) {{ :root {{ --shell: {lay['wide']['shell']}px; --rail: {lay['wide']['rail']}px; --evidence: {lay['wide']['evidence']}px; }} }}
@media (prefers-color-scheme: dark) {{
  :root:not([data-theme="light"]) {{
    color-scheme: dark;
{d}
  }}
}}
:root[data-theme="dark"] {{
  color-scheme: dark;
{d}
}}
/* A theme set on an element below the root (the landing's dark section). */
:root [data-theme="dark"] {{
  color-scheme: dark;
{scoped(t, "dark")}
}}
:root [data-theme="light"] {{
  color-scheme: light;
{scoped(t, "light")}
}}
{END}"""


def main() -> int:
    t = json.loads(TOKENS.read_text())
    css = CSS.read_text()
    a, b = css.find(BEGIN), css.find(END)
    if a < 0 or b < 0:
        print("markers not found in globals.css", file=sys.stderr)
        return 2
    outputs = {CSS: css[:a] + render(t) + css[b + len(END):], **render_package()}
    stale = [p for p, text in outputs.items() if not p.exists() or p.read_text() != text]
    if "--check" in sys.argv:
        for p in stale:
            print(f"{p.relative_to(ROOT)} is stale — run: uv run python design/gen_css.py", file=sys.stderr)
        return 1 if stale else 0
    for p in stale:
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(outputs[p])
        print("wrote →", p.relative_to(ROOT))
    return 0


# ── v3: design/tokens.v3.json → packages/tokens (T-040) ──────────────────────────────────────────────────────────
# Built beside v2: every selector sits under :root[data-ds="v3"], which only the preview switch sets (layout.tsx),
# so a reader sees nothing. The walk is generic: a token with $extensions.prism.css-var is written in its scope and
# in each of its overrides, so a new token GROUP needs no change here. A new SCOPE is one row of V3_SCOPES.
# Not tokens, so not here (T-041 ports them from D's tokens.css): the [data-lens] short names (--lh/--lr/--lo),
# the @property registrations and the base element rules.

TOKENS_V3 = ROOT / "design" / "tokens.v3.json"
PACKAGE_DIR = ROOT / "packages" / "tokens"
LAYOUT = ROOT / "web" / "src" / "app" / "layout.tsx"
V3 = ':root[data-ds="v3"]'
_INDIC = ":is(" + ", ".join(f":lang({x})" for x in ("hi", "mr", "kn", "or", "as", "bn", "ta", "te", "ml", "gu", "pa")) + ")"


def _on_root_and_below(sel: str) -> list[str]:
    """`data-theme` and `lang` sit on <html> itself as well as on islands below it: match both."""
    return [V3 + sel, f"{V3} {sel}"]


# scope → (wrapping at-rule or None, selectors, extra declarations). The scopes are D's (tokens-check.mjs SCOPES).
V3_SCOPES: dict[str, tuple[str | None, list[str], list[str]]] = {
    "root": (None, [V3], []),
    "dark": (None, [V3, f'{V3} [data-theme="dark"]'], ["color-scheme: dark;"]),  # dark is v3's first theme
    "light": (None, _on_root_and_below('[data-theme="light"]'), ["color-scheme: light;"]),
    "linear": ("@supports (transition-timing-function: linear(0, 1))", [V3], []),
    "p3": ("@media (color-gamut: p3)", [f'{V3}:not([data-theme="light"])', f'{V3} [data-theme="dark"]'], []),
    "contrast-more": ("@media (prefers-contrast: more)", [V3, *_on_root_and_below("[data-theme]")], []),
    "reduced-motion": ("@media (prefers-reduced-motion: reduce)", [V3], []),
    "indic": (None, _on_root_and_below(_INDIC), []),
    "urdu": (None, _on_root_and_below(":lang(ur)"), []),
    "latin": (None, _on_root_and_below("[lang]:lang(en)"), []),
    "narrow": ("@container page (max-width: 374px)", [f"{V3} .bar"], []),
    ".node": (None, [f"{V3} .node"], []),
}
_PX_PER = {"px": 1, "rem": 16}  # native values: lengths in px at a 16 px root, times in ms
_MS_PER = {"ms": 1, "s": 1000}


def token_leaves(t: dict) -> list[tuple[str, dict, str | None]]:
    """(path, node, inherited $type) for every token, in file order."""
    out: list[tuple[str, dict, str | None]] = []

    def walk(node: dict, path: list[str], typ: str | None) -> None:
        typ = node.get("$type", typ)
        if "$value" in node:
            out.append((".".join(path), node, typ))
            return
        for k, v in node.items():
            if not k.startswith("$") and isinstance(v, dict):
                walk(v, [*path, k], typ)

    walk(t, [], None)
    return out


def _prism(node: dict) -> dict:
    return node.get("$extensions", {}).get("prism", {})


def _alias(v: object) -> str | None:
    return v[1:-1] if isinstance(v, str) and v.startswith("{") and v.endswith("}") else None


def _num(x: float) -> str:
    return str(int(x)) if float(x).is_integer() else str(x)


def _families(layout: str) -> set[str]:
    return set(re.findall(r'variable: "(--font-[\w-]+)"', layout))


def _family(name: str, loaded: set[str]) -> str:
    if name in GENERIC or name == "ui-monospace":
        return name
    var = slug(name)
    if var not in loaded:
        raise ValueError(f"font family {name!r}: web/src/app/layout.tsx loads no {var}")
    return f"var({var})"


class _Tokens:
    def __init__(self, t: dict, loaded_fonts: set[str] | None = None):
        self.leaves = token_leaves(t)
        self.by_path = {p: (n, typ) for p, n, typ in self.leaves}
        self.fonts = _families(LAYOUT.read_text()) if loaded_fonts is None else loaded_fonts

    def target(self, path: str) -> tuple[dict, str | None]:
        if path not in self.by_path:
            raise ValueError(f"unresolved alias {{{path}}}")
        return self.by_path[path]

    # CSS: an alias is var() of its target's custom property, so a theme or script override of the target carries
    # through; the literal when the target has none, or when it is the token's own property (var(--x) in --x is a cycle).
    def css(self, v: object, typ: str | None, own: str | None = None) -> str:
        if (a := _alias(v)) is not None:
            node, ttyp = self.target(a)
            var = _prism(node).get("css-var")
            return f"var({var})" if var and var != own else self.css(node["$value"], ttyp)
        if isinstance(v, dict) and "unit" in v:
            return f"{_num(v['value'])}{v['unit']}"
        if typ == "cubicBezier" and isinstance(v, list):
            return "cubic-bezier(" + ", ".join(self.css(x, "number") for x in v) + ")"
        if typ == "fontFamily":
            return ", ".join(_family(f, self.fonts) for f in ([v] if isinstance(v, str) else v))
        if typ == "shadow":
            return ", ".join(self._shadow(s) for s in (v if isinstance(v, list) else [v]))
        if typ == "transition" and isinstance(v, dict):
            return " ".join(self.css(v[k], kt) for k, kt in (("duration", "duration"), ("timingFunction", "cubicBezier"), ("delay", "duration")))
        if isinstance(v, (int, float)) and not isinstance(v, bool):
            return _num(v)
        if isinstance(v, str):
            return v
        raise ValueError(f"no CSS form for {v!r} ({typ})")

    def _shadow(self, s: dict) -> str:
        spread = s.get("spread")
        parts = ["inset"] if s.get("inset") else []
        parts += [self.css(s["offsetX"], "dimension"), self.css(s["offsetY"], "dimension"), self.css(s["blur"], "dimension")]
        if spread and _alias(spread) is None and spread.get("value"):
            parts.append(self.css(spread, "dimension"))
        return " ".join([*parts, self.css(s["color"], "color")])

    # Native: the resolved value, lengths as px numbers and times as ms numbers, for the app and share images.
    def native(self, v: object) -> object:
        if (a := _alias(v)) is not None:
            return self.native(self.target(a)[0]["$value"])
        if isinstance(v, dict) and "unit" in v:
            unit, n = v["unit"], v["value"]
            if unit in _PX_PER or unit in _MS_PER:
                x = n * {**_PX_PER, **_MS_PER}[unit]
                return int(x) if float(x).is_integer() else x
            raise ValueError(f"unknown unit {unit!r}")
        if isinstance(v, dict):
            return {k: self.native(x) for k, x in v.items()}
        if isinstance(v, list):
            return [self.native(x) for x in v]
        return v

    def resolved(self) -> dict:
        tree: dict = {}
        for path, node, _ in self.leaves:
            *parents, leaf = path.split(".")
            cur = tree
            for k in parents:
                cur = cur.setdefault(k, {})
            cur[leaf] = self.native(node["$value"])
        return tree

    def v3_declarations(self) -> dict[str, dict[str, str]]:
        """scope → {custom property → value}. Two tokens may claim one property in one scope only with one value."""
        out: dict[str, dict[str, str]] = {}
        for path, node, typ in self.leaves:
            p = _prism(node)
            if not (var := p.get("css-var")):
                continue
            for scope, raw in [(p.get("scope", "root"), node["$value"]), *p.get("overrides", {}).items()]:
                if scope not in V3_SCOPES:
                    raise ValueError(f"{path}: scope {scope!r} has no selector — add a row to V3_SCOPES")
                value = self.css(raw, typ, own=var)
                got = out.setdefault(scope, {}).setdefault(var, value)
                if got != value:
                    raise ValueError(f"{path}: {var} in {scope} is both {got} and {value}")
        return out


def render_v3_css(t: dict, loaded_fonts: set[str] | None = None) -> str:
    decls = _Tokens(t, loaded_fonts).v3_declarations()
    blocks = []
    for scope, (wrap, sels, extra) in V3_SCOPES.items():  # table order is cascade order: D's order
        if scope not in decls:
            continue
        body = [f"  {k}: {v};" for k, v in decls[scope].items()] + [f"  {x}" for x in extra]
        block = ",\n".join(sels) + " {\n" + "\n".join(body) + "\n}"
        blocks.append(f"{wrap} {{\n" + "\n".join("  " + line for line in block.splitlines()) + "\n}" if wrap else block)
    head = "/* Design System v3 tokens — generated from design/tokens.v3.json by design/gen_css.py; do not edit.\n   Inert until <html data-ds=\"v3\"> (the ?ds=v3 preview switch, web/src/app/layout.tsx). */"
    return head + "\n" + "\n".join(blocks) + "\n"


def render_v3_ts(t: dict) -> str:
    tree = _Tokens(t, loaded_fonts=set()).resolved()
    return ("// Design System v3 tokens, resolved — generated from design/tokens.v3.json by design/gen_css.py; do not edit.\n"
            "// Lengths are px at a 16 px root, times are ms. Dark is semantic.dark, light is semantic.light.\n"
            f"export const tokens = {json.dumps(tree, indent=2, ensure_ascii=False)} as const;\n\n"
            "export type Tokens = typeof tokens;\n")


# Tailwind: one theme key per kind, the class named after D's own custom property (bg-ground, p-s-6, text-fs-4,
# rounded-r-record, duration-t-press), so it never meets Tailwind's defaults (p-6) and needs no rename at T-084.
# No screens: D's size classes are @container page queries; Tailwind 3 screens are viewport media.
_TW_BY_GROUP = {"primitive.space.": "spacing", "primitive.fontSize.": "fontSize", "primitive.radius.": "borderRadius"}
_TW_BY_TYPE = {"color": "colors", "duration": "transitionDuration", "cubicBezier": "transitionTimingFunction"}


def render_v3_preset(t: dict) -> str:
    extend: dict[str, dict[str, str]] = {}
    for path, node, typ in token_leaves(t):
        var = _prism(node).get("css-var")
        key = next((k for g, k in _TW_BY_GROUP.items() if path.startswith(g)), _TW_BY_TYPE.get(typ or ""))
        if var and key:
            extend.setdefault(key, {})[var[2:]] = f"var({var})"
        elif path.startswith("primitive.z."):
            extend.setdefault("zIndex", {})["z-" + path.rsplit(".", 1)[1]] = _num(node["$value"])
    return ("// Tailwind preset for Design System v3 — generated from design/tokens.v3.json by design/gen_css.py; do not edit.\n"
            "// Each class reads a custom property that exists only under <html data-ds=\"v3\">.\n"
            f"const preset = {{ theme: {{ extend: {json.dumps(extend, indent=2)} }} }};\n\nexport default preset;\n")


# Reader: one variable name per role across all four palettes. All references resolve
# again on a nested theme boundary, including the references to the active palette.
TOKENS_READER = ROOT / "design" / "tokens.reader.json"
_READER_HEADER = "Generated from design/tokens.reader.json by design/gen_css.py; do not edit."
_MODES = ("light", "dark", "lightContrast", "darkContrast")
_READER = "[data-reader],\n[data-reader] [data-theme]"
_DARK = """:root[data-theme="dark"] [data-reader]:not([data-theme]),
[data-reader][data-theme="dark"],
[data-reader] [data-theme="dark"]"""
_SYSTEM = """:root:not([data-theme]) [data-reader]:not([data-theme]),
:root[data-reader]:not([data-theme])"""


def _reader_var(path: str) -> str:
    layer, group, *rest = path.split(".")
    if group in _MODES:
        parts = ["palette", *rest] if layer == "primitive" else rest
    else:
        parts = ["font" if group == "fontFamily" else group, *rest]
    return "--reader-" + re.sub(r"([A-Z])", r"-\1", "-".join(parts)).lower()


def _reader_value(tokens: _Tokens, node: dict, typ: str | None) -> str:
    value = node["$value"]
    if alias := _alias(value):
        tokens.target(alias)
        return f"var({_reader_var(alias)})"
    if typ != "fontFamily":
        return tokens.css(value, typ)
    # next/font renames the faces. Keep their actual names for standalone CSS,
    # and put the script faces before the generic fallback even in mixed text.
    stack = []
    for family in value:
        if family in GENERIC:
            if family in ("serif", "sans-serif"):
                stack.append("var(--reader-font-scripts)")
            stack.append(family)
        else:
            _family(family, tokens.fonts)
            stack.append(f'var({slug(family)}, "{family}")')
    return ", ".join(stack)


def _rule(selector: str, values: dict[str, str]) -> str:
    return selector + " {\n" + "".join(f"  {k}: {v};\n" for k, v in values.items()) + "}"


def _wrap(query: str, block: str) -> str:
    return query + " {\n" + indent(block, "  ") + "\n}"


def render_reader_css(tokens: _Tokens) -> str:
    common: dict[str, str] = {}
    # Start opaque. Only enhance the background, never the foreground or children.
    solid = {"--reader-glass": "var(--reader-raised)", "--reader-glass-filter": "none"}
    frosted = {
        "--reader-glass": "color-mix(in srgb, var(--reader-raised) calc(100% * var(--reader-glass-opacity)), transparent)",
        "--reader-glass-filter": "blur(var(--reader-glass-blur))",
    }
    modes: dict[str, dict[str, str]] = {k: {} for k in _MODES}
    for path, node, typ in tokens.leaves:
        _, group, *rest = path.split(".")
        dest = modes.get(group, common)
        # Glass changes with transparency/contrast, independently of light/dark.
        # Keep it out of the more specific explicit and system theme selectors.
        if group in modes and rest[0] == "glass":
            dest = solid if group.endswith("Contrast") else frosted
        name = _reader_var(path)
        value = _reader_value(tokens, node, typ)
        if dest.setdefault(name, value) != value:
            raise ValueError(f"conflicting reader property {name} at {path}")

    # A reference such as ink → palette-ink is identical across modes. Emit it
    # only once, on the same element as the changing palette.
    for name, value in list(modes["light"].items()):
        if all(m[name] == value for m in modes.values()):
            common[name] = value
            for m in modes.values():
                del m[name]

    def palette(suffix: str) -> str:
        light = {"color-scheme": "light", **modes["light" + suffix]}
        dark = {"color-scheme": "dark", **modes["dark" + suffix]}
        return "\n".join([
            _rule(_READER, light),
            _rule(_DARK, dark),
            _wrap("@media (prefers-color-scheme: dark)", _rule(_SYSTEM, dark)),
        ])

    common["--reader-font-scripts"] = ", ".join(
        f"var(--reader-font-{lang})" for lang in ("hindi", "kannada", "tamil", "urdu")
    )
    common["--reader-layout-inset"] = "var(--reader-layout-compact-inset)"
    common["--reader-layout-rail"] = "var(--reader-layout-medium-rail)"
    common["--reader-rail-width"] = "calc(100% * var(--reader-layout-rail))"

    blocks = [
        f"/* {_READER_HEADER} */", _rule(_READER, {**common, **solid}), palette(""),
        _wrap("@media (prefers-contrast: more)", palette("Contrast")),
        _wrap("@supports (backdrop-filter: blur(0)) and (color: color-mix(in srgb, black, transparent))",
              _rule(_READER, frosted)),
        _wrap("@media (prefers-contrast: more), (prefers-reduced-transparency: reduce)", _rule(_READER, solid)),
    ]
    for size in ("medium", "expanded"):
        width = common[f"--reader-layout-{size}"]
        values = {"--reader-layout-inset": f"var(--reader-layout-{size}-inset)",
                  "--reader-layout-rail": f"var(--reader-layout-{size}-rail)"}
        blocks.append(_wrap(f"@media (min-width: {width})", _rule(_READER, values)))
    return "\n".join(blocks) + "\n"


def render_reader_ts(tokens: _Tokens) -> str:
    return (f"// {_READER_HEADER}\n"
            "// Resolved lengths in px, line heights and rail shares as ratios.\n"
            f"export const readerTokens = {json.dumps(tokens.resolved(), indent=2)} as const;\n\n"
            "export type ReaderTokens = typeof readerTokens;\n")


_READER_TW = {
    "fontFamily": "fontFamily", "fontSize": "fontSize", "fontWeight": "fontWeight",
    "lineHeight": "lineHeight", "z": "zIndex", "radius": "borderRadius", "role": "fontSize",
    "stroke.focus": "outlineWidth", "stroke.offset": "outlineOffset", "stroke.icon": "strokeWidth",
    "stroke": "borderWidth", "blur": "backdropBlur", "opacity": "opacity",
    "layout.measure": "maxWidth", "rail.maxWidth": "maxWidth",
    "reading.title": "fontSize", "reading.body": "fontSize", "reading.meta": "fontSize",
    "row.headline": "fontSize", "panel.corner": "borderRadius", "panel.edge": "borderWidth",
    "photo.radius": "borderRadius", "control.radius": "borderRadius", "field.radius": "borderRadius",
}


def render_reader_preset(tokens: _Tokens) -> str:
    extend: dict[str, dict[str, str]] = {}
    for path, node, typ in tokens.leaves:
        _, group, *rest = path.split(".")
        if group in _MODES and group != "light":
            continue  # one Tailwind utility per active variable
        var = _reader_var(path)
        if path in ("primitive.layout.medium", "primitive.layout.expanded"):
            # Media queries require literals, never var().
            extend.setdefault("screens", {})["reader-" + rest[0]] = tokens.css(node["$value"], typ)
            continue
        if group == "layout" and rest[0].endswith("Rail"):
            continue  # unitless fractions, exposed as the responsive rail-width below
        if typ == "color":
            key = "colors"
        elif group == "light":
            key = "boxShadow" if rest[0] == "elevation" else {"blur": "backdropBlur", "opacity": "opacity"}[rest[1]]
        else:
            key = _READER_TW.get(path.split(".", 1)[1], _READER_TW.get(group, "spacing"))
        extend.setdefault(key, {})[var[2:]] = f"var({var})"
    extend["spacing"]["reader-layout-inset"] = "var(--reader-layout-inset)"
    extend["width"] = {"reader-rail": "var(--reader-rail-width)"}
    extend["colors"]["reader-glass"] = "var(--reader-glass)"
    return (f"// {_READER_HEADER}\n"
            f"const preset = {{ theme: {{ extend: {json.dumps(extend, indent=2)} }} }};\n\nexport default preset;\n")


def render_package() -> dict[Path, str]:
    v3 = json.loads(TOKENS_V3.read_text())
    reader = _Tokens(json.loads(TOKENS_READER.read_text()))
    return {
        PACKAGE_DIR / "tokens.css": render_v3_css(v3),
        PACKAGE_DIR / "src" / "tokens.ts": render_v3_ts(v3),
        PACKAGE_DIR / "src" / "tailwind-preset.ts": render_v3_preset(v3),
        PACKAGE_DIR / "reader.css": render_reader_css(reader),
        PACKAGE_DIR / "src" / "reader.ts": render_reader_ts(reader),
        PACKAGE_DIR / "src" / "reader-preset.ts": render_reader_preset(reader),
    }


if __name__ == "__main__":
    sys.exit(main())
