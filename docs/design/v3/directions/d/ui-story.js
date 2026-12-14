// UI.story — Direction D · Night edition: a running story (README §4, spec 06). The header is the story's name in the
// record's voice, then its span as one line in the interface face (days running · developments · outlets ·
// languages, each a link, the figures at text scale), Follow beside it; then the hero, where it stands now: `Latest`
// loud (its headline at headline scale, whose it is, its count in words) and `Began` quiet. No figure is drawn large:
// the large figure means outlets on every other screen, and the one outlet count that could stand here is either the
// story's (already in the line) or the latest development's (often a giant "1"). Below, the timeline by day in ink: a
// ring for one source, a filled node for many, each entry its time, headline, whose it is and its count in words.
// From 1024 Latest and Began stand side by side under the name, the days move into a gutter beside the line, and the
// rail holds the other running stories. No pane (page notes say why). Page notes: docs/design/v3/pages/story.md.
// Nothing here names a hue: a lens is data-lens and data-reads.
(function () {
  'use strict';
  var t = P.t, U = UI.util, esc = U.esc, la = U.la, figs = U.figs, dots = U.dots;
  var NEWEST = 3, DAYS = 3; // README: the three newest, then what remains of the three most recent days

  // Ruling 3: no "k of n" on a story. Under a lens that reads nothing drawn here, the page says so; when it reads
  // something, the entries it reads carry "<Lens> reading" and the page says nothing more. A draft, as lib.js's are.
  var NONE = ['No {lens} reading here', 'यहाँ कोई {lens} पढ़ाई नहीं', 'ಇಲ್ಲಿ {lens} ಓದು ಇಲ್ಲ', 'یہاں کوئی {lens} مطالعہ نہیں'];
  function pageScope(items) { // one span per lens, the chosen one shown by the base (.scope > [data-l].on); empty when it reads here
    var none = NONE[['en', 'hi', 'kn', 'ur'].indexOf(P.params.lang)];
    return '<p class="scope pscope" role="status">' + UI.lensSet().map(function (l) {
      var reads = l.slug === 'reader' || items.some(function (it) { return UI.readsOf(it).indexOf(l.slug) >= 0; });
      return '<span data-l="' + l.slug + '" data-lens="' + l.slot + '">' + (reads ? '' : UI.lensMark(l.slug, { s: 1 }) +
        esc(none).replace('{lens}', '<b lang="en" dir="ltr">' + esc(l.short) + '</b>')) + '</span>';
    }).join('') + '</p>';
  }

  // ---- The header (spec 06's content; the figures as one line, Follow with the name) ----
  // one figure of the line: its count at text scale and its label, the two its name; not counted: the label and the words, no link
  function spanItem(n, key, open) {
    var ok = Number.isInteger(n), tag = ok ? open : 'span', end = '</' + tag.split(' ')[0] + '>';
    return '<li class="dp"><' + tag + ' class="sp-i' + (ok ? '' : ' nc') + '">' + (ok ? '<b class="sp-n" dir="ltr">' + esc(P.count(n)) + '</b> ' : '') + // not counted: no dash (R21)
      '<span class="sp-u">' + esc(t(key, { n: ok ? n : 2 })) + '</span>' + (ok ? '' : ' <span class="sp-nc">' + esc(t('notCounted')) + '</span>') + end + '</li>';
  }
  function span(S) { // days opens the first record (as Began), developments the timeline, outlets and languages the panel
    var who = 'button type="button" data-open="who" aria-haspopup="dialog"', dev = S.status === 'provisional' ? 'figReports' : 'figDevelopments';
    return '<div class="dots st-span"><ul class="dl">' + spanItem(S.daysRunning, 'figDays', 'a href="record.html"') +
      spanItem(S.developments, dev, 'a href="#unf-h"') + (S.outlets === 1 ? '' : spanItem(S.outlets, 'figOutlets', who)) + // one outlet: "One source so far" alone (R19)
      spanItem(S.languages ? S.languages.length : null, 'figLanguages', who) + '</ul></div>';
  }
  function identity(S, quiet) {
    var prov = S.status === 'provisional';
    return '<div class="st-id"><p class="label st-subj">' + esc(P.subject(S.sector)) + '</p>' + (prov ? UI.state(t('provisional')) : '') + UI.test(S) +
      '<h1 class="head st-name"' + la('en') + '>' + esc(S.label) + '</h1>' + (prov ? '<p class="body">' + esc(t('provisionalSentence')) + '</p>' : '') +
      (S.outlets === 1 ? UI.oneSource() : '') + '<div class="st-line">' + span(S) + UI.follow(S.label) + '</div>' +
      (quiet ? UI.state(t('quiet', { d: quiet })) : '') + '</div>';
  }
  // Latest or Began: its label and time, the development's headline (a link to its record), whose headline it is,
  // its count in words; the chosen lens's "<Lens> reading" when it reads it
  function dev(when, e, cls, hcls) {
    var h = P.headline(e), n = e.languages ? e.languages.length : null, one = e.outlets === 1;
    var facts = n === null ? (one ? '' : P.count(e.outlets) + ' ' + t('figOutlets', { n: e.outlets })) : t('outletsLanguages', { k: e.outlets, l: n });
    if (one && n !== null) facts = facts.split(' · ')[1]; // one outlet: no "1 outlet" before "One source so far" (R19)
    return '<div class="st-dev ' + cls + '" data-reads="' + UI.readsOf(e).join(' ') + '">' + when + UI.headline(h, 'h3', hcls + ' st-dh', 'record.html') +
      UI.whose(h) + (facts ? '<p class="facts">' + dots(figs(facts).split(' · ')) + '</p>' : '') + (one ? UI.oneSource() : '') + UI.lensRead(e) + '</div>';
  }
  function when(key, at) { return '<p class="label st-when">' + dots([esc(t(key)), '<span class="mono">' + esc(at) + '</span>']) + '</p>'; }
  function now(S, quiet) { // Where it stands now: Latest (or Last development, quiet) loud; Began quiet when it differs
    var L = S.latest, head = quiet ? when('lastDevelopment', P.day(L.at)) : when('latest', P.time(L.at));
    return '<section class="st-now" aria-labelledby="where-h">' + UI.sectionHead({ k: 'now', name: t('whereItStands') }, { tag: 'h2', id: 'where-h' }) +
      '<div class="st-devs">' + dev(head, L, 'st-latest', 'head') +
      (S.first.id !== L.id ? dev(when('began', P.day(S.first.at)), S.first, 'st-began', 'row-h') : '') + '</div></section>';
  }
  function head(S) {
    var quiet = UI.quietDays(S.latest.at);
    return '<header class="st-head">' + identity(S, quiet) + now(S, quiet) + '</header>';
  }

  // ---- How it unfolded: the story's line, by day. An entry is the base's timeline node (time, headline, whose, its
  // count in words or "One source so far"), plus the lens's "<Lens> reading" ----
  function entry(e, clock, h) {
    return UI.node(e, { clock: clock, h: h }).replace('<li class="tl-e"', '<li class="tl-e" data-reads="' + UI.readsOf(e).join(' ') + '"')
      .replace(/<\/li>$/, UI.lensRead(e) + '</li>');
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
    var lists = groups.map(function (g) { // under a day header its entries are h4 and its list is named by it; the newest three h3 (R11)
      var did = g[0] ? U.id('day') : '';
      return (g[0] ? '<h3 class="tl-day" id="' + did + '">' + esc(g[0]) + '</h3>' : '') + '<ol class="tl-l"' + (did ? ' aria-labelledby="' + did + '"' : '') + '>' +
        g[1].map(function (e) { return entry(e, !!g[0], g[0] ? 'h4' : 'h3'); }).join('') + '</ol>';
    }).join('');
    return '<section class="unf" aria-labelledby="unf-h">' + band + pageScope(shown.concat([S.latest, S.first])) + '<div class="tl">' + lists + '</div>' +
      (S.developments > shown.length ? '<p class="older">' + UI.button(t('olderDevelopments')) + '</p>' : '') + '</section>';
  }

  // ---- The rail from 1024: the other stories that run for days, this one current (ink and weight, no stripe) ----
  function rail(D, S) {
    return '<nav class="st-railnav" aria-label="' + esc(t('storiesRunning')) + '"><p class="label rail-h">' + esc(t('storiesRunning')) + '</p><ul class="st-rail">' + D.stories.map(function (s) {
      return '<li><a href="#"' + (s.slug === S.slug ? ' aria-current="page"' : '') + '><span class="st-rn"' + la('en') + '>' + esc(s.label) + '</span>' +
        '<span class="facts">' + figs(P.count(s.developments) + ' ' + t('figDevelopments', { n: s.developments })) + '</span></a></li>';
    }).join('') + '</ul></nav>';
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
  };
})();
