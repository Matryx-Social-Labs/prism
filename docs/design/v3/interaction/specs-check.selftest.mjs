#!/usr/bin/env node
// Self-test of specs-check.mjs: a synthetic v3 dir (under the OS temp dir) that is green by construction, then one
// planted fault per rule; each must exit 1 with ONLY that rule's tag. Zero dependencies.
//   node docs/design/v3/interaction/specs-check.selftest.mjs     exit 0 · 1 with each failing case on stderr
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const CHECK = join(import.meta.dirname, 'specs-check.mjs');
const TABLE = `window.PROTO_TABLE = { COLS: ['hover', 'busy'], rows: { 'a-btn': { hover: '--flood-hover', busy: 'J: instant' }, 'b-row': { hover: '--flood-hover', busy: '--t-busy' } } };`;
const ROW_A = '| A button | a-btn | a.md | D [pin](?pin=a-btn:hover): x | J: y |', ROW_B = '| B row | b-row | b.md, a.md | D: x | D [pin](?pin=b-row:busy): y |';
const COUNTS = ['| hover | 2 | 0 | 0 | 0 | 2 |', '| busy | 1 | 0 | 0 | 1 | 2 |'];
const STATES = (rows = [ROW_A, ROW_B], counts = COUNTS, head = '| element | id | spec | hover | busy |') => `# states
${head}
|---|---|---|---|---|
${rows.join('\n')}

Elements: ${rows.length}.

| state | drawn | written only | missing | justified | total |
|---|---|---|---|---|---|
${counts.join('\n')}
`;
const SPEC = (rows) => `# A\n\n## States\n\n| state | what | pin |\n|---|---|---|\n${rows.join('\n')}\n\n## Sizes\n\n?pin=a-btn:hover\n`;
const A = ['| hover | the `--flood-hover` flood | [hover](?pin=a-btn:hover) |', '| busy | does not apply: it is instant | |'];
const B = ['| hover | flood | ?pin=b-row:hover |', '| busy | ring on `--t-busy` | ?pin=b-row:busy |'];
const GOOD = {
  'components/README.md': '# no States here, and that is fine\n', 'components/a.md': SPEC(A), 'components/b.md': SPEC(B),
  'interaction/prototype-table.js': TABLE, 'interaction/states.md': STATES(),
  'interaction/prototype.html': '<section class="c-el" id="a-btn"></section>\n', 'interaction/prototype.js': "h('section', { id: 'x' }); // id=\"b-row\"\n",
  'directions/d/tokens.css': ':root { --flood-hover: 11%; /* --ghost: 1; */ }\n@property --t-busy { syntax: "<time>"; inherits: true; initial-value: 0s; }\n',
};
const bSpec = (row) => ({ 'components/b.md': SPEC([...B, row]) });
const CASES = [
  ['green', {}, null],
  ['green (rows in another order)', { 'interaction/states.md': STATES([ROW_B, ROW_A]) }, null],
  ['green (does not apply — reason)', { 'components/a.md': SPEC([A[0], '| busy | does not apply — it is instant | |']) }, null],
  ['states', { 'components/b.md': SPEC(B).replace('## States', '## State') }, 'states'],
  ['pin', { 'components/b.md': SPEC([B[0], '| busy | ring on `--t-busy` | |']) }, 'pin'],
  ['pin (cited outside States does not count)', { 'components/a.md': SPEC([A[0].replace('?pin=a-btn:hover', 'x'), A[1]]) }, 'pin'],
  ['pin-valid (J: cell)', { 'components/a.md': SPEC([...A, '| busy2 | ?pin=a-btn:busy | |']) }, 'pin-valid'],
  ['pin-valid (no id)', bSpec('| x | ?pin=c-row:hover | |'), 'pin-valid'],
  ['pin-valid (no state)', bSpec('| x | ?pin=b-row:focus | |'), 'pin-valid'],
  ['token', bSpec('| x | `--ghost` | |'), 'token'],
  ['banned (not drawn)', bSpec('| x | in CSS; not drawn | |'), 'banned'],
  ['banned (phase 4a)', bSpec('| x | Phase 4a | |'), 'banned'],
  ['banned (gallery, phase)', bSpec('| x | the gallery, phase 3 | |'), 'banned'],
  ['banned (bare does not apply)', bSpec('| empty | does not apply | |'), 'banned'],
  ['banned (does not apply, as default)', bSpec('| empty | does not apply, as default | |'), 'banned'],
  ['banned (reason not right after)', bSpec('| empty | does not apply (see: x) | |'), 'banned'],
  ['banned (second phrase bare)', bSpec('| empty | does not apply: x; and does not apply | |'), 'banned'],
  ['states-md (no id column)', { 'interaction/states.md': STATES([ROW_A, ROW_B].map((r) => r.replace(/ \| [ab]-\w+ \|/, ' |')), COUNTS, '| element | spec | hover | busy |') }, 'states-md'],
  ['states-md (id twice)', { 'interaction/states.md': STATES([ROW_A, ROW_B, ROW_A], ['| hover | 3 | 0 | 0 | 0 | 3 |', '| busy | 1 | 0 | 0 | 2 | 3 |']) }, 'states-md'],
  ['states-md (id missing)', { 'interaction/states.md': STATES([ROW_A], ['| hover | 1 | 0 | 0 | 0 | 1 |', '| busy | 0 | 0 | 0 | 1 | 1 |']) }, 'states-md'],
  ['states-md (D where the table is J)', { 'interaction/states.md': STATES([ROW_A.replace('J: y', 'D: y'), ROW_B], ['| hover | 2 | 0 | 0 | 0 | 2 |', '| busy | 2 | 0 | 0 | 0 | 2 |']) }, 'states-md'],
  ['states-md (pin of another id)', { 'interaction/states.md': STATES([ROW_A.replace('a-btn:hover', 'b-row:hover'), ROW_B]) }, 'states-md'],
  ['states-md (M cell)', { 'interaction/states.md': STATES([ROW_A, ROW_B.replace('D: x', 'M: x')], ['| hover | 1 | 0 | 1 | 0 | 2 |', COUNTS[1]]) }, 'states-md'],
  ['states-md (second code W)', { 'interaction/states.md': STATES([ROW_A, ROW_B.replace('D: x', 'D: x; the rest W')]) }, 'states-md'],
  ['states-md (count off)', { 'interaction/states.md': STATES(undefined, [COUNTS[0], '| busy | 2 | 0 | 0 | 1 | 2 |']) }, 'states-md'],
  ['states-md (count row missing)', { 'interaction/states.md': STATES(undefined, [COUNTS[0]]) }, 'states-md'],
  ['anchor', { 'interaction/prototype.js': '// no block here\n' }, 'anchor'],
  ['table that never ends (vm timeout)', { 'interaction/prototype-table.js': 'for (;;) {}' }, 'timeout'],
];
const TMP = mkdtempSync(join(tmpdir(), 'specs-check-')), DIR = join(TMP, 'v3');
let bad = 0;
try {
  for (const [name, patch, rule] of CASES) {
    rmSync(DIR, { recursive: true, force: true });
    for (const [p, body] of Object.entries({ ...GOOD, ...patch })) { mkdirSync(dirname(join(DIR, p)), { recursive: true }); writeFileSync(join(DIR, p), body); }
    const r = spawnSync(process.execPath, [CHECK, DIR], { encoding: 'utf8', timeout: 20000 });
    const tags = [...new Set(r.stderr.split('\n').filter((l) => / \S+ /.test(l) && !/^\d+ errors$/.test(l)).map((l) => l.split(' ')[1]))];
    const ok = rule === 'timeout' ? r.status === 1 && /timed out/.test(r.stderr)
      : rule ? r.status === 1 && tags.length === 1 && tags[0] === rule : r.status === 0 && r.stdout.trim() === 'ok' && !r.stderr;
    if (ok) console.log(`PASS ${name}`);
    else { bad++; console.error(`FAIL ${name}: exit ${r.status}, tags [${tags}]\n${r.stderr}${r.stdout}`); }
  }
} finally { rmSync(TMP, { recursive: true, force: true }); }
console.log(`${CASES.length - bad}/${CASES.length} cases`);
process.exit(bad ? 1 : 0);
