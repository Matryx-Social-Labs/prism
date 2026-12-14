// UI.search — Direction D · Night edition: search results (README §4). The hero is the field: the query that was run,
// set large in the record's voice, on a solid raised capsule (never glass: the bar is the only glass). Then the one
// filter, its chips carrying the count of each kind (All · Stories k · Reports n), so a phone that sees only stories
// on its first screen is told the reports are there. Then the two kinds, told apart in words and structure: a story
// that runs for days is its name over one line, "{d} developments · Latest {time}" (no figure leads: the large figure
// means outlets); a report is a row as on Today, its count of outlets leading. From 1280 a pane shows the selected
// result. Page notes: docs/design/v3/pages/search.md.
// Parameters: README's `state` (loading · empty · error) and `field=empty` (the field before a query: nothing below).
(function () {
  'use strict';
  var t = P.t, U = UI.util, esc = U.esc, la = U.la, figs = U.figs, dots = U.dots;

  // D's words for the page's own lens scope (the masthead's is the day's). The same pair as the story page's.
  var SCOPE = {
    some: ['{lens} reads {k} of the {n} shown here', '{lens} यहाँ दिखाई गई {n} में से {k} पढ़ता है', '{lens} ಇಲ್ಲಿ ತೋರಿಸಿದ {n} ರಲ್ಲಿ {k} ಓದುತ್ತದೆ', '{lens} یہاں دکھائی گئی {n} میں سے {k} پڑھتا ہے'],
    none: ['No {lens} reading here', 'यहाँ कोई {lens} पढ़ाई नहीं', 'ಇಲ್ಲಿ {lens} ಓದು ಇಲ್ಲ', 'یہاں کوئی {lens} مطالعہ نہیں']
  };
  // D's words for the area's one status and the pane's name (a11y H3). Drafts, as lib.js's are.
  var SAY = {
    found: ['{n} results for “{q}”', '“{q}” के लिए {n} नतीजे', '“{q}” ಗಾಗಿ {n} ಫಲಿತಾಂಶಗಳು', '“{q}” کے لیے {n} نتائج'],
    showing: ['Showing {name}', '{name} दिखाया जा रहा है', '{name} ತೋರಿಸಲಾಗುತ್ತಿದೆ', '{name} دکھایا جا رہا ہے'],
    pane: ['Selected result', 'चुना गया नतीजा', 'ಆಯ್ಕೆ ಮಾಡಿದ ಫಲಿತಾಂಶ', 'منتخب نتیجہ']
  };
  function say(key, vars) { // vars are markup already escaped
    return esc(SAY[key][['en', 'hi', 'kn', 'ur'].indexOf(P.params.lang)]).replace(/\{(\w+)\}/g, function (_, k) { return vars[k]; });
  }
  // the query echoed, isolated; the fixture's queries are English (where the product knows the language it sets it here)
  function echo(q) { return '<bdi' + la('en') + '>' + esc(q) + '</bdi>'; }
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
  // "{d} developments · Latest {time}": a moving story's time carries its word (a fact). Gone quiet is the exception: a
  // state line of its own under the facts, never inside them (DESIGN.md Density; ruling R1 1A)
  function latestOf(s) {
    var at = s.latest_published_at || s.lastUpdatedAt, d = UI.quietDays(at), n = figs(P.count(s.developments) + ' ' + t('figDevelopments', { n: s.developments }));
    return '<p class="facts sf-d">' + dots(d ? [n] : [n, esc(t('latest')) + ' <span class="mono">' + esc(P.time(at)) + '</span>']) + '</p>' + (d ? UI.state(t('quiet', { d: d })) : '');
  }
  function storyFound(s, i) { // a story reads as a story: its name, then how much has happened and when it last moved
    return '<li class="found sf" data-sel="s' + i + '">' + UI.headline({ text: s.label, lang: 'en' }, 'h3', 'row-h', 'story.html') + latestOf(s) + '</li>';
  }
  function group(key, name, n, body) { // a heading over the 2 px rule, its count set apart at the far end
    return '<section class="sg" data-group="' + key + '" aria-labelledby="g-' + key + '">' +
      UI.sectionHead({ k: key, name: name, n: n, unit: '' }, { tag: 'h2', id: 'g-' + key }) + body + '</section>';
  }
  function results(R) {
    return group('stories', t('storiesRunning'), R.stories.length, '<ol class="sf-l">' + R.stories.map(storyFound).join('') + '</ol>') +
      group('reports', t('reports'), R.records.length, '<ol class="rf-l">' + R.records.map(function (r, i) {
        return UI.row(r, { href: 'record.html' }).replace(/^<li class="/, '<li data-sel="r' + i + '" class="found ');
      }).join('') + '</ol>');
  }

  // ---- The pane from 1280: the selected result, more than its row says ----
  function storyPane(s, R) {
    var mine = R.records.filter(function (r) { return r.story && r.story.slug === s.slug; });
    return '<article class="sp">' + UI.headline({ text: s.label, lang: 'en' }, 'h2', 'head', 'story.html') +
      latestOf(s) + (mine.length ? '<h3 class="sh sp-h">' + esc(t('reports')) + '<span class="sh-n"><b class="fig" dir="ltr">' + esc(P.count(mine.length)) + '</b></span></h3>' +
        '<ol class="sp-l">' + mine.map(function (r) { return UI.row(r, { href: 'record.html' }); }).join('') + '</ol>' : '') + '</article>';
  }
  function paneOf(R, key) {
    var i = Number(key.slice(1));
    return key[0] === 's' ? storyPane(R.stories[i], R) : UI.cover(R.records[i], { href: 'record.html', tag: 'h2' });
  }
  function paneOn(root) { var d = root.querySelector('.detail'); return getComputedStyle(d).display !== 'none'; }
  function select(root, R, key, instant, first) { // first: the first paint, which the area's status has already said // the row says it is the one shown; the pane prints its result in (a fade, --t-fade;
    // none on first paint or from the keyboard, where a fade only delays the reader)
    var on = paneOn(root), pane = root.querySelector('.detail');
    root.querySelectorAll('.found').forEach(function (li) {
      var sel = li.dataset.sel === key;
      li.classList.toggle('is-sel', sel && on);
      var a = li.querySelector('a.open'); // on the link, which is announced as current; an li is not (a11y H1)
      if (sel && on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      if (sel && on && !first) root.querySelector('.sq-st').innerHTML = say('showing', { name: esc(li.querySelector('.row-h').textContent) });
    });
    pane.innerHTML = '<div class="pane-in' + (instant ? ' is-instant' : '') + '">' + paneOf(R, key) + '</div>';
    var shell = root.querySelector('[data-lens-root]');
    UI.setLens(shell, shell.dataset.cur, null, true); // the new markup takes the chosen lens at once
  }

  function chips(R) { // the base's chips, each kind with its count from the data (All carries none: it is both)
    var n = { stories: R.stories.length, reports: R.records.length };
    return UI.chips([['stories', t('navStories')], ['reports', t('reports')]], 'all', t('filter')).replace(/data-subject="(stories|reports)"([^>]*)>([^<]*)</g, function (m, k, a, name) {
      return 'data-subject="' + k + '"' + a + '>' + name + ' <b class="fig" dir="ltr">' + esc(P.count(n[k])) + '</b><';
    });
  }
  function body(D, s, blank) {
    if (blank) return '';
    if (s === 'loading') return UI.loadingSay() + UI.loading(3);
    if (s === 'error') return UI.error('searchError');
    if (s === 'empty') return UI.empty('searchEmpty', { q: D.searchEmpty.query }); // the one empty form (R14)
    var R = D.search; // the area's one polite status: the count of what was found, and later what the pane shows
    return UI.status(say('found', { n: esc(P.count(R.stories.length + R.records.length)), q: echo(R.query) })).replace('<p class="vh"', '<p class="vh sq-st"') +
      chips(R) + pageScope(R.records) + results(R);
  }
  UI.search = function (root) {
    var D = P.data(), s = P.params.state, blank = !s && new URLSearchParams(location.search).get('field') === 'empty';
    var q = blank ? '' : s === 'empty' ? D.searchEmpty.query : D.search.query, results = !s && !blank;
    root.innerHTML = UI.page({ kind: 'app', current: 'search', detailLabel: say('pane', {}), detail: results || s === 'error' ? ' ' : '', main: field(q) + body(D, s, blank) });
    if (!results) root.querySelector('.shell-grid').classList.add('no-detail');
    UI.wire(root);
    if (results) select(root, D.search, 's0', true, true);
    root.addEventListener('retry', function () { // Try again succeeded: the results in place, focus on the first group's heading (a11y H4)
      P.params.state = ''; // ponytail: D's states are address parameters; the loaded state is the same address without one
      var u = new URL(location.href); u.searchParams.delete('state'); history.replaceState(null, '', u);
      root.querySelector('main').innerHTML = field(D.search.query) + body(D, '', false);
      root.querySelector('.shell-grid').classList.remove('no-detail');
      results = true;
      select(root, D.search, 's0', true, true);
      UI.fit(root);
      var h = root.querySelector('.sg .sh');
      h.tabIndex = -1;
      h.focus({ focusVisible: true });
    });
    root.addEventListener('click', function (e) {
      var a = e.target.closest('.found a.open');
      if (!a || !results || !paneOn(root)) return;
      e.preventDefault();
      select(root, D.search, a.closest('.found').dataset.sel, e.detail === 0); // detail 0: Enter, not a pointer
    });
  };
})();
