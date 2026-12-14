// UI.today — Direction D · Night edition · Today: the edition opened on its cover (the lead's photograph dissolving
// into the ground, its headline, whose it is, the count as the hero, the languages; the rest of the day as rows the
// count leads). Opening any happening enters the sequence, one at a time (?view=seq&i=k), then the End (?view=end).
// Also UI.briefOf and UI.storyBody, which the record page uses. Builds on ui.js; sentences from P and UI.dt.
(function () {
  'use strict';
  var t = P.t, U = UI.util, esc = U.esc, la = U.la, figs = U.figs, dots = U.dots, dt = UI.dt;
  // ponytail: "read" lasts for this visit only; a stored read state (T-038's edition document) is the upgrade
  var seen = {};
  var NONE = ['No {lens} reading for this happening.', 'इस ख़बर की {lens} पढ़ाई नहीं।', 'ಈ ಸುದ್ದಿಗೆ {lens} ಓದು ಇಲ್ಲ.', 'اس خبر کا {lens} مطالعہ نہیں۔']; // ui.js noneHere, first sentence

  // ---- Addresses (UI.keep, ui.js, carries the page's own parameters) ----
  function where(search) {
    var q = new URLSearchParams(search), v = q.get('view'), n = P.data().edition.length;
    if (P.params.state || (v !== 'seq' && v !== 'end')) return { view: 'cover', i: 0 };
    if (v === 'end') return { view: 'end', i: n + 1 };
    return { view: 'seq', i: Math.min(Math.max(parseInt(q.get('i'), 10) || 1, 1), n) };
  }
  function href(view, i) { return 'today.html' + UI.keep(view === 'cover' ? {} : view === 'end' ? { view: 'end' } : { view: 'seq', i: i }); }
  // The kit draws two records in full: the lead (record.html) and the one with a reading (record.html?reading=1).
  // A happening without a drawn record links nowhere (README §4, "Ways back").
  function recordHref(it) {
    var D = P.data();
    return it.id === D.record.id ? 'record.html' + UI.keep() : it.id === D.recordReading.id ? 'record.html' + UI.keep({ reading: 1 }) : '#';
  }
  function fullOf(it) { var D = P.data(); return [it, D.recordReading, D.record].filter(function (r) { return r.id === it.id && r.summary; })[0]; }
  // ?photo=0 withholds the lead's photograph (the no-photograph cover); the kit's photo=1 changes nothing here
  function photoOn(it) { return new URLSearchParams(location.search).get('photo') !== '0' && !!it.photo; }

  // ---- The brief: Reader and each lens (ui.js), or, where the data has no brief at all, only the honest line ----
  UI.briefOf = function (it, tag) {
    var cur = UI.lensNow();
    if (UI.readingsOf(it).length || fullOf(it)) return UI.brief(it, { lens: cur, tag: tag });
    return '<section class="brief td-none"><div class="stack" data-cur="' + cur + '">' + UI.lensSet().map(function (l) {
      var line = l.slug === 'reader' ? '' : '<' + (tag || 'h2') + ' class="bl">' + UI.lensMark(l.slug) + '<span lang="en" dir="ltr">' + esc(l.short) + '</span></' + (tag || 'h2') + '>' +
        '<p class="bnone">' + esc(NONE[['en', 'hi', 'kn', 'ur'].indexOf(P.params.lang)]).replace('{lens}', '<b lang="en" dir="ltr">' + esc(l.short) + '</b>') + '</p>';
      return '<div class="layer' + (l.slug === cur ? ' on' : '') + '" data-l="' + l.slug + '" data-lens="' + l.slot + '">' + line + '</div>';
    }).join('') + '</div></section>';
  };
  // The story it belongs to: its name (the way in), its developments, Follow. o.label: print "Part of" above
  UI.storyBody = function (s, o) {
    return '<div class="td-story">' + (o && o.label === false ? '' : '<p class="label">' + esc(t('partOf')) + '</p>') + '<a class="open" href="story.html' + UI.keep() + '"><h3 class="st-n"' +
      la('en') + '>' + esc(s.label) + '</h3></a><p class="facts">' + figs(t('developments', { d: s.developments })) + '</p>' + UI.follow(s.label) + '</div>';
  };

  // ---- The cover ----
  // A row of the edition: ui.js's row (two facts at most, README); its place is the order itself, the cover and the foot print k of n
  function row(it, k) { return UI.row(it, { href: esc(href('seq', k)), read: seen[k], h: 'h2' }); } // an item of the edition: its headline an h2 (spec 01)
  // "Who reported it · 21 outlets", a link on to the record's list (the reports a brief says are below)
  function whoLink(it) {
    var rec = recordHref(it), who = UI.sectionsOf(it)[0];
    return UI.moreLink(esc(who.name) + ' · ' + figs(P.count(it.outlets) + ' ' + who.unit), esc(rec) + (rec === '#' ? '' : '#f-who'));
  }
  // desktop only: the lead's Reader brief, who wrote it first (README); its first sentence whole, never cut mid-word,
  // then the way on to the reports it was written from
  function leadSummary(it) {
    var R = fullOf(it), first = R && (R.summary.match(/^[\s\S]+?[.!?](?=\s|$)/) || [R.summary])[0];
    return R ? '<div class="td-lb"><p class="bnote">' + figs(t('summaryNote', { k: R.reports.length })) + '</p><p class="td-lbt"' + la('en') + '>' + esc(first) + '</p>' + whoLink(it) + '</div>' : '';
  }
  function front(D) {
    var E = D.edition, n = E.length, lead = E[0];
    var cv = UI.cover(lead, { k: 1, n: n, href: esc(href('seq', 1)), photo: photoOn(lead), quote: true }).replace(/<\/div><\/article>$/, leadSummary(lead) + '</div></article>');
    return '<div class="td-front">' + cv + '<div class="td-side"><ol class="rest" aria-label="' + esc(dt('restOf', { k: 2, n: n })) + '" start="2">' +
      E.slice(1).map(function (it, j) { return row(it, j + 2); }).join('') + '</ol><p class="facts td-ed">' + dots(figs(t('editionLine', { n: n, time: P.time(D.pulledAt) })).split(' · ')) + '</p></div></div>';
  }
  function chart(D) {
    return '<section class="td-all" aria-labelledby="all-h">' + UI.sectionHead({ name: t('everythingToday'), n: D.chart.length }, { id: 'all-h' }) +
      UI.chips(UI.subjects(D.chart), 'all') + '<ul class="rows">' + D.chart.map(function (r) { return UI.row(r); }).join('') + '</ul></section>';
  }

  // ---- The sequence: one happening open — its cover, its brief, the way to its record, its story ----
  function happening(D, k) {
    var it = D.edition[k - 1], rec = recordHref(it);
    return '<article class="td-seq" tabindex="-1" aria-labelledby="seq-h" aria-describedby="seq-k">' +
      UI.cover(it, { photo: photoOn(it), quote: true, href: rec === '#' ? null : esc(rec) }).replace('<h2 class="head"', '<h2 id="seq-h" class="head"') +
      '<div class="td-more">' + UI.briefOf(it, 'h3') + '<p class="td-who">' + whoLink(it) + '</p>' +
      (it.story ? UI.storyBody(it.story) : '') + '</div></article>';
  }
  // Previous · k of n · Next, in the flow at the end; at the first the left goes back to the cover; after the last, End
  function foot(D, at) {
    var n = D.edition.length, k = at.i, back = { icon: 'back', flip: true };
    if (at.view === 'cover') return '<nav class="seqfoot" aria-label="' + esc(t('listName', { n: n })) + '" hidden></nav>';
    var prev = k > 1 ? UI.button(dt('previous'), Object.assign({ href: esc(href('seq', k - 1)) }, back)) : UI.button(t('navToday'), Object.assign({ href: esc(href('cover')) }, back));
    var next = at.view === 'end' ? '<span class="td-gap"></span>' : UI.button(k >= n ? dt('end') : dt('next'), { main: true, href: esc(k >= n ? href('end') : href('seq', k + 1)) });
    return '<nav class="seqfoot" aria-label="' + esc(t('listName', { n: n })) + '">' + prev + UI.progress(k, n, { tag: 'span' }).replace('<span class="kn"', '<span id="seq-k" class="kn"') + next + '</nav>';
  }

  // ---- The End: the edition closes on its own figures, the six read, then a way on ----
  function end(D) { // the edition's date leads the End's facts line (no eyebrow over the heading); the page's h1 stays the hidden edition head
    var E = D.edition, n = E.length;
    return '<div class="td-end">' + UI.endBlock(D).replace('<span class="dl">', '$&<span class="dp"><bdi>' + esc(P.day(D.pulledAt)) + '</bdi></span>') + '<ol class="rest td-recap" aria-label="' + esc(t('listName', { n: n })) + '">' +
      E.map(function (it, j) { return row(it, j + 1); }).join('') + '</ol></div>' + chart(D);
  }

  function mainOf(D, at) {
    var s = P.params.state, day = esc(t('editionHead', { date: P.day(D.pulledAt) })), h = '<h1 class="' + (s ? 'td-h' : 'vh') + '">' + day + '</h1>';
    if (at.view === 'seq') return h + happening(D, at.i);
    if (at.view === 'end') return h + end(D);
    if (s === 'loading') return h + UI.loadingSay() + UI.loading(3);
    if (s === 'error') return h + UI.error('editionError'); // nothing loaded: no list under it
    if (s) return h + UI.empty('noEdition') + chart(D); // empty: the sentence, no edition list; the chart has its own request (spec 01)
    return h + front(D) + chart(D);
  }
  // inside the edition the phone's top is the way back to the cover · where the reader is · Share
  function tbar(D, at) {
    var pos = at.view === 'cover' ? '' : UI.progress(at.i, D.edition.length, { tag: 'span' });
    return UI.tbar({ pos: pos, back: 'navToday', backHref: href('cover') });
  }

  var SWIPE = 60, FLICK = 0.11; // px; px per ms (a flick steps whatever its length)
  // Arrow keys and a sideways swipe step through the edition, mirrored in a right-to-left page
  function stepKeys(root, step) {
    var rtl = function () { return document.documentElement.dir === 'rtl' ? -1 : 1; };
    document.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d || e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector('dialog[open]')) return;
      if (step(d * rtl(), true)) e.preventDefault(); // a key steps instantly: no slide on a repeated keyboard action
    });
    var x0 = null, y0 = 0, t0 = 0; // a swipe steps (far, or a quick flick); a scroll does not
    root.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch') { x0 = e.clientX; y0 = e.clientY; t0 = e.timeStamp; } });
    root.addEventListener('pointerup', function (e) {
      if (x0 === null) return;
      var dx = e.clientX - x0, dy = e.clientY - y0;
      x0 = null;
      var flick = Math.abs(dx) > 24 && Math.abs(dx) / Math.max(1, e.timeStamp - t0) > FLICK;
      if ((Math.abs(dx) > SWIPE || flick) && Math.abs(dx) > 2 * Math.abs(dy)) step((dx < 0 ? 1 : -1) * rtl());
    });
  }

  // ---- Behaviour: links inside the edition re-draw in place; a step slides the new happening in from its side ----
  UI.today = function (root) {
    var D = P.data(), n = D.edition.length, drawn = false;
    function draw(at, dir) {
      if (at.view === 'seq') seen[at.i] = true;
      var main = mainOf(D, at), f = foot(D, at);
      if (!drawn) {
        root.innerHTML = UI.page({ kind: 'record', current: 'today', main: main, foot: f });
        UI.wire(root);
        drawn = true;
      } else {
        root.querySelector('main').innerHTML = main;
        root.querySelector('.seqfoot').outerHTML = f;
      }
      root.querySelector('.tbar').outerHTML = tbar(D, at);
      root.querySelector('.shell').dataset.kind = at.view === 'cover' ? 'app' : 'record';
      root.dataset.view = at.view;
      var m = root.querySelector('main');
      m.classList.remove('td-in');
      if (dir) { m.style.setProperty('--td-dx', dir * (document.documentElement.dir === 'rtl' ? -1 : 1) + ''); void m.offsetWidth; m.classList.add('td-in'); }
      UI.fit(root);
    }
    function show(loc, push, dir) {
      if (push) history.pushState(null, '', loc.pathname + loc.search + loc.hash);
      draw(where(loc.search), dir);
      var target = loc.hash && document.getElementById(loc.hash.slice(1));
      if (target) target.scrollIntoView(); else window.scrollTo(0, 0);
      (root.querySelector('.td-seq') || root.querySelector('main')).focus({ preventScroll: true }); // a step: its happening is announced (a11y M1)
    }
    function step(d, instant) { // d: +1 forward, -1 back, in reading order; instant: from a key
      var at = where(location.search), i = at.i + d;
      if (at.view === 'cover' || i < 1 || i > n + 1) return false;
      show(new URL(i > n ? href('end') : href('seq', i), location.href), true, instant ? 0 : d);
      return true;
    }
    draw(where(location.search));
    root.addEventListener('click', function (e) {
      var a = e.target.closest('a[href^="today.html"]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      var from = where(location.search), to = where(new URL(a.href).search);
      show(new URL(a.href), true, from.view !== 'cover' && to.view !== 'cover' ? Math.sign(to.i - from.i) : 0);
    });
    window.addEventListener('popstate', function () { show(location, false); });
    root.addEventListener('retry', function () { // Try again succeeded: the edition in place, focus on its first visible heading, the lead's headline (a11y H4)
      P.params.state = ''; // ponytail: D's states are address parameters; the loaded state is the same address without one
      history.replaceState(null, '', href('cover'));
      draw(where(location.search));
      var h = root.querySelector('main .cv .head'); // never the h1: it is hidden on the cover
      h.tabIndex = -1;
      h.focus({ focusVisible: true });
    });
    stepKeys(root, step);
  };
})();
