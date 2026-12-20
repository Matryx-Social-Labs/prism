#!/usr/bin/env node
// Checks the components' `## States` sections and states.md against the reference prototype's control x state table
// (interaction/prototype-table.js, window.PROTO_TABLE). Zero dependencies.
//   node docs/design/v3/interaction/specs-check.mjs [v3-dir]     exit 0 prints "ok" · 1 with one stderr line per error
// [v3-dir] defaults to this file's docs/design/v3; it must hold components/, interaction/states.md,
// interaction/prototype-table.js, interaction/prototype.html and .js, and directions/d/tokens.css (so a test can run it
// on a copy: specs-check.selftest.mjs does).
// The rules, each error's tag:
//   states    every components/*.md but README.md has a `## States` section (to the next `## ` heading)
//   pin       for each states.md row, its primary spec (the first .md its spec cell names) cites `?pin=<id>:<state>`
//             in that section for every state the table draws for that id (a cell not starting "J:")
//   pin-valid every `?pin=` anywhere in a spec names a table id, a table column, and a cell that is not "J:"
//   token     every `--name` written in a States section is a custom property of directions/d/tokens.css
//   banned    a States section never says "not drawn", "phase 4a", "in CSS; not drawn" or "gallery, phase"; and
//             every "does not apply" is followed at once (one space allowed) by ":", "—" or "–" and then words
//             ("does not apply: it is instant" passes; "does not apply", "…, as default", "… on its own: x" fail)
//   states-md states.md's element table has an `id` column naming each table id exactly once (any order); a cell is
//             D exactly when the table draws one of its column's states ("selected / current" → selected,
//             "arrive / leave" → arrive or leave) and any ?pin= in it is that id and one of those states; no M or W
//             cell; and its count table equals the cells it counts (a cell counts by its first letter; "—" is not
//             counted; a state column's count row is the one named by the column's first word)
//   anchor    every table id is a block id (id="<id>") in interaction/prototype.html or prototype.js
// Does NOT check which columns or rows a spec's table has: extra rows (locked, loading) and two tables are fine.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const errors = [];
const fail = (file, line, rule, msg) => errors.push(`${relative(process.cwd(), join(ROOT, file))}:${line} ${rule} ${msg}`);

const sandbox = { window: {} };
vm.runInNewContext(read('interaction/prototype-table.js'), sandbox, { timeout: 2000 });
const { COLS, rows: TABLE } = sandbox.window.PROTO_TABLE;
const IDS = Object.keys(TABLE);
const isJ = (cell) => String(cell).startsWith('J:');

const PROPS = new Set(read('directions/d/tokens.css').replace(/\/\*[\s\S]*?\*\//g, '').match(/--[\w-]+(?=\s*:)|(?<=@property\s+)--[\w-]+/g));

// ---- the specs: each file's States section as [lineNo, text] pairs ----
const SPECS = readdirSync(join(ROOT, 'components')).filter((f) => f.endsWith('.md') && f !== 'README.md').sort();
const section = {};
for (const f of SPECS) {
  const lines = read(`components/${f}`).split('\n');
  const start = lines.findIndex((l) => /^## States\s*$/.test(l));
  lines.forEach((l, i) => { for (const [, id, st] of l.matchAll(/\?pin=([\w-]+):([\w-]+)/g)) {
    if (!TABLE[id]) fail(`components/${f}`, i + 1, 'pin-valid', `?pin=${id}:${st}: no such id in prototype-table.js`);
    else if (!COLS.includes(st)) fail(`components/${f}`, i + 1, 'pin-valid', `?pin=${id}:${st}: no such state column`);
    else if (isJ(TABLE[id][st])) fail(`components/${f}`, i + 1, 'pin-valid', `?pin=${id}:${st}: the table justifies it (J:), nothing is pinned`);
  } });
  if (start < 0) { fail(`components/${f}`, 1, 'states', 'no `## States` section'); continue; }
  const end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  section[f] = lines.slice(start, end < 0 ? lines.length : end).map((text, i) => [start + 1 + i, text]);
}

const BANNED = ['not drawn', 'phase 4a', 'in css; not drawn', 'gallery, phase'];
for (const [f, lines] of Object.entries(section)) {
  for (const [n, text] of lines) {
    for (const name of text.match(/(?<![\w-])--[a-z][\w-]*/gi) ?? [])
      if (!PROPS.has(name)) fail(`components/${f}`, n, 'token', `${name} is not a custom property in directions/d/tokens.css`);
    const low = text.toLowerCase();
    for (const b of BANNED) if (low.includes(b)) fail(`components/${f}`, n, 'banned', `"${b}"`);
    if (/does not apply(?! ?[:—–] *\w)/.test(low)) fail(`components/${f}`, n, 'banned', '"does not apply" not followed by ":", "—" or "–" and its reason');
  }
}

// ---- states.md ----
const MD = 'interaction/states.md', md = read(MD).split('\n');
const cellsOf = (l) => l.split('|').slice(1, -1).map((c) => c.trim());
const head = md.findIndex((l) => l.startsWith('| element |'));
if (head < 0) fail(MD, 1, 'states-md', 'no "| element |" table');
else {
  const cols = cellsOf(md[head]), idCol = cols.indexOf('id'), specCol = cols.indexOf('spec'), seen = new Set();
  if (idCol < 0) fail(MD, head + 1, 'states-md', 'the element table has no `id` column');
  const stateCols = cols.map((c, i) => [c, i]).filter(([c]) => !['element', 'spec', 'id'].includes(c));
  const tally = Object.fromEntries(stateCols.map(([c]) => [c, { D: 0, W: 0, M: 0, J: 0 }]));
  let k = 0;
  for (let i = head + 2; i < md.length && md[i].startsWith('|'); i++, k++) {
    const cells = cellsOf(md[i]), id = cells[idCol];
    if (!TABLE[id]) { fail(MD, i + 1, 'states-md', `row ${k + 1} (${cells[0]}): no table id ${id}`); continue; }
    if (seen.has(id)) fail(MD, i + 1, 'states-md', `${id}: a second row`);
    seen.add(id);
    for (const [c, j] of stateCols) {
      const cell = cells[j] ?? '', code = cell.replace(/^\*+/, '')[0], keys = c.split(' / ').filter((s) => COLS.includes(s));
      if (keys.some((s) => !isJ(TABLE[id][s])) !== (code === 'D')) fail(MD, i + 1, 'states-md', `${id} ${c}: "${code}", the table ${code === 'D' ? 'draws none of' : 'draws'} ${keys.join(' / ')}`);
      for (const [, pid, st] of cell.matchAll(/\?pin=([\w-]+):([\w-]+)/g))
        if (pid !== id || !keys.includes(st)) fail(MD, i + 1, 'states-md', `${id} ${c}: cites ?pin=${pid}:${st}`);
      if (/(?<![\w'’-])[MW](?![\w'’-])/.test(cell)) fail(MD, i + 1, 'states-md', `${id} ${c}: an M or W cell ("${cell.slice(0, 40)}")`);
      if (code in tally[c]) tally[c][code]++;
      else if (cell !== '—') fail(MD, i + 1, 'states-md', `${id} ${c}: no D, W, M, J or — code`);
    }
    const spec = (cells[specCol] ?? '').match(/[\w-]+\.md/)?.[0];
    if (!spec) { fail(MD, i + 1, 'states-md', `${id}: no spec named`); continue; }
    if (!section[spec]) { if (!SPECS.includes(spec)) fail(MD, i + 1, 'states-md', `${id}: ${spec} is not a spec`); continue; }
    const cited = new Set(section[spec].flatMap(([, t]) => [...t.matchAll(/\?pin=([\w-]+:[\w-]+)/g)].map((m) => m[1])));
    for (const st of COLS) if (!isJ(TABLE[id][st]) && !cited.has(`${id}:${st}`))
      fail(`components/${spec}`, section[spec][0][0], 'pin', `cites no ?pin=${id}:${st} (states.md:${i + 1})`);
  }
  for (const id of IDS) if (!seen.has(id)) fail(MD, head + 1, 'states-md', `no row for table id ${id}`);
  // the count table: | state | drawn | written only | missing | justified | total |
  const ch = md.findIndex((l) => l.startsWith('| state |'));
  const elems = md.findIndex((l) => /^Elements: \d+/.test(l));
  if (elems >= 0 && +md[elems].match(/\d+/)[0] !== k) fail(MD, elems + 1, 'states-md', `"Elements: ${md[elems].match(/\d+/)[0]}", the table has ${k} rows`);
  if (ch < 0) fail(MD, head + 1, 'states-md', 'no "| state |" count table');
  else {
    const letter = cellsOf(md[ch]).map((c) => ({ drawn: 'D', written: 'W', missing: 'M', justified: 'J', total: 'total' })[c.split(' ')[0]]);
    const counted = new Map();
    for (let i = ch + 2; i < md.length && md[i].startsWith('|'); i++) counted.set(cellsOf(md[i])[0], [i, cellsOf(md[i])]);
    for (const [c] of stateCols) {
      const name = c.split(/[\s/]/)[0], t = tally[c], got = counted.get(name);
      if (!got) { fail(MD, ch + 1, 'states-md', `no count row for ${name}`); continue; }
      const want = { ...t, total: t.D + t.W + t.M + t.J };
      letter.forEach((L, j) => { if (L && +got[1][j] !== want[L]) fail(MD, got[0] + 1, 'states-md', `${name} ${cellsOf(md[ch])[j]}: says ${got[1][j]}, the table has ${want[L]}`); });
    }
  }
}

// ---- every table id is a block of the prototype ----
const SRC = read('interaction/prototype.html') + read('interaction/prototype.js');
for (const id of IDS) if (!SRC.includes(`id="${id}"`)) fail('interaction/prototype.html', 1, 'anchor', `no block id="${id}" (prototype.html or prototype.js)`);

if (errors.length) { for (const e of errors) console.error(e); console.error(`${errors.length} errors`); process.exit(1); }
console.log('ok');
