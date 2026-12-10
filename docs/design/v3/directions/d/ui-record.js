// UI.record — Direction D · a record: the split in full. The happening in ink at the top, then its faces, each a
// section under its band: who reported it, the exact words, a reading (only when the record has one), the story
// over days. Desktop: one column per face. Parameters as README §4; also ?one=1, the day's first one-outlet record.
// Lens hook: a reading carries data-lens="{lens id}" on its band, its section and <main>, so a per-lens hue, shape
// and a lens picker attach there; nothing here names a face's colour.
(function () {
  'use strict';
  var t = P.t, U = UI.util, esc = U.esc, la = U.la, figs = U.figs, dots = U.dots;

  // The one-outlet record has no reports list in the data; its one report is its one outlet headline, as printed
  function oneSource(D) {
    var R = D.chart.filter(function (r) { return r.outlets === 1; })[0];
    return Object.assign({}, R, { quotes: [], readings: [], reports: R.outletHeadlines.map(function (h, i) {
      return { n: i + 1, outlet: h.outlet, lang: h.lang, publishedAt: h.publishedAt, title: h.title, url: null };
    }) });
  }
  function pick(D) {
    if (P.params.reading) return D.recordReading;
    if (new URLSearchParams(location.search).get('one') === '1') return oneSource(D);
    return P.params.lang === 'kn' ? D.recordKn : D.record;
  }

  // ---- The happening: ink, then its count, then its split (each band opens its face below) ----
  function top(R, faces) {
    var h = P.headline(R), hrefs = {};
    faces.forEach(function (f) { hrefs[f.k] = '#f-' + f.k; });
    return '<header class="rec-top"><div class="rec-beam"' + U.edge(h.lang) + '>' + UI.test(R, h) + '<h1 class="head"' + la(h.lang) + '>' + esc(h.text) + '</h1>' +
      UI.whose(h) + UI.count(R) + '<p class="facts mono">' + esc(P.time(R.latestPublishedAt)) + '</p>' + (R.outlets === 1 ? UI.oneSource() : '') + '</div>' + UI.strip(faces, { hrefs: hrefs }) + '</header>';
  }
  function summary(R) { // who wrote it comes before what it says
    if (!R.summary) return '';
    return '<section class="rec-sum" aria-labelledby="sum-h"><h2 class="sec-h" id="sum-h">' + esc(t('summary')) + '</h2><p class="facts">' +
      figs(t('summaryNote', { k: R.reports.length })) + '</p><p class="body"' + la('en') + '>' + esc(R.summary) + '</p></section>';
  }

  // ---- The faces ----
  function who(R, D) { // one block an outlet, out of how many, the split by kind in words and counts, then every report in the data's order
    var kinds = R.split ? Object.keys(R.split).filter(function (k) { return R.split[k]; }) : [];
    return '<div class="blocks" aria-hidden="true">' + new Array(R.outlets + 1).join('<i></i>') + '</div>' +
      (R.outlets === 1 ? UI.oneSource() : '<p class="facts">' + figs(t('outletsOfN', { k: R.outlets, N: D.monitoredOutlets })) + '</p>') +
      (kinds.length ? '<p class="facts">' + dots(kinds.map(function (k) { return esc(t('kind_' + k)) + ' <b class="fig" dir="ltr">' + esc(P.count(R.split[k])) + '</b>'; })) + '</p>' : '') +
      '<ol class="rows">' + R.reports.map(UI.reportRow).join('') + '</ol>';
  }
  function words(R) { // the rule, then each quote verbatim with its line; reported speech is labelled and never styled as a quote
    return '<p class="facts">' + esc(t('exactRule')) + '</p><div class="quotes">' + R.quotes.map(function (q) {
      return q.speech === 'reported' ? UI.said(q) : UI.quote(q, q.translated ? t('translated') : '');
    }).join('') + '</div>';
  }
  function reading(r) { // its name (the band), who wrote it, its text, its points; `facts` have no reader's words yet
    return '<p class="facts">' + esc(t('readingNote')) + '</p><p class="body"' + la('en') + '>' + esc(r.text) + '</p>' +
      '<ul class="points"' + la('en') + '>' + r.points.map(function (p) { return '<li class="body">' + esc(p) + '</li>'; }).join('') + '</ul>';
  }
  function faceBody(f, R, D) {
    if (f.k === 'who') return who(R, D);
    if (f.k === 'words') return words(R);
    if (f.k === 'reading') return reading(R.readings.filter(function (r) { return r.name === f.name; })[0]);
    return UI.storyBody(R.story, false);
  }
  function lensHook(root, R) { // data-lens on every reading band and section, and on <main> for the first
    var lenses = (R.readings || []).map(function (r) { return r.lens; });
    root.querySelectorAll('[data-face="reading"]').forEach(function (el, i) { el.dataset.lens = lenses[i % lenses.length]; });
    if (lenses.length) root.querySelector('main').dataset.lens = lenses[0];
  }

  UI.record = function (root) {
    var D = P.data(), R = pick(D), faces = UI.sectionsOf(R, { hero: true });
    var mid = summary(R) + (R.photo ? UI.photo(R.photo) : '');
    var main = top(R, faces) + (mid ? '<div class="rec-mid">' + mid + '</div>' : '') +
      '<div class="faces">' + faces.map(function (f) { return UI.section(f, faceBody(f, R, D), { id: 'f-' + f.k }); }).join('') + '</div>' +
      '<div class="btn-row rec-acts">' + UI.button(t('ask'), { main: true }) + UI.button(t('share'), { icon: 'share', attrs: ' data-share' }) + '</div>';
    root.innerHTML = UI.page({ kind: 'record', current: 'today', back: 'backToday', main: main, rail: UI.todayRail(0) });
    root.querySelector('.shell-grid').classList.add('no-detail');
    root.dataset.page = 'record';
    lensHook(root, R);
    UI.wire(root);
    UI.fit(root);
  };
})();
