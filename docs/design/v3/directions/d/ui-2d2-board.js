// UI.cards and UI.components2d2 — phase 2d-ii. The share cards as HTML at their pixel size (the image a chat shows for
// a shared link: no photograph (R5), no hue, no bar), and the component board (components-2d2.html) in the manner of
// components-2d.html: every component in every state, or why the state does not exist; four scripts; the real pages in
// frames. Needs ui.js, ui-2d2.js and ui-2d2-audio.js.
// Card form (R16, critique fix 11): C's scale and order (the headline fitted to fill from the top, its label tight
// under it) with A's count sentence and the wordmark in one foot row. DARK ships (R17); light is drawn, not shipped.
(function () {
  'use strict';
  var t = P.t, U = UI.util, esc = U.esc, la = U.la, icon = U.icon, note = UI.note, p2 = UI.p2, au = p2.audio;
  var D = function () { return P.data(); };

  // ---- The cards' content: every word from the fixture or a live string (brief §4.3-4.4); the two OPEN lines marked ----
  var LABEL_OPEN = { story: 'Prism\'s name for this story', storyLine: '13 days running · 100 developments' }; // Open (critique §6)
  var CHECKED = 'Word for word, checked against the article'; // the live quote card's check line (brief §4.3)
  var BRAND = ['Follow the story, not the headlines.', 'One page per story from the outlets Prism monitors, in English and Indian languages: who said what, word for word, and who covered it. Free to read.'];
  var LONG_QUOTE = 'Test quote, not from any report: words long enough that they cannot be printed whole on a card at the least headline size, so the card leaves the quote off and is the record\'s card instead, because a quote is printed whole or not at all. These words go on to fill the field: a second sentence, then a third, so that at forty pixels on a twelve-hundred-pixel card they still need more lines than the card has room for between its label and its foot. A fourth sentence adds more of the same, and a fifth makes sure of it: these test words are here only to be too long, so the reader of a chat sees the record\'s card and never a quote cut short or ended with three dots.';
  function count(k, l) { // a figure never parted from its noun (critic M16)
    return k === 1 ? '<span class="cd-ring" aria-hidden="true"></span>' + esc(t('oneSource', null, 'en')) : esc(t('countSentence', { k: k, l: l }, 'en')).replace(/(\d[\d,]*) /g, '$1\u00a0');
  }
  function editionOf(title) { return D().edition.concat(D().chart).filter(function (x) { return (x.outletHeadlines || []).some(function (h) { return h.title === title; }); })[0]; }
  function kinds() {
    var R = D().record, ur = R.outletHeadlines.filter(function (h) { return h.lang === 'ur'; })[0], L = D().stress.longestRealHeadline, Lr = editionOf(L.title), one = D().stress.oneOutletRecord, q = R.quotes[0];
    return {
      a: { head: R.prismTitle, lang: 'en', label: 'Prism\'s headline, from ' + R.reports.length + ' reports', foot: count(R.outlets, R.languages.length), alt: 'a' },
      b: { head: one.outletHeadlines[0].title, lang: one.outletHeadlines[0].lang, label: one.outletHeadlines[0].outlet + '\'s headline', foot: count(1), test: true },
      c: { head: L.title, lang: L.lang, label: L.outlet + '\'s headline', foot: count(Lr.outlets, Lr.languages.length) },
      d: { head: ur.title, lang: 'ur', label: ur.outlet + '\'s headline', foot: count(R.outlets, R.languages.length) },
      q: { quote: q.text, lang: q.lang, label: q.speaker + ', ' + q.role + ' · ' + q.outlet, line: CHECKED, foot: count(R.outlets, R.languages.length), fallback: 'a' },
      qx: { quote: LONG_QUOTE, lang: 'en', label: 'Test Speaker Name, test role · Test Outlet', line: CHECKED, foot: count(R.outlets, R.languages.length), fallback: 'a' },
      s: { head: 'Tamil Nadu government files review petition against Supreme Court Deepam order', lang: 'en', label: LABEL_OPEN.story, line: LABEL_OPEN.storyLine, open: true, foot: count(24, 7) },
      brand: { head: BRAND[0], lang: 'en', line: BRAND[1], foot: '' }
    };
  }
  function cwm(id) { return '<span class="cd-wm" aria-hidden="true" id="' + id + '">' + UI.mark() + '<span><i>read</i>' + esc(P.brand.name) + '<i>.news</i></span></span>'; }
  // a card: o = {w, h, theme, tall, ig, scale}; the card is an image named by its own words, each in its own language:
  // the card's lang is the headline's, the label and foot say lang="en" (F20, a11y M)
  UI.card = function (k, o) {
    var c = kinds()[k], cls = 'cd' + (o.tall ? ' cd--tall' : '') + (o.ig ? ' cd--ig' : ''), hid = U.id('cdh'), lid = U.id('cdl'), wid = U.id('cdw'), op = c.open ? ' data-open-string="T-046"' : '';
    var head = c.quote ? '<blockquote class="cd-head cd-q" id="' + hid + '">“' + esc(c.quote) + '”</blockquote>' : '<p class="cd-head" id="' + hid + '">' + esc(c.head) + '</p>';
    return '<div class="' + cls + '" data-k="' + k + '" data-theme="' + (o.theme || 'dark') + '" lang="' + c.lang + '" dir="ltr" role="img" aria-labelledby="' + hid + (c.label ? ' ' + lid : '') + ' ' + wid + '" style="width:' + o.w + 'px;height:' + o.h + 'px' +
      (o.scale ? ';transform:scale(' + o.scale + ')' : '') + '"><div class="cd-base">' + head + (c.label ? '<p class="cd-label" id="' + lid + '" lang="en"' + op + '>' + esc(c.label) + '</p>' : '') +
      (c.line ? '<p class="cd-label cd-line" lang="en"' + op + '>' + esc(c.line) + '</p>' : '') + '</div>' +
      '<div class="cd-foot" lang="en"><span class="cd-n">' + c.foot + '</span>' + cwm(wid) + '</div>' + (o.ig ? '<span class="cd-sp"></span>' : '') + '</div>'; // story shape: the group and its foot together on the optical centre (critic M16)
  };
  // fit: the headline from --card-head (x the tall factor) down by 2 px to --card-head-min; a quote that does not fit whole
  // at the least size is left off and the card is the record's card (R10)
  var STEP = 2;
  function fitCard(c) {
    var cs = getComputedStyle(c), k = parseFloat(cs.getPropertyValue('--k')) || 1, hd = c.querySelector('.cd-head');
    var size = parseFloat(cs.getPropertyValue('--card-head')) * k, min = parseFloat(cs.getPropertyValue('--card-head-min')) * k;
    var over = function () { return c.scrollHeight > c.clientHeight + 1; };
    hd.style.fontSize = size + 'px';
    while (over() && size > min) { size -= STEP; hd.style.fontSize = size + 'px'; }
    c.dataset.fit = Math.round(size);
    var fb = kinds()[c.dataset.k].fallback;
    if (!over() || !fb) return;
    var x = document.createElement('div'), n; // the record's card in its place, the same shape, fitted like any card (F20)
    x.innerHTML = UI.card(fb, { w: c.offsetWidth, h: c.offsetHeight, theme: c.dataset.theme, tall: c.classList.contains('cd--tall'), ig: c.classList.contains('cd--ig') });
    n = x.firstChild; n.dataset.fellBack = c.dataset.k; n.style.transform = c.style.transform; c.replaceWith(n); fitCard(n);
  }
  UI.fitCards = function (root) { root.querySelectorAll('.cd').forEach(fitCard); };
  var THUMB = 300;
  function thumb(k, theme, w, h) { var s = THUMB / w; return '<div class="thumb" style="height:' + Math.round(h * s) + 'px">' + UI.card(k, { w: w, h: h, theme: theme, scale: s, tall: w < 1200, ig: h === 1920 }) + '</div>'; }
  function sized(k, theme, w, h, cap) {
    return '<figure class="cardf">' + note(cap + ' · ' + w + ' × ' + h + (theme === 'light' ? ' · light: not shipped (R17)' : ' · dark: shipped'), true) +
      '<div class="frame-wrap">' + UI.card(k, { w: w, h: h, theme: theme, tall: w < 1200, ig: h === 1920 }) + '</div>' + thumb(k, theme, w, h) + '</figure>';
  }
  var CAPS = { a: '(a) many outlets, Prism\'s headline', b: '(b) one source, Hindi (test content: a stress record)', c: '(c) the longest real headline, Marathi', d: '(d) Urdu, Qaumi Awaz',
    q: 'Quote card, Scroll.in: the words whole', qx: 'Quote that does not fit whole (test words): left off, the record\'s card instead (R10)', s: 'Story card, Deepam (two lines Open)', brand: 'Brand card' };
  function cards(theme) {
    return ['a', 'b', 'c', 'd', 'q', 'qx', 's', 'brand'].map(function (k) { return sized(k, theme, 1200, 630, CAPS[k]); }).join('') +
      sized('a', theme, 1080, 1350, '(a) portrait') + sized('a', theme, 1080, 1920, '(a) story, Instagram\'s bars kept clear');
  }
  function thumbs(theme) { return '<div class="thumbs">' + ['a', 'b', 'c', 'd', 'q', 's', 'brand'].map(function (k) { return thumb(k, theme, 1200, 630); }).join('') + '</div>'; }

  // ---- The matrix: each component in the nine states, then its own states (or why a state does not exist) ----
  var STATES = ['default', 'hover', 'pressed', 'focus', 'disabled', 'busy', 'selected', 'empty', 'error'];
  var s = p2.s, a = au.s, lens = function () { return UI.lensSet().filter(function (l) { return l.slug === 'markets'; })[0]; };
  function na(why) { return { na: why }; }
  function cls(html, c) { return c ? html.replace(/class="(ch pl-r|btn[^"]*|tb|linkish)"/, 'class="$1 ' + c + '"') : html; }
  var FROZEN = { hover: 'is-hover', pressed: 'is-pressed', focus: 'is-focus' };
  var NO_HOVER = 'No hover change: a capsule answers on the press (button.md; tokens.css draws none).';
  function stat(html) { return html.replace('<dialog class="panel', '<dialog open class="panel panel--static').replace(/ tabindex="-1" autofocus/, ''); }
  function clipAt(st) { // a clip row drawn in a state: the engine's state set, the row drawn, the engine put back
    var A = au.AU, keep = Object.assign({}, A);
    Object.assign(A, { k: 0, t: 41, on: /play|buffer/.test(st), buf: st === 'buffer', fail: st === 'fail', ended: st === 'ended' });
    try { return '<ul class="cl-list"><li class="cl">' + au.clipRow(0) + '</li></ul>' + (st === 'ended' ? '<p class="state cl-end"' + la('en') + ' data-open-string="T-046">' + esc(a('ended')) + '</p>' : ''); }
    finally { Object.assign(A, keep); }
  }
  var VARIANTS = [
    ['Plan row (/plus): a choice row, the name and the price on one line; chosen = the 2 px edge and 600 on the price', ['limit reached'], function (st) {
      var row = function (k, c) { return '<div class="ch-list">' + cls(p2.planRow(k), c) + '</div>'; };
      if (FROZEN[st]) return row('yearly', FROZEN[st]);
      if (st === 'default') return row('yearly');
      if (st === 'selected') return row('monthly');
      if (st === 'limit reached') return '<div class="ch-list">' + p2.soldRow() + '</div>';
      return na({ disabled: 'Not disabled: a plan that cannot be bought is a state line, never a faded row (R2): see limit reached.', busy: 'Busy is the action\'s, not the row\'s.', empty: 'Does not exist: one row is always chosen.', error: 'The action says it (the main action\'s error).' }[st]);
    }],
    ['The main action (/plus, the upgrade sheet): filled ink, one per screen; its label follows the chosen row; always under its terms, described by them (H1)', ['paid'], function (st) {
      var id = U.id('bt'), buy = function (x, label, o) { return '<p class="pl-pl" id="' + id + '"' + la('en') + '>' + esc(x) + '</p>' + p2.payBtn(label, id, o); };
      if (st === 'default' || st === 'focus' || st === 'pressed') return cls(buy(p2.renewOf('monthly'), s('mAct'), { main: true }), FROZEN[st]);
      if (st === 'disabled') return buy(s('mLine'), s('opensSoon'), { main: true, disabled: true }) + p2.w('soonWhy', null, 'sec-l', 'p');
      if (st === 'busy') return buy(p2.renewOf('monthly'), s('opening'), { main: true, busy: true, disabled: true });
      if (st === 'error') return '<p class="state pl-al" role="alert">' + '<span' + U.la('en') + '>' + esc(s('failT')) + '</span><span class="pl-alb">' + esc(s('declined')) + '</span></p>' + buy(p2.renewOf('monthly'), s('mAct'), { main: true });
      if (st === 'paid') return UI.state(s('onPlus')) + UI.button(s('yourPlan'));
      return na({ hover: NO_HOVER, selected: 'Does not exist.', empty: 'Does not exist: an action always has its words.' }[st]);
    }],
    ['The lens wall (B): in the closer reading\'s place; a state line, the sentence, two outlined answers of equal width', ['limit reached', 'signed out'], function (st) {
      if (FROZEN[st]) return cls(p2.wall(lens(), false), FROZEN[st]);
      if (st === 'default' || st === 'limit reached') return p2.wall(lens(), false);
      if (st === 'signed out') return p2.wall(lens(), true);
      return na('Does not exist: the wall is itself the limit-reached state; its buttons\' states are the button\'s.');
    }],
    ['The upgrade sheet (lens-limit): the gains, one line of links; pinned foot = the alert, the price sentence, the one action, Not now', ['paid', 'signed out', 'failed'], function (st) {
      if (st === 'default') return stat(p2.upSheet('ready'));
      if (st === 'busy') return stat(p2.upSheet('busy'));
      if (st === 'disabled') return stat(p2.upSheet('soon'));
      if (st === 'error' || st === 'failed') return stat(p2.upSheet('declined'));
      if (st === 'paid') return stat(p2.paidSheet(lens()));
      if (st === 'signed out') return stat(p2.upSheet('out'));
      return na({ hover: NO_HOVER, pressed: 'The button\'s.', focus: 'Opens with focus on its title (one close); see the real page.', selected: 'Does not exist.', empty: 'Does not exist.' }[st]);
    }],
    ['/account plan block (B): the plan\'s name, its state line, the one action the state allows; Cancel last, outlined, alone', ['cancelled', 'failed'], function (st) {
      var AC = p2.AC, keep = AC.plan;
      var at = function (p, c) { AC.plan = p; AC.confirm = c || null; try { return '<div class="ac ac-plan">' + p2.planBlock() + '</div>'; } finally { AC.plan = keep; AC.confirm = null; } };
      if (st === 'default') return at('active');
      if (st === 'selected') return at('active', 'refund') + note('Refund pressed: confirmed in place, the verb outlined (never filled).');
      if (st === 'cancelled') return at('ending');
      if (st === 'failed' || st === 'error') return at('pastdue');
      if (st === 'empty') return at('lapsed');
      return na({ hover: NO_HOVER, pressed: 'The button\'s.', focus: 'The button\'s ring.', disabled: 'Does not exist: an action the state does not allow is left out.', busy: 'Cancelling… / Refunding… on the outlined Yes (the busy button).' }[st]);
    }],
    ['The cancel sheet (C, monthly): the reasons, optional; the offer the reason earns; Cancel anyway outlined', ['cancelled'], function (st) {
      var AC = p2.AC, why = AC.why;
      var at = function (w) { AC.why = w; try { return stat(p2.cancelSheet()); } finally { AC.why = why; } };
      if (st === 'default') return at('');
      if (st === 'selected') return at('price');
      if (st === 'empty') return at('missing') + note('Missing something: one line, 140 characters, optional.');
      if (st === 'cancelled') return stat(p2.doneSheet('cancel'));
      return na({ hover: NO_HOVER, pressed: 'The choice row\'s and the button\'s.', focus: 'The choice row\'s ring.', disabled: 'Does not exist: Cancel anyway is always available (one click, LEGAL).', busy: 'Cancelling… on Cancel anyway.', error: 'No spec gives a failed cancel its words: Open, for T-046.' }[st]);
    }],
    ['Clip row (A): art or monogram, show and publisher, time, length; the active one open in place, the words lit by ink step', ['buffering', 'clip unavailable', 'ended', 'no art'], function (st) {
      if (st === 'default') return clipAt('');
      if (st === 'selected') return clipAt('play') + note('Playing at 0:41: said words ink-2, the word now ink, the rest ink-3. No weight, no hue.');
      if (FROZEN[st]) return cls(clipAt(''), FROZEN[st]).replace('class="btn cl-p"', 'class="btn cl-p ' + FROZEN[st] + '"');
      if (st === 'buffering') return clipAt('buffer');
      if (st === 'clip unavailable') return clipAt('fail');
      if (st === 'ended') return clipAt('ended');
      if (st === 'no art') return na('In D every show draws its monogram: no image is fetched from an outside server (F16). The product draws the feed\'s art (ClipShow.art_url) and the monogram where it fails.');
      return na({ disabled: 'Does not exist: a clip that will not play says so (clip unavailable).', busy: 'See buffering.', empty: 'No clips: the section is left out (live StoryView).', error: 'See clip unavailable.' }[st]);
    }],
    ['Now playing (the foot bar, R6): two lines, Pause and Next clip; read-aloud takes it too (The brief · i / n, Pause, Stop)', ['ended'], function (st) {
      var bar = function (one, two, ctl) { return '<div class="pbar pbar--b"><div class="np" role="region" aria-label="' + esc(a('np')) + '"><div class="np-t"><p class="np-s">' + one + '</p><p class="np-m" dir="ltr">' + esc(two) + '</p></div><span class="np-c" dir="ltr">' + ctl + '</span></div></div>'; };
      var tb = function (k, ic, c) { return '<button type="button" class="tb' + (c ? ' ' + c : '') + '"' + la('en') + '>' + icon(ic, 'i--s') + '<span>' + esc(a(k)) + '</span></button>'; };
      var sh = au.SHOWS[0], clip = '<span' + la('en') + '>' + esc(sh.name + ' · ' + sh.pub) + '</span>', tm = a('of', { a: '0:41', b: '1:42' });
      if (st === 'default' || FROZEN[st]) return bar(clip, tm, tb('pause', 'pause', FROZEN[st]) + tb('next', 'next'));
      if (st === 'selected') return bar('<span>' + esc(UI.dt('theBrief')) + '</span>', a('iOfN', { i: 2, n: 4 }), tb('pause', 'pause') + '<button type="button" class="tb"' + la('en') + '><span>' + esc(a('stop')) + '</span></button>') + note('Read-aloud playing: the bar names the brief (fix 4, flagged).');
      if (st === 'ended') return '<div class="pbar pbar--b"><div class="act">' + UI.button(a('askBar', { n: D().record.reports.length }), { main: true }) + '</div></div>' + note('Ended or stopped: Ask returns to the bar.');
      if (st === 'busy') return bar(clip, '0:00 of 1:42', tb('pause', 'pause') + tb('next', 'next')) + note('Buffering: the clip row says Loading…; the bar keeps Pause.');
      return na({ disabled: 'Next clip is left out on the last clip, never disabled.', empty: 'Nothing playing: the bar is Ask.', error: 'A failed clip says so in its row; the bar goes.' }[st]);
    }],
    ['Read-aloud (B): a quiet Listen at the end of the "Written by software" line, the count in words', [], function (st) {
      var n = 4, line = '<p class="bnote">' + U.figs(t('summaryNote', { k: D().record.reports.length })) + '</p>';
      var tb = function (k, ic, c) { return '<button type="button" class="tb' + (c ? ' ' + c : '') + '"' + la('en') + '>' + (ic ? icon(ic, 'i--s') : '') + '<span>' + esc(a(k)) + '</span></button>'; };
      if (st === 'default' || FROZEN[st]) return '<div class="ra">' + line + '<span class="ra-c">' + tb('listen', 'play', FROZEN[st]) + '<span class="ra-n"' + la('en') + '>' + esc(a('sentences', { n: n })) + '</span></span></div>';
      if (st === 'selected') return '<div class="ra">' + line + '<span class="ra-c">' + tb('pause', 'pause') + tb('stop') + '<span class="ra-n" dir="ltr">' + esc(a('iOfN', { i: 2, n: n })) + '</span></span></div>';
      return na({ disabled: 'Left out where the browser cannot speak.', busy: 'Does not exist: speech starts at once.', empty: 'No summary: no Listen.', error: 'Speech that stops: the control returns to Listen.' }[st]);
    }],
    ['Share (the top bar): the status line hangs in a reserved row under it; Link copied (status) or the failure (alert)', ['failed'], function (st) {
      var bar = function (said, c) { return '<header class="tbar">' + UI.back('backToday') + '<button type="button" class="tb' + (c ? ' ' + c : '') + '" data-share>' + icon('share') + '<span>' + esc(t('share')) + '</span></button><span class="share-st" role="status">' + said + '</span></header>'; };
      if (st === 'default' || FROZEN[st]) return bar('', FROZEN[st]);
      if (st === 'selected') return bar(esc(t('linkCopied'))) + note('Link copied (a status line, ink-2).');
      if (st === 'failed' || st === 'error') return bar('<span role="alert" data-open-string="T-046">' + esc(UI.dt('copyFailed')) + '</span>');
      return na({ disabled: 'Does not exist.', busy: 'Does not exist: the copy is instant; the system share sheet is the platform\'s (R8).', empty: 'Does not exist.' }[st]);
    }]
  ];
  function matrix(from, to) {
    return VARIANTS.slice(from, to).map(function (v) {
      return '<h3 class="bh"' + la('en') + '>' + esc(v[0]) + '</h3><div class="board"><div class="bstates">' + STATES.concat(v[1]).map(function (st) {
        var x = v[2](st);
        return '<div class="bst">' + note(st, true) + (x.na ? '<p class="na"' + la('en') + '>' + esc(x.na) + '</p>' : '<div>' + x + '</div>') + '</div>';
      }).join('') + '</div></div>';
    }).join('');
  }
  function specimen() { return '<div class="ch-list">' + p2.planRow('founding') + p2.planRow('yearly') + p2.planRow('monthly') + '</div>' + p2.wall(lens(), false) + clipAt('play'); }

  // ---- The real pages in frames ----
  function themed(x) { if (P.params.theme !== 'light' || /theme=/.test(x)) return x; var i = x.indexOf('#'), b = i < 0 ? x : x.slice(0, i); return b + (b.indexOf('?') < 0 ? '?' : '&') + 'theme=light' + (i < 0 ? '' : x.slice(i)); }
  function ifr(src, wd, ht, title) {
    var u = themed(src) + (/sheet=/.test(src) ? '&still' : '');
    return '<figure>' + note(title + ' · ' + wd + ' × ' + ht, true) + '<div class="frame-wrap"><iframe class="ifr" loading="lazy" src="' + esc(u) + '" width="' + wd + '" height="' + ht + '" title="' + esc(title) + '"></iframe></div></figure>';
  }
  function frames(list) { return '<div class="ifrs">' + list.map(function (x) { return ifr.apply(null, x); }).join('') + '</div>'; }
  var PAGES = {
    plus: [['plus.html', 390, 844, '/plus, founding on sale'], ['plus.html', 1440, 900, '/plus at 1440: paid beside Free'], ['plus.html?founding=soldout', 390, 844, 'Founding sold out'],
      ['plus.html?checkout=soon', 390, 844, 'Checkout not ready: Opens soon'], ['plus.html?signed=out', 390, 844, 'Signed out'], ['plus.html?plans=error', 390, 844, 'The plans could not be loaded'], ['plus.html?lang=hi', 390, 844, '/plus, Hindi'], ['plus.html?lang=ur', 390, 844, '/plus, Urdu'], ['plus.html?text=200', 320, 640, '/plus at 200% text']],
    acct: [['account.html', 390, 844, 'Active, refund window open'], ['account.html?plan=ending', 390, 844, 'Ending'], ['account.html?plan=pastdue', 390, 844, 'Past due'], ['account.html?plan=lapsed', 390, 844, 'Lapsed'],
      ['account.html?plan=monthly&payments=empty', 390, 844, 'Monthly, no charges yet'], ['account.html?payments=error', 390, 844, 'Payments did not load'], ['account.html?plan=monthly&sheet=cancel&why=price', 390, 844, 'Cancel sheet, Too expensive'],
      ['account.html?plan=monthly&sheet=cancel&done=1', 390, 844, 'Cancel: done'], ['account.html', 1440, 900, '/account at 1440']],
    wall: [['record.html?f=1&wall=1', 390, 844, 'The wall'], ['record.html?f=1&wall=1&lang=hi', 390, 844, 'The wall, Hindi'], ['record.html?f=1&wall=1&sheet=up', 390, 844, 'Upgrade sheet'],
      ['record.html?f=1&wall=1&sheet=up&up=busy', 390, 844, 'Opening…'], ['record.html?f=1&wall=1&sheet=up&up=declined', 390, 844, 'Declined'], ['record.html?f=1&wall=out&sheet=up', 390, 844, 'Signed out'],
      ['record.html?f=1&wall=1&sheet=up&up=soon', 390, 844, 'Plus opens soon'], ['record.html?f=1&wall=1&sheet=up&text=200', 320, 640, 'Worst case: 320 × 640 at 200% text, the sheet scrolls as one (R19)'], ['record.html?f=1&wall=1&sheet=up', 1440, 900, 'Upgrade sheet, centred']],
    audio: [['record.html?f=1#pods', 390, 844, 'From podcasts'], ['record.html?f=1&play=0&at=41&still#pods', 390, 844, 'Playing at 0:41: Now playing in the action bar\'s place'], ['record.html?f=1&play=0&at=41&still&theme=light#pods', 390, 844, 'Playing, light'],
      ['record.html?f=1&play=0&at=41&still#pods', 1440, 900, 'Playing at 1440: the column-foot bar'], ['record.html?f=1&play=0&clip=buffer#pods', 390, 844, 'Buffering'], ['record.html?f=1&play=0&clip=fail#pods', 390, 844, 'Clip unavailable'],
      ['record.html?f=1&clip=ended#pods', 390, 844, 'Ended'], ['record.html?f=1&play=0&at=41&still&lang=ur#pods', 390, 844, 'Urdu: the row mirrors, play and times stay LTR (R14)'],
      ['record.html?f=1&read=1&ri=2&still#brief', 390, 844, 'Read-aloud playing']],
    share: [['record.html?f=1', 390, 844, 'Share idle'], ['record.html?f=1&share=copied&still', 390, 844, 'Link copied'], ['record.html?f=1&share=fail&still', 390, 844, 'Copy failed']]
  };
  UI.components2d2 = function (root) {
    var light = P.params.theme === 'light';
    var body = [
      UI.spec('j', 'J · Plan card and paywall', 'Critique §3 hybrid, R1-R3, R19-R21: /plus (A\'s rows, B\'s two columns from 1024), the wall (B), the upgrade sheet (A\'s gains, B\'s links, C\'s soon), /account (B\'s block, A\'s Payments), the cancel sheet (C).',
        matrix(0, 6) + '<h3 class="bh"' + la('en') + '>/plus</h3>' + frames(PAGES.plus) + '<h3 class="bh"' + la('en') + '>/account</h3>' + frames(PAGES.acct) +
        '<h3 class="bh"' + la('en') + '>The wall and the upgrade sheet on the story page (record.html?f=1)</h3>' + frames(PAGES.wall)),
      UI.spec('k', 'K · Audio player', 'A\'s clip list and transcript, C\'s bar placement, B\'s read-aloud (critique §3). No publisher audio is fetched: a timer stands in for it (ui-2d2-audio.js).',
        matrix(6, 9) + '<h3 class="bh"' + la('en') + '>Four scripts: plan rows, the wall, a playing clip</h3>' + UI.inLangs(specimen, ['en', 'hi', 'kn', 'ur'], 'cells cells--w') + frames(PAGES.audio)),
      UI.spec('l', 'L · Share control and share cards', 'Share once, in the top bar, its line in a reserved row (fix 11). Cards: C\'s scale and order with A\'s count sentence and the wordmark; dark ships (R17); a quote that does not fit whole is left off (R10). Each card at its pixel size and at 300 px wide (the chat thumbnail).',
        matrix(9) + frames(PAGES.share) + '<h3 class="bh"' + la('en') + '>Dark (shipped): every card at its size, then at 300 px</h3>' + cards('dark') + thumbs('dark') +
        '<h3 class="bh"' + la('en') + '>Light: drawn, not shipped (R17)</h3>' + cards('light') + thumbs('light'))
    ].join('');
    root.innerHTML = '<div class="sheet"><header class="sheet-head">' + UI.wordmark() + '<h1 class="head"' + la('en') + '>Direction D · phase 2d-ii: plan card and paywall, audio player, share card</h1>' +
      note('Every component in every state (or why the state does not exist), then the real pages in frames: plus.html, account.html, record.html?f=1. ?theme=light for the second theme. Interface words with no translation stay English (R9); a string no source gives carries data-open-string (for T-046).') +
      '<p' + la('en') + '><a class="more-link" href="?theme=' + (light ? 'dark' : 'light') + '"><span>' + (light ? 'Dark theme' : 'Light theme') + '</span>' + icon('back') + '</a></p></header>' + body +
      '<footer class="foot">' + UI.footLine() + '<div class="font-warn"></div></footer></div>';
    UI.wire(root, { keep: false });
    UI.fit(root);
    P.ready(UI.faces()).then(function () { UI.fitCards(root); });
  };
})();
