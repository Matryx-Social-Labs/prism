"""design/gen_css.py's v3 outputs: tokens.css under [data-ds="v3"], tokens.ts and the Tailwind preset.

The point of the v3 walk is that a new token group needs no generator change: these tests feed it a group the real
file does not have and expect it in the output.
"""

import json
import re

import pytest

from design import gen_css as g

R = ':root[data-ds="v3"]'
DARK = R + ",\n" + R + ' [data-theme="dark"]'


def _tokens(**groups):
    return {
        "primitive": {
            "space": {
                "$type": "dimension",
                "1": {
                    "$value": {"value": 4, "unit": "px"},
                    "$extensions": {"prism": {"css-var": "--s-1"}},
                },
            }
        },
        **groups,
    }


def _block(css: str, selector_start: str) -> str:
    """The declarations of the first block whose selector list starts with selector_start."""
    m = re.search(re.escape(selector_start) + r"[^{]*\{([^}]*)\}", css)
    assert m, f"no block for {selector_start}"
    return m.group(1)


def test_a_new_group_flows_through_with_its_overrides():
    t = _tokens(
        motion={
            "press": {
                "$type": "duration",
                "$value": {"value": 120, "unit": "ms"},
                "$extensions": {
                    "prism": {
                        "css-var": "--t-press",
                        "overrides": {"reduced-motion": {"value": 0, "unit": "ms"}},
                    }
                },
            }
        }
    )
    css = g.render_v3_css(t)
    assert "--t-press: 120ms;" in _block(css, R)
    reduced = css[css.index("@media (prefers-reduced-motion: reduce)") :]
    assert "--t-press: 0ms;" in reduced
    ts = g.render_v3_ts(t)
    assert '"press": 120' in ts
    preset = g.render_v3_preset(t)
    assert '"t-press": "var(--t-press)"' in preset


def test_every_selector_is_scoped_under_v3():
    css = g.render_v3_css(json.loads(g.TOKENS_V3.read_text()))
    selectors = [
        ln.strip().rstrip(",{ ")
        for ln in css.splitlines()
        if ln.rstrip().endswith((",", "{")) and not ln.strip().startswith("@")
    ]
    assert len(selectors) >= 15
    for sel in selectors:
        assert sel.startswith(R), sel


# Rows whose descendant attribute form has no html twin because bare V3 already reaches a themed <html> and wins there:
# dark IS the html block when data-theme="dark"; p3's V3:not([data-theme="light"]) (0,3,0) outweighs dark's V3 (0,2,0).
_HTML_COVERED_BY_BARE_ROOT = {"dark", "p3"}


@pytest.mark.parametrize("scope", list(g.V3_SCOPES))
def test_a_scope_that_matches_html_in_d_also_matches_a_themed_html(scope):
    """In D an attribute or :lang selector matches <html> itself too (`[data-theme]`, `:lang(hi)`). Scoped as
    `V3 X` it reaches only descendants, and bare V3 (0,2,0) loses on <html> to the theme block V3[data-theme="light"]
    (0,3,0), so each such form needs its compound twin `V3X` (same weight as that block, emitted after it)."""
    sels = g.V3_SCOPES[scope][1]
    for sel in sels:
        rest = sel.removeprefix(R + " ")
        if rest != sel and rest[0] in "[:" and scope not in _HTML_COVERED_BY_BARE_ROOT:
            assert R + rest in sels, f"{scope}: {sel} has no html form {R + rest}"


def test_more_contrast_reaches_a_light_html():
    assert R + "[data-theme]" in g.V3_SCOPES["contrast-more"][1]
    order = list(g.V3_SCOPES)
    assert order.index("contrast-more") > order.index("light")  # equal weight: the later block wins


def test_alias_is_a_var_when_its_target_has_one_else_the_literal():
    t = _tokens(
        semantic={
            "dark": {
                "$type": "color",
                "ink": {
                    "$value": "#EEEBE5",
                    "$extensions": {"prism": {"css-var": "--ink", "scope": "dark"}},
                },
                "ground": {
                    "$value": "{primitive.neutral.1}",
                    "$extensions": {"prism": {"css-var": "--ground", "scope": "dark"}},
                },
                "on": {
                    "$value": "{semantic.dark.ink}",
                    "$extensions": {"prism": {"css-var": "--on", "scope": "dark"}},
                },
            }
        },
        primitive={"neutral": {"$type": "color", "1": {"$value": "#0B0A09"}}},
    )
    dark = _block(g.render_v3_css(t), DARK)
    assert "--ground: #0B0A09;" in dark
    assert "--on: var(--ink);" in dark
    assert '"on": "#EEEBE5"' in g.render_v3_ts(t)  # the app gets values, not var()


def test_an_unknown_scope_fails_the_run():
    t = _tokens(
        x={
            "$type": "number",
            "a": {"$value": 1, "$extensions": {"prism": {"css-var": "--a", "scope": "galaxy"}}},
        }
    )
    with pytest.raises(ValueError, match="galaxy"):
        g.render_v3_css(t)


def test_font_stacks_name_the_next_font_variables():
    t = _tokens(
        font={
            "$type": "fontFamily",
            "text": {
                "$value": ["Anek Latin", "Noto Nastaliq Urdu", "sans-serif"],
                "$extensions": {"prism": {"css-var": "--f-text"}},
            },
        }
    )
    assert (
        "--f-text: var(--font-anek-latin), var(--font-noto-nastaliq-urdu), sans-serif;"
        in g.render_v3_css(t)
    )


def test_a_family_the_root_layout_does_not_load_fails_the_run():
    t = _tokens(
        font={
            "$type": "fontFamily",
            "text": {
                "$value": ["Comic Neue", "sans-serif"],
                "$extensions": {"prism": {"css-var": "--f-text"}},
            },
        }
    )
    with pytest.raises(ValueError, match="--font-comic-neue"):
        g.render_v3_css(t)


def test_a_token_aliasing_its_own_property_gets_the_literal_not_a_cycle():
    t = _tokens(
        semantic={
            "dark": {
                "$type": "color",
                "ink": {
                    "$value": "#EEEBE5",
                    "$extensions": {"prism": {"css-var": "--ink", "scope": "dark"}},
                },
                "focus": {
                    "$value": "{semantic.dark.ink}",
                    "$extensions": {"prism": {"css-var": "--ink", "scope": "dark"}},
                },
            }
        }
    )
    dark = _block(g.render_v3_css(t), DARK)
    assert dark.count("--ink:") == 1 and "--ink: #EEEBE5;" in dark


def test_two_tokens_on_one_property_must_agree():
    t = _tokens(
        x={
            "$type": "number",
            "a": {"$value": 1, "$extensions": {"prism": {"css-var": "--a"}}},
            "b": {"$value": 2, "$extensions": {"prism": {"css-var": "--a"}}},
        }
    )
    with pytest.raises(ValueError, match="both 1 and 2"):
        g.render_v3_css(t)


def test_the_real_file_declares_each_claimed_scope_and_name():
    t = json.loads(g.TOKENS_V3.read_text())
    claims = {
        (scope, n["$extensions"]["prism"]["css-var"])
        for _, n, _ in g.token_leaves(t)
        if n.get("$extensions", {}).get("prism", {}).get("css-var")
        for scope in [
            n["$extensions"]["prism"].get("scope", "root"),
            *n["$extensions"]["prism"].get("overrides", {}),
        ]
    }
    css = g.render_v3_css(t)
    assert len(re.findall(r"^\s+--[\w-]+:", css, re.M)) == len(claims)
    assert "--ink: var(--ink)" not in css  # semantic.*.focus claims --ink: no self-reference


def test_native_values_are_numbers_in_px_and_ms():
    t = _tokens(
        x={"$type": "dimension", "fs": {"$value": {"value": 0.8125, "unit": "rem"}}},
        y={"$type": "duration", "d": {"$value": {"value": 0.2, "unit": "s"}}},
    )
    ts = g.render_v3_ts(t)
    assert '"fs": 13' in ts and '"d": 200' in ts


def test_an_alias_to_a_var_less_token_in_another_scope_is_its_literal():
    t = _tokens(
        semantic={
            "dark": {
                "$type": "color",
                "raw": {"$value": "#0B0A09", "$extensions": {"prism": {"scope": "dark"}}},
            }
        },
        x={
            "$type": "color",
            "edge": {
                "$value": "{semantic.dark.raw}",
                "$extensions": {"prism": {"css-var": "--edge"}},
            },
        },
    )
    assert "--edge: #0B0A09;" in _block(g.render_v3_css(t), R)


@pytest.mark.parametrize("name", ["tokens.ts", "tailwind-preset.ts", "reader.ts", "reader-preset.ts"])
def test_check_fails_when_a_generated_ts_file_is_stale(tmp_path, monkeypatch, capsys, name):
    # A copy of packages/tokens under a fake ROOT, so the real outputs are never touched.
    for p, text in g.render_package().items():
        out = tmp_path / p.relative_to(g.ROOT)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(text)
    package_dir = tmp_path / g.PACKAGE_DIR.relative_to(g.ROOT)
    monkeypatch.setattr(g, "ROOT", tmp_path)
    monkeypatch.setattr(g, "PACKAGE_DIR", package_dir)
    monkeypatch.setattr(g.sys, "argv", ["gen_css.py", "--check"])
    assert g.main() == 0
    (package_dir / "src" / name).write_text("// stale\n")
    assert g.main() == 1
    assert name in capsys.readouterr().err
