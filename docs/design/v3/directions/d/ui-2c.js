// UI.components2c — phase 2c's component page: the new components in their states (state lines, the report row,
// Follow and what it opens, form inputs with the switch and choice rows, the task sheet and its centred form from
// 1024, the photograph in light and dark). The boards' picks (rulings B1-B8) are the components; the losing forms are
// in .context/t082-2c/boards/. English, Hindi and Urdu frames (right to left to show mirroring), in the theme the page
// is opened in (?theme=light for the second). Annotations are English documentation, not interface.
(function () {
  'use strict';
  var t = P.t, U = UI.util, esc = U.esc, la = U.la, dt = UI.dt, icon = U.icon;
  var LANGS = ['en', 'hi', 'ur'];
  // The specs' strings (03, 04, 02's limit and ask), English verbatim and in every language: the web has no translation
  // of them (ruling B7, README 7)
  var S = {
    titleEdition: 'Get told when the edition is ready',
    titleEmail: 'Get told by email',
    swStories: 'Stories you follow',
    swStoriesD: 'When a followed story gains a development reported by 2 or more outlets. At most 3 a day.',
    swDaily: 'The daily edition',
    swDailyD: 'Once a day at {time} IST, when the edition is ready.',
    facts: 'Nothing between 22:00 and 07:00. An alert carries the development\'s headline and how many outlets and languages reported it; the daily one carries the edition\'s counts. Nothing else.',
    turnOn: 'Turn on',
    turningOn: 'Turning on…',
    notNow: 'Not now',
    bothOff: 'Choose at least one, or Not now.',
    email: 'Email',
    emailHelp: 'The same two messages can come by email.',
    cannot: 'This browser cannot show notifications. The same two messages can come by email.',
    sendEmail: 'Send by email',
    emailBad: 'Enter a valid email address.',
    saving: 'Saving…',
    time: 'Time',
    daily: 'Daily',
    weekly: 'Weekly',
    dailyS: 'Today\'s edition by email, at the time above.',
    newsIn: 'Read the news in',
    newsInD: 'Headlines and quotes appear in these languages when an outlet printed them. Choose none to see every language.',
    readPrismIn: 'Read Prism in',
    atOnce: 'Choosing one changes this page at once.',
    save: 'Save',
    cancel: 'Cancel',
    change: 'Change',
    limitT: 'You follow {k} of {n} stories',
    limitS: 'Following is free for 5 stories. Unfollow one to follow this.',
    yours: 'Your {n} stories',
    ask: 'Prism can remember what you have read in the stories you follow, so it can show you what is new. Prism keeps it until you turn this off.',
    remember: 'Remember',
    dontRemember: 'Don\'t remember'
  };
  function s(key, vars) { // English in every frame: marked, so the element that holds it writes lang="en" (ruling X3)
    vars = vars || {};
    var x = UI.ltr(S[key]).replace(/\{(\w+)\}/g, function (_, k) { return typeof vars[k] === 'number' ? P.count(vars[k]) : vars[k]; });
    return P.params.lang === 'en' ? x : UI.en(x);
  }
  function lx(x) { return x && x.en ? ' lang="en"' : ''; }
  var DAILY = '07:30', FREE = 5; // spec 03: 07:30 until the reader changes it; spec 02 (D-17): free for 5 stories

  // ---- the page's own scaffolding (as ui-sheet.js's) ----
  function note(x, b) { return '<p class="note"' + la('en') + '>' + (b ? '<b>' + esc(x) + '</b>' : esc(x)) + '</p>'; }
  function spec(id, title, ref, body) { return '<section class="spec" id="' + id + '"><h2' + la('en') + '>' + esc(title) + '</h2>' + note(ref) + body + '</section>'; }
  function labelled(name, html, shot) { return '<div class="st"' + (shot ? ' data-shot="' + shot + '"' : '') + '>' + note(name, true) + html + '</div>'; }
  function inLang(l, fn) { var page = P.params.lang; P.params.lang = l; try { return fn(l); } finally { P.params.lang = page; } }
  function inLangs(fn, wrap) {
    return '<div class="' + (wrap || 'cells') + '">' + LANGS.map(function (l) {
      return inLang(l, function () { return '<div class="cell" lang="' + l + '" dir="' + P.dirOf(l) + '">' + fn(l) + '</div>'; });
    }).join('') + '</div>';
  }
  // a drawn page: inert, so its own h1, landmarks and controls are not the sheet's (code review 7)
  function frame(w, inner, cls, attrs) { return '<div class="frame-wrap"><div class="frame' + (cls ? ' ' + cls : '') + '" style="width:' + w + 'px" inert' + (attrs || '') + '>' + inner + '</div></div>'; }
  var D = function () { return P.data(); };
  var story = function () { return D().story.label; };

  // ---- A. State lines ----
  function quietStory() { return D().search.stories.filter(function (x) { return UI.quietDays(x.latest_published_at || x.lastUpdatedAt); })[0]; }
  function corrections() { // ruling A2: no correction in D's data, so the template, its placeholders visible
    var day = '{day}', entry = function (reason) {
      return '<li><p class="mono" dir="ltr">' + esc(day) + '</p><p class="body"' + lx(dt(reason)) + '>' + esc(dt(reason)) + '</p><p class="body"' + la('en') + '>' + esc('{note}') + '</p></li>';
    };
    var cd = dt('corrected', { day: day });
    return '<p class="state"' + lx(cd) + '><a href="#corr-' + P.params.lang + '">' + esc(cd) + '</a></p>' +
      '<div id="corr-' + P.params.lang + '" class="corr-sec">' + UI.section({ k: 'corrections', name: t('corrections') }, '<ul class="corrs">' + entry('corrSource') + entry('corrPrism') + '</ul>') + '</div>';
  }
  function states() {
    var St = D().story, q = quietStory(), qd = q && UI.quietDays(q.latest_published_at || q.lastUpdatedAt); // no quiet story in the data: no Quiet frame
    var factsLine = function (key, at) { return '<p class="facts">' + U.dots([esc(t(key)), '<span class="mono">' + esc(at) + '</span>']) + '</p>'; };
    return labelled('One source: the words and the ring, said once', UI.oneSource()) +
      labelled('Provisional: the words, then its sentence', UI.state(t('provisional')) + '<p class="body">' + esc(t('provisionalSentence')) + '</p>') +
      labelled('Moving: the fact Latest {time}; no state line', factsLine('latest', P.time(St.latest.at))) +
      (q ? labelled('Quiet: Last development {day}, then the state line apart from the facts', factsLine('lastDevelopment', P.day(q.latest_published_at || q.lastUpdatedAt)) + UI.state(t('quiet', { d: qd }))) : '') +
      labelled('Read: the check and the word, on an item opened in this visit', '<p>' + UI.readMark() + '</p>') +
      labelled('Corrected (record only): the head\'s line links to the Corrections section at the record\'s end; template, no correction in the data', corrections());
  }

  // ---- B. The report row, k = 1, in its four states ----
  function oneReport() {
    var h = D().stress.oneOutletRecord.outletHeadlines[0];
    return { outlet: h.outlet, lang: h.lang, title: h.title, publishedAt: h.publishedAt, url: '#' };
  }
  function reportRow(cls, aCls) {
    var r = UI.reportRow(oneReport());
    if (cls) r = r.replace('<li>', '<li class="' + cls + '">');
    if (aCls) r = r.replace('class="t"', 'class="t ' + aCls + '"');
    return UI.oneSource() + '<ol class="reps">' + r + '</ol>';
  }
  function reports() {
    return labelled('Default · k = 1, under One source so far', reportRow()) + labelled('Hover: the headline underlined (1 px, 0.2em, currentColor)', reportRow('', 'is-hover')) +
      labelled('Focus: the ring and its halo on the row', reportRow('is-focus')) + labelled('Pressed: 6% ink over the row', reportRow('is-pressed'));
  }

  // ---- C. Follow ----
  function follows() {
    var st = story(), btn = function (w, extra) { var h = UI.follow(st, w); return extra ? h.replace('aria-expanded="false"', extra) : h; };
    var anchored = '<div class="anchor-demo">' + btn('followingState', 'aria-expanded="true"') + UI.panel(null, st, UI.followBody(false), { anchor: true, static: true, lang: 'en' }) + '</div>';
    return labelled('Not following · live: press it', '<p>' + btn('follow') + '</p>') + labelled('Busy: following…', '<p>' + btn('followBusy') + '</p>') +
      labelled('Following', '<p>' + btn('followingState') + '</p>') + labelled('Busy: unfollowing…', '<p>' + btn('unfollowBusy') + '</p>') +
      labelled('Following, open · compact: the modal sheet named by the story, with Close', UI.panel(null, st, UI.followBody(false), { static: true, lang: 'en' }), 'follow-open-compact') +
      labelled('Following, open · from medium: anchored under the control; no scrim, no Close, no focus trap; Escape, a press outside, focus leaving close it', anchored, 'follow-open-anchored') +
      labelled('Could not save · a story head: the control returns, the sentence under it (an alert, in the page empty before the error)', notSaved()) +
      labelled('Could not save · a row: the control returns, the sentence beside or under it (an alert); the control is the retry; never a toast', notSaved()) +
      labelled('The free limit (Plus not on sale, today): a modal panel', limitPanel(), 'follow-limit') +
      labelled('The first follow on a device: the ask, two equal answers', askPanel(), 'follow-ask');
  }
  // the alert drawn empty and its words written into it (UI.status), so it is announced
  function notSaved() { var x = dt('notSaved'); return '<div class="st-line-demo">' + UI.follow(story(), 'follow') + UI.status(esc(x), 'state', 'alert', lx(x)) + '</div>'; }
  function limitPanel() {
    var five = D().stories.slice(0, FREE).map(function (x) {
      return '<li><span' + la('en') + '>' + esc(x.label) + '</span><button type="button" class="btn"><span' + lx(dt('unfollow')) + '>' + esc(dt('unfollow')) + '</span><span class="vh"' + la('en') + '> ' + esc(x.label) + '</span></button></li>';
    }).join('');
    var why = s('limitS'), yours = s('yours', { n: FREE });
    return UI.panel(null, s('limitT', { k: FREE, n: FREE }), '<p class="body"' + lx(why) + '>' + esc(why) + '</p><div class="group"><h3 class="label"' + lx(yours) + '>' + esc(yours) + '</h3><ul>' + five + '</ul></div>',
      { static: true, acts: UI.button(s('notNow'), { attrs: ' data-close' }) });
  }
  function askPanel() { // no title in the spec: the dialog is named by its sentence
    return '<dialog class="panel panel--static" open aria-labelledby="ask-' + P.params.lang + '"><div class="panel-body"><p class="body" id="ask-' + P.params.lang + '"' + lx(s('ask')) + '>' + esc(s('ask')) + '</p></div>' +
      '<div class="panel-acts panel-acts--pair">' + UI.button(s('remember')) + UI.button(s('dontRemember')) + '</div></dialog>';
  }

  // ---- D. Form inputs ----
  function times() { var o = []; for (var m = 7 * 60; m <= 21 * 60 + 30; m += 30) { var x = ('0' + Math.floor(m / 60)).slice(-2) + ':' + (m % 60 ? '30' : '00'); o.push([x, x]); } return o; }
  function fields() {
    var e = s('email'), at = '{address}'; // no address in the data: the template's slot
    return labelled('Text field (email): label above, help under it', UI.textField(e, { type: 'email', autocomplete: 'email', help: s('emailHelp') })) +
      labelled('Filled', UI.textField(e, { type: 'email', value: at, help: s('emailHelp') })) +
      labelled('Focus: the ink edge, the ring and its halo', UI.textField(e, { type: 'email', value: at, help: s('emailHelp'), cls: 'is-focus' })) +
      labelled('Error: words in an alert under it; the edge stays the hairline (aria-invalid, aria-describedby)', UI.textField(e, { type: 'email', value: at, help: s('emailHelp'), err: s('emailBad') })) +
      labelled('Busy: Saving… replaces the help', UI.textField(e, { type: 'email', value: at, busy: s('saving') })) +
      labelled('Select (time): the small field, the platform\'s picker; the zone beside it as text', UI.select(s('time'), times(), { value: DAILY, after: 'IST' })) +
      labelled('Select, focus', UI.select(s('time'), times(), { value: DAILY, after: 'IST', cls: 'is-focus' })) +
      labelled('Select (Read Prism in): each language by its own name', UI.select(s('readPrismIn'), [['en', 'English', 'en'], ['hi', 'हिन्दी', 'hi']], { value: P.params.lang === 'hi' ? 'hi' : 'en', help: s('atOnce') }));
  }
  // The switch and choice rows in default, focus, pressed and chosen (on), then the chosen state in each language
  var STATES = [['Default', '', false], ['Focus', 'is-focus', false], ['Pressed', 'is-pressed', false], ['Chosen (on)', '', true]];
  function switchOf(st) { return UI.switchRow(s('swDaily'), s('swDailyD', { time: DAILY }), st[2], { cls: st[1] }); }
  function statesOf(shot, draw) {
    return '<div class="board" data-shot="' + shot + '"><div class="bstates">' + STATES.map(function (st) {
      return '<div class="bst">' + note(st[0]) + draw(st) + '</div>';
    }).join('') + '</div>' + inLangs(function () { return draw(STATES[3]); }, 'cells cells--b') + '</div>';
  }
  function langItems(n) { // spec 04's order: the interface language, then English, then the rest as the list holds them
    var ui = P.params.lang, names = new Intl.DisplayNames([ui], { type: 'language' });
    var codes = [ui].concat(ui === 'en' ? [] : ['en']).concat(D().languagesRead.map(function (x) { return x[0]; }).filter(function (c) { return c !== ui && c !== 'en'; }));
    return codes.slice(0, n || codes.length).map(function (c) { var own = P.langName(c), sec = names.of(c); return [c, own, c, sec === own || c === ui ? null : sec]; });
  }
  function choiceOf(multi) { // single: Email (Daily · Weekly · Off); multiple: Read the news in, two adjacent rows chosen (H7)
    return function (st) {
      var items = multi ? langItems(3) : [['daily', s('daily')], ['weekly', s('weekly')], ['off', dt('off')]];
      var chosen = st[2] ? (multi ? [items[0][0], items[1][0]] : [items[0][0]]) : multi ? [] : [items[2][0]], cls = {};
      cls[multi ? items[0][0] : chosen[0]] = st[1]; // a single choice: focus rests on the chosen row (form-inputs.md, Accessibility)
      return UI.choices(multi ? s('newsIn') : s('email'), items, { multi: multi, chosen: chosen, cls: cls, desc: multi ? s('newsInD') : st[2] ? s('dailyS') : null });
    };
  }

  // ---- E. The task sheet ----
  function explChoices(hid) { // the one the reader came for first and chosen, the other not (spec 03, Content 2); the sheet's title (hid) names the group
    return UI.choices(null, [['daily', s('swDaily'), null, s('swDailyD', { time: DAILY })], ['stories', s('swStories'), null, s('swStoriesD')]], { multi: true, chosen: ['daily'], titled: hid });
  }
  function explBody(hid) { return explChoices(hid) + '<p class="sec-l"' + lx(s('facts')) + '>' + esc(s('facts')) + '</p>'; }
  function explActs(o) {
    o = o || {};
    return UI.button(o.busy ? s('turningOn') : s('turnOn'), { main: true, busy: o.busy, disabled: o.busy }) + UI.button(s('notNow'), { attrs: ' data-close' });
  }
  // a task sheet: drawn open, or live when o.id; body(hid) is given its title's id (a choice group the title names)
  function task(title, body, o) { var hid = U.id('ph'); return UI.panel(o.id || null, title, body(hid), { static: !o.id, acts: o.acts, cls: 'panel--task', hid: hid }); }
  function explanation(o) { o = o || {}; return task(s('titleEdition'), explBody, { id: o.id, acts: explActs(o) }); }
  function newsBody(hid) { return UI.choices(null, langItems(), { multi: true, chosen: [P.params.lang], desc: s('newsInD'), titled: hid }); } // the title is the question: no legend
  function newsIn(o) {
    return task(s('newsIn'), newsBody, { id: o && o.id, acts: UI.button(s('save'), { main: true }) + UI.button(s('cancel'), { attrs: ' data-close' }) });
  }
  function emailBody(hid) { // the browser cannot notify: the same two choices and an email field
    return '<p class="body"' + lx(s('cannot')) + '>' + esc(s('cannot')) + '</p>' + explChoices(hid) +
      UI.textField(s('email'), { type: 'email', autocomplete: 'email', value: '{address}', err: s('emailBad') });
  }
  function tasks() {
    var l = P.params.lang;
    return labelled('Spec 03 · the explanation (opened from Tell me when tomorrow\'s edition is ready) · live: open it', '<p>' + UI.button(t('tellMe'), { attrs: ' data-open="expl-' + l + '" aria-haspopup="dialog"' }) + '</p>' + explanation({ id: 'expl-' + l }) + explanation(), 'task-explanation') +
      labelled('Busy: Turning on… (aria-busy, aria-disabled)', explanation({ busy: true })) +
      labelled('This browser cannot notify: by email; the field in error', task(s('titleEmail'), emailBody, { acts: UI.button(s('sendEmail'), { main: true }) + UI.button(s('notNow'), { attrs: ' data-close' }) })) +
      labelled('Spec 04 · Read the news in (from /you, Change) · live: open it', '<p>' + UI.button(s('change'), { attrs: ' data-open="news-' + l + '" aria-haspopup="dialog"' }) + '</p>' + newsIn({ id: 'news-' + l }) + newsIn(), 'task-news');
  }
  // the task sheet over a page: from 1024 centred (ruling B4; live: open one at 1024 or wider), at 390 the foot sheet
  function pageBehind() { var Dd = D(); return UI.page({ kind: 'app', current: 'today', main: '<h1 class="vh">' + esc(t('upToDate')) + '</h1>' + UI.endBlock(Dd) }); }
  function overPage() {
    return '<div class="board" data-shot="dialog-1440">' + note('At 1440: centred over the dimmed page, all corners radius.sheet, at sheet.width; it fades in', true) + frame(1440, pageBehind() + '<div class="scrim-demo"></div>' + explanation(), 'dlg') + '</div>' +
      '<div class="board" data-shot="dialog-390">' + note('At 390: the foot sheet', true) + frame(390, pageBehind() + '<div class="scrim-demo"></div>' + explanation(), 'dlg dlg--foot') + '</div>';
  }

  // ---- F. The photograph ----
  var lead = function () { return D().edition[0]; };
  function coverPage(o) { return UI.page({ kind: 'app', current: 'today', main: '<h1 class="vh">' + esc(t('editionHead', { date: P.day(D().pulledAt) })) + '</h1>' + UI.cover(lead(), Object.assign({ k: 1, n: D().edition.length }, o || {})) }); }
  function photos() {
    var R = D().record, band = '<figure class="rc-ph"><img src="' + U.url(R.photo.url) + '" alt="' + UI.credit(R.photo) + '" width="1200" height="800"><p class="facts" aria-hidden="true">' + UI.credit(R.photo) + '</p></figure>';
    return labelled('Band (a record, on a phone): after the brief, dissolving at top and foot; the credit on the ground under it, aria-hidden (alt says it)', '<div class="band-demo">' + band + '</div>') +
      labelled('Pane (search\'s detail pane from 1280): the phone\'s form, dissolving into the pane\'s top', '<aside class="detail pane-demo">' + UI.cover(lead(), { k: 1, n: D().edition.length }) + '</aside>') +
      labelled('Failed: the no-photograph form (UI.photoFailed); the credit goes, "1 of n" stays', '<div class="fail-demo">' + UI.cover(lead(), { k: 1, n: D().edition.length, photo: false }) + '</div>');
  }
  function photoPair(theme) {
    return '<div class="board" data-shot="photo-' + theme + '">' + note('The cover in ' + theme + ', 390 and 1440: the credit and "1 of n" on the ground under the dissolve', true) +
      '<div class="ph-pair">' + frame(390, coverPage(), 'ph', ' data-theme="' + theme + '"') + frame(1440, coverPage(), 'ph', ' data-theme="' + theme + '"') + '</div></div>';
  }

  UI.components2c = function (root) {
    var light = P.params.theme === 'light';
    var body = [
      spec('a', 'A · State lines', 'Ruling R1, A2; DESIGN.md Numbers. One form everywhere: 600, small, ink (Urdu 400)', inLangs(states)),
      spec('b', 'B · Report row', 'Ruling R2: the outlet in ink before the headline, same tab, no [n]; the ring on the row', inLangs(reports)),
      spec('c', 'C · Follow and what it opens', 'Spec 02; rulings R3, M5, A3. The word is the state; the width of the longest word. Follow\'s Hindi and Urdu words are lib.js drafts, and busy and done differ only by the ellipsis: unresolved, for T-046 (H6)', inLangs(follows)),
      spec('d', 'D · Form inputs', 'Ruling R4; spec 03 Settings, spec 04. A field\'s edge is the ink-3 hairline; the 2 px edge means chosen', inLangs(fields) +
        '<h3 class="bh"' + la('en') + '>Switch: the ink capsule and its state word, only where the press takes effect at once (B1)</h3>' + statesOf('switch', switchOf) +
        '<h3 class="bh"' + la('en') + '>Choice rows, single: the 2 px ink edge and 600 (B2)</h3>' + statesOf('choice-single', choiceOf(false)) +
        '<h3 class="bh"' + la('en') + '>Choice rows, multiple: the check and the edge; a run of chosen rows is one edge (B3)</h3>' + statesOf('choice-multi', choiceOf(true))),
      spec('e', 'E · The task sheet', 'Ruling R9, B4, B6: the sheet\'s task variant (a few inputs, at most one main action); one close; spec 03, spec 04', inLangs(tasks) +
        '<h3 class="bh"' + la('en') + '>The modal sheet from 1024: centred (B4)</h3>' + overPage()),
      spec('f', 'F · The photograph', 'Ruling R5, M6, A1, B5. Said once: alt carries the credit. Light at desktop (review M13) is open: phase 3', inLangs(photos) +
        '<h3 class="bh"' + la('en') + '>The cover in light and dark, 390 and 1440</h3>' + photoPair('light') + photoPair('dark'))
    ].join('');
    root.innerHTML = '<div class="sheet"><header class="sheet-head">' + UI.wordmark() + '<h1 class="head"' + la('en') + '>Direction D · phase 2c: new components</h1>' +
      note('State lines, the report row, Follow and its panel, form inputs with the switch and choice rows, the task sheet and the photograph. English, Hindi and Urdu frames; the interface words are English where the web has no translation (README 7).') +
      '<p' + la('en') + '><a class="more-link" href="?theme=' + (light ? 'dark' : 'light') + '"><span>' + (light ? 'Dark theme' : 'Light theme') + '</span>' + icon('back') + '</a></p>' +
      '</header>' + body + '<footer class="foot">' + UI.footLine() + '<div class="font-warn"></div></footer></div>' + UI.toast('');
    UI.wire(root, { keep: false });
    UI.fit(root);
  };
})();
