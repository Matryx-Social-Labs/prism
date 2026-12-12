// UI.components — Direction D's component sheet: every piece of ui.js in its states, in Latin, Devanagari, Kannada
// and Urdu, in whichever theme the page is opened in (?theme=light for the second). README §4's list, then D's own.
// The sheet's annotations (names, notes) are English documentation, not interface.
(function () {
  'use strict';
  var t = P.t, U = UI.util, esc = U.esc, la = U.la, dt = UI.dt;
  var LANGS = ['en', 'hi', 'kn', 'ur'];
  function note(s, b) { return '<p class="note"' + la('en') + '>' + (b ? '<b>' + esc(s) + '</b>' : esc(s)) + '</p>'; }
  function spec(title, ref, body) { return '<section class="spec"><h2' + la('en') + '>' + esc(title) + '</h2>' + note(ref) + body + '</section>'; }
  function labelled(name, html) { return '<div class="st">' + note(name, true) + html + '</div>'; }
  // Each item in the four scripts. ponytail: sets P.params.lang for the call and restores it, since P.t and UI.dt
  // read the interface language from there; a lang argument on every piece would be the upgrade.
  function inLangs(fn, wrap) {
    var page = P.params.lang;
    try {
      return '<div class="' + (wrap || 'cells') + '">' + LANGS.map(function (l) {
        P.params.lang = l;
        return '<div class="cell" lang="' + l + '" dir="' + P.dirOf(l) + '">' + fn(l) + '</div>';
      }).join('') + '</div>';
    } finally { P.params.lang = page; }
  }
  // a lens root: what a lens choice reaches (the page's shell is one); cur: the lens it opens on
  function lensed(cur, html, cls) {
    return '<div class="lroot' + (cls ? ' ' + cls : '') + '" data-lens-root data-cur="' + cur + '" data-lens="' + UI.slotOf(cur) + '">' + html + '</div>';
  }
  function list(rows) { return '<ol class="rest">' + rows.join('') + '</ol>'; }
  function urduRow(D) {
    var r = D.stress.urduRecord, h = r.outletHeadlines.filter(function (x) { return x.lang === 'ur'; })[0];
    return Object.assign({}, r, { lead: h.outlet, outletHeadlines: [h], test: true });
  }
  var DR = function () { return window.DATA_READINGS.record; };
  var lead = function () { return P.data().edition[0]; }, mkt = function () { return P.data().edition[1]; }; // Markets reads edition item 2

  // ---- Palette: the contrast of each solid pair, computed from the tokens as drawn in the theme shown ----
  var NEUTRAL = [['ink', ['ground', 'raised', 'raised-2']], ['ink-2', ['ground', 'raised', 'raised-2']], ['ink-3', ['ground', 'raised', 'raised-2']],
    ['ground', []], ['raised', []], ['raised-2', []], ['glass-solid', []], ['on-glass-2', ['glass-solid']]];
  var LENSES = ['health', 'policy', 'markets', 'slot-5', 'slot-6', 'cyber']; // the six slots, in the spectrum's order
  function swatch(k, against) {
    return '<div class="swatch" data-token="' + k + '" data-against="' + against.join(' ') + '"><i style="background:var(--' + k + ')"></i>' + note('--' + k, true) + '<p class="note"' + la('en') + '></p></div>';
  }
  function palette() {
    return note('Grounds, ink and the bar\'s solid form', true) + '<div class="swatches">' + NEUTRAL.map(function (n) { return swatch(n[0], n[1]); }).join('') + '</div>' +
      note('The lenses: the hue (pane fill, count, name, rule; text-safe on the grounds) · the rim · the name on its own flood', true) +
      '<div class="swatches">' + LENSES.map(function (f) { return swatch('lens-' + f, ['ground', 'raised']) + swatch('lens-' + f + '-rim', ['ground']); }).join('') + '</div>' +
      note('Over the photograph and over the glass the figures are measured from pixels, not tokens: system.md §3.');
  }
  function lum(hex) {
    var c = hex.replace('#', '').match(/../g).map(function (x) { var v = parseInt(x, 16) / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function ratio(a, b) { var x = lum(a), y = lum(b); return ((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(2); }
  function fillPalette(root) {
    var cs = getComputedStyle(document.documentElement), v = function (k) { return cs.getPropertyValue('--' + k).trim(); }, hex = /^#[0-9a-f]{6}$/i;
    root.querySelectorAll('.swatch').forEach(function (s) {
      var k = s.dataset.token, against = s.dataset.against ? s.dataset.against.split(' ') : [];
      s.lastChild.textContent = [v(k)].concat(against.filter(function (b) { return hex.test(v(k)) && hex.test(v(b)); }).map(function (b) { return ratio(v(k), v(b)) + ':1 on --' + b; })).join(' · ');
    });
  }

  // ---- Type: each role in the four scripts, its family, size, weight and leading read from the page as drawn ----
  var SAMPLE = [['en', 'latin'], ['hi', 'deva'], ['kn', 'knda'], ['ur', 'arab']];
  var ROLES = [['Hero count (Newsreader Light)', '<span class="fig-n" data-scale>21</span>'], ['Headline (Newsreader)', '<p class="head" data-scale>$</p>'],
    ['Row headline (Newsreader)', '<p class="row-h" data-scale>$</p>'], ['Quote (Newsreader italic)', '<figure class="qt"><blockquote data-scale>$</blockquote></figure>'],
    ['Brief (Newsreader)', '<p class="bt" data-scale>$</p>'], ['Body (Anek)', '<p class="body" data-scale>$</p>'], ['Label (Anek)', '<p class="label" data-scale>$</p>'],
    ['Facts (Anek)', '<p class="facts" data-scale>$</p>'], ['Provenance: times, [n] (Geist Mono)', '<p class="mono" data-scale>09:12 · [3]</p>']];
  function typeScale() {
    return '<div class="scale">' + ROLES.map(function (r) {
      return '<div>' + note(r[0], true) + '<div class="cells">' + SAMPLE.map(function (s) {
        return '<div class="cell" lang="' + s[0] + '" dir="' + P.dirOf(s[0]) + '">' + r[1].replace('$', esc(P.samples[s[1]])) + '<p class="note" lang="en" dir="ltr"></p></div>';
      }).join('') + '</div></div>';
    }).join('') + '</div>';
  }
  function scaleCaptions(root) {
    root.querySelectorAll('[data-scale]').forEach(function (el) {
      var cs = getComputedStyle(el), fs = parseFloat(cs.fontSize);
      el.closest('.cell').querySelector('.note').textContent = cs.fontFamily.split(',')[0].replace(/"/g, '') + ' · ' + fs + 'px / ' + cs.fontWeight + ' / ' +
        (parseFloat(cs.lineHeight) / fs || 0).toFixed(2) + (cs.fontStyle === 'italic' ? ' · italic' : '');
    });
  }

  // ---- The lens: panes, the bar (on glass and solid), the scope ----
  var SLOTS = ['reader', 'markets', 'cyber', 'health', 'policy', 'slot-5', 'slot-6'];
  function panes() {
    var name = function (k) { return k === 'reader' ? 'Reader' : k.indexOf('slot') === 0 ? k + ' (unnamed)' : k[0].toUpperCase() + k.slice(1); };
    return labelled('Each pane in its shape and hue, beside its name; at 22 px (the bar, the brief) and 14 px (the scope, Markets reading)', '<p class="panes">' + SLOTS.map(function (k) {
      return '<span data-lens="' + k + '">' + UI.lensMark(k) + UI.lensMark(k, { s: 1 }) + '<span lang="en" dir="ltr">' + esc(name(k)) + '</span></span>';
    }).join('') + '</p>') + note('Reader has no shape. Slot 5\'s portrait rectangle and slot 6\'s landscape rectangle are proposals: open for the founder.');
  }
  function behind() { // what scrolls under the bar: the comp's last row, so the glass has something to bend
    return '<div class="under">' + list([UI.row(mkt()), UI.row(P.data().edition[2])]) + '</div>';
  }
  function bar(cur, o) {
    o = o || {};
    var h = UI.lensBar({ lens: cur, locked: o.locked, solid: o.solid });
    if (o.cls) h = h.replace('class="lk" role="radio" data-l="' + o.on + '"', 'class="lk ' + o.cls + '" role="radio" data-l="' + o.on + '"');
    return lensed(cur, '<div class="glassdemo">' + behind() + '<div class="float">' + h + '</div></div>');
  }
  var BARS = [['Reader chosen, on glass, over the page (live: choose a lens)', 'reader'], ['Markets chosen', 'markets'], ['Cyber chosen: it reads nothing today', 'cyber'],
    ['Focus (keyboard): on Cyber', 'reader', { on: 'cyber', cls: 'is-focus' }], ['Pressed: Markets', 'reader', { on: 'markets', cls: 'is-pressed' }],
    ['Locked: free readings spent on Markets', 'markets', { locked: ['markets'] }],
    ['Solid: the fallback where there is no backdrop blur, reduced transparency or more contrast', 'markets', { solid: true }]];
  function bars() { return BARS.map(function (b) { return labelled(b[0], bar(b[1], b[2])); }).join(''); }

  // ---- The chosen lens, the drop: every state of every shape, both themes, glass and solid, right to left, six at 390 ----
  // A bar drawn from a lens set the sheet names (the API has three), restored after. ponytail: swaps DATA_READINGS.lenses
  // for the call, as inLangs swaps the language.
  function withLenses(slugs, fn) {
    var R = window.DATA_READINGS, keep = R.lenses;
    R.lenses = slugs.map(function (s) { return { slug: s, name: s }; });
    try { return fn(); } finally { R.lenses = keep; }
  }
  function inLang(l, fn) { var page = P.params.lang; P.params.lang = l; try { return fn(); } finally { P.params.lang = page; } }
  function mark(h, slug, cls) { return h.replace('class="lk" role="radio" data-l="' + slug + '"', 'class="lk ' + cls + '" role="radio" data-l="' + slug + '"'); }
  var FIVE = ['reader', 'markets', 'cyber', 'health', 'policy'], SIX = FIVE.concat('slot-5');
  var STATES = [['Rest', ''], ['Hover', 'is-hover'], ['Pressed', 'is-pressed'], ['Focus', 'is-focus'], ['Chosen', 'on'], ['Chosen, pressed', 'on is-pressed']];
  // one segment in one state: a two-lens bar with the other segment hidden, so nothing else is lit
  function solo(l, st, solid) {
    var on = st.indexOf('on') === 0, cls = st.replace('on', '').trim(), other = l === 'reader' ? 'markets' : 'reader', cur = on ? l : other;
    var h = withLenses(['reader', l === 'reader' ? 'markets' : l], function () { return UI.lensBar({ lens: cur, solid: solid }); });
    h = mark(h, other, 'solo-x');
    if (cls) h = mark(h, l, cls);
    return lensed(cur, h, 'solo' + (on ? '' : ' solo--off'));
  }
  function stage(theme, html, o) {
    o = o || {};
    return '<div class="stage' + (o.cls ? ' ' + o.cls : '') + '" data-theme="' + theme + '"' + (o.rtl ? ' dir="rtl" lang="ur"' : '') + '>' +
      (o.photo ? '<img src="' + U.url(lead().photo.url) + '" alt="' + UI.credit(lead().photo) + '" onerror="this.remove()">' : '') + html + '</div>';
  }
  function full(theme, lenses, cur, o) {
    o = o || {};
    // pick: the bar takes its compact form where the names do not fit (no sheet opens on this page)
    var mk = function () { return UI.lensBar({ lens: cur, solid: o.solid, locked: o.locked, pick: 'sheet-demo' }); };
    var h = withLenses(lenses, function () { return o.rtl ? inLang('ur', mk) : mk(); });
    return stage(theme, lensed(cur, h), o);
  }
  function matrix(theme, solid) {
    var head = '<span></span>' + STATES.map(function (s) { return '<b class="note">' + s[0] + '</b>'; }).join('');
    return '<div class="matrix" data-theme="' + theme + '">' + head + SLOTS.map(function (l) {
      return '<b class="note">' + l + '</b>' + STATES.map(function (s) { return solo(l, s[1], solid); }).join('');
    }).join('') + '</div>';
  }
  function settings(theme) {
    return '<div class="stages">' + [['On the ground', full(theme, FIVE, 'markets')], ['Over a photograph: glass', full(theme, FIVE, 'markets', { photo: true })],
      ['Over a photograph: solid (no backdrop-filter, reduced transparency)', full(theme, FIVE, 'markets', { photo: true, solid: true })],
      ['Urdu, right to left: the order mirrors, the light does not', full(theme, FIVE, 'markets', { rtl: true })],
      ['390 · three lenses (today\'s API)', full(theme, ['reader', 'cyber', 'markets'], 'markets', { cls: 'phone' })],
      ['390 · six: the names do not fit, so the compact form (the chosen lens, a chevron; it opens the sheet of lenses)', full(theme, SIX, 'reader', { cls: 'phone' })],
      ['390 · six, Policy chosen: compact', full(theme, SIX, 'policy', { cls: 'phone' })],
      ['390 · six, right to left, Policy chosen: compact', full(theme, SIX, 'policy', { cls: 'phone', rtl: true })],
      ['390 · six, Markets chosen and locked: compact, the word with the icon', full(theme, SIX, 'markets', { cls: 'phone', locked: ['markets'] })]].map(function (x) { return labelled(x[0], x[1]); }).join('') + '</div>';
  }
  function closeups() {
    return '<div class="closeups">' + ['dark', 'light'].map(function (th) {
      return '<div class="matrix closeup" data-theme="' + th + '">' + SLOTS.map(function (l) { return solo(l, 'on'); }).join('') + '</div>';
    }).join('') + '</div>';
  }
  function drop() {
    return note('Every shape, chosen (dark, then light)', true) + closeups() +
      note('Each state of each shape · dark · glass', true) + matrix('dark') + note('Light · glass', true) + matrix('light') +
      note('Dark · solid', true) + matrix('dark', true) + note('Light · solid', true) + matrix('light', true) +
      note('Settings · dark', true) + settings('dark') + note('Settings · light', true) + settings('light') +
      note('More contrast (an ink ring on the chosen segment) and forced colours (Highlight, no drop) follow their media queries: tokens.css, system.md.');
  }
  function scopes() {
    return ['reader', 'markets', 'cyber'].map(function (l) {
      return labelled(l === 'reader' ? 'At rest: the day' : l === 'markets' ? 'Markets: its scope, counted from the edition' : 'Cyber: none today, said', lensed(l, UI.scope()));
    }).join('');
  }

  // ---- A happening ----
  function covers() {
    return labelled('With its photograph, dissolving into the ground · 1 of 6 · credit', lensed('reader', UI.cover(lead(), { k: 1, n: P.data().edition.length }))) +
      labelled('No photograph: the figure grows into the space', lensed('reader', UI.cover(P.data().edition[3], { k: 4, n: P.data().edition.length, photo: false })));
  }
  function counts() {
    return labelled('In Reader: ink', lensed('reader', UI.count(mkt()))) + labelled('Under Markets, which reads it: the figure in Markets\' hue, and Markets reading in words', lensed('markets', UI.count(mkt()))) +
      labelled('Under Markets, a happening it does not read: ink', lensed('markets', UI.count(lead()))) + labelled('One outlet: the words in the count\'s place', lensed('reader', UI.count(P.data().stress.oneOutletRecord)));
  }
  function langs() { return labelled('Eleven languages, each in its own script (Urdu never under 16 px)', UI.langs(lead())) + labelled('Five', UI.langs(DR())); }
  function quotes() {
    var Q = P.data().record.quotes, direct = Q.filter(function (q) { return q.speech === 'direct' && q.lang === 'en'; })[0];
    var rep = Q.filter(function (q) { return q.speech === 'reported'; })[0], other = Q.filter(function (q) { return q.speech === 'direct' && q.lang !== 'en'; })[0];
    return labelled('Direct: italic record voice, the opening mark hung; speaker, role; outlet, time', UI.quote(mkt().quote)) +
      labelled('Direct, in another language', UI.quote(other || direct)) +
      labelled('Reported: body text, labelled, never quote-styled', rep ? UI.said(rep) : note('No reported speech in this record.'));
  }
  function briefs() {
    var bid = '<div class="float-inline">' + UI.lensBar({ lens: 'markets' }) + '</div>';
    return labelled('Live: choose a lens; the new reading spreads from its pane, inside the brief only', lensed('markets', bid + UI.brief(mkt(), { lens: 'markets' }))) +
      labelled('Reader', lensed('reader', UI.brief(mkt()))) + labelled('A lens that does not read this happening (Cyber): says so, then the Reader brief', lensed('cyber', UI.brief(mkt(), { lens: 'cyber' }))) +
      labelled('Locked: free readings spent', lensed('markets', UI.brief(mkt(), { lens: 'markets', locked: ['markets'] }))) +
      labelled('Busy: the Cyber read being written', lensed('cyber', UI.brief(DR(), { lens: 'cyber', busy: 'cyber' })));
  }
  function rows() {
    var D = P.data();
    return labelled('Edition rows in Reader', lensed('reader', list([UI.row(D.edition[1]), UI.row(D.edition[2])]))) +
      labelled('Under Markets: the row it reads takes the hue on its count and says Markets reading', lensed('markets', list([UI.row(D.edition[1]), UI.row(D.edition[2])]))) +
      labelled('Read · one source', lensed('reader', list([UI.row(D.chart[6], { read: true }), UI.row(D.stress.oneOutletRecord)]))) +
      labelled('An Urdu row among Latin rows', lensed('reader', list([UI.row(D.chart[7]), UI.row(urduRow(D)), UI.row(D.chart[8])]))) +
      labelled('A record\'s reports: time · outlet · the headline as printed', UI.reports(D.record.reports.slice(0, 3)));
  }
  function sections() {
    var R = P.data().record, secs = UI.sectionsOf(R);
    return labelled('Section heads: the name over a 2 px ink rule, its figure', secs.map(function (f) { return UI.sectionHead(f); }).join('')) +
      labelled('A head that opens its section · focus', UI.sectionHead(secs[0], { href: '#' }) + UI.sectionHead(secs[1], { href: '#' }).replace('class="sh"', 'class="sh is-focus"')) +
      labelled('The strip: figures and units in ink', UI.strip(secs)) + labelled('Out of how many', UI.outlets(R)) + labelled('One outlet', UI.outlets(P.data().stress.oneOutletRecord));
  }
  function story() {
    var D = P.data(), tl = D.story.timeline, one = tl.filter(function (e) { return e.outlets === 1; })[0], many = tl.filter(function (e) { return e.outlets > 1; })[0];
    return labelled('Timeline: a ring for one source, filled for many, with the words', '<ol class="tl">' + UI.node(many) + UI.node(one) + '</ol>') +
      labelled('The story\'s four figures', UI.figures(D.story)) + labelled('A figure not counted yet', UI.figures(Object.assign({}, D.storyBig, { languages: null })));
  }

  // ---- README §4's controls and states ----
  function buttons() {
    var why = U.id('why');
    return labelled('Main · secondary', '<p class="btn-row">' + UI.button(t('tellMe'), { main: true }) + UI.button(t('share'), { icon: 'share' }) + '</p>') +
      labelled('Pressed', '<p class="btn-row">' + UI.button(t('tellMe'), { main: true, cls: 'is-pressed' }) + UI.button(t('share'), { icon: 'share', cls: 'is-pressed' }) + '</p>') +
      labelled('Focus', '<p class="btn-row">' + UI.button(t('tellMe'), { main: true, cls: 'is-focus' }) + UI.button(t('share'), { icon: 'share', cls: 'is-focus' }) + '</p>') +
      labelled('Busy: Follow, its word, aria-busy and aria-disabled', '<p>' + UI.follow(P.data().story.label, 'followBusy') + '</p>') +
      labelled('Unavailable, with its reason', '<p class="btn-row">' + UI.button(t('shareEdition'), { icon: 'share', disabled: true, attrs: ' aria-describedby="' + why + '"' }) +
        '<span class="facts" id="' + why + '">' + esc(t('notReady')) + '</span></p>');
  }
  function chips() { var s = UI.subjects(P.data().chart); return labelled('One line, one chosen, then n more', UI.chips(s, s[0])); }
  function inputs() {
    var q = P.data().search.query, f = UI.field;
    return labelled('Empty', f('')) + labelled('Filled, with its clear control', f(q)) + labelled('Focus', f(q, 'is-focus')) +
      labelled('Error: the words under the field (aria-invalid, aria-describedby); the edge stays the hairline', f(q, '', false, 'qerr') + UI.status(esc(t('searchError')), 'state', 'alert').replace('<p ', '<p id="qerr" '));
  }
  function edition() {
    var D = P.data(), n = D.edition.length;
    return labelled('Progress: k of n · past the last, End', UI.progress(3, n) + UI.progress(n + 1, n)) +
      labelled('The foot of a happening: first · last', UI.seqFoot(1, n) + UI.seqFoot(n, n)) + labelled('The End', UI.endBlock(D));
  }
  function states() {
    return labelled('Loading', UI.loadingSay() + UI.loading(3)) + labelled('Empty', UI.empty('noEdition')) + labelled('Error', UI.error('editionError')) +
      labelled('Toast (solid, above the bar)', UI.toast(t('linkCopied'), { static: true })) +
      labelled('Sheet: Who reported it, grouped by language (solid; rises from the foot)', UI.panel(null, t('whoReported'), UI.whoBody(P.data().story), { static: true }));
  }

  // ---- The page shell, as the screens get it ----
  function frame(w, inner) { return '<div class="frame-wrap"><div class="frame" style="--w:' + w + 'px;width:' + w + 'px">' + inner + '</div></div>'; }
  function shell(o) {
    var D = P.data(), main = o.kind === 'record' ? '<h1 class="head"' + la(P.headline(D.record).lang) + '>' + esc(P.headline(D.record).text) + '</h1>' + UI.count(D.record)
      : '<h1 class="vh">' + esc(t('editionHead', { date: P.day(D.pulledAt) })) + '</h1>' + UI.cover(lead(), { k: 1, n: D.edition.length }) + list([UI.row(mkt())]);
    return UI.page(Object.assign({ main: main, lens: o.lens || 'reader' }, o));
  }
  function navs() {
    var app = { kind: 'app', current: 'today' }, rec = { kind: 'record', current: 'today', back: 'backToday', pos: UI.progress(1, 6, { tag: 'span' }) };
    return note('Phone · an app page: wordmark and the day, the five as words, the bar floating at the foot', true) + inLangs(function () { return frame(390, shell(app)); }) +
      note('Phone · a record: the way back · k of n · Share; the bar stays', true) + inLangs(function () { return frame(390, shell(rec)); }) +
      note('Desktop · masthead: wordmark, the five, the scope, the bar docked at its end (Markets chosen)', true) +
      inLangs(function () { return frame(1440, shell(Object.assign({ lens: 'markets' }, app))); }, 'cells cells--1');
  }

  UI.components = function (root) {
    var body = [
      spec('The wordmark', 'Kept as it is: web/src/components/Brand.tsx, lib/mark.ts', UI.wordmark()),
      spec('Palette, with contrast', 'system.md §3; ratios computed here from the tokens in the theme shown', palette()),
      spec('Type', 'system.md §4; each caption read from the page as drawn', typeScale()),
      spec('Lens panes', 'The seam: UI.lensMark (ui.js) and the pane block in tokens.css', inLangs(panes)),
      spec('The lens bar: the one glass object', 'concepts/v2/4-night-glass.html; chosen state: the seam block in tokens.css', inLangs(bars)),
      '<section class="spec" id="drop"><h2' + la('en') + '>The chosen lens: the drop</h2>' + note('concepts/v2/5-lens-drop.html, construction C; the seam block in tokens.css, seat() in ui.js') + drop() + '</section>',
      spec('The scope line', 'Counted from the edition; a lens with nothing today says so', inLangs(scopes)),
      spec('The cover', 'concepts/v2/4-night-glass.html frames 1 and 9', inLangs(covers)),
      spec('The count, with its sentence', 'Hue only when the chosen lens reads the happening', inLangs(counts)),
      spec('Languages in their own scripts', 'README §4', inLangs(langs)),
      spec('Quote', 'README §4', inLangs(quotes)),
      spec('The brief', 'web/src/components/story/LensBrief.tsx; README reading order', inLangs(briefs)),
      spec('Rows', 'README §4', inLangs(rows)),
      spec('Sections of a record', 'README §4', inLangs(sections)),
      spec('The story over days', 'spec 06', inLangs(story)),
      spec('Buttons', 'README §4', inLangs(buttons)),
      spec('Chips', 'README "Fixed after the tests"', inLangs(chips)),
      spec('Search field', 'README §4', inLangs(inputs)),
      spec('The edition', 'edition-and-navigation.md', inLangs(edition)),
      spec('Loading, empty, error, toast, sheet', 'README §4', inLangs(states)),
      spec('The page shell', 'UI.page: masthead, rail, page, detail, the dock', navs())
    ].join('');
    root.innerHTML = '<div class="sheet"><header class="sheet-head">' + UI.wordmark() + '<h1 class="head"' + la('en') + '>Direction D · Night edition with glass lenses: the component sheet</h1>' +
      note('Black is the page and the type is the light. One glass object, the lens bar. A hue is a lens and nothing else, always with its shape and its name.') +
      '</header>' + body + '<footer class="foot">' + UI.footLine() + '<div class="font-warn"></div></footer></div>';
    fillPalette(root);
    UI.wire(root, { keep: false });
    UI.fit(root);
    scaleCaptions(root);
  };
})();
