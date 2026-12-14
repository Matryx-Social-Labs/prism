// window.UI — Direction D · Night edition with glass lenses: one small function per piece of markup, plus the lens
// behaviour. Screens (today, record, story, search) call these and UI.page; the component sheet is ui-sheet.js.
// Every sentence comes from window.P, except the ones D adds (DS, not from a spec); every icon from window.ICONS.
// A hue means a lens and nothing else: only the lens functions name one, through data-lens. Classic script.
(function () {
  'use strict';
  var t = P.t;
  var UI = {};
  var ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); }
  // lang and dir on text whose language is not the page's
  function la(code) { return code && code !== P.params.lang ? ' lang="' + esc(code) + '" dir="' + P.dirOf(code) + '"' : ''; }
  // digits in a sentence, set as figures (not a time's)
  function figs(s) { return esc(s).replace(/(^|[^\d:])(\d[\d,]*)(?![\d:])/g, '$1<b class="fig" dir="ltr">$2</b>'); }
  // the kit's icons, and the one the locked lens needs that the kit lacks: Lock, copied from web/src/components/icons.tsx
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
  // ---- Addresses: the page's own parameters (theme, lang, lens, stress, photo) go with every link between the pages ----
  UI.keep = function (extra) {
    var cur = new URLSearchParams(location.search), out = new URLSearchParams();
    ['theme', 'lang', 'lens', 'stress', 'photo'].forEach(function (k) { if (cur.get(k)) out.set(k, cur.get(k)); });
    Object.keys(extra || {}).forEach(function (k) { out.set(k, extra[k]); });
    var s = out.toString();
    return s ? '?' + s : '';
  };
  UI.util = { esc: esc, la: la, figs: figs, icon: icon, id: id, url: url, dots: dots };
  var QUIET_DAYS = 7; // spec 06
  UI.quietDays = function (iso) { // days since the last development when the story has gone quiet, else 0
    var d = Math.floor((Date.parse(P.data().pulledAt) - Date.parse(iso)) / 864e5);
    return d >= QUIET_DAYS ? d : 0;
  };

  // D's primary theme is dark: a page opens dark unless ?theme= names one (the kit's parameter still switches both)
  var applyKit = P.apply;
  P.apply = function () {
    if (!/[?&]theme=(light|dark)(&|$)/.test(location.search)) P.params.theme = 'dark';
    applyKit();
  };

  // D's own words: no spec gives them. Drafts in Hindi, Kannada and Urdu, as lib.js's are. The lens lines are the
  // product's English (web/src/components/story/LensBrief.tsx) with drafted translations.
  var DS = {
    previous: ['Previous', 'पिछली', 'ಹಿಂದಿನದು', 'پچھلی'],
    next: ['Next', 'अगली', 'ಮುಂದಿನದು', 'اگلی'],
    end: ['End', 'अंत', 'ಕೊನೆ', 'اختتام'],
    restOf: ['Today\'s edition, stories {k} to {n}', 'आज का संस्करण, ख़बरें {k} से {n}', 'ಇಂದಿನ ಆವೃತ್ತಿ, ಸುದ್ದಿಗಳು {k} ರಿಂದ {n}', 'آج کا شمارہ، خبریں {k} سے {n}'], // the list after the lead (phase 2b)
    kOfN: ['{k} of {n}', '{n} में से {k}', '{n} ರಲ್ಲಿ {k}', '{n} میں سے {k}'],
    lens: ['Lens', 'लेंस', 'ಲೆನ್ಸ್', 'لینس'],                                                       // the bar's name (DESIGN.md Open items 5)
    readsKofN: ['reads {k} of {n}', '{n} में से {k} पढ़ता है', '{n} ರಲ್ಲಿ {k} ಓದುತ್ತದೆ', '{n} میں سے {k} پڑھتا ہے'],  // the scope
    noneToday: ['No {lens} reading today', 'आज कोई {lens} पढ़ाई नहीं', 'ಇಂದು {lens} ಓದು ಇಲ್ಲ', 'آج کوئی {lens} مطالعہ نہیں'],
    noneHere: ['No {lens} reading for this happening. The Reader brief:', 'इस ख़बर की {lens} पढ़ाई नहीं। Reader संक्षेप:',
      'ಈ ಸುದ್ದಿಗೆ {lens} ಓದು ಇಲ್ಲ. Reader ಸಂಕ್ಷಿಪ್ತ:', 'اس خبر کا {lens} مطالعہ نہیں۔ Reader خلاصہ:'],
    theBrief: ['The brief', 'संक्षेप', 'ಸಂಕ್ಷಿಪ್ತ', 'خلاصہ'],                                      // LensBrief
    lensRead: ['{lens} reading', '{lens} पढ़ाई', '{lens} ಓದು', '{lens} مطالعہ'],                          // LensBrief
    lensSpent: ['Free readings spent', 'मुफ़्त पढ़ाई ख़त्म', 'ಉಚಿತ ಓದುಗಳು ಮುಗಿದಿವೆ', 'مفت مطالعے ختم'],          // a locked lens's description (its name is the radio's)
    locked: ['Locked', 'लॉक', 'ಲಾಕ್', 'مقفل'],                                                     // the word a locked lens shows after its name
    copyFailed: ['Could not copy the link', 'लिंक कॉपी नहीं हो सका', 'ಲಿಂಕ್ ನಕಲಿಸಲಾಗಲಿಲ್ಲ', 'لنک کاپی نہیں ہو سکا'],
    lensFree: ['{n} lens readings a day with a free account', 'मुफ़्त खाते के साथ रोज़ {n} लेंस पढ़ाई', 'ಉಚಿತ ಖಾತೆಯೊಂದಿಗೆ ದಿನಕ್ಕೆ {n} ಲೆನ್ಸ್ ಓದುಗಳು', 'مفت اکاؤنٹ کے ساتھ روزانہ {n} لینس مطالعے'],
    lensThrough: ['Read this story through the {lens} lens:', 'इस ख़बर को {lens} लेंस से पढ़ें:', 'ಈ ಸುದ್ದಿಯನ್ನು {lens} ಲೆನ್ಸ್ ಮೂಲಕ ಓದಿ:', 'اس خبر کو {lens} لینس سے پڑھیں:'],
    signIn: ['Sign in to keep reading', 'पढ़ते रहने के लिए साइन इन करें', 'ಓದುವುದನ್ನು ಮುಂದುವರಿಸಲು ಸೈನ್ ಇನ್ ಮಾಡಿ', 'پڑھتے رہنے کے لیے سائن ان کریں'],
    writing: ['Writing the {lens} reading…', '{lens} पढ़ाई लिखी जा रही है…', '{lens} ಓದು ಬರೆಯಲಾಗುತ್ತಿದೆ…', '{lens} مطالعہ لکھا جا رہا ہے…'],
    // From here, phase 2c's: English in every language, since the web has no translation of them (ruling B7, README 7).
    // said once before a record's reports (ruling M3): no mark on each link, the outlet is named before its headline
    reportsLeave: ['Each headline opens its report on the publisher\'s site.'],
    // spec 02 (What opens from Following; Could not save), verbatim; the state words of a switch (spec 03's on / off; T-046)
    alertsStory: ['Alerts for this story'],
    alertsWhen: ['When a development is reported by 2 or more outlets. At most 3 a day.'],
    unfollow: ['Unfollow'],
    unfollowed: ['Unfollowed.'], // spec 02's message, said (a status) with no Undo: the control in place is the undo
    notSaved: ['That did not save. Try again.'], // in place, an alert, in a head and a row alike (ruling C1): never a toast
    on: ['On'],
    off: ['Off'],
    // ruling R1 1B: a record's corrected line and its Corrections section (DESIGN.md, Numbers)
    corrected: ['Corrected {day}'],
    corrSource: ['The outlet corrected its report.'],
    corrPrism: ['{brand} corrected its own error.']
  };
  function dt(key, vars) { // a number is printed as a count; a name as it is
    var own = DS[key][['en', 'hi', 'kn', 'ur'].indexOf(P.params.lang)], s = own || UI.ltr(DS[key][0]); // one string: English everywhere (README 7)
    vars = Object.assign({ brand: P.brand.name }, vars);
    s = s.replace(/\{(\w+)\}/g, function (_, k) { return typeof vars[k] === 'number' ? P.count(vars[k]) : vars[k]; });
    return own ? s : UI.en(s);
  }
  UI.dt = dt;
  // English in a right-to-left page is isolated left to right (LRI ... PDI), so its full stop stays at its end
  UI.ltr = function (x) { return P.params.lang !== 'en' && P.dirOf(P.params.lang) === 'rtl' ? '\u2066' + x + '\u2069' : x; };
  // An English fallback string in another language's page (ruling X3): it carries the mark, and the element that holds
  // it writes lang="en" (lx), so it is read in an English voice and set at Latin size and leading (tokens.css [lang]:lang(en))
  UI.en = function (x) { var o = new String(x); o.en = true; return o; }; // eslint-disable-line no-new-wrappers
  function lx(x) { return x && x.en ? ' lang="en"' : ''; }
  // a D sentence with a lens's English name in it, isolated (and bold in the lens's hue where o.b)
  function withName(key, name, vars, b) {
    var tag = b ? 'b' : 'bdi';
    return figs(dt(key, Object.assign({ lens: '\u0001' }, vars || {}))).replace('\u0001', '<' + tag + ' lang="en" dir="ltr">' + esc(name) + '</' + tag + '>');
  }

  // ---- The mark and the wordmark (kept as they are: web/src/lib/mark.ts) ----
  var BAND = ['#ef4444', '#f59e0b', '#06b6d4', '#8b5cf6'];
  UI.mark = function () { // the triangle in ink; its band is the mark's own gradient
    var g = id('mk');
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2.18 L22 19.5 L2 19.5 Z" fill="currentColor"/>' +
      '<rect x="2" y="19.5" width="20" height="2.75" fill="url(#' + g + ')"/><defs><linearGradient id="' + g + '" x1="0" y1="0" x2="1" y2="0">' +
      BAND.map(function (c, i) { return '<stop offset="' + (i / 3) + '" stop-color="' + c + '"/>'; }).join('') + '</linearGradient></defs></svg>';
  };
  UI.wordmark = function () { // readPrism.news: "read" and ".news" quiet, Prism heavy; the address isolated
    // one labelled unit, as a logo image is: the address is its name; tokens.css draws the three parts
    return '<a class="wm" href="today.html' + UI.keep() + '" aria-label="read' + esc(P.brand.name) + '.news" lang="en" dir="ltr">' + UI.mark() +
      '<span class="wm-t" data-pre="read" data-post=".news" aria-hidden="true"><span data-name="' + esc(P.brand.name) + '"></span></span></a>';
  };
  // the pane's one soft inner highlight: a diagonal streak, as on window glass (once per document)
  function defs() {
    if (document.getElementById('pane-hi')) return;
    var d = document.createElement('div');
    d.innerHTML = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="pane-hi" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0.14" stop-color="#fff" stop-opacity="0"/><stop offset="0.27" stop-color="#fff" stop-opacity="0.7"/><stop offset="0.36" stop-color="#fff" stop-opacity="0.18"/>' +
      '<stop offset="0.48" stop-color="#fff" stop-opacity="0"/></linearGradient></defs></svg>';
    document.body.appendChild(d.firstChild);
  }

  // ---- Controls ----
  UI.button = function (label, o) { // o: {main, icon, flip, busy, disabled, attrs, cls, href}
    o = o || {};
    var tag = o.href ? 'a' : 'button';
    return '<' + tag + (o.href ? ' href="' + o.href + '"' : ' type="button"') + ' class="btn' + (o.main ? ' btn--main' : '') + (o.cls ? ' ' + o.cls : '') + '"' +
      (o.busy ? ' aria-busy="true"' : '') + (o.disabled ? ' aria-disabled="true"' : '') + (o.attrs || '') + '>' +
      (o.icon ? icon(o.icon, o.flip ? 'i--flip' : '') : '') + '<span' + lx(label) + '>' + esc(label) + '</span></' + tag + '>';
  };
  UI.shareSt = '<span class="share-st" role="status"></span>'; // drawn empty with Share, so its first line is announced
  // Follow (spec 02; ruling R3): outlined everywhere; its word says the state (no aria-pressed), and the story's name
  // completes its accessible name ("Follow {story}"). Its four words share one grid cell, so it is as wide as the longest
  // in every language and never changes size when pressed (ruling M5). state: one of FOLLOW_WORDS (the sheet draws busy)
  var FOLLOW_WORDS = ['follow', 'followingState', 'followBusy', 'unfollowBusy'];
  function followAttrs(w) { // busy: aria-busy and aria-disabled; Following: it opens a dialog (spec 02, What opens)
    return (/Busy$/.test(w) ? ' aria-busy="true" aria-disabled="true"' : '') + (w === 'followingState' ? ' data-on aria-haspopup="dialog" aria-expanded="false"' : '');
  }
  UI.follow = function (story, state, plain) { // plain: a person, subject or place, whose panel holds Unfollow alone (spec 02)
    var w = state || 'follow';
    return '<button type="button" class="btn" data-follow' + (plain ? ' data-plain' : '') + followAttrs(w) + '><span class="fw">' + FOLLOW_WORDS.map(function (k) {
      return '<span data-w="' + k + '"' + (k === w ? ' class="on"' : '') + '>' + esc(t(k)) + '</span>';
    }).join('') + '</span><span class="vh"' + la('en') + '> ' + esc(story) + '</span></button>';
  };
  UI.subjects = function (rows) { // All, then the subjects the rows have, most rows first
    var n = {};
    rows.forEach(function (r) { var k = r.subject.split('.')[0]; n[k] = (n[k] || 0) + 1; });
    return Object.keys(n).sort(function (a, b) { return n[b] - n[a]; });
  };
  function chip(code, sel, name) {
    return '<button type="button" class="chip" data-subject="' + esc(code) + '" aria-pressed="' + (code === sel) + '">' + esc(name || t('subject_' + code)) + '</button>';
  }
  // the whole chips that fit, then `{n} more` (UI.fit). codes: subject codes, or [code, name] for one that is not a subject
  UI.chips = function (codes, sel, label) {
    sel = sel || 'all';
    return '<div class="chips" role="group" aria-label="' + esc(label || t('filter')) + '">' + chip('all', sel, t('all')) +
      codes.map(function (c) { return Array.isArray(c) ? chip(c[0], sel, c[1]) : chip(c, sel); }).join('') +
      '<button type="button" class="chip chip-more" hidden></button></div>';
  };
  UI.field = function (val, cls, h1, err) { // the search field; h1: its label is the page's heading; err: the id of its error line
    var fid = id('q'), lab = '<label class="label" for="' + fid + '">' + esc(t('navSearch')) + '</label>';
    return (h1 ? '<h1>' + lab + '</h1>' : lab) + '<div class="field' + (cls ? ' ' + cls : '') + '">' + icon('search') +
      '<input type="search" id="' + fid + '" placeholder="' + esc(t('searchPlaceholder')) + '" value="' + esc(val) + '" dir="auto"' + (err ? ' aria-invalid="true" aria-describedby="' + err + '"' : '') + '>' +
      (val ? '<button type="button" class="linkish" data-clear>' + esc(t('clear')) + '</button>' : '') + '</div>';
  };
  // A switch (form-inputs.md; ruling B1): the whole row is the control, a button with role="switch"; its name is the
  // label, its sentence the description; the state is the word beside the capsule (On / Off), never the knob's place
  // alone. Only where the press takes effect at once (Following's panel, /you); a choice confirmed later is choice
  // rows. o: {cls (is-focus, is-pressed), attrs}
  UI.switchRow = function (label, desc, on, o) {
    o = o || {};
    var lid = id('swl'), did = id('swd');
    return '<button type="button" class="sw' + (o.cls ? ' ' + o.cls : '') + '" role="switch" aria-checked="' + !!on + '" aria-labelledby="' + lid + '"' +
      (desc ? ' aria-describedby="' + did + '"' : '') + (o.attrs || '') + '><span class="sw-l" id="' + lid + '"' + lx(label) + '>' + esc(label) + '</span>' +
      (desc ? '<span class="sw-d" id="' + did + '"' + lx(desc) + '>' + esc(desc) + '</span>' : '') + '<span class="sw-c" aria-hidden="true"><span class="sw-w"' + lx(dt('on')) + '>' +
      '<span data-w="on"' + (on ? ' class="on"' : '') + '>' + esc(dt('on')) + '</span><span data-w="off"' + (on ? '' : ' class="on"') + '>' + esc(dt('off')) + '</span></span>' +
      '<span class="sw-t"></span></span></button>';
  };
  // A text field (form-inputs.md): the label above, the help under it; an error is words in an alert under the field
  // (ruling R4 4A), never the 2 px edge. The busy line (a polite status) and the alert are in the page from the start,
  // empty, and the words are written into them (ruling X9); an empty one takes no room (tokens.css .tf > p:empty).
  // o: {type, value, help, err (the error line's words), busy (Saving… replaces the help), cls, autocomplete}
  UI.textField = function (label, o) {
    o = o || {};
    var fid = id('tf'), hid = id('tfh'), bid = id('tfb'), eid = id('tfe'), help = o.busy ? null : o.help, desc = [help ? hid : null, bid, eid].filter(Boolean).join(' ');
    return '<div class="tf"' + (o.busy ? ' aria-busy="true"' : '') + '><label class="label" for="' + fid + '"' + lx(label) + '>' + esc(label) + '</label>' +
      '<input class="tf-i' + (o.cls ? ' ' + o.cls : '') + '" id="' + fid + '" type="' + (o.type || 'text') + '" value="' + esc(o.value || '') + '"' +
      (o.autocomplete ? ' autocomplete="' + o.autocomplete + '"' : '') + ' dir="auto" aria-describedby="' + desc + '"' + (o.err ? ' aria-invalid="true"' : '') + (o.busy ? ' readonly' : '') + '>' +
      (help ? '<p class="tf-h" id="' + hid + '"' + lx(help) + '>' + esc(help) + '</p>' : '') +
      '<p class="tf-h" id="' + bid + '" role="status"' + lx(o.busy) + '>' + (o.busy ? esc(o.busy) : '') + '</p>' +
      '<p class="state" id="' + eid + '" role="alert"' + lx(o.err) + '>' + (o.err ? esc(o.err) : '') + '</p></div>';
  };
  // A native select styled as the small field, with the disclosure icon; after: text beside it (a time's zone).
  // opts: [[value, label, lang]]. o: {value, help, after, cls}
  UI.select = function (label, opts, o) {
    o = o || {};
    var fid = id('sel'), hid = id('selh');
    return '<div class="tf"><label class="label" for="' + fid + '"' + lx(label) + '>' + esc(label) + '</label><span class="sel-row"><span class="sel">' +
      '<select id="' + fid + '"' + (o.cls ? ' class="' + o.cls + '"' : '') + (o.help ? ' aria-describedby="' + hid + '"' : '') + '>' + opts.map(function (x) {
        return '<option value="' + esc(x[0]) + '"' + (x[0] === o.value ? ' selected' : '') + (x[2] ? la(x[2]) : '') + '>' + esc(x[1]) + '</option>';
      }).join('') + '</select>' + icon('chevron', 'i--s') + '</span>' + (o.after ? '<span class="facts">' + esc(o.after) + '</span>' : '') + '</span>' +
      (o.help ? '<p class="tf-h" id="' + hid + '"' + lx(o.help) + '>' + esc(o.help) + '</p>' : '') + '</div>';
  };
  // Choice rows (form-inputs.md; rulings B2, B3): the real input visually hidden, the row its label; chosen is the 2 px ink
  // edge, ink and weight 600, and in a multiple choice a check icon too, a run of chosen rows one edge. Never native
  // radios. items: [[value, name, lang, second line]]; legend null: o.titled, the id of the sheet's title, names the group
  UI.choices = function (legend, items, o) { // o: {multi, chosen: [values], desc, name, titled, cls: {value: 'is-focus'}}
    o = o || {};
    var nm = o.name || id('ch'), did = o.desc ? id('chd') : '';
    return '<fieldset class="chs"' + (legend ? '' : ' aria-labelledby="' + o.titled + '"') + (did ? ' aria-describedby="' + did + '"' : '') + '>' + (legend ? '<legend class="label"' + lx(legend) + '>' + esc(legend) + '</legend>' : '') +
      (did ? '<p class="sec-l" id="' + did + '"' + lx(o.desc) + '>' + esc(o.desc) + '</p>' : '') + '<div class="ch-list">' + items.map(function (x) {
        var on = (o.chosen || []).indexOf(x[0]) >= 0, st = (o.cls || {})[x[0]];
        return '<label class="ch' + (st ? ' ' + st : '') + '"><input class="vh" type="' + (o.multi ? 'checkbox' : 'radio') + '" name="' + nm + '" value="' + esc(x[0]) + '"' + (on ? ' checked' : '') + '>' +
          '<span class="ch-t"><span class="ch-l"' + (x[2] ? la(x[2]) : lx(x[1])) + '>' + esc(x[1]) + '</span>' + (x[3] ? '<span class="ch-s"' + lx(x[3]) + '>' + esc(x[3]) + '</span>' : '') + '</span>' +
          icon('check', 'ch-k') + '</label>';
      }).join('') + '</div></fieldset>';
  };

  // ---- Words about a thing ----
  UI.state = function (text, o) { // o: {one: the ring, which means one source; attrs}
    o = o || {};
    return '<p class="state"' + lx(text) + (o.attrs || '') + '>' + (o.one ? '<span class="ring" aria-hidden="true"></span>' : '') + esc(text) + '</p>';
  };
  UI.oneSource = function () { return UI.state(t('oneSource'), { one: true }); };
  function fromStress(x) { var S = P.data().stress; return Object.keys(S).some(function (k) { return S[k] === x; }); }
  UI.test = function (it, h) { return it.test || (h && h.test) || fromStress(it) ? UI.state(t('testContent')) : ''; };
  UI.whose = function (h) { return '<p class="whose">' + esc(h.line) + '</p>'; };
  UI.readMark = function () { return '<span class="read">' + icon('check', 'i--s') + esc(t('read')) + '</span>'; };
  // A headline; the whole block is the link when href is given (null: no link)
  UI.headline = function (h, tag, cls, href) {
    var inner = '<' + tag + ' class="' + cls + '"' + la(h.lang) + '>' + esc(h.text) + '</' + tag + '>';
    return href === null ? inner : '<a class="open" href="' + (href || '#') + '">' + inner + '</a>';
  };
  // the outlet isolated (first-strong isolate), so a right-to-left line keeps the colon where it belongs
  UI.credit = function (ph) { return esc(t('photoCredit', { outlet: '\u2068' + ph.creditOutlet + '\u2069' })); };
  // a cover's photograph that fails: the no-photograph form, and its credit goes with it (ruling M6)
  UI.photoFailed = function (img) {
    var cv = img.closest('.cv');
    cv.classList.add('cv--bare');
    cv.querySelectorAll('.pos .cr').forEach(function (c) { c.remove(); });
    img.parentNode.remove();
  };

  // ---- Lenses: the one place a hue speaks. Each lens its hue, its shape and its name, always together ----
  // Known lenses (web/src/lib/lenses.ts); the set grows: a lens the registry does not know takes the next free slot
  // (slot-5, slot-6); a seventh has its name and no pane until the set is revisited. Reader has no shape (DESIGN.md).
  var SHAPE = { // [the pane, its highlight inset 1.5 px] on a 22 px grid; strokes on half pixels so the 1 px rim lands crisp at 2x
    markets: ['<circle cx="11" cy="11" r="9.5"/>', '<circle cx="11" cy="11" r="8"/>'],
    cyber: ['<rect x="3.5" y="3.5" width="15" height="15" rx="1.5"/>', '<rect x="5" y="5" width="12" height="12" rx="0.5"/>'],
    health: ['<path d="M11 1.5 L20.5 11 L11 20.5 L1.5 11 Z"/>', '<path d="M11 3.6 L18.4 11 L11 18.4 L3.6 11 Z"/>'],
    policy: ['<path d="M6.25 2.77 H15.75 L20.5 11 L15.75 19.23 H6.25 L1.5 11 Z"/>', '<path d="M7 4.07 H15 L19 11 L15 17.93 H7 L3 11 Z"/>'], // founder: a hexagon
    // slots 5 and 6: proposals, open for the founder: a portrait and a landscape rectangle (about 1:2 and 2:1), corners
    // 1.5 px when drawn at 12 px (2.75 on this grid)
    'slot-5': ['<rect x="6.5" y="1.5" width="9" height="19" rx="2.75"/>', '<rect x="8" y="3" width="6" height="16" rx="1.25"/>'],
    'slot-6': ['<rect x="1.5" y="6.5" width="19" height="9" rx="2.75"/>', '<rect x="3" y="8" width="16" height="6" rx="1.25"/>']
  };
  var KNOWN = { // short names and plain lines are the product's (lenses.ts); names and taglines come from the API when it gives them
    reader: { short: 'Reader', name: 'General reader', plain: 'what happened, and why it matters' },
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
  UI.slotOf = slotOf;
  function apiLenses() { return window.DATA_READINGS ? DATA_READINGS.lenses : []; }
  function lensOf(slug, name, o) { // one lens as the bar, the scope and the brief need it
    var k = KNOWN[slug] || {}, api = apiLenses().filter(function (l) { return l.slug === slug; })[0] || {};
    name = name || api.name || k.name || slug;
    return { slug: slug, slot: slotOf(slug), name: name, short: k.short || name.split(/[\s/]+/)[0], plain: k.plain || api.tagline,
      locked: ((o && o.locked) || []).indexOf(slug) >= 0, busy: !!o && o.busy === slug };
  }
  // The lenses a reader can read through: the API's set (/api/v1/lenses), Reader first, the rest in the API's order.
  // o: {locked: [slug], busy: slug}: the reader's state (free readings spent; a reading being written), never data.
  UI.lensSet = function (o) {
    var L = apiLenses(), rest = L.filter(function (l) { return l.slug !== 'reader'; }).map(function (l) { return lensOf(l.slug, l.name, o); });
    return [lensOf('reader', null, o)].concat(rest);
  };
  // SEAM (lens object): the pane — a flat cut piece of coloured glass in the lens's shape; Reader none (its name alone).
  // o: {s: 14 px, no highlight}. Swap this function (and tokens.css's pane and chosen-state blocks) to change the object.
  UI.lensMark = function (slug, o) {
    var slot = slotOf(slug), sh = SHAPE[slot];
    if (!sh) return '';
    return '<svg class="pane' + (o && o.s ? ' s' : '') + '" data-lens="' + slot + '" viewBox="0 0 22 22" aria-hidden="true" focusable="false">' +
      sh[0].replace('/>', ' class="pb"/>') + sh[1].replace('/>', ' class="ph"/>') + '</svg>';
  };
  // the full record behind an item (an edition item carries no readings; the kit holds them on its records)
  function recordOf(it) {
    var D = P.data();
    return [it, D.recordReading, D.record, window.DATA_READINGS && DATA_READINGS.record].filter(function (r) { return r && r.id === it.id && r.readings; })[0] || it;
  }
  function readingOf(it, slug) { return (recordOf(it).readings || []).filter(function (r) { return r.lens === slug; })[0]; }
  UI.readsOf = function (it) { // the professional lenses that read this happening
    return UI.lensSet().slice(1).map(function (l) { return l.slug; }).filter(function (s) { return readingOf(it, s); });
  };
  UI.scopeK = function (slug) { return P.data().edition.filter(function (it) { return readingOf(it, slug); }).length; };
  // "<Lens> reading", one per lens that reads this happening; the chosen lens's shows (tokens.css .lit .lread.on)
  UI.lensRead = function (it) {
    var set = UI.lensSet();
    return '<span class="lreads">' + UI.readsOf(it).map(function (s) {
      var l = set.filter(function (x) { return x.slug === s; })[0];
      return '<span class="lread" data-l="' + s + '" data-lens="' + l.slot + '">' + UI.lensMark(s, { s: 1 }) + '<span>' + withName('lensRead', l.short) + '</span></span>';
    }).join('') + '</span>';
  };

  // ---- The lens state: a reading mode for the day, kept where the kit keeps page state (the address) and for the
  // rest of the day's visit (session storage, keyed by the edition's day). Nothing reorders. ----
  function lensKey() { return 'prism.d.lens:' + P.data().pulledAt.slice(0, 10); }
  UI.lensNow = function () {
    var ok = UI.lensSet().map(function (l) { return l.slug; }), q = new URLSearchParams(location.search).get('lens'), s = null;
    try { s = sessionStorage.getItem(lensKey()); } catch (e) { s = null; } // storage off (private mode, file:// policy): the address alone holds it
    return [q, s].filter(function (x) { return ok.indexOf(x) >= 0; })[0] || 'reader';
  };
  function keepLens(slug) {
    try { sessionStorage.setItem(lensKey(), slug); } catch (e) { /* storage off: the address below still holds it */ }
    var u = new URL(location.href);
    if (slug === 'reader') u.searchParams.delete('lens'); else u.searchParams.set('lens', slug);
    history.replaceState(history.state, '', u);
  }

  // ---- The lens bar: the one glass object. A radio group named Lens: Reader, then each lens; a drop sits over the chosen one.
  // Each radio is named by its visible name (the pane is hidden); locked shows a word and is its description, busy aria-busy ----
  // o.pick: the id of the sheet of lenses; the bar then has a compact form (one control the bar's width: the chosen lens's
  // shape and name and a chevron, opening that sheet), which it takes where the names do not fit (fitBar)
  UI.lensBar = function (o) { // o: {lens, locked, busy, solid, pick}
    o = o || {};
    var set = UI.lensSet(o), cur = o.lens || 'reader', said = '';
    if (set.length < 2) return '';
    return '<div class="bar' + (o.solid ? ' bar--solid' : '') + '" data-lens="' + slotOf(cur) + '"><div class="track" role="radiogroup" aria-label="' + esc(dt('lens')) + '">' +
      '<span class="seat" aria-hidden="true"></span>' + set.map(function (l) {
        var on = l.slug === cur, did = l.locked ? id('lkd') : '';
        if (did) said += '<span class="vh" id="' + did + '">' + esc(dt('lensSpent', { lens: l.short })) + '</span>';
        return '<button type="button" class="lk" role="radio" data-l="' + l.slug + '" data-lens="' + l.slot + '" aria-checked="' + on + '" tabindex="' + (on ? 0 : -1) + '"' +
          (did ? ' aria-describedby="' + did + '"' : '') + (l.busy ? ' aria-busy="true"' : '') + '>' + UI.lensMark(l.slug) + '<span lang="en" dir="ltr">' + esc(l.short) + '</span>' +
          (l.locked ? '<span class="lk-st">' + esc(dt('locked')) + '</span>' + icon('lock', 'i--s') : '') + '</button>';
      }).join('') + '</div>' + said + (o.pick ? '<button type="button" class="lk-one" data-open="' + o.pick + '" aria-haspopup="dialog">' +
        '<span class="vh">' + esc(dt('lens')) + ' </span><span class="lk-one-l"></span>' + icon('chevron', 'i--s') + '</button>' : '') + '</div>';
  };
  // the day at rest; under a lens, its scope, computed from the edition; a lens with nothing today says so
  UI.scope = function () {
    var n = P.data().edition.length;
    return '<p class="scope"><span class="vh scope-say" role="status"></span>' + UI.lensSet().map(function (l) {
      if (l.slug === 'reader') return '<span data-l="reader">' + esc(P.day(P.data().pulledAt)) + '</span>';
      var k = UI.scopeK(l.slug);
      return '<span data-l="' + l.slug + '" data-lens="' + l.slot + '">' + UI.lensMark(l.slug, { s: 1 }) +
        (k ? '<b lang="en" dir="ltr">' + esc(l.short) + '</b> <span class="nw">' + figs(dt('readsKofN', { k: k, n: n })) + '</span>' : withName('noneToday', l.short, {}, true)) + '</span>';
    }).join('') + '</p>';
  };

  // ---- A happening: its count, its languages, its words ----
  // The hero figure and its sentence, read as one sentence; hue only when the chosen lens reads it (.lit), and then
  // "<Lens> reading" under the count, never inside its sentence. Where the sentence ends on the figure, the figure comes last.
  UI.count = function (it) { // one outlet: the count gives way to "One source so far", said once, in its place (R4, R19)
    if (it.outlets === 1) return '<div class="cnt" data-reads="' + UI.readsOf(it).join(' ') + '">' + UI.oneSource() + UI.lensRead(it) + '</div>';
    var k = it.outlets, n = P.count(k), full = t('outletsOfN', { k: k, N: P.data().monitoredOutlets });
    var at = full.search(new RegExp('(^|\\D)' + n + '(?!\\d)')), of = full.replace(new RegExp('(^|\\D)' + n + '(?!\\d)'), '$1').replace(/^[\s,،]+|[\s,،]+$/g, '');
    var after = at > 0 && !full.slice(at + n.length + 1).trim(); // the figure ends the sentence (hi, kn, ur)
    var fig = '<span class="fig-n" dir="ltr">' + esc(n) + '</span>', clause = '<span class="fig-t"><span>' + figs(of) + '</span></span>'; // in the sentence's own order (review L7)
    return '<div class="cnt" data-reads="' + UI.readsOf(it).join(' ') + '"><div class="fig-c" role="img" aria-label="' + esc(full) + '">' +
      (after ? clause + fig : fig + clause) + '</div>' + UI.lensRead(it) + '</div>';
  };
  UI.langs = function (it) { // how many languages, then each named in its own script
    var head = t('outletsLanguages', { k: it.outlets, l: it.languages.length }).split(' · ')[1];
    return '<p class="langs"><b>' + esc(head) + '</b>' + it.languages.map(function (c) {
      return '<span lang="' + esc(c) + '" dir="' + P.dirOf(c) + '">' + esc(P.langName(c)) + '</span>';
    }).join('') + '</p>';
  };
  // an outlet's name: isolated, and lang="en" when it is in Latin letters (the language whoBody gives it), so a Latin
  // name in a Hindi or Urdu line is read in an English voice (a11y M3); a name in another script keeps the line's
  function outletName(name) { return '<bdi' + (/^[\x00-\x7F]+$/.test(name) ? la('en') : '') + '>' + esc(name) + '</bdi>'; }
  function attribution(q) { // speaker, role; then the language (when not the page's), the outlet and the time together
    var who = q.speaker ? '<b>' + esc(q.speaker) + '</b>' + (q.role ? ', ' + esc(q.role) : '') + '<br>' : '';
    var src = [q.lang !== P.params.lang ? '<span' + la(q.lang) + '>' + esc(P.langName(q.lang)) + '</span>' : null, outletName(q.outlet)].filter(Boolean).join(' · ');
    return who + '<bdi>' + src + '</bdi>' + (q.publishedAt ? ' <span class="mono" dir="ltr">' + esc(P.time(q.publishedAt)) + '</span>' : '');
  }
  UI.quote = function (q, label) { // direct speech, verbatim, italic record voice, the opening mark hung; then its attribution
    return '<figure class="qt">' + (label ? '<p class="label">' + esc(label) + '</p>' : '') + '<blockquote' + la(q.lang) + '>“' + esc(q.text) + '”</blockquote>' +
      '<figcaption>' + attribution(q) + '</figcaption></figure>';
  };
  UI.said = function (q) { // reported speech: body text, its label, no marks; the same attribution as a quote
    return '<div class="said"><p' + la(q.lang) + '>' + esc(q.text) + '</p><p class="label">' + esc(t('reportedSpeech')) + '</p><p class="cap">' +
      attribution(q) + '</p></div>';
  };
  UI.progress = function (k, n, o) { // where the reader is: "k of n", End past the last
    var tag = (o && o.tag) || 'p';
    return '<' + tag + ' class="kn">' + esc(k > n ? dt('end') : dt('kOfN', { k: k, n: n })) + '</' + tag + '>';
  };
  // The cover: the photograph dissolving into the ground (or none: the figure grows), the headline, the count,
  // the languages, a quote. o: {k, n (k of n), tag (h2), href (the headline's link; null: none), photo (false: withheld), quote (true: the item's)}
  UI.cover = function (it, o) {
    o = o || {};
    var ph = o.photo !== false && it.photo, h = P.headline(it), cr = ph ? UI.credit(ph) : '', q = o.quote === true ? it.quote : o.quote;
    return '<article class="cv' + (ph ? '' : ' cv--bare') + '">' + (ph ? '<figure class="cv-img"><img src="' + url(ph.url) + '" alt="' + cr + '" width="1200" height="675" onerror="UI.photoFailed(this)"></figure>' : '') + // the alt says the credit; the visible credit is not said again (R5)
      '<div class="cv-t"><p class="pos">' + (o.k ? UI.progress(o.k, o.n, { tag: 'span' }) : '<span></span>') + (ph ? '<span class="cr" aria-hidden="true">' + cr + '</span>' : '') + '</p>' +
      UI.test(it, h) + UI.headline(h, o.tag || 'h2', 'head', o.href === undefined ? null : o.href) + UI.whose(h) + UI.count(it) + UI.langs(it) + (q ? UI.quote(q) : '') + '</div></article>';
  };
  // A row: the headline and whose it is, languages · time, "<Lens> reading" when the chosen lens reads it, then the
  // count and what it counts. Reading order is the headline first; the grid draws the count in the leading column
  // (tokens.css .ri-c). One outlet: no figure; "One source so far" with its ring, once (ruling R4).
  // o: {read, href, tag ('li'; 'div' inside another list item), h (the headline's level, 'h3')}
  UI.row = function (it, o) {
    o = o || {};
    var h = P.headline(it), tag = o.tag || 'li', l = Array.isArray(it.languages) ? it.languages.length : null;
    var meta = [l === null ? null : esc(t('outletsLanguages', { k: it.outlets, l: l }).split(' · ')[1]), '<span class="mono">' + esc(P.time(it.latestPublishedAt)) + '</span>'];
    return '<' + tag + ' class="ri row" data-subject="' + esc(it.subject.split('.')[0]) + '" data-reads="' + UI.readsOf(it).join(' ') + '">' + UI.test(it, h) +
      '<div>' + UI.headline(h, o.h || 'h3', 'row-h', o.href || 'record.html') + UI.whose(h) +
      '<div class="ri-m">' + dots(meta.filter(Boolean)) + UI.lensRead(it) + '</div>' + (it.outlets === 1 ? UI.oneSource() : '') + (o.read ? UI.readMark() : '') + '</div>' + (it.outlets === 1 ? '' :
      '<span class="ri-c" role="img" aria-label="' + esc(t('outletsOfN', { k: it.outlets, N: P.data().monitoredOutlets })) + '"><span class="ri-n" dir="ltr">' + esc(P.count(it.outlets)) +
      '</span><span class="ri-u">' + esc(t('figOutlets', { n: it.outlets })) + '</span></span>') + '</' + tag + '>';
  };
  // one report: its time in the gutter, the outlet (in ink), the headline as printed, linking to it in the same tab.
  // No [n]: no brief prints a citation it would match (ruling R2 2B, an Open item for T-084)
  // leave: the id of the said-once sentence that the publisher's site opens, each link's description (ruling X14)
  UI.reportRow = function (r, leave) {
    return '<li><span class="mono" dir="ltr">' + esc(P.time(r.publishedAt)) + '</span><div><p class="o">' + outletName(r.outlet) +
      '</p><a class="t" href="' + url(r.url) + '"' + la(r.lang) + (leave ? ' aria-describedby="' + leave + '"' : '') + '>' + esc(r.title) + '</a></div></li>';
  };
  UI.reports = function (list) {
    var said = dt('reportsLeave'), lid = id('leave');
    return '<p class="vh" id="' + lid + '"' + lx(said) + '>' + esc(said) + '</p><ol class="reps">' + list.map(function (r) { return UI.reportRow(r, lid); }).join('') + '</ol>';
  };

  // ---- Sections of a record: who reported it, the exact words, the story over days. Ink: a name, a figure, a rule ----
  UI.sectionsOf = function (it, o) { // o.hero: the outlets are the count figure, so `who` does not print them twice
    o = o || {};
    var f = [{ k: 'who', name: t('whoReported'), n: o.hero ? null : it.outlets, unit: t('figOutlets', { n: it.outlets }) }];
    var q = it.quotes ? it.quotes.length : it.quote ? null : 0;
    if (q !== 0) f.push({ k: 'words', name: t('exactWords'), n: q });
    if (it.story) f.push({ k: 'story', name: t('howUnfolded'), n: it.story.developments, unit: t('figDevelopments', { n: it.story.developments }) });
    return f;
  };
  function secNum(f) { return f.n === null || f.n === undefined ? '' : '<span class="sh-n"><b class="fig" dir="ltr">' + esc(P.count(f.n)) + '</b>' + (f.unit ? ' ' + esc(f.unit) : '') + '</span>'; }
  UI.sectionHead = function (f, o) { // a section's name and its figure over a 2 px ink rule; a link when o.href. o: {href, tag, id}
    o = o || {};
    var tag = o.href ? 'a' : (o.tag || 'h2');
    return '<' + tag + ' class="sh"' + (o.id ? ' id="' + o.id + '"' : '') + (o.href ? ' href="' + o.href + '"' : '') + (tag === 'button' ? ' type="button"' : '') +
      '><span class="sh-name"' + la(f.lang) + '>' + esc(f.name) + '</span>' + secNum(f) + '</' + tag + '>';
  };
  UI.section = function (f, body, o) { // o: {id}
    o = o || {};
    var hid = id('sh');
    return '<section class="section" data-sec="' + f.k + '"' + (o.id ? ' id="' + o.id + '"' : '') + ' aria-labelledby="' + hid + '">' +
      UI.sectionHead(f, { id: hid }) + '<div class="sec-body">' + body + '</div></section>';
  };
  UI.strip = function (secs, o) { // each section's figure and unit (or its name), ink; links when o.hrefs
    var hrefs = (o && o.hrefs) || {};
    return '<ul class="strip">' + secs.map(function (f) {
      var inner = f.n === null || f.n === undefined ? '<span' + la(f.lang) + '>' + esc(f.name) + '</span>' : '<b class="fig" dir="ltr">' + esc(P.count(f.n)) + '</b> ' + esc(f.unit || f.name);
      return '<li>' + (hrefs[f.k] ? '<a href="' + hrefs[f.k] + '">' + inner + '</a>' : inner) + '</li>';
    }).join('') + '</ul>';
  };
  UI.moreLink = function (html, href) { // words and the arrow on, as a link (never a heading with nothing under it)
    return '<a class="more-link" href="' + href + '"><span>' + html + '</span>' + icon('back') + '</a>';
  };
  UI.outlets = function (it) { // out of how many; one outlet says so
    return it.outlets === 1 ? UI.oneSource() : '<p class="sec-l">' + figs(t('outletsOfN', { k: it.outlets, N: P.data().monitoredOutlets })) + '</p>';
  };

  // ---- The brief: one layer per lens in one grid cell; the chosen one shows. Ink text, the lens's label and 2 px rule
  // in its hue; who wrote it before what it says (README). A lens that does not read this happening says so ----
  UI.readingsOf = function (it) { return recordOf(it).readings || []; };
  // who wrote it, before what it says. D sets every brief above the reports (the record's list, or the way to it),
  // so a lens's reading says "below" as the summary does, not lib.js's readingNote ("above")
  function writtenFrom(it) {
    var R = recordOf(it), k = Array.isArray(R.reports) ? R.reports.length : R.reports;
    return '<p class="bnote">' + figs(t('summaryNote', { k: k || 0 })) + '</p>';
  }
  function summaryOf(it) { var R = recordOf(it); return R.summary ? writtenFrom(it) + '<p class="bt"' + la('en') + '>' + esc(R.summary) + '</p>' : ''; }
  function layerBody(it, l) {
    var r = l.slug === 'reader' ? null : readingOf(it, l.slug);
    if (l.slug === 'reader') return summaryOf(it);
    if (l.locked) {
      return '<p class="bnote">' + esc(dt('lensFree', { n: LENS_READS_FREE })) + '</p><p class="bt">' + withName('lensThrough', l.short) + ' <span lang="en" dir="ltr">' +
        esc(l.plain || '') + '</span></p><p class="btn-row">' + UI.button(dt('signIn'), { main: true }) + '</p>';
    }
    if (l.busy) return '<p class="bnote" role="status">' + withName('writing', l.short) + '</p>' + UI.loading(1);
    if (!r) return '<p class="bnone">' + withName('noneHere', l.short) + '</p>' + summaryOf(it);
    return writtenFrom(it) + '<p class="bt"' + la('en') + '>' + esc(r.text) + '</p>' +
      ((r.points || []).length ? '<ul class="pts"' + la('en') + '>' + r.points.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' : '');
  }
  function layerHead(l, tag) {
    var name = l.slug === 'reader' ? '<span>' + esc(dt('theBrief')) + '</span>' : '<span lang="en" dir="ltr">' + esc(l.short) + '</span>'; // the short name only: "Finance / Trader" read as jargon
    return '<' + tag + ' class="bl">' + UI.lensMark(l.slug) + name + '</' + tag + '>';
  }
  UI.brief = function (it, o) { // o: {lens (chosen), locked, busy, tag (the label's heading level, h2)}
    o = o || {};
    var cur = o.lens || 'reader';
    return '<section class="brief"><div class="stack" data-cur="' + cur + '">' + UI.lensSet(o).map(function (l) {
      return '<div class="layer' + (l.slug === cur ? ' on' : '') + '" data-l="' + l.slug + '" data-lens="' + l.slot + '">' + layerHead(l, o.tag || 'h2') + layerBody(it, l) + '</div>';
    }).join('') + '</div></section>';
  };

  // ---- The story over days ----
  UI.node = function (e, o) { // a timeline entry: ring for one source, filled for many, always with the words. o: {clock, h ('h3'; 'h4' under a day header)}
    o = o || {};
    var h = P.headline(e);
    return '<li class="tl-e"><span class="node' + (e.outlets === 1 ? ' node--one' : '') + '" aria-hidden="true"></span>' +
      '<p class="facts mono">' + esc(o.clock ? P.time(e.at).slice(-5) : P.time(e.at)) + '</p>' + UI.headline(h, o.h || 'h3', 'row-h', 'record.html') + UI.whose(h) +
      (e.outlets === 1 ? UI.oneSource() : '<p class="facts">' + figs(e.languages && e.languages.length ? t('countSentence', { k: e.outlets, l: e.languages.length })
        : P.count(e.outlets) + ' ' + t('figOutlets', { n: e.outlets })) + '</p>') + '</li>'; // no language data: the outlets alone
  };
  // The story header's four figures, each with its label; not counted: the words alone. Days and developments are links
  // (o.hrefs); outlets and languages open the Who reported it panel (spec 06) when o.panel names it, else links too.
  UI.figures = function (S, o) {
    o = o || {};
    var f = [[S.daysRunning, 'figDays'], [S.developments, S.status === 'provisional' ? 'figReports' : 'figDevelopments'], [S.outlets, 'figOutlets'],
      [S.languages && S.languages.length, 'figLanguages']];
    return '<p class="label">' + esc(t('whereItStands')) + '</p><div class="figs">' + f.map(function (x, i) {
      var ok = Number.isInteger(x[0]), tag = !ok ? 'div' : i > 1 && o.panel ? 'button type="button" data-open="' + o.panel + '" aria-haspopup="dialog"' : 'a href="' + ((o.hrefs || [])[i] || '#') + '"';
      return '<' + tag + ' class="figure">' + (ok ? '<b class="fn" dir="ltr">' + esc(P.count(x[0])) + '</b>' : '') + // not counted: the words alone, no dash (R21)
        '<span class="fu">' + esc(t(x[1], { n: ok ? x[0] : 2 })) + '</span>' + (ok ? '' : '<span class="facts">' + esc(t('notCounted')) + '</span>') + '</' + tag.split(' ')[0] + '>';
    }).join('') + '</div>';
  };

  // ---- The edition: Previous · k of n · Next at the end of a happening (in the page, not pinned), the End ----
  UI.seqFoot = function (k, n, o) { // o: {prev, next: addresses}
    o = o || {};
    return '<nav class="seqfoot" aria-label="' + esc(t('listName', { n: n })) + '">' + UI.button(dt('previous'), { icon: 'back', flip: true, href: o.prev || '#', disabled: k <= 1 }) +
      UI.progress(k, n, { tag: 'span' }) + UI.button(k >= n ? dt('end') : dt('next'), { main: true, href: o.next || '#' }) + '</nav>';
  };
  UI.endBlock = function (D) {
    var n = D.edition.length;
    return '<section class="end" aria-labelledby="end-h"><h2 id="end-h">' + esc(t('upToDate')) + '</h2>' +
      '<p class="facts">' + dots(figs(t('endCount', { n: n, time: P.time(D.pulledAt) })).split(' · ')) + '</p>' +
      '<p class="body">' + esc(t('followPrompt')) + '</p><div class="btn-row">' + UI.button(t('tellMe'), { main: true }) +
      '</div></section>'; // Share is the top bar's (spec 06 rule 10)
  };

  // ---- Sheet (panel), toast, loading, empty, error: solid surfaces, lighter than the ground; no glass ----
  // o: {static: drawn open on the component sheet; lang: the title's; cls; anchor: spec 02's non-modal form (no Close,
  // no region: Escape, a press outside and focus leaving close it); acts: a task sheet's actions, after the scrolling body, always in view; one
  // that dismisses it carries data-close, and then the head has no Close (one close) and focus starts on the title;
  // hid: the title's id, when the body needs it (a choice group the title names)}. The body is a Tab stop, a region named
  // by the title, only while it scrolls (UI.scrollStop; ruling X15)
  UI.panel = function (pid, title, body, o) {
    o = o || {};
    var hid = o.hid || id('ph'), oneClose = o.anchor || (o.acts && /data-close/.test(o.acts));
    return '<dialog class="panel' + (o.static ? ' panel--static' : '') + (o.anchor ? ' panel--anchor' : '') + (o.cls ? ' ' + o.cls : '') + '"' + (pid ? ' id="' + pid + '"' : '') +
      ' aria-labelledby="' + hid + '"' + (o.static ? ' open' : '') + '><div class="panel-head"><h2 class="sec-h" id="' + hid + '"' + (la(o.lang) || lx(title)) + (oneClose && !o.anchor && !o.static ? ' tabindex="-1" autofocus' : '') + '>' + esc(title) + '</h2>' +
      (oneClose ? '' : UI.button(t('close'), { icon: 'close', attrs: ' data-close' })) + '</div>' +
      '<div class="panel-body">' + body + '</div>' +
      (o.acts ? '<div class="panel-acts">' + o.acts + '</div>' : '') + '</dialog>';
  };
  // What opens from Following (spec 02): the alerts switch, then Unfollow, the outlined button it is in every panel (an
  // action, not a choice; ruling X10)
  UI.followBody = function (on) { // on null: no switch (a person, subject or place: spec 02)
    return (on === null ? '' : UI.switchRow(dt('alertsStory'), dt('alertsWhen'), on)) + UI.button(dt('unfollow'), { attrs: ' data-unfollow' });
  };
  UI.scrollStop = function (b) {
    var on = b.scrollHeight > b.clientHeight;
    if (on) { b.tabIndex = 0; b.setAttribute('role', 'region'); b.setAttribute('aria-labelledby', b.closest('dialog').getAttribute('aria-labelledby')); }
    else ['tabindex', 'role', 'aria-labelledby'].forEach(function (a) { b.removeAttribute(a); });
  };
  UI.whoBody = function (S) { // Who reported it, grouped by language, each group's count; not counted: the words alone
    if (!S.outletsByLanguage) return '<p class="facts">' + esc(t('notCounted')) + '</p>'; // the words alone, no dash (R21)
    return S.outletsByLanguage.map(function (g) {
      return '<div class="group"><h3 class="label"' + la(g.lang) + '>' + esc(P.langName(g.lang)) + ' <b class="fig" dir="ltr">' + esc(P.count(g.outlets.length)) + '</b></h3><ul>' +
        g.outlets.map(function (x) { return '<li><span' + la('en') + '>' + esc(x.name) + '</span><span class="facts">' + figs(P.count(x.reports) + ' ' + t('figReports', { n: x.reports })) + '</span></li>'; }).join('') + '</ul></div>';
    }).join('');
  };
  UI.toast = function (text, o) { return '<p class="toast' + (o && o.static ? ' toast--static' : '') + '" role="status" aria-live="polite">' + (text ? icon('check', 'i--s') + esc(text) : '') + '</p>'; };
  // An area's one live region: drawn empty, its words written SAY_MS later (UI.fit), so it is announced; a region
  // created with its words often is not (a11y H2). html: escaped markup; cls: 'vh' (read, not shown); role: status or alert; attrs (lang)
  UI.status = function (html, cls, role, attrs) { return '<p class="' + (cls || 'vh') + '" role="' + (role || 'status') + '"' + (attrs || '') + ' data-say="' + esc(html) + '"></p>'; };
  // still blocks the shape of a row, busy, hidden from assistive technology; the area's status says Loading (no status inside)
  UI.loading = function (n) {
    var one = '<span aria-hidden="true"><i class="skel" style="width:92%;height:1.4em"></i><i class="skel" style="width:64%;height:1.4em;margin-top:6px"></i><i class="skel" style="width:40%;margin-top:12px"></i></span>';
    return '<div class="loading" aria-busy="true">' + new Array(n + 1).join(one) + '</div>';
  };
  UI.loadingSay = function () { return UI.status(esc(t('loading'))); };
  // the visible sentence is plain (text voice, ink: one empty form, R14); its words also go to the area's hidden status
  UI.empty = function (key, vars) { var w = esc(t(key, vars)); return '<p class="body msg">' + w + '</p>' + UI.status(w); };
  // the sentence into an alert drawn empty; Try again stays and turns busy in place (onClick, data-retry; a11y H4)
  UI.error = function (key) { return '<div class="msg">' + UI.status(esc(t(key)), 'state', 'alert') + UI.button(t('tryAgain'), { attrs: ' data-retry' }) + '</div>'; };

  // ---- Navigation and the page shell ----
  var DEST = [['today', 'navToday', 'today.html'], ['stories', 'navStories', '#'], ['search', 'navSearch', 'search.html'], ['following', 'navFollowing', '#'], ['you', 'navYou', '#']];
  // more: a Menu at the row's end for the destinations that do not fit (fitDests); the masthead's row only
  UI.dests = function (o, more) { // the five as words: under the wordmark on a phone, along the masthead from 1024
    return '<ul class="dests">' + DEST.map(function (d) {
      var cur = d[0] === o.current, moved = d[0] === 'following' ? P.data().followingMoved : 0, c = moved ? { visible: P.count(moved), name: P.navCount(moved).name } : null; // the number itself, never capped (DESIGN.md)
      return '<li><a class="dest' + (o.focus === d[0] ? ' is-focus' : '') + '" href="' + d[2] + '"' + (cur ? ' aria-current="page"' : '') +
        (c ? ' aria-label="' + esc(c.name) + '"' : '') + '>' + esc(t(d[1])) + (c ? '<span class="dest-n" aria-hidden="true" dir="ltr">' + esc(c.visible) + '</span>' : '') + '</a></li>';
    }).join('') + (more ? '<li class="dest-more" hidden><button type="button" class="dest" data-open="menu" aria-haspopup="dialog">' + icon('menu', 'i--s') + esc(t('menu')) +
      '</button></li>' : '') + '</ul>';
  };
  // the way back, named; it keeps the page's theme, language and lens. href: where it goes when not the key's page
  UI.back = function (key, href) {
    var to = href || (key === 'backToday' ? 'today.html' + UI.keep() : key === 'backSearch' ? 'search.html' + UI.keep() : '#');
    return '<a class="tb" href="' + esc(to) + '">' + icon('back', 'i--flip') + '<span>' + esc(t(key)) + '</span></a>';
  };
  // The wordmark, the day or the lens's scope, the five; from 1024 the bar docks at its end. On a record page on a
  // phone the five are behind Menu (README record §1), which opens them as a sheet.
  UI.mast = function (o, bar) {
    return '<header class="mast"><div class="mast-row">' + UI.wordmark() + UI.scope() + '<button type="button" class="tb mast-menu" data-open="menu" aria-haspopup="dialog">' +
      icon('menu') + '<span>' + esc(t('menu')) + '</span></button></div><nav class="dests-nav" aria-label="' + esc(t('navLabel')) + '">' +
      UI.dests(o, true) + '</nav><div class="mast-bar">' + (bar || '') + '</div></header>';
  };
  UI.menu = function (o) { // the sheet Menu opens: the five, one a line
    return UI.panel('menu', t('menu'), '<nav aria-label="' + esc(t('navLabel')) + '">' + UI.dests(o) + '</nav>');
  };
  UI.tbar = function (o) { // a record's top: the way back (o.back, o.backHref), k of n (o.pos, markup), Share
    return '<div class="tbar">' + UI.back(o.back || 'backToday', o.backHref) + (o.pos || '') + '<button type="button" class="tb" data-share>' + icon('share') + '<span>' + esc(t('share')) + '</span></button>' + UI.shareSt + '</div>'; // a div: the masthead is the page's one banner (a11y M1)
  };
  // o: {kind: 'app'|'record', current, back, pos, main, rail, detail, detailLabel, foot, lens, locked}
  UI.page = function (o) {
    var cur = o.lens || UI.lensNow(), bar = function () { return UI.lensBar({ lens: cur, locked: o.locked, pick: 'lenses' }); };
    // the dock comes straight after the masthead and the top bar, so the bar is the next Tab stop; tokens.css shows it after main
    return '<div class="shell" data-kind="' + (o.kind || 'app') + '" data-lens-root data-keep data-lens="' + slotOf(cur) + '" data-cur="' + cur + '">' +
      '<a class="skip" href="#main">' + esc(t('skip')) + '</a>' + UI.mast(o, bar()) + (o.kind === 'record' ? UI.tbar(o) : '') +
      '<div class="shell-grid"><div class="rail"><div class="rail-more">' + (o.rail || '') + '</div></div>' +
      '<div class="col"><div class="dock">' + bar() + '</div><main id="main" class="page" tabindex="-1">' + o.main + '</main>' + (o.foot || '') + UI.footer() + '</div>' +
      '<aside class="detail" aria-label="' + esc(o.detailLabel || t('whoReported')) + '">' + (o.detail || '') + '</aside></div>' + UI.toast('') + UI.menu(o) +
      UI.panel('lenses', dt('lens'), UI.lensBar({ lens: cur, locked: o.locked, solid: true })) + '</div>';
  };
  var FOOT = ['help', 'grievance', 'corrections', 'sources', 'privacy', 'terms'];
  UI.footLine = function () { var at = P.data().pulledAt; return '<p class="facts">' + esc(t('footLine', { when: P.day(at) + ' ' + P.time(at) })) + '</p>'; };
  UI.footer = function () {
    return '<footer class="foot"><ul class="foot-links">' + FOOT.map(function (k) { return '<li><a href="#">' + esc(t(k)) + '</a></li>'; }).join('') + '</ul>' +
      UI.footLine() + '<div class="font-warn"></div></footer>';
  };

  // ---- Behaviour: choosing a lens ----
  function reduced() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  // The drop over the chosen segment (offsetLeft is physical, so a mirrored bar needs nothing more). Its travel is a CSS
  // transition on translate, so a second tap retargets it mid-flight; the stretch is added here.
  function seat(b, instant) {
    var on = b.querySelector('.lk[aria-checked="true"]'), st = b.querySelector('.seat');
    if (!on || !st) return;
    var x = on.offsetLeft, from = st._x, ms = parseFloat(getComputedStyle(b).getPropertyValue('--t-seat')) || 0;
    st.style.width = on.offsetWidth + 'px';
    st.style.translate = x + 'px ' + on.offsetTop + 'px'; // offsetTop: the sheet lists the lenses one a line
    st._x = x;
    if (!instant && from != null && from !== x && ms && st.animate) stretch(st, Math.abs(x - from) / on.offsetWidth, ms);
  }
  // It stretches along its travel and relaxes as it lands, volume kept (sx·sy ≈ 1), from whatever scale it has now:
  // 0.10 + 0.06 a segment travelled, at most 0.26
  var STRETCH_EASE = 'cubic-bezier(0.3, 0, 0.4, 1)';
  function stretch(st, segs, ms) {
    var s = Math.min(0.26, 0.1 + 0.06 * segs), now = getComputedStyle(st).scale.split(' ').map(Number), sx = now[0] || 1, sy = now[1] || sx;
    if (st._s) st._s.cancel();
    st._s = st.animate([{ scale: sx + ' ' + sy }, { scale: (1 + s) + ' ' + 1 / (1 + s), offset: 0.3, easing: STRETCH_EASE },
      { scale: (1 - s * 0.18) + ' ' + (1 + s * 0.12), offset: 0.68, easing: STRETCH_EASE }, { scale: '1 1' }], { duration: ms, easing: 'cubic-bezier(0.2, 0, 0.3, 1)' });
  }
  function settle(st) {
    if (st._a) { st._a.onfinish = null; st._a.cancel(); st._a = null; }
    st.querySelectorAll('.layer').forEach(function (x) { x.classList.remove('in'); x.classList.toggle('on', x.dataset.l === st.dataset.cur); });
  }
  // The new reading spreads from the chosen pane like dye through water: a soft radial mask, inside the brief's own cell.
  function diffuse(st, slug, from, instant) {
    if (st.dataset.cur === slug) { if (!st._a) settle(st); return; }
    settle(st);
    st.dataset.cur = slug;
    var next = st.querySelector('.layer[data-l="' + slug + '"]'), cs = getComputedStyle(st), ms = parseFloat(cs.getPropertyValue('--t-diffuse')) || 0;
    if (!next || instant || !from || !ms || !next.animate) { settle(st); return; }
    next.classList.add('on', 'in');
    var r = st.getBoundingClientRect(), p = from.getBoundingClientRect(), x = p.left + p.width / 2 - r.left, y = p.top + p.height / 2 - r.top;
    var far = Math.max(Math.hypot(x, y), Math.hypot(r.width - x, y), Math.hypot(x, r.height - y), Math.hypot(r.width - x, r.height - y));
    var near = Math.hypot(Math.max(0, -x, x - r.width), Math.max(0, -y, y - r.height)), edgeW = parseFloat(cs.getPropertyValue('--diffuse-edge')) || 0;
    next.style.setProperty('--x', x + 'px');
    next.style.setProperty('--y', y + 'px');
    st._a = next.animate([{ '--r': near + 'px' }, { '--r': (far + edgeW + 8) + 'px' }], { duration: ms, easing: cs.getPropertyValue('--ease-diffuse').trim() || 'ease-out' });
    st._a.onfinish = function () { st._a = null; settle(st); };
  }
  // scope: a [data-lens-root] (the page's shell, or a sheet demo). from: the pane the change spreads from
  function setLens(scope, slug, from, instant) {
    instant = instant || reduced();
    if (instant) scope.classList.add('snap');
    scope.dataset.cur = slug;
    scope.dataset.lens = slotOf(slug);
    scope.querySelectorAll('.bar').forEach(function (b) {
      b.dataset.lens = slotOf(slug);
      b.querySelectorAll('.lk').forEach(function (k) { var on = k.dataset.l === slug; k.setAttribute('aria-checked', String(on)); k.tabIndex = on ? 0 : -1; });
      var one = b.querySelector('.lk-one'), ck = b.querySelector('.lk[aria-checked="true"]');
      if (one && ck) { // the compact control carries the chosen lens: its shape, name, locked word and states
        one.querySelector('.lk-one-l').innerHTML = ck.innerHTML;
        ['aria-describedby', 'aria-busy'].forEach(function (a) { if (ck.hasAttribute(a)) one.setAttribute(a, ck.getAttribute(a)); else one.removeAttribute(a); });
      }
      seat(b, instant);
    });
    scope.querySelectorAll('.scope').forEach(function (sc) { // one text node is announced; the stacked lines only show
      sc.querySelectorAll(':scope > [data-l]').forEach(function (x) { var on = x.dataset.l === slug; x.classList.toggle('on', on); x.setAttribute('aria-hidden', 'true'); if (on) sc.dataset.say = x.textContent; });
      var say = sc.querySelector('.scope-say');
      if (say && say.textContent !== sc.dataset.say) say.textContent = sc.dataset.say;
    });
    scope.querySelectorAll('[data-reads]').forEach(function (f) {
      var on = f.dataset.reads.split(' ').indexOf(slug) >= 0;
      f.classList.toggle('lit', on);
      f.querySelectorAll('.lread').forEach(function (x) { x.classList.toggle('on', on && x.dataset.l === slug); });
    });
    scope.querySelectorAll('.stack').forEach(function (st) { diffuse(st, slug, from, instant); });
    if (instant) requestAnimationFrame(function () { requestAnimationFrame(function () { scope.classList.remove('snap'); }); });
  }
  UI.setLens = setLens;
  function choose(k, instant, keep) {
    var scope = k.closest('[data-lens-root]');
    if (!scope) return;
    setLens(scope, k.dataset.l, k.querySelector('.pane') || k, instant); // Reader has no pane: it spreads from the segment
    if (keep && scope.hasAttribute('data-keep')) keepLens(k.dataset.l);
  }
  function onKey(e, keep) { // a radio group: arrows move and choose, in reading order (mirrored right to left); Home, End
    var k = e.target.closest && e.target.closest('.lk');
    if (!k || e.altKey || e.metaKey || e.ctrlKey) return; // Alt+Left is the browser's back
    var ks = [].slice.call(k.parentNode.querySelectorAll('.lk')), i = ks.indexOf(k), rtl = getComputedStyle(k).direction === 'rtl';
    var step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: 1, ArrowUp: -1 }[e.key];
    var nx = e.key === 'Home' ? ks[0] : e.key === 'End' ? ks[ks.length - 1] : step ? ks[(i + step + ks.length) % ks.length] : null;
    if (!nx) return;
    e.preventDefault();
    e.stopPropagation(); // the edition's own arrow keys (ui-today.js) listen on the document
    nx.focus();
    choose(nx, true, keep);
  }

  // ---- Behaviour: chips, panels, clear, share, follow; fitting ----
  var TOAST_MS = 5000; // glass-and-motion.md: a toast stays 4–6 s
  function toast(root, text) {
    var el = root.querySelector('.toast:not(.toast--static)') || document.querySelector('.toast:not(.toast--static)');
    if (!el) return;
    el.innerHTML = icon('check', 'i--s') + '<span' + lx(text) + '>' + esc(text) + '</span>';
    el.classList.add('is-on');
    clearTimeout(el.timer);
    el.timer = setTimeout(function () {
      el.classList.remove('is-on');
      el.timer = setTimeout(function () { el.textContent = ''; }, parseFloat(getComputedStyle(el).getPropertyValue('--t-toast-out')) || 0);
    }, TOAST_MS);
  }
  // a chip shows its group alone; All shows everything. Where the page has groups ([data-group], search's kinds) a chip
  // names a group; else it names a subject and filters rows
  function select(scope, code) {
    var groups = scope.querySelectorAll('[data-group]');
    scope.querySelectorAll('.chip[data-subject]').forEach(function (c) { c.setAttribute('aria-pressed', String(c.dataset.subject === code)); });
    if (groups.length) groups.forEach(function (g) { g.hidden = code !== 'all' && g.dataset.group !== code; });
    else scope.querySelectorAll('.row[data-subject]').forEach(function (r) { r.hidden = code !== 'all' && r.dataset.subject !== code; });
  }
  // Follow: busy in place (its word, aria-busy, aria-disabled; focus stays), then Following and the toast with no
  // control (DESIGN.md; ruling R3 3C). D has no request, so the busy word shows FOLLOW_MS
  var FOLLOW_MS = 600;
  function followSet(el, w) {
    el.querySelectorAll('.fw > span').forEach(function (s) { s.classList.toggle('on', s.dataset.w === w); });
    var busy = /Busy$/.test(w), on = w === 'followingState';
    ['aria-busy', 'aria-disabled'].forEach(function (a) { if (busy) el.setAttribute(a, 'true'); else el.removeAttribute(a); });
    el.toggleAttribute('data-on', on);
    if (on) { el.setAttribute('aria-haspopup', 'dialog'); el.setAttribute('aria-expanded', 'false'); } else { el.removeAttribute('aria-haspopup'); el.removeAttribute('aria-expanded'); }
  }
  UI.followSet = followSet;
  function follow(root, el) {
    if (el.getAttribute('aria-busy') === 'true') return;
    if (el.hasAttribute('data-on')) { UI.openFollowing(root, el); return; }
    followSet(el, 'followBusy');
    setTimeout(function () { followSet(el, 'followingState'); toast(root, t('followingState')); }, FOLLOW_MS);
  }
  // The panel's Unfollow: busy in place, then Follow again and the toast "Unfollowed." with no control (the control in
  // place is the undo). The story's alert setting is kept, so a re-follow restores it (ruling C2)
  function unfollow(root, el) {
    followSet(el, 'unfollowBusy');
    setTimeout(function () { followSet(el, 'follow'); toast(root, dt('unfollowed')); }, FOLLOW_MS);
  }
  // Pressing Following opens spec 02's panel: at compact (under 600, spec 05) the modal sheet, named by the story, with
  // Close; from medium the non-modal panel anchored under the control, next in tab order, closing on Escape, on a press
  // outside and when focus leaves it. aria-expanded says it is open; focus starts on the switch and returns to the control
  var MEDIUM = 600; // spec 05's medium size class: layout.css's @container page (600px <= width), component.shell.breakpoint.medium
  UI.openFollowing = function (root, el) {
    var open = el.nextElementSibling;
    if (open && open.matches('dialog.panel--anchor[open]')) { open.close(); return; } // a second press closes it
    var anchor = window.innerWidth >= MEDIUM, story = el.querySelector('.vh').textContent.trim(), w = document.createElement('div');
    w.innerHTML = UI.panel(null, story, UI.followBody(el.hasAttribute('data-plain') ? null : el.dataset.alerts === 'on'), { anchor: anchor, lang: 'en' });
    var d = w.firstChild;
    d.opener = el;
    el.setAttribute('aria-expanded', 'true');
    if (anchor) { el.after(d); d.show(); place(d, el); } else { (el.closest('.shell') || root).appendChild(d); d.showModal(); UI.scrollStop(d.querySelector('.panel-body')); }
    var outside = function (e) {
      if (d.contains(e.target) || el.contains(e.target)) return; // a press on the control is its own: the second press closes
      if (e.target.closest && e.target.closest('a,button,input,select,textarea,[tabindex]')) d.opener = null; // the press goes where it was aimed
      d.close();
    };
    var gone = new AbortController(); // the document's and the window's listeners go with the panel, on one path
    if (anchor) {
      document.addEventListener('pointerdown', outside, { capture: true, signal: gone.signal });
      window.addEventListener('resize', function () { d.close(); }, { signal: gone.signal }); // placed once: a resize closes it, never misplaces it
      d.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); d.close(); } });
      // focus leaving closes it, but not to the control: the control's own press then closes it (ruling X4)
      d.addEventListener('focusout', function (e) { var to = e.relatedTarget; if (to && !d.contains(to) && !el.contains(to)) { d.opener = null; d.close(); } });
    }
    d.addEventListener('close', function () { // the document's capture listener has returned focus already
      gone.abort();
      var again = el.nextElementSibling && el.nextElementSibling.matches('dialog.panel--anchor[open]'); // a newer panel is open
      if (el.hasAttribute('aria-haspopup') && !again) el.setAttribute('aria-expanded', 'false'); // not after an Unfollow (it is Follow again)
      d.remove();
    });
    d.querySelector('[role="switch"], [data-unfollow]').focus(); // the switch comes first where there is one
  };
  // under its control, its start on the control's start (mirrored right to left), kept inside the page's gutters
  function place(d, el) {
    var a = el.getBoundingClientRect(), op = d.offsetParent, o = (op && op !== document.body ? op : document.documentElement).getBoundingClientRect();
    var g = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gutter')) || 0, vw = document.documentElement.clientWidth, wd = d.offsetWidth;
    var x = getComputedStyle(el).direction === 'rtl' ? a.right - wd : a.left;
    x = Math.max(g, Math.min(x, vw - wd - g));
    d.style.left = (x - o.left) + 'px';
    d.style.top = (a.bottom - o.top + parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--s-2'))) + 'px';
  }
  function toggle(sw) { // a switch: its state and its word (the board's other forms are inputs, which the browser toggles)
    var on = sw.getAttribute('aria-checked') !== 'true';
    sw.setAttribute('aria-checked', String(on));
    sw.querySelectorAll('.sw-w > span').forEach(function (s) { s.classList.toggle('on', s.dataset.w === (on ? 'on' : 'off')); });
    var d = sw.closest('dialog');
    if (d && d.opener && d.opener.hasAttribute('data-follow')) d.opener.dataset.alerts = on ? 'on' : 'off'; // the story's own setting
  }
  // Share says what happened beside itself: a status line, or an alert when the copy failed; cleared on the next action
  function shared(el) {
    var st = el.nextElementSibling;
    return function (ok) { st.innerHTML = ok ? esc(t('linkCopied')) : '<span role="alert" data-open-string="T-046">' + esc(dt('copyFailed')) + '</span>'; };
  }
  function share(el) {
    var say = shared(el);
    if (!navigator.clipboard) { setTimeout(function () { say(false); }); return; }
    navigator.clipboard.writeText(location.href).then(function () { say(true); }, function () { say(false); });
  }
  // Try again: busy and disabled in place (focus stays on it); D has no request, so after RETRY_MS the screen's own
  // 'retry' handler draws the loaded state and moves focus to the region's first visible heading. A failure would leave it as it was
  var RETRY_MS = 600;
  function retry(root, el) {
    if (el.getAttribute('aria-busy') === 'true') return;
    el.setAttribute('aria-busy', 'true'); el.setAttribute('aria-disabled', 'true');
    setTimeout(function () { root.dispatchEvent(new CustomEvent('retry')); }, RETRY_MS);
  }
  function offBox(d, e) { var r = d.getBoundingClientRect(); return e.clientX < r.left || e.clientX >= r.right || e.clientY < r.top || e.clientY >= r.bottom; }
  var scrimPressed = null; // the modal sheet whose scrim the current press began on
  function onDown(e) { var d = e.target; scrimPressed = d.matches && d.matches('dialog.panel:modal') && offBox(d, e) ? d : null; }
  function onClick(root, e, keep) {
    var dg = e.target;
    // a press on the scrim (outside the sheet's box) closes it (ruling R9), only when it began there: a drag from inside
    // the sheet released on the scrim keeps it open (ruling X4)
    if (dg.matches && dg.matches('dialog.panel:modal')) { if (scrimPressed === dg && offBox(dg, e)) dg.close(); return; }
    var el = e.target.closest('.lk,[data-open],[data-close],.chip[data-subject],.chip-more,[data-share],[data-clear],[data-follow],[data-retry],.sw[role="switch"],[data-unfollow]');
    root.querySelectorAll('.share-st').forEach(function (s) { if (s.previousElementSibling !== el) s.textContent = ''; });
    if (!el) return;
    if (el.classList.contains('lk')) { // a keyboard press (detail 0) swaps at once; in the sheet of lenses a tap, Enter or Space also closes it
      choose(el, e.detail === 0, keep);
      if (el.closest('dialog')) el.closest('dialog').close();
    }
    else if (el.hasAttribute('data-open')) { // a closed sheet has no layout, so its bar's drop is placed as it opens
      var d = document.getElementById(el.dataset.open);
      if (!d) return; // the component sheet's compact demos have no sheet to open
      d.opener = el; d.showModal(); d.querySelectorAll('.bar').forEach(function (b) { seat(b, true); });
      d.querySelectorAll('.panel-body').forEach(UI.scrollStop);
    }
    else if (el.hasAttribute('data-follow')) follow(root, el);
    else if (el.matches('.sw[role="switch"]')) toggle(el);
    else if (el.hasAttribute('data-unfollow')) { var pd = el.closest('dialog'), ctl = pd && pd.opener; if (pd) pd.close(); if (ctl) unfollow(root, ctl); }
    else if (el.hasAttribute('data-retry')) retry(root, el);
    else if (el.hasAttribute('data-clear')) { var q = el.parentNode.querySelector('input'); q.value = ''; q.focus(); }
    else if (el.classList.contains('chip-more')) { // the row opens; focus goes to the first chip it revealed
      var first = el.parentNode.querySelector('.chip[data-subject][hidden]');
      el.parentNode.setAttribute('data-wrap', ''); UI.fitChips(el.parentNode);
      if (first) first.focus();
    }
    else if (el.hasAttribute('data-close')) el.closest('dialog').close();
    // ponytail: no system share sheet on a static page; the link is copied and the line by the control says so
    else if (el.hasAttribute('data-share')) share(el);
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
  // the compact form where the names do not fit the bar: measured, not a breakpoint (320 with five, 200% text, long names)
  // Under 1024 a bar in the masthead (medium, under 480 px high: layout.css) is always the compact form, as at the row's end
  function fitBar(b) {
    if (!b.querySelector('.lk-one')) return;
    delete b.dataset.compact;
    var t = b.querySelector('.track'), mast = b.closest('.mast-bar') && b.offsetParent && (b.closest('.shell') || document.body).clientWidth < DESK; // not the hidden copy
    if (mast || (t && t.scrollWidth > t.clientWidth + 1)) b.dataset.compact = '';
  }
  // the destinations that fit, then Menu for the rest: none is cut and the row never scrolls sideways. Hidden from the end;
  // then any later one that fits comes back (Kannada: You fits where Following does not), and a hidden count rides on Menu.
  // Compact only: from MEDIUM the five are never behind Menu; they take a line of their own instead (layout.css)
  var FIT_GUARD = 1, DESK = 1024; // px; DESK is tokens.css's @container page (min-width: 1024px)
  function fitDests(d) {
    var more = d.querySelector('.dest-more'), menu = more && more.querySelector('.dest');
    if (!more) return;
    var lis = [].slice.call(d.children).filter(function (li) { return li !== more; }), cs = getComputedStyle(d);
    // over: the shown items' span, in sub-pixels, leaves under FIT_GUARD of the row's content box (rounding never clips one)
    var over = function () {
      var r = [].filter.call(d.children, function (li) { return !li.hidden; }).map(function (li) { return li.getBoundingClientRect(); });
      var span = Math.max.apply(0, r.map(function (x) { return x.right; })) - Math.min.apply(0, r.map(function (x) { return x.left; }));
      return span > d.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - FIT_GUARD;
    };
    var n = menu.querySelector('.dest-n');
    if (n) n.remove();
    menu.removeAttribute('aria-label');
    lis.forEach(function (li) { li.hidden = false; });
    more.hidden = true;
    if ((d.closest('.shell') || document.body).clientWidth >= MEDIUM || !over()) return;
    more.hidden = false;
    for (var i = lis.length - 1; i >= 0 && over(); i--) lis[i].hidden = true;
    lis.forEach(function (li) { if (li.hidden) { li.hidden = false; if (over()) li.hidden = true; } });
    var c = lis.filter(function (li) { return li.hidden && li.querySelector('.dest-n'); })[0];
    if (c) {
      menu.appendChild(c.querySelector('.dest-n').cloneNode(true));
      menu.setAttribute('aria-label', menu.textContent.replace(c.querySelector('.dest-n').textContent, '').trim() + ', ' + c.querySelector('.dest').getAttribute('aria-label'));
      for (var j = lis.length - 1; j >= 0 && over(); j--) lis[j].hidden = true; // the count made Menu wider
    }
  }
  function lensRoots(root) { return (root.matches('[data-lens-root]') ? [root] : []).concat([].slice.call(root.querySelectorAll('[data-lens-root]'))); }
  // after every draw and resize: chips fit, the bar's seat sits, a redrawn part takes the lens
  var SAY_MS = 150; // long enough for assistive technology to have seen the region empty
  UI.fit = function (root) {
    // not .scope: setLens keeps its announced line in the scope's dataset.say, and writing it in flattened the stacked lines to text (R8)
    root.querySelectorAll('[data-say]:not(.scope)').forEach(function (el) {
      setTimeout(function () { if (el.dataset.say != null) { el.innerHTML = el.dataset.say; el.removeAttribute('data-say'); } }, SAY_MS);
    });
    root.querySelectorAll('.chips').forEach(UI.fitChips);
    root.querySelectorAll('dialog[open]:not(.panel--anchor) > .panel-body').forEach(UI.scrollStop);
    lensRoots(root).forEach(function (s) { setLens(s, s.dataset.cur || 'reader', null, true); });
    requestAnimationFrame(function () {
      root.querySelectorAll('.bar').forEach(function (b) { fitBar(b); seat(b, true); b.classList.add('placed'); });
      root.querySelectorAll('.dests-nav .dests').forEach(fitDests);
    });
  };
  // a prototype's placeholder link (href="#") goes nowhere, rather than jumping to the top (qa L8)
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a[href="#"]')) e.preventDefault(); });
  UI.wire = function (root, o) { // o: {keep: false} on the component sheet (its bars do not set the reader's lens)
    var keep = !o || o.keep !== false;
    defs();
    root.addEventListener('pointerdown', onDown);
    root.addEventListener('click', function (e) { onClick(root, e, keep); });
    root.addEventListener('keydown', function (e) { onKey(e, keep); });
    // a row's ring is round the whole row (tokens.css): bring the row, not just its headline link or its hidden input,
    // clear of the bar or of a scrolling sheet's edge
    root.addEventListener('focusin', function (e) { var r = e.target.closest && e.target.closest('.ri, .ch'); if (r) r.scrollIntoView({ block: 'nearest' }); });
    document.addEventListener('close', function (e) { if (e.target.opener) e.target.opener.focus(); }, true); // focus back to what opened it
    new ResizeObserver(function () { UI.fit(root); }).observe(root);
    if (document.fonts) document.fonts.addEventListener('loadingdone', function () { UI.fit(root); }); // a late face changes the names' widths, not the root's
  };

  // ---- Shared by the phase pages (ui-2c.js, ui-2d.js): their spec strings, the times, the languages, the boards' notes ----
  UI.lx = lx;
  UI.strings = function (S) { // a spec's English strings in every frame (ruling X3): marked, so the element that holds one writes lang="en"
    return function (key, vars) {
      vars = vars || {};
      var x = UI.ltr(S[key]).replace(/\{(\w+)\}/g, function (_, k) { return typeof vars[k] === 'number' ? P.count(vars[k]) : vars[k]; });
      return P.params.lang === 'en' ? x : UI.en(x);
    };
  };
  UI.times = function () { // spec 03's daily times, every half hour 07:00-21:30
    var o = [];
    for (var m = 7 * 60; m <= 21 * 60 + 30; m += 30) { var x = ('0' + Math.floor(m / 60)).slice(-2) + ':' + (m % 60 ? '30' : '00'); o.push([x, x]); }
    return o;
  };
  // spec 04's order: the interface language, English, then the API's list. codes: an order fixed earlier (the step keeps
  // the order it opened with). Each item: [code, own name, its lang, its name in the interface language or null]
  UI.langItems = function (codes) {
    var ui = P.params.lang, names = new Intl.DisplayNames([ui], { type: 'language' });
    codes = codes || [ui].concat(ui === 'en' ? [] : ['en']).concat(P.data().languagesRead.map(function (x) { return x[0]; }).filter(function (c) { return c !== ui && c !== 'en'; }));
    return codes.map(function (c) { var own = P.langName(c), sec = names.of(c); return [c, own, c, sec === own || c === ui ? null : sec]; });
  };
  UI.note = function (x, b) { return '<p class="note"' + la('en') + '>' + (b ? '<b>' + esc(x) + '</b>' : esc(x)) + '</p>'; };
  UI.spec = function (sid, title, ref, body) { return '<section class="spec" id="' + sid + '"><h2' + la('en') + '>' + esc(title) + '</h2>' + UI.note(ref) + body + '</section>'; };
  UI.inLangs = function (fn, langs, wrap) { // one cell per language, the page's language swapped while each is drawn
    return '<div class="' + wrap + '">' + langs.map(function (l) {
      var page = P.params.lang; P.params.lang = l;
      try { return '<div class="cell" lang="' + l + '" dir="' + P.dirOf(l) + '">' + fn(l) + '</div>'; } finally { P.params.lang = page; }
    }).join('') + '</div>';
  };
  // One copy for ui-2d.js and ui-2d2.js (2d-ii F21): the address, the reader's text at 200%, a busy action keeping its box
  // and word (button.md), a line said in place, the task sheet (body: markup, or a function of its title's id), a sheet swapped
  UI.Q = new URLSearchParams(location.search);
  if (UI.Q.get('text') === '200') document.documentElement.style.fontSize = '200%';
  UI.BUSY_MS = 700; // D has no request: a busy state stands this long
  UI.say = function (el, x) { el.textContent = x; el.toggleAttribute('lang', !!(x && x.en)); if (x && x.en) el.lang = 'en'; };
  UI.busy = function (b, label) { b.dataset.idle = b.querySelector('span').textContent; b.setAttribute('aria-busy', 'true'); b.setAttribute('aria-disabled', 'true'); b.querySelector('span').textContent = label; };
  UI.idle = function (b) { if (b.dataset.idle == null) return; b.querySelector('span').textContent = b.dataset.idle; ['data-idle', 'aria-busy', 'aria-disabled'].forEach(function (a) { b.removeAttribute(a); }); };
  UI.task = function (pid, title, body, acts, cls) { var hid = id('ph'); return UI.panel(pid, title, typeof body === 'function' ? body(hid) : body, { acts: acts, cls: 'panel--task' + (cls ? ' ' + cls : ''), hid: hid }); };
  UI.swapSheet = function (d, html) { var x = document.createElement('div'); x.innerHTML = html; var n = x.firstChild; d.innerHTML = n.innerHTML; d.setAttribute('aria-labelledby', n.getAttribute('aria-labelledby')); };

  // ---- Faces for P.ready: the families each script drawn on the page needs ----
  var SCRIPTS = [[/[A-Za-z]/, 'latin', ['Newsreader', 'Anek Latin', 'Geist Mono']], [/[ऀ-ॿ]/, 'deva', ['Noto Serif Devanagari', 'Anek Devanagari']],
    [/[ಀ-೿]/, 'knda', ['Noto Serif Kannada', 'Anek Kannada']], [/[؀-ۿ]/, 'arab', ['Noto Nastaliq Urdu']], [/[ঀ-৿]+/, null, ['Noto Serif Bengali', 'Anek Bangla']],
    [/[਀-੿]+/, null, ['Noto Serif Gurmukhi', 'Anek Gurmukhi']], [/[஀-௿]+/, null, ['Noto Serif Tamil', 'Anek Tamil']], [/[ఀ-౿]+/, null, ['Noto Serif Telugu', 'Anek Telugu']],
    [/[ഀ-ൿ]+/, null, ['Noto Serif Malayalam', 'Anek Malayalam']], [/[଀-୿]+/, null, ['Noto Serif Oriya', 'Anek Odia']], [/[઀-૿]+/, null, ['Noto Serif Gujarati', 'Anek Gujarati']]];
  UI.faces = function () {
    var text = document.body.textContent, out = [{ family: 'Newsreader', weight: 300, sample: '21' }];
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
