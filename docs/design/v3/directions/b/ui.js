// Direction B · Surface: the direction's own markup. A classic script; defines window.UI.
// Every sentence comes from window.P; every value from P.data(). Each function returns markup for one thing.
(function (root) {
  'use strict';
  var P = root.P, ICONS = root.ICONS, UI = {};
  var LANG = P.params.lang, LANGS = ['en', 'hi', 'kn', 'ur'];
  var D = P.data();
  var came = false; // a record page marks the destination the reader came through (aria-current="true", spec 05)
  var FONT_HOST = 'https://fonts.googleapis.com/css2?family=Noto+Nastaliq+Urdu:wght@400&display=swap';

  function t(key, vars, L) { return P.t(key, vars || {}, L || LANG); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function at(code) { return ' lang="' + esc(code) + '" dir="' + P.dirOf(code) + '"'; }
  function icon(name, cls) {
    return '<svg class="icon' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" ' +
      'stroke-linejoin="round" aria-hidden="true" focusable="false">' + ICONS[name] + '</svg>';
  }
  function top(code) { return String(code).split('.')[0]; }
  function timeTag(iso, L) { return '<time datetime="' + esc(iso) + '">' + esc(P.time(iso, null, L || LANG)) + '</time>'; }
  // A link or a picture from the data is http(s), or it is not one.
  function safeUrl(u) { return /^https?:/i.test(String(u)) ? esc(u) : '#'; }
  // One line of facts. Each part is an inline block that carries its separator before it and is isolated (its own direction
  // inside an Urdu line); the row is pulled back one separator's width at its starting edge and clipped there, so a separator
  // that lands at a line's start is not seen and none is left at a line's end. The first one is never seen, so it is not read.
  // tail: the last part (a quote's outlet and time) starts its own line at compact
  // tailAt: the index of the part that starts a line of its own at compact (a quote's language, outlet and time)
  // end: markup set after the line, at its far end (an edition item's chevron)
  function facts(parts, cls, tailAt, end) {
    return '<p class="facts' + (cls ? ' ' + cls : '') + '"><span class="facts-row">' + parts.map(function (p, i) {
      return (i === tailAt ? '<span class="facts-break"></span>' : '') + '<span class="fact"><span class="sep"' + (i ? '' : ' aria-hidden="true"') + '> · </span><bdi>' + clear(p) + '</bdi></span>';
    }).join('') + '</span>' + (end || '') + '</p>';
  }
  // Nastaliq closes the space after a figure: in a part that holds Urdu, a figure followed by a word keeps 4 px after it.
  function clear(html) {
    if (!/\p{Script=Arabic}/u.test(html)) return html;
    return html.replace(/(^|>)([^<]+)/g, function (m, a, text) { return a + text.replace(/\d+(?= )/g, '<span class="num">$&</span>'); });
  }
  // Content drawn from DATA.stress is test content wherever it shows: marked `test` by the library, or one of its own records.
  function isTest(x) { return !!x.test || Object.keys(D.stress).some(function (k) { return D.stress[k] === x; }); }
  // A row is one block with one edge: where its headline (or a quote) runs the other way from the page, only that text carries the
  // other direction; every other line keeps the page's order and is moved by alignment to the edge the headline starts from.
  function edge(code, L) { var d = P.dirOf(code); return d !== P.dirOf(L || LANG) ? ' data-edge="' + (d === 'rtl' ? 'right' : 'left') + '"' : ''; }
  // The chevron that ends a sheet's first line: "this opens". It points the way the page reads, whatever the row's direction.
  // hl: the language of a headline that is the sheet's first line, so the chevron takes that line's height to centre on it
  function opens(L, hl) { return icon('chevron', 'icon-opens' + (P.dirOf(L || LANG) === 'rtl' ? ' is-rtl' : '')).replace('<svg', hl ? '<svg lang="' + esc(hl) + '"' : '<svg'); }

  // ---------- small pieces ----------
  UI.wordmark = function () { return '<p class="wordmark"' + at('en') + '>' + esc(P.brand.address) + '</p>'; };
  UI.mast = function () { return '<div class="mast">' + UI.wordmark() + '</div>'; };
  UI.button = function (label, o) {
    o = o || {};
    return '<button type="button" class="btn lift' + (o.main ? ' btn--main' : '') + (o.cls ? ' ' + o.cls : '') + '"' + (o.attrs ? ' ' + o.attrs : '') + '>' +
      (o.icon ? icon(o.icon) : '') + '<span>' + esc(label) + '</span></button>';
  };
  // state: undefined (Follow) · 'on' (Following) · 'busy' (the words change; never `disabled`)
  UI.follow = function (L, state, main) {
    var inner = state === 'on' ? icon('check') + '<span>' + esc(t('followingState', {}, L)) + '</span>'
      : '<span>' + esc(t(state === 'busy' ? 'followBusy' : 'follow', {}, L)) + '</span>';
    return '<button type="button" class="btn lift' + (main ? ' btn--main' : '') + '"' + (state === 'busy' ? ' aria-busy="true" aria-disabled="true"' : '') + '>' + inner + '</button>';
  };
  UI.readMark = function (L) { return '<span class="read label">' + icon('check') + esc(t('read', {}, L)) + '</span>'; };
  UI.testLabel = function (L) { return '<p class="label state-word"><bdi>' + esc(t('testContent', {}, L)) + '</bdi></p>'; };
  UI.stateWord = function (text) { return '<p class="label state-word"><bdi>' + esc(text) + '</bdi></p>'; };
  // The whose-headline line; the outlet's name carries its own language.
  UI.whose = function (h) {
    var name = '<bdi' + (h.outletLang ? at(h.outletLang) : '') + '>' + esc(h.outlet) + '</bdi>';
    return '<p class="facts-line soft"><bdi>' + esc(h.line).replace(esc(h.outlet), function () { return name; }) + '</bdi></p>';
  };
  UI.countFacts = function (item, L, end) {
    return facts([esc(P.countLine(item, L || LANG).sentence), esc(t('latest', {}, L)) + ' ' + timeTag(item.latestPublishedAt, L)], '', null, end);
  };
  function sheetLink(h, href) { return '<a class="sheet-link" href="' + (href || 'record.html') + '">' + esc(h.text) + '</a>'; }
  UI.photo = function (ph, L) {
    return '<figure class="photo"><img src="' + safeUrl(ph.url) + '" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.remove()">' +
      '<figcaption>' + esc(t('photoCredit', { outlet: ph.creditOutlet }, L)) + '</figcaption></figure>';
  };

  // A quote with its line: speaker · role · language when not the interface's · outlet · time. Reported speech is never set as a quote.
  // At compact the language, outlet and time start a line of their own. Outlet · time is one unit that never parts (a long name
  // wraps inside itself, its time on its last line); where the three are wider than the line, the language stands above them.
  UI.quote = function (q, L, before) {
    L = L || LANG;
    var other = q.lang !== L ? P.langName(q.lang) : null, n = [q.speaker, q.role].filter(Boolean).length;
    var parts = P.quoteLine(q, L).map(function (p) { return p === other ? '<span' + at(q.lang) + '>' + esc(p) + '</span>' : esc(p); });
    var k = q.publishedAt ? 2 : 1, ot = '<span class="outlet-time" dir="' + P.dirOf(L) + '">' + parts.slice(-k).map(function (p) { return '<bdi>' + p + '</bdi>'; })
      .join('<span class="sep-in"> · </span>') + '</span>'; // in the page's order
    var line = facts(parts.slice(0, -k).concat([ot]), 'soft', n);
    var d = edge(q.lang, L);
    var text = q.speech === 'reported'
      ? '<p class="label"><bdi>' + esc(t('reportedSpeech', {}, L)) + '</bdi></p><p class="reported"' + at(q.lang) + '>' + esc(q.text) + '</p>'
      : '<blockquote class="quote-text"' + at(q.lang) + '><p><q>' + esc(q.text) + '</q></p></blockquote>';
    return '<div class="quote"' + d + '>' + (before || '') + text + line + '</div>';
  };
  // `Part of` the story, its developments, and Follow: the sheet's last row.
  UI.belongs = function (story, L) {
    return '<div class="belongs"><p class="belongs-story facts-line"><span class="soft">' + esc(t('partOf', {}, L)) + '</span>' +
      '<a class="link lift story-link" href="story.html"' + at('en') + '>' + esc(story.label) + '</a>' +
      '<span class="soft">' + clear(esc(t('developments', { d: story.developments }, L))) + '</span></p>' + UI.follow(L) + '</div>';
  };

  // ---------- an edition item and a row: sheets ----------
  UI.item = function (it, i, o) {
    o = o || {};
    var L = o.L || LANG, h = P.headline(it, L), tag = o.tag || 'h2', d = edge(h.lang, L);
    return '<li class="sheet item"' + d + '><p class="pos label">' + esc(P.count(i + 1)) + (o.read ? UI.readMark(L) : '') + '</p>' +
      (isTest(it) ? UI.testLabel(L) : '') +
      '<' + tag + ' class="hl hl--' + (i ? 2 : 1) + '"' + at(h.lang) + '>' + sheetLink(h) + '</' + tag + '>' + UI.whose(h) + UI.countFacts(it, L, opens(L)) +
      (o.photo && it.photo ? UI.photo(it.photo, L) : '') +
      (it.quote ? UI.quote(Object.assign({ speech: 'direct' }, it.quote), L) : '') +
      (it.story ? UI.belongs(it.story, L) : '') + '</li>';
  };
  // A row: its headline, one line of facts with two items at most, its state in words (README §4 Today 5).
  // o.before: a first line (a development's time) · o.whose: whose headline it is · o.noCount: no count line (a development)
  // o.count: the chevron ends the count sentence, as on an edition item (a search result)
  UI.row = function (it, o) {
    o = o || {};
    var L = o.L || LANG, h = P.headline(it, L), tag = o.tag || 'h3';
    return '<li class="sheet row"' + edge(h.lang, L) + (it.subject ? ' data-subject="' + esc(top(it.subject)) + '"' : '') + '>' + (isTest(it) ? UI.testLabel(L) : '') + (o.before || '') +
      '<' + tag + ' class="hl hl--3"' + at(h.lang) + '>' + sheetLink(h) + '</' + tag + '>' + (o.whose ? UI.whose(h) : '') + (o.noCount ? '' : UI.countFacts(it, L, o.count ? opens(L) : '')) +
      (it.outlets === 1 ? UI.stateWord(t('oneSource', {}, L)) : '') + (o.read ? '<p>' + UI.readMark(L) + '</p>' : '') + (o.count ? '' : opens(L, h.lang)) + '</li>';
  };

  // ---------- the chip row: the whole chips that fit, then `{n} more`, which opens the row ----------
  UI.subjectChips = function (rows, L) {
    var n = {};
    rows.forEach(function (r) { var k = top(r.subject); n[k] = (n[k] || 0) + 1; });
    var keys = Object.keys(n).sort(function (a, b) { return n[b] - n[a]; });
    return [{ label: t('all', {}, L), value: '', on: true }].concat(keys.map(function (k) { return { label: t('subject_' + k, {}, L), value: k }; }));
  };
  function chipInner(label, on) { return (on ? icon('check') : '') + '<span>' + esc(label) + '</span>'; }
  UI.chips = function (list, L, by) {
    return '<div class="chips"' + (by ? ' data-by="' + by + '"' : '') + '><div class="chip-list" role="group" aria-label="' + esc(t('filter', {}, L)) + '">' +
      list.map(function (c) {
        return '<button type="button" class="chip" aria-pressed="' + !!c.on + '" data-chip="' + esc(c.value) + '">' + chipInner(c.label, c.on) + '</button>';
      }).join('') + '<button type="button" class="btn chip-more" data-more hidden><span></span></button></div></div>';
  };
  // Shows the whole chips that fit on one line and counts the rest on `{n} more`; open (activated, 200% text, 320 px): every chip, wrapped.
  function fitChips(row, open) {
    var list = row.firstElementChild, more = list.lastElementChild, chips = [].slice.call(list.children, 0, -1);
    var L = row.closest('[lang]').getAttribute('lang'), box = list.getBoundingClientRect();
    var out = function (n) { var r = n.getBoundingClientRect(); return r.right > box.right + 1 || r.left < box.left - 1; };
    chips.forEach(function (c) { c.hidden = false; });
    more.hidden = true;
    if (open || !out(chips[chips.length - 1])) return;
    more.hidden = false;
    for (var i = chips.length - 1, n = 0; i > 0 && (n === 0 || out(more)); i--) {
      chips[i].hidden = true;
      more.firstChild.textContent = t('more', { n: ++n }, L);
    }
  }

  // ---------- navigation ----------
  var DESTS = [['today', 'navToday', 'today.html'], ['stories', 'navStories', '#'], ['search', 'navSearch', 'search.html'], ['following', 'navFollowing', '#'], ['you', 'navYou', '#']];
  function dest(d, cur, L, count) {
    var c = d[0] === 'following' && count ? P.navCount(count).visible : '';
    return '<a class="dest" href="' + d[2] + '"' + (d[0] === cur ? ' aria-current="' + (came ? 'true' : 'page') + '"' : '') +
      (c ? ' aria-label="' + esc(t('followingMoved', { k: count }, L)) + '"' : '') + '><span class="dest-icon">' + icon(d[0]) +
      (c ? '<span class="count" aria-hidden="true">' + esc(c) + '</span>' : '') + '</span><span class="dest-name">' + esc(t(d[1], {}, L)) + '</span></a>';
  }
  function navOf(cls, cur, L, count) {
    return '<nav class="' + cls + '" aria-label="' + esc(t('navLabel', {}, L)) + '">' + DESTS.map(function (d) { return dest(d, cur, L, count); }).join('') + '</nav>';
  }
  UI.navBottom = function (cur, L, count) { return navOf('nav-bottom', cur, L || LANG, count); };
  UI.navRail = function (cur, L, count) { return navOf('nav-rail', cur, L || LANG, count); };
  // Expanded: the wordmark · Today · Stories · the search field (the Search destination) · Following · You
  UI.navTop = function (cur, L, count, query) {
    L = L || LANG;
    var d = function (i) { return dest(DESTS[i], cur, L, count); };
    return '<nav class="nav-top" aria-label="' + esc(t('navLabel', {}, L)) + '">' + UI.wordmark() + d(0) + d(1) +
      UI.field({ L: L, id: 'nav-q-' + L + (count || ''), current: cur === 'search', value: query }) + d(3) + d(4) + '</nav>';
  };
  UI.back = function (key, L, href) {
    return '<a class="back" href="' + (href || 'today.html') + '">' + icon('back', 'icon-back') + '<span>' + esc(t(key, {}, L)) + '</span></a>';
  };
  // A record page at compact: the named way back and Menu, in a 48 px bar that stays.
  UI.navRecord = function (backKey, L, href, dlg) {
    return '<nav class="bar-record" aria-label="' + esc(t('navLabel', {}, L)) + '">' + UI.back(backKey, L, href) +
      UI.button(t('menu', {}, L), { icon: 'menu', attrs: 'aria-haspopup="dialog"' + (dlg ? ' data-open="' + dlg + '"' : '') }) + '</nav>';
  };
  UI.menu = function (cur, L, count, dlg) {
    return UI.panel(t('menu', {}, L), '<ul class="menu-list">' + DESTS.map(function (d) { return '<li>' + dest(d, cur, L, count) + '</li>'; }).join('') + '</ul>', L, 'menu-' + L, dlg);
  };

  // ---------- held things ----------
  // dlg: drawn as a native <dialog> with that id (modal, focus held, Escape closes); without it, a drawing of the panel.
  // scroll: the list holds nothing focusable, so the list itself takes focus and scrolls from the keyboard
  UI.panel = function (title, body, L, id, dlg, scroll) {
    return (dlg ? '<dialog class="panel" id="' + dlg + '"' : '<div class="panel" role="dialog" aria-modal="true"') + ' aria-labelledby="' + id + '"><div class="panel-head"><h2 id="' + id + '" class="h-product">' +
      esc(title) + '</h2>' + UI.button(t('close', {}, L)) + '</div><div class="panel-body"' + (scroll ? ' tabindex="0" role="region" aria-labelledby="' + id + '"' : '') + '>' + body + '</div>' + (dlg ? '</dialog>' : '</div>');
  };
  // dlg: the page's panel, spec 06's contents in order: the count, the split, then each language with its count.
  UI.whoPanel = function (story, L, dlg) {
    // not counted: `—` with `Not counted yet`, as a figure not counted is drawn
    var body = !story.outletsByLanguage ? '<p class="facts-line"><span class="fig-n">' + P.dash + '</span><br>' + esc(t('notCounted', {}, L)) + '</p>' :
      story.outletsByLanguage.map(function (g) {
      return '<section><h3 class="label"' + at(g.lang) + '>' + esc(P.langName(g.lang)) + (dlg ? ' <bdi dir="ltr">' + esc(P.count(g.outlets.length)) + '</bdi>' : '') + '</h3><ul>' + g.outlets.map(function (o) {
        return '<li><span>' + esc(o.name) + '</span><span class="facts-line soft">' + esc(P.count(o.reports) + ' ' + t('figReports', { n: o.reports }, L)) + '</span></li>';
      }).join('') + '</ul></section>';
    }).join('');
    var head = dlg && story.outletsByLanguage ? '<section><p class="facts-line">' + esc(t('outletsLanguages', { k: story.outlets, l: story.outletsByLanguage.length }, L)) + '</p>' + splitList(story.split, L) + '</section>' : '';
    return UI.panel(t('whoReported', {}, L), head + body, L, 'who-' + L, dlg, true);
  };
  UI.toast = function (text) { return '<p class="toast">' + esc(text) + '</p>'; }; // announced by the page's one live region
  // The search field: the label `Search` is visible; the clear control exists once there is text.
  UI.field = function (o) {
    o = o || {};
    var L = o.L || LANG, id = o.id || 'q', err = o.error ? id + '-err' : '';
    return '<form class="field-wrap" role="search" action="search.html"><div class="field' + (o.focus ? ' is-focus' : '') + '">' +
      '<label class="field-label" for="' + id + '">' + icon('search') + '<span>' + esc(t('navSearch', {}, L)) + '</span></label>' +
      '<input id="' + id + '" type="search" name="q" placeholder="' + esc(t('searchPlaceholder', {}, L)) + '" value="' + esc(o.value || '') + '"' +
      (err ? ' aria-invalid="true" aria-describedby="' + err + '"' : '') + (o.current ? ' aria-current="page"' : '') + '>' +
      '<button type="button" class="btn btn--icon clear" data-clear aria-label="' + esc(t('clear', {}, L)) + '"' + (o.value ? '' : ' hidden') + '>' + icon('close') + '</button>' +
      '</div>' + (err ? '<p id="' + err + '" class="field-error" role="alert">' + esc(o.error) + '</p>' : '') + '</form>';
  };
  // A professional reading: one tinted block. Its name is a heading at the block's start, a 44 px chevron at its end opens it in
  // place; then who wrote it; then its text and its points, as a list.
  // open: drawn open (README: nothing is held back on a record) · tag: the heading's level
  UI.reading = function (r, id, open, tag) {
    tag = tag || 'h2';
    var pts = '<ul class="points">' + r.points.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    // the reading is in English: the block takes its direction; the note is the interface's
    return '<section class="reading"' + (P.dirOf(LANG) === 'rtl' ? ' dir="ltr"' : '') + (open ? ' data-open' : '') + '><div class="reading-head"><' + tag + ' id="' + id + '-h" class="h-product"' + at('en') + '>' + esc(r.name) + '</' + tag + '>' +
      '<button type="button" class="btn btn--icon" aria-labelledby="' + id + '-h" aria-expanded="' + !!open + '" aria-controls="' + id + '" data-reading>' + icon('chevron', 'icon-chevron') + '</button></div>' +
      '<p class="facts-line soft"><bdi>' + esc(t('readingNote')) + '</bdi></p>' +
      '<div id="' + id + '" class="reading-text" role="status"' + at('en') + (open ? '' : ' hidden') + '><p class="body">' + esc(r.text) + '</p>' + pts + '</div></section>';
  };
  // The story header's four figures, each a link over its label; a figure not counted is `—` with `Not counted yet`.
  // to: a link's address (default '#'), or 'who' for the button that opens Who reported it
  function fig(key, n, L, to) {
    // not counted: the label takes its plural form (no number is printed), no underline
    if (n == null) return '<li class="fig"><span class="fig-n">' + P.dash + '</span><span class="label">' + esc(t(key, { n: 2 }, L)) + '</span><span class="facts-line">' + esc(t('notCounted', {}, L)) + '</span></li>';
    var inner = '<span class="fig-n link">' + esc(P.count(n)) + '</span><span class="label">' + esc(t(key, { n: n }, L)) + '</span>';
    return '<li>' + (to === 'who' ? '<button type="button" class="fig" aria-haspopup="dialog" data-open="who-dlg">' + inner + '</button>' : '<a class="fig" href="' + (to || '#') + '">' + inner + '</a>') + '</li>';
  }
  // o.tag: the heading's level · o.to: where each of the four goes (spec 06, item 5)
  UI.figures = function (s, L, o) {
    o = o || {};
    var langs = Array.isArray(s.languages) ? s.languages.length : null, to = o.to || [], tag = o.tag || 'h3';
    return '<' + tag + ' class="h-product">' + esc(t('whereItStands', {}, L)) + '</' + tag + '><ul class="figs">' + fig('figDays', s.daysRunning, L, to[0]) +
      fig(s.status === 'provisional' ? 'figReports' : 'figDevelopments', s.developments, L, to[1]) + fig('figOutlets', s.outlets, L, to[2]) + fig('figLanguages', langs, L, to[3]) + '</ul>';
  };
  // Who reported it: k of the N outlets, then the split by kind in words and counts, one kind a line.
  function splitList(split, L) {
    split = split || {};
    return '<ul class="facts-line">' + Object.keys(split).filter(function (k) { return split[k] > 0; }).map(function (k) {
      return '<li>' + esc(t('kind_' + k, {}, L)) + ' <bdi>' + esc(P.count(split[k])) + '</bdi></li>';
    }).join('') + '</ul>';
  }
  UI.who = function (rec, L, tag) {
    tag = tag || 'h3';
    return '<' + tag + ' class="h-product">' + esc(t('whoReported', {}, L)) + '</' + tag + '><p class="facts-line">' + esc(t('outletsOfN', { k: rec.outlets, N: D.monitoredOutlets }, L)) + '</p>' + splitList(rec.split, L);
  };

  // ---------- states, footer, foot ----------
  // spec 01 States: five items' worth of loading state, no text, announced as loading.
  // rows: search's form, results' own shape (a headline, a facts line) under the space its chip row will take
  UI.loading = function (L, rows) {
    var sk = rows ? '<li class="sheet row"><span class="skel skel--hl"></span><span class="skel"></span></li>'
      : '<li class="sheet item"><span class="skel skel--pos"></span><span class="skel skel--hl"></span><span class="skel skel--hl skel--short"></span><span class="skel"></span></li>';
    return '<div class="state"><p class="sr" role="status">' + esc(t('loading', {}, L)) + '</p>' + (rows ? '<div class="chips" aria-hidden="true"></div>' : '') +
      '<ol class="' + (rows ? 'rows' : 'items') + '" aria-hidden="true">' + sk.repeat(5) + '</ol></div>';
  };
  UI.empty = function (L) { return '<p class="state-msg">' + esc(t('noEdition', {}, L)) + '</p>'; };
  UI.error = function (L, key) {
    return '<div class="state"><p class="state-msg" role="alert">' + esc(t(key || 'editionError', {}, L)) + '</p>' + UI.button(t('tryAgain', {}, L), { main: true }) + '</div>';
  };
  UI.footer = function (L) {
    return '<footer class="foot"><ul>' + ['help', 'grievance', 'corrections', 'sources', 'privacy', 'terms'].map(function (k) {
      return '<li><a class="link" href="#">' + esc(t(k, {}, L)) + '</a></li>';
    }).join('') + '</ul></footer>';
  };
  UI.footline = function (L) {
    return '<p class="footline">' + esc(t('footLine', { when: P.day(D.pulledAt, L || LANG) + '\u00a0' + P.time(D.pulledAt, null, L) }, L)) + '</p>';
  };
  UI.fontWarning = function (missing) {
    var fams = missing.map(function (f) { return f.family; }).filter(function (f, i, a) { return a.indexOf(f) === i; });
    return t('fontWarning', { families: fams.join(', ') }); // plain text: the caller sets textContent
  };

  // ---------- pages ----------
  // o.back: a record page's way back (its key and address); its five are behind Menu at compact · o.query: the search run
  function shell(cur, main, count, cls, o) {
    o = o || {};
    var back = o.back ? UI.navRecord(o.back[0], LANG, o.back[1], 'menu-dlg') + '<div class="back-row">' + UI.back(o.back[0], LANG, o.back[1]) + '</div>' : '';
    return '<a class="skip" href="#main">' + esc(t('skip')) + '</a>' + UI.navTop(cur, LANG, count, o.query) +
      '<div class="page' + (cls ? ' ' + cls : '') + '">' + UI.mast() + back + '<main id="main" class="main">' + main + '</main>' + UI.footer() + UI.footline() +
      '<p id="warn" class="warn" role="status" hidden></p></div>' + UI.navRail(cur, LANG, count) + (o.back ? UI.menu(cur, LANG, count, 'menu-dlg') : UI.navBottom(cur, LANG, count)) +
      '<div class="toast-host" role="status"></div>';
  }
  UI.end = function (n, time, L) {
    return '<section class="end" aria-labelledby="end-h"><h2 id="end-h" class="h-product">' + esc(t('upToDate', {}, L)) + '</h2>' +
      '<p class="facts-line">' + esc(t('endCount', { n: n, time: time }, L)) + '</p><p class="body">' + esc(t('followPrompt', {}, L)) + '</p>' +
      '<div class="actions">' + UI.button(t('tellMe', {}, L), { main: true }) + UI.button(t('shareEdition', {}, L), { icon: 'share', attrs: 'data-share' }) + '</div></section>';
  };
  // Everything reported today: its one filter, then the rows. Ready, empty and error all draw it.
  UI.chart = function (rows, L) {
    return '<section class="section chart" aria-labelledby="all-h"><h2 id="all-h" class="h-product">' + esc(t('everythingToday', {}, L)) + '</h2>' +
      UI.chips(UI.subjectChips(rows, L), L) + '<ul class="rows">' + rows.map(function (r) { return UI.row(r, { L: L }); }).join('') + '</ul></section>';
  };
  // spec 01 States: loading is the head and five items' worth of loading; empty is the head, `No edition today.`, then the
  // chart directly below; error is its sentence and `Try again`, and the chart still shows.
  UI.today = function (el) {
    var ed = D.edition, upd = P.time(D.pulledAt), state = P.params.state;
    var line = state === 'loading' ? '<span class="skel skel--line" aria-hidden="true"></span>'
      : state ? '' : '<p class="facts-line">' + esc(t('editionLine', { n: ed.length, time: upd })) + '</p>';
    var head = '<div class="head"><h1 class="h-product">' + esc(t('editionHead', { date: P.day(D.pulledAt) })) + '</h1>' + line + '</div>';
    var body = state === 'loading' ? UI.loading() : state ? UI[state]() + UI.chart(D.chart) :
      '<ol class="items" aria-label="' + esc(t('listName', { n: ed.length })) + '">' +
      ed.map(function (it, i) { return UI.item(it, i, { photo: P.params.photo && i === 0 }); }).join('') + '</ol>' + UI.end(ed.length, upd) + UI.chart(D.chart);
    el.innerHTML = shell('today', head + body, D.followingMoved);
    wire(el);
  };

  // ---------- a record: the sheet, opened (README §4, A record) ----------
  function reportRow(r) {
    return '<li class="report"' + edge(r.lang) + '>' + facts(['<span class="outlet">' + esc(r.outlet) + '</span>', timeTag(r.publishedAt)], 'soft') + '<p class="report-hl"' + at(r.lang) + '><a class="report-link" href="' +
      safeUrl(r.url) + '">' + esc(r.title) + '</a>\u00a0<bdi class="report-n soft" lang="en" dir="ltr">[' + esc(P.count(r.n)) + ']</bdi></p></li>';
  }
  function summary(rec) {
    return '<section aria-labelledby="sum-h"><h2 id="sum-h" class="h-product">' + esc(t('summary')) + '</h2><p class="facts-line soft">' +
      esc(t('summaryNote', { k: rec.reports.length })) + '</p><p class="body"' + at('en') + '>' + esc(rec.summary) + '</p></section>';
  }
  function quotes(rec) {
    if (!rec.quotes.length) return '';
    return '<section aria-labelledby="q-h"><h2 id="q-h" class="h-product">' + esc(t('exactWords')) + '</h2><p class="facts-line soft">' + esc(t('exactRule')) + '</p>' +
      '<div class="quotes">' + rec.quotes.map(function (q) { return UI.quote(q); }).join('') + '</div></section>';
  }
  // The story a record belongs to opens a page of its own, so it lies beneath on the ground, as a sheet.
  function belongsSheet(s) {
    return storySheet(s, '<div class="belongs"><p class="facts-line soft">' + clear(esc(t('developments', { d: s.developments }))) + '</p>' + UI.follow(LANG) + '</div>',
      LANG, false, '<p class="pos label soft">' + esc(t('partOf')) + '</p>');
  }
  function pageActions(main) { return '<div class="actions page-actions">' + main + UI.button(t('share'), { icon: 'share', attrs: 'data-share' }) + '</div>'; }
  UI.record = function (el) {
    var rec = P.params.reading ? D.recordReading : LANG === 'kn' ? D.recordKn : D.record, h = P.headline(rec), reading = (rec.readings || [])[0];
    came = true;
    var page = '<article class="opened-page">' + tl(rec) + '<h1 class="hl hl--1"' + at(h.lang) + '>' + esc(h.text) + '</h1>' + UI.whose(h) + UI.countFacts(rec) +
      (rec.summary ? summary(rec) : '') + (rec.photo ? UI.photo(rec.photo) : '') +
      '<section>' + UI.who(rec, LANG, 'h2') + '<ol class="reports">' + rec.reports.map(reportRow).join('') + '</ol></section>' + quotes(rec) +
      (reading ? UI.reading(reading, 'reading-1', true) : '') + '</article>' +
      (rec.story ? belongsSheet(rec.story) : '') + pageActions(UI.button(t('ask'), { main: true }));
    el.innerHTML = shell('today', page, D.followingMoved, 'record-page', { back: ['backToday', 'today.html'] });
    wire(el);
  };

  // ---------- a running story: spec 06's header opened, its developments beneath ----------
  // Latest (or Last development, gone quiet) and Began: a label and its time, the headline as a link, whose it is.
  function devBlock(e, key) {
    var h = P.headline(e), when = key === 'latest' ? P.time(e.at) : P.day(e.at);
    return '<section class="dev"' + edge(h.lang) + '><p class="pos"><span class="label">' + esc(t(key)) + '</span><time class="facts-line soft" datetime="' + esc(e.at) + '">' + esc(when) + '</time></p>' +
      '<p class="hl hl--3"' + at(h.lang) + '><a class="hl-link" href="record.html">' + esc(h.text) + '</a></p>' + UI.whose(h) +
      (key === 'began' ? '' : '<p class="facts-line"><bdi>' + esc(t('outletsLanguages', { k: e.outlets, l: e.languages.length })) + '</bdi></p>' + (e.outlets === 1 ? UI.stateWord(t('oneSource')) : '')) + '</section>';
  }
  // underDay: the entry sits under its date, so its time is the clock time alone
  function entry(e, tag, underDay) {
    var when = '<time datetime="' + esc(e.at) + '">' + esc(P.time(e.at, underDay ? e.at : null, LANG)) + '</time>';
    return UI.row(e, { tag: tag, whose: true, noCount: true, before: '<p class="pos label">' + when + '</p>' });
  }
  // The three newest; then what remains of the three most recent days, each under its date; then Older developments.
  function timeline(s) {
    var tl = s.timeline.slice().sort(function (a, b) { return Date.parse(b.at) - Date.parse(a.at); }), drawn = Math.min(3, tl.length);
    var days = tl.map(function (e) { return P.day(e.at); }).filter(function (d, i, a) { return a.indexOf(d) === i; }).slice(0, 3);
    var rest = days.map(function (d) {
      var es = tl.slice(3).filter(function (e) { return P.day(e.at) === d; });
      drawn += es.length;
      return es.length ? '<h3 class="h-product day">' + esc(d) + '</h3><ol class="rows">' + es.map(function (e) { return entry(e, 'h4', true); }).join('') + '</ol>' : '';
    }).join('');
    return '<section id="unfolded" class="section" aria-labelledby="unf-h"><h2 id="unf-h" class="h-product">' + esc(t('howUnfolded')) + '</h2><ol class="rows">' +
      tl.slice(0, 3).map(function (e) { return entry(e, 'h3'); }).join('') + '</ol>' + rest +
      (s.developments > drawn ? '<div class="older">' + UI.button(t('olderDevelopments')) + '</div>' : '') + '</section>';
  }
  UI.story = function (el) {
    var s = D.story, quiet = daysSince(s.latest.at), prov = s.status === 'provisional';
    quiet = quiet >= QUIET_DAYS ? quiet : 0; came = true;
    var head = '<article class="opened-page">' + tl(s) + '<p class="label soft">' + esc(P.subject(s.sector)) + '</p>' + (prov ? UI.stateWord(t('provisional')) : '') +
      '<h1 class="hl hl--1"' + at('en') + '>' + esc(s.label) + '</h1>' + (prov ? '<p class="body">' + esc(t('provisionalSentence')) + '</p>' : '') +
      (s.outlets === 1 ? UI.stateWord(t('oneSource')) : '') +
      '<section>' + UI.figures(s, LANG, { tag: 'h2', to: ['record.html', '#unfolded', 'who', 'who'] }) + (quiet ? UI.stateWord(t('quiet', { d: quiet })) : '') + '</section>' +
      devBlock(s.latest, quiet ? 'lastDevelopment' : 'latest') + (s.first.id !== s.latest.id ? devBlock(s.first, 'began') : '') +
      '<div class="actions">' + UI.follow(LANG, null, true) + UI.button(t('share'), { icon: 'share', attrs: 'data-share' }) + '</div></article>';
    el.innerHTML = shell('stories', head + timeline(s), D.followingMoved, 'record-page', { back: ['backStories', '#'] }) + UI.whoPanel(s, LANG, 'who-dlg');
    wire(el);
  };

  // ---------- search results: an app page; the field holds the query that was run ----------
  function storyFound(s) {
    var d = daysSince(s.latest_published_at), dev = esc(t('developments', { d: s.developments }));
    return storyRow(s, d >= QUIET_DAYS ? facts([dev]) + UI.stateWord(t('quiet', { d: d })) : facts([dev, esc(t('latest')) + ' ' + timeTag(s.latest_published_at)]), LANG);
  }
  function group(key, title, items) {
    // the count is the head row's far end, outside the heading, so the two are not read as one phrase
    return '<section class="group" data-group="' + key + '" aria-labelledby="g-' + key + '"><div class="group-head"><h2 id="g-' + key + '" class="h-product">' + esc(t(title)) +
      '</h2><p class="group-n" dir="ltr">' + esc(P.count(items.length)) + '</p></div><ul class="rows">' + items.join('') + '</ul></section>';
  }
  function results(S) {
    var chips = [{ label: t('all'), value: '', on: true }, { label: t('navStories'), value: 'stories' }, { label: t('reports'), value: 'reports' }];
    return '<section class="results" aria-labelledby="search-h">' + UI.chips(chips, LANG, 'group') + group('stories', 'storiesRunning', S.stories.map(storyFound)) +
      group('reports', 'reports', S.records.map(function (r) { return UI.row(r, { count: true }); })) + '</section>';
  }
  UI.search = function (el) {
    var st = P.params.state, q = st === 'empty' ? D.searchEmpty.query : D.search.query;
    var body = st === 'empty' ? '<p class="state-msg">' + esc(t('searchEmpty', { q: q })) + '</p>' : st === 'loading' ? UI.loading(LANG, true)
      : st === 'error' ? UI.error(LANG, 'searchError') : results(D.search);
    var main = '<h1 id="search-h" class="sr">' + esc(t('navSearch')) + '</h1><div class="search-head">' + UI.field({ id: 'q', value: q }) + '</div>' + body;
    el.innerHTML = shell('search', main, D.followingMoved, 'search-page', { query: q });
    wire(el);
  };

  // ---------- behaviour: one listener ----------
  // `Link copied` shows only once the copy worked, in the page's one live region. A refused copy says nothing:
  // the library has no sentence for it (contract gap).
  function share() {
    var host = document.querySelector('.toast-host');
    if (!host || !navigator.clipboard) return;
    navigator.clipboard.writeText(location.href).then(function () {
      host.innerHTML = UI.toast(t('linkCopied'));
      setTimeout(function () { host.innerHTML = ''; }, 4000);
    }, function () {});
  }
  function pickChip(b) {
    var group = b.parentNode, v = b.dataset.chip, scope = b.closest('.lang-cell, section') || document, by = b.closest('[data-by]'), key = by ? by.dataset.by : 'subject';
    group.querySelectorAll('.chip').forEach(function (c) {
      c.setAttribute('aria-pressed', String(c === b));
      c.innerHTML = chipInner(c.querySelector('span').textContent, c === b);
    });
    scope.querySelectorAll('[data-' + key + ']').forEach(function (r) { r.hidden = !!v && r.dataset[key] !== v; });
  }
  // The shared element transition (system.md §10): the pressed sheet and its headline carry the names the opened page's
  // sheet and headline carry, so a cross-document view transition moves one into the other. One pair at a time.
  function pressSheet(a) {
    document.querySelectorAll('.sheet, .hl, .opened-page').forEach(function (n) { n.style.viewTransitionName = 'none'; });
    a.closest('.sheet').style.viewTransitionName = 'opened';
    a.parentNode.style.viewTransitionName = 'opened-hl';
  }
  function wire(el) {
    el.addEventListener('click', function (e) {
      var a = e.target.closest('a.sheet-link');
      if (a) { pressSheet(a); return; }
      var b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.open) { document.getElementById(b.dataset.open).showModal(); return; }
      if (b.closest('dialog') && b.closest('.panel-head')) { b.closest('dialog').close(); return; }
      if (b.hasAttribute('data-share')) share();
      else if (b.hasAttribute('data-chip')) pickChip(b);
      else if (b.hasAttribute('data-more')) { var next = b.parentNode.querySelector('.chip[hidden]'); b.closest('.chips').dataset.open = ''; fitChips(b.closest('.chips'), true); if (next) next.focus(); }
      else if (b.hasAttribute('data-reading')) { var open = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', String(open)); document.getElementById(b.getAttribute('aria-controls')).hidden = !open; b.closest('.reading').toggleAttribute('data-open', open); }
      else if (b.hasAttribute('data-clear')) { var i = b.parentNode.querySelector('input'); i.value = ''; b.hidden = true; i.focus(); }
    });
    el.addEventListener('input', function (e) {
      var c = e.target.parentNode && e.target.parentNode.querySelector('[data-clear]');
      if (c) c.hidden = !e.target.value;
    });
  }

  // ---------- faces and the finish ----------
  // Every language whose script the stylesheet loads a face for, by its Unicode script name.
  var SCRIPT_OF = { hi: 'Devanagari', mr: 'Devanagari', kn: 'Kannada', bn: 'Bengali', as: 'Bengali', gu: 'Gujarati', pa: 'Gurmukhi',
    ml: 'Malayalam', or: 'Oriya', ta: 'Tamil', te: 'Telugu', ur: 'Arabic' };
  var SAMPLE = { Latin: P.samples.latin, Devanagari: P.samples.deva, Kannada: P.samples.knda, Arabic: P.samples.arab };
  function serifOf(s) { return s === 'Latin' ? 'Literata' : s === 'Arabic' ? 'Noto Nastaliq Urdu' : 'Noto Serif ' + s; }
  function sansOf(s) { return s === 'Latin' || s === 'Devanagari' ? 'Noto Sans' : s === 'Arabic' ? 'Noto Nastaliq Urdu' : 'Noto Sans ' + s; }
  // A script the library has no sample for is checked with its own letters from the page.
  function sampleOf(s, text) { return SAMPLE[s] || (text.match(new RegExp('\\p{Script=' + s + '}+', 'gu')) || []).slice(0, 3).join(' '); }
  // The faces this page draws, from the languages it holds; the Nastaliq stylesheet is fetched only when there is Urdu text.
  UI.fonts = function (allText) {
    var inText = { Latin: SAMPLE.Latin }, inHead = { Latin: SAMPLE.Latin }, ui = SCRIPT_OF[LANG] || 'Latin';
    inText[ui] = SAMPLE[ui];
    document.querySelectorAll('[lang]').forEach(function (n) {
      var s = SCRIPT_OF[n.getAttribute('lang')], sample = s && (inHead[s] || sampleOf(s, n.textContent));
      if (sample) { inHead[s] = sample; if (allText) inText[s] = sample; }
    });
    var faces = [];
    Object.keys(inHead).forEach(function (s) { faces.push({ family: serifOf(s), weight: 400, sample: inHead[s] }); });
    Object.keys(inText).forEach(function (s) { (s === 'Arabic' ? [400] : [400, 600]).forEach(function (w) { faces.push({ family: sansOf(s), weight: w, sample: inText[s] }); }); });
    if (!inHead.Arabic) return Promise.resolve(faces);
    return new Promise(function (done) {
      var l = document.createElement('link');
      l.rel = 'stylesheet'; l.href = FONT_HOST;
      l.onload = l.onerror = function () { done(faces); };
      setTimeout(function () { done(faces); }, 5000); // a stalled request: P.ready then reports the face missing
      document.head.appendChild(l);
    });
  };
  // A name wider than its cell is never broken or shrunk: the five leave the bar for a wrapped list under the wordmark.
  function isCut(nav) { return [].some.call(nav.querySelectorAll('.dest-name'), function (n) { return n.scrollWidth > n.closest('.dest').clientWidth + 1; }); }
  function toList(nav, mast) { nav.home = nav.home || [nav.parentNode, nav.nextSibling]; nav.classList.add('nav-list'); mast.after(nav); }
  function toBar(nav) { nav.classList.remove('nav-list'); if (nav.home) nav.home[0].insertBefore(nav, nav.home[1]); }
  // Text at 150% of its size or more (the reader's setting, or a page whose sizes were doubled): chip rows wrap, with no control.
  function bigText() {
    return parseFloat(getComputedStyle(document.body).fontSize) >= 1.5 * parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--size-body'));
  }
  // Focus clears the pinned bars and the ring: the scroll padding is each pinned bar's height, plus the ring's width and offset.
  function pins() {
    var h = function (sel) { var n = document.querySelector(sel); return n && n.offsetHeight && /sticky|fixed/.test(getComputedStyle(n).position) && !n.classList.contains('nav-list') ? n.offsetHeight : 0; };
    var ring = 4, top = Math.max(h('#app > .nav-top'), h('.bar-record')), bottom = h('#app > .nav-bottom');
    document.documentElement.style.scrollPaddingBlock = (top + ring) + 'px ' + (bottom + ring) + 'px';
  }
  // The page re-decides on every resize (a text-size change fires one): the bar or the list, the chip rows, the scroll padding.
  function settle() {
    var app = document.getElementById('app');
    app.querySelectorAll('.nav-list').forEach(toBar); // the bar comes back first, then the decision is made again
    document.documentElement.classList.remove('nav-wrapped');
    var bottom = app.querySelector(':scope > .nav-bottom'), rail = app.querySelector(':scope > .nav-rail');
    var shown = [bottom, rail].filter(function (n) { return n && !n.classList.contains('nav-list') && getComputedStyle(n).display !== 'none'; })[0];
    if (shown && isCut(shown)) { toList(bottom || rail, app.querySelector('.page > .mast')); document.documentElement.classList.add('nav-wrapped'); }
    app.querySelectorAll('.frame .nav-bottom, .frame .nav-rail').forEach(function (n) { var m = n.parentNode.querySelector('.mast'); if (m && isCut(n)) toList(n, m); });
    var wrap = bigText() || matchMedia('(max-width: 22.4em)').matches;
    document.documentElement.classList.toggle('chips-wrap', wrap);
    app.querySelectorAll('.chips').forEach(function (c) { if (c.querySelector('[data-more]')) fitChips(c, wrap || 'open' in c.dataset); });
    pins();
  }
  UI.finish = function (missing) {
    settle();
    addEventListener('resize', settle);
    var w = document.getElementById('warn');
    if (missing.length && w) { w.textContent = UI.fontWarning(missing); w.hidden = false; }
  };

  // ---------- the component sheet (README §4, in its order) ----------
  // Captions and titles are the sheet's own notes, in English; every specimen's words come from P.
  function cap(text) { return '<p class="cap"' + at('en') + '>' + esc(text) + '</p>'; }
  function spec(id, title, ref, body) {
    return '<section class="spec" aria-labelledby="' + id + '"><h2 id="' + id + '" class="h-product"' + at('en') + '>' + esc(title) + '</h2>' +
      '<p class="ref"' + at('en') + '>' + esc(ref) + '</p>' + body + '</section>';
  }
  function four(fn, cls) { return '<div class="' + (cls || 'langs') + '">' + LANGS.map(function (L) { return '<div class="lang-cell"' + at(L) + '>' + fn(L) + '</div>'; }).join('') + '</div>'; }
  function headIn(code) { // a real headline as printed in this language
    var all = D.edition.concat(D.chart, [D.stress.urduRecord]);
    for (var i = 0; i < all.length; i++) {
      var h = all[i].outletHeadlines.filter(function (x) { return x.lang === code; })[0];
      if (h) return { item: all[i], h: h };
    }
  }
  function lum(hex) {
    var c = hex.replace('#', '').match(/../g).map(function (x) { x = parseInt(x, 16) / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function ratio(a, b) { var x = lum(a), y = lum(b); return ((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(2); }
  var TOKENS = [['--ground', 'The field', []], ['--sheet', 'A thing you can open', ['--ground']], ['--tint', "A reading's block", ['--sheet', '--ground']],
    ['--ink', 'Text to read', ['--ground', '--sheet', '--tint']], ['--ink-soft', 'Facts line, labels, credits, icons', ['--ground', '--sheet', '--tint']],
    ['--accent', 'Actions: link, main fill, current', ['--ground', '--sheet', '--tint']], ['--on-accent', 'Label on an accent fill', ['--accent']],
    ['--edge', 'Outline of a control not filled', ['--ground', '--sheet', '--tint']], ['--focus', 'The focus ring', ['--ground', '--sheet', '--tint']],
    ['--press', 'Laid over a surface pressed, hovered, busy', []], ['--scrim', 'Behind a panel that blocks the page', []]];
  function palette() {
    var cs = getComputedStyle(document.documentElement), v = function (n) { return cs.getPropertyValue(n).trim(); };
    return '<div class="swatches">' + TOKENS.map(function (k) {
      var figs = k[2].map(function (s) { return 'on ' + s.slice(2) + ' ' + ratio(v(k[0]), v(s)); }).join(' · ');
      return '<div class="swatch"><i style="background:' + esc(v(k[0])) + '"></i><p><b>' + k[0] + '</b> ' + esc(v(k[0])) + '<br>' + k[1] + (figs ? '<br>' + figs : '') + '</p></div>';
    }).join('') + '</div>' + cap('Contrast computed here from the live tokens (WCAG relative luminance). Shadow in light: 0 1px 2px ink at 16%; none in dark.');
  }
  function typeCell(L) {
    var hl = headIn(L), q = D.record.quotes.filter(function (x) { return x.lang === L; })[0] || D.record.quotes[0];
    var h = function (cls, size) { return '<p class="hl ' + cls + '"' + at(hl.h.lang) + '>' + esc(hl.h.title) + '</p>' + cap(size); };
    return tl(hl.item, L) + h('hl--0', '38 · serif 400 · a headline from expanded up') + h('hl--1', '30 · serif 400 · headline; first item') +
      h('hl--2', '24 · serif 400 · other edition items') + h('hl--3', '20 · serif 400 · a row, a development') +
      '<p class="quote-text"' + at(q.lang) + '>' + esc(q.text) + '</p>' + cap('16 · serif 400 · a quote') +
      '<p class="h-product">' + esc(t('editionHead', { date: P.day(D.pulledAt, L) }, L)) + '</p>' + cap('16 · sans 600 · a heading the product writes') +
      '<p class="body">' + esc(t('followPrompt', {}, L)) + '</p>' + cap('16 · sans 400 · body') +
      '<p class="facts-line">' + esc(P.countLine(D.edition[0], L).sentence) + '</p>' + cap('14 · sans 400 · the facts line') +
      '<p class="label">' + esc(t('follow', {}, L)) + '</p>' + cap('14 · sans 600 · a label') +
      '<p class="label label-nav">' + esc(t('navToday', {}, L)) + '</p>' + cap('12 · sans 600 · a navigation name (14 in the Indian scripts, 16 in Urdu)');
  }
  function buttonCell(L) {
    var main = function (cls) { return UI.button(t('tellMe', {}, L), { main: true, cls: cls }); };
    var sec = function (cls) { return UI.button(t('share', {}, L), { icon: 'share', cls: cls }); };
    return '<div class="actions">' + main() + sec() + '</div>' + cap('primary · secondary') +
      '<div class="actions">' + main('is-pressed') + sec('is-pressed') + '</div>' + cap('pressed: --press laid over') +
      '<div class="actions">' + main('is-focus') + sec('is-focus') + '</div>' + cap('focus') +
      '<div class="actions">' + UI.follow(L, 'busy') + UI.follow(L, 'on') + '</div>' + cap('busy: the words change, --press held, aria-busy · then Following') +
      '<div class="actions">' + UI.button(t('shareEdition', {}, L), { icon: 'share', attrs: 'aria-disabled="true"' }) +
      '<p class="facts-line soft">' + esc(t('notReady', {}, L)) + '</p></div>' + cap('unavailable: label 400 in --ink-soft, the reason beside it');
  }
  function rowsCell(L) {
    var ur = D.stress.urduRecord, urH = ur.outletHeadlines.filter(function (x) { return x.lang === 'ur'; })[0];
    var urduRow = Object.assign({}, ur, { lead: urH.outlet, outletHeadlines: [urH], test: true });
    var list = function (rows, o) { return '<ul class="rows">' + rows.map(function (r) { return UI.row(r, Object.assign({ L: L }, o)); }).join('') + '</ul>'; };
    return cap('default') + list([D.chart[5]]) + cap('read') + list([D.chart[6]], { read: true }) + cap('one source') + list([D.chart[0]]) +
      cap('another language, as printed') + list([D.chart[4]]) + cap('an Urdu row among Latin rows') + list([D.chart[7], urduRow, D.chart[9]]);
  }
  function tl(x, L) { return isTest(x) ? UI.testLabel(L) : ''; }
  function widelyCell(L) {
    return tl(D.record, L) + UI.countFacts(D.record, L) + cap('the count sentence and its time') + UI.who(D.record, L) + cap('who reported it: the split in words and counts') +
      tl(D.stress.oneOutletRecord, L) + UI.countFacts(D.stress.oneOutletRecord, L) + UI.stateWord(t('oneSource', {}, L)) + cap('one outlet') +
      '<ul class="figs">' + fig('figLanguages', null, L) + '</ul>' + cap('a figure not counted yet');
  }
  function whoseCell(L) {
    var found = {};
    D.edition.concat(D.chart).forEach(function (it) { var h = P.headline(it, L); found[h.state] = found[h.state] || h; });
    var lead = D.edition[0], langName = new Intl.DisplayNames([L], { type: 'language' }).of(lead.outletHeadlines[0].lang);
    var line = function (h, note) { return h ? UI.whose(h) + cap(note) : '<!-- no real item in this state for this interface language -->'; };
    return '<p class="facts-line soft">' + esc(t('headPrism', { k: D.record.reports.length }, L)) + '</p>' + cap("the product's own (waits for T-018)") +
      line(found.outlet, "the lead outlet's own") + line(found.outletOther, "another outlet's, in the interface language") +
      '<p class="facts-line soft">' + esc(t('headTranslated', { language: langName, outlet: lead.lead }, L)) + '</p>' +
      UI.button(t('seeOriginal', {}, L)) + '<p class="facts-line soft">' + esc(t('stateShown', {}, L)) + '</p>' + cap('translated') +
      line(found.asPrinted, 'as printed');
  }
  function quoteCell(L) {
    var qs = D.record.quotes, pick = function (f) { return qs.filter(f)[0]; };
    var tr = pick(function (q) { return q.lang === 'hi'; });
    return UI.quote(qs[0], L, tl(qs[0], L)) + cap('direct') + UI.quote(pick(function (q) { return q.speech === 'reported'; }), L) + cap('reported: sans, labelled, never a quote') +
      UI.quote(tr, L, '<p class="label">' + esc(t('translated', {}, L)) + '</p>') + UI.button(t('seeOriginal', {}, L)) +
      '<p class="facts-line soft">' + esc(t('stateShown', {}, L)) + '</p>' + cap('translated (no translation exists yet)') +
      UI.quote(pick(function (q) { return q.lang === 'te'; }), L) + cap('a line of five parts');
  }
  function storyRow(s, words, L, shown, before) {
    return '<li class="sheet row"' + edge('en', L) + '>' + (before || '') + '<h3 class="hl hl--3"' + at('en') + '><a class="sheet-link" href="story.html">' + esc(s.label) + '</a></h3>' +
      words + (shown ? '<p class="facts-line soft">' + esc(t('stateShown', {}, L)) + '</p>' : '') + opens(L, 'en') + '</li>';
  }
  function storySheet(s, words, L, shown, before) { return '<ul class="rows">' + storyRow(s, words, L, shown, before) + '</ul>'; }
  // Whole days from a time to the pull (6.5 is 6): spec 06 calls a story quiet at seven.
  var QUIET_DAYS = 7;
  function daysSince(iso) { return Math.floor((Date.parse(D.pulledAt) - Date.parse(iso)) / 864e5); }
  function statusCell(L) {
    var quiet = D.search.stories.slice().sort(function (a, b) { return Date.parse(a.latest_published_at) - Date.parse(b.latest_published_at); })[0];
    var d = daysSince(quiet.latest_published_at);
    return UI.stateWord(t('oneSource', {}, L)) + cap('one source') +
      storySheet(D.stories[1], UI.stateWord(t('provisional', {}, L)) + '<p class="body">' + esc(t('provisionalSentence', {}, L)) + '</p>', L, true) + cap('provisional grouping') +
      storySheet(quiet, '<p class="label">' + esc(t('lastDevelopment', {}, L)) + '</p><p class="facts-line">' + timeTag(quiet.latest_published_at, L) + '</p>' +
        UI.stateWord(t('quiet', { d: d }, L)), L) +
      cap('last development and gone quiet: the search story whose latest development is oldest, with its date; d = ' + d + ', the days since it at the pull');
  }
  function fieldCell(L) {
    var f = function (n, o) { return UI.field(Object.assign({ L: L, id: 'f-' + L + '-' + n }, o)); };
    return f(1) + cap('empty') + f(2, { value: D.search.query }) + cap('filled, with its clear control') + f(3, { focus: true }) + cap('focus') +
      f(4, { value: D.search.query, error: t('searchError', {}, L) }) + cap('error: the outline stays; the message in words, role=alert');
  }
  function frame(cls, html) { return '<div class="frame ' + cls + '">' + html + '</div>'; }
  function navSpec() {
    var count = D.stress.navCount.count;
    return cap('compact · app page: the five') + four(function (L) { return frame('frame--compact', UI.mast() + '<div class="frame-body"></div>' + UI.navBottom('today', L)); }, 'frames') +
      cap('compact · the count on Following (test content: the count comes from DATA.stress)') +
      four(function (L) { return UI.testLabel(L) + frame('frame--compact', UI.mast() + UI.navBottom('today', L, count)); }, 'frames') +
      cap('compact · record page: the way back, named, and Menu') + four(function (L) { return frame('frame--compact', UI.mast() + UI.navRecord('backToday', L)); }, 'frames') +
      cap('compact · Menu open') + four(function (L) { return frame('frame--compact', '<div class="scrim">' + UI.menu('today', L) + '</div>'); }, 'frames') +
      cap('medium · the rail; on a record page the way back above the page') +
      four(function (L) { return frame('frame--medium', '<div class="frame-medium">' + UI.navRail('today', L) + '<div>' + UI.mast() + '<div class="frame-body">' + UI.back('backToday', L) + '</div></div></div>'); }, 'frames frames--medium') +
      cap('expanded and up · top bar, the search field is the Search destination') +
      four(function (L) { return frame('frame--expanded', UI.navTop('today', L) + '<div class="frame-body">' + UI.back('backToday', L) + '</div>'); }, 'frames frames--expanded');
  }
  function focusCell(L) {
    var it = D.chart[5], h = P.headline(it, L);
    return '<ul class="rows"><li class="sheet row is-focus"' + edge(h.lang, L) + '><h3 class="hl hl--3"' + at(h.lang) + '><a class="sheet-link" href="record.html">' + esc(h.text) + '</a></h3>' + opens(L, h.lang) + '</li></ul>' + cap('a sheet') +
      '<p><a class="link is-focus" href="#">' + esc(t('sources', {}, L)) + '</a></p>' + cap('a link') + UI.button(t('follow', {}, L), { cls: 'is-focus' }) + cap('a capsule') +
      '<div class="chips">' + '<button type="button" class="chip is-focus" aria-pressed="false"><span>' + esc(t('all', {}, L)) + '</span></button></div>' + cap('a chip') +
      UI.field({ L: L, id: 'ff-' + L, focus: true }) + cap('the field') + '<div class="lines"><div>' + UI.back('backToday', L).replace('class="back"', 'class="back is-focus"') +
      '</div></div>' + cap('the way back') + frame('frame--compact', '<div class="nav-bottom">' + dest(DESTS[0], 'today', L).replace('class="dest"', 'class="dest is-focus"') + '</div>') + cap('a destination');
  }
  UI.components = function (el) {
    var specs = [
      spec('c1', 'The wordmark', 'README §1 ruling 4; no reference row', '<div class="on-ground">' + UI.wordmark() + '</div>' + cap('Literata 400 · 20 px · ink. No mark.')),
      spec('c2', 'Palette, with contrast', 'system.md §2', palette()),
      spec('c3', 'Type scale', 'system.md §4; samples are real headlines and quotes', four(typeCell)),
      spec('c4', 'Kinds of line', 'README §1 ruling 2', '<div class="lines"><div><a class="link" href="#">' + esc(t('sources')) + '</a>' + cap('1 px underline in accent: a link') +
        '</div><div>' + UI.button(t('share'), { icon: 'share' }) + cap('1 px closed outline in --edge: a control that acts in place') + '</div><div>' +
        UI.button(t('share'), { icon: 'share', cls: 'is-focus' }) + cap('2 px ring, 2 px out: keyboard focus') + '</div></div>' + cap('Counted kinds (a rule or border that divides or marks): none.')),
      spec('c5', 'Button', 'directions.md · Button: Matter, Booking.com, Fabric (iOS); secondary 14.2, G4', four(buttonCell)),
      spec('c6', 'Chip row', 'directions.md · Filter chip row: 10.4, 10.1, A2, F5, 4.2', four(function (L) { return UI.chips(UI.subjectChips(D.chart, L), L) + cap('one line, one selected (outlined, a tick, 600); the whole chips that fit, then {n} more, which opens the row'); })),
      spec('c7', 'Row', 'directions.md · News list row: A1, 1.1, 1.2, 4.1, 8.1, A4', four(rowsCell)),
      spec('c8', 'How widely reported', 'directions.md · How widely reported: 8.1, 8.2, A4, 8.3, 8.4; split C5, 8.3', four(widelyCell)),
      spec('c9', 'The whose-headline line, five states', 'spec 01, headline states; no reference row', four(whoseCell)),
      spec('c10', 'Quote', 'directions.md · Pull quote: Tolan, Particle News, Medium (iOS)', four(quoteCell)),
      spec('c11', 'Status in words', 'directions.md · Long-running story page: story-timeline.md, C1, C2, C3', four(statusCell)),
      spec('c12', "The story header's four figures", 'directions.md · Long-running story page: story-header.md', four(function (L) { return tl(D.story, L) + UI.figures(D.story, L); })),
      spec('c13', 'A professional reading', 'system.md §9; no reference row', '<div class="opened">' + UI.reading(D.recordReading.readings[0], 'rd-1', false, 'h3') + '</div>' +
        cap('present: one tinted block; its name a heading, the chevron opens it in place; who wrote it; its text and points') + '<div class="opened"></div>' + cap('absent: nothing; no heading, no gap, no block')),
      spec('c14', 'Panel: Who reported it, open', 'directions.md · Bottom sheet: 10.2, 8.4, G5, Brainly (follow.md)', four(function (L) { return tl(D.story, L) + frame('frame--panel', '<div class="scrim">' + UI.whoPanel(D.story, L) + '</div>'); })),
      spec('c15', 'Toast', 'directions.md · Toast: D1, D2, D4, 14.4', four(function (L) { return UI.toast(t('linkCopied', {}, L)); })),
      spec('c16', 'Input: the search field', 'directions.md · Text input: Tabby, Whatnot, Roku (iOS); 4.1, F1, F2', four(fieldCell)),
      spec('c17', 'Navigation', 'directions.md · Primary navigation: L1, L2, 14.4; desktop L3, L4, L5/L6', navSpec()),
      spec('c18', 'Loading, empty, error', 'directions.md · Finite daily edition: edition.md', four(function (L) { return UI.loading(L) + cap('loading') + UI.empty(L) + cap('empty') + UI.error(L) + cap('error'); })),
      spec('c19', 'The focus ring on each kind of control', 'README §1 ruling 2; accessibility constraint 7', four(focusCell))
    ];
    el.innerHTML = '<a class="skip" href="#main">' + esc(t('skip')) + '</a><div class="page sheetpage"><main id="main" class="main"><h1 class="h-product"' + at('en') + '>' +
      'Direction B, Surface: the component sheet</h1>' + specs.join('') + '</main>' + UI.footer() + UI.footline() + '<p id="warn" class="warn" role="status" hidden></p></div>';
    wire(el);
  };

  root.UI = UI;
})(window);
