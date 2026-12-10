// UI.story — Direction D · The beam: a running story (README §4, spec 06). The story face opened: the header with
// its two faces (the story over days, who reported it) carrying the four figures, Latest and Began, Follow and
// Share; then the timeline on the story's line, a ring for one source and a filled node for many, each entry a beam
// (ink headline + its face strip). From 1280 a detail pane shows the selected entry's split.
// Built on ui.js; nothing here hardcodes a hue: a face is `data-face` and the tokens say what colour it is.
(function () {
  'use strict';
  var t = P.t, U = UI.util, esc = U.esc, la = U.la, edge = U.edge, figs = U.figs, dots = U.dots;
  var QUIET_DAYS = 7; // spec 06
  // ponytail: the same two lines are in ui-search.js; they belong in ui.js as UI.quietDays (orchestrator merges)
  UI.quietDays = UI.quietDays || function (iso) {
    var d = Math.floor((Date.parse(P.data().pulledAt) - Date.parse(iso)) / 864e5);
    return d >= QUIET_DAYS ? d : 0; // 0: not quiet
  };
  // Base fix (ui.js edges): in a block set to the far edge, the strip, the count and the split keep the page's
  // direction and sit at that edge, so `1 outlet` never reads `outlet 1`. Orchestrator: fold into UI.util.edges.
  UI.edgeBlocks = UI.edgeBlocks || function (root) {
    root.querySelectorAll('[data-edge] :is(.strip, .count, .split, .outlets):not([dir])').forEach(function (el) {
      el.dir = el.closest('[dir]:not([data-edge])').dir;
      el.classList.add('to-edge-block');
    });
  };
  var WHO = 'button type="button" class="figure" data-open="who" aria-haspopup="dialog"';

  // ---- The header (spec 06, in its order) ----
  function figure(n, key, tag) { // a figure and its label, a link or a button; not counted: — and the words, not a link
    var ok = Number.isInteger(n), open = ok ? tag : 'div class="figure"';
    return '<li><' + open + '><b class="count-n count-n--s' + (ok ? '' : ' nc') + '" dir="ltr">' + esc(ok ? P.count(n) : P.dash) + '</b>' +
      '<span class="count-u">' + esc(t(key, { n: ok ? n : 2 })) + '</span>' + (ok ? '' : '<span class="facts">' + esc(t('notCounted')) + '</span>') +
      '</' + open.split(' ')[0] + '></li>';
  }
  // Where it stands: the four figures, in two faces. The story over days (days, developments) leads to the story
  // itself; who reported it (outlets, languages) opens its panel. Each face is its band with its name, then its figures.
  function where(S) {
    var prov = S.status === 'provisional', langs = S.languages ? S.languages.length : null;
    var storyBand = UI.band({ k: 'story', name: t('howUnfolded'), n: null }, { href: '#unf-h' });
    var whoBand = UI.band({ k: 'who', name: t('whoReported'), n: null }, { tag: 'button' })
      .replace('<button class="band"', '<button type="button" class="band" data-open="who" aria-haspopup="dialog"');
    return '<div class="where"><p class="label">' + esc(t('whereItStands')) + '</p><div class="where-faces">' +
      '<div class="st-face" data-face="story">' + storyBand + '<ul class="figs">' + figure(S.daysRunning, 'figDays', 'a class="figure" href="record.html"') +
      figure(S.developments, prov ? 'figReports' : 'figDevelopments', 'a class="figure" href="#unf-h"') + '</ul></div>' +
      '<div class="st-face" data-face="who">' + whoBand + '<ul class="figs">' + figure(S.outlets, 'figOutlets', WHO) + figure(langs, 'figLanguages', WHO) +
      '</ul></div></div></div>';
  }
  function dev(label, e, count) { // Latest or Began: its label and time, the headline (a link to its record), whose it is
    var h = P.headline(e);
    return '<div class="dev"' + edge(h.lang) + '>' + label + UI.headline(h, 'p', 'dev-h', 'record.html') + UI.whose(h) +
      (count ? '<p class="facts">' + dots(figs(t('outletsLanguages', { k: e.outlets, l: e.languages.length })).split(' · ')) + '</p>' +
        (e.outlets === 1 ? UI.oneSource() : '') : '') + '</div>';
  }
  function devs(S, quiet) {
    var L = S.latest, lab = function (key, when, cls) {
      return '<p class="' + cls + '">' + dots([esc(t(key)), '<span class="mono">' + esc(when) + '</span>']) + '</p>';
    };
    return '<div class="devs">' + dev(quiet ? lab('lastDevelopment', P.day(L.at), 'state') : lab('latest', P.time(L.at), 'label'), L, true) +
      (S.first.id !== L.id ? dev(lab('began', P.day(S.first.at), 'label'), S.first, false) : '') + '</div>';
  }
  function head(S) {
    var prov = S.status === 'provisional', d = UI.quietDays(S.latest.at);
    return '<header class="st-head" data-face="story"><p class="label">' + esc(P.subject(S.sector)) + '</p>' + (prov ? UI.state(t('provisional')) : '') +
      UI.test(S) + '<h1 class="head"' + la('en') + '>' + esc(S.label) + '</h1>' + (prov ? '<p class="body">' + esc(t('provisionalSentence')) + '</p>' : '') +
      (S.outlets === 1 ? UI.oneSource() : '') + where(S) + (d ? UI.state(t('quiet', { d: d })) : '') + devs(S, d > 0) +
      '<div class="btn-row">' + UI.button(t('follow'), { main: true }) + UI.button(t('share'), { icon: 'share', attrs: ' data-share' }) + '</div></header>';
  }

  // ---- How it unfolded: one line of days, the story's ----
  function entryFaces(e) { return [{ k: 'who', name: t('whoReported'), n: e.outlets, unit: t('figOutlets', { n: e.outlets }) }]; }
  function entry(e, i, at) { // a beam on the line: the node (ring: one source), the time, the ink headline, whose it is, its strip
    var h = P.headline(e);
    return '<li class="tl-e" data-i="' + i + '"><span class="node' + (e.outlets === 1 ? ' node--one' : '') + '" aria-hidden="true"></span>' +
      '<div class="tl-b"' + edge(h.lang) + '><p class="facts mono when">' + esc(at) + '</p>' + UI.headline(h, 'p', 'row-h', 'record.html') + UI.whose(h) +
      UI.strip(entryFaces(e)) + (e.outlets === 1 ? UI.oneSource() : '') + '</div></li>';
  }
  function byNewest(S) { return S.timeline.slice().sort(function (a, b) { return Date.parse(b.at) - Date.parse(a.at); }); }
  // The three newest; then what remains of the three most recent days, each under its date; then Older developments
  function unfolded(S, tl) {
    var dayOf = function (e) { return P.day(e.at); }, drawn = 3;
    var days = tl.map(dayOf).filter(function (d, i, a) { return a.indexOf(d) === i; }).slice(0, 3);
    var list = function (es, clock) {
      return '<ol class="tl-list">' + es.map(function (e) { var i = tl.indexOf(e); return entry(e, i, clock ? P.time(e.at, e.at) : P.time(e.at)); }).join('') + '</ol>';
    };
    var byDay = days.map(function (d) {
      var es = tl.slice(3).filter(function (e) { return dayOf(e) === d; });
      drawn += es.length;
      return es.length ? '<h3 class="label tl-day">' + esc(d) + '</h3>' + list(es, true) : '';
    }).join('');
    var band = UI.band({ k: 'story', name: t('howUnfolded'), n: S.developments, unit: t(S.status === 'provisional' ? 'figReports' : 'figDevelopments', { n: S.developments }) }, { tag: 'h2' });
    return '<section class="unf" aria-labelledby="unf-h">' + band.replace('<h2 class="band"', '<h2 class="band" id="unf-h"') +
      '<div class="tl" data-face="story">' + list(tl.slice(0, 3), false) + byDay + '</div>' +
      (S.developments > Math.min(drawn, tl.length) ? '<p class="older">' + UI.button(t('olderDevelopments')) + '</p>' : '') + '</section>';
  }

  // ---- The detail pane: the selected entry, split ----
  function entryCount(e) { // the outlets as the figure; the languages only where the data counts them
    if (e.languages) return UI.count(e);
    return '<div class="count"><p class="vh">' + esc(P.count(e.outlets) + ' ' + t('figOutlets', { n: e.outlets })) + '</p><span class="count-f" aria-hidden="true">' +
      '<b class="count-n" dir="ltr">' + esc(P.count(e.outlets)) + '</b><span class="count-u">' + esc(t('figOutlets', { n: e.outlets })) + '</span></span></div>';
  }
  function outletRow(o) { // one outlet that reported the entry, and its headline as printed
    return '<li class="row"' + edge(o.lang) + '><p class="facts">' + dots(['<span' + la('en') + '>' + esc(o.outlet) + '</span>', '<span class="mono">' + esc(P.time(o.publishedAt)) + '</span>']) +
      '</p><p class="row-h"' + la(o.lang) + '>' + esc(o.title) + '</p></li>';
  }
  function detail(e) {
    var h = P.headline(e), f = entryFaces(e)[0];
    return '<article class="beam pane"' + edge(h.lang) + '><p class="facts mono">' + esc(P.time(e.at)) + '</p>' +
      UI.headline(h, 'h2', 'beam-h', 'record.html') + UI.whose(h) + entryCount(e) +
      UI.split([Object.assign({}, f, { n: null })], { hrefs: { who: '#pane-who' } }) + '</article>' +
      UI.face(f, UI.outlets(e) + '<ul class="rows">' + e.outletHeadlines.map(outletRow).join('') + '</ul>', { id: 'pane-who' });
  }
  function paneOn(root) { var d = root.querySelector('.detail'); return d && getComputedStyle(d).display !== 'none'; }
  function select(root, tl, i) { // from 1280 a headline in the timeline opens its entry in the pane; below, it opens the record
    var pane = root.querySelector('.detail'), on = paneOn(root);
    root.querySelectorAll('.tl-e').forEach(function (li) {
      var sel = Number(li.dataset.i) === i;
      li.classList.toggle('is-sel', sel);
      if (sel && on) li.setAttribute('aria-current', 'true'); else li.removeAttribute('aria-current');
    });
    pane.innerHTML = detail(tl[i]);
    U.edges(pane);
    UI.edgeBlocks(pane);
  }

  // ---- The rail from 1024: the stories that run for days, this one current ----
  function rail(D, S) {
    return '<p class="label rail-h">' + esc(t('storiesRunning')) + '</p><ul class="rail-list">' + D.stories.map(function (s) {
      var cur = s.slug === S.slug;
      return '<li><a class="rail-it" data-face="story" href="#"' + (cur ? ' aria-current="page"' : '') + la('en') + '>' + UI.faceMark('story') +
        '<span><span class="rail-name">' + esc(s.label) + '</span><span class="facts">' + figs(t('developments', { d: s.developments })) + '</span></span></a></li>';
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
    root.innerHTML = UI.page({ kind: 'record', current: 'stories', back: 'backStories', rail: rail(D, S), detailLabel: t('howUnfolded'),
      main: head(S) + unfolded(S, tl) + whoPanel(S) });
    UI.wire(root);
    UI.edgeBlocks(root);
    select(root, tl, 0);
    root.addEventListener('click', function (e) {
      var a = e.target.closest('.tl-e a.open');
      if (!a || !paneOn(root)) return;
      e.preventDefault();
      select(root, tl, Number(a.closest('.tl-e').dataset.i)); // the new split prints in: the one motion
    });
  };
})();
