// UI.story — Direction D · Night edition: a running story (README §4, spec 06). The hero is the story's shape, set
// as Today sets its count: the name in the record's voice, then how long it has run and how much has happened as two
// light serif figures, then how widely (outlets, languages) one step down; then where it stands now (Latest, Began)
// and Follow. Below, the timeline by day in ink: a ring for one source, a filled node for many, each entry its count,
// its time and its headline, opening its record. From 1024 the header splits (the shape | where it stands now) and the
// days move into a gutter beside the line; the rail holds the other running stories. No pane (page notes say why).
// Page notes: docs/design/v3/pages/story.md. Nothing here names a hue: a lens is data-lens and data-reads.
(function () {
  'use strict';
  var t = P.t, U = UI.util, esc = U.esc, la = U.la, edge = U.edge, figs = U.figs, dots = U.dots;
  var NEWEST = 3, DAYS = 3; // README: the three newest, then what remains of the three most recent days

  // D's words for the page's own lens scope (the masthead's is the day's). Drafts, as lib.js's are.
  var SCOPE = {
    some: ['{lens} reads {k} of the {n} shown here', '{lens} यहाँ दिखाई गई {n} में से {k} पढ़ता है', '{lens} ಇಲ್ಲಿ ತೋರಿಸಿದ {n} ರಲ್ಲಿ {k} ಓದುತ್ತದೆ', '{lens} یہاں دکھائی گئی {n} میں سے {k} پڑھتا ہے'],
    none: ['No {lens} reading here', 'यहाँ कोई {lens} पढ़ाई नहीं', 'ಇಲ್ಲಿ {lens} ಓದು ಇಲ್ಲ', 'یہاں کوئی {lens} مطالعہ نہیں']
  };
  // the lens line for a list: one span per lens, the chosen one shown by the base (.scope > [data-l].on)
  function pageScope(items) {
    var i = ['en', 'hi', 'kn', 'ur'].indexOf(P.params.lang);
    return '<p class="scope pscope" role="status">' + UI.lensSet().map(function (l) {
      if (l.slug === 'reader') return '<span data-l="reader"></span>';
      var k = items.filter(function (it) { return UI.readsOf(it).indexOf(l.slug) >= 0; }).length;
      var s = figs(SCOPE[k ? 'some' : 'none'][i].replace('{k}', P.count(k)).replace('{n}', P.count(items.length)));
      return '<span data-l="' + l.slug + '" data-lens="' + l.slot + '">' + UI.lensMark(l.slug, { s: 1 }) +
        s.replace('{lens}', '<b lang="en" dir="ltr">' + esc(l.short) + '</b>') + '</span>';
    }).join('') + '</p>';
  }

  // ---- The header (spec 06, in its order) ----
  // a figure and its label, one item of the list; its name is the two together. Not counted: — and the words, no link
  function figure(n, key, open, cls) {
    var ok = Number.isInteger(n), tag = ok ? open : 'div', wide = ok && P.count(n).length > 3 ? ' wide' : ''; // a long figure takes the row
    return '<li class="' + cls + wide + '"><' + tag + ' class="figure"><b class="fn' + (ok ? '' : ' nc') + '" dir="ltr">' + esc(ok ? P.count(n) : P.dash) + '</b> ' +
      '<span class="fu">' + esc(t(key, { n: ok ? n : 2 })) + '</span>' + (ok ? '' : '<span class="facts">' + esc(t('notCounted')) + '</span>') +
      '</' + tag.split(' ')[0] + '></li>';
  }
  // Where it stands: the story over days as the hero pair; who reported it one step down, opening its panel
  function where(S) {
    var who = 'button type="button" data-open="who" aria-haspopup="dialog"', dev = S.status === 'provisional' ? 'figReports' : 'figDevelopments';
    return '<section class="st-where" aria-labelledby="where-h"><h2 class="label" id="where-h">' + esc(t('whereItStands')) + '</h2><ul class="st-figs">' +
      figure(S.daysRunning, 'figDays', 'a href="record.html"', 'big') + figure(S.developments, dev, 'a href="#unf-h"', 'big') +
      figure(S.outlets, 'figOutlets', who, 'small') + figure(S.languages ? S.languages.length : null, 'figLanguages', who, 'small') + '</ul></section>';
  }
  // Latest or Began: its label and time, the development's headline (a link to its record), whose headline it is
  function dev(head, e, cls, count) {
    var h = P.headline(e), n = e.languages ? e.languages.length : null;
    var facts = n === null ? figs(P.count(e.outlets) + ' ' + t('figOutlets', { n: e.outlets })) : figs(t('outletsLanguages', { k: e.outlets, l: n }));
    return '<div class="st-dev ' + cls + '"' + edge(h.lang) + '>' + head + UI.headline(h, 'p', 'st-dh', 'record.html') + UI.whose(h) +
      (count ? '<p class="facts">' + dots(facts.split(' · ')) + '</p>' + (e.outlets === 1 ? UI.oneSource() : '') : '') + '</div>';
  }
  function devs(S, quiet) {
    var L = S.latest, lab = function (key, when, cls) {
      return '<p class="' + cls + ' st-when">' + dots([esc(t(key)), '<span class="mono">' + esc(when) + '</span>']) + '</p>';
    };
    return dev(quiet ? lab('lastDevelopment', P.day(L.at), 'state') : lab('latest', P.time(L.at), 'label'), L, 'st-latest', true) +
      (S.first.id !== L.id ? dev(lab('began', P.day(S.first.at), 'label'), S.first, 'st-began', false) : '');
  }
  // Share is in the top bar on every width, so the header's action is Follow alone (spec 06, rule 10)
  function head(S) {
    var prov = S.status === 'provisional', d = UI.quietDays(S.latest.at);
    return '<header class="st-head"><div class="st-shape"><p class="label st-subj">' + esc(P.subject(S.sector)) + '</p>' + (prov ? UI.state(t('provisional')) : '') +
      UI.test(S) + '<h1 class="head st-name"' + la('en') + '>' + esc(S.label) + '</h1>' + (prov ? '<p class="body">' + esc(t('provisionalSentence')) + '</p>' : '') +
      (S.outlets === 1 ? UI.oneSource() : '') + where(S) + (d ? UI.state(t('quiet', { d: d })) : '') + '</div>' +
      '<div class="st-now">' + devs(S, d > 0) + '<div class="btn-row st-act">' + UI.follow(true) + '</div></div></header>';
  }

  // ---- How it unfolded: the story's line, by day ----
  function entry(e, at) { // the node on the line, the count, the time, the headline, whose it is; one source in words
    var h = P.headline(e), one = e.outlets === 1, n = e.languages && e.languages.length;
    var sr = n ? t('countSentence', { k: e.outlets, l: n }) : P.count(e.outlets) + ' ' + t('figOutlets', { n: e.outlets });
    return '<li class="tl-e" data-reads="' + UI.readsOf(e).join(' ') + '"><span class="node' + (one ? ' node--one' : '') + '" aria-hidden="true"></span>' +
      '<span class="tl-n" aria-hidden="true" dir="ltr">' + esc(P.count(e.outlets)) + '</span><div class="tl-b"' + edge(h.lang) + '>' +
      '<p class="mono tl-at">' + esc(at) + '</p>' + UI.headline(h, 'p', 'row-h', 'record.html') + '<p class="vh">' + esc(sr) + '</p>' + UI.whose(h) +
      (one ? UI.oneSource() : '') + '<div class="ri-m">' + UI.lensRead(e) + '</div></div></li>';
  }
  function byNewest(S) { return S.timeline.slice().sort(function (a, b) { return Date.parse(b.at) - Date.parse(a.at); }); }
  function drawn(tl) { // [[day or null, entries]]: the newest three, then the rest of the most recent days under their date
    var days = tl.map(function (e) { return P.day(e.at); }).filter(function (d, i, a) { return a.indexOf(d) === i; }).slice(0, DAYS);
    return [[null, tl.slice(0, NEWEST)]].concat(days.map(function (d) {
      return [d, tl.slice(NEWEST).filter(function (e) { return P.day(e.at) === d; })];
    }).filter(function (g) { return g[1].length; }));
  }
  function unfolded(S, tl) {
    var groups = drawn(tl), shown = [].concat.apply([], groups.map(function (g) { return g[1]; }));
    var band = UI.sectionHead({ k: 'story', name: t('howUnfolded'), n: S.developments, unit: t(S.status === 'provisional' ? 'figReports' : 'figDevelopments', { n: S.developments }) }, { tag: 'h2', id: 'unf-h' });
    var lists = groups.map(function (g) {
      return (g[0] ? '<h3 class="tl-day">' + esc(g[0]) + '</h3>' : '') + '<ol class="tl-l">' + g[1].map(function (e) { return entry(e, g[0] ? P.time(e.at, e.at) : P.time(e.at)); }).join('') + '</ol>';
    }).join('');
    return '<section class="unf" aria-labelledby="unf-h">' + band + pageScope(shown) + '<div class="tl">' + lists + '</div>' +
      (S.developments > shown.length ? '<p class="older">' + UI.button(t('olderDevelopments')) + '</p>' : '') + '</section>';
  }

  // ---- The rail from 1024: the other stories that run for days, this one current ----
  function rail(D, S) {
    return '<h2 class="label rail-h">' + esc(t('storiesRunning')) + '</h2><ul class="st-rail">' + D.stories.map(function (s) {
      return '<li><a href="#"' + (s.slug === S.slug ? ' aria-current="page"' : '') + '><span class="st-rn"' + la('en') + '>' + esc(s.label) + '</span>' +
        '<span class="facts">' + figs(P.count(s.developments) + ' ' + t('figDevelopments', { n: s.developments })) + '</span></a></li>';
    }).join('') + '</ul>';
  }

  // ---- Who reported it, as a panel (spec 06): the count line, the split by kind in words, then by language ----
  var KINDS = ['national', 'intl', 'regional', 'wire'];
  function whoPanel(S) {
    var langs = S.languages ? S.languages.length : null;
    var line = langs === null ? figs(P.count(S.outlets) + ' ' + t('figOutlets', { n: S.outlets })) : figs(t('outletsLanguages', { k: S.outlets, l: langs }));
    var split = S.split ? KINDS.filter(function (k) { return S.split[k]; }).map(function (k) { return esc(t('kind_' + k)) + ' <b class="fig" dir="ltr">' + esc(P.count(S.split[k])) + '</b>'; }) : [];
    return UI.panel('who', t('whoReported'), '<p class="facts">' + dots(line.split(' · ')) + '</p>' + (split.length ? '<p class="facts">' + dots(split) + '</p>' : '') + UI.whoBody(S));
  }

  UI.story = function (root) {
    var D = P.data(), S = D.story, tl = byNewest(S);
    root.innerHTML = UI.page({ kind: 'record', current: 'stories', back: 'backStories', rail: rail(D, S), main: head(S) + unfolded(S, tl) + whoPanel(S) });
    UI.wire(root);
    UI.edgeBlocks(root);
  };
})();
