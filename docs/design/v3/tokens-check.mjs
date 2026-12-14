#!/usr/bin/env node
// Checks design/tokens.v3.json against direction D's tokens.css, and prints the WCAG 2.x contrast of every
// text-on-ground pair system.md §3 says is used, in both themes. Zero dependencies.
//   node docs/design/v3/tokens-check.mjs     exit 0 clean · 1 drift, an unclaimed property, a failing ratio or halo,
//   or a literal Urdu leading or a literal mask in D's CSS
// Lengths compare at rem = 16px (the JSON's rem against D's px); a root font size other than 16 is not modelled.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const CSS_SRC = readFileSync(join(HERE, 'directions/d/tokens.css'), 'utf8');
const UI_SRC = readFileSync(join(HERE, 'directions/d/ui.js'), 'utf8'); // lens shapes are drawn there, not in tokens.css
const TOKENS = JSON.parse(readFileSync(join(HERE, '../../../design/tokens.v3.json'), 'utf8'));

// Custom properties no token claims, on purpose: runtime or local plumbing, not design values.
const EXEMPT = {
  '--lh': 'short name for the current lens hue, set per [data-lens] from the --lens-* tokens',
  '--lr': 'short name for the current lens rim, set per [data-lens]',
  '--lo': 'short name for the current lens chosen name, set per [data-lens]',
  '--seat-h': "the drop's hue while it travels (a registered property the transition animates)",
  '--seat-r': "the drop's rim while it travels (a registered property the transition animates)",
  '--rr': "the focus ring's room, calc(--ring + --ring-offset + --ring-halo), local to the five's row and the chip row",
};
const TEXT = 4.5, NON_TEXT = 3;
// a name on the glass over a worst backdrop: 4.5 plus the 0.8 the drop's lit rim takes off in pixels at worst (measure.md
// "Fix round": slot-6 chosen on #fff in dark, model 6.09, pixel 5.31). The floor that keeps the fill and the tone map
// from drifting: without the tone map, or with a thinner fill, these rows fail. The 0.8 is pixels, not this model: it
// holds only for the drop's rim it was measured with (component.seat.rim-width, every primitive.lens.*.*.rim and
// semantic.*.clear.rim, as GLASS_RIMS). When those change, re-measure the pixels (measure.md "Fix round", m1-tone) and update both;
// the report prints a reminder until they agree.
const GLASS_TEXT = 5.3;
const GLASS_RIMS = '1.25px #FFE2EB #F3BB8E #B4F3C8 #9DF9FF #8FC9F6 #E0D4FF #D63D85 #914F01 #00921C #006F75 #0181C6 #7D4DBE #FFFFFF9E #16151380';

// ---- 1. tokens.css: custom properties per block ----
const SCOPES = [
  ['root', (c) => c === ':root'],
  ['dark', (c) => c === ':root, [data-theme="dark"]'],
  ['light', (c) => c === '[data-theme="light"]'],
  ['linear', (c) => c.startsWith('@supports (transition-timing-function')],
  ['p3', (c) => c.includes('color-gamut: p3')],
  ['contrast-more', (c) => c.includes('prefers-contrast: more')],
  ['reduced-motion', (c) => c.includes('prefers-reduced-motion')],
  ['indic', (c) => c.startsWith(':lang(hi)')],
  ['urdu', (c) => c === ':lang(ur)'],
  ['latin', (c) => c === '[lang]:lang(en)'],
  ['narrow', (c) => c.includes('max-width: 374px')],
];
const scopeOf = (ctx) => (SCOPES.find(([, test]) => test(ctx)) ?? [ctx])[0];

// Expects plain CSS: rules at the top level or inside at-rule blocks, no CSS nesting inside a rule, and no ; { } in strings.
function parseCss(src) {
  const vars = {}, stack = [];
  let buf = '';
  for (const ch of src.replace(/\/\*[\s\S]*?\*\//g, '')) {
    if (ch === '{') { stack.push(buf.trim()); buf = ''; }
    else if (ch === '}') {
      const scope = scopeOf(stack.join(' > '));
      for (const [, name, value] of buf.matchAll(/(?:^|[;\s])(--[\w-]+)\s*:\s*([^;]+)/g)) (vars[scope] ??= {})[name] = value.trim();
      stack.pop(); buf = '';
    } else buf += ch;
  }
  return vars;
}
const css = parseCss(CSS_SRC);
const cssValue = (name, chain) => {
  const scope = chain.find((s) => css[s]?.[name] != null);
  return scope && css[scope][name].replace(/var\((--[\w-]+)\)/g, (m, n) => cssValue(n, chain) ?? m);
};

// ---- 2. the JSON: tokens, inherited $type, aliases ----
const tokens = [];
(function walk(node, path, type) {
  type = node.$type ?? type;
  if ('$value' in node || node.$extensions?.prism?.css !== undefined) return tokens.push({ path: path.join('.'), node, type });
  for (const [k, v] of Object.entries(node)) if (!k.startsWith('$') && v && typeof v === 'object') walk(v, [...path, k], type);
})(TOKENS, [], undefined);
const byPath = new Map(tokens.map((t) => [t.path, t.node]));

function resolve(v) {
  if (typeof v === 'string') {
    const alias = v.match(/^\{(.+)\}$/);
    if (!alias) return v;
    const target = byPath.get(alias[1]);
    if (!target) throw new Error(`unresolved alias ${v}`);
    return resolve(target.$value ?? target.$extensions.prism.css);
  }
  if (Array.isArray(v)) return v.map(resolve);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolve(x)]));
  return v;
}
function toCss(v, type) {
  if (type === 'cubicBezier' && Array.isArray(v)) return `cubic-bezier(${v.join(', ')})`;
  if (type === 'fontFamily') return [].concat(v).join(', ');
  if (type === 'shadow') return [v.offsetX, v.offsetY, v.blur, ...(v.spread.value ? [v.spread] : []), v.color].map((x) => toCss(x)).join(' ');
  if (v && typeof v === 'object' && 'unit' in v) return `${v.value}${v.unit}`;
  return String(v);
}

// ---- 3. drift: px<->rem at 16, hex case and length, rgb()<->8-digit hex, number formatting, quotes, spacing ----
const byte = (n) => Math.round(n).toString(16).padStart(2, '0');
const expand = (h) => {
  if (h.length === 5 || h.length === 7) throw new Error(`#${h} is not a colour: hex has 3, 4, 6 or 8 digits`);
  return (h.length <= 4 ? [...h].map((c) => c + c).join('') : h).padEnd(8, 'f');
};
function norm(s) {
  return String(s).toLowerCase()
    .replace(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*(?:[/,]\s*([\d.]+)\s*)?\)/g,
      (m, r, g, b, a = '1') => '#' + [r, g, b].map(byte).join('') + byte(a * 255))
    .replace(/#([0-9a-f]{3,8})\b/g, (m, h) => '#' + expand(h))
    .replace(/(\d*\.?\d+)rem\b/g, (m, n) => `${n * 16}px`)
    .replace(/(?<![#\w.-])(-?\d*\.?\d+)/g, (m, n) => String(parseFloat(n)))
    .replace(/(?<![\w.])0px\b/g, '0')
    .replace(/["']/g, '').replace(/\s*([,()/])\s*/g, '$1').replace(/\s+/g, ' ').trim();
}

const drift = [], claimed = new Set(), unmapped = [];
for (const { path, node, type } of tokens) {
  const p = node.$extensions?.prism;
  if (!p?.['css-var']) {
    if (path.startsWith('semantic.') && type === 'color') drift.push(`${path}: a semantic colour with no css-var`);
    else unmapped.push(path);
    continue;
  }
  const name = p['css-var'], base = p.scope ?? 'root', theme = base === 'light' ? 'light' : 'dark';
  for (const [scope, raw] of [[base, node.$value ?? p.css], ...Object.entries(p.overrides ?? {})]) {
    claimed.add(`${scope}|${name}`);
    if (css[scope]?.[name] == null) { drift.push(`${path}: ${name} is not declared in ${scope}`); continue; }
    const got = norm(toCss(resolve(raw), type));
    const chain = [...new Set([scope, base, theme, 'root'])];
    if (got !== norm(css[scope][name]) && got !== norm(cssValue(name, chain))) drift.push(`${path} [${scope}] ${name}: json ${got} | css ${norm(cssValue(name, chain))}`);
  }
}
const unclaimed = Object.entries(css).flatMap(([scope, decls]) =>
  Object.keys(decls).filter((n) => !claimed.has(`${scope}|${n}`) && !EXEMPT[n]).map((n) => `${n} (${scope})`));
// no custom property to check against: primitives reached through an alias are checked by that alias, shapes against ui.js
const aliased = new Set(JSON.stringify(TOKENS).match(/\{[\w.-]+\}/g).map((a) => a.slice(1, -1)));
// a breakpoint (prism.query) lives in an @container query, where no custom property can stand
const unchecked = unmapped.filter((path) => !aliased.has(path) && !path.startsWith('primitive.lens.shape.') && !byPath.get(path).$extensions?.prism?.query);
// so each breakpoint is checked against its query: its value stands in an @container query in D's CSS
const QUERIES = readdirSync(join(HERE, 'directions/d')).filter((f) => f.endsWith('.css'))
  .flatMap((f) => readFileSync(join(HERE, 'directions/d', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').match(/@container[^{]*/g) ?? []).join('\n');
for (const [path, node] of byPath) {
  const v = node.$extensions?.prism?.query && node.$value, at = v && `${v.value}${v.unit}`;
  if (at && !new RegExp(`(?<![\\w.])${at.replace('.', '\\.')}\\b`).test(QUERIES)) drift.push(`${path}: ${at} stands in no @container query in directions/d`);
}

// lens shapes: the JSON's rulings against what ui.js draws
function shapeOf(el, attrs) {
  if (el === 'circle') return 'circle';
  if (el === 'rect') {
    const [w, h] = ['width', 'height'].map((k) => +attrs.match(new RegExp(`${k}="([\\d.]+)"`))[1]);
    const rx = +(attrs.match(/rx="([\d.]+)"/) ?? [0, 0])[1];
    if (rx * 2 >= Math.min(w, h)) return 'capsule'; // the control's shape: never a lens's (DESIGN.md Shape)
    return w === h ? 'square' : w < h ? 'rect-portrait' : 'rect-landscape';
  }
  if (/A/.test(attrs)) return 'arc';
  const n = (attrs.match(/[MLH]/g) ?? []).length;
  return { 4: 'diamond', 6: 'hexagon' }[n] ?? `${n}-gon`;
}
const [from, to] = [UI_SRC.indexOf('var SHAPE'), UI_SRC.indexOf('var KNOWN')];
const shapes = from < 0 || to < from ? [] : [...UI_SRC.slice(from, to).matchAll(/'?([\w-]+)'?:\s*\['<(\w+)([^>]*)>'/g)];
if (!shapes.length) drift.push('ui.js: no lens shapes found between var SHAPE and var KNOWN');
for (const [, lens, el, attrs] of shapes) {
  const key = `shape:${lens}`, drawn = shapeOf(el, attrs);
  const ruled = byPath.get(`primitive.lens.shape.${lens}`)?.$value ?? '(no shape)';
  if (drawn !== ruled) drift.push(`${key}: ui.js draws ${drawn}, json says ${ruled}`);
}

// ---- 4. contrast (WCAG 2.x relative luminance; an alpha colour is composited over the ground stated after >) ----
const rgba = (hex) => { const h = norm(hex).slice(1); return [0, 2, 4, 6].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); };
const over = (fg, bg) => fg.slice(0, 3).map((c, i) => c * fg[3] + bg[i] * (1 - fg[3])).concat(1);
const lum = (c) => c.slice(0, 3).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
// the glass's tone map (semantic.<theme>.glass-tone, last in the bar's backdrop-filter) on an opaque backdrop: CSS
// brightness() and contrast() on the sRGB channels, clamped; blur and saturate leave pure black and white as they are
function tone(theme, c) {
  const css = resolve(`{semantic.${theme}.glass-tone}`);
  const ops = [...css.matchAll(/(brightness|contrast)\(([\d.]+)\)/g)];
  if (ops.map((m) => m[0]).join(' ') !== css.trim()) throw new Error(`${theme} glass-tone ${css}: only brightness() and contrast() are modelled`);
  return ops.reduce((v, [, fn, a]) => v.slice(0, 3).map((x) => Math.min(1, Math.max(0, fn === 'brightness' ? x * a : (x - 0.5) * a + 0.5)))
    .concat(1), c);
}
// a literal hex is a worst-case backdrop; `~#hex` is that backdrop as the glass sees it, through the tone map
const colour = (theme, key) => key.startsWith('~') ? tone(theme, rgba(key.slice(1))) : rgba(key.startsWith('#') ? key : resolve(`{semantic.${theme}.${key}}`));
const layered = (theme, keys) => {
  const layers = keys.split('>').map((k) => colour(theme, k.trim()));
  if (layers.at(-1)[3] !== 1) throw new Error(`${theme} ${keys}: the bottom ground must be opaque`);
  return layers.reduceRight((bg, fg) => over(fg, bg));
};

const LENSES = ['health', 'policy', 'markets', 'slot-5', 'slot-6', 'cyber'];
const PAIRS = [ // [what, foreground, background (a > b: a over b), required]
  ...['ink', 'ink-2', 'ink-3'].flatMap((fg) => ['ground', 'raised', 'raised-2'].map((bg) => [`${fg} on ${bg}`, fg, bg, TEXT])),
  ['main button: ground on ink', 'ground', 'ink', TEXT],
  ['main button pressed: ground on ink-2', 'ground', 'ink-2', TEXT],
  ['chosen name (Reader): on-glass on glass-solid', 'on-glass', 'glass.solid', TEXT],
  ['resting name: on-glass-2 on glass-solid', 'on-glass-2', 'glass.solid', TEXT],
  ['chosen name (Reader): on-glass on glass over ground', 'on-glass', 'glass.fill > ground', TEXT],
  ['resting name: on-glass-2 on glass over ground', 'on-glass-2', 'glass.fill > ground', TEXT],
  ...LENSES.flatMap((l) => ['ground', 'raised'].map((bg) => [`${l} hue on ${bg}`, `lens.${l}.hue`, bg, TEXT])),
  ...LENSES.map((l) => [`${l} chosen name on the drop, solid bar`, `lens.${l}.on`, 'seat.base > glass.solid', TEXT]),
  ...LENSES.map((l) => [`${l} chosen name on the drop, glass over ground`, `lens.${l}.on`, 'seat.base > glass.fill > ground', TEXT]),
  ...LENSES.map((l) => [`${l} rim on ground (non-text)`, `lens.${l}.rim`, 'ground', NON_TEXT]),
  ['Reader clear rim on ground (non-text)', 'clear.rim', 'ground', NON_TEXT],
  // the glass over its worst backdrops, pure black and pure white, as the tone map leaves them (measure.md §1). The
  // rendered pixels run up to 0.8 lower than this model at the drop's lit rim, so these need GLASS_TEXT, not 4.5
  ...['#000000', '#ffffff'].flatMap((bd) => [
    [`resting name: on-glass-2 on glass over ${bd}`, 'on-glass-2', `glass.fill > ~${bd}`, GLASS_TEXT],
    [`chosen name (Reader): on-glass on glass over ${bd}`, 'on-glass', `seat.base > glass.fill > ~${bd}`, GLASS_TEXT],
    ...LENSES.map((l) => [`${l} chosen name on the drop, glass over ${bd}`, `lens.${l}.on`, `seat.base > glass.fill > ~${bd}`, GLASS_TEXT]),
  ]),
  // the search field's edge against what is either side of it, the ground and its own fill (1.4.11: a control's boundary)
  ['search field edge: ink-3 on ground (non-text)', 'ink-3', 'ground', NON_TEXT],
  ['search field edge: ink-3 on raised, its fill (non-text)', 'ink-3', 'raised', NON_TEXT],
  // the open sheet against the scrimmed page around it (ruling X8): in light its face, the scrim set to the least that
  // holds 3:1; in dark no scrim lifts raised-2 to 3:1 over black (1.24 at most), so there its ink-3 hairline holds it.
  // A theme's figure under `-` is printed, not required. The scrim's own tone against the ground is not a subject
  ['sheet face: raised-2 on scrim over ground (non-text)', 'raised-2', 'scrim > ground', { light: NON_TEXT }],
  ['sheet edge: ink-3 on scrim over ground (non-text)', 'ink-3', 'scrim > ground', { dark: NON_TEXT }],
  ['focus ring on ground (non-text)', 'focus', 'ground', NON_TEXT],
  // the ring stands on its ground halo (--ring-halo) over anything else; these are the surfaces it is drawn on
  ...['raised', 'raised-2', 'glass.solid', 'glass.fill > ~#000000', 'glass.fill > ~#ffffff'].map((bg) => [`focus ring on ${bg.replace('~', 'toned ')} (non-text)`, 'focus', bg, NON_TEXT]),
];
const failing = [];
// the focus halo: every focus rule that draws a box-shadow draws it in the ground, ring-halo wide, and ring-halo is at
// least 1 px. The ring's 3:1 over a photograph, a pane or the drop rests on it (measure.md §2), so the table's ring rows
// hold only while this does.
const CSS_PLAIN = CSS_SRC.replace(/\/\*[\s\S]*?\*\//g, '');
const halos = [...CSS_PLAIN.matchAll(/([^{}]*:focus-visible[^{}]*)\{([^}]*)\}/g)].filter(([, , b]) => /box-shadow:(?!\s*none)/.test(b));
if (halos.length < 2) failing.push(`focus halo: ${halos.length} focus rules draw one (the ring's and the bar's lines expected)`);
for (const [, sel, body] of halos) if (!/box-shadow:[^;]*var\(--ring-halo\)[^;]*var\(--ground\)/.test(body)) failing.push(`focus halo: ${sel.trim().slice(0, 60)} does not draw ring-halo in the ground`);
const halo = parseFloat(norm(css.root?.['--ring-halo'] ?? '0'));
if (!(halo >= 1)) failing.push(`focus halo: --ring-halo is ${css.root?.['--ring-halo']}, needs at least 1px`);
// Urdu leading: a rule in D's CSS whose selector names :lang(ur) sets line-height only through a --lh-* token, never a
// literal (a literal there beat the token twice: code review, phase 2b). Checks line-height and the font shorthand's /x.
const D_DIR = join(HERE, 'directions/d');
for (const file of readdirSync(D_DIR).filter((f) => f.endsWith('.css')).sort()) {
  const src = readFileSync(join(D_DIR, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [, sel, body] of src.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    if (!sel.includes(':lang(ur)')) continue;
    for (const [decl, prop, value] of body.matchAll(/(?<![-\w])(line-height|font)\s*:\s*([^;]+)/g)) {
      const literal = prop === 'line-height' ? !/^var\(--lh-[\w-]+\)$/.test(value.trim()) : /\/\s*[\d.]/.test(value);
      if (literal) failing.push(`Urdu leading: ${file} ${sel.trim()} { ${decl.trim()} }: use a --lh-* token`);
    }
  }
  // a page's mask is a token's custom property, never a literal gradient: a literal in search.css overrode the pane's
  // token unseen (final review H1). tokens.css holds the masks themselves
  if (file === 'tokens.css') continue;
  for (const [decl, value] of src.matchAll(/(?<![\w])(?:-webkit-)?mask-image\s*:\s*([^;}]+)/g))
    if (!/^var\(--[\w-]+\)$/.test(value.trim())) failing.push(`mask: ${file} { ${decl.trim().slice(0, 70)} }: use a token's var()`);
}
const rows = PAIRS.map(([what, fg, bg, need]) => { // need: a ratio for both themes, or { dark, light } for one or each
  const by = typeof need === 'number' ? { dark: need, light: need } : need;
  const [d, l] = ['dark', 'light'].map((t) => { const b = layered(t, bg); return ratio(over(colour(t, fg), b), b); });
  const ok = !(d < (by.dark ?? 0)) && !(l < (by.light ?? 0));
  const req = by.dark === by.light ? by.dark : `${by.dark ?? '-'} / ${by.light ?? '-'}`;
  if (!ok) failing.push(`${what}: dark ${d.toFixed(2)}, light ${l.toFixed(2)}, needs ${req}`);
  return `| ${what} | ${d.toFixed(2)} | ${l.toFixed(2)} | ${req} | ${ok ? 'yes' : '**no**'} |`;
});

// ---- 5. report ----
const list = (title, xs) => console.log(`\n${title}: ${xs.length}${xs.map((x) => `\n- ${x}`).join('')}`);
console.log(`# tokens.v3.json against d/tokens.css\n\n${tokens.length} tokens · ${claimed.size} custom properties claimed (scope and name) · ${Object.keys(EXEMPT).length} exempt`);
console.log(`not drift-checked: ${unchecked.length} (no custom property in D's CSS)`);
list('Drift', drift);
list('Unclaimed custom properties', unclaimed);
console.log(`\n## Contrast (WCAG 2.x)\n\n| pair | dark | light | required | pass |\n|---|---|---|---|---|\n${rows.join('\n')}`);
list('\nFailing ratios', failing);
const rimsNow = [toCss(byPath.get('component.seat.rim-width').$value),
  ...tokens.filter((t) => /^(primitive\.lens\.\w+\.[\w-]+|semantic\.\w+\.clear)\.rim$/.test(t.path)).map((t) => t.node.$value)].join(' ');
if (rimsNow !== GLASS_RIMS) console.log(`\nReminder: the drop's rim tokens differ from the ones GLASS_TEXT was measured with; re-measure the pixels.\n- measured ${GLASS_RIMS}\n- now      ${rimsNow}`);
process.exit(drift.length || unclaimed.length || failing.length ? 1 : 0);
