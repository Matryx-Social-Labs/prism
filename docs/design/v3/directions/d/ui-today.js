// UI.today — Direction D · Today: the edition opened on its cover (the whole day: the lead's split drawn, the rest
// as compact beams); opening any happening enters the sequence, one at a time with the split in full, then End.
// ?view=seq&i=k opens happening k, ?view=end the End, so each can be shot directly. Also UI.todayRail and
// UI.storyBody, which the record page uses. Builds on ui.js (UI.*); sentences from P, D's own from UI.dt.
(function () {
  'use strict';
  var t = P.t, U = UI.util, esc = U.esc, la = U.la, figs = U.figs, dots = U.dots, dt = UI.dt;
  // ponytail: "read" lasts for this visit only; a stored read state (T-038's edition document) is the upgrade
  var seen = {};

  // ---- Where the reader is: the cover, happening k, or the End; the address carries it ----
  function where(search) {
    var q = new URLSearchParams(search), v = q.get('view'), n = P.data().edition.length;
    if (P.params.state || (v !== 'seq' && v !== 'end')) return { view: 'cover', i: 0 };
    if (v === 'end') return { view: 'end', i: n + 1 };
    return { view: 'seq', i: Math.min(Math.max(parseInt(q.get('i'), 10) || 1, 1), n) };
  }
  function href(view, i) { // today.html with the page's own parameters kept (theme, lang, photo, …)
    var q = new URLSearchParams(location.search);
    q.delete('view'); q.delete('i');
    if (view !== 'cover') q.set('view', view);
    if (view === 'seq') q.set('i', i);
    var s = q.toString();
    return 'today.html' + (s ? '?' + s : '');
  }
  UI.todayHref = href;

  // ---- The edition head and the progress rail ----
  function dateHead(D) { return t('editionHead', { date: P.day(D.pulledAt) }); }
  function head(D, state, hidden) {
    var line = state ? '' : '<p class="facts">' + dots(figs(t('editionLine', { n: D.edition.length, time: P.time(D.pulledAt) })).split(' · ')) + '</p>';
    return '<header class="ed-head' + (hidden ? ' vh' : '') + '"><h1 class="sec-h ed-h">' + esc(dateHead(D)) + '</h1>' + line + '</header>';
  }
  // On the cover each segment opens its happening; inside the sequence the whole rail is one way back to the cover.
  function progress(D, k) {
    var n = D.edition.length, inside = k > 0, s = '';
    for (var i = 1; i <= n; i++) {
      var read = seen[i] && i !== k, tag = inside ? 'span' : 'a href="' + esc(href('seq', i)) + '"';
      s += '<' + tag + ' class="seg' + (read ? ' is-read' : '') + '"' + (i === k ? ' aria-current="step"' : '') + '>' + esc(P.count(i)) +
        (read ? '<span class="vh"> ' + esc(t('read')) + '</span>' : '') + '</' + tag.split(' ')[0] + '>';
    }
    var end = '<' + (inside ? 'span' : 'a href="' + esc(href('end')) + '"') + ' class="seg seg--end"' + (k > n ? ' aria-current="step"' : '') + '>' + esc(dt('end')) + '</' + (inside ? 'span' : 'a') + '>';
    if (!inside) return '<nav class="progress" aria-label="' + esc(t('listName', { n: n })) + '">' + s + end + '</nav>';
    var pos = k > n ? dt('end') : dt('kOfN', { k: k, n: n });
    return '<a class="progress progress--back" href="' + esc(href('cover')) + '" aria-label="' + esc(dateHead(D) + ' · ' + pos) + '">' + s + end + '</a>';
  }

  // ---- The cover: the lead as a beam with its split drawn, the rest as compact beams, then everything reported ----
  function pos(k) { return '<p class="cv-pos"><b class="fig" dir="ltr">' + esc(P.count(k)) + '</b>' + (seen[k] ? UI.readMark() : '') + '</p>'; }
  function bandHrefs(it, k) {
    var o = {};
    UI.facesOf(it).forEach(function (f) { o[f.k] = esc(href('seq', k)) + '#f-' + f.k; });
    return o;
  }
  function cover(D) {
    var E = D.edition, lead = UI.beam(E[0], { lead: true, photo: P.params.photo, href: esc(href('seq', 1)), hrefs: bandHrefs(E[0], 1) });
    return '<ol class="cv" aria-label="' + esc(t('listName', { n: E.length })) + '"><li class="cv-lead">' + pos(1) + lead + '</li>' +
      E.slice(1).map(function (it, j) { return '<li class="cv-item">' + pos(j + 2) + UI.beam(it, { href: esc(href('seq', j + 2)) }) + '</li>'; }).join('') + '</ol>';
  }
  function chart(D) {
    return '<section class="chart" aria-labelledby="all-h"><h2 class="sec-h" id="all-h">' + esc(t('everythingToday')) + '</h2>' +
      UI.chips(UI.subjects(D.chart), 'all') + '<ul class="rows">' + D.chart.map(function (r) { return UI.row(r); }).join('') + '</ul></section>';
  }

  // ---- The sequence: one happening, the split in full, each face opened under it ----
  UI.storyBody = function (s, main) { // the violet face: Part of, the story's name (the way in), its developments, Follow
    return '<p class="label">' + esc(t('partOf')) + '</p><a class="open" href="story.html"><h3 class="row-h"' + la('en') + '>' + esc(s.label) + '</h3></a>' +
      '<p class="facts">' + figs(t('developments', { d: s.developments })) + '</p><p class="btn-row">' + UI.button(t('follow'), { main: main }) + '</p>';
  };
  function whoBody(it, D) { // one block an outlet, out of how many, the count sentence's time; one outlet says so
    return '<div class="blocks" aria-hidden="true">' + new Array(it.outlets + 1).join('<i></i>') + '</div>' +
      (it.outlets === 1 ? UI.oneSource() : '<p class="facts">' + figs(t('outletsOfN', { k: it.outlets, N: D.monitoredOutlets })) + '</p>');
  }
  function faceBody(f, it, D) {
    if (f.k === 'who') return whoBody(it, D);
    if (f.k === 'words') return UI.quote(it.quote);
    return f.k === 'story' ? UI.storyBody(it.story, true) : '';
  }
  function happening(D, k) {
    var it = D.edition[k - 1], h = P.headline(it), faces = UI.facesOf(it, { hero: true }), hrefs = {};
    faces.forEach(function (f) { hrefs[f.k] = '#f-' + f.k; });
    return '<article class="sq" aria-labelledby="sq-h"><div class="sq-beam"' + U.edge(h.lang) + '>' + UI.test(it, h) +
      '<a class="open" href="record.html"><h2 class="head" id="sq-h"' + la(h.lang) + '>' + esc(h.text) + '</h2></a>' + UI.whose(h) + UI.count(it) +
      '<p class="facts mono">' + esc(P.time(it.latestPublishedAt)) + '</p>' + (it.outlets === 1 ? UI.oneSource() : '') + '</div>' +
      '<div class="sq-faces">' + UI.split(faces, { hrefs: hrefs }) + (k === 1 && P.params.photo && it.photo ? UI.photo(it.photo) : '') + faces.map(function (f) { return UI.face(f, faceBody(f, it, D), { id: 'f-' + f.k }); }).join('') +
      '</div></article>';
  }
  // Previous · k of n · Next, pinned at the foot inside the edition; after the last, Next is End; at the first, Today
  function foot(D, at) {
    var n = D.edition.length, k = at.i, back = { icon: 'back', flip: true };
    if (at.view === 'cover') return '<nav class="seqfoot" hidden></nav>';
    // at the first happening the left of the foot goes back to the cover, in the thumb's reach, instead of a dead Previous
    var prev = k > 1 ? UI.button(dt('previous'), Object.assign({ href: esc(href('seq', k - 1)) }, back)) : UI.button(t('navToday'), Object.assign({ href: esc(href('cover')) }, back));
    var next = at.view === 'end' ? '<span class="sq-gap"></span>' : UI.button(k >= n ? dt('end') : dt('next'), { main: true, href: esc(k >= n ? href('end') : href('seq', k + 1)) });
    return '<nav class="seqfoot" aria-label="' + esc(t('listName', { n: n })) + '">' + prev + '<span class="pos" dir="ltr">' +
      esc(at.view === 'end' ? dt('end') : dt('kOfN', { k: k, n: n })) + '</span>' + next + '</nav>';
  }

  // ---- The rail from 1024: the edition's contents (the current one marked), then followed stories ----
  UI.todayRail = function (k) {
    var D = P.data(), n = D.edition.length;
    var item = function (i, label, attrs) {
      return '<li><a class="rc-i" href="' + esc(i > n ? href('end') : href('seq', i)) + '"' + (i === k ? ' aria-current="step"' : '') + '><b class="fig" dir="ltr">' +
        (i > n ? '' : esc(P.count(i))) + '</b><span class="rc-h"' + attrs + '>' + esc(label) + '</span>' + (seen[i] && i !== k ? UI.readMark() : '') + '</a></li>';
    };
    // no headings here: the rail precedes the page's h1, so its parts are labelled landmarks
    return '<nav class="rc" aria-label="' + esc(t('listName', { n: n })) + '"><p class="label"><a href="' + esc(href('cover')) + '">' + esc(dateHead(D)) + '</a></p><ol>' +
      D.edition.map(function (it, j) { var h = P.headline(it); return item(j + 1, h.text, la(h.lang)); }).join('') + item(n + 1, dt('end'), '') + '</ol></nav>' +
      '<section class="rc" aria-label="' + esc(t('navFollowing')) + '"><p class="label">' + esc(t('navFollowing')) + '</p><p class="facts">' + esc(t('followPrompt')) + '</p></section>';
  };

  function mainOf(D, at) {
    var s = P.params.state;
    if (at.view === 'seq') return head(D, null, true) + progress(D, at.i) + happening(D, at.i);
    if (at.view === 'end') return head(D, null, true) + progress(D, at.i) + UI.endBlock(D) + chart(D);
    if (s === 'loading') return head(D, s) + UI.loading(3);
    if (s) return head(D, s) + (s === 'error' ? UI.error('editionError') : UI.empty('noEdition')) + chart(D);
    return head(D) + progress(D, 0) + cover(D) + chart(D);
  }

  // Arrow keys and a sideways swipe step through the edition, mirrored in a right-to-left page
  function stepKeys(root, step) {
    var rtl = function () { return document.documentElement.dir === 'rtl' ? -1 : 1; };
    document.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d || e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector('dialog[open]')) return;
      if (step(d * rtl())) e.preventDefault();
    });
    var x0 = null, y0 = 0; // a swipe steps; a scroll does not
    root.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch') { x0 = e.clientX; y0 = e.clientY; } });
    root.addEventListener('pointerup', function (e) {
      if (x0 === null) return;
      var dx = e.clientX - x0, dy = e.clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) step((dx < 0 ? 1 : -1) * rtl());
    });
  }

  // ---- Behaviour: links inside the edition re-draw in place (so the split plays); arrows and a swipe step ----
  UI.today = function (root) {
    var D = P.data(), n = D.edition.length, drawn = false;
    function draw(at) {
      if (at.view === 'seq') seen[at.i] = true;
      var main = mainOf(D, at), f = foot(D, at), rail = UI.todayRail(at.i);
      if (!drawn) {
        root.innerHTML = UI.page({ kind: 'app', current: 'today', main: main, rail: rail, foot: f });
        UI.wire(root);
        drawn = true;
      } else {
        root.querySelector('main').innerHTML = main;
        root.querySelector('.rail-more').innerHTML = rail;
        root.querySelector('.seqfoot').outerHTML = f;
        U.edges(root);
      }
      root.dataset.view = at.view;
      root.querySelector('.shell-grid').classList.add('no-detail');
      UI.fit(root);
    }
    function show(loc, push) {
      if (push) history.pushState(null, '', loc.pathname + loc.search + loc.hash);
      draw(where(loc.search));
      var target = loc.hash && document.getElementById(loc.hash.slice(1));
      if (target) target.scrollIntoView(); else window.scrollTo(0, 0);
      root.querySelector('main').focus({ preventScroll: true });
    }
    function step(d) { // d: +1 forward, -1 back, in reading order
      var at = where(location.search), i = at.i + d;
      if (at.view === 'cover' || i < 1 || i > n + 1) return false;
      show(new URL(i > n ? href('end') : href('seq', i), location.href), true);
      return true;
    }
    draw(where(location.search));
    root.addEventListener('click', function (e) {
      var a = e.target.closest('a[href^="today.html"]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      show(new URL(a.href), true);
    });
    window.addEventListener('popstate', function () { show(location, false); });
    stepKeys(root, step);
  };
})();
