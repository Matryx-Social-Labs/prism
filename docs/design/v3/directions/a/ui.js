// window.UI — Direction A · Space: one small function per piece of markup, then UI.today and UI.components.
// Every sentence comes from window.P; every icon from window.ICONS. Classic script, no dependency.
(function () {
  'use strict';
  var t = P.t;
  var UI = {};
  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }
  // lang and dir on text whose language is not the page's
  function la(code) { return code && code !== P.params.lang ? ' lang="' + esc(code) + '" dir="' + P.dirOf(code) + '"' : ''; }
  // A row or quote whose text runs the other way from the page takes that text's edge, so its lines share one edge
  function edge(code) { return code && P.dirOf(code) !== P.dirOf(P.params.lang) ? ' dir="' + P.dirOf(code) + '" data-edge' : ''; }
  // Its lines in the page's language, at any depth, keep the page's direction (from the nearest element that sets
  // it: the page, or a sheet's cell) for the order of their parts, and sit at that edge
  function edges(root) {
    root.querySelectorAll('[data-edge] :is(.facts, .state, .label, .pos):not([dir])').forEach(function (el) {
      el.dir = el.closest('[dir]:not([data-edge])').dir;
      el.classList.add('to-edge');
    });
  }
  // A count sentence with its figures heavier (digits not part of a time)
  function figs(s) { return esc(s).replace(/(^|[^\d:])(\d[\d,]*)(?![\d:])/g, '$1<b class="fig" dir="ltr">$2</b>'); }
  function icon(name, cls) {
    return '<svg class="i ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + ICONS[name] + '</svg>';
  }
  var uid = 0;
  function id(p) { uid += 1; return p + uid; }
  // A link or a photograph's src from the data is http(s), or it is '#'
  function url(u) { return /^https?:/i.test(u || '') ? esc(u) : '#'; }
  // Parts of one line: each is unbroken where the width allows and carries its ` · ` before it; the line box
  // clips its start edge by the separator's width, so a ` · ` is seen only between two parts that share a line.
  // Each part is isolated, so a Latin name inside Urdu keeps the parts in reading order.
  function dots(parts) {
    return '<span class="dots"><span class="dl">' + parts.map(function (p) { return '<span class="dp"><bdi>' + p + '</bdi></span>'; }).join('') +
      '</span></span>';
  }
  function dotted(html) { return dots(html.split(' · ')); } // a sentence from P.t that carries its own ` · `

  // ---- Small pieces ----
  UI.wordmark = function (style) { // at the page's starting edge; the Latin address isolated
    return '<p class="wordmark"' + (style ? ' style="' + style + '"' : '') + '><bdi' + la('en') + '>' + esc(P.brand.address) + '</bdi></p>';
  };
  UI.button = function (label, o) { // o: {main, icon, busy, disabled, attrs, cls}
    o = o || {};
    return '<button type="button" class="btn' + (o.main ? ' btn--main' : '') + (o.cls ? ' ' + o.cls : '') + '"' +
      (o.busy ? ' aria-busy="true"' : '') + (o.disabled ? ' aria-disabled="true"' : '') + (o.attrs || '') + '>' +
      (o.icon ? icon(o.icon) : '') + '<span>' + esc(label) + '</span></button>';
  };
  UI.state = function (text, attrs) { return '<p class="state"' + (attrs || '') + '>' + esc(text) + '</p>'; };
  UI.readMark = function () { return '<span class="read">' + icon('check', 'i--text') + esc(t('read')) + '</span>'; };
  // Test content: marked by the library, or drawn straight from DATA.stress
  function fromStress(x) { var S = P.data().stress; return Object.keys(S).some(function (k) { return S[k] === x; }); }
  UI.test = function (it, h) { return it.test || (h && h.test) || fromStress(it) ? UI.state(t('testContent')) : ''; };
  UI.whose = function (h) { return '<p class="facts">' + esc(h.line) + '</p>'; };
  // The count sentence, then `Latest` and its time. o: {href, head}: the line ends in the arrow and opens the event's
  // page, named by its headline (id `head`) and then the line itself (an edition item)
  UI.countFacts = function (it, at, o) {
    var s = P.countLine(it).sentence, last = at ? t('latest') + ' ' + P.time(at) : '', lid = o ? id('il') : '';
    var line = dots([o && !last ? arrowed(s, figs) : figs(s)].concat(last ? [o ? arrowed(last) : esc(last)] : []));
    return '<p class="facts">' + (o ? '<a class="open" id="' + lid + '" href="' + o.href + '" aria-labelledby="' + o.head + ' ' + lid + '">' + line + '</a>' : line) + '</p>';
  };
  // Text that opens: the arrow rides on the last word's line. fmt: how each part is escaped; tail: HTML after the
  // last word, before the arrow (a report's [n])
  function arrowed(text, fmt, tail) {
    var cut = text.lastIndexOf(' ') + 1;
    fmt = fmt || esc;
    return fmt(text.slice(0, cut)) + '<span class="nw">' + fmt(text.slice(cut)) + (tail || '') + icon('back', 'i--text arrow') + '</span>';
  }
  // A last word wider than its line (200% text) is let go, so it breaks rather than push the page sideways
  function freeWords(root) {
    root.querySelectorAll('.nw').forEach(function (n) {
      n.classList.remove('nw--free');
      var box = n.closest('h1, h2, h3, .figure');
      if (box && n.offsetWidth > box.clientWidth) n.classList.add('nw--free');
    });
  }
  UI.headLink = function (h, tag, cls, href, tail) { // tail: HTML after the headline's last word (a report's [n])
    // A headline that runs the other way: the arrow leaves the text and sits where the page's lines end (README §4)
    var cross = P.dirOf(h.lang) !== P.dirOf(P.params.lang);
    return '<' + tag + ' class="' + cls + '"' + la(h.lang) + '><a class="open' + (cross ? ' open--cross' : '') + '" href="' + (href || '#') + '">' +
      (cross ? '<span>' + esc(h.text) + (tail || '') + '</span>' + icon('back', 'i--text arrow') : arrowed(h.text, esc, tail)) + '</a></' + tag + '>';
  };
  UI.photo = function (ph) {
    return '<figure class="photo"><img src="' + url(ph.url) + '" alt="" width="1200" height="800" onerror="this.parentNode.remove()">' +
      '<figcaption class="facts">' + esc(t('photoCredit', { outlet: ph.creditOutlet })) + '</figcaption></figure>';
  };

  // speaker · role, wrapping above; then language (when not the interface's) · outlet · time, kept together as the
  // line's last part. The language name is in its own language
  UI.quoteLine = function (q) {
    var other = q.lang !== P.params.lang ? P.langName(q.lang) : null, parts = P.quoteLine(q).map(function (p) {
      return p === other ? '<span' + la(q.lang) + '>' + esc(p) + '</span>' : esc(p);
    }), who = [q.speaker, q.role].filter(Boolean).length;
    // the tail on a line of its own; outlet · time are one part, in the page's order, and never break apart. The
    // language stays on their line where it fits; where the three are wider than the line, it is the one that moves
    // (a name wider than the line breaks inside itself, never before its time)
    var tail = parts.slice(who), n = q.publishedAt ? 2 : 1, ot = '<span dir="' + P.dirOf(P.params.lang) + '">' + tail.slice(-n).map(function (p, i) {
      return '<bdi>' + (i ? p.replace(/ /g, '&nbsp;') : p) + '</bdi>';
    }).join('&nbsp;·&nbsp;') + '</span>';
    return '<p class="facts">' + (who ? dots(parts.slice(0, who)) : '') + dots(tail.slice(0, -n).concat([ot])) + '</p>';
  };
  UI.quote = function (q, label) { // direct speech; label: an optional label above it (Translated)
    return '<figure class="quote"' + edge(q.lang) + '>' + (label ? '<p class="label">' + esc(label) + '</p>' : '') +
      '<blockquote' + la(q.lang) + '><q>' + esc(q.text) + '</q></blockquote>' + UI.quoteLine(q) + '</figure>';
  };
  UI.reported = function (q) { // reported speech: its label, body text, no marks, at the column's edge
    return '<div class="quote quote--said"' + edge(q.lang) + '><p class="label">' + esc(t('reportedSpeech')) + '</p><p class="said"' + la(q.lang) + '>' +
      esc(q.text) + '</p>' + UI.quoteLine(q) + '</div>';
  };
  UI.partOf = function (s) { // two lines from the top: Part of the story, then its count; Follow centred on them
    return '<div class="part"><p class="facts"><span>' + esc(t('partOf')) + ' <a href="story.html"' + la('en') + '>' + esc(s.label) + '</a></span>' +
      '<span>' + figs(t('developments', { d: s.developments })) + '</span></p>' + UI.button(t('follow')) + '</div>';
  };

  // ---- Edition item and row ----
  UI.item = function (it, pos, o) { // o: {photo, read}
    o = o || {};
    var h = P.headline(it), hid = id('ih');
    // the outlet's headline does not open: the count sentence does, so the tap is not taken for that outlet's article
    return '<li class="item' + (pos === 1 ? ' item--lead' : '') + '"' + edge(h.lang) + '><p class="pos"><span>' + P.count(pos) + '</span>' + (o.read ? UI.readMark() : '') + '</p>' +
      UI.test(it, h) + '<h2 class="item-h' + (pos === 1 ? ' item-h--lead' : '') + '" id="' + hid + '"' + la(h.lang) + '>' + esc(h.text) + '</h2>' + UI.whose(h) +
      UI.countFacts(it, it.latestPublishedAt, { href: 'record.html', head: hid }) + (o.photo && it.photo ? UI.photo(it.photo) : '') +
      (it.quote ? UI.quote(it.quote) : '') + (it.story ? UI.partOf(it.story) : '') + '</li>';
  };
  UI.row = function (it, o) { // o: {read, count}; count: the count line opens, as on an edition item (a search result)
    o = o || {};
    var h = P.headline(it), hid = o.count ? id('ih') : '';
    return '<li class="row" data-subject="' + esc(it.subject.split('.')[0]) + '"' + edge(h.lang) + '>' + UI.test(it, h) +
      (o.count ? '<h3 class="row-h" id="' + hid + '"' + la(h.lang) + '>' + esc(h.text) + '</h3>' : UI.headLink(h, 'h3', 'row-h', 'record.html')) +
      UI.countFacts(it, it.latestPublishedAt, o.count ? { href: 'record.html', head: hid } : null) + (it.outlets === 1 ? UI.state(t('oneSource')) : '') +
      (o.read ? '<p>' + UI.readMark() + '</p>' : '') + '</li>';
  };

  // ---- Chips: All, then the subjects the rows have, most rows first ----
  UI.subjects = function (rows) {
    var n = {};
    rows.forEach(function (r) { var k = r.subject.split('.')[0]; n[k] = (n[k] || 0) + 1; });
    return Object.keys(n).sort(function (a, b) { return n[b] - n[a]; });
  };
  function chip(code, sel, name) {
    return '<button type="button" class="chip" data-subject="' + esc(code) + '" aria-pressed="' + (code === sel) + '">' +
      icon('check', 'i--text') + esc(code === 'all' ? t('all') : (name || P.subject)(code)) + '</button>';
  }
  // name: a chip's label from its code (default: the subject's name)
  UI.chips = function (codes, sel, name) { // `{n} more` follows the last whole chip when the row holds more than its line
    return '<div class="chips" role="group" aria-label="' + esc(t('filter')) + '">' +
      ['all'].concat(codes).map(function (c) { return chip(c, sel || 'all', name); }).join('') +
      '<button type="button" class="chip chip-more" hidden></button></div>';
  };

  // ---- Navigation (spec 05, system.md §8) ----
  var DEST = [['today', 'navToday', 'today.html'], ['stories', 'navStories', '#'], ['search', 'navSearch', 'search.html'],
    ['following', 'navFollowing', '#'], ['you', 'navYou', '#']];
  function dest(d, o) {
    var cur = d[0] === o.current, moved = d[0] === 'following' ? P.data().followingMoved : 0;
    var c = moved ? P.navCount(moved) : null;
    return '<li><a class="dest' + (cur ? ' is-current' : '') + (o.focus === d[0] ? ' is-focus' : '') + '" href="' + d[2] + '"' +
      (cur ? ' aria-current="' + (o.kind === 'app' ? 'page' : 'true') + '"' : '') + (c ? ' aria-label="' + esc(c.name) + '"' : '') +
      '><span class="dest-i">' + icon(d[0]) + (c ? '<span class="dest-n" aria-hidden="true">' + esc(c.visible) + '</span>' : '') +
      '</span><span class="dest-name">' + esc(t(d[1])) + '</span></a></li>';
  }
  UI.dests = function (o) { return '<ul class="dests">' + DEST.map(function (d) { return dest(d, o); }).join('') + '</ul>'; };
  UI.nav = function (o) { // o: {kind: 'app'|'record', current, focus}
    return '<nav class="nav" aria-label="' + esc(t('navLabel')) + '"><div class="nav-mark">' + UI.wordmark() + '</div>' + UI.dests(o) + '</nav>';
  };
  UI.back = function (key, cls) {
    return '<a class="back ' + (cls || '') + '" href="' + (key === 'backToday' ? 'today.html' : '#') + '">' + icon('back', 'i--text') + '<span>' + esc(t(key)) + '</span></a>';
  };
  UI.panel = function (pid, title, body, o) { // o: {static}: drawn open on the component sheet
    o = o || {};
    var hid = id('ph');
    return '<dialog class="panel' + (o.static ? ' panel--static' : '') + '"' + (pid ? ' id="' + pid + '"' : '') + ' aria-labelledby="' + hid + '"' +
      (o.static ? ' open' : '') + '><div class="panel-head"><h2 class="page-h" id="' + hid + '">' + esc(title) + '</h2>' +
      UI.button(t('close'), { icon: 'close', attrs: ' data-close' }) + '</div>' +
      // the list scrolls, not the dialog, and takes the keyboard, so Tab never lands on the dialog itself
      '<div class="panel-body" tabindex="0" role="region" aria-labelledby="' + hid + '">' + body + '</div></dialog>';
  };
  UI.menuPanel = function (o, st) { return UI.panel(st ? null : 'menu', t('menu'), UI.dests(o), { static: st }); };
  UI.topbar = function (o) {
    return '<div class="topbar">' + UI.back(o.back) + UI.button(t('menu'), { icon: 'menu', attrs: ' data-open="menu"' }) + '</div>';
  };

  // ---- Footer, the foot line, the font warning ----
  var FOOT = ['help', 'grievance', 'corrections', 'sources', 'privacy', 'terms'];
  UI.footLine = function () {
    var at = P.data().pulledAt;
    return '<p class="facts">' + esc(t('footLine', { when: P.day(at) + '\u00a0' + P.time(at) })) + '</p>';
  };
  UI.footer = function () {
    return '<footer class="foot col"><ul class="foot-links">' + FOOT.map(function (k) { return '<li><a href="#">' + esc(t(k)) + '</a></li>'; }).join('') +
      '</ul>' + UI.footLine() + '<div class="font-warn"></div></footer>';
  };
  UI.fontWarning = function (missing) {
    var fams = missing.map(function (f) { return f.family + ' ' + f.weight; }).filter(function (f, i, a) { return a.indexOf(f) === i; });
    return fams.length ? UI.state(t('fontWarning', { families: fams.join(', ') }), ' role="alert"') : '';
  };

  // ---- Loading, empty, error ----
  // n blocks the shape of an edition item, or with rows: of a row (two headline lines, one facts line)
  UI.loading = function (n, rows) {
    var one = rows ? '<span><i class="ph ph-row" style="width:92%"></i><i class="ph ph-row" style="width:60%"></i><i class="ph" style="width:48%"></i></span>'
      : '<span><i class="ph" style="width:2em;height:2em"></i><i class="ph" style="width:92%;height:2em"></i><i class="ph" style="width:70%;height:2em"></i>' +
      '<i class="ph" style="width:48%"></i><i class="ph" style="width:80%"></i></span>';
    return '<div class="loading' + (rows ? ' loading--rows' : '') + '" role="status"><span class="vh">' + esc(t('loading')) + '</span>' + new Array(n + 1).join(one) + '</div>';
  };
  UI.empty = function (key, vars) { return '<p class="body msg">' + esc(t(key, vars)) + '</p>'; };
  UI.error = function (key) { return '<div class="msg" role="alert">' + UI.state(t(key)) + UI.button(t('tryAgain')) + '</div>'; };

  // ---- The page frame ----
  UI.page = function (o) { // o: {kind, current, back, main}
    return '<div class="shell shell--' + o.kind + '"><a class="skip" href="#main">' + esc(t('skip')) + '</a>' +
      '<header class="mast">' + UI.wordmark() + '</header>' + (o.kind === 'record' ? UI.topbar(o) + UI.menuPanel(o) : '') +
      UI.nav(o) + '<main id="main" class="col" tabindex="-1">' + (o.back ? UI.back(o.back, 'back-col') : '') + o.main + '</main>' +
      UI.footer() + '</div><p class="toast' + (o.kind === 'app' ? ' toast--app' : '') + '" role="status" aria-live="polite"></p>';
  };

  // ---- Today (spec 01, README §4) ----
  function editionHead(D, state) {
    var n = D.edition.length;
    return '<div class="edhead"><h1 class="page-h">' + esc(t('editionHead', { date: P.day(D.pulledAt) })) + '</h1>' +
      (state === 'loading' ? '<i class="ph" style="width:40%" aria-hidden="true"></i>' : state ? '' :
        '<p class="facts">' + dotted(figs(t('editionLine', { n: n, time: P.time(D.pulledAt) }))) + '</p>') + '</div>';
  }
  function endBlock(D) {
    var n = D.edition.length;
    return '<section class="end" aria-labelledby="end-h"><h2 class="page-h" id="end-h">' + esc(t('upToDate')) + '</h2>' +
      '<p class="facts">' + dotted(figs(t('endCount', { n: n, time: P.time(D.pulledAt) }))) + '</p>' +
      '<p class="body">' + esc(t('followPrompt')) + '</p><div class="btn-row">' + UI.button(t('tellMe'), { main: true }) +
      UI.button(t('shareEdition'), { icon: 'share', attrs: ' data-share' }) + '</div></section>';
  }
  function edition(D) {
    return '<ol class="items" aria-label="' + esc(t('listName', { n: D.edition.length })) + '">' +
      D.edition.map(function (it, i) { return UI.item(it, i + 1, { photo: P.params.photo && i === 0 }); }).join('') + '</ol>' + endBlock(D);
  }
  // A section under its label. head: escaped HTML; attrs: on the section (lang, data-group)
  // note: a facts line that stands 4 px under the heading, before the body (who wrote it)
  function sec(hid, head, body, attrs, note) {
    var h = '<h2 class="page-h" id="' + hid + '">' + head + '</h2>';
    return '<section class="sec"' + (attrs || '') + ' aria-labelledby="' + hid + '">' +
      (note ? '<div class="rec-head">' + h + '<p class="facts">' + note + '</p></div>' : h) + body + '</section>';
  }
  function chart(D) {
    return sec('all-h', esc(t('everythingToday')),
      UI.chips(UI.subjects(D.chart), 'all') + '<ul class="rows">' + D.chart.map(function (r) { return UI.row(r); }).join('') + '</ul>');
  }
  UI.today = function (root) {
    var D = P.data(), s = P.params.state;
    var body = s === 'loading' ? UI.loading(5) : s === 'error' ? UI.error('editionError') + chart(D) :
      s === 'empty' ? UI.empty('noEdition') + chart(D) : edition(D) + chart(D);
    root.innerHTML = UI.page({ kind: 'app', current: 'today', main: editionHead(D, s) + body });
    UI.wire(root);
  };

  // ---- Behaviour: panels, chips, share, the five's fit ----
  function select(scope, code) { // scope: the chip's own specimen on the sheet, the section on Today, the results on Search
    scope.querySelectorAll('.chip[data-subject]').forEach(function (c) { c.setAttribute('aria-pressed', c.dataset.subject === code); });
    var groups = scope.querySelectorAll('[data-group]'); // Search: a chip shows its group alone
    groups.forEach(function (g) { g.hidden = code !== 'all' && g.dataset.group !== code; });
    if (!groups.length) scope.querySelectorAll('.row[data-subject]').forEach(function (r) { r.hidden = code !== 'all' && r.dataset.subject !== code; });
  }
  function open(pid) { var p = document.getElementById(pid); if (p) p.showModal(); }
  function toast(root, text) {
    var el = root.querySelector('.toast');
    el.innerHTML = icon('check', 'i--text') + esc(text);
    el.classList.add('is-on');
    clearTimeout(el.timer);
    el.timer = setTimeout(function () { el.classList.remove('is-on'); }, 3000);
  }
  function onClick(root, e) {
    var el = e.target.closest('[data-open],[data-close],[data-subject].chip,.chip-more,[data-share],[data-clear]');
    if (!el) return;
    if (el.hasAttribute('data-open')) open(el.dataset.open);
    else if (el.hasAttribute('data-clear')) { var q = el.parentNode.querySelector('input'); q.value = ''; q.focus(); }
    else if (el.classList.contains('chip-more')) openChips(el.parentNode);
    else if (el.hasAttribute('data-close')) el.closest('dialog').close();
    else if (el.hasAttribute('data-share')) {
      // ponytail: says `Link copied` only when the copy worked; no system share sheet on a static page
      if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(function () { toast(root, t('linkCopied')); }, function () {});
    } else select(el.closest('.cell, section'), el.dataset.subject);
  }
  // A name wider than its target leaves the bar: the five become a wrapped list in the flow (README ruling 5)
  // and so does the wordmark when the sidebar cannot hold it on one line
  UI.fitNav = function (shell) {
    shell.classList.remove('is-list');
    var over = [].some.call(shell.querySelectorAll(':scope > .nav :is(.dest-name, .wordmark)'), function (n) { return n.scrollWidth > n.clientWidth + 1; });
    shell.classList.toggle('is-list', over || (!shell.closest('.frame') && innerHeight < 480));
    if (!shell.closest('.frame')) scrollPad(shell);
  };
  // Focus is never under a pinned bar: the page's scroll padding is the bar and the ring
  function scrollPad(shell) {
    var ring = 2 * (parseFloat(getComputedStyle(shell).getPropertyValue('--ring')) + parseFloat(getComputedStyle(shell).getPropertyValue('--ring-offset')));
    var pinned = function (el) { return el && el.offsetHeight && getComputedStyle(el).position === 'sticky' && el.offsetWidth === shell.offsetWidth ? el.offsetHeight + ring : 0; };
    var s = document.documentElement.style;
    s.scrollPaddingBlockStart = pinned(shell.querySelector(':scope > .topbar')) + 'px';
    s.scrollPaddingBlockEnd = pinned(shell.querySelector(':scope > .nav')) + 'px';
  }
  // The whole chips that fit on one line, then `{n} more`. Opened, or at 200% text, or under 360 px: every chip, wrapped
  function openChips(row) {
    var first = row.querySelector('.chip[data-subject][hidden]');
    row.setAttribute('data-wrap', '');
    UI.fitChips(row);
    if (first) first.focus();
  }
  UI.fitChips = function (row) {
    var chips = [].slice.call(row.querySelectorAll('.chip[data-subject]')), more = row.lastChild;
    chips.forEach(function (c) { c.hidden = false; });
    more.hidden = true;
    // ponytail: 200% text is read as a chip's text above the facts size of 16; a real text-scale signal would replace it
    var big = parseFloat(getComputedStyle(chips[0]).fontSize) > 16;
    if (row.hasAttribute('data-wrap') || big || (row.closest('.app') || row).clientWidth < 360) return;
    var line = chips[0].offsetTop + chips[0].offsetHeight - 1, over = function (el) { return el.offsetTop > line; };
    if (!chips.some(over)) return;
    more.hidden = false;
    var n = chips.length; // chips[n] and after are held; everything before `more` in the flow is on its line
    do { n -= 1; chips[n].hidden = true; more.textContent = t('more', { n: chips.length - n }, row.closest('[lang]').lang); } while (n > 1 && over(more));
  };
  UI.fit = function (root) {
    root.querySelectorAll('.frame').forEach(function (f) { // the sheet's frames shrink to the width they have
      var cw = f.closest('.frames').clientWidth, per = cw < 700 ? 1 : +f.dataset.per;
      f.style.zoom = Math.min(1, (cw - (per - 1) * 24) / per / parseFloat(f.style.getPropertyValue('--w')));
    });
    root.querySelectorAll('.shell').forEach(UI.fitNav);
    root.querySelectorAll('.chips').forEach(UI.fitChips);
    freeWords(root);
    scaleCaptions(root);
  };
  UI.wire = function (root) {
    edges(root);
    root.addEventListener('click', function (e) { onClick(root, e); });
    new ResizeObserver(function () { UI.fit(root); }).observe(root);
  };

  // ---- Faces for P.ready: every script drawn on the page ----
  var SCRIPTS = [['latin', /[A-Za-z]/, 'Noto Sans'], ['deva', /[ऀ-ॿ]/, 'Noto Sans'], ['knda', /[ಀ-೿]/, 'Noto Sans Kannada'],
    ['arab', /[؀-ۿ]/, 'Noto Nastaliq Urdu'], [null, /[ঀ-৿]+/, 'Noto Sans Bengali'], [null, /[઀-૿]+/, 'Noto Sans Gujarati'],
    [null, /[਀-੿]+/, 'Noto Sans Gurmukhi'], [null, /[ഀ-ൿ]+/, 'Noto Sans Malayalam'], [null, /[଀-୿]+/, 'Noto Sans Oriya'],
    [null, /[஀-௿]+/, 'Noto Sans Tamil'], [null, /[ఀ-౿]+/, 'Noto Sans Telugu']];
  UI.faces = function () {
    var text = document.body.textContent, out = [];
    SCRIPTS.forEach(function (s) {
      var m = text.match(s[1]);
      if (!m) return;
      // A script P.samples does not cover is checked against its own first run of text on the page
      [400, 700].forEach(function (w) { out.push({ family: s[2], weight: w, sample: s[0] ? P.samples[s[0]] : m[0] }); });
    });
    return out;
  };
  // =================== The component sheet (README §4, in its order) ===================
  // The sheet's own annotations (component names, references, state names) are English documentation, not interface.
  var LANGS = ['en', 'hi', 'kn', 'ur'];
  function note(s, b) { return '<p class="note"' + la('en') + '>' + (b ? '<b>' + esc(s) + '</b>' : esc(s)) + '</p>'; }
  function spec(title, ref, body) {
    return '<section class="spec"><h2' + la('en') + '>' + esc(title) + '</h2>' + note('Learns from: ' + ref) + body + '</section>';
  }
  // Each item in Latin, Devanagari, Kannada and Urdu. ponytail: sets P.params.lang for the call and restores it,
  // since P.t reads the interface language from there; a lang argument on every piece would be the upgrade.
  function inLangs(fn, wrap) {
    var page = P.params.lang;
    try {
      return '<div class="' + (wrap || 'strip') + '">' + LANGS.map(function (l) {
        P.params.lang = l;
        return '<div class="cell" lang="' + l + '" dir="' + P.dirOf(l) + '">' + fn(l) + '</div>';
      }).join('') + '</div>';
    } finally { P.params.lang = page; }
  }
  function labelled(name, html) { return note(name, true) + html; }
  function stateShown() { return UI.state(t('stateShown')); }

  function palette() {
    var tok = ['ground', 'over', 'tone', 'ink', 'ink-2', 'edge', 'scrim'];
    return '<div class="swatches">' + tok.map(function (k) {
      return '<div class="swatch" data-token="' + k + '"><i style="--c:var(--' + k + ')"></i>' + note('--' + k, true) + '<p class="note"' + la('en') + '></p></div>';
    }).join('') + '</div>';
  }
  function lum(hex) {
    var c = hex.trim().replace('#', '').match(/../g).map(function (x) {
      var v = parseInt(x, 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function ratio(a, b) { var x = lum(a), y = lum(b); return ((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(2); }
  // The contrast figures are computed from the tokens as the page draws them, in the theme shown
  function fillPalette(root) {
    var cs = getComputedStyle(document.documentElement), v = function (k) { return cs.getPropertyValue('--' + k).trim(); };
    var against = { ink: ['ground', 'over', 'tone'], 'ink-2': ['ground', 'over', 'tone'], edge: ['ground', 'over', 'tone'], ground: ['ink'], over: ['ground'], tone: ['ground'] };
    root.querySelectorAll('.swatch').forEach(function (s) {
      var k = s.dataset.token, out = v(k);
      if (against[k]) out += ' · ' + against[k].map(function (b) { return ratio(v(k), v(b)) + ':1 on --' + b; }).join(' · ');
      s.lastChild.textContent = out;
    });
  }
  var SAMPLE = [['en', 'latin'], ['hi', 'deva'], ['kn', 'knda'], ['ur', 'arab']];
  // [role, class, the class of what it sits in]. The figures under each sample are read from the drawn page.
  var ROLES = [['Headline: a record\'s, a story\'s name', 'head'], ['An edition\'s first item', 'item-h item-h--lead'],
    ['An edition item', 'item-h'], ['Position, first item', 'pos', 'item--lead'], ['Position, other items', 'pos'],
    ['A page\'s own heading', 'page-h'], ['Row headline, button', 'row-h'], ['Body', 'body'], ['Facts line', 'facts'], ['Label', 'label']];
  function typeScale(D) {
    return '<div class="scale">' + ROLES.map(function (r) {
      return '<div>' + note(r[0], true) + SAMPLE.map(function (s) {
        var text = r[1] === 'pos' ? P.count(1) : P.samples[s[1]];
        return '<div class="' + (r[2] || '') + '" lang="' + s[0] + '" dir="' + P.dirOf(s[0]) + '"><p class="' + r[1] + '" data-scale>' + esc(text) +
          '</p><p class="note" lang="en" dir="ltr"></p></div>';
      }).join('') + '</div>';
    }).join('') + '<div>' + note('Figure in the story header, tabular', true) +
      '<div><p class="figure"><b class="big" data-scale>' + esc(P.count(D.storyBig.developments)) + '</b></p><p class="note"' + la('en') + '></p></div></div></div>';
  }
  function scaleCaptions(root) { // size / weight / line height, as drawn at this width
    root.querySelectorAll('[data-scale]').forEach(function (el) {
      var cs = getComputedStyle(el), fs = parseFloat(cs.fontSize);
      el.closest('div').querySelector('.note').textContent = fs + ' / ' + cs.fontWeight + ' / ' + (parseFloat(cs.lineHeight) / fs).toFixed(2);
    });
  }
  function lines() {
    return labelled('Solid 3 px, ink · counted · this is the current one', '<p class="tabs"><span class="tab">' + esc(t('navToday')) + '</span></p>') +
      labelled('Underline 1 px · not counted · this text can be tapped', '<p><a href="#">' + esc(t('seeOriginal')) + '</a></p>') +
      labelled('A control\'s outline 1 px, edge · not counted · this is a control', '<p>' + UI.button(t('share'), { icon: 'share' }) + '</p>') +
      labelled('Focus ring 2 px, ink, 2 px clear · not counted · the keyboard is here', '<p>' + UI.button(t('share'), { icon: 'share', cls: 'is-focus' }) + '</p>');
  }
  function buttons() {
    var why = id('why');
    return labelled('Primary', '<p>' + UI.button(t('follow'), { main: true }) + '</p>') +
      labelled('Secondary', '<p>' + UI.button(t('share'), { icon: 'share' }) + '</p>') +
      labelled('Pressed', '<p class="btn-row">' + UI.button(t('follow'), { main: true, cls: 'is-pressed' }) + UI.button(t('share'), { icon: 'share', cls: 'is-pressed' }) + '</p>') +
      labelled('Focus', '<p class="btn-row">' + UI.button(t('follow'), { main: true, cls: 'is-focus' }) + UI.button(t('share'), { icon: 'share', cls: 'is-focus' }) + '</p>') +
      labelled('Busy', '<p>' + UI.button(t('followBusy'), { busy: true }) + '</p>') +
      labelled('Unavailable, with its reason', '<p class="btn-row">' + UI.button(t('shareEdition'), { icon: 'share', disabled: true, attrs: ' aria-describedby="' + why + '"' }) +
        '<span class="facts" id="' + why + '">' + esc(t('notReady')) + '</span></p>');
  }
  function chipRow() { var s = UI.subjects(P.data().chart); return UI.chips(s, s[0]); }
  function urduRow(D) {
    var r = D.stress.urduRecord, h = r.outletHeadlines.filter(function (x) { return x.lang === 'ur'; })[0];
    return Object.assign({}, r, { lead: h.outlet, outletHeadlines: [h], test: true });
  }
  function find(pool, state) { return pool.filter(function (it) { return P.headline(it).state === state; })[0]; }
  function list(rows) { return '<ul class="rows">' + rows.join('') + '</ul>'; }
  function rows() {
    var D = P.data(), one = D.stress.oneOutletRecord, pool = D.edition.concat(D.chart).filter(function (r) { return r.id !== one.id; });
    var printed = find(pool, 'asPrinted');
    return labelled('Default', list([UI.row(D.chart[5])])) + labelled('Read', list([UI.row(D.chart[6], { read: true })])) +
      labelled('One source', list([UI.row(one)])) +
      labelled('Another language, as printed', printed ? list([UI.row(printed)]) : '<!-- no item in this state for this interface language -->') +
      labelled('An Urdu row among Latin rows', list([UI.row(D.chart[7]), UI.row(urduRow(D)), UI.row(D.chart[8])]));
  }
  function notCounted(labelKey) { // the figure's place holds the dash, the label is kept and is not a link
    return '<p class="figure"><b class="big nc">' + esc(P.dash) + '</b><span class="facts">' + esc(t(labelKey, { n: 2 })) + '</span></p>' +
      '<p class="facts">' + esc(t('notCounted')) + '</p>';
  }
  function split(s) {
    return s ? '<p class="facts">' + dots(Object.keys(s).map(function (k) { return figs(t('kind_' + k) + ' ' + P.count(s[k])); })) + '</p>'
      : '<p class="facts">' + esc(t('notCounted')) + '</p>';
  }
  function howWidely() {
    var D = P.data(), R = D.record, one = D.stress.oneOutletRecord;
    return labelled('The count sentence', UI.countFacts(R, R.latestPublishedAt)) +
      labelled('Out of how many, and the split', '<p class="label">' + esc(t('whoReported')) + '</p><p class="facts">' + figs(t('outletsOfN', { k: R.outlets, N: D.monitoredOutlets })) +
        '</p>' + split(R.split)) +
      labelled('One outlet', UI.test(one) + UI.countFacts(one, one.latestPublishedAt) + UI.state(t('oneSource'))) +
      labelled('A figure not counted yet', notCounted('figLanguages'));
  }
  function whoseStates() {
    var D = P.data(), pool = D.edition.concat(D.chart), R = D.record, printed = find(pool, 'asPrinted'), out = '';
    out += labelled('The product\'s own (T-018 not live)', R.prismTitle ? '<p class="row-h"' + la('en') + '>' + esc(R.prismTitle) + '</p><p class="facts">' +
      esc(t('headPrism', { k: R.reports.length })) + '</p>' + stateShown() : '<!-- the record has no headline of its own -->');
    [['An outlet\'s own', 'outlet'], ['An outlet\'s, in the reader\'s language', 'outletOther']].forEach(function (s) {
      var it = find(pool, s[1]), h = it && P.headline(it);
      out += labelled(s[0], h ? '<p class="row-h"' + la(h.lang) + '>' + esc(h.text) + '</p>' + UI.whose(h) : '<!-- no item in this state for this interface language -->');
    });
    if (printed) {
      var h = P.headline(printed), lang = new Intl.DisplayNames([P.params.lang], { type: 'language' }).of(h.lang);
      // No translated headline exists: the line is drawn without one
      out += labelled('Translated', '<p class="facts">' + dots(esc(t('headTranslated', { language: lang, outlet: h.outlet })).split(' · ')
        .concat('<button type="button" class="linkish">' + esc(t('seeOriginal')) + '</button>')) + '</p>' + stateShown());
      out += labelled('Another language, as printed', '<p class="row-h"' + la(h.lang) + '>' + esc(h.text) + '</p>' + UI.whose(h));
    }
    return out;
  }
  function quotes() {
    var Q = P.data().record.quotes, direct = Q.filter(function (q) { return q.speech === 'direct' && q.lang === 'en'; })[0];
    var rep = Q.filter(function (q) { return q.speech === 'reported'; })[0], five = Q.filter(function (q) { return q.lang === 'te'; })[0];
    return labelled('Direct', UI.quote(direct)) + labelled('Reported', UI.reported(rep)) +
      labelled('Translated', UI.quote(direct, t('translated')) + stateShown()) + labelled('A line of five parts', UI.quote(five));
  }
  // Gone quiet, on the story in the search whose latest development is oldest: a real story, really quiet (spec 06: 7 days)
  function daysSince(iso) { return Math.floor((Date.parse(P.data().pulledAt) - Date.parse(iso)) / 864e5); }
  var QUIET_DAYS = 7; // spec 06
  function quietDays(iso) { var d = daysSince(iso); return d >= QUIET_DAYS ? d : 0; } // 0: not quiet
  function quietStory(D) {
    var q = D.search.stories.slice().sort(function (a, b) { return Date.parse(a.latest_published_at) - Date.parse(b.latest_published_at); })[0];
    return { story: q, d: daysSince(q.latest_published_at) };
  }
  function statuses() {
    var Q = quietStory(P.data()), name = '<p class="row-h"' + la('en') + '>' + esc(Q.story.label) + '</p>';
    return labelled('One source', UI.state(t('oneSource'))) +
      labelled('Provisional', UI.state(t('provisional')) + '<p class="body">' + esc(t('provisionalSentence')) + '</p>' + stateShown()) +
      labelled('Last development', name + '<p class="state">' + dots([esc(t('lastDevelopment')), esc(P.day(Q.story.latest_published_at))]) + '</p>') +
      labelled('Gone quiet', name + UI.state(t('quiet', { d: Q.d })) +
        note('d = ' + Q.d + ': the days from this story\'s latest development to the pull'));
  }
  // A figure the data does not have is drawn not counted. links: per figure, the opening tag's inside (default a link to #);
  // with links the label is the story page's heading
  function figures(S, links) {
    var f = [[S.daysRunning, 'figDays'], [S.developments, S.status === 'provisional' ? 'figReports' : 'figDevelopments'], [S.outlets, 'figOutlets'],
      [S.languages && S.languages.length, 'figLanguages']], hx = links ? 'h2' : 'p';
    return '<' + hx + ' class="label">' + esc(t('whereItStands')) + '</' + hx + '><div class="figs">' + f.map(function (x, i) {
      var tag = links ? links[i] : 'a href="#"';
      return Number.isInteger(x[0]) ? '<' + tag + ' class="figure"><b class="big">' + esc(P.count(x[0])) + '</b><span class="u">' + arrowed(t(x[1], { n: x[0] })) +
        '</span></' + tag.split(' ')[0] + '>' : '<div>' + notCounted(x[1]) + '</div>';
    }).join('') + '</div>';
  }
  function reading() {
    var r = P.data().recordReading.readings[0];
    return labelled('Present, one reading: its name as a section\'s heading, who wrote it, the text, the points as a list', '<div class="rec-head"><p class="page-h"' + la('en') + '>' + esc(r.name) +
      '</p><p class="facts">' + esc(t('readingNote')) + '</p></div><p class="body"' + la('en') + '>' + esc(r.text) + '</p>' + points(r)) +
      labelled('Absent: nothing is drawn, no heading, no gap', '');
  }
  function outletLi(o) {
    return '<li><span class="body"' + la('en') + '>' + esc(o.name) + '</span><span class="facts">' + figs(P.count(o.reports) + ' ' + t('figReports', { n: o.reports })) + '</span></li>';
  }
  var notCountedBig = function () { return '<p class="figure"><b class="big nc">' + esc(P.dash) + '</b></p><p class="facts">' + esc(t('notCounted')) + '</p>'; };
  // full (the story page): spec 06's count line and split first, and each language group's count
  function whoBody(S, full) {
    var groups = S.outletsByLanguage;
    if (!groups) return notCountedBig();
    return (full ? '<div><p class="facts">' + dotted(figs(t('outletsLanguages', { k: S.outlets, l: S.languages.length }))) + '</p>' + split(S.split) + '</div>' : '') +
      groups.map(function (g) {
        return '<div class="group"><h3 class="label"' + la(g.lang) + '>' + esc(P.langName(g.lang)) +
          (full ? ' <b class="fig" dir="ltr">' + esc(P.count(g.outlets.length)) + '</b>' : '') + '</h3><ul>' + g.outlets.map(outletLi).join('') + '</ul></div>';
      }).join('');
  }
  function whoPanel() { return UI.panel(null, t('whoReported'), whoBody(P.data().story), { static: true }); }
  // The search field; h1: its label is the page's heading (Search)
  UI.field = function (val, cls, h1) {
    var fid = id('q'), lab = '<label class="label" for="' + fid + '">' + esc(t('navSearch')) + '</label>';
    return (h1 ? '<h1 class="label">' + lab + '</h1>' : lab) + '<div class="field' + (cls || '') + '">' + icon('search') +
      '<input type="search" id="' + fid + '" placeholder="' + esc(t('searchPlaceholder')) + '" value="' + esc(val) + '"' + la('en') + '>' +
      (val ? '<button type="button" class="linkish" data-clear>' + esc(t('clear')) + '</button>' : '') + '</div>';
  };
  function inputs() {
    var q = P.data().search.query, f = UI.field;
    return labelled('Empty', f('')) + labelled('Filled, with its clear control', f(q)) + labelled('Focus', f(q, ' is-focus')) +
      labelled('Error', f(q) + UI.state(t('searchError'), ' role="alert"'));
  }
  function frame(w, per, inner) { // per: how many frames share a row on a wide sheet
    return '<div class="frame" data-per="' + per + '" style="--w:' + w + 'px;--h:440px"><div class="app">' + inner + '</div></div>';
  }
  function navShell(o) {
    var D = P.data(), body = o.kind === 'record' ? UI.headLink(P.headline(D.record), 'h1', 'head')
      : '<h1 class="page-h">' + esc(t('editionHead', { date: P.day(D.pulledAt) })) + '</h1>';
    return '<div class="shell shell--' + o.kind + '"><header class="mast">' + UI.wordmark() + '</header>' + (o.kind === 'record' ? UI.topbar(o) : '') +
      UI.nav(o) + '<main class="col">' + (o.back ? UI.back(o.back, 'back-col') : '') + body + '</main>' +
      (o.menu ? '<div class="menu-scrim"></div>' + UI.menuPanel(o, true) : '') + '</div>';
  }
  function navs() {
    var app = { kind: 'app', current: 'today' }, rec = { kind: 'record', current: 'today', back: 'backToday' };
    var f = function (name, w, per, o) { return inLangs(function () { return note(name, true) + frame(w, per, navShell(o)); }, 'frames'); };
    return f('Compact · an app page: the five', 360, 4, app) + f('Compact · a record page: the way back and Menu', 360, 4, rec) +
      f('Compact · Menu open', 360, 4, Object.assign({ menu: true }, rec)) + f('Medium · the rail', 768, 2, app) +
      f('Medium · a record page: the way back under the wordmark', 768, 2, rec) + f('Expanded · the sidebar', 1024, 2, app);
  }
  function states() {
    return labelled('Loading', UI.loading(2)) + labelled('Empty', UI.empty('noEdition')) + labelled('Error', UI.error('editionError'));
  }
  function rings() {
    var h = P.headline(P.data().chart[5]);
    return labelled('Link', '<p><a href="#" class="is-focus">' + esc(t('seeOriginal')) + '</a></p>') +
      labelled('A headline that opens', '<p class="row-h"' + la(h.lang) + '><a href="#" class="open is-focus">' + esc(h.text) + '</a></p>') +
      labelled('Main action and outlined control', '<p class="btn-row">' + UI.button(t('tellMe'), { main: true, cls: 'is-focus' }) + UI.button(t('menu'), { icon: 'menu', cls: 'is-focus' }) + '</p>') +
      labelled('Chip', '<p><button type="button" class="chip is-focus" aria-pressed="true">' + icon('check', 'i--text') + esc(t('all')) + '</button></p>') +
      labelled('Destination', '<div class="panel panel--static"><div class="panel-body">' + UI.dests({ kind: 'app', current: 'today', focus: 'search' }) + '</div></div>');
  }

  UI.components = function (root) {
    var D = P.data(), body = [
      spec('The wordmark', 'system.md §8: the address, Noto Sans 700, 16 at compact and 18 above', UI.wordmark() + UI.wordmark('font-size:var(--text-4)')),
      spec('The palette, with its contrast figures', 'system.md §2', palette()),
      spec('The type scale', 'system.md §4; samples from P.samples; the figures under each are read from the page as drawn at this width', typeScale(D)),
      spec('The kinds of line', 'system.md §5 and README ruling 2', inLangs(lines)),
      spec('Button', 'Matter · iOS, Booking.com · iOS, Fabric · iOS; secondary 14.2, G4', inLangs(buttons)),
      spec('Chip row: one line, one selected', '10.4, 10.1, A2, F5, 4.2', inLangs(chipRow)),
      spec('Row', 'A1, 1.1, 1.2, 4.1, 8.1, A4', inLangs(rows)),
      spec('How widely reported', 'words 8.1, 8.2, A4, 8.3, 8.4; split C5, 8.3', inLangs(howWidely)),
      spec('The whose-headline line, five states', 'spec 01, headline states (D-18); no reference row', inLangs(whoseStates)),
      spec('Quote', 'Tolan · iOS, Particle News · iOS, Medium · iOS', inLangs(quotes)),
      spec('Status in words', 'story-header.md, story-timeline.md, C1, C2, C3', inLangs(statuses)),
      spec('The story header\'s four figures', 'story-header.md, C1, C2, C3, 3.1, A6', inLangs(function () { return figures(P.data().story); })),
      spec('A professional reading', 'system.md §9; no reference row', inLangs(reading)),
      spec('Panel: Who reported it, open, grouped by language, with Close', '10.2, 8.4, G5, Brainly · iOS', inLangs(whoPanel)),
      spec('Toast', 'D1, D2, D4, 14.4', inLangs(function () { return '<p class="toast toast--static">' + icon('check', 'i--text') + esc(t('linkCopied')) + '</p>'; })),
      spec('Input: the search field', 'Tabby · iOS, Whatnot · iOS, Roku · iOS; 4.1, F1, F2', inLangs(inputs)),
      spec('Navigation', 'phone L1, L2, 14.4; desktop L3, L4, L5/L6', navs()),
      spec('Loading, empty and error', '1.1, 1.4, A3 (the edition); system.md §13', inLangs(states)),
      spec('The focus ring on each kind of control', 'system.md §5; accessibility constraint 7', inLangs(rings))
    ].join('');
    root.innerHTML = '<div class="sheet"><header>' + UI.wordmark() + '<h1 class="head"' + la('en') + '>Direction A · Space: the component sheet</h1></header>' +
      body + '<footer class="foot">' + UI.footLine() + '<div class="font-warn"></div></footer></div>';
    fillPalette(root);
    UI.wire(root);
  };

  // =================== A record (README §4) ===================
  UI.report = function (r) { // one report: outlet · time; its headline as printed, linking to the report, its [n] after the last word
    return '<li class="row"' + edge(r.lang) + '><p class="facts">' + dots([esc(r.outlet), esc(P.time(r.publishedAt))]) + '</p>' +
      UI.headLink({ text: r.title, lang: r.lang }, 'h3', 'row-h', url(r.url), '&nbsp;<span class="facts" dir="ltr">[' + esc(P.count(r.n)) + ']</span>') + '</li>';
  };
  function recordHead(R) {
    var h = P.headline(R);
    return '<header class="rec-head">' + UI.test(R, h) + '<h1 class="head"' + la(h.lang) + '>' + esc(h.text) + '</h1>' + UI.whose(h) +
      UI.countFacts(R, R.latestPublishedAt) + '</header>';
  }
  function whoReported(R, D) {
    return sec('who-h', esc(t('whoReported')), '<div><p class="facts">' + figs(t('outletsOfN', { k: R.outlets, N: D.monitoredOutlets })) + '</p>' +
      split(R.split) + '</div><ol class="rows">' + R.reports.map(UI.report).join('') + '</ol>');
  }
  function exactWords(R) {
    return sec('q-h', esc(t('exactWords')), '<p class="facts">' + esc(t('exactRule')) + '</p><div class="quotes">' + R.quotes.map(function (q) {
      return q.speech === 'reported' ? UI.reported(q) : UI.quote(q, q.translated ? t('translated') : '');
    }).join('') + '</div>');
  }
  // one reading: its name as a section's heading, who wrote it, its text, its points as a list; `facts` have no reader's words yet
  function readingSec(r) {
    return sec('rd-h', '<span' + la('en') + '>' + esc(r.name) + '</span>', '<p class="body"' + la('en') + '>' + esc(r.text) + '</p>' + points(r), '', esc(t('readingNote')));
  }
  function points(r) { return '<ul class="points" role="list"' + la('en') + '>' + r.points.map(function (p) { return '<li class="body">' + esc(p) + '</li>'; }).join('') + '</ul>'; }
  UI.record = function (root) {
    var D = P.data(), R = P.params.reading ? D.recordReading : P.params.lang === 'kn' ? D.recordKn : D.record;
    var main = recordHead(R) +
      (R.summary ? sec('sum-h', esc(t('summary')), '<p class="body"' + la('en') + '>' + esc(R.summary) + '</p>', '',
        figs(t('summaryNote', { k: R.reports.length }))) : '') +
      (R.photo ? '<div class="near">' + UI.photo(R.photo) + '</div>' : '') + whoReported(R, D) +
      (R.quotes.length ? exactWords(R) : '') + ((R.readings || []).length ? readingSec(R.readings[0]) : '') +
      '<div class="close">' + (R.story ? UI.partOf(R.story) : '') +
      '<div class="btn-row">' + UI.button(t('ask'), { main: true }) + UI.button(t('share'), { icon: 'share', attrs: ' data-share' }) + '</div></div>';
    root.innerHTML = UI.page({ kind: 'record', current: 'today', back: 'backToday', main: main });
    UI.wire(root);
  };

  // =================== A running story (spec 06, README §4) ===================
  var FIG_LINKS = ['a href="record.html"', 'a href="#unf-h"', 'button type="button" data-open="who" aria-haspopup="dialog"',
    'button type="button" data-open="who" aria-haspopup="dialog"'];
  function devBlock(label, e, cls) { // Latest or Began: its label line, the headline (a link to its record), whose it is
    var h = P.headline(e);
    return '<div class="block"' + edge(h.lang) + '>' + label + UI.headLink(h, 'h3', cls, 'record.html') + UI.whose(h);
  }
  function latestBlock(S, quiet) {
    var L = S.latest, label = quiet ? '<p class="state">' + dots([esc(t('lastDevelopment')), esc(P.day(L.at))]) + '</p>'
      : '<p class="label">' + dots([esc(t('latest')), '<span class="facts">' + esc(P.time(L.at)) + '</span>']) + '</p>';
    return devBlock(label, L, 'latest-h') + '<p class="facts">' + dotted(figs(t('outletsLanguages', { k: L.outlets, l: L.languages.length }))) + '</p>' +
      (L.outlets === 1 ? UI.state(t('oneSource')) : '') + '</div>';
  }
  function storyHead(S) {
    var prov = S.status === 'provisional', d = quietDays(S.latest.at), quiet = d > 0;
    return '<header class="story-head"><div class="rec-head"><p class="label">' + esc(P.subject(S.sector)) + '</p>' + (prov ? UI.state(t('provisional')) : '') +
      UI.test(S) + '<h1 class="head"' + la('en') + '>' + esc(S.label) + '</h1>' + (prov ? '<p class="body">' + esc(t('provisionalSentence')) + '</p>' : '') +
      (S.outlets === 1 ? UI.state(t('oneSource')) : '') + '</div><div class="rec-head">' + figures(S, FIG_LINKS) + (quiet ? UI.state(t('quiet', { d: d })) : '') +
      '</div>' + latestBlock(S, quiet) + (S.first.id !== S.latest.id ? devBlock('<p class="label">' + dots([esc(t('began')),
      '<span class="facts">' + esc(P.day(S.first.at)) + '</span>']) + '</p>', S.first, 'row-h') + '</div>' : '') +
      '<div class="btn-row">' + UI.button(t('follow'), { main: true }) + UI.button(t('share'), { icon: 'share', attrs: ' data-share' }) + '</div></header>';
  }
  function entry(e, at) { // a time in the gutter; the headline, whose it is, one source
    var h = P.headline(e);
    return '<li class="entry"><p class="facts when"><bdi dir="ltr">' + esc(at) + '</bdi></p><div class="row"' + edge(h.lang) + '>' + UI.headLink(h, 'h3', 'row-h', 'record.html') +
      UI.whose(h) + (e.outlets === 1 ? UI.state(t('oneSource')) : '') + '</div></li>';
  }
  // The three newest; then what remains of the three most recent days, each under its date; then Older developments
  function unfolded(S) {
    var tl = S.timeline.slice().sort(function (a, b) { return Date.parse(b.at) - Date.parse(a.at); }), dayOf = function (e) { return P.day(e.at); };
    var days = tl.map(dayOf).filter(function (d, i, a) { return a.indexOf(d) === i; }).slice(0, 3);
    var list = function (es, at) { return '<ol class="rows">' + es.map(function (e) { return entry(e, at(e)); }).join('') + '</ol>'; };
    var at = function (e) { return P.time(e.at); }, clock = function (e) { return P.time(e.at, e.at); }, drawn = 3; // under its date, the clock time alone
    var byDay = days.map(function (d) {
      var es = tl.slice(3).filter(function (e) { return dayOf(e) === d; });
      drawn += es.length;
      return es.length ? '<h3 class="label day">' + esc(d) + '</h3>' + list(es, clock) : '';
    }).join('');
    return sec('unf-h', esc(t('howUnfolded')), list(tl.slice(0, 3), at) + byDay +
      (S.developments > Math.min(drawn, tl.length) ? '<p class="older">' + UI.button(t('olderDevelopments')) + '</p>' : ''));
  }
  UI.story = function (root) {
    var S = P.data().story;
    root.innerHTML = UI.page({ kind: 'record', current: 'stories', back: 'backStories',
      main: storyHead(S) + unfolded(S) + UI.panel('who', t('whoReported'), whoBody(S, true)) });
    UI.wire(root);
  };

  // =================== Search results (README §4) ===================
  function foundStory(s) { // its name, its developments and the time of its latest, or quiet by spec 06's rule
    var d = quietDays(s.latest_published_at), quiet = d > 0;
    return '<li class="row"' + edge('en') + '>' + UI.headLink({ text: s.label, lang: 'en' }, 'h3', 'row-h', 'story.html') + '<p class="facts">' +
      dots([figs(t('developments', { d: s.developments }))].concat(quiet ? [] : [esc(t('latest')) + ' ' + esc(P.time(s.latest_published_at))])) + '</p>' +
      (quiet ? UI.state(t('quiet', { d: d })) : '') + '</li>';
  }
  function group(code, key, rows) { // a group's heading carries its count as a figure, 8 px after it in 400; heard after a pause
    return sec('g-' + code, '<span>' + esc(t(key)) + '</span><span class="vh"> · </span><b class="fig" dir="ltr">' + esc(P.count(rows.length)) + '</b>', '<ul class="rows">' + rows.join('') + '</ul>',
      ' data-group="' + code + '"');
  }
  UI.search = function (root) {
    var D = P.data(), s = P.params.state, name = function (c) { return t(c === 'stories' ? 'navStories' : 'reports'); };
    var chips = UI.chips(['stories', 'reports'], 'all', name); // kept in its place while loading
    var body = s === 'loading' ? '<section class="results">' + chips + UI.loading(3, true) + '</section>' : s === 'error' ? UI.error('searchError') :
      s === 'empty' ? UI.empty('searchEmpty', { q: D.searchEmpty.query }) :
      '<section class="results">' + chips + group('stories', 'storiesRunning', D.search.stories.map(foundStory)) +
      group('reports', 'reports', D.search.records.map(function (r) { return UI.row(r, { count: true }); })) + '</section>';
    root.innerHTML = UI.page({ kind: 'app', current: 'search',
      main: '<div class="search">' + UI.field(s === 'empty' ? D.searchEmpty.query : D.search.query, '', true) + '</div>' + body });
    UI.wire(root);
  };

  UI.done = function (missing) { // after P.ready: the warning for faces that did not load, and the fit for those that did
    document.querySelectorAll('.font-warn').forEach(function (w) { w.innerHTML = UI.fontWarning(missing); });
    UI.fit(document);
  };

  window.UI = UI;
})();
