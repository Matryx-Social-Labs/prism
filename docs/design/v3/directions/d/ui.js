// window.UI — Direction D · The beam: one small function per piece of markup. Screens (today, record, story,
// search) call these and UI.page; the component sheet is ui-sheet.js. Every sentence comes from window.P, except
// the ones D adds below (DS, marked not from a spec); every icon from window.ICONS. Classic script, no dependency.
// A hue means a lens and nothing else (system.md §1): only the lens functions below name one, through data-lens.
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
  // its lines in the page's language keep the page's direction for the order of their parts, at that edge; so do its
  // blocks of figures and marks, so `1 outlet` never reads `outlet 1` (from ui-story.js, the screens' base fix)
  function edgeIn(root, sel, cls) {
    root.querySelectorAll('[data-edge] :is(' + sel + '):not([dir])').forEach(function (el) {
      el.dir = el.closest('[dir]:not([data-edge])').dir;
      el.classList.add(cls);
    });
  }
  function edgeBlocks(root) { edgeIn(root, '.strip, .count, .lens, .outlets, .readas', 'to-edge-block'); }
  function edges(root) { edgeIn(root, '.facts, .state, .label', 'to-edge'); edgeBlocks(root); }
  // digits in a sentence, set as figures (not a time's)
  function figs(s) { return esc(s).replace(/(^|[^\d:])(\d[\d,]*)(?![\d:])/g, '$1<b class="fig" dir="ltr">$2</b>'); }
  // the kit's icons, and the one the lens needs that the kit lacks: Lock, copied from web/src/components/icons.tsx
  var OWN = { lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>' };
  function icon(name, cls) {
    return '<svg class="i ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (ICONS[name] || OWN[name]) + '</svg>';
  }
  var uid = 0;
  function id(p) { uid += 1; return p + uid; }
  function url(u) { return /^https?:/i.test(u || '') ? esc(u) : '#'; }
  // parts of one line; a ` · ` shows only between two parts that share a line (tokens.css .dots)
  function dots(parts) {
    return '<span class="dots"><span class="dl">' + parts.map(function (p) { return '<span class="dp"><bdi>' + p + '</bdi></span>'; }).join('') + '</span></span>';
  }
  UI.util = { esc: esc, la: la, edge: edge, edges: edges, figs: figs, icon: icon, id: id, url: url, dots: dots };
  UI.edgeBlocks = edgeBlocks; // a screen that redraws a part (a detail pane) runs UI.util.edges on it, which includes this
  var QUIET_DAYS = 7; // spec 06
  UI.quietDays = function (iso) { // days since the last development when the story has gone quiet, else 0
    var d = Math.floor((Date.parse(P.data().pulledAt) - Date.parse(iso)) / 864e5);
    return d >= QUIET_DAYS ? d : 0;
  };

  // D's own words: no spec gives them. Drafts in Hindi, Kannada and Urdu, as lib.js's are. Not from a spec, except the
  // lens lines, which are the product's English (web/src/components/story/LensBrief.tsx) with drafted translations.
  var DS = {
    previous: ['Previous', 'पिछली', 'ಹಿಂದಿನದು', 'پچھلی'],
    next: ['Next', 'अगली', 'ಮುಂದಿನದು', 'اگلی'],
    end: ['End', 'अंत', 'ಕೊನೆ', 'اختتام'],
    kOfN: ['{k} of {n}', '{n} में से {k}', '{n} ರಲ್ಲಿ {k}', '{n} میں سے {k}'],
    readItAs: ['Read it as', 'इस तरह पढ़ें', 'ಹೀಗೆ ಓದಿ', 'اس طرح پڑھیں'],                       // LensSwitch
    readDayAs: ['Read the day as', 'आज को इस तरह पढ़ें', 'ಇಂದಿನದನ್ನು ಹೀಗೆ ಓದಿ', 'آج کو اس طرح پڑھیں'],   // D; open for the founder
    alsoReadAs: ['Also read as', 'इस तरह भी पढ़ें', 'ಹೀಗೂ ಓದಿ', 'اس طرح بھی پڑھیں'],                 // D; spec 01 amendment, open
    theBrief: ['The brief', 'संक्षेप', 'ಸಂಕ್ಷಿಪ್ತ', 'خلاصہ'],                                      // LensBrief
    lensRead: ['{lens} read', '{lens} पढ़ाई', '{lens} ಓದು', '{lens} مطالعہ'],                          // LensBrief
    lensSpent: ['{lens} lens, free readings spent', '{lens} लेंस, मुफ़्त पढ़ाई ख़त्म', '{lens} ಲೆನ್ಸ್, ಉಚಿತ ಓದುಗಳು ಮುಗಿದಿವೆ', '{lens} لینس، مفت مطالعے ختم'],
    lensFree: ['{n} lens readings a day with a free account', 'मुफ़्त खाते के साथ रोज़ {n} लेंस पढ़ाई', 'ಉಚಿತ ಖಾತೆಯೊಂದಿಗೆ ದಿನಕ್ಕೆ {n} ಲೆನ್ಸ್ ಓದುಗಳು', 'مفت اکاؤنٹ کے ساتھ روزانہ {n} لینس مطالعے'],
    lensThrough: ['Read this story through the {lens} lens:', 'इस ख़बर को {lens} लेंस से पढ़ें:', 'ಈ ಸುದ್ದಿಯನ್ನು {lens} ಲೆನ್ಸ್ ಮೂಲಕ ಓದಿ:', 'اس خبر کو {lens} لینس سے پڑھیں:'],
    signIn: ['Sign in to keep reading', 'पढ़ते रहने के लिए साइन इन करें', 'ಓದುವುದನ್ನು ಮುಂದುವರಿಸಲು ಸೈನ್ ಇನ್ ಮಾಡಿ', 'پڑھتے رہنے کے لیے سائن ان کریں'],
    writing: ['Writing the {lens} read…', '{lens} पढ़ाई लिखी जा रही है…', '{lens} ಓದು ಬರೆಯಲಾಗುತ್ತಿದೆ…', '{lens} مطالعہ لکھا جا رہا ہے…']
  };
  function dt(key, vars) { // a number is printed as a count; a name as it is
    var s = DS[key][['en', 'hi', 'kn', 'ur'].indexOf(P.params.lang)];
    return s.replace(/\{(\w+)\}/g, function (_, k) { return typeof vars[k] === 'number' ? P.count(vars[k]) : vars[k]; });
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
  UI.follow = function (main) { // Follow ⇄ Following in place (UI.wire), then the toast
    return UI.button(t('follow'), { main: main, attrs: ' data-follow aria-pressed="false"' });
  };
  UI.subjects = function (rows) { // All, then the subjects the rows have, most rows first
    var n = {};
    rows.forEach(function (r) { var k = r.subject.split('.')[0]; n[k] = (n[k] || 0) + 1; });
    return Object.keys(n).sort(function (a, b) { return n[b] - n[a]; });
  };
  function chip(code, sel, name) {
    return '<button type="button" class="chip" data-subject="' + esc(code) + '" aria-pressed="' + (code === sel) + '">' + esc(name || t('subject_' + code)) + '</button>';
  }
  // the whole chips that fit, then `{n} more` (UI.fit). codes: subject codes, or [code, name] for a chip that is not
  // a subject (search's Stories · Reports)
  UI.chips = function (codes, sel, label) {
    sel = sel || 'all';
    return '<div class="chips" role="group" aria-label="' + esc(label || t('filter')) + '">' + chip('all', sel, t('all')) +
      codes.map(function (c) { return Array.isArray(c) ? chip(c[0], sel, c[1]) : chip(c, sel); }).join('') +
      '<button type="button" class="chip chip-more" hidden></button></div>';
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

  // ---- What a happening has: who reported it, the exact words, the story over days. Ink, in one order everywhere;
  // each is told by its name, its figure and its own form (the count and blocks, quotation marks, the line of days) ----
  // o.hero: the outlets are printed as the count figure, so `who` does not print them twice
  UI.sectionsOf = function (it, o) {
    o = o || {};
    var f = [{ k: 'who', name: t('whoReported'), n: o.hero ? null : it.outlets, unit: t('figOutlets', { n: it.outlets }) }];
    var q = it.quotes ? it.quotes.length : it.quote ? null : 0;
    if (q !== 0) f.push({ k: 'words', name: t('exactWords'), n: q }); // a row from the edition carries one quote, not the count
    if (it.story) f.push({ k: 'story', name: t('howUnfolded'), n: it.story.developments, unit: t('figDevelopments', { n: it.story.developments }) });
    return f;
  };
  function secNum(f) { return f.n === null || f.n === undefined ? '' : '<span class="sh-n"><b class="fig" dir="ltr">' + esc(P.count(f.n)) + '</b>' + (f.unit ? ' ' + esc(f.unit) : '') + '</span>'; }
  UI.sectionHead = function (f, o) { // a section's name and its figure, ink; a link when o.href. o: {href, tag, id}
    o = o || {};
    var tag = o.href ? 'a' : (o.tag || 'h2');
    return '<' + tag + ' class="sh"' + (o.id ? ' id="' + o.id + '"' : '') + (o.href ? ' href="' + o.href + '"' : '') + '><span class="sh-name"' + la(f.lang) + '>' + esc(f.name) + '</span>' + secNum(f) + '</' + tag + '>';
  };
  UI.section = function (f, body, o) { // one section of a record: its heading over a hairline, then its body. o: {id}
    o = o || {};
    var hid = id('sh');
    return '<section class="section" data-sec="' + f.k + '"' + (o.id ? ' id="' + o.id + '"' : '') + ' aria-labelledby="' + hid + '">' +
      UI.sectionHead(f, { id: hid }) + '<div class="sec-body">' + body + '</div></section>';
  };
  UI.strip = function (secs, o) { // under a beam: each section's figure and unit (or its name), ink; links when o.hrefs
    var hrefs = (o && o.hrefs) || {};
    return '<ul class="strip">' + secs.map(function (f) {
      var inner = f.n === null || f.n === undefined ? '<span' + la(f.lang) + '>' + esc(f.name) + '</span>' : '<b class="fig" dir="ltr">' + esc(P.count(f.n)) + '</b> ' + esc(f.unit || f.name);
      return '<li>' + (hrefs[f.k] ? '<a href="' + hrefs[f.k] + '">' + inner + '</a>' : inner) + '</li>';
    }).join('') + '</ul>';
  };
  UI.count = function (it, o) { // the reach, as the hero figure; the sentence is what a screen reader hears. o: {small}
    o = o || {};
    var c = P.countLine(it), fig = function (n, unit, s) {
      return '<span class="count-f" aria-hidden="true"><b class="count-n' + (s ? ' count-n--s' : '') + '" dir="ltr">' + (n === null ? esc(P.dash) : esc(P.count(n))) + '</b><span class="count-u">' + esc(unit) + '</span></span>';
    };
    return '<div class="count"><p class="vh">' + esc(c.sentence) + '</p>' + fig(c.k, t('figOutlets', { n: c.k }), o.small) + fig(c.l, t('figLanguages', { n: c.l }), true) + '</div>';
  };
  UI.outlets = function (it) { // one ink block an outlet, the count printed; one outlet says so
    var k = it.outlets, D = P.data();
    return '<div class="outlets"><div class="blocks" aria-hidden="true">' + new Array(k + 1).join('<i></i>') + '</div>' +
      (k === 1 ? UI.oneSource() : '<p class="facts">' + figs(t('outletsOfN', { k: k, N: D.monitoredOutlets })) + '</p>') + '</div>';
  };

  // ---- Lenses: the one place a hue speaks. Each lens its hue, its shape and its name, always together ----
  // Known lenses (web/src/lib/lenses.ts, DESIGN.md); the set grows: a lens the registry does not know takes the next
  // free slot of the spectrum (slot-5, slot-6), a seventh takes ink and its name until the set is revisited.
  var SHAPE = {
    markets: '<circle cx="6" cy="6" r="5"/>',
    cyber: '<rect x="1.5" y="1.5" width="9" height="9"/>',
    health: '<path d="M6 0.6 L11.4 6 L6 11.4 L0.6 6 Z"/>',
    policy: '<path d="M6 1 L11.4 11 L0.6 11 Z"/>', // open for the founder: the mark's own shape
    'slot-5': '<path d="M3.2 1.2 H8.8 L11.6 6 L8.8 10.8 H3.2 L0.4 6 Z"/>',
    'slot-6': '<rect x="0.6" y="3.4" width="10.8" height="5.2"/>'
  };
  var KNOWN = { // short names and plain lines are the product's (lenses.ts); names and taglines come from the API when it gives them
    reader: { short: 'Reader', name: 'General reader', plain: "what happened, and why it matters" },
    cyber: { short: 'Cyber', name: 'Cybersecurity / GRC', plain: "who's exposed by this, and what to fix first" },
    markets: { short: 'Markets', name: 'Finance / Trader', plain: 'what the reports say it means for listed companies' },
    health: { short: 'Health' }, policy: { short: 'Policy' }
  };
  var LENS_READS_FREE = 10; // web/src/lib/billing.ts LENS_READS.free
  var unknown = [];
  function slotOf(slug) {
    if (slug === 'reader' || SHAPE[slug]) return slug;
    if (unknown.indexOf(slug) < 0) unknown.push(slug);
    return ['slot-5', 'slot-6'][unknown.indexOf(slug)] || 'ink';
  }
  function apiLens(slug) { var L = window.DATA_READINGS ? DATA_READINGS.lenses : []; return L.filter(function (l) { return l.slug === slug; })[0] || {}; }
  UI.lensMark = function (slug) { // the lens's shape in its hue; Reader and a lens past the sixth have none
    var s = SHAPE[slotOf(slug)];
    return s ? '<svg class="lm" data-lens="' + slotOf(slug) + '" viewBox="0 0 12 12" aria-hidden="true" focusable="false">' + s + '</svg>' : '';
  };
  function lensOf(r, o) { // one reading as the picker and the brief need it
    var k = KNOWN[r.lens] || {}, api = apiLens(r.lens), name = r.name || api.name || k.name || r.lens;
    return { slug: r.lens, slot: slotOf(r.lens), name: name, short: k.short || name.split(/[\s/]+/)[0], plain: k.plain || api.tagline,
      text: r.text, points: r.points || [], summary: r.summary, k: r.k, locked: (o.locked || []).indexOf(r.lens) >= 0, busy: o.busy === r.lens };
  }
  // The readings a record has: Reader (white light, the record everyone reads) first, then each professional reading.
  // o: {locked: [slug], busy: slug} — the reader's state (free readings spent; a reading being written), never data.
  UI.readingsOf = function (it, o) {
    o = o || {};
    var rs = it.readings || [], reader = rs.filter(function (r) { return r.lens === 'reader'; })[0] ||
      { lens: 'reader', summary: it.summary, k: it.reports ? it.reports.length : null };
    return [reader].concat(rs.filter(function (r) { return r.lens !== 'reader'; })).map(function (r) { return lensOf(r, o); });
  };
  // The lenses a reader can read through (the API's set, Reader first): Today's "Read the day as"
  UI.lensSet = function (o) {
    var L = window.DATA_READINGS ? DATA_READINGS.lenses : [];
    return L.filter(function (l) { return l.slug === 'reader'; }).concat(L.filter(function (l) { return l.slug !== 'reader'; }))
      .map(function (l) { return lensOf({ lens: l.slug, name: l.name }, o || {}); });
  };
  // "Also read as": on an edition item or a record that has a professional reading, each lens's mark and name
  UI.readAs = function (it, o) {
    var pro = UI.readingsOf(it, o).slice(1);
    if (!pro.length) return '';
    return '<p class="readas"><span class="readas-l">' + esc(dt('alsoReadAs')) + '</span>' + pro.map(function (r) {
      return '<span class="readas-i" data-lens="' + r.slot + '">' + UI.lensMark(r.slug) + '<span lang="en" dir="ltr">' + esc(r.short) + '</span></span>';
    }).join('') + '</p>';
  };
  // Deprecated names the four screens still call until they move (.context/t081d/remap-for-screens.md); delete then.
  // The old split is no longer drawn: where a screen asks for it, it gets the ink strip of figures it linked from.
  UI.facesOf = function (it, o) { return UI.sectionsOf(it, o); };
  UI.band = function (f, o) { return UI.sectionHead(f, o); };
  UI.face = function (f, body, o) { return UI.section(f, body, o); };
  UI.faceMark = function () { return ''; };
  UI.split = function (secs, o) { return UI.strip(secs, o); };
  var PICKS = {}; // a picker's readings, by its id, for the click that chooses one
  function key(r, i, at, pk) {
    var on = i === at, attrs = pk.target ? ' role="tab" aria-selected="' + on + '" aria-controls="' + pk.target + '"' : ' aria-pressed="' + on + '"';
    return '<button type="button" class="lens-key" data-lens="' + r.slot + '" data-pick="' + i + '"' + attrs + (r.busy ? ' aria-busy="true"' : '') +
      (r.locked ? ' aria-label="' + esc(dt('lensSpent', { lens: r.short })) + '"' : '') + '>' + UI.lensMark(r.slug) +
      '<span lang="en" dir="ltr">' + esc(r.short) + '</span>' + (r.locked ? icon('lock', 'i--s') : '') + '</button>';
  }
  // The lens picker: a key per reading (mark, short name). o: {at, target: the brief's id (tabs), else a choice (Today), label}.
  // Plain on purpose: its material and motion wait for the visual concept.
  UI.lensPicker = function (rs, o) {
    o = o || {};
    if (rs.length < 2) return '';
    var pid = id('lens'), lid = pid + '-l', at = o.at || 0;
    PICKS[pid] = rs;
    return '<div class="lens" id="' + pid + '"' + (o.target ? ' data-target="' + o.target + '"' : '') + '><p class="label lens-label" id="' + lid + '">' +
      esc(o.label || dt('readItAs')) + '</p><div class="lens-keys"' + (o.target ? ' role="tablist"' : ' role="group"') + ' aria-labelledby="' + lid + '">' +
      rs.map(function (r, i) { return key(r, i, at, o); }).join('') + '</div>' +
      '<p class="facts lens-note" role="status">' + (o.target ? '' : note(rs[at])) + '</p></div>';
  };
  function note(r) { // without a brief (Today), the picker itself says what a locked or a busy lens is missing
    return r.locked ? esc(dt('lensFree', { n: LENS_READS_FREE })) : r.busy ? esc(dt('writing', { lens: r.short })) : '';
  }

  // ---- The brief: the record read through one lens. A lens speaking draws its 4 px edge; Reader keeps the room, unruled ----
  function briefHead(r) {
    return '<div class="brief-head">' + UI.lensMark(r.slug) + '<h2 class="sec-h"' + (r.slug === 'reader' ? '' : ' lang="en" dir="ltr"') + '>' +
      esc(r.slug === 'reader' ? dt('theBrief') : dt('lensRead', { lens: r.short })) + '</h2></div>';
  }
  function point(r) { return function (p) { return '<li class="body">' + (UI.lensMark(r.slug) || '<i class="pt"></i>') + '<span>' + esc(p) + '</span></li>'; }; }
  function briefBody(r) {
    if (r.locked) {
      return '<p class="label">' + esc(dt('lensFree', { n: LENS_READS_FREE })) + '</p><p class="body">' + esc(dt('lensThrough', { lens: r.short })) +
        ' <span lang="en" dir="ltr">' + esc(r.plain || '') + '</span></p><p class="btn-row">' + UI.button(dt('signIn'), { main: true }) + '</p>';
    }
    if (r.busy) return '<p class="facts" role="status">' + esc(dt('writing', { lens: r.short })) + '</p>' + UI.loading(1);
    if (!r.text && r.summary) return '<p class="facts">' + figs(t('summaryNote', { k: r.k || 0 })) + '</p><p class="body"' + la('en') + '>' + esc(r.summary) + '</p>';
    if (!r.text) return '';
    return '<p class="facts">' + esc(t('readingNote')) + '</p><p class="body"' + la('en') + '>' + esc(r.text) + '</p>' +
      '<ul class="points"' + la('en') + '>' + r.points.map(point(r)).join('') + '</ul>';
  }
  UI.briefInner = function (r) { return briefHead(r) + briefBody(r); };
  UI.brief = function (r, o) { // o: {id (the picker's target)}
    o = o || {};
    return '<section class="brief" data-lens="' + r.slot + '"' + (o.id ? ' id="' + o.id + '" role="tabpanel"' : '') + '>' + UI.briefInner(r) + '</section>';
  };

  // ---- The beam: a happening. Ink headline (white light), its figures in ink, and the lenses it can be read through ----
  // o: {lead, href, photo, hrefs (a section's figure links to it)}. lead: the headline at full size and the count figure.
  UI.beam = function (it, o) {
    o = o || {};
    var h = P.headline(it), lead = !!o.lead, secs = UI.sectionsOf(it).filter(function (f) { return !lead || f.k !== 'who'; }); // a lead prints its outlets as the count
    return '<article class="beam' + (lead ? '' : ' beam--compact') + '"' + edge(h.lang) + '>' + UI.test(it, h) +
      UI.headline(h, lead ? 'h2' : 'h3', 'beam-h', o.href || 'record.html') + UI.whose(h) +
      (lead ? UI.count(it) + '<p class="facts mono">' + esc(P.time(it.latestPublishedAt)) + '</p>' + (o.photo && it.photo ? UI.photo(it.photo) : '') : '') +
      UI.strip(secs, { hrefs: o.hrefs }) + UI.readAs(it) + (it.outlets === 1 ? UI.oneSource() : '') + '</article>';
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
      (e.outlets === 1 ? UI.oneSource() : '<p class="facts">' + figs(e.languages && e.languages.length ? t('countSentence', { k: e.outlets, l: e.languages.length })
        : P.count(e.outlets) + ' ' + t('figOutlets', { n: e.outlets })) + '</p>') + '</li>'; // no language data: the outlets alone, never "in 1 language"
  };
  // The story header's four figures, each with its label; not counted: — and the words. Days and developments are links
  // (o.hrefs); outlets and languages open the Who reported it panel (spec 06) when o.panel names it, else links too.
  UI.figures = function (S, o) {
    o = o || {};
    var f = [[S.daysRunning, 'figDays'], [S.developments, S.status === 'provisional' ? 'figReports' : 'figDevelopments'], [S.outlets, 'figOutlets'],
      [S.languages && S.languages.length, 'figLanguages']];
    return '<p class="label">' + esc(t('whereItStands')) + '</p><div class="figs">' + f.map(function (x, i) {
      var ok = Number.isInteger(x[0]), tag = !ok ? 'div' : i > 1 && o.panel ? 'button type="button" data-open="' + o.panel + '" aria-haspopup="dialog"' : 'a href="' + ((o.hrefs || [])[i] || '#') + '"';
      return '<' + tag + ' class="figure"><b class="count-n count-n--s' + (ok ? '' : ' nc') + '" dir="ltr">' + esc(ok ? P.count(x[0]) : P.dash) + '</b>' +
        '<span class="count-u">' + esc(t(x[1], { n: ok ? x[0] : 2 })) + '</span>' + (ok ? '' : '<span class="facts">' + esc(t('notCounted')) + '</span>') + '</' + tag.split(' ')[0] + '>';
    }).join('') + '</div>';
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

  // ---- Behaviour: chips, panels, clear, share; fitting ----
  var TOAST_MS = 5000; // glass-and-motion.md: a toast stays 4–6 s
  function toast(root, text) {
    var el = root.querySelector('.toast:not(.toast--static)') || document.querySelector('.toast:not(.toast--static)');
    if (!el) return;
    el.innerHTML = icon('check', 'i--s') + esc(text);
    el.classList.add('is-on');
    clearTimeout(el.timer);
    el.timer = setTimeout(function () { el.classList.remove('is-on'); }, TOAST_MS);
  }
  function select(scope, code) { // a chip shows its group alone; All shows every row
    scope.querySelectorAll('.chip[data-subject]').forEach(function (c) { c.setAttribute('aria-pressed', String(c.dataset.subject === code)); });
    scope.querySelectorAll('.row[data-subject]').forEach(function (r) { r.hidden = code !== 'all' && r.dataset.subject !== code; });
  }
  function follow(root, el) { // the label and the state change in the same frame, then one line says so
    var on = el.getAttribute('aria-pressed') !== 'true';
    el.setAttribute('aria-pressed', String(on));
    el.querySelector('span').textContent = t(on ? 'followingState' : 'follow');
    if (on) toast(root, t('followingState'));
  }
  // Choosing a lens: the key is chosen and the brief swaps at once (the re-ink waits for the visual concept)
  UI.choose = function (key) {
    var pk = key.closest('.lens'), rs = PICKS[pk.id], at = Number(key.dataset.pick), r = rs[at], brief = pk.dataset.target && document.getElementById(pk.dataset.target);
    pk.querySelectorAll('.lens-key').forEach(function (k, i) { k.setAttribute(brief ? 'aria-selected' : 'aria-pressed', String(i === at)); });
    if (!brief) { pk.querySelector('.lens-note').innerHTML = note(r); return; }
    brief.dataset.lens = r.slot;
    brief.innerHTML = UI.briefInner(r);
  };
  function onClick(root, e) {
    var el = e.target.closest('[data-open],[data-close],.chip[data-subject],.chip-more,[data-share],[data-clear],[data-pick],[data-follow]');
    if (!el) return;
    if (el.hasAttribute('data-open')) { var d = document.getElementById(el.dataset.open); d.opener = el; d.showModal(); }
    else if (el.hasAttribute('data-pick')) UI.choose(el);
    else if (el.hasAttribute('data-follow')) follow(root, el);
    else if (el.hasAttribute('data-clear')) { var q = el.parentNode.querySelector('input'); q.value = ''; q.focus(); }
    else if (el.classList.contains('chip-more')) { el.parentNode.setAttribute('data-wrap', ''); UI.fitChips(el.parentNode); }
    else if (el.hasAttribute('data-close')) el.closest('dialog').close();
    // ponytail: says `Link copied` only when the copy worked; no system share sheet on a static page
    else if (el.hasAttribute('data-share')) { if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(function () { toast(root, t('linkCopied')); }, function () {}); }
    else select(el.closest('.cell, section, main') || root, el.dataset.subject);
  }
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
