// UI.components — Direction D's component sheet (README §4, in its order, then D's own pieces).
// The sheet's annotations (names, references, states) are English documentation, not interface.
(function () {
  'use strict';
  var t = P.t, U = UI.util, esc = U.esc, la = U.la, figs = U.figs, dots = U.dots;
  var LANGS = ['en', 'hi', 'kn', 'ur'];
  function note(s, b) { return '<p class="note"' + la('en') + '>' + (b ? '<b>' + esc(s) + '</b>' : esc(s)) + '</p>'; }
  function spec(title, ref, body) {
    return '<section class="spec"><h2' + la('en') + '>' + esc(title) + '</h2>' + note('Learns from: ' + ref) + body + '</section>';
  }
  function labelled(name, html) { return '<div class="st">' + note(name, true) + html + '</div>'; }
  // Each item in Latin, Devanagari, Kannada and Urdu. ponytail: sets P.params.lang for the call and restores it,
  // since P.t reads the interface language from there; a lang argument on every piece would be the upgrade.
  function inLangs(fn, wrap) {
    var page = P.params.lang;
    try {
      return '<div class="' + (wrap || 'cells') + '">' + LANGS.map(function (l) {
        P.params.lang = l;
        return '<div class="cell" lang="' + l + '" dir="' + P.dirOf(l) + '">' + fn(l) + '</div>';
      }).join('') + '</div>';
    } finally { P.params.lang = page; }
  }
  function stateShown() { return UI.state(t('stateShown')); }
  function list(rows) { return '<ul class="rows">' + rows.join('') + '</ul>'; }
  function find(pool, state) { return pool.filter(function (it) { return P.headline(it).state === state; })[0]; }
  function urduRow(D) {
    var r = D.stress.urduRecord, h = r.outletHeadlines.filter(function (x) { return x.lang === 'ur'; })[0];
    return Object.assign({}, r, { lead: h.outlet, outletHeadlines: [h], test: true });
  }

  // ---- Palette, with the contrast figures computed from the tokens as drawn, in the theme shown ----
  var NEUTRAL = [['ground', ['ink']], ['raised', ['ink']], ['ink', ['ground', 'raised']], ['ink-2', ['ground', 'raised']], ['edge', ['ground', 'raised']], ['hair', ['ground']]];
  var FACES = ['who', 'words', 'reading', 'story'];
  function swatch(k, against) {
    return '<div class="swatch" data-token="' + k + '" data-against="' + against.join(' ') + '"><i style="background:var(--' + k + ')"></i>' + note('--' + k, true) + '<p class="note"' + la('en') + '></p></div>';
  }
  function palette() {
    return note('Ground and ink', true) + '<div class="swatches">' + NEUTRAL.map(function (n) { return swatch(n[0], n[1]); }).join('') + '</div>' +
      FACES.map(function (f) {
        return note('Face · ' + f + ': band (vs ground, raised) · on-band text · the hue as text', true) + '<div class="swatches">' +
          swatch(f, ['ground', 'raised']) + swatch('on-' + f, [f]) + swatch(f + '-text', ['ground', 'raised']) + '</div>';
      }).join('');
  }
  function lum(hex) {
    var c = hex.trim().replace('#', '').match(/../g).map(function (x) { var v = parseInt(x, 16) / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function ratio(a, b) { var x = lum(a), y = lum(b); return ((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(2); }
  function fillPalette(root) {
    var cs = getComputedStyle(document.documentElement), v = function (k) { return cs.getPropertyValue('--' + k).trim(); };
    root.querySelectorAll('.swatch').forEach(function (s) {
      var k = s.dataset.token;
      s.lastChild.textContent = v(k) + ' · ' + s.dataset.against.split(' ').map(function (b) { return ratio(v(k), v(b)) + ':1 on --' + b; }).join(' · ');
    });
  }

  // ---- Type ----
  var SAMPLE = [['en', 'latin'], ['hi', 'deva'], ['kn', 'knda'], ['ur', 'arab']];
  var ROLES = [['Count figure (Newsreader)', 'count-n'], ['Headline: a lead beam, a record, a story (Newsreader)', 'head'], ['Compact beam (Newsreader)', 'beam--compact', 'beam-h'],
    ['Row headline, quote (Newsreader)', 'row-h'], ['Section heading (Anek)', 'sec-h'], ['Body (Anek)', 'body'], ['Facts line (Anek)', 'facts'], ['Label, band name (Anek)', 'label'],
    ['Provenance: times, [n], counts (Geist Mono)', 'mono']];
  function typeScale() {
    return '<div class="scale">' + ROLES.map(function (r) {
      return '<div>' + note(r[0], true) + '<div class="cells">' + SAMPLE.map(function (s) {
        var text = r[1] === 'count-n' || r[1] === 'mono' ? '21 · 09:12 · [3]' : P.samples[s[1]];
        var inner = '<p class="' + (r[2] || r[1]) + '" data-scale>' + esc(text) + '</p>';
        return '<div class="cell" lang="' + s[0] + '" dir="' + P.dirOf(s[0]) + '">' + (r[2] ? '<div class="' + r[1] + '">' + inner + '</div>' : inner) + '<p class="note" lang="en" dir="ltr"></p></div>';
      }).join('') + '</div></div>';
    }).join('') + '</div>';
  }
  function scaleCaptions(root) {
    root.querySelectorAll('[data-scale]').forEach(function (el) {
      var cs = getComputedStyle(el), fs = parseFloat(cs.fontSize);
      el.closest('.cell').querySelector('.note').textContent = cs.fontFamily.split(',')[0].replace(/"/g, '') + ' · ' + fs + ' / ' + cs.fontWeight + ' / ' + (parseFloat(cs.lineHeight) / fs).toFixed(2);
    });
  }
  function lines() {
    return labelled('The band, 4 px solid · counted · its colour says what it marks: ink, the current one', '<p><a class="dest is-current" href="#">' + esc(t('navToday')) + '</a></p>') +
      labelled('… a face hue: that face (a section\'s edge, a strip tag, a quote\'s edge)', '<p class="tag" data-face="words">' + UI.faceMark('words') + esc(t('exactWords')) + '</p>') +
      labelled('Hairline 1 px · counted · the next one (between rows, under the top)', list([UI.row(P.data().chart[5]), UI.row(P.data().chart[6])])) +
      labelled('Not counted: underline (can be tapped), a control\'s outline, the focus ring', '<p class="btn-row"><a href="#">' + esc(t('seeOriginal')) + '</a>' + UI.button(t('share'), { icon: 'share' }) + UI.button(t('share'), { icon: 'share', cls: 'is-focus' }) + '</p>');
  }

  // ---- The faces, the split, the count, the blocks ----
  function facesSheet() {
    var R = P.data().record, Rr = P.data().recordReading, fs = UI.facesOf(R).concat(UI.facesOf(Rr).filter(function (f) { return f.k === 'reading'; }));
    fs = FACES.map(function (k) { return fs.filter(function (f) { return f.k === k; })[0]; });
    return labelled('Four bands, in their one order: who · words · reading · story', '<ul class="bands">' + fs.map(function (f) { return '<li>' + UI.band(f) + '</li>'; }).join('') + '</ul>') +
      labelled('A band that opens its section: default · focus · pressed', '<div class="bands">' + UI.band(fs[0], { href: '#' }) + UI.band(fs[1], { href: '#' }).replace('class="band"', 'class="band is-focus"') +
        UI.band(fs[3], { href: '#' }).replace('class="band"', 'class="band is-pressed"') + '</div>') +
      labelled('The strip under a compact beam', UI.strip(fs));
  }
  function splitSheet() {
    var D = P.data(), one = D.stress.oneOutletRecord;
    return labelled('The lead beam: ink headline, the count figure, the split (record with three faces)', UI.beam(D.record, { lead: true })) +
      labelled('Four faces: the record with a professional reading', UI.split(UI.facesOf(D.recordReading))) +
      labelled('One source, no quote, no story: one line out, and the words', UI.beam(one, { lead: true })) +
      '<p class="btn-row">' + UI.button('Replay the split', { attrs: ' data-replay lang="en" dir="ltr"' }) + '</p>';
  }
  function countSheet() {
    var D = P.data(), one = D.stress.oneOutletRecord;
    return labelled('Many', UI.count(D.record)) + labelled('One', UI.count(one)) + note('Not counted yet: see How widely reported.');
  }
  function blocksSheet() {
    var D = P.data();
    return labelled('21 outlets', UI.outlets(D.record)) + labelled('One outlet', UI.outlets(D.stress.oneOutletRecord)) +
      labelled('128 outlets (test content)', UI.state(t('testContent')) + UI.outlets(Object.assign({}, D.record, { outlets: D.stress.counts.outlets })));
  }

  // ---- README §4's list ----
  function buttons() {
    var why = U.id('why');
    return labelled('Main', '<p>' + UI.button(t('follow'), { main: true }) + '</p>') + labelled('Secondary', '<p>' + UI.button(t('share'), { icon: 'share' }) + '</p>') +
      labelled('Pressed', '<p class="btn-row">' + UI.button(t('follow'), { main: true, cls: 'is-pressed' }) + UI.button(t('share'), { icon: 'share', cls: 'is-pressed' }) + '</p>') +
      labelled('Focus', '<p class="btn-row">' + UI.button(t('follow'), { main: true, cls: 'is-focus' }) + UI.button(t('share'), { icon: 'share', cls: 'is-focus' }) + '</p>') +
      labelled('Busy', '<p>' + UI.button(t('followBusy'), { busy: true }) + '</p>') +
      labelled('Unavailable, with its reason', '<p class="btn-row">' + UI.button(t('shareEdition'), { icon: 'share', disabled: true, attrs: ' aria-describedby="' + why + '"' }) +
        '<span class="facts" id="' + why + '">' + esc(t('notReady')) + '</span></p>');
  }
  function chipRow() { var s = UI.subjects(P.data().chart); return UI.chips(s, s[0]); }
  function rows() {
    var D = P.data(), one = D.stress.oneOutletRecord, pool = D.edition.concat(D.chart).filter(function (r) { return r.id !== one.id; }), printed = find(pool, 'asPrinted');
    return labelled('Default', list([UI.row(D.chart[5])])) + labelled('Read', list([UI.row(D.chart[6], { read: true })])) + labelled('One source', list([UI.row(one)])) +
      labelled('Another language, as printed', printed ? list([UI.row(printed)]) : note('No item is in this state in this interface language.')) +
      labelled('An Urdu row among Latin rows', list([UI.row(D.chart[7]), UI.row(urduRow(D)), UI.row(D.chart[8])]));
  }
  function beams() {
    var D = P.data();
    return labelled('Compact beam: edition item 2', UI.beam(D.edition[1])) + labelled('Compact beam: one source', UI.beam(D.stress.oneOutletRecord)) +
      labelled('Compact beam: Urdu', UI.beam(urduRow(D)));
  }
  function howWidely() {
    var D = P.data(), R = D.record, one = D.stress.oneOutletRecord, sp = R.split;
    return labelled('The count sentence, on a row', UI.countFacts(R, R.latestPublishedAt)) +
      labelled('Who reported it: out of how many, and the split in words and counts', '<p class="facts">' + figs(t('outletsOfN', { k: R.outlets, N: D.monitoredOutlets })) + '</p><p class="facts">' +
        dots(Object.keys(sp).map(function (k) { return figs(t('kind_' + k) + ' ' + P.count(sp[k])); })) + '</p>') +
      labelled('One outlet', UI.test(one) + UI.countFacts(one, one.latestPublishedAt) + UI.oneSource()) +
      labelled('A figure not counted yet (the largest story, its languages left uncounted as stress=1 does)', UI.figures(Object.assign({}, D.storyBig, { languages: null })));
  }
  function whoseStates() {
    var D = P.data(), pool = D.edition.concat(D.chart), R = D.record, printed = find(pool, 'asPrinted'), out = '';
    out += labelled('The product\'s own (T-018 not live)', '<p class="row-h"' + la('en') + '>' + esc(R.prismTitle) + '</p><p class="facts">' + esc(t('headPrism', { k: R.reports.length })) + '</p>' + stateShown());
    [['An outlet\'s own', 'outlet'], ['An outlet\'s, in the reader\'s language', 'outletOther']].forEach(function (s) {
      var it = find(pool, s[1]), h = it && P.headline(it);
      out += labelled(s[0], h ? '<p class="row-h"' + la(h.lang) + '>' + esc(h.text) + '</p>' + UI.whose(h) : note('No item is in this state in this interface language.'));
    });
    if (!printed) return out;
    var h = P.headline(printed), lang = new Intl.DisplayNames([P.params.lang], { type: 'language' }).of(h.lang);
    return out + labelled('Translated', '<p class="facts">' + dots(esc(t('headTranslated', { language: lang, outlet: h.outlet })).split(' · ')
      .concat('<button type="button" class="linkish">' + esc(t('seeOriginal')) + '</button>')) + '</p>' + stateShown()) +
      labelled('Another language, as printed', '<p class="row-h"' + la(h.lang) + '>' + esc(h.text) + '</p>' + UI.whose(h));
  }
  function quotes() {
    var Q = P.data().record.quotes, direct = Q.filter(function (q) { return q.speech === 'direct' && q.lang === 'en'; })[0];
    var rep = Q.filter(function (q) { return q.speech === 'reported'; })[0], five = Q.filter(function (q) { return q.lang === 'te'; })[0];
    return labelled('Direct', UI.quote(direct)) + labelled('Reported', rep ? UI.said(rep) : note('No reported speech in this record.')) +
      labelled('Translated', UI.quote(direct, t('translated')) + stateShown()) + labelled('A line of five parts', UI.quote(five || direct));
  }
  function daysSince(iso) { return Math.floor((Date.parse(P.data().pulledAt) - Date.parse(iso)) / 864e5); }
  function statuses() {
    var q = P.data().search.stories.slice().sort(function (a, b) { return Date.parse(a.latest_published_at) - Date.parse(b.latest_published_at); })[0];
    var name = '<p class="row-h"' + la('en') + '>' + esc(q.label) + '</p>';
    return labelled('One source', UI.oneSource()) +
      labelled('Provisional', UI.state(t('provisional')) + '<p class="body">' + esc(t('provisionalSentence')) + '</p>' + stateShown()) +
      labelled('Last development', name + '<p class="state">' + dots([esc(t('lastDevelopment')), esc(P.day(q.latest_published_at))]) + '</p>') +
      labelled('Gone quiet', name + UI.state(t('quiet', { d: daysSince(q.latest_published_at) })));
  }
  function timeline() {
    var tl = P.data().story.timeline, one = tl.filter(function (e) { return e.outlets === 1; })[0], many = tl.filter(function (e) { return e.outlets > 1; })[0];
    return labelled('Ring: one source · filled: many', '<ol class="tl">' + UI.node(one) + UI.node(many) + '</ol>');
  }
  function whoPanel() { return UI.panel(null, t('whoReported'), UI.whoBody(P.data().story), { static: true }); }
  function inputs() {
    var q = P.data().search.query, f = UI.field;
    return labelled('Empty', f('')) + labelled('Filled, with its clear control', f(q)) + labelled('Focus', f(q, 'is-focus')) +
      labelled('Error', f(q, 'field-error') + UI.state(t('searchError'), { attrs: ' role="alert"' }));
  }
  function edition() {
    var D = P.data(), n = D.edition.length;
    return labelled('Progress: item 3 of ' + n + ', 1–2 read', UI.progress(3, n, 2)) + labelled('At the End', UI.progress(n + 1, n, n)) +
      labelled('The foot: first item (Previous unavailable)', '<div class="foot-demo">' + UI.seqFoot(1, n) + '</div>') +
      labelled('The foot: the last item', '<div class="foot-demo">' + UI.seqFoot(n, n) + '</div>') + labelled('The End block', UI.endBlock(D));
  }
  function frame(w, inner) { return '<div class="frame-wrap"><div class="frame" style="--w:' + w + 'px;width:' + w + 'px">' + inner + '</div></div>'; }
  function navShell(o) {
    var D = P.data(), body = o.kind === 'record' ? '<h1 class="head"' + la(P.headline(D.record).lang) + '>' + esc(P.headline(D.record).text) + '</h1>'
      : '<h1 class="sec-h">' + esc(t('editionHead', { date: P.day(D.pulledAt) })) + '</h1>' + UI.progress(1, D.edition.length, 0);
    return UI.page(Object.assign({ main: body, rail: o.wide ? UI.progress(1, D.edition.length, 0) : '', detail: o.wide ? UI.whoBody(D.story) : '' }, o));
  }
  function navs() {
    var app = { kind: 'app', current: 'today' }, rec = { kind: 'record', current: 'today', back: 'backToday' };
    return note('Phone · an app page: the five as words along the top, no tab bar', true) + inLangs(function () { return frame(390, navShell(app)); }, 'cells') +
      note('Phone · a record page: the five, then the way back. D has no Menu: nothing is hidden behind it', true) + inLangs(function () { return frame(390, navShell(rec)); }, 'cells') +
      note('Desktop · left rail (the five, the edition\'s contents), the page, the detail pane', true) + inLangs(function () { return frame(1440, navShell(Object.assign({ wide: true }, app))); }, 'cells cells--1');
  }
  function states() { return labelled('Loading', UI.loading(2)) + labelled('Empty', UI.empty('noEdition')) + labelled('Error', UI.error('editionError')); }
  function rings() {
    var h = P.headline(P.data().chart[5]);
    return labelled('Link', '<p><a href="#" class="is-focus">' + esc(t('seeOriginal')) + '</a></p>') +
      labelled('A headline that opens', '<a href="#" class="open is-focus"><p class="row-h"' + la(h.lang) + '>' + esc(h.text) + '</p></a>') +
      labelled('Main action and outlined control', '<p class="btn-row">' + UI.button(t('tellMe'), { main: true, cls: 'is-focus' }) + UI.button(t('share'), { icon: 'share', cls: 'is-focus' }) + '</p>') +
      labelled('Chip, destination, band', '<p class="btn-row"><button type="button" class="chip is-focus" aria-pressed="true">' + esc(t('all')) + '</button><a class="dest is-focus" href="#">' +
        esc(t('navSearch')) + '</a></p>' + UI.band(UI.facesOf(P.data().record)[0], { href: '#' }).replace('class="band"', 'class="band is-focus"'));
  }

  UI.components = function (root) {
    var D = P.data(), body = [
      spec('The wordmark', 'kept as it is: web/src/components/Brand.tsx, lib/mark.ts', UI.wordmark()),
      spec('The palette, with its contrast figures', 'system.md §2; computed here from the tokens as drawn', palette()),
      spec('The type scale', 'system.md §4; the figures under each are read from the page as drawn at this width', typeScale()),
      spec('The kinds of line', 'system.md §5 and README ruling 2', inLangs(lines)),
      spec('The four faces: band, mark, strip', 'colour-with-meaning.md §1 YNAB (the row is the legend), §2 Tiimo and Linear (shape with hue)', inLangs(facesSheet)),
      spec('The beam and the split (the one motion)', 'd/concepts/1-beam.html; critique.md; colour-with-meaning.md §3 (summary over parallel lanes)', inLangs(splitSheet)),
      spec('The count figure', 'colour-with-meaning.md §5 Cal AI, TradingView (number with its name)', inLangs(countSheet)),
      spec('Who reported it: one block per outlet', 'd/concepts/2-spectrum.html (form), recoloured to the who face', inLangs(blocksSheet)),
      spec('Button', 'system.md §7', inLangs(buttons)),
      spec('Chip row: one line, one selected', 'README "Fixed after the tests"', inLangs(chipRow)),
      spec('Row', 'README §4', inLangs(rows)),
      spec('Compact beam', 'd/concepts/1-beam.html (the cover\'s other items)', inLangs(beams)),
      spec('How widely reported', 'README §4', inLangs(howWidely)),
      spec('The whose-headline line, five states', 'spec 01, headline states', inLangs(whoseStates)),
      spec('Quote', 'README §4', inLangs(quotes)),
      spec('Status in words', 'spec 06', inLangs(statuses)),
      spec('Timeline node', 'd/concepts/3-threads.html (ring for one source, filled for many)', inLangs(timeline)),
      spec('The story header\'s four figures', 'spec 06', inLangs(function () { return UI.figures(D.story); })),
      spec('A professional reading', 'system.md §9', inLangs(function () {
        return labelled('Present: the red face', UI.reading(P.data().recordReading.readings[0])) + labelled('Absent: nothing is drawn, no band, no gap', '');
      })),
      spec('Panel: Who reported it, open, grouped by language, with Close', 'README §4', inLangs(whoPanel)),
      spec('Toast', 'README §4', inLangs(function () { return UI.toast(t('linkCopied'), { static: true }); })),
      spec('Input: the search field', 'README §4', inLangs(inputs)),
      spec('The edition: progress, Previous · k of n · Next, the End', 'edition-and-navigation.md; d/concepts/1-beam.html', inLangs(edition)),
      spec('Navigation', 'd/concepts/2-spectrum.html (words along the top), 3-threads.html (rail + detail pane)', navs()),
      spec('Loading, empty and error', 'system.md §13', inLangs(states)),
      spec('The focus ring on each kind of control', 'system.md §5', inLangs(rings))
    ].join('');
    root.innerHTML = '<div class="sheet"><header class="sheet-head">' + UI.wordmark() + '<h1 class="head"' + la('en') + '>Direction D · The beam: the component sheet</h1>' +
      note('One beam in, four faces out. Cyan: who reported it · amber: the exact words · red: a professional reading · violet: the story over days. Ink is the happening itself.') +
      '</header>' + body + '<footer class="foot">' + UI.footLine() + '<div class="font-warn"></div></footer></div>';
    fillPalette(root);
    UI.wire(root);
    UI.fit(root);
    scaleCaptions(root);
  };
})();
