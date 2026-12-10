// window.UI: direction C · Line. Markup only; every sentence comes from window.P, every icon from window.ICONS.
// Each function returns the markup for one thing. UI.today and UI.components draw the two pages of phase 2a.
(function (root) {
  'use strict';
  var T = P.t;
  var UI_LANGS = ['en', 'hi', 'kn', 'ur'];
  var drawn = {};   // language → a piece of text drawn in it, for P.ready's faces
  var uiLangs = {}; // interface languages drawn (the sheet draws all four)

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }
  // A link or a photograph's src from the data is http(s), or it is not followed.
  function url(u) { return /^https?:/i.test(u) ? esc(u) : '#'; }
  // Escaped, with a " · " kept on the line before it and a closing time kept with the word before it.
  function glue(s) { return esc(String(s).replace(/ · /g, '\u00a0· ').replace(/ (\d[\d:]*)$/, '\u00a0$1')); }
  // The same, with its Latin figures (counts, clock times, 9+) set in monospace. A count is stressed (500); a clock
  // time, and every figure of s when r is set (a time or a date: P.time, P.day), is regular.
  function fig(s, r) {
    return glue(s).replace(/\d(?:[\d,:]*\d)?\+?/g, function (m) { return '<span class="fig' + (r || m.indexOf(':') > 0 ? ' fig--r' : '') + '">' + m + '</span>'; });
  }
  function icon(name, size) {
    var px = size || 20;
    return '<svg class="icon" width="' + px + '" height="' + px + '" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[name] + '</svg>';
  }
  // lang and dir for text that is not in the interface language; records the face it needs.
  function at(lang, text, dir) {
    if (!drawn[lang]) drawn[lang] = text;
    return lang === P.params.lang ? '' : ' lang="' + esc(lang) + '" dir="' + (dir || P.dirOf(lang)) + '"';
  }
  // ponytail: the sheet draws each item in all four interface languages by swapping P.params.lang around one
  // synchronous call (P.t, P.time and P.headline default to it). Phase 2b can pass lang explicitly if this bites.
  function withLang(lang, fn) {
    var was = P.params.lang;
    P.params.lang = lang;
    uiLangs[lang] = true;
    try { return fn(); } finally { P.params.lang = was; }
  }

  // ---- The name, navigation, the page frame ----
  function wordmark() {
    var a = P.brand.address, n = P.brand.name, i = a.indexOf(n);
    return '<a class="wordmark" href="today.html" lang="en" dir="ltr">' + esc(a.slice(0, i)) + '<b>' + esc(n) + '</b>' + esc(a.slice(i + n.length)) + '</a>';
  }
  var DEST = [['today', 'navToday', 'today.html'], ['stories', 'navStories', '#'], ['search', 'navSearch', 'search.html'], ['following', 'navFollowing', '#'], ['you', 'navYou', '#']];
  function navLinks(current, moved, focus, dests, mark) {
    return (dests || DEST).map(function (d) {
      var c = d[0] === 'following' && moved ? P.navCount(moved) : null;
      return '<a href="' + d[2] + '"' + (d[0] === current ? ' aria-current="' + (mark || 'page') + '"' : '') + (c ? ' aria-label="' + esc(c.name) + '"' : '') +
        (focus === d[0] ? ' class="is-focus"' : '') + '>' + icon(d[0], 24) +
        '<span class="nav__w">' + esc(T(d[1])) + (c ? '<span class="fig">' + esc(c.visible) + '</span>' : '') + '</span></a>';
    }).join('');
  }
  function nav(current, moved, mark) { return '<nav class="nav" aria-label="' + esc(T('navLabel')) + '">' + navLinks(current, moved, null, null, mark) + '</nav>'; }
  function backLink(key, href) { return '<a class="back" href="' + href + '">' + icon('back') + '<span>' + esc(T(key)) + '</span></a>'; }
  // kind: 'app' or 'record'. A record page adds the way back and Menu (pinned at compact, heading the content above).
  // back: [string key, href] of the way back (default Back to Today). On a record page the destination the reader came
  // through is marked aria-current="true" (spec 05).
  function masthead(kind, current, moved, back) {
    back = back || ['backToday', 'today.html'];
    var way = kind === 'record' ? '<div class="wayback">' + backLink(back[0], back[1]) +
      button(T('menu'), { icon: 'menu', small: true, cls: 'menu-btn' }) + '</div>' : '';
    return '<header class="masthead">' + wordmark() + nav(current, moved, kind === 'record' ? 'true' : 'page') + '</header>' + way;
  }
  // o: kind, current, moved, main, back; bare (a specimen: no skip link, footer or ids); base (a fixed navigation form).
  function shell(o) {
    return '<div class="shell" data-kind="' + o.kind + '"' + (o.base ? ' data-base="' + o.base + '" data-nav="' + o.base + '"' : '') + '>' +
      (o.bare ? '' : '<a class="skip" href="#main">' + esc(T('skip')) + '</a>') + masthead(o.kind, o.current, o.moved, o.back) +
      '<main class="col"' + (o.bare ? '' : ' id="main"') + '>' + o.main + '</main>' + (o.bare ? '' : footer()) + '</div>';
  }
  function formFor(width) { return width < 600 ? 'bar' : width < 1024 ? 'rail' : 'top'; }
  // A destination's name that is one long word wider than its target is never broken, and five targets of 44 px that
  // do not fit the width are never squeezed: either way the five leave the bar for a wrapped list (ruling 5).
  function fit(scope) {
    scope.querySelectorAll('.shell').forEach(function (s) {
      var base = s.dataset.base || formFor(root.innerWidth), bar = s.querySelector('.nav');
      s.dataset.nav = base;
      var over = base !== 'top' && (bar.scrollWidth > bar.clientWidth + 1 ||
        [].some.call(bar.querySelectorAll('.nav__w'), function (w) { return w.scrollWidth > w.clientWidth + 1; }));
      if (over) s.dataset.nav = 'list';
      if (s.dataset.nav === 'bar' && bar) s.style.setProperty('--bar-h', bar.offsetHeight + 'px');
      var way = s.querySelector('.wayback');
      if (way && s.dataset.nav === 'bar') s.style.setProperty('--top-h', way.offsetHeight + 'px');
      if (!s.closest('.spec')) padScroll(s, bar, way);
    });
  }
  // Focus is never under a pinned bar: the page's scroll padding is the bar, measured, and the ring (README §4).
  var RING = 8; // the 2 px ring, its 2 px offset and 4 px clear
  function padScroll(s, bar, way) {
    var pinned = function (el) { return el && /fixed|sticky/.test(getComputedStyle(el).position) && el.offsetHeight ? el.offsetHeight : 0; };
    var top = Math.max(pinned(s.querySelector('.masthead')), pinned(way)), bottom = s.dataset.kind === 'app' && s.dataset.nav === 'bar' ? pinned(bar) : 0;
    document.documentElement.style.scrollPaddingBlock = (top + RING) + 'px ' + (bottom + RING) + 'px';
  }
  function footer() {
    var links = ['help', 'grievance', 'corrections', 'sources', 'privacy', 'terms'].map(function (k) { return '<li><a href="#">' + esc(T(k)) + '</a></li>'; });
    var when = P.day(P.data().pulledAt) + '\u00a0' + P.time(P.data().pulledAt);
    return '<footer class="col footer"><ul>' + links.join('') + '</ul><p class="facts footline">' + fig(T('footLine', { when: when }), true) +
      '</p><p class="warn facts" role="status" hidden></p></footer>';
  }

  // ---- Controls ----
  // o: primary, small, icon, cls, disabled, busy (aria-busy), reserve (a second label whose width the control keeps), attrs
  function button(label, o) {
    o = o || {};
    var inner = function (l, cls) { return '<span class="btn__in' + (cls || '') + '"' + (cls ? ' aria-hidden="true"' : '') + '>' + (o.icon ? icon(o.icon) : '') + '<span>' + esc(l) + '</span></span>'; };
    return '<button type="button" class="btn' + (o.primary ? ' btn--primary' : '') + (o.small ? ' btn--s' : '') + (o.cls ? ' ' + o.cls : '') + '"' +
      (o.disabled ? ' disabled' : '') + (o.busy ? ' aria-busy="true"' : '') + (o.attrs || '') + '>' +
      (o.reserve ? inner(o.reserve, ' btn__ghost') : '') + inner(label) + '</button>';
  }
  function follow(o) { return button(T('follow'), Object.assign({ reserve: T('followBusy') }, o)); }
  // focus: the sheet's specimen draws the ring on the second chip and on the row's control.
  function chips(labels, focus) {
    return '<div class="chips">' + labels.map(function (l, i) {
      return '<button type="button" class="chip' + (focus && i === 1 ? ' is-focus' : '') + '" aria-pressed="' + (i === 0) + '">' + esc(l) + '</button>';
    }).join('') + button(T('more', { n: labels.length }), { small: true, cls: 'more' + (focus ? ' is-focus' : ''), attrs: ' hidden' }) + '</div>';
  }
  // A chip selects itself in its own row; the list right after that row (past a rule, if there is one) shows the
  // children whose data-subject is the chip's: Today's rows by subject, search's groups by kind.
  // `{n} more` opens its row for good and takes focus to the first chip it showed.
  function onChip(e) {
    var more = e.target.closest('.chips .more'), chip = e.target.closest('.chip'), set = (chip || more) && (chip || more).parentNode;
    if (more) return openChips(set);
    if (!chip) return;
    set.querySelectorAll('.chip').forEach(function (c) { c.setAttribute('aria-pressed', String(c === chip)); });
    var list = set.nextElementSibling, all = chip === set.firstElementChild;
    if (list && list.matches('.rule')) list = list.nextElementSibling;
    if (list && list.matches('.rows, .results')) list.querySelectorAll(':scope > [data-subject]').forEach(function (li) { li.hidden = !all && li.dataset.subject !== chip.textContent; });
  }
  // `All`, then the subjects the rows have, the one with most rows first.
  function subjects(rows) {
    var n = {};
    rows.forEach(function (r) { var s = P.subject(r.subject); n[s] = (n[s] || 0) + 1; });
    return [T('all')].concat(Object.keys(n).sort(function (a, b) { return n[b] - n[a]; }));
  }
  // o: value, focus, error
  function field(o) {
    o = o || {};
    return '<div class="field' + (o.error ? ' field--error' : '') + (o.focus ? ' is-focus' : '') + '">' + icon('search') +
      '<input type="search" aria-label="' + esc(T('navSearch')) + '" placeholder="' + esc(T('searchPlaceholder')) + '" value="' + esc(o.value || '') + '"' +
      (o.error ? ' aria-invalid="true"' : '') + '>' + (o.value ? '<button type="button" class="btn btn--icon" aria-label="' + esc(T('clear')) + '">' + icon('close') + '</button>' : '') +
      '</div>' + (o.error ? '<p class="field-error">' + esc(T('searchError')) + '</p>' : '');
  }

  // ---- Lines of text ----
  // A line of parts. Each part carries its " · " before it (drawn by CSS), and the line clips the one that lands at a
  // line's start, so a dot is drawn only between two parts that share a line.
  function partsOf(parts) { return '<span class="parts">' + parts.map(function (p) { return '<span class="part">' + p + '</span>'; }).join('') + '</span>'; }
  // tail: markup after the parts (an edition item's arrow at the end of its count line).
  function facts(parts, tag, cls, tail) {
    tag = tag || 'p';
    return '<' + tag + ' class="facts' + (cls ? ' ' + cls : '') + '">' + partsOf(parts) + (tail || '') + '</' + tag + '>';
  }
  // A sentence from P that holds " · ", as a line of parts; each part escaped by f (glue, or fig for figures).
  function factsOf(s, f, tag, cls) { return facts(String(s).split(' · ').map(function (p) { return (f || glue)(p); }), tag, cls); }
  // The count sentence, then `Latest` and the time of the latest report; go: the arrow that says the item opens.
  function countFacts(item, go) {
    return facts([fig(P.countLine(item).sentence), esc(T('latest')) + ' ' + fig(P.time(item.latestPublishedAt), true)], 'p', '', go ? opens() : '');
  }
  // A block's lines share the edge its headline or quote starts at (README §4): `end` where that text runs the other
  // way from the page. Each string keeps its own dir.
  function edge(dir) { return ' data-edge="' + (dir === P.dirOf(P.params.lang) ? 'start' : 'end') + '"'; }
  // "This opens": the arrow at a row's end, in cobalt, pointing the way the page reads (the `back` drawing, turned).
  function opens() { return '<svg class="icon opens" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">' + ICONS.back + '</svg>'; }
  function readMark() { return '<span class="read">' + icon('check') + esc(T('read')) + '</span>'; }
  function testLabel(on) { return on ? '<p class="state">' + esc(T('testContent')) + '</p>' : ''; }
  function stateLine(words) { return '<p class="state">' + esc(words) + '</p>'; }
  // plain: the page's own headline, which links nowhere; go: the headline carries the arrow that says it opens.
  function whose(h, tag, cls, plain, go) {
    var text = plain ? esc(h.text) : '<a href="record.html">' + esc(h.text) + '</a>';
    return '<' + tag + ' class="' + cls + '"' + at(h.lang, h.text, h.dir) + '>' + text + (go ? opens() : '') + '</' + tag + '>' + factsOf(h.line);
  }

  // ---- A quote: direct in serif inside quotation marks; reported in the text voice, labelled, without them ----
  function quote(q, label) {
    var name = q.lang !== P.params.lang ? P.langName(q.lang) : null;
    var when = q.publishedAt ? P.time(q.publishedAt) : null; // only the time is a figure: an outlet's name keeps its digits in Anek (TV9)
    var bits = P.quoteLine(q).map(function (p) { return p === name ? '<bdi' + at(q.lang, p) + '>' + esc(p) + '</bdi>' : '<bdi>' + (p === when ? fig(p, true) : glue(p)) + '</bdi>'; });
    // Speaker · role, then the tail on a line of its own (README §4): language · outlet · time. Outlet · time is one part
    // that never parts: a long name wraps inside itself, its time on its last line; the language is a part of its own,
    // so where the three are wider than the line it stands above them.
    var k = when ? 2 : 1, who = [q.speaker, q.role].filter(Boolean).length;
    var tail = bits.slice(who, -k).concat('<span class="outlet-time">' + bits.slice(-k).join('<span class="sep" aria-hidden="true">·</span>') + '</span>');
    var words = q.speech === 'reported'
      ? stateLine(T('reportedSpeech')) + '<p class="body"' + at(q.lang, q.text) + '>' + esc(q.text) + '</p>'
      : '<blockquote' + at(q.lang, q.text) + '><q>' + esc(q.text) + '</q></blockquote>';
    return '<figure class="quote"' + edge(P.dirOf(q.lang)) + '>' + (label || '') + words + '<figcaption class="facts">' + (who ? partsOf(bits.slice(0, who)) : '') + partsOf(tail) + '</figcaption></figure>';
  }
  // `Part of`, the story's name and its count, a line each; own: the record's end block, the name in the row headline's role.
  function partOf(s, own) {
    var link = '<a href="story.html"' + at('en', s.label) + '>' + esc(s.label) + '</a>', d = fig(T('developments', { d: s.developments }));
    var lines = '<p class="facts">' + esc(T('partOf')) + '</p><p class="' + (own ? 'partof-name' : 'facts') + '">' + link + '</p>' + facts([d]);
    return (own ? lines : '<div class="partof">' + lines + '</div>') + '<p class="act">' + follow() + '</p>';
  }
  function photo(ph) {
    return '<figure class="photo"><img src="' + url(ph.url) + '" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.remove()">' +
      '<figcaption class="facts">' + esc(T('photoCredit', { outlet: ph.creditOutlet })) + '</figcaption></figure>';
  }

  // ---- An edition item and a row ----
  // o: read, photo
  function editionItem(item, pos, o) {
    o = o || {};
    var h = P.headline(item);
    return '<li class="item"' + edge(h.dir || P.dirOf(h.lang)) + '><p class="pos facts"><span class="fig">' + pos + '</span>' + (o.read ? readMark() : '') + '</p>' +
      testLabel(item.test || h.test) + whose(h, 'h2', 'h-item') + countFacts(item, true) +
      (o.photo && item.photo ? photo(item.photo) : '') + (item.quote ? quote(item.quote) : '') + (item.story ? partOf(item.story) : '') + '</li>';
  }
  // o: read, focus, count. A row is its headline (the whole row is its target), one facts line, and its state in words.
  // count: the arrow ends the count sentence, as on an edition item (a search result).
  function row(item, o) {
    o = o || {};
    var h = P.headline(item);
    var state = (item.outlets === 1 ? '<span>' + esc(T('oneSource')) + '</span>' : '') + (o.read ? readMark() : '');
    return '<li class="row" data-subject="' + esc(P.subject(item.subject)) + '"' + edge(h.dir || P.dirOf(h.lang)) + '>' + testLabel(item.test || h.test) +
      '<h3 class="h-row"' + at(h.lang, h.text, h.dir) + '><a href="record.html"' + (o.focus ? ' class="is-focus"' : '') + '>' + esc(h.text) + '</a></h3>' +
      countFacts(item, o.count) + (state ? '<p class="state">' + state + '</p>' : '') + (o.count ? '' : opens()) + '</li>';
  }

  // ---- Today ----
  // line: 'hold' draws the provenance line's loading block; falsy leaves the line out.
  function editionHead(D, line) {
    var under = line === 'hold' ? '<div class="hold hold--f" aria-hidden="true"></div>'
      : line ? factsOf(T('editionLine', { n: D.edition.length, time: P.time(D.pulledAt) }), fig) : '';
    return '<div class="head"><h1 class="label-l">' + esc(T('editionHead', { date: P.day(D.pulledAt) })) + '</h1>' + under + '</div><hr class="rule">';
  }
  function endBlock(D) {
    return '<section class="sect end"><h2 class="label-l">' + esc(T('upToDate')) + '</h2>' +
      factsOf(T('endCount', { n: D.edition.length, time: P.time(D.pulledAt) }), fig) + '<p class="body">' + esc(T('followPrompt')) + '</p>' +
      '<div class="stack">' + button(T('tellMe'), { primary: true }) + button(T('shareEdition'), { icon: 'share' }) + '</div></section>';
  }
  function everything(D) {
    return '<section class="sect"><h2 class="label-l">' + esc(T('everythingToday')) + '</h2>' + chips(subjects(D.chart)) +
      '<ol class="rows">' + D.chart.map(function (r) { return row(r); }).join('') + '</ol></section>';
  }
  var LOADING_ITEMS = 5; // spec 01: five items' worth of loading state
  // noPos: rows that have no position (search).
  function loading(noPos) {
    var item = '<li>' + (noPos ? '' : '<div class="hold hold--pos"></div>') + '<div class="hold hold--h"></div><div class="hold hold--h hold--short"></div><div class="hold hold--f"></div></li>';
    return '<p class="vh" role="status">' + esc(T('loading')) + '</p><ol class="items" aria-hidden="true">' + new Array(LOADING_ITEMS + 1).join(item) + '</ol>';
  }
  // action: the one way on, when the state has one.
  function message(words, action, alert) {
    return '<div class="message"' + (alert ? ' role="alert"' : '') + '><p class="body">' + esc(words) + '</p>' + (action ? '<p class="act">' + button(action) + '</p>' : '') + '</div>';
  }
  // Spec 01's states: loading is the head and five held items; empty and error keep the chart below.
  function stateBody(D, st) {
    if (st === 'loading') return editionHead(D, 'hold') + loading();
    if (st === 'empty') return editionHead(D) + message(T('noEdition')) + everything(D);
    if (st === 'error') return editionHead(D) + message(T('editionError'), T('tryAgain'), true) + everything(D);
    return editionHead(D, true) + '<ol class="items">' + D.edition.map(function (it, i) { return editionItem(it, i + 1, { photo: P.params.photo && i === 0 }); }).join('') + '</ol>' +
      endBlock(D) + everything(D);
  }
  function today(el) {
    var D = P.data();
    uiLangs[P.params.lang] = true;
    el.innerHTML = shell({ kind: 'app', current: 'today', moved: D.followingMoved, main: stateBody(D, P.params.state) });
    el.addEventListener('click', onChip);
    fit(el);
    root.addEventListener('resize', function () { fit(el); fitChips(); });
  }

  // ---- The three pages of phase 2b: one frame, the same listeners as Today, and Menu that opens ----
  function page(el, o) {
    uiLangs[P.params.lang] = true;
    el.innerHTML = shell(o);
    el.addEventListener('click', onChip);
    el.addEventListener('click', onPanel);
    el.addEventListener('click', onClear);
    el.addEventListener('click', onShare);
    fit(el);
    root.addEventListener('resize', function () { fit(el); fitChips(); });
  }
  // Menu (a record page at compact) opens the panel with the wordmark and the five; a story's outlets and languages
  // figures open Who reported it, languages at its first language group.
  function onPanel(e) {
    var s = e.target.closest('.shell'), b = e.target.closest('.menu-btn, [data-panel]');
    if (!s || !b) return;
    if (b.matches('.menu-btn')) return openPanel(s, b, T('menu'), wordmark() + '<nav class="menu-rows" aria-label="' + esc(T('navLabel')) + '">' + s.querySelector('.nav').innerHTML + '</nav>');
    openPanel(s, b, T('whoReported'), storyWho(P.data().story));
    var first = b.dataset.panel === 'languages' && s.querySelector('dialog .lang-h');
    if (first) first.focus();
  }
  // A panel is a native dialog: showModal blocks the page and keeps focus in it, Escape closes it; so do Close and a tap
  // on the scrim (the dialog's backdrop). Closed, it is removed and focus returns to what opened it.
  function openPanel(s, opener, title, body) {
    s.insertAdjacentHTML('beforeend', panel(title, body, 'dialog'));
    var d = s.lastElementChild;
    d.addEventListener('close', function () { d.remove(); opener.focus(); });
    d.addEventListener('click', function (e) { if (e.target === d || e.target.closest('.panel__title .btn')) d.close(); });
    d.showModal();
  }
  // Share copies the page's link and says so in the toast, which leaves by itself (a status message).
  var TOAST_MS = 4000;
  function onShare(e) {
    var b = e.target.closest('.share'), s = b && b.closest('.shell');
    if (!s || !navigator.clipboard) return;
    navigator.clipboard.writeText(location.href).then(function () {
      var was = s.querySelector('.toast');
      if (was) was.remove();
      s.insertAdjacentHTML('beforeend', '<div class="toast toast--live" role="status">' + esc(T('linkCopied')) + '</div>');
      var t = s.lastElementChild;
      setTimeout(function () { t.remove(); }, TOAST_MS);
    });
  }
  // The search field's clear control empties the field and gives it focus.
  function onClear(e) {
    var b = e.target.closest('.field .btn'), input = b && b.parentNode.querySelector('input');
    if (!input) return;
    input.value = '';
    input.focus();
  }
  function section(heading, body, attrs) { return '<section class="sect"' + (attrs || '') + '><h2 class="label-l">' + heading + '</h2>' + body + '</section>'; }
  function actions(first, second) { return '<div class="acts">' + first + second + '</div>'; }

  // ---- A record (README §4, in its order) ----
  // reading=1 wins over lang=kn (README §4, fixed on these screens).
  function recordOf(D) { return P.params.reading ? D.recordReading : P.params.lang === 'kn' ? D.recordKn : D.record; }
  function recordHead(r) {
    var h = P.headline(r);
    return '<div class="head"' + edge(h.dir || P.dirOf(h.lang)) + '>' + testLabel(r.test) + whose(h, 'h1', 'h-page', true) + countFacts(r) + '</div><hr class="rule">';
  }
  function summary(r) {
    return r.summary ? section(esc(T('summary')), facts([fig(T('summaryNote', { k: r.reports.length }))]) +
      '<p class="body"' + at('en', r.summary) + '>' + esc(r.summary) + '</p>') : '';
  }
  // One report: outlet and time, its headline as printed (the whole row goes to the report), its [n].
  function reportRow(x) {
    return '<li' + edge(P.dirOf(x.lang)) + '>' + facts([esc(x.outlet), fig(P.time(x.publishedAt), true)]) + '<h3 class="h-row"' + at(x.lang, x.title) + '><a href="' + url(x.url) + '">' +
      esc(x.title) + '</a> <span class="fig n">[' + esc(x.n) + ']</span></h3>' + opens() + '</li>';
  }
  function quotesOf(r) {
    if (!r.quotes || !r.quotes.length) return '';
    return section(esc(T('exactWords')), '<p class="facts">' + esc(T('exactRule')) + '</p><ol class="rows quotes">' +
      r.quotes.map(function (q) { return '<li>' + quote(q) + '</li>'; }).join('') + '</ol>');
  }
  // A single reading has no switch, so the flip (system.md §10) has nothing to run on here.
  function record(el) {
    var D = P.data(), r = recordOf(D), rd = r.readings && r.readings[0];
    var main = recordHead(r) + summary(r) + (r.photo ? photo(r.photo) : '') +
      section(esc(T('whoReported')), whoReported(D, false, r) + '<ol class="rows reports">' + r.reports.map(reportRow).join('') + '</ol>') +
      quotesOf(r) + (rd ? readingBlock(rd, { points: true, tag: 'h2', cls: 'sect' }) : '') +
      (r.story ? '<section class="sect">' + partOf(r.story, true) + '</section>' : '') +
      '<div class="sect">' + actions(button(T('ask'), { primary: true }), button(T('share'), { icon: 'share', cls: 'share' })) + '</div>';
    page(el, { kind: 'record', current: 'today', moved: D.followingMoved, main: main });
  }

  // ---- A running story (spec 06's header, then the timeline) ----
  function storyHead(s) {
    var prov = s.status === 'provisional';
    return '<div class="head"><p class="facts">' + esc(P.subject(s.sector)) + '</p>' + (prov ? stateLine(T('provisional')) : '') +
      testLabel(s.test) + '<h1 class="h-page"' + at('en', s.label) + '>' + esc(s.label) + '</h1>' + (prov ? '<p class="body">' + esc(T('provisionalSentence')) + '</p>' : '') +
      (s.outlets === 1 ? stateLine(T('oneSource')) : '') + '</div><hr class="rule">';
  }
  // key: latest, lastDevelopment or began; when: the time or date beside it. Began carries only whose headline it is.
  function development(e, key, when) {
    var more = key === 'began' ? '' : factsOf(T('outletsLanguages', { k: e.outlets, l: e.languages.length }), fig) + (e.outlets === 1 ? stateLine(T('oneSource')) : '');
    var h = P.headline(e);
    return section(esc(T(key)), '<div' + edge(h.dir || P.dirOf(h.lang)) + '>' + facts([fig(when, true)]) + whose(h, 'h3', 'h-item', false, true) + more + '</div>');
  }
  function entry(e, underDay) { // under its date, the clock time alone
    var h = P.headline(e);
    return '<li' + edge(h.dir || P.dirOf(h.lang)) + '>' + facts([fig(P.time(e.at, underDay ? e.at : null), true)]) + whose(h, 'h3', 'h-row') +
      (e.outlets === 1 ? stateLine(T('oneSource')) : '') + opens() + '</li>';
  }
  function entries(list, underDay) { return '<ol class="rows">' + list.map(function (e) { return entry(e, underDay); }).join('') + '</ol>'; }
  // README §4: the three newest; then what remains of the three most recent days, each under its date; then the button.
  var NEWEST = 3, RECENT_DAYS = 3;
  function timeline(s) {
    var tl = s.timeline.slice().sort(function (a, b) { return Date.parse(b.at) - Date.parse(a.at); }), days = [];
    tl.forEach(function (e) { var d = P.day(e.at); if (days.indexOf(d) < 0) days.push(d); });
    var drawn = Math.min(NEWEST, tl.length);
    var byDay = days.slice(0, RECENT_DAYS).map(function (d) {
      var list = tl.slice(NEWEST).filter(function (e) { return P.day(e.at) === d; });
      drawn += list.length;
      return list.length ? '<h3 class="state day">' + esc(d) + '</h3>' + entries(list, true) : '';
    }).join('');
    var older = s.developments > drawn ? '<p class="act">' + button(T('olderDevelopments')) + '</p>' : '';
    return section(esc(T('howUnfolded')), entries(tl.slice(0, NEWEST)) + byDay + older, ' id="timeline"');
  }
  function story(el) {
    var D = P.data(), s = D.story, d = daysSince(D, s.latest.at), quiet = isQuiet(d);
    var main = storyHead(s) + '<section class="sect">' + figures(D, ['record.html', '#timeline'], 'h2', true) + (quiet ? stateLine(T('quiet', { d: d })) : '') + '</section>' +
      development(s.latest, quiet ? 'lastDevelopment' : 'latest', quiet ? P.day(s.latest.at) : P.time(s.latest.at)) +
      (s.first.id !== s.latest.id ? development(s.first, 'began', P.day(s.first.at)) : '') +
      '<div class="sect">' + actions(follow({ primary: true }), button(T('share'), { icon: 'share', cls: 'share' })) + '</div>' + timeline(s);
    page(el, { kind: 'record', current: 'stories', moved: D.followingMoved, back: ['backStories', '#'], main: main });
  }

  // ---- Search results ----
  // A story found: its name, its developments and the time of its latest, or quiet by spec 06's rule.
  function storyRow(D, s) {
    var d = daysSince(D, s.latest_published_at), quiet = isQuiet(d);
    return '<li' + edge('ltr') + '><h3 class="h-row"' + at('en', s.label) + '><a href="story.html">' + esc(s.label) + '</a></h3>' +
      facts([fig(T('developments', { d: s.developments }))].concat(quiet ? [] : [esc(T('latest')) + ' ' + fig(P.time(s.latest_published_at), true)])) +
      (quiet ? stateLine(T('quiet', { d: d })) : '') + opens() + '</li>';
  }
  // A group's heading, with its count as a figure after it, outside the heading's words; data-subject is its chip's word.
  function group(key, chip, items) {
    return '<section class="sect" data-subject="' + esc(chip) + '"><div class="group-h"><h2 class="label-l">' + esc(T(key)) + '</h2><span class="fig">' +
      P.count(items.length) + '</span></div><ol class="rows">' + items.join('') + '</ol></section>';
  }
  function searchBody(D, st) {
    var S = D.search, q = st === 'empty' ? D.searchEmpty.query : S.query, kinds = [T('all'), T('navStories'), T('reports')];
    var head = function (more) { return '<div class="head"><h1 class="vh">' + esc(T('navSearch')) + '</h1>' + field({ value: q }) + '</div>' + (more || '') + '<hr class="rule">'; };
    if (st === 'empty') return head() + message(T('searchEmpty', { q: q }));
    if (st === 'error') return head() + message(T('searchError'), T('tryAgain'), true);
    if (st === 'loading') return head() + loading(true);
    return head(chips(kinds)) + '<div class="results">' + group('storiesRunning', kinds[1], S.stories.map(function (s) { return storyRow(D, s); })) +
      group('reports', kinds[2], S.records.map(function (r) { return row(r, { count: true }); })) + '</div>';
  }
  function search(el) {
    var D = P.data();
    page(el, { kind: 'app', current: 'search', moved: D.followingMoved, main: searchBody(D, P.params.state) });
  }

  // ---- Faces for P.ready, and what follows it ----
  var SCRIPT = { en: 'latn', hi: 'deva', mr: 'deva', kn: 'knda', or: 'orya', as: 'beng', bn: 'beng', ta: 'taml', te: 'telu', ml: 'mlym', gu: 'gujr', pa: 'guru', ur: 'arab' };
  var SERIF = { latn: 'Newsreader', deva: 'Noto Serif Devanagari', knda: 'Noto Serif Kannada', orya: 'Noto Serif Oriya', beng: 'Noto Serif Bengali', taml: 'Noto Serif Tamil',
    telu: 'Noto Serif Telugu', mlym: 'Noto Serif Malayalam', gujr: 'Noto Serif Gujarati', guru: 'Noto Serif Gurmukhi', arab: 'Noto Nastaliq Urdu' };
  var TEXT = { latn: 'Anek Latin', deva: 'Anek Devanagari', knda: 'Anek Kannada', arab: 'Noto Nastaliq Urdu' };
  var SAMPLE = { latn: 'latin', deva: 'deva', knda: 'knda', arab: 'arab' };
  // A headline's weight follows its script, as --w-head does: 600 in Latin, 500 in the Indian scripts (ruling 11), 400 in Urdu.
  function headWeight(s) { return s === 'latn' ? 600 : s === 'arab' ? 400 : 500; }
  function faces() {
    var out = [], seen = {};
    var add = function (family, weight, sample) { if (!seen[family + weight]) { seen[family + weight] = 1; out.push({ family: family, weight: weight, sample: sample }); } };
    var sample = function (s, lang) { return SAMPLE[s] ? P.samples[SAMPLE[s]] : drawn[lang]; };
    add('Newsreader', 600, P.samples.latin); add('Newsreader', 400, P.samples.latin);
    add('Anek Latin', 400, P.samples.latin); add('Anek Latin', 600, P.samples.latin); add('Geist Mono', 500, P.samples.latin); add('Geist Mono', 400, P.samples.latin);
    Object.keys(drawn).forEach(function (l) { var s = SCRIPT[l]; if (s && drawn[l]) add(SERIF[s], headWeight(s), sample(s, l)); });
    Object.keys(uiLangs).forEach(function (l) { var s = SCRIPT[l]; add(SERIF[s], headWeight(s), sample(s, l)); add(TEXT[s], 400, sample(s, l)); });
    return out;
  }
  // A chip row shows the chips that fit whole on its first line, then `{n} more`, which opens it. Opened, under 360 px
  // and at enlarged text the row wraps and has no control (README §4).
  var WRAP_BELOW = 360;
  function fitChips() {
    document.querySelectorAll('.chips').forEach(function (c) {
      var all = [].slice.call(c.querySelectorAll('.chip')), more = c.querySelector('.more'), i = all.length;
      all.forEach(function (x) { x.hidden = false; });
      more.hidden = true;
      if (c.hasAttribute('data-open') || root.innerWidth < WRAP_BELOW || enlarged(all[0])) return;
      while (i > 1 && (all[i - 1].offsetTop > all[0].offsetTop || (!more.hidden && more.offsetTop > all[0].offsetTop))) {
        all[--i].hidden = true;
        more.hidden = false;
        more.querySelector('.btn__in span').textContent = T('more', { n: all.length - i }, c.closest('[lang]').lang); // the row's language (the sheet draws four)
      }
    });
  }
  function enlarged(el) { return parseFloat(getComputedStyle(el).fontSize) > parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--text-3')); }
  function openChips(c) {
    var first = c.querySelector('.chip[hidden]');
    c.setAttribute('data-open', '');
    fitChips();
    if (first) first.focus();
  }
  function after(missing) {
    fit(document);
    fitChips();
    if (!missing.length) return;
    var fams = missing.map(function (f) { return f.family; }).filter(function (f, i, a) { return a.indexOf(f) === i; }).join(', ');
    document.querySelectorAll('.warn').forEach(function (w) { w.textContent = T('fontWarning', { families: fams }); w.hidden = false; });
  }

  // ---- The component sheet ----
  // Sheet annotations (item names, variant names, references) describe the drawing; they are not interface text.
  function cap(s) { return '<p class="cap" lang="en" dir="ltr">' + esc(s) + '</p>'; }
  function vars(list) { return '<div class="vars">' + list.map(function (v) { return '<div>' + cap(v[0]) + v[1] + '</div>'; }).join('') + '</div>'; }
  function spec(w, h, inner) { return '<div class="scroll"><div class="spec" style="width:' + w + 'px;height:' + h + 'px">' + inner + '</div></div>'; }
  function sheetItem(it, D) {
    var cols = it.single ? '<div>' + it.draw(D) + '</div>' : UI_LANGS.map(function (l) {
      return withLang(l, function () { return '<div class="lang-col" lang="' + l + '" dir="' + P.dirOf(l) + '">' + cap(P.langName(l)) + it.draw(D) + '</div>'; });
    }).join('');
    return '<section class="sheet-item"><h2 class="sheet-h" lang="en" dir="ltr">' + esc(it.name) + '</h2>' + cap('Learns from: ' + it.ref) +
      '<div class="langs' + (it.wide ? ' langs--wide' : '') + '">' + cols + '</div></section>';
  }
  var TOKENS = ['paper', 'raised', 'hold', 'ink', 'ink-2', 'line', 'edge', 'action', 'action-press', 'alert', 'reading-1', 'reading-2', 'reading-3', 'reading-4', 'scrim'];
  function lum(hex) {
    return [1, 3, 5].map(function (i) { var c = parseInt(hex.substr(i, 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); })
      .reduce(function (s, c, i) { return s + c * [0.2126, 0.7152, 0.0722][i]; }, 0);
  }
  function contrast(a, b) { var x = lum(a), y = lum(b); return ((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(2); }
  function palette() {
    var cs = getComputedStyle(document.documentElement), v = function (t) { return cs.getPropertyValue('--' + t).trim(); };
    return '<div class="swatches">' + TOKENS.map(function (t) {
      var hex = v(t), ok = /^#[0-9a-f]{6}$/i.test(hex);
      return '<div class="swatch" lang="en" dir="ltr"><i style="background:var(--' + t + ')"></i><span>--' + t + '<br><span class="fig">' + esc(hex) + '</span>' +
        (ok ? '<br>on paper <span class="fig">' + contrast(hex, v('paper')) + '</span> · raised <span class="fig">' + contrast(hex, v('raised')) + '</span>' : '') + '</span></div>';
    }).join('') + '</div>';
  }
  function typeScale(D) {
    var s = esc(P.samples[SAMPLE[SCRIPT[P.params.lang]]]), x = D.record.reports[0];
    var roles = [['Headline, expanded', 'h-page xl'], ['Headline', 'h-page'], ['Item headline', 'h-item'], ['Row headline', 'h-row'],
      ['Quote', 'quote'], ['Body', 'body'], ['Facts line', 'facts'], ['Heading label', 'label-l'], ['State', 'state']];
    return roles.map(function (r) { return '<div class="ts">' + cap(r[0]) + '<p class="' + r[1] + '" style="margin:0">' + s + '</p></div>'; }).join('') +
      '<div class="ts">' + cap('Figure') + facts([fig(P.count(D.monitoredOutlets)), fig(P.time(x.publishedAt), true), '<span class="fig">[' + esc(x.n) + ']</span>']) + '</div>';
  }
  function sizeCaptions(el) {
    el.querySelectorAll('.ts').forEach(function (t) {
      var cs = getComputedStyle(t.lastElementChild.querySelector('.fig') || t.lastElementChild), fs = parseFloat(cs.fontSize);
      t.firstElementChild.textContent += ' · ' + Math.round(fs) + ' px / ' + (parseFloat(cs.lineHeight) / fs).toFixed(1) + ' · ' + cs.fontWeight;
    });
  }
  function lines() {
    return cap('Hairline · 1 px --line · a neighbour begins (between rows, items, reports, outlets, the five in Menu; at a pinned bar\'s edge)') + '<div class="sample-line"></div>' +
      cap('Heavy rule · 3 px --ink · the page\'s head ends · once a page') + '<div class="sample-rule"></div>' +
      cap('Not lines: a link\'s underline (goes somewhere) · a control\'s 1 px --edge outline (a control) · the focus ring (the keyboard is here)');
  }
  function buttons() {
    var share = { icon: 'share' };
    return vars([['primary', follow({ primary: true })], ['pressed', follow({ primary: true, cls: 'is-pressed' })], ['focus', follow({ primary: true, cls: 'is-focus' })],
      ['busy', button(T('followBusy'), { primary: true, busy: true, reserve: T('follow') })]]) +
      vars([['secondary', button(T('share'), share)], ['pressed', button(T('share'), Object.assign({ cls: 'is-pressed' }, share))],
        ['focus', button(T('share'), Object.assign({ cls: 'is-focus' }, share))], ['busy', button(T('followBusy'), { busy: true, reserve: T('follow') })]]) +
      cap('unavailable, with its reason') + unavailable();
  }
  // The reason is named once a column, so its id carries the column's language.
  function unavailable() {
    var id = 'why-' + P.params.lang;
    return '<div class="why">' + button(T('shareEdition'), { icon: 'share', disabled: true, attrs: ' aria-describedby="' + id + '"' }) +
      '<p class="state" id="' + id + '">' + esc(T('notReady')) + '</p></div>';
  }
  function firstIn(list, state) { return list.filter(function (r) { return P.headline(r).state === state; })[0]; }
  function rows(D) {
    var printed = D.chart.filter(function (r) { return r.outlets > 1 && P.headline(r).state === 'asPrinted'; })[0] || firstIn(D.chart, 'asPrinted');
    var one = D.chart.filter(function (r) { return r.outlets === 1; })[0];
    var block = function (name, items) { return cap(name) + '<ol class="rows">' + items.join('') + '</ol>'; };
    return block('default', [row(D.chart[5])]) + block('read', [row(D.chart[6], { read: true })]) + block('one source', [row(one)]) +
      (printed ? block('another language, as printed', [row(printed)]) : '') +
      block('an Urdu row among Latin rows', [row(D.chart[7]), row(urduRow(D)), row(D.chart[9])]);
  }
  // As lib.js builds stress rows: a real record shown by one of its real headlines, marked as test content.
  function urduRow(D) {
    var h = D.stress.urduRecord.outletHeadlines.filter(function (x) { return x.lang === 'ur'; })[0];
    return Object.assign({}, D.stress.urduRecord, { lead: h.outlet, outletHeadlines: [h], test: true });
  }
  // r: the record (default D.record). One outlet has no split, only One source so far.
  function whoReported(D, rowsToo, r) {
    r = r || D.record;
    return '<p class="body">' + fig(T('outletsOfN', { k: r.outlets, N: D.monitoredOutlets })) + '</p>' + splitOf(r) + (rowsToo ? groups(r) : '');
  }
  function splitOf(r) {
    return r.outlets === 1 ? stateLine(T('oneSource')) : r.split ? Object.keys(r.split).map(function (k) { return '<p class="facts">' + esc(T('kind_' + k)) + ' <span class="fig">' + P.count(r.split[k]) + '</span></p>'; }).join('') : notCounted();
  }
  // A story's Who reported it (spec 06): its outlets and languages, the split, then every outlet grouped by language
  // (groups by outlets, outlets by reports, most first, ties by name). What is not counted reads as not counted.
  function storyWho(s) {
    var l = s.languages && s.languages.length;
    if (!l) return notCounted();
    var head = factsOf(T('outletsLanguages', { k: s.outlets, l: l }), fig);
    var most = function (a, b, n) { return n(b) - n(a) || a.name.localeCompare(b.name); };
    var by = (s.outletsByLanguage || []).slice().sort(function (a, b) { return b.outlets.length - a.outlets.length || a.lang.localeCompare(b.lang); });
    return head + splitOf(s) + (s.outletsByLanguage ? by.map(function (g) {
      var list = g.outlets.slice().sort(function (a, b) { return most(a, b, function (x) { return x.reports; }); });
      return '<div class="group-h lang-h" tabindex="-1"><h3 class="label-l"' + at(g.lang, P.langName(g.lang)) + '>' + esc(P.langName(g.lang)) + '</h3><span class="fig">' + P.count(list.length) + '</span></div>' +
        '<ul class="groups">' + list.map(function (o) {
          return '<li><span>' + esc(o.name) + '</span><span class="facts">' + fig(P.count(o.reports) + ' ' + T('figReports', { n: o.reports })) + '</span></li>';
        }).join('') + '</ul>';
    }).join('') : s.split ? notCounted() : '');
  }
  function groups(r) {
    var by = {};
    r.reports.forEach(function (x) { (by[x.lang] = by[x.lang] || []).push(x); });
    return Object.keys(by).map(function (l) {
      return '<h3 class="label-l"' + at(l, P.langName(l)) + ' style="margin-top:24px">' + esc(P.langName(l)) + '</h3><ul class="groups">' + by[l].map(function (x) {
        return '<li><span>' + esc(x.outlet) + '</span><span class="facts">' + fig(P.time(x.publishedAt), true) + ' <a href="' + url(x.url) + '"><span class="fig">[' + esc(x.n) + ']</span></a></span></li>';
      }).join('') + '</ul>';
    }).join('');
  }
  function howWidely(D) {
    return cap('the count sentence') + countFacts(D.edition[0]) +
      cap('Who reported it, the split in words and counts') + '<h3 class="label-l">' + esc(T('whoReported')) + '</h3>' + whoReported(D) +
      cap('one outlet') + countFacts(D.chart[0]) + stateLine(T('oneSource')) +
      cap('a figure not counted yet') + notCounted();
  }
  // A figure that is not counted: the dash and the library's words, never a link.
  function notCounted(label) {
    return '<div class="figure"><span class="fig">' + P.dash + '</span>' + (label ? '<span>' + esc(label) + '</span>' : '') + '<span>' + esc(T('notCounted')) + '</span></div>';
  }
  // A plural slot only, never printed: 2 takes the `other` form in all four interface languages.
  var OTHER = 2;
  function headStates(D) {
    var all = D.edition.concat(D.chart), r = D.record;
    var shown = function (h) { return h ? whose(h, 'h3', 'h-row') : cap('no real item in this state in this language'); };
    var hd = function (state) { var it = firstIn(all, state); return it && P.headline(it); };
    var printed = hd('asPrinted');
    var prism = { text: r.prismTitle, lang: 'en', dir: 'ltr', line: T('headPrism', { k: r.reports.length }) };
    var translated = printed && Object.assign({}, printed, { line: T('headTranslated', { language: new Intl.DisplayNames([P.params.lang], { type: 'language' }).of(printed.lang), outlet: printed.outlet }) });
    return cap('1 · the headline of the record') + shown(prism) + stateLine(T('stateShown')) +
      cap('2 · the lead outlet\'s own') + shown(hd('outlet')) + cap('3 · another outlet\'s, in the interface language') + shown(hd('outletOther')) +
      cap('4 · translated (the original is drawn: no translation exists yet)') + shown(translated) + (translated ? '<p class="act">' + button(T('seeOriginal'), { small: true }) + '</p>' + stateLine(T('stateShown')) : '') +
      cap('5 · as printed') + shown(printed);
  }
  function quotes(D) {
    var qs = D.record.quotes, by = function (f) { return qs.filter(f).sort(function (a, b) { return a.text.length - b.text.length; })[0]; };
    var five = by(function (q) { return q.speech === 'direct' && q.lang !== P.params.lang; });
    var trans = by(function (q) { return q.speech === 'direct' && q.lang === 'hi'; });
    return cap('direct') + quote(D.edition[0].quote) + cap('reported') + quote(by(function (q) { return q.speech === 'reported'; })) +
      cap('translated') + quote(trans, stateLine(T('translated')) + stateLine(T('stateShown'))) + cap('a line of five parts') + quote(five);
  }
  // The story in the search whose latest development is oldest: really quiet at the pull (spec 06: 7 days or more).
  function quietest(D) {
    return D.search.stories.slice().sort(function (a, b) { return Date.parse(a.latest_published_at) - Date.parse(b.latest_published_at); })[0];
  }
  // Whole days from a development to the pull; spec 06 calls a story quiet at QUIET_DAYS or more.
  var QUIET_DAYS = 7;
  function daysSince(D, iso) { return Math.floor((Date.parse(D.pulledAt) - Date.parse(iso)) / 864e5); }
  function isQuiet(d) { return d >= QUIET_DAYS; }
  function status(D) {
    var s = D.story, q = quietest(D), d = daysSince(D, q.latest_published_at);
    return cap('one source') + stateLine(T('oneSource')) +
      cap('provisional grouping') + '<h3 class="h-row"' + at('en', s.label) + '>' + esc(s.label) + '</h3>' + stateLine(T('provisional')) +
      '<p class="body">' + esc(T('provisionalSentence')) + '</p>' + stateLine(T('stateShown')) +
      cap('gone quiet · ' + d + ' is the days from its latest development to the pull') + '<h3 class="h-row"' + at('en', q.label) + '><a href="story.html">' + esc(q.label) + '</a></h3>' +
      '<h4 class="label-l">' + esc(T('lastDevelopment')) + '</h4>' + facts([fig(P.time(q.latest_published_at), true)]) + stateLine(T('quiet', { d: d }));
  }
  // hrefs: where each of the four goes (default '#'); on a provisional story the second counts reports. panel: outlets
  // and languages open Who reported it (spec 06: a button that opens a dialog).
  function figures(D, hrefs, tag, panel) {
    var s = D.story, h = hrefs || [], f = [['figDays', s.daysRunning], [s.status === 'provisional' ? 'figReports' : 'figDevelopments', s.developments],
      ['figOutlets', s.outlets], ['figLanguages', s.languages && s.languages.length]];
    return '<' + (tag || 'h3') + ' class="label-l">' + esc(T('whereItStands')) + '</' + (tag || 'h3') + '><div class="figures" style="margin-top:12px">' + f.map(function (x, i) {
      if (x[1] == null) return notCounted(T(x[0], { n: OTHER }));
      var inner = '<span class="fig">' + P.count(x[1]) + '</span><span>' + esc(T(x[0], { n: x[1] })) + '</span>';
      return panel && i > 1 ? '<button type="button" class="figure" aria-haspopup="dialog" data-panel="' + (i === 3 ? 'languages' : 'outlets') + '">' + inner + '</button>'
        : '<a class="figure" href="' + (h[i] || '#') + '">' + inner + '</a>';
    }).join('') + '</div>';
  }
  // Markets is ochre, not green: green beside money reads as "up".
  var MARK = { markets: ['reading-4', '<circle cx="6" cy="6" r="6"/>'], cyber: ['reading-2', '<rect width="12" height="12"/>'],
    health: ['reading-3', '<path d="M6 0l6 6-6 6-6-6z"/>'], policy: ['reading-1', '<path d="M6 0l6 12H0z"/>'] };
  // A reading: its mark and name, its text; o.points adds its points, o.tag its heading level, o.cls the section's class.
  function readingBlock(r, o) {
    o = o || {};
    var m = MARK[r.lens], tag = o.tag || 'h3'; // a lens outside the four has no mark yet: the reading is drawn without one
    var points = o.points && r.points ? '<ul class="rows points">' + r.points.map(function (p) { return '<li' + at('en', p) + '>' + esc(p) + '</li>'; }).join('') + '</ul>' : '';
    return '<section class="reading' + (o.cls ? ' ' + o.cls : '') + '"><' + tag + ' class="label-l">' + (m ? '<svg class="mark" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" style="fill:var(--' + m[0] + ')">' +
      m[1] + '</svg>' : '') + '<span' + at('en', r.name) + '>' + esc(r.name) + '</span></' + tag + '>' + facts([esc(T('readingNote'))]) +
      '<p class="body"' + at('en', r.text) + '>' + esc(r.text) + '</p>' + points + '</section>';
  }
  function reading(D) {
    return cap('present') + readingBlock(D.recordReading.readings[0]) + cap('absent: nothing is drawn, no heading, no empty state');
  }
  // tag 'dialog': the live panel (showModal draws the scrim as its backdrop); default: the sheet's specimen, drawn open.
  function panel(title, body, tag) {
    var live = tag === 'dialog';
    return (live ? '' : '<div class="scrim"></div>') + '<' + (live ? 'dialog' : 'div role="dialog"') + ' class="panel" aria-label="' + esc(title) + '"><div class="panel__title"><h2 class="label-l">' + esc(title) + '</h2>' +
      button(T('close'), { icon: 'close', small: true }) + '</div><div class="panel__body"' + (live ? ' role="region" tabindex="0" aria-label="' + esc(title) + '"' : '') + '>' + body + '</div></' + (live ? 'dialog' : 'div') + '>';
  }
  function panelSpec(D) {
    return spec(320, 640, shell({ kind: 'app', current: 'today', bare: true, base: 'bar', main: editionHead(D, true) + panel(T('whoReported'), whoReported(D, true)) }));
  }
  function navCompact(D) {
    var app = function (base) { return shell({ kind: 'app', current: 'today', bare: true, base: base, main: editionHead(D, true) }); };
    return cap('compact · an app page: the five') + spec(320, 340, app('bar')) +
      cap('compact · a record page: the way back and Menu') + spec(320, 150, shell({ kind: 'record', bare: true, base: 'bar', main: '' })) +
      cap('compact · Menu open') + spec(320, 560, shell({ kind: 'record', bare: true, base: 'bar',
        main: panel(T('menu'), wordmark() + '<nav class="menu-rows" aria-label="' + esc(T('navLabel')) + '">' + navLinks(null) + '</nav>') }));
  }
  function navWide(D) {
    var app = function (base) { return shell({ kind: 'app', current: 'today', bare: true, base: base, main: editionHead(D, true) }); };
    return cap('medium · a rail at the start edge') + spec(768, 300, app('rail')) + cap('expanded and up · a top bar') + spec(1200, 170, app('top'));
  }
  function states(D) {
    return cap('loading') + editionHead(D, 'hold') + loading() + cap('empty') + editionHead(D) + message(T('noEdition')) +
      cap('then Everything reported today, directly below') + cap('error') + editionHead(D) + message(T('editionError'), T('tryAgain')) +
      cap('then Everything reported today, which still shows');
  }
  function focusRings(D) {
    var s = D.story;
    return vars([['filled', follow({ primary: true, cls: 'is-focus' })], ['outlined', follow({ cls: 'is-focus' })],
      ['link', '<a class="is-focus" href="story.html"' + at('en', s.label) + '>' + esc(s.label) + '</a>'],
      ['destination', '<div class="shell" data-base="list" data-nav="list"><nav class="nav">' + navLinks('today', 0, 'today', DEST.slice(0, 1)) + '</nav></div>']]) +
      cap('chip, and the row\'s control') + chips(subjects(D.chart), true) + cap('field') + field({ focus: true }) + cap('row (the whole row is the target)') + '<ol class="rows">' + row(D.chart[5], { focus: true }) + '</ol>';
  }
  var SHEET = [
    { name: 'The wordmark', ref: 'README §1 (the address, set in the direction\'s type); system.md §12', single: true, draw: wordmark },
    { name: 'The palette, with its contrast', ref: 'system.md §2 (figures computed on this page, WCAG 2)', single: true, draw: palette },
    { name: 'The type scale', ref: 'system.md §4', draw: typeScale },
    { name: 'The two kinds of line', ref: 'system.md §5', single: true, draw: lines },
    { name: 'Button', ref: 'Matter · iOS, Booking.com · iOS, Fabric · iOS (busy keeps its size); secondary: 14.2, G4', draw: buttons },
    { name: 'Chip row', ref: '10.4, 10.1, A2, F5, 4.2', draw: function (D) { return chips(subjects(D.chart)); } },
    { name: 'Row', ref: 'A1, 1.1, 1.2, 4.1, 8.1, A4', draw: rows },
    { name: 'How widely reported', ref: 'words: 8.1, 8.2, A4, 8.3, 8.4; split: C5, 8.3 (as words and counts, README)', draw: howWidely },
    { name: 'The whose-headline line, five states', ref: 'spec 01, headline states', draw: headStates },
    { name: 'Quote', ref: 'Tolan · iOS, Particle News · iOS, Medium · iOS', draw: quotes },
    { name: 'Status in words', ref: 'story-timeline.md (state as a word), C1, C2, C3; spec 06', draw: status },
    { name: 'The story header\'s four figures', ref: 'story-header.md, C1, C2, C3, 3.1, 3.2', draw: figures },
    { name: 'A professional reading', ref: 'system.md §9; audit §4 device 18 (the flip is phase 2b, on the record page)', draw: reading },
    { name: 'Panel: Who reported it, open', ref: '10.2, 8.4, G5, Brainly · iOS (follow.md)', draw: panelSpec },
    { name: 'Toast', ref: 'D1, D2, D4, 14.4', draw: function () { return '<div class="toast" role="status">' + esc(T('linkCopied')) + '</div>'; } },
    { name: 'Input: the search field', ref: 'Tabby · iOS, Whatnot · iOS, Roku · iOS; 4.1, F1, F2', draw: function (D) {
      return cap('empty') + field() + cap('filled, with its clear control') + field({ value: D.search.query }) + cap('focus') + field({ focus: true }) + cap('error') + field({ error: true });
    } },
    { name: 'Navigation at compact', ref: 'phone: L1, L2, 14.4; 2.1, 14.1 (a record page: one control while reading)', draw: navCompact },
    { name: 'Navigation at medium and from expanded up', ref: 'desktop: L3, L4, L5, L6', wide: true, draw: navWide },
    { name: 'Loading, empty and error', ref: 'spec 01 (its words); edition.md', draw: states },
    { name: 'The focus ring on each kind of control', ref: 'audit §8, accessibility constraint 7', draw: focusRings }
  ];
  function components(el) {
    var D = P.data();
    uiLangs[P.params.lang] = true;
    el.innerHTML = '<div class="sheet"><header>' + wordmark() + '<h1 class="h-page" lang="en" dir="ltr">Direction C · Line · the component sheet</h1></header><hr class="rule">' +
      SHEET.map(function (it) { return sheetItem(it, D); }).join('') + '<div class="foot">' + footer() + '</div></div>';
    el.addEventListener('click', onChip);
    sizeCaptions(el);
    fit(el);
  }

  root.UI = { today: today, components: components, record: record, story: story, search: search, faces: faces, after: after };
})(window);
