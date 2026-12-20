/* Prism v3 · D · the token table and the self-checks (T-082-i-2b). Each check prints one PASS or FAIL line on the page and
   the same line to the console: console.info for a pass, console.error for a fail, so a headless run counts failures as
   errors. (a) ELEMENTS = the element rows of states.md, a block and a verbatim heading for each; (b) every pin in the
   table has a block, a target and a painter; (c) the gate's spoofed devices; (d) backdrop-filter only on the glass
   surfaces; (e) live blur within the caps for this tier and width; (f) ?motion=reduce restates tokens.css's
   reduced-motion values exactly; (g) every --token the table names resolves on this page. Loaded last; declares no
   global. */
'use strict';
{
const K = window.PRISM_KIT, { $, $$, h, TABLE, ELEMENTS, STATES, drawn, PIN, PIN_EL } = K, root = document.documentElement;

/* ---- the table, from the one structure ---- */
function renderTable() {
  const name = id => { const h2 = document.querySelector(`#${id} > h2`); return h2 ? h2.textContent : id; };
  const cell = (id, st) => { const v = TABLE[id][st], j = v.startsWith('J:'); return h('td', { class: j ? 'j' : null }, j ? v : h('a', { href: K.query(id + ':' + st), text: v })); };
  $('#token-table-host').replaceChildren(h('table', { class: 'c-ttab' },
    h('caption', { class: 'vh', text: 'Each element of states.md by its ten states: the tokens a state uses, or J and the reason it has none' }),
    h('thead', {}, h('tr', {}, h('th', { scope: 'col', text: 'Element' }), ...STATES.map(st => h('th', { scope: 'col', text: st })))),
    h('tbody', {}, ...ELEMENTS.map(id => h('tr', {}, h('th', { scope: 'row' }, h('a', { href: '#' + id, text: name(id) })), ...STATES.map(st => cell(id, st)))))));
}

/* ---- reporting ---- */
const said = {};
function report(id, ok, msg) {
  const line = `Self-check ${id}: ${ok ? 'PASS' : 'FAIL'} · ${msg}`, host = $('#selfcheck');
  const el = host.querySelector(`[data-c="${id}"]`) || host.appendChild(h('span', { 'data-c': id }));
  el.textContent = line; el.dataset.ok = String(ok);
  const all = $$('[data-c]', host), bad = all.filter(x => x.dataset.ok === 'false').map(x => x.dataset.c), sum = $('#check-sum');
  sum.textContent = bad.length ? `Self-checks: FAIL ${bad.join(', ')}` : `Self-checks: ${all.filter(x => x.dataset.ok === 'true').length} of ${all.length} PASS`; sum.dataset.ok = String(!bad.length);
  if (said[id] === ok) return; said[id] = ok; // the console hears a verdict once, and again only when it changes
  (ok ? console.info : console.error)('[prototype] ' + line);
}

/* ---- (a) the inventory: states.md's element rows, in order, against ELEMENTS, the blocks and their headings ---- */
function statesRows(md) {
  const lines = md.split('\n'), i = lines.findIndex(l => l.startsWith('| element |'));
  if (i < 0) return [];
  const out = []; for (let j = i + 2; j < lines.length && lines[j].startsWith('|'); j++) out.push(lines[j].split('|')[1].trim());
  return out;
}
async function checkA() {
  let names;
  try { const r = await fetch('states.md', { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); names = statesRows(await r.text()); }
  catch (e) { return report('a', false, `states.md could not be read (${e.message}); serve the page over http`); }
  const bad = [];
  if (names.length !== ELEMENTS.length) bad.push(`states.md has ${names.length} element rows, ELEMENTS ${ELEMENTS.length}`);
  ELEMENTS.forEach((id, i) => {
    const sec = document.getElementById(id), h2 = sec && sec.querySelector(':scope > h2');
    if (!sec || !sec.matches('main .c-el')) bad.push(`no block for ${id}`);
    else if (!h2 || h2.textContent !== names[i]) bad.push(`${id}'s heading "${h2 ? h2.textContent : ''}" is not states.md's "${names[i]}"`);
  });
  $$('main .c-el').forEach(sec => { if (!ELEMENTS.includes(sec.id) && sec.id !== 'token-table') bad.push(`block ${sec.id} is not in ELEMENTS`); });
  report('a', !bad.length, bad.length ? bad.slice(0, 3).join('; ') : `states.md has ${names.length} element rows = ELEMENTS ${ELEMENTS.length}; ${ELEMENTS.length} blocks, every heading verbatim`);
}

/* ---- (b) the pins: every non-J cell has a block, a target and a painter (the pin links and the "not drawn" line are
   generated from the same table, so they are not compared with it) ---- */
function checkB() {
  const bad = [];
  ELEMENTS.forEach(id => {
    const r = TABLE[id], sec = document.getElementById(id); if (!sec) return bad.push(`no block for ${id}`);
    STATES.forEach(st => { if (typeof r[st] !== 'string' || !r[st].trim()) bad.push(`${id}:${st} has no cell`); });
    const want = drawn(id);
    const el = K.pinTarget(sec); if (!el) return bad.push(`${id}: no pin target`);
    want.forEach(st => {
      const own = PIN_EL[id] && PIN_EL[id][st];
      if (!own && !PIN[st]) bad.push(`${id}:${st} has no painter`);
      else if (!own && ['busy', 'done'].includes(st) && !K.seatOf(el)) bad.push(`${id}:${st} needs a seat its target lacks`);
      else if (!own && st === 'error' && !(document.getElementById(el.getAttribute('aria-describedby') || '') || sec.querySelector('.c-err, .c-help'))) bad.push(`${id}:error has no line to say it in`);
    });
  });
  const n = ELEMENTS.reduce((a, id) => a + drawn(id).length, 0), j = ELEMENTS.length * STATES.length - n;
  report('b', !bad.length, bad.length ? bad.slice(0, 3).join('; ') : `${n} pins, each with a block, a target and a painter; ${j} cells J with a reason`);
}

/* ---- (c) the gate, spoofed (advisor §3a): cores are in the case names to show they no longer decide anything ---- */
const UA = {
  android: 'Mozilla/5.0 (Linux; Android 14; SM-A145F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
  ipad: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
  firefox: 'Mozilla/5.0 (Android 14; Mobile; rv:130.0) Gecko/130.0 Firefox/130.0'
};
const GATE = [
  ['Android, 4 GB, 8 cores', { ua: UA.android, deviceMemory: 4, cores: 8, saveData: false }, 'lean'],
  ['Android, 8 GB', { ua: UA.android, deviceMemory: 8, cores: 8, saveData: false }, 'full'],
  ['iPhone, no deviceMemory, 4 cores', { ua: UA.iphone, cores: 4, saveData: false }, 'full'],
  ['iPhone, deviceMemory 2, Save-Data on', { ua: UA.iphone, deviceMemory: 2, saveData: true }, 'full'],
  ['Android, 8 GB, Save-Data on', { ua: UA.android, deviceMemory: 8, saveData: true }, 'lean'],
  ['iPadOS (says Macintosh), deviceMemory 4', { ua: UA.ipad, deviceMemory: 4, saveData: false }, 'full'],
  ['Firefox Android, no deviceMemory', { ua: UA.firefox, saveData: false }, 'lean']
];
function checkC() {
  const bad = GATE.map(([n, o, want]) => { const got = window.prismGate(o); return got === want ? null : `${n}: ${got}, wants ${want}`; }).filter(Boolean);
  report('c', !bad.length, bad.length ? bad.join('; ') : `${GATE.length} spoofed devices, each the tier the advisor names`);
}

/* ---- (d) and (e): measured from every element's computed style, apart from the engine's own count ---- */
const GLASS = '.c-band, .c-mast, .c-lip, .c-toast, dialog.c-pop'; // the seven surfaces: band (lens bar + five), masthead, sheet lip, dialog lip, toast, menu / anchored panel
const liveBf = cs => { const v = cs.backdropFilter || cs.webkitBackdropFilter; return v && v !== 'none'; };
const desc = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.classList.length ? '.' + [...el.classList].join('.') : '');
function topLevel(sel) { // a selector list split at its own commas, never those inside :is() / :not()
  const out = []; let depth = 0, cur = '';
  for (const ch of sel) { if (ch === '(') depth++; if (ch === ')') depth--; if (ch === ',' && !depth) { out.push(cur.trim()); cur = ''; } else cur += ch; }
  return [...out, cur.trim()];
}
function ruleOffenders() { // every rule in the prototype's own sheets that sets a live backdrop-filter names a glass surface as its subject
  const out = [], subj = /(?:\.c-band|\.c-mast|\.c-lip|\.c-toast|dialog\.c-pop)(?:[.:[][^ >+~]*)?$/;
  const walk = rules => [...rules].forEach(r => {
    if (r.cssRules) walk(r.cssRules);
    const v = r.style && (r.style.backdropFilter || r.style.webkitBackdropFilter);
    if (v && v !== 'none' && r.selectorText) topLevel(r.selectorText).filter(x => !subj.test(x)).forEach(x => out.push(x));
  });
  [...document.styleSheets].filter(sh => /\/prototype[^/]*\.css/.test(sh.href || '')).forEach(sh => { try { walk(sh.cssRules); } catch { out.push('unreadable sheet ' + sh.href); } });
  return out;
}
const reader = () => ['(prefers-reduced-transparency: reduce)', '(prefers-contrast: more)', '(forced-colors: active)'].some(q => matchMedia(q).matches);
let measureT = 0;
function measure() {
  // a surface still moving is judged where it lands: ask again once the transitions have run
  if (document.getAnimations().some(a => a instanceof CSSTransition && a.playState === 'running')) { clearTimeout(measureT); measureT = setTimeout(measure, 120); return; }
  const vw = innerWidth, vh = innerHeight, live = [], strays = [];
  $$('body *').forEach(el => {
    const cs = getComputedStyle(el); if (!liveBf(cs)) return;
    if (!el.matches(GLASS)) return strays.push(desc(el));
    if (cs.display === 'none' || cs.visibility === 'hidden' || el.closest('dialog:not([open])')) return;
    const r = el.getBoundingClientRect(), w = Math.min(vw, r.right) - Math.max(0, r.left), ht = Math.min(vh, r.bottom) - Math.max(0, r.top);
    if (w > 0 && ht > 0) live.push(w * ht / (vw * vh) * 100);
  });
  const rules = ruleOffenders();
  report('d', !strays.length && !rules.length, strays.length || rules.length ? 'backdrop-filter outside the glass: ' + [...strays, ...rules].slice(0, 4).join(', ')
    : 'backdrop-filter only on the glass surfaces (band, masthead, lip, toast, menu), in the DOM and in every prototype rule');
  const cap = reader() ? 0 : K.capLayers(), area = live.reduce((a, x) => a + x, 0), one = Math.max(0, ...live), r1 = x => Math.round(x * 10) / 10;
  const ok = live.length <= cap && area <= K.CAP_AREA && one <= K.CAP_ONE;
  const where = `${root.dataset.glass}, ${innerWidth} px${reader() ? ', a reader setting' : ''}`;
  report('e', ok, `${live.length} live of ${cap} allowed · ${r1(area)}% of ${K.CAP_AREA}% · largest ${r1(one)}% of ${K.CAP_ONE}% (${where})`);
}
/* ---- (f) prototype.css's html[data-motion="reduce"] block = tokens.css's prefers-reduced-motion block, name for name ---- */
function declared(test) { // every custom property set by a style rule that test() accepts, across the page's sheets
  const out = {};
  const walk = (rules, inRm) => [...rules].forEach(r => {
    const rm = inRm || (r.media && /prefers-reduced-motion/.test(r.media.mediaText));
    if (r.cssRules) walk(r.cssRules, rm);
    if (r.style && test(r, rm)) [...r.style].filter(n => n.startsWith('--')).forEach(n => { out[n] = r.style.getPropertyValue(n).trim(); });
  });
  [...document.styleSheets].forEach(sh => { try { walk(sh.cssRules, false); } catch { out['unreadable ' + sh.href] = '?'; } });
  return out;
}
function checkF() {
  const tok = declared((r, rm) => rm && /\/tokens\.css/.test(r.parentStyleSheet.href || ''));
  const pro = declared(r => r.selectorText === 'html[data-motion="reduce"]');
  const names = [...new Set([...Object.keys(tok), ...Object.keys(pro)])].sort();
  const bad = names.filter(n => tok[n] !== pro[n]).map(n => `${n}: tokens.css ${tok[n] ?? 'none'}, prototype ${pro[n] ?? 'none'}`);
  if (!Object.keys(tok).length) bad.push("tokens.css's reduced-motion block was not found");
  report('f', !bad.length, bad.length ? bad.slice(0, 3).join('; ') : `?motion=reduce restates all ${names.length} reduced-motion values of tokens.css, the same`);
}
/* ---- (g) every --name in the table is a property this page sets: a renamed or dropped token fails here, loudly ---- */
function checkG() {
  const names = [...new Set(ELEMENTS.flatMap(id => STATES.map(st => TABLE[id][st])).join(' ').match(/--[a-z0-9-]+/g))];
  const probes = [root, $('#bar')]; // --lo / --lh / --lr are set per [data-lens], not on the root
  const missing = names.filter(n => !probes.some(el => getComputedStyle(el).getPropertyValue(n).trim()));
  report('g', !missing.length, missing.length ? `${missing.length} table tokens resolve to nothing: ${missing.slice(0, 6).join(', ')}` : `all ${names.length} tokens the table names resolve on this page`);
}
K.blurHooks.push(() => { clearTimeout(measureT); measureT = setTimeout(measure, 60); }); // after every count, once things settle

document.addEventListener('DOMContentLoaded', () => {
  ['a', 'b', 'c', 'd', 'e', 'f', 'g'].forEach(id => $('#selfcheck').append(h('span', { 'data-c': id, text: `Self-check ${id}: running` }))); // printed in order, whichever ends first
  renderTable(); checkB(); checkC(); checkF(); checkG(); // (b) before a ?pin= repaints a block (a filtered list, a skeleton) and its target goes
  document.fonts.ready.then(() => requestAnimationFrame(() => requestAnimationFrame(checkA))); // (d) and (e) run after every blur count, once the caps are applied
});
}
