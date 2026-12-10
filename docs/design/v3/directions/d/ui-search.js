// UI.search — Direction D · Night edition: search results (README §4). The hero is the field: the query that was run,
// set large in the record's voice, on a solid raised capsule (never glass: the bar is the only glass). Then the one
// filter (All · Stories · Reports), then the results. A story that runs for days is drawn on the story's own line
// (the hairline and node of its timeline) with its developments and its latest in words; a report is a row as on
// Today, its count leading. From 1280 a pane shows the selected result: a story's figure and the reports found in it,
// or a report's cover with its photograph dissolving into the ground. Page notes: docs/design/v3/pages/search.md.
// Parameters: README's `state` (loading · empty · error) and `field=empty` (the field before a query: nothing below).
(function () {
  'use strict';
  var t = P.t, U = UI.util, esc = U.esc, la = U.la, figs = U.figs, dots = U.dots;

  // D's words for the page's own lens scope (the masthead's is the day's). The same pair as the story page's.
  var SCOPE = {
    some: ['{lens} reads {k} of the {n} shown here', '{lens} यहाँ दिखाई गई {n} में से {k} पढ़ता है', '{lens} ಇಲ್ಲಿ ತೋರಿಸಿದ {n} ರಲ್ಲಿ {k} ಓದುತ್ತದೆ', '{lens} یہاں دکھائی گئی {n} میں سے {k} پڑھتا ہے'],
    none: ['No {lens} reading here', 'यहाँ कोई {lens} पढ़ाई नहीं', 'ಇಲ್ಲಿ {lens} ಓದು ಇಲ್ಲ', 'یہاں کوئی {lens} مطالعہ نہیں']
  };
  function pageScope(items) { // one span per lens; the base shows the chosen one (.scope > [data-l].on)
    var i = ['en', 'hi', 'kn', 'ur'].indexOf(P.params.lang);
    return '<p class="scope pscope" role="status">' + UI.lensSet().map(function (l) {
      if (l.slug === 'reader') return '<span data-l="reader"></span>';
      var k = items.filter(function (it) { return UI.readsOf(it).indexOf(l.slug) >= 0; }).length;
      var s = figs(SCOPE[k ? 'some' : 'none'][i].replace('{k}', P.count(k)).replace('{n}', P.count(items.length)));
      return '<span data-l="' + l.slug + '" data-lens="' + l.slot + '">' + UI.lensMark(l.slug, { s: 1 }) +
        s.replace('{lens}', '<b lang="en" dir="ltr">' + esc(l.short) + '</b>') + '</span>';
    }).join('') + '</p>';
  }

  // ---- The field, the hero: its label is the page's one h1 (read, not shown: the five already say Search) ----
  function field(q) { // an empty field takes focus so the phone's keyboard is already up (mobile-app-ui-design)
    var f = UI.field(q, 'qf', true).replace('<label class="label"', '<label class="vh"');
    return '<search class="qbox">' + (q ? f : f.replace('<input', '<input autofocus')) + '</search>';
  }

  // ---- The results ----
  function latestOf(s) { // Latest and its time (README: a moving story's time carries its word), or quiet in words
    var at = s.latest_published_at || s.lastUpdatedAt, d = UI.quietDays(at);
    return d ? UI.state(t('quiet', { d: d })) : '<p class="facts">' + dots([esc(t('latest')), '<span class="mono">' + esc(P.time(at)) + '</span>']) + '</p>';
  }
  function storyFound(s, i) { // on the story's line: its name, its developments in words, its latest
    return '<li class="found sf" data-sel="s' + i + '"' + U.edge('en') + '><span class="node" aria-hidden="true"></span>' +
      UI.headline({ text: s.label, lang: 'en' }, 'h3', 'row-h', 'story.html') +
      '<p class="facts sf-d">' + figs(P.count(s.developments) + ' ' + t('figDevelopments', { n: s.developments })) + '</p>' + latestOf(s) + '</li>';
  }
  function group(key, name, n, body) { // a heading over the 2 px rule, its count set apart at the far end
    return '<section class="sg" data-group="' + key + '" aria-labelledby="g-' + key + '">' +
      UI.sectionHead({ k: key, name: name, n: n, unit: '' }, { tag: 'h2', id: 'g-' + key }) + body + '</section>';
  }
  function results(R) {
    return group('stories', t('storiesRunning'), R.stories.length, '<ol class="sf-l">' + R.stories.map(storyFound).join('') + '</ol>') +
      group('reports', t('reports'), R.records.length, '<ol class="rf-l">' + R.records.map(function (r, i) {
        return UI.row(r, { href: 'record.html' }).replace('<li class="ri row"', '<li data-sel="r' + i + '" class="found ri row"');
      }).join('') + '</ol>');
  }

  // ---- The pane from 1280: the selected result, more than its row says ----
  function storyPane(s, R) {
    var mine = R.records.filter(function (r) { return r.story && r.story.slug === s.slug; });
    return '<article class="sp"' + U.edge('en') + '>' + UI.headline({ text: s.label, lang: 'en' }, 'h2', 'head', 'story.html') +
      '<div class="fig-c"><span class="fig-n" dir="ltr">' + esc(P.count(s.developments)) + '</span><span class="fig-t">' + esc(t('figDevelopments', { n: s.developments })) + '</span></div>' +
      latestOf(s) + (mine.length ? '<h3 class="sh sp-h">' + esc(t('reports')) + '<span class="sh-n"><b class="fig" dir="ltr">' + esc(P.count(mine.length)) + '</b></span></h3>' +
        '<ol class="sp-l">' + mine.map(function (r) { return UI.row(r, { href: 'record.html' }); }).join('') + '</ol>' : '') + '</article>';
  }
  function paneOf(R, key) {
    var i = Number(key.slice(1));
    return key[0] === 's' ? storyPane(R.stories[i], R) : UI.cover(R.records[i], { href: 'record.html', tag: 'h2' });
  }
  function paneOn(root) { var d = root.querySelector('.detail'); return getComputedStyle(d).display !== 'none'; }
  function select(root, R, key, instant) { // the row says it is the one shown; the pane prints its result in (a fade, --t-fade;
    // none on first paint or from the keyboard, where a fade only delays the reader)
    var on = paneOn(root), pane = root.querySelector('.detail');
    root.querySelectorAll('.found').forEach(function (li) {
      var sel = li.dataset.sel === key;
      li.classList.toggle('is-sel', sel && on);
      if (sel && on) li.setAttribute('aria-current', 'true'); else li.removeAttribute('aria-current');
    });
    pane.innerHTML = '<div class="pane-in' + (instant ? ' is-instant' : '') + '">' + paneOf(R, key) + '</div>';
    U.edges(pane);
    var shell = root.querySelector('[data-lens-root]');
    UI.setLens(shell, shell.dataset.cur, null, true); // the new markup takes the chosen lens at once
  }

  function body(D, s, blank) {
    if (blank) return '';
    if (s === 'loading') return UI.loading(3);
    if (s === 'error') return UI.error('searchError');
    if (s === 'empty') return '<p class="nothing">' + esc(t('searchEmpty', { q: D.searchEmpty.query })) + '</p>';
    return UI.chips([['stories', t('navStories')], ['reports', t('reports')]], 'all', t('filter')) + pageScope(D.search.records) + results(D.search);
  }
  function filter(root, e) { // a chip shows its group alone, All both. The base's chip handler hides rows by subject;
    var c = e.target.closest('.chip[data-subject]'); // these chips name kinds, so its row filter is undone here
    if (!c) return;
    root.querySelectorAll('.found[hidden]').forEach(function (r) { r.hidden = false; });
    root.querySelectorAll('[data-group]').forEach(function (g) { g.hidden = c.dataset.subject !== 'all' && c.dataset.subject !== g.dataset.group; });
  }
  UI.search = function (root) {
    var D = P.data(), s = P.params.state, blank = !s && new URLSearchParams(location.search).get('field') === 'empty';
    var q = blank ? '' : s === 'empty' ? D.searchEmpty.query : D.search.query, results = !s && !blank;
    root.innerHTML = UI.page({ kind: 'app', current: 'search', detailLabel: t('navSearch'), detail: results ? ' ' : '', main: field(q) + body(D, s, blank) });
    if (!results) root.querySelector('.shell-grid').classList.add('no-detail');
    UI.wire(root);
    UI.edgeBlocks(root);
    if (results) select(root, D.search, 's0', true);
    root.addEventListener('click', function (e) {
      filter(root, e);
      var a = e.target.closest('.found a.open');
      if (!a || !results || !paneOn(root)) return;
      e.preventDefault();
      select(root, D.search, a.closest('.found').dataset.sel, e.detail === 0); // detail 0: Enter, not a pointer
    });
  };
})();
