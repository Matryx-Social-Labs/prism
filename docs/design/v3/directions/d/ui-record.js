// UI.record — Direction D · Night edition · a record: one happening's full evidence. The headline and whose it is,
// the count as the hero, the languages, the brief (Reader, or the chosen lens's reading), the photograph, who reported
// it (every report, in the data's order), the exact words (every quote, verbatim), the story it belongs to with Follow,
// then Ask and Share. Phone: one column. From 1024: the reading on the left, who reported it as a ledger on the right.
// Parameters as README §4; also ?one=1, the day's first one-outlet record. Needs ui.js and ui-today.js (UI.briefOf, UI.storyBody, UI.keep).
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

  // ---- The happening: headline, whose it is, the count (the hero), the time, the languages ----
  function top(R, pos) { // pos: "k of n" when the record is one of the edition's; from 1024 it stands above the headline, as on the cover
    var h = P.headline(R);
    return '<header class="rc-top">' + (pos ? '<p class="pos rc-pos">' + pos + '</p>' : '') + UI.test(R, h) + '<h1 class="head"' + la(h.lang) + '>' + esc(h.text) + '</h1>' + UI.whose(h) + UI.count(R) +
      UI.langs(R) + '<p class="facts rc-at">' + esc(t('latest')) + ' <span class="mono" dir="ltr">' + esc(P.time(R.latestPublishedAt)) + '</span></p>' + // one outlet: UI.count says so (R19)
      '<p class="rc-who">' + UI.moreLink(esc(t('whoReported')), '#f-who') + '</p></header>'; // medium under 47.5rem only (layout.css): the words, no number (R5)
  }
  function photo(R) { // the outlet's photograph, credited; it dissolves into the ground like the cover's
    var on = R.photo && new URLSearchParams(location.search).get('photo') !== '0'; // ?photo=0: the no-photograph record, as Today's
    return on ? '<figure class="rc-ph"><img src="' + U.url(R.photo.url) + '" alt="' + UI.credit(R.photo) + '" width="1200" height="800" onerror="this.parentNode.remove()">' +
      '<p class="facts" aria-hidden="true">' + UI.credit(R.photo) + '</p></figure>' : ''; // the alt says it; shown, not said again (R5): not a figcaption, which names the figure
  }

  // ---- The evidence ----
  function who(R) { // out of how many (one source is said once, beside the count), the split by kind in words and counts, then every report in the data's order
    var kinds = R.split && R.outlets > 1 ? Object.keys(R.split).filter(function (k) { return R.split[k]; }) : [];
    return (R.outlets === 1 ? '' : UI.outlets(R)) + (kinds.length ? '<p class="sec-l">' + dots(kinds.map(function (k) { return figs(P.count(R.split[k])) + ' ' + esc(t('kind_' + k)); })) + '</p>' : '') +
      UI.reports(R.reports);
  }
  function words(R) { // the rule, then each quote verbatim, in the language the article printed it (no translated quote: R3); reported speech is labelled and never styled as a quote
    return '<p class="sec-l">' + esc(t('exactRule')) + '</p><div class="rc-qs">' + R.quotes.map(function (q) {
      return q.speech === 'reported' ? UI.said(q) : UI.quote(q);
    }).join('') + '</div>';
  }
  function section(k, name, n, unit, body) {
    return UI.section({ k: k, name: name, n: n, unit: unit }, body, { id: 'f-' + k });
  }

  UI.record = function (root) {
    var D = P.data(), R = pick(D), k = D.edition.map(function (x) { return x.id; }).indexOf(R.id) + 1;
    var pos = k ? UI.progress(k, D.edition.length, { tag: 'span' }) : '';
    var main = '<article class="rc">' + top(R, pos) + UI.briefOf(R) + photo(R) +
      section('who', t('whoReported'), R.reports.length, t('figReports', { n: R.reports.length }), who(R)) +
      (R.quotes.length ? section('words', t('exactWords'), R.quotes.length, null, words(R)) : '') +
      (R.story ? section('story', t('partOf'), null, null, UI.storyBody(R.story, { label: false })) : '') +
      '<div class="btn-row rc-acts">' + UI.button(t('ask'), { main: true }) + UI.button(t('share'), { icon: 'share', attrs: ' data-share' }) + UI.shareSt + '</div></article>';
    root.innerHTML = UI.page({ kind: 'record', current: 'today', back: 'backToday', pos: pos || '<span></span>', main: main });
    root.querySelector('.shell-grid').classList.add('no-detail');
    root.dataset.page = 'record';
    UI.wire(root);
    UI.fit(root);
  };
})();
