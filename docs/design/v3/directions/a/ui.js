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
  UI.countFacts = function (it, at) {
    return '<p class="facts">' + dots([figs(P.countLine(it).sentence)].concat(at ? [esc(P.time(at))] : [])) + '</p>';
  };
  // A headline that opens: the arrow rides on the last word's line
  UI.headLink = function (h, tag, cls, href) {
    var cut = h.text.lastIndexOf(' ') + 1;
    return '<' + tag + ' class="' + cls + '"' + la(h.lang) + '><a class="open" href="' + (href || '#') + '">' +
      esc(h.text.slice(0, cut)) + '<span class="nw">' + esc(h.text.slice(cut)) + icon('back', 'i--text arrow') + '</span></a></' + tag + '>';
  };
  UI.photo = function (ph) {
    return '<figure class="photo"><img src="' + url(ph.url) + '" alt="" width="1200" height="800" onerror="this.parentNode.remove()">' +
      '<figcaption class="facts">' + esc(t('photoCredit', { outlet: ph.creditOutlet })) + '</figcaption></figure>';
  };

  // speaker · role · language (when not the interface's) · outlet · time; the language name in its own language
  UI.quoteLine = function (q) {
    var other = q.lang !== P.params.lang ? P.langName(q.lang) : null;
    return '<p class="facts">' + dots(P.quoteLine(q).map(function (p) {
      return p === other ? '<span' + la(q.lang) + '>' + esc(p) + '</span>' : esc(p);
    })) + '</p>';
  };
  UI.quote = function (q, label) { // direct speech; label: an optional label above it (Translated)
    return '<figure class="quote">' + (label ? '<p class="label">' + esc(label) + '</p>' : '') +
      '<blockquote' + la(q.lang) + '><q>' + esc(q.text) + '</q></blockquote>' + UI.quoteLine(q) + '</figure>';
  };
  UI.reported = function (q) { // reported speech: its label, body text, no marks
    return '<div class="quote"><p class="label">' + esc(t('reportedSpeech')) + '</p><p class="said"' + la(q.lang) + '>' +
      esc(q.text) + '</p>' + UI.quoteLine(q) + '</div>';
  };
  UI.partOf = function (s) {
    return '<div class="part"><p class="facts">' + dots([esc(t('partOf')) + ' <a href="#"' + la('en') + '>' + esc(s.label) + '</a>',
      figs(t('developments', { d: s.developments }))]) + '</p>' + UI.button(t('follow')) + '</div>';
  };

  // ---- Edition item and row ----
  UI.item = function (it, pos, o) { // o: {photo, read}
    o = o || {};
    var h = P.headline(it);
    return '<li class="item' + (pos === 1 ? ' item--lead' : '') + '"><p class="pos"><span>' + P.count(pos) + '</span>' + (o.read ? UI.readMark() : '') + '</p>' +
      UI.headLink(h, 'h3', pos === 1 ? 'item-h item-h--lead' : 'item-h') + UI.test(it, h) + UI.whose(h) +
      UI.countFacts(it, it.latestPublishedAt) + (o.photo && it.photo ? UI.photo(it.photo) : '') +
      (it.quote ? UI.quote(it.quote) : '') + (it.story ? UI.partOf(it.story) : '') + '</li>';
  };
  UI.row = function (it, o) { // o: {read}
    o = o || {};
    var h = P.headline(it);
    return '<li class="row" data-subject="' + esc(it.subject.split('.')[0]) + '">' + UI.headLink(h, 'h3', 'row-h') +
      UI.test(it, h) + UI.countFacts(it, it.latestPublishedAt) + (it.outlets === 1 ? UI.state(t('oneSource')) : '') +
      (o.read ? '<p>' + UI.readMark() + '</p>' : '') + '</li>';
  };

  // ---- Chips: All, then the subjects the rows have, most rows first ----
  UI.subjects = function (rows) {
    var n = {};
    rows.forEach(function (r) { var k = r.subject.split('.')[0]; n[k] = (n[k] || 0) + 1; });
    return Object.keys(n).sort(function (a, b) { return n[b] - n[a]; });
  };
  function chip(code, sel) {
    return '<button type="button" class="chip" data-subject="' + esc(code) + '" aria-pressed="' + (code === sel) + '">' +
      icon('check', 'i--text') + esc(code === 'all' ? t('all') : P.subject(code)) + '</button>';
  }
  UI.chips = function (codes, sel) { // Filter, 44 px, appears when the row holds more than its line, and wraps it
    return '<div class="chips"><div class="chip-list" role="group" aria-label="' + esc(t('filter')) + '">' +
      ['all'].concat(codes).map(function (c) { return chip(c, sel || 'all'); }).join('') + '</div>' +
      '<button type="button" class="chip chip-more" aria-expanded="false" hidden>' + icon('filter', 'i--text') + esc(t('filter')) + '</button></div>';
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
    return '<a class="back ' + (cls || '') + '" href="today.html">' + icon('back', 'i--text') + '<span>' + esc(t(key)) + '</span></a>';
  };
  UI.panel = function (pid, title, body, o) { // o: {static}: drawn open on the component sheet
    o = o || {};
    var hid = id('ph');
    return '<dialog class="panel' + (o.static ? ' panel--static' : '') + '"' + (pid ? ' id="' + pid + '"' : '') + ' aria-labelledby="' + hid + '"' +
      (o.static ? ' open' : '') + '><div class="panel-head"><h2 class="page-h" id="' + hid + '">' + esc(title) + '</h2>' +
      UI.button(t('close'), { icon: 'close', attrs: ' data-close' }) + '</div><div class="panel-body">' + body + '</div></dialog>';
  };
  UI.menuPanel = function (o, st) { return UI.panel(st ? null : 'menu', t('menu'), UI.dests(o), { static: st }); };
  UI.topbar = function (o) {
    return '<div class="topbar">' + UI.back(o.back) + UI.button(t('menu'), { icon: 'menu', attrs: ' data-open="menu"' }) + '</div>';
  };

  // ---- Footer, the foot line, the font warning ----
  var FOOT = ['help', 'grievance', 'corrections', 'sources', 'privacy', 'terms'];
  UI.footLine = function () {
    var at = P.data().pulledAt;
    return '<p class="facts">' + esc(t('footLine', { when: P.day(at) + ' ' + P.time(at) })) + '</p>';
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
  UI.loading = function (n) {
    var one = '<span><i class="ph" style="width:2em;height:2em"></i><i class="ph" style="width:92%;height:2em"></i><i class="ph" style="width:70%;height:2em"></i>' +
      '<i class="ph" style="width:48%"></i><i class="ph" style="width:80%"></i></span>';
    return '<div class="loading" role="status"><span class="vh">' + esc(t('loading')) + '</span>' + new Array(n + 1).join(one) + '</div>';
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
  function chart(D) {
    return '<section class="sec" aria-labelledby="all-h"><h2 class="label" id="all-h">' + esc(t('everythingToday')) + '</h2>' +
      UI.chips(UI.subjects(D.chart), 'all') + '<ul class="rows">' + D.chart.map(function (r) { return UI.row(r); }).join('') + '</ul></section>';
  }
  UI.today = function (root) {
    var D = P.data(), s = P.params.state;
    var body = s === 'loading' ? UI.loading(5) : s === 'error' ? UI.error('editionError') + chart(D) :
      s === 'empty' ? UI.empty('noEdition') + chart(D) : edition(D) + chart(D);
    root.innerHTML = UI.page({ kind: 'app', current: 'today', main: editionHead(D, s) + body });
    UI.wire(root);
  };

  // ---- Behaviour: panels, chips, share, the five's fit ----
  function select(scope, code) { // scope: the chip's own specimen on the sheet, the section on Today
    scope.querySelectorAll('.chip[data-subject]').forEach(function (c) { c.setAttribute('aria-pressed', c.dataset.subject === code); });
    scope.querySelectorAll('.row[data-subject]').forEach(function (r) { r.hidden = code !== 'all' && r.dataset.subject !== code; });
  }
  function toast(root, text) {
    var el = root.querySelector('.toast');
    el.innerHTML = icon('check', 'i--text') + esc(text);
    el.classList.add('is-on');
    clearTimeout(el.timer);
    el.timer = setTimeout(function () { el.classList.remove('is-on'); }, 3000);
  }
  function onClick(root, e) {
    var el = e.target.closest('[data-open],[data-close],[data-subject].chip,.chip-more,[data-share]');
    if (!el) return;
    if (el.hasAttribute('data-open')) { var p = document.getElementById(el.dataset.open); if (p) p.showModal(); }
    else if (el.classList.contains('chip-more')) el.setAttribute('aria-expanded', el.parentNode.toggleAttribute('data-wrap'));
    else if (el.hasAttribute('data-close')) el.closest('dialog').close();
    else if (el.hasAttribute('data-share')) {
      // ponytail: says `Link copied` only when the copy worked; no system share sheet on a static page
      if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(function () { toast(root, t('linkCopied')); }, function () {});
    } else select(el.closest('.cell, section'), el.dataset.subject);
  }
  // A name wider than its target leaves the bar: the five become a wrapped list in the flow (README ruling 5)
  UI.fitNav = function (shell) {
    shell.classList.remove('is-list');
    var over = [].some.call(shell.querySelectorAll(':scope > .nav .dest-name'), function (n) { return n.scrollWidth > n.clientWidth + 1; });
    shell.classList.toggle('is-list', over || (!shell.closest('.frame') && innerHeight < 480));
  };
  UI.fitChips = function (row) { // Filter shows while chips sit on the hidden second line
    if (row.hasAttribute('data-wrap')) return;
    var more = row.lastChild, list = row.firstChild;
    more.hidden = true;
    more.hidden = list.scrollHeight <= list.clientHeight + 1;
  };
  UI.fit = function (root) {
    root.querySelectorAll('.frame').forEach(function (f) { // the sheet's frames shrink to the width they have
      var cw = f.closest('.frames').clientWidth, per = cw < 700 ? 1 : +f.dataset.per;
      f.style.zoom = Math.min(1, (cw - (per - 1) * 24) / per / parseFloat(f.style.getPropertyValue('--w')));
    });
    root.querySelectorAll('.shell').forEach(UI.fitNav);
    root.querySelectorAll('.chips').forEach(UI.fitChips);
    scaleCaptions(root);
  };
  UI.wire = function (root) {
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
  function quietStory(D) {
    var q = D.search.stories.slice().sort(function (a, b) { return Date.parse(a.latest_published_at) - Date.parse(b.latest_published_at); })[0];
    return { story: q, d: Math.round((Date.parse(D.pulledAt) - Date.parse(q.latest_published_at)) / 864e5) };
  }
  function statuses() {
    var Q = quietStory(P.data()), name = '<p class="row-h"' + la('en') + '>' + esc(Q.story.label) + '</p>';
    return labelled('One source', UI.state(t('oneSource'))) +
      labelled('Provisional', UI.state(t('provisional')) + '<p class="body">' + esc(t('provisionalSentence')) + '</p>' + stateShown()) +
      labelled('Last development', name + '<p class="state">' + dots([esc(t('lastDevelopment')), esc(P.day(Q.story.latest_published_at))]) + '</p>') +
      labelled('Gone quiet', name + UI.state(t('quiet', { d: Q.d })) +
        note('d = ' + Q.d + ': the days from this story\'s latest development to the pull'));
  }
  function figures() { // a figure the data does not have is drawn not counted
    var S = P.data().story, f = [[S.daysRunning, 'figDays'], [S.developments, 'figDevelopments'], [S.outlets, 'figOutlets'], [S.languages && S.languages.length, 'figLanguages']];
    return '<p class="label">' + esc(t('whereItStands')) + '</p><div class="figs">' + f.map(function (x) {
      return Number.isInteger(x[0]) ? '<a class="figure" href="#"><b class="big">' + esc(P.count(x[0])) + '</b><span class="u">' + esc(t(x[1], { n: x[0] })) + '</span></a>'
        : '<div>' + notCounted(x[1]) + '</div>';
    }).join('') + '</div>';
  }
  function reading() {
    var r = P.data().recordReading.readings[0];
    return labelled('Present, one reading: its name as a label, the reading beneath', '<p class="label"' + la('en') + '>' + esc(r.name) + '</p><p class="body"' + la('en') + '>' + esc(r.text) + '</p>') +
      labelled('Absent: nothing is drawn, no heading, no gap', '');
  }
  function whoPanel() {
    var groups = P.data().story.outletsByLanguage;
    var body = !groups ? '<p class="figure"><b class="big nc">' + esc(P.dash) + '</b></p><p class="facts">' + esc(t('notCounted')) + '</p>' : groups.map(function (g) {
      return '<div class="group"><h3 class="label"' + la(g.lang) + '>' + esc(P.langName(g.lang)) + '</h3><ul>' + g.outlets.map(function (o) {
        return '<li><span class="body"' + la('en') + '>' + esc(o.name) + '</span><span class="facts">' + figs(P.count(o.reports) + ' ' + t('figReports', { n: o.reports })) + '</span></li>';
      }).join('') + '</ul></div>';
    }).join('');
    return UI.panel(null, t('whoReported'), body, { static: true });
  }
  function inputs() {
    var q = P.data().search.query, f = function (val, cls) {
      var fid = id('q');
      return '<label class="label" for="' + fid + '">' + esc(t('navSearch')) + '</label><div class="field' + (cls || '') + '">' + icon('search') +
        '<input type="search" id="' + fid + '" placeholder="' + esc(t('searchPlaceholder')) + '" value="' + esc(val) + '"' + la('en') + '>' +
        (val ? '<button type="button" class="linkish">' + esc(t('clear')) + '</button>' : '') + '</div>';
    };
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
      spec('The story header\'s four figures', 'story-header.md, C1, C2, C3, 3.1, A6', inLangs(figures)),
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

  UI.done = function (missing) { // after P.ready: the warning for faces that did not load, and the fit for those that did
    document.querySelectorAll('.font-warn').forEach(function (w) { w.innerHTML = UI.fontWarning(missing); });
    UI.fit(document);
  };

  window.UI = UI;
})();
