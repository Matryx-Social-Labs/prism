// UI.search — Direction D · The beam: search results (README §4). The field is part of D's navigation: under the
// five on a phone, in the rail from 1024. Results are beams: stories that run for days are the story face (its band
// heads the group, each found story says its developments in words); reports are ink headlines with their face strip.
// From 1280 a detail pane shows the selected result's split. Nothing here names a hue: a face is `data-face`.
// Page parameters: README's `state` (loading · empty · error; empty is a query that found nothing), and D's own
// `field=empty`: the field before a query is run (not in the contract; drawn from the stories that run for days).
(function () {
  'use strict';
  var t = P.t, U = UI.util, esc = U.esc, la = U.la, figs = U.figs, dots = U.dots;
  var QUIET_DAYS = 7; // spec 06
  // ponytail: the same two lines are in ui-story.js; they belong in ui.js as UI.quietDays (orchestrator merges)
  UI.quietDays = UI.quietDays || function (iso) {
    var d = Math.floor((Date.parse(P.data().pulledAt) - Date.parse(iso)) / 864e5);
    return d >= QUIET_DAYS ? d : 0; // 0: not quiet
  };
  // Base fix (ui.js edges), the same as in ui-story.js: a strip, a count or a split keeps the page's direction at the far edge
  UI.edgeBlocks = UI.edgeBlocks || function (root) {
    root.querySelectorAll('[data-edge] :is(.strip, .count, .split, .outlets):not([dir])').forEach(function (el) {
      el.dir = el.closest('[dir]:not([data-edge])').dir;
      el.classList.add('to-edge-block');
    });
  };
  var GROUPS = [['stories', 'navStories'], ['reports', 'reports']];

  // ---- The results ----
  function chips() { // All · Stories · Reports; the base chip row names subjects, so the kinds are drawn here
    var chip = function (code, name, on) { return '<button type="button" class="chip" data-subject="' + code + '" aria-pressed="' + on + '">' + esc(t(name)) + '</button>'; };
    return '<div class="chips" role="group" aria-label="' + esc(t('filter')) + '">' + chip('all', 'all', true) +
      GROUPS.map(function (g) { return chip(g[0], g[1], false); }).join('') + '<button type="button" class="chip chip-more" hidden></button></div>';
  }
  function storyFound(s, i) { // its name, its developments in words and its latest, or quiet by spec 06's rule
    var at = s.latest_published_at || s.lastUpdatedAt, d = UI.quietDays(at);
    return '<li class="found" data-sel="s' + i + '"><article class="beam beam--compact"' + U.edge('en') + '>' + UI.headline({ text: s.label, lang: 'en' }, 'h3', 'beam-h', 'story.html') +
      UI.strip([{ k: 'story', name: t('howUnfolded'), n: s.developments, unit: t('figDevelopments', { n: s.developments }) }]) +
      (d ? UI.state(t('quiet', { d: d })) : '<p class="facts">' + dots([esc(t('latest')), '<span class="mono">' + esc(P.time(at)) + '</span>']) + '</p>') + '</article></li>';
  }
  function reportFound(r, i) { // a compact beam, then what its strip does not print: the languages and the time
    var l = r.languages.length;
    return '<li class="found" data-sel="r' + i + '">' + UI.beam(r, { href: 'record.html' }).replace(/<\/article>$/, '<p class="facts">' +
      dots([figs(P.count(l) + ' ' + t('figLanguages', { n: l })), '<span class="mono">' + esc(P.time(r.latestPublishedAt)) + '</span>']) + '</p></article>') + '</li>';
  }
  function storiesGroup(stories) { // the story face: its band is the heading and carries the group's count
    var f = { k: 'story', name: t('storiesRunning'), n: stories.length, unit: '' };
    return '<div class="group-face" data-group="stories">' + UI.face(f, '<ul class="rows">' + stories.map(storyFound).join('') + '</ul>') + '</div>';
  }
  function reportsGroup(records) { // ink: a report found is a happening; its faces are on its strip
    return '<section class="group-ink" data-group="reports" aria-labelledby="g-reports"><h2 class="group-h" id="g-reports"><span>' + esc(t('reports')) +
      '</span><b class="fig" dir="ltr">' + esc(P.count(records.length)) + '</b></h2><ul class="rows">' + records.map(reportFound).join('') + '</ul></section>';
  }

  // ---- The detail pane: the selected result, split ----
  function storyPane(s) {
    var at = s.latest_published_at || s.lastUpdatedAt, d = UI.quietDays(at), f = { k: 'story', name: t('howUnfolded'), n: null };
    return '<article class="beam pane"' + U.edge('en') + '>' + UI.headline({ text: s.label, lang: 'en' }, 'h2', 'beam-h', 'story.html') +
      '<div class="count"><span class="count-f"><b class="count-n" dir="ltr">' + esc(P.count(s.developments)) + '</b><span class="count-u">' +
      esc(t('figDevelopments', { n: s.developments })) + '</span></span></div>' +
      (d ? UI.state(t('quiet', { d: d })) : '<p class="facts">' + dots([esc(t('latest')), '<span class="mono">' + esc(P.time(at)) + '</span>']) + '</p>') +
      UI.split([f], { hrefs: { story: 'story.html' } }) + '</article>';
  }
  function paneOf(D, key, list) {
    var i = Number(key.slice(1));
    return key[0] === 's' ? storyPane(list[i]) : UI.beam(D.search.records[i], { lead: true, href: 'record.html', hrefs: { who: 'record.html', words: 'record.html', story: 'story.html' } });
  }
  function paneOn(root) { var d = root.querySelector('.detail'); return getComputedStyle(d).display !== 'none'; }
  function select(root, D, list, key) {
    var on = paneOn(root);
    root.querySelectorAll('.found').forEach(function (li) {
      var sel = li.dataset.sel === key;
      li.classList.toggle('is-sel', sel);
      if (sel && on) li.setAttribute('aria-current', 'true'); else li.removeAttribute('aria-current');
    });
    var pane = root.querySelector('.detail');
    pane.innerHTML = paneOf(D, key, list);
    U.edges(pane);
    UI.edgeBlocks(pane);
  }

  // ---- The rail from 1024: the field (above, in the navigation) then the edition's contents ----
  function rail(D) {
    return '<p class="label rail-h">' + esc(t('listName', { n: D.edition.length })) + '</p><ol class="rail-list">' + D.edition.map(function (it, i) {
      var h = P.headline(it);
      return '<li><a class="rail-it" href="today.html"><span class="mono" dir="ltr">' + esc(P.count(i + 1)) + '</span><span class="rail-name"' + la(h.lang) + '>' + esc(h.text) + '</span></a></li>';
    }).join('') + '</ol>';
  }
  function field(q) { // the one field, in the navigation; the current destination `Search` names it on screen
    var html = UI.field(q, 'navfield');
    return '<search class="navsearch">' + html.replace('<label class="label"', '<label class="vh"') + '</search>';
  }

  function body(D, s, blank) {
    if (s === 'loading') return chips() + UI.loading(3);
    if (s === 'error') return UI.error('searchError');
    if (s === 'empty') return UI.empty('searchEmpty', { q: D.searchEmpty.query });
    if (blank) return storiesGroup(D.stories);
    return chips() + storiesGroup(D.search.stories) + reportsGroup(D.search.records);
  }
  function filter(root, e) { // a chip shows its group alone; All shows both
    var c = e.target.closest('.chip[data-subject]');
    if (!c) return;
    root.querySelectorAll('[data-group]').forEach(function (g) { g.hidden = c.dataset.subject !== 'all' && c.dataset.subject !== g.dataset.group; });
  }
  UI.search = function (root) {
    var D = P.data(), s = P.params.state, blank = new URLSearchParams(location.search).get('field') === 'empty' && !s;
    var q = blank ? '' : s === 'empty' ? D.searchEmpty.query : D.search.query, list = blank ? D.stories : D.search.stories;
    var results = !s; // a pane only where there is something to select
    root.innerHTML = UI.page({ kind: 'app', current: 'search', rail: rail(D), detailLabel: t('navSearch'),
      main: '<h1 class="vh">' + esc(t('navSearch')) + '</h1>' + body(D, s, blank) }).replace('<div class="rail-more">', field(q) + '<div class="rail-more">');
    root.querySelector('.shell').classList.toggle('no-pane', !results);
    UI.wire(root);
    UI.edgeBlocks(root);
    if (results) select(root, D, list, 's0');
    root.addEventListener('click', function (e) {
      filter(root, e);
      var a = e.target.closest('.found a.open');
      if (!a || !results || !paneOn(root)) return;
      e.preventDefault();
      select(root, D, list, a.closest('.found').dataset.sel); // the new split prints in: the one motion
    });
  };
})();
