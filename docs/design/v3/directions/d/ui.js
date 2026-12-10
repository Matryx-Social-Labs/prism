// window.UI — Direction D · The beam: one small function per piece of markup. Screens (today, record, story,
// search) call these and UI.page; the component sheet is ui-sheet.js. Every sentence comes from window.P, except
// the four D adds below (DS, marked not from a spec); every icon from window.ICONS. Classic script, no dependency.
(function () {
  'use strict';
  var t = P.t;
  var UI = {};
  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }
  // lang and dir on text whose language is not the page's
  function la(code) { return code && code !== P.params.lang ? ' lang="' + esc(code) + '" dir="' + P.dirOf(code) + '"' : ''; }
  // a block whose text runs the other way from the page takes that text's edge (README "Fixed after the tests")
  function edge(code) { return code && P.dirOf(code) !== P.dirOf(P.params.lang) ? ' dir="' + P.dirOf(code) + '" data-edge' : ''; }
  // its lines in the page's language keep the page's direction for the order of their parts, at that edge
  function edges(root) {
    root.querySelectorAll('[data-edge] :is(.facts, .state, .label):not([dir])').forEach(function (el) {
      el.dir = el.closest('[dir]:not([data-edge])').dir;
      el.classList.add('to-edge');
    });
  }
  // digits in a sentence, set as figures (not a time's)
  function figs(s) { return esc(s).replace(/(^|[^\d:])(\d[\d,]*)(?![\d:])/g, '$1<b class="fig" dir="ltr">$2</b>'); }
  function icon(name, cls) {
    return '<svg class="i ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + ICONS[name] + '</svg>';
  }
  var uid = 0;
  function id(p) { uid += 1; return p + uid; }
  function url(u) { return /^https?:/i.test(u || '') ? esc(u) : '#'; }
  // parts of one line; a ` · ` shows only between two parts that share a line (tokens.css .dots)
  function dots(parts) {
    return '<span class="dots"><span class="dl">' + parts.map(function (p) { return '<span class="dp"><bdi>' + p + '</bdi></span>'; }).join('') + '</span></span>';
  }
  UI.util = { esc: esc, la: la, edge: edge, edges: edges, figs: figs, icon: icon, id: id, url: url, dots: dots };

  // D's own words: no spec gives them. Drafts in Hindi, Kannada and Urdu, as lib.js's are. Not from a spec.
  var DS = {
    previous: ['Previous', 'पिछली', 'ಹಿಂದಿನದು', 'پچھلی'],
    next: ['Next', 'अगली', 'ಮುಂದಿನದು', 'اگلی'],
    end: ['End', 'अंत', 'ಕೊನೆ', 'اختتام'],
    kOfN: ['{k} of {n}', '{n} में से {k}', '{n} ರಲ್ಲಿ {k}', '{n} میں سے {k}']
  };
  function dt(key, vars) {
    var s = DS[key][['en', 'hi', 'kn', 'ur'].indexOf(P.params.lang)];
    return s.replace(/\{(\w+)\}/g, function (_, k) { return P.count(vars[k]); });
  }
  UI.dt = dt;

  // ---- The mark and the wordmark (kept as they are: web/src/lib/mark.ts) ----
  var BAND = ['#ef4444', '#f59e0b', '#06b6d4', '#8b5cf6'];
  UI.mark = function () { // the triangle in ink; its band is the one gradient in the system
    var g = id('mk');
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2.18 L22 19.5 L2 19.5 Z" fill="currentColor"/>' +
      '<rect x="2" y="19.5" width="20" height="2.75" fill="url(#' + g + ')"/><defs><linearGradient id="' + g + '" x1="0" y1="0" x2="1" y2="0">' +
      BAND.map(function (c, i) { return '<stop offset="' + (i / 3) + '" stop-color="' + c + '"/>'; }).join('') + '</linearGradient></defs></svg>';
  };
  UI.wordmark = function () { // readPrism.news: "read" and ".news" quiet, Prism heavy; the address isolated
    return '<a class="wm" href="today.html"><bdi dir="ltr" lang="en">' + UI.mark() + '<span class="q">read</span>' + esc(P.brand.name) + '<span class="q">.news</span></bdi></a>';
  };

  // ---- Controls ----
  UI.icon = icon;
  UI.button = function (label, o) { // o: {main, icon, busy, disabled, attrs, cls, href}
    o = o || {};
    var tag = o.href ? 'a' : 'button';
    return '<' + tag + (o.href ? ' href="' + o.href + '"' : ' type="button"') + ' class="btn' + (o.main ? ' btn--main' : '') + (o.cls ? ' ' + o.cls : '') + '"' +
      (o.busy ? ' aria-busy="true"' : '') + (o.disabled ? ' aria-disabled="true"' : '') + (o.attrs || '') + '>' +
      (o.icon ? icon(o.icon, o.flip ? 'i--flip' : '') : '') + '<span>' + esc(label) + '</span></' + tag + '>';
  };
  UI.subjects = function (rows) { // All, then the subjects the rows have, most rows first
    var n = {};
    rows.forEach(function (r) { var k = r.subject.split('.')[0]; n[k] = (n[k] || 0) + 1; });
    return Object.keys(n).sort(function (a, b) { return n[b] - n[a]; });
  };
  function chip(code, sel, name) {
    return '<button type="button" class="chip" data-subject="' + esc(code) + '" aria-pressed="' + (code === sel) + '">' + esc(name || t('subject_' + code)) + '</button>';
  }
  UI.chips = function (codes, sel, label) { // the whole chips that fit, then `{n} more` (UI.fit)
    return '<div class="chips" role="group" aria-label="' + esc(label || t('filter')) + '">' + chip('all', sel || 'all', t('all')) +
      codes.map(function (c) { return chip(c, sel); }).join('') + '<button type="button" class="chip chip-more" hidden></button></div>';
  };
  UI.field = function (val, cls, h1) { // the search field; h1: its label is the page's heading
    var fid = id('q'), lab = '<label class="label" for="' + fid + '">' + esc(t('navSearch')) + '</label>';
    return (h1 ? '<h1>' + lab + '</h1>' : lab) + '<div class="field' + (cls ? ' ' + cls : '') + '">' + icon('search') +
      '<input type="search" id="' + fid + '" placeholder="' + esc(t('searchPlaceholder')) + '" value="' + esc(val) + '"' + la('en') + '>' +
      (val ? '<button type="button" class="linkish" data-clear>' + esc(t('clear')) + '</button>' : '') + '</div>';
  };

  // ---- Words about a thing ----
  UI.state = function (text, o) { // o: {one: the ring, which means one source; attrs}
    o = o || {};
    return '<p class="state"' + (o.attrs || '') + '>' + (o.one ? '<span class="ring" aria-hidden="true"></span>' : '') + esc(text) + '</p>';
  };
  UI.oneSource = function () { return UI.state(t('oneSource'), { one: true }); };
  function fromStress(x) { var S = P.data().stress; return Object.keys(S).some(function (k) { return S[k] === x; }); }
  UI.test = function (it, h) { return it.test || (h && h.test) || fromStress(it) ? UI.state(t('testContent')) : ''; };
  UI.whose = function (h) { return '<p class="facts">' + esc(h.line) + '</p>'; };
  UI.countFacts = function (it, at) { // the count sentence, once, and the time
    return '<p class="facts">' + dots([figs(P.countLine(it).sentence)].concat(at ? ['<span class="mono">' + esc(P.time(at)) + '</span>'] : [])) + '</p>';
  };
  UI.readMark = function () { return '<span class="read">' + icon('check', 'i--s') + esc(t('read')) + '</span>'; };
  // A headline that opens: the whole block is the link; under it whose headline it is
  UI.headline = function (h, tag, cls, href) {
    return '<a class="open" href="' + (href || '#') + '"><' + tag + ' class="' + cls + '"' + la(h.lang) + '>' + esc(h.text) + '</' + tag + '></a>';
  };
  UI.photo = function (ph) {
    return '<figure class="photo"><img src="' + url(ph.url) + '" alt="" width="1200" height="800" style="width:100%;height:auto;display:block" onerror="this.parentNode.remove()">' +
      '<figcaption class="facts">' + esc(t('photoCredit', { outlet: ph.creditOutlet })) + '</figcaption></figure>';
  };

  // ---- The faces: who reported it, the exact words, a reading, the story over days. One order everywhere ----
  var MARK = { // the shape of each face, so a face is told by shape as well as by hue, name and place
    who: '<rect x="1" y="1" width="10" height="10"/>',                                    // a block: one outlet
    words: '<rect x="1.5" y="1" width="3.5" height="10"/><rect x="7" y="1" width="3.5" height="10"/>', // a pair of marks: the words
    reading: '<path d="M6 0.8 L11.4 11 L0.6 11 Z"/>',                                    // the prism: a way of seeing
    story: '<circle cx="6" cy="6" r="5"/>'                                                // a node on the line of days
  };
  UI.faceMark = function (k) { return '<svg class="fm" viewBox="0 0 12 12" aria-hidden="true" focusable="false">' + MARK[k] + '</svg>'; };
  // The faces a happening has, each with its name and, where the data counts it, its number.
  // o.hero: the outlets are printed as the count figure, so the who band does not print them twice
  UI.facesOf = function (it, o) {
    o = o || {};
    var f = [{ k: 'who', name: t('whoReported'), n: o.hero ? null : it.outlets, unit: t('figOutlets', { n: it.outlets }) }];
    var q = it.quotes ? it.quotes.length : it.quote ? null : 0;
    if (q !== 0) f.push({ k: 'words', name: t('exactWords'), n: q }); // a row from the edition carries one quote, not the count
    (it.readings || []).forEach(function (r) { f.push({ k: 'reading', name: r.name, lang: 'en', n: null }); });
    if (it.story) f.push({ k: 'story', name: t('howUnfolded'), n: it.story.developments, unit: t('figDevelopments', { n: it.story.developments }) });
    return f;
  };
  function faceNum(f) { return f.n === null ? '' : '<span class="band-n"><b class="fig" dir="ltr">' + esc(P.count(f.n)) + '</b>' + (f.unit ? ' ' + esc(f.unit) : '') + '</span>'; }
  UI.band = function (f, o) { // a solid band of the face's hue that carries its own words; o: {href, i, tag}
    o = o || {};
    var tag = o.href ? 'a' : (o.tag || 'p');
    return '<' + tag + ' class="band" data-face="' + f.k + '"' + (o.href ? ' href="' + o.href + '"' : '') + ' style="--i:' + (o.i || 0) + '">' + UI.faceMark(f.k) +
      '<span class="band-name"' + la(f.lang) + '>' + esc(f.name) + '</span>' + faceNum(f) + '</' + tag + '>';
  };
  // The split: one ink line in, the prism, one coloured line out per face, each landing on its band.
  // The number of lines is the number of faces, never the reach: the count figure says that.
  // ponytail: the fan stretches with its column (non-scaling stroke), so a band grown to two lines moves its
  // line's end off centre by a little; a drawn-after-layout fan is the upgrade if a test shows it
  var BAND_H = 44, BAND_GAP = 4, LINE = ' stroke-width="3" vector-effect="non-scaling-stroke"';
  UI.fan = function (faces) {
    var n = faces.length, h = n * BAND_H + (n - 1) * BAND_GAP, cy = h / 2;
    return '<svg class="fan" viewBox="0 0 56 ' + h + '" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
      '<line class="in" x1="0" y1="' + cy + '" x2="24" y2="' + cy + '"' + LINE + '/>' + faces.map(function (f, i) {
        return '<line class="out" x1="28" y1="' + cy + '" x2="56" y2="' + (BAND_H / 2 + i * (BAND_H + BAND_GAP)) + '" style="stroke:var(--' + f.k + ')"' + LINE + '/>';
      }).join('') + '<path class="tri" d="M24 ' + (cy - 9) + ' L32 ' + (cy + 7) + ' L16 ' + (cy + 7) + ' Z"/></svg>';
  };
  UI.split = function (faces, o) { // o: {hrefs: {who: '#who'}, label}
    o = o || {};
    var hrefs = o.hrefs || {};
    return '<div class="split" data-in>' + UI.fan(faces) + '<ul class="bands">' +
      faces.map(function (f, i) { return '<li>' + UI.band(f, { href: hrefs[f.k], i: i }) + '</li>'; }).join('') + '</ul></div>';
  };
  UI.strip = function (faces) { // under a compact beam: each face its mark, its figure (or its name) and a band
    return '<ul class="strip">' + faces.map(function (f) {
      return '<li class="tag" data-face="' + f.k + '">' + UI.faceMark(f.k) + '<span class="vh">' + esc(f.name) + '</span>' +
        (f.n === null ? '<span' + la(f.lang) + ' aria-hidden="true">' + esc(f.name) + '</span>' : '<span><b class="fig" dir="ltr">' + esc(P.count(f.n)) + '</b> ' + esc(f.unit || f.name) + '</span>') + '</li>';
    }).join('') + '</ul>';
  };
  UI.count = function (it, o) { // the reach, as the hero figure; the sentence is what a screen reader hears. o: {small}
    o = o || {};
    var c = P.countLine(it), fig = function (n, unit, s) {
      return '<span class="count-f" aria-hidden="true"><b class="count-n' + (s ? ' count-n--s' : '') + '" dir="ltr">' + (n === null ? esc(P.dash) : esc(P.count(n))) + '</b><span class="count-u">' + esc(unit) + '</span></span>';
    };
    return '<div class="count"><p class="vh">' + esc(c.sentence) + '</p>' + fig(c.k, t('figOutlets', { n: c.k }), o.small) + fig(c.l, t('figLanguages', { n: c.l }), true) + '</div>';
  };
  UI.outlets = function (it) { // one block a outlet, the who hue only, the count printed; one outlet says so
    var k = it.outlets, D = P.data();
    return '<div class="outlets"><div class="blocks" aria-hidden="true">' + new Array(k + 1).join('<i></i>') + '</div>' +
      (k === 1 ? UI.oneSource() : '<p class="facts">' + figs(t('outletsOfN', { k: k, N: D.monitoredOutlets })) + '</p>') + '</div>';
  };
  UI.face = function (f, body, o) { // a section that is one face: its band is the heading, its edge runs beside it
    o = o || {};
    var hid = id('fh');
    return '<section class="face" data-face="' + f.k + '"' + (o.id ? ' id="' + o.id + '"' : '') + ' aria-labelledby="' + hid + '">' +
      UI.band(f, { tag: 'h2' }).replace('<h2 class="band"', '<h2 class="band" id="' + hid + '"') + '<div class="face-body">' + body + '</div></section>';
  };

  // ---- The beam: a happening. Ink headline (white light), then its split ----
  // o: {lead, href, photo, hrefs}. lead: the headline at full size, the count figure, the split in bands.
  // Otherwise compact: the headline and its strip.
  UI.beam = function (it, o) {
    o = o || {};
    var h = P.headline(it), lead = !!o.lead, faces = UI.facesOf(it, { hero: lead });
    return '<article class="beam' + (lead ? '' : ' beam--compact') + '"' + edge(h.lang) + '>' + UI.test(it, h) +
      UI.headline(h, lead ? 'h2' : 'h3', 'beam-h', o.href || 'record.html') + UI.whose(h) +
      (lead ? UI.count(it) + '<p class="facts mono">' + esc(P.time(it.latestPublishedAt)) + '</p>' + (o.photo && it.photo ? UI.photo(it.photo) : '') +
        UI.split(faces, { hrefs: o.hrefs }) + (it.outlets === 1 ? UI.oneSource() : '')
        : UI.strip(faces) + (it.outlets === 1 ? UI.oneSource() : '')) + '</article>';
  };

  // ---- Rows: a happening not opened, plain ink; a hairline between ----
  UI.row = function (it, o) { // o: {read, href}
    o = o || {};
    var h = P.headline(it);
    return '<li class="row" data-subject="' + esc(it.subject.split('.')[0]) + '"' + edge(h.lang) + '>' + UI.test(it, h) +
      UI.headline(h, 'h3', 'row-h', o.href || 'record.html') + UI.countFacts(it, it.latestPublishedAt) + (it.outlets === 1 ? UI.oneSource() : '') +
      (o.read ? '<p>' + UI.readMark() + '</p>' : '') + '</li>';
  };
  UI.reportRow = function (r) { // a record's report: [n], outlet and time, the headline as printed, linking to the report
    return '<li class="row"' + edge(r.lang) + '><p class="facts">' + dots(['<span class="mono">[' + r.n + ']</span>', esc(r.outlet), '<span class="mono">' + esc(P.time(r.publishedAt)) + '</span>']) +
      '</p><a class="open" href="' + url(r.url) + '"><h3 class="row-h"' + la(r.lang) + '>' + esc(r.title) + '</h3></a></li>';
  };

  // ---- Quotes ----
  UI.quoteLine = function (q) { // speaker · role, then language · outlet · time together as the line's last part
    var parts = P.quoteLine(q), who = [q.speaker, q.role].filter(Boolean).length, n = q.publishedAt ? 2 : 1;
    var other = q.lang !== P.params.lang ? P.langName(q.lang) : null;
    var fmt = function (p) { return p === other ? '<span' + la(q.lang) + '>' + esc(p) + '</span>' : esc(p); };
    var tail = parts.slice(who).map(fmt), ot = '<span dir="' + P.dirOf(P.params.lang) + '">' + tail.slice(-n).map(function (p, i) {
      return i ? '<span class="mono">' + p + '</span>' : '<bdi>' + p + '</bdi>';
    }).join('&nbsp;·&nbsp;') + '</span>';
    return '<p class="facts">' + (who ? dots(parts.slice(0, who).map(esc)) : '') + dots(tail.slice(0, -n).concat([ot])) + '</p>';
  };
  UI.quote = function (q, label) { // direct speech, verbatim; label: an optional label above it (Translated)
    return '<figure class="quote"' + edge(q.lang) + '>' + (label ? '<p class="label">' + esc(label) + '</p>' : '') +
      '<blockquote' + la(q.lang) + '><q>' + esc(q.text) + '</q></blockquote>' + UI.quoteLine(q) + '</figure>';
  };
  UI.said = function (q) { // reported speech: its label, body text, no marks, no edge
    return '<div class="said"' + edge(q.lang) + '><p class="label">' + esc(t('reportedSpeech')) + '</p><p class="body"' + la(q.lang) + '>' + esc(q.text) + '</p>' + UI.quoteLine(q) + '</div>';
  };

  // ---- The story over days ----
  UI.node = function (e, o) { // a timeline entry: ring for one source, filled for many, always with the words
    o = o || {};
    var h = P.headline(e);
    return '<li class="tl-e"' + edge(h.lang) + '><span class="node' + (e.outlets === 1 ? ' node--one' : '') + '" aria-hidden="true"></span>' +
      '<p class="facts mono">' + esc(o.clock ? P.time(e.at).slice(-5) : P.time(e.at)) + '</p>' + UI.headline(h, 'h3', 'row-h', 'record.html') + UI.whose(h) +
      (e.outlets === 1 ? UI.oneSource() : '<p class="facts">' + figs(t('countSentence', { k: e.outlets, l: (e.languages || []).length || 1 })) + '</p>') + '</li>';
  };
  UI.figures = function (S, o) { // the story header's four figures, each a link with its label; not counted: — and the words
    o = o || {};
    var f = [[S.daysRunning, 'figDays'], [S.developments, S.status === 'provisional' ? 'figReports' : 'figDevelopments'], [S.outlets, 'figOutlets'],
      [S.languages && S.languages.length, 'figLanguages']];
    return '<p class="label">' + esc(t('whereItStands')) + '</p><div class="figs">' + f.map(function (x, i) {
      var ok = Number.isInteger(x[0]), tag = ok ? 'a href="' + ((o.hrefs || [])[i] || '#') + '"' : 'div';
      return '<' + tag + ' class="figure"><b class="count-n count-n--s' + (ok ? '' : ' nc') + '" dir="ltr">' + esc(ok ? P.count(x[0]) : P.dash) + '</b>' +
        '<span class="count-u">' + esc(t(x[1], { n: ok ? x[0] : 2 })) + '</span>' + (ok ? '' : '<span class="facts">' + esc(t('notCounted')) + '</span>') + '</' + tag.split(' ')[0] + '>';
    }).join('') + '</div>';
  };
  UI.reading = function (r) { // a professional reading: the red face. Who wrote it, its text, its points
    var f = { k: 'reading', name: r.name, lang: 'en', n: null };
    return UI.face(f, '<p class="facts">' + esc(t('readingNote')) + '</p><p class="body"' + la('en') + '>' + esc(r.text) + '</p>' +
      '<ul class="points"' + la('en') + '>' + r.points.map(function (p) { return '<li class="body">' + esc(p) + '</li>'; }).join('') + '</ul>');
  };

  // ---- The edition: where you are, how to move, the end ----
  UI.progress = function (k, n, read) { // k: the current one (n + 1 = End); read: how many are read
    var s = '';
    for (var i = 1; i <= n; i++) {
      s += '<a href="#" class="seg' + (i <= read && i !== k ? ' is-read' : '') + '"' + (i === k ? ' aria-current="step"' : '') + '>' + esc(P.count(i)) +
        (i <= read && i !== k ? '<span class="vh"> ' + esc(t('read')) + '</span>' : '') + '</a>';
    }
    return '<nav class="progress" aria-label="' + esc(t('listName', { n: n })) + '">' + s + '<a href="#" class="seg seg--end"' + (k > n ? ' aria-current="step"' : '') + '>' + esc(dt('end')) + '</a></nav>';
  };
  UI.seqFoot = function (k, n) { // Previous · k of n · Next, pinned at the foot, inside the edition only
    return '<nav class="seqfoot" aria-label="' + esc(t('listName', { n: n })) + '">' +
      UI.button(dt('previous'), { icon: 'back', flip: true, href: '#', disabled: k <= 1 }) + '<span class="pos" dir="ltr">' + esc(dt('kOfN', { k: k, n: n })) + '</span>' +
      UI.button(k >= n ? dt('end') : dt('next'), { main: true, href: '#' }) + '</nav>';
  };
  UI.endBlock = function (D) {
    var n = D.edition.length;
    return '<section class="end" aria-labelledby="end-h"><h2 id="end-h">' + esc(t('upToDate')) + '</h2>' +
      '<p class="facts">' + dots(figs(t('endCount', { n: n, time: P.time(D.pulledAt) })).split(' · ')) + '</p>' +
      '<p class="body">' + esc(t('followPrompt')) + '</p><div class="btn-row">' + UI.button(t('tellMe'), { main: true }) +
      UI.button(t('shareEdition'), { icon: 'share', attrs: ' data-share' }) + '</div></section>';
  };

  // ---- Panel, toast, loading, empty, error ----
  UI.panel = function (pid, title, body, o) { // o: {static}: drawn open on the component sheet
    o = o || {};
    var hid = id('ph');
    return '<dialog class="panel' + (o.static ? ' panel--static' : '') + '"' + (pid ? ' id="' + pid + '"' : '') + ' aria-labelledby="' + hid + '"' + (o.static ? ' open' : '') +
      '><div class="panel-head"><h2 class="sec-h" id="' + hid + '">' + esc(title) + '</h2>' + UI.button(t('close'), { icon: 'close', attrs: ' data-close' }) + '</div>' +
      '<div class="panel-body" tabindex="0" role="region" aria-labelledby="' + hid + '">' + body + '</div></dialog>';
  };
  UI.whoBody = function (S) { // Who reported it, grouped by language, each group's count; not counted: — and the words
    if (!S.outletsByLanguage) return '<p class="count"><b class="count-n nc">' + esc(P.dash) + '</b></p><p class="facts">' + esc(t('notCounted')) + '</p>';
    return S.outletsByLanguage.map(function (g) {
      return '<div class="group"><h3 class="label"' + la(g.lang) + '>' + esc(P.langName(g.lang)) + ' <b class="fig" dir="ltr">' + esc(P.count(g.outlets.length)) + '</b></h3><ul>' +
        g.outlets.map(function (x) { return '<li><span' + la('en') + '>' + esc(x.name) + '</span><span class="facts">' + figs(P.count(x.reports) + ' ' + t('figReports', { n: x.reports })) + '</span></li>'; }).join('') + '</ul></div>';
    }).join('');
  };
  UI.toast = function (text, o) { return '<p class="toast' + (o && o.static ? ' toast--static' : '') + '" role="status" aria-live="polite">' + (text ? icon('check', 'i--s') + esc(text) : '') + '</p>'; };
  UI.loading = function (n) { // still blocks the shape of a beam, announced
    var one = '<span><i class="ph" style="width:92%;height:1.6em"></i><i class="ph" style="width:64%;height:1.6em;margin-top:6px"></i><i class="ph" style="width:40%;margin-top:12px"></i></span>';
    return '<div class="loading" role="status"><span class="vh">' + esc(t('loading')) + '</span>' + new Array(n + 1).join(one) + '</div>';
  };
  UI.empty = function (key, vars) { return '<p class="body msg">' + esc(t(key, vars)) + '</p>'; };
  UI.error = function (key) { return '<div class="msg" role="alert">' + UI.state(t(key)) + UI.button(t('tryAgain')) + '</div>'; };

  // ---- Navigation and the page shell ----
  var DEST = [['today', 'navToday', 'today.html'], ['stories', 'navStories', '#'], ['search', 'navSearch', 'search.html'], ['following', 'navFollowing', '#'], ['you', 'navYou', '#']];
  UI.dests = function (o) { // the five as words: along the top on a phone, down the rail from 1024
    return '<ul class="dests">' + DEST.map(function (d) {
      var cur = d[0] === o.current, moved = d[0] === 'following' ? P.data().followingMoved : 0, c = moved ? P.navCount(moved) : null;
      return '<li><a class="dest' + (cur ? ' is-current' : '') + (o.focus === d[0] ? ' is-focus' : '') + '" href="' + d[2] + '"' + (cur ? ' aria-current="page"' : '') +
        (c ? ' aria-label="' + esc(c.name) + '"' : '') + '>' + esc(t(d[1])) + (c ? '<span class="dest-n" aria-hidden="true" dir="ltr">' + esc(c.visible) + '</span>' : '') + '</a></li>';
    }).join('') + '</ul>';
  };
  UI.back = function (key) {
    return '<a class="back" href="' + (key === 'backToday' ? 'today.html' : key === 'backSearch' ? 'search.html' : '#') + '">' + icon('back', 'i--s i--flip') + '<span>' + esc(t(key)) + '</span></a>';
  };
  UI.nav = function (o) { // o.rail: what the rail holds under the five from 1024 (the edition's contents, followed stories)
    return '<header class="top">' + UI.wordmark() + '<nav aria-label="' + esc(t('navLabel')) + '">' + UI.dests(o) + '</nav><div class="rail-more">' + (o.rail || '') + '</div></header>';
  };
  // o: {kind: 'app'|'record', current, back, main, rail, detail, foot}. foot: the edition's Previous · k of n · Next
  UI.page = function (o) {
    return '<div class="shell"><a class="skip" href="#main">' + esc(t('skip')) + '</a><div class="shell-grid">' + UI.nav(o) +
      '<div class="col"><main id="main" class="page" tabindex="-1">' + (o.back ? UI.back(o.back) : '') + o.main + '</main>' + (o.foot || '') + UI.footer() + '</div>' +
      '<aside class="detail" aria-label="' + esc(o.detailLabel || t('whoReported')) + '">' + (o.detail || '') + '</aside></div></div>' + UI.toast('');
  };
  var FOOT = ['help', 'grievance', 'corrections', 'sources', 'privacy', 'terms'];
  UI.footLine = function () { var at = P.data().pulledAt; return '<p class="facts">' + esc(t('footLine', { when: P.day(at) + ' ' + P.time(at) })) + '</p>'; };
  UI.footer = function () {
    return '<footer class="foot"><ul class="foot-links">' + FOOT.map(function (k) { return '<li><a href="#">' + esc(t(k)) + '</a></li>'; }).join('') + '</ul>' +
      UI.footLine() + '<div class="font-warn"></div></footer>';
  };

  // ---- Behaviour: chips, panels, clear, share; fitting; the split's replay ----
  function toast(root, text) {
    var el = root.querySelector('.toast:not(.toast--static)') || document.querySelector('.toast:not(.toast--static)');
    if (!el) return;
    el.innerHTML = icon('check', 'i--s') + esc(text);
    el.classList.add('is-on');
    clearTimeout(el.timer);
    el.timer = setTimeout(function () { el.classList.remove('is-on'); }, 3000);
  }
  function select(scope, code) { // a chip shows its group alone; All shows every row
    scope.querySelectorAll('.chip[data-subject]').forEach(function (c) { c.setAttribute('aria-pressed', String(c.dataset.subject === code)); });
    scope.querySelectorAll('.row[data-subject]').forEach(function (r) { r.hidden = code !== 'all' && r.dataset.subject !== code; });
  }
  function onClick(root, e) {
    var el = e.target.closest('[data-open],[data-close],.chip[data-subject],.chip-more,[data-share],[data-clear],[data-replay]');
    if (!el) return;
    if (el.hasAttribute('data-open')) { var d = document.getElementById(el.dataset.open); d.opener = el; d.showModal(); }
    else if (el.hasAttribute('data-clear')) { var q = el.parentNode.querySelector('input'); q.value = ''; q.focus(); }
    else if (el.classList.contains('chip-more')) { el.parentNode.setAttribute('data-wrap', ''); UI.fitChips(el.parentNode); }
    else if (el.hasAttribute('data-close')) el.closest('dialog').close();
    else if (el.hasAttribute('data-replay')) UI.replay(el.closest('section') || root);
    // ponytail: says `Link copied` only when the copy worked; no system share sheet on a static page
    else if (el.hasAttribute('data-share')) { if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(function () { toast(root, t('linkCopied')); }, function () {}); }
    else select(el.closest('.cell, section, main') || root, el.dataset.subject);
  }
  UI.replay = function (scope) { // the split again: drop the attribute, reflow, put it back
    scope.querySelectorAll('.split').forEach(function (s) { s.removeAttribute('data-in'); void s.offsetWidth; s.setAttribute('data-in', ''); });
  };
  UI.fitChips = function (row) { // the whole chips that fit on one line, then `{n} more`; opened or at 200% text: all, wrapped
    var chips = [].slice.call(row.querySelectorAll('.chip[data-subject]')), more = row.querySelector('.chip-more');
    chips.forEach(function (c) { c.hidden = false; });
    more.hidden = true;
    // ponytail: 200% text is read as a chip's text above 16 px; a real text-scale signal would replace it
    if (row.hasAttribute('data-wrap') || parseFloat(getComputedStyle(chips[0]).fontSize) > 16 || row.clientWidth < 300) { row.setAttribute('data-wrap', ''); return; }
    var line = chips[0].offsetTop + chips[0].offsetHeight - 1, over = function (el) { return el.offsetTop > line; };
    if (!chips.some(over)) return;
    more.hidden = false;
    var n = chips.length, lang = row.closest('[lang]').lang;
    do { n -= 1; chips[n].hidden = true; more.textContent = t('more', { n: chips.length - n }, lang); } while (n > 1 && over(more));
  };
  UI.fit = function (root) {
    root.querySelectorAll('.frame').forEach(function (f) { // a frame of a given width shrinks to the room it has
      var w = parseFloat(f.style.getPropertyValue('--w')), cw = f.parentNode.clientWidth;
      f.style.zoom = Math.min(1, cw / w);
    });
    root.querySelectorAll('.chips').forEach(UI.fitChips);
  };
  UI.wire = function (root) {
    edges(root);
    root.addEventListener('click', function (e) { onClick(root, e); });
    document.addEventListener('close', function (e) { if (e.target.opener) e.target.opener.focus(); }, true); // focus back to what opened it
    new ResizeObserver(function () { UI.fit(root); }).observe(root);
  };

  // ---- Faces for P.ready: the families each script drawn on the page needs ----
  var SCRIPTS = [[/[A-Za-z]/, 'latin', ['Newsreader', 'Anek Latin', 'Geist Mono']], [/[ऀ-ॿ]/, 'deva', ['Noto Serif Devanagari', 'Anek Devanagari']],
    [/[ಀ-೿]/, 'knda', ['Noto Serif Kannada', 'Anek Kannada']], [/[؀-ۿ]/, 'arab', ['Noto Nastaliq Urdu']], [/[ঀ-৿]+/, null, ['Noto Serif Bengali', 'Anek Bangla']],
    [/[਀-੿]+/, null, ['Noto Serif Gurmukhi', 'Anek Gurmukhi']], [/[஀-௿]+/, null, ['Noto Serif Tamil', 'Anek Tamil']], [/[ఀ-౿]+/, null, ['Noto Serif Telugu', 'Anek Telugu']],
    [/[ഀ-ൿ]+/, null, ['Noto Serif Malayalam', 'Anek Malayalam']], [/[଀-୿]+/, null, ['Noto Serif Oriya', 'Anek Odia']], [/[઀-૿]+/, null, ['Noto Serif Gujarati', 'Anek Gujarati']]];
  UI.faces = function () {
    var text = document.body.textContent, out = [];
    SCRIPTS.forEach(function (s) {
      var m = text.match(s[0]);
      if (m) s[2].forEach(function (f) { out.push({ family: f, weight: 400, sample: f === 'Geist Mono' ? '0123' : s[1] ? P.samples[s[1]] : m[0] }); });
    });
    return out;
  };
  UI.done = function (missing) { // a face that did not load prints a visible warning at the foot
    var fams = missing.map(function (f) { return f.family; }).filter(function (f, i, a) { return a.indexOf(f) === i; });
    document.querySelectorAll('.font-warn').forEach(function (w) { w.innerHTML = fams.length ? UI.state(t('fontWarning', { families: fams.join(', ') }), { attrs: ' role="alert"' }) : ''; });
  };

  window.UI = UI;
})();
