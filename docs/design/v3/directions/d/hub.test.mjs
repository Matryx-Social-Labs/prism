// node --test docs/design/v3/directions/d/hub.test.mjs (after npm ci at the repo root)
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(new URL('../../../../../web/package.json', import.meta.url));
const { JSDOM } = require('jsdom');
const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');

function hub(t, query, prepare) {
  const { window } = new JSDOM(read('hub.html'), {
    url: 'https://example.test/hub.html?' + query, runScripts: 'outside-only', pretendToBeVisual: true
  });
  t.after(() => window.close());
  const doc = window.document;
  window.ResizeObserver = class { observe() {} };
  window.matchMedia = () => ({ matches: false, addEventListener() {} });
  doc.fonts = new window.EventTarget();
  for (const script of doc.querySelectorAll('script[src]')) window.eval(read(script.getAttribute('src')));
  prepare?.(window.HUB);
  window.P.apply();
  window.UI.hub(doc.getElementById('app'));
  return doc;
}

test('Kannada keeps its own controls and the actual Politics headlines in their original language', t => {
  const doc = hub(t, 'kind=sector&lang=kn');
  const { P, HUB } = doc.defaultView;
  assert.equal(doc.documentElement.lang, 'kn');
  assert.equal(doc.querySelector('h1').textContent, P.subject('politics'));
  assert.equal(doc.querySelector('.c-chip').textContent, P.t('all'));
  assert.deepEqual(Array.from(doc.querySelectorAll('.row-h'), h => [h.textContent, h.lang]),
    Array.from(HUB.sector.en, row => [row.title, row.lang || 'en']));
  assert.equal(doc.querySelectorAll('.hub-lang[lang="en"]').length, HUB.sector.en.length);
  assert.equal(doc.querySelector('.hub-lang').textContent, P.langName('en'));
  doc.querySelector('[data-subject="IN-KA"]').click();
  assert.equal(doc.querySelector('.c-chip[aria-pressed=true]').dataset.subject, 'IN-KA');
  const shown = doc.querySelectorAll('.ri:not([hidden])').length;
  assert.equal(shown, HUB.sector.en.filter(r => r.regions.includes('IN-KA')).length);
  assert.equal(doc.querySelector('#list [role=status]').textContent, shown + ' of the latest ' + HUB.sector.en.length);
});

test('a mixed feed names only headlines outside the interface language', t => {
  const doc = hub(t, 'kind=sector&lang=hi');
  const list = doc.defaultView.HUB.sector.hi.filter(r => r.sector === 'politics');
  assert.deepEqual(Array.from(doc.querySelectorAll('.ri'), r => r.querySelector('.hub-lang')?.textContent),
    Array.from(list, r => r.lang === 'hi' ? undefined : 'English'));
});

test('retry redraws an already followed hub with its lit rim and focuses the section', t => {
  const doc = hub(t, 'kind=state&state=error&follow=on');
  doc.getElementById('app').dispatchEvent(new doc.defaultView.Event('retry'));
  assert.ok(doc.activeElement.matches('#list-h'));
  assert.ok(doc.querySelector('[data-follow][data-on][data-st="on"] > .c-seat.on'));
});

test('a scope with no matches says so once and All restores the rows', t => {
  const doc = hub(t, 'kind=sector', ({ sector }) => {
    sector.en = sector.en.filter(r => !r.regions.includes('IN-KA'));
  });
  const status = doc.querySelector('#list [role=status]');
  const before = status.textContent;
  doc.querySelector('[data-subject="IN-KA"]').click();
  assert.match(status.textContent, /^None of the latest [0-9]+ stories is in Karnataka$/);
  assert.equal(doc.querySelectorAll('.ri:not([hidden])').length, 0);
  doc.querySelector('.c-chip[data-subject=all]').click();
  assert.equal(status.textContent, before);
  assert.equal(doc.querySelectorAll('.ri[hidden]').length, 0);
});

test('a late font refit keeps keyboard focus on Follow', t => {
  const doc = hub(t, 'kind=entity');
  const follow = doc.querySelector('main [data-follow]');
  follow.focus();
  doc.fonts.dispatchEvent(new doc.defaultView.Event('loadingdone'));
  assert.ok(doc.activeElement === follow);
});

test('an unread day never claims zero stories, and both pagers are named landmarks', t => {
  const doc = hub(t, 'kind=day&state=empty');
  assert.match(doc.querySelector('.hub-h').textContent, /was not reading/);
  assert.ok(!doc.querySelector('.hub-main .msg, .hub-facts'));
  assert.equal(doc.querySelectorAll('nav.hub-pager[aria-label]').length, 2);
});

test('a counted day without multi-outlet stories keeps its empty message', t => {
  const doc = hub(t, 'kind=day', ({ day }) => { day.full.rows = []; day.full.multi = 0; });
  assert.match(doc.querySelector('.hub-main [role=status]').dataset.say, /No story first seen/);
});

test('the today shortcut still announces next day and the snapshot year', t => {
  const doc = hub(t, 'kind=day&lang=ur');
  const next = doc.querySelector('.hub-pager a:last-child');
  assert.match(next.textContent, /^Next day: Today's stories.*2026$/);
  assert.equal(doc.querySelectorAll('.hub-pager[dir=ltr]').length, 0);
});

test('the subject parent is plain text, escaped exactly once', t => {
  const doc = hub(t, 'kind=subject');
  assert.equal(doc.querySelector('.tbar .tb').textContent, 'Back to ' + doc.defaultView.HUB.subject.ancestors.at(-1));
});

test('the scoped sheet contains only hub controls and preserves script and media states', () => {
  const css = read('hub-controls.css');
  assert.match(css, /@scope \(main:has\(> \.hub\)\) to \(dialog\)/);
  assert.ok(!/(?:^|\n)\s*(?:html|:root|body|main|dialog|\[dir|:lang)|\.c-(?:bar|mast|band|toast|fld|trk|tab)\b|@keyframes/m.test(css));
  assert.match(css, /:scope:lang\(ur\) \.c-chip\s*\{\s*padding-block:/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[^}]*--rim-lo:/);
  assert.match(css, /@media \(forced-colors: active\)[^}]*Highlight/);
});

test('quick taps on a chip get a held press, including when already selected', t => {
  const doc = hub(t, 'kind=sector');
  const button = doc.querySelector('.c-chip');
  for (const type of ['pointerdown', 'pointerup']) button.dispatchEvent(new doc.defaultView.PointerEvent(type, { bubbles: true }));
  assert.ok(button.hasAttribute('data-pressed'));
});
