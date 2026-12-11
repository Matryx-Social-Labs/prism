// UI.components2c — phase 2c's component page: the new components in their states (state lines, the report row,
// Follow and what it opens, form inputs, the task sheet, the photograph) and the four comparison boards (switch,
// choice rows, the task sheet's form from 1024, the light dissolve). English, Hindi and Urdu frames, in the theme
// the page is opened in (?theme=light for the second). Annotations are English documentation, not interface.
(function () {
  'use strict';
  var t = P.t, U = UI.util, esc = U.esc, la = U.la, dt = UI.dt, icon = U.icon;
  var LANGS = ['en', 'hi', 'ur'];
  // The specs' strings (03, 04, 02's limit and ask), English verbatim; Hindi and Urdu are drafts, as lib.js's are
  var S = {
    titleEdition: ['Get told when the edition is ready', 'संस्करण तैयार होने पर जानकारी पाएँ', 'شمارہ تیار ہونے پر اطلاع پائیں'],
    titleEmail: ['Get told by email', 'ईमेल से जानकारी पाएँ', 'ای میل سے اطلاع پائیں'],
    swStories: ['Stories you follow', 'जिन ख़बरों पर आप नज़र रखते हैं', 'جن خبروں پر آپ نظر رکھتے ہیں'],
    swStoriesD: ['When a followed story gains a development reported by 2 or more outlets. At most 3 a day.',
      'जब नज़र वाली किसी ख़बर में ऐसा घटनाक्रम जुड़े जिसकी रिपोर्ट 2 या ज़्यादा संस्थान करें। दिन में अधिकतम 3।',
      'جب زیرِ نظر کسی خبر میں ایسی پیش رفت ہو جس کی رپورٹ 2 یا زیادہ ادارے کریں۔ دن میں زیادہ سے زیادہ 3۔'],
    swDaily: ['The daily edition', 'रोज़ का संस्करण', 'روزانہ کا شمارہ'],
    swDailyD: ['Once a day at {time} IST, when the edition is ready.', 'दिन में एक बार {time} IST पर, जब संस्करण तैयार हो।', 'دن میں ایک بار {time} IST پر، جب شمارہ تیار ہو۔'],
    facts: ['Nothing between 22:00 and 07:00. An alert carries the development\'s headline and how many outlets and languages reported it; the daily one carries the edition\'s counts. Nothing else.',
      '22:00 से 07:00 के बीच कुछ नहीं। अलर्ट में घटनाक्रम की हेडलाइन होती है और यह कि कितने संस्थानों और भाषाओं ने उसकी रिपोर्ट की; रोज़ वाले में संस्करण की गिनती। इसके सिवा कुछ नहीं।',
      '22:00 سے 07:00 کے درمیان کچھ نہیں۔ الرٹ میں پیش رفت کی سرخی ہوتی ہے اور یہ کہ کتنے اداروں اور زبانوں نے اس کی رپورٹ کی؛ روزانہ والے میں شمارے کی گنتی۔ اس کے سوا کچھ نہیں۔'],
    turnOn: ['Turn on', 'चालू करें', 'آن کریں'],
    turningOn: ['Turning on…', 'चालू हो रहा है…', 'آن ہو رہا ہے…'],
    notNow: ['Not now', 'अभी नहीं', 'ابھی نہیں'],
    bothOff: ['Choose at least one, or Not now.', 'कम से कम एक चुनें, या अभी नहीं।', 'کم از کم ایک چنیں، یا ابھی نہیں۔'],
    email: ['Email', 'ईमेल', 'ای میل'],
    emailHelp: ['The same two messages can come by email.', 'यही दो संदेश ईमेल से आ सकते हैं।', 'یہی دو پیغام ای میل سے آ سکتے ہیں۔'],
    cannot: ['This browser cannot show notifications. The same two messages can come by email.', 'यह ब्राउज़र सूचनाएँ नहीं दिखा सकता। यही दो संदेश ईमेल से आ सकते हैं।', 'یہ براؤزر اطلاعات نہیں دکھا سکتا۔ یہی دو پیغام ای میل سے آ سکتے ہیں۔'],
    sendEmail: ['Send by email', 'ईमेल से भेजें', 'ای میل سے بھیجیں'],
    emailBad: ['Enter a valid email address.', 'सही ईमेल पता लिखें।', 'درست ای میل پتہ لکھیں۔'],
    saving: ['Saving…', 'सहेजा जा रहा है…', 'محفوظ ہو رہا ہے…'],
    time: ['Time', 'समय', 'وقت'],
    daily: ['Daily', 'रोज़', 'روزانہ'], weekly: ['Weekly', 'हर हफ़्ते', 'ہفتہ وار'],
    dailyS: ['Today\'s edition by email, at the time above.', 'आज का संस्करण ईमेल से, ऊपर दिए समय पर।', 'آج کا شمارہ ای میل سے، اوپر دیے وقت پر۔'],
    newsIn: ['Read the news in', 'ख़बरें इन भाषाओं में पढ़ें', 'خبریں ان زبانوں میں پڑھیں'],
    newsInD: ['Headlines and quotes appear in these languages when an outlet printed them. Choose none to see every language.',
      'जब किसी संस्थान ने इन भाषाओं में छापा हो, तो हेडलाइन और उद्धरण इन्हीं में दिखते हैं। हर भाषा देखने के लिए कुछ न चुनें।',
      'جب کسی ادارے نے ان زبانوں میں چھاپا ہو تو سرخیاں اور اقتباسات انہی میں دکھتے ہیں۔ ہر زبان دیکھنے کے لیے کچھ نہ چنیں۔'],
    readPrismIn: ['Read Prism in', 'Prism इस भाषा में पढ़ें', 'Prism اس زبان میں پڑھیں'],
    atOnce: ['Choosing one changes this page at once.', 'चुनते ही यह पेज बदल जाता है।', 'چنتے ہی یہ صفحہ بدل جاتا ہے۔'],
    save: ['Save', 'सहेजें', 'محفوظ کریں'], cancel: ['Cancel', 'रद्द करें', 'منسوخ کریں'], change: ['Change', 'बदलें', 'بدلیں'],
    limitT: ['You follow {k} of {n} stories', 'आप {n} में से {k} ख़बरों पर नज़र रखते हैं', 'آپ {n} میں سے {k} خبروں پر نظر رکھتے ہیں'],
    limitS: ['Following is free for 5 stories. Unfollow one to follow this.', '5 ख़बरों तक नज़र रखना मुफ़्त है। इस पर नज़र रखने के लिए किसी एक से नज़र हटाएँ।',
      '5 خبروں تک نظر رکھنا مفت ہے۔ اس پر نظر رکھنے کے لیے کسی ایک سے نظر ہٹائیں۔'],
    yours: ['Your {n} stories', 'आपकी {n} ख़बरें', 'آپ کی {n} خبریں'],
    ask: ['Prism can remember what you have read in the stories you follow, so it can show you what is new. Prism keeps it until you turn this off.',
      'Prism याद रख सकता है कि आपने नज़र वाली ख़बरों में क्या पढ़ा, ताकि आपको नया दिखा सके। जब तक आप इसे बंद न करें, Prism इसे रखता है।',
      'Prism یاد رکھ سکتا ہے کہ آپ نے زیرِ نظر خبروں میں کیا پڑھا، تاکہ آپ کو نیا دکھا سکے۔ جب تک آپ اسے بند نہ کریں، Prism اسے رکھتا ہے۔'],
    remember: ['Remember', 'याद रखें', 'یاد رکھیں'], dontRemember: ['Don\'t remember', 'याद न रखें', 'یاد نہ رکھیں']
  };
  function s(key, vars) {
    var v = S[key][LANGS.indexOf(P.params.lang)] || S[key][0];
    return v.replace(/\{(\w+)\}/g, function (_, k) { return typeof vars[k] === 'number' ? P.count(vars[k]) : vars[k]; });
  }
  var DAILY = '07:30', FREE = 5; // spec 03: 07:30 until the reader changes it; spec 02 (D-17): free for 5 stories
  function sv(key, vars) { return s(key, vars || {}); }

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
  function frame(w, inner, cls) { return '<div class="frame-wrap"><div class="frame' + (cls ? ' ' + cls : '') + '" style="width:' + w + 'px">' + inner + '</div></div>'; }
  var D = function () { return P.data(); };
  var story = function () { return D().story.label; };

  // ---- A. State lines ----
  function quietStory() { return D().search.stories.filter(function (x) { return UI.quietDays(x.latest_published_at || x.lastUpdatedAt); })[0]; }
  function corrections() { // ruling A2: no correction in D's data, so the template, its placeholders visible
    var day = '{day}', entry = function (reason) {
      return '<li><p class="mono" dir="ltr">' + esc(day) + '</p><p class="body">' + esc(dt(reason)) + '</p><p class="body"' + la('en') + '>' + esc('{note}') + '</p></li>';
    };
    return '<p class="state"><a href="#corr-' + P.params.lang + '">' + esc(dt('corrected', { day: day })) + '</a></p>' +
      '<div id="corr-' + P.params.lang + '" class="corr-sec">' + UI.section({ k: 'corrections', name: t('corrections') }, '<ul class="corrs">' + entry('corrSource') + entry('corrPrism') + '</ul>') + '</div>';
  }
  function states() {
    var St = D().story, q = quietStory(), qd = UI.quietDays(q.latest_published_at || q.lastUpdatedAt);
    var factsLine = function (key, at) { return '<p class="facts">' + U.dots([esc(t(key)), '<span class="mono">' + esc(at) + '</span>']) + '</p>'; };
    return labelled('One source: the words and the ring, said once', UI.oneSource()) +
      labelled('Provisional: the words, then its sentence', UI.state(t('provisional')) + '<p class="body">' + esc(t('provisionalSentence')) + '</p>') +
      labelled('Moving: the fact Latest {time}; no state line', factsLine('latest', P.time(St.latest.at))) +
      labelled('Quiet: Last development {day}, then the state line apart from the facts', factsLine('lastDevelopment', P.day(q.latest_published_at || q.lastUpdatedAt)) + UI.state(t('quiet', { d: qd }))) +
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
      labelled('Could not save · a story head: the control returns, the sentence under it (an alert)', '<div class="st-line-demo">' + btn('follow') + UI.state(dt('notSaved')) + '</div>') +
      labelled('Could not save · a row: the control returns; the toast says so (no control: the control is the retry)', '<p>' + btn('follow') + '</p><p class="toast toast--static">' + esc(dt('notSavedRow')) + '</p>') +
      labelled('The free limit (Plus not on sale, today): a modal panel', limitPanel(), 'follow-limit') +
      labelled('The first follow on a device: the ask, two equal answers', askPanel(), 'follow-ask');
  }
  function limitPanel() {
    var five = D().stories.slice(0, FREE).map(function (x) {
      return '<li><span' + la('en') + '>' + esc(x.label) + '</span><button type="button" class="btn">' + esc(dt('unfollow')) + '<span class="vh"' + la('en') + '> ' + esc(x.label) + '</span></button></li>';
    }).join('');
    return UI.panel(null, sv('limitT', { k: FREE, n: FREE }), '<p class="body">' + esc(sv('limitS')) + '</p><div class="group"><h3 class="label">' + esc(sv('yours', { n: FREE })) + '</h3><ul>' + five + '</ul></div>',
      { static: true, acts: UI.button(sv('notNow')) });
  }
  function askPanel() { // no title in the spec: the dialog is named by its sentence
    return '<dialog class="panel panel--static" open aria-labelledby="ask-' + P.params.lang + '"><div class="panel-body"><p class="body" id="ask-' + P.params.lang + '">' + esc(sv('ask')) + '</p>' +
      '<div class="panel-acts panel-acts--pair">' + UI.button(sv('remember')) + UI.button(sv('dontRemember')) + '</div></div></dialog>';
  }

  // ---- D. Form inputs ----
  function times() { var o = []; for (var m = 7 * 60; m <= 21 * 60 + 30; m += 30) { var x = ('0' + Math.floor(m / 60)).slice(-2) + ':' + (m % 60 ? '30' : '00'); o.push([x, x]); } return o; }
  function fields() {
    var e = sv('email'), at = '{address}'; // no address in the data: the template's slot
    return labelled('Text field (email): label above, help under it', UI.textField(e, { type: 'email', autocomplete: 'email', help: sv('emailHelp') })) +
      labelled('Filled', UI.textField(e, { type: 'email', value: at, help: sv('emailHelp') })) +
      labelled('Focus: the ink edge, the ring and its halo', UI.textField(e, { type: 'email', value: at, help: sv('emailHelp'), cls: 'is-focus' })) +
      labelled('Error: words in an alert under it; the edge stays the hairline (aria-invalid, aria-describedby)', UI.textField(e, { type: 'email', value: at, err: sv('emailBad') })) +
      labelled('Busy: Saving… replaces the help', UI.textField(e, { type: 'email', value: at, busy: sv('saving') })) +
      labelled('Select (time): the small field, the platform\'s picker; the zone beside it as text', UI.select(sv('time'), times(), { value: DAILY, after: 'IST' })) +
      labelled('Select, focus', UI.select(sv('time'), times(), { value: DAILY, after: 'IST', cls: 'is-focus' })) +
      labelled('Select (Read Prism in): each language by its own name', UI.select(sv('readPrismIn'), [['en', 'English', 'en'], ['hi', 'हिन्दी', 'hi']], { value: P.params.lang === 'hi' ? 'hi' : 'en', help: sv('atOnce') }));
  }
  // The switch board (§4C): three forms in default, focus, pressed and chosen (on)
  var STATES = [['Default', '', false], ['Focus', 'is-focus', false], ['Pressed', 'is-pressed', false], ['Chosen (on)', '', true]];
  function switchForm(n, st) {
    var l = sv('swDaily'), d = sv('swDailyD', { time: DAILY });
    if (n === 1) return UI.switchRow(l, d, st[2], { cls: st[1] });
    if (n === 2) return '<label class="sw2' + (st[1] ? ' ' + st[1] : '') + '"><input type="checkbox" role="switch"' + (st[2] ? ' checked' : '') + '><span class="sw2-t"><span class="sw-l">' + esc(l) + '</span><span class="sw-d">' + esc(d) + '</span></span></label>';
    var cls = {}; cls[st[2] ? 'on' : 'off'] = st[1];
    return UI.choices(l, [['on', dt('on')], ['off', dt('off')]], { chosen: [st[2] ? 'on' : 'off'], desc: d, cls: cls });
  }
  var SWF = ['Form 1 · an ink capsule with its state word (D1 lean)', 'Form 2 · a checkbox row', 'Form 3 · On · Off as two choice rows'];
  function board(prefix, forms, draw) {
    return forms.map(function (name, i) {
      return '<div class="board" data-shot="' + prefix + '-form' + (i + 1) + '">' + note(name, true) + '<div class="bstates">' + STATES.map(function (st) {
        return '<div class="bst">' + note(st[0]) + draw(i + 1, st) + '</div>';
      }).join('') + '</div>' + inLangs(function () { return draw(i + 1, STATES[3]); }, 'cells cells--b') + '</div>';
    }).join('');
  }
  // The choice board (§4B): single (Email: Daily · Weekly · Off) and multiple (Read the news in), three forms each
  function langItems(n) { // spec 04's order: the interface language, then English, then the rest as the list holds them
    var ui = P.params.lang, names = new Intl.DisplayNames([ui], { type: 'language' });
    var codes = [ui].concat(ui === 'en' ? [] : ['en']).concat(D().languagesRead.map(function (x) { return x[0]; }).filter(function (c) { return c !== ui && c !== 'en'; }));
    return codes.slice(0, n || codes.length).map(function (c) { var own = P.langName(c), sec = names.of(c); return [c, own, c, sec === own || c === ui ? null : sec]; });
  }
  function choiceForm(multi) {
    return function (n, st) {
      var items = multi ? langItems(3) : [['daily', sv('daily')], ['weekly', sv('weekly')], ['off', dt('off')]];
      var chosen = st[2] ? [items[0][0]] : multi ? [] : [items[2][0]], cls = {};
      cls[items[0][0]] = st[1];
      var legend = multi ? sv('newsIn') : sv('email'), desc = multi ? null : st[2] ? sv('dailyS') : null;
      var html = UI.choices(legend, items, { multi: multi, chosen: chosen, cls: cls, desc: desc });
      return '<div class="cf cf--' + n + '">' + html + '</div>';
    };
  }
  var CHF = ['Form 1 · rows, the chosen with the 2 px ink edge and 600 (D1 lean for single)', 'Form 2 · native circles and boxes in ink (accent-color)', 'Form 3 · rows with a check icon on the chosen, plus the edge (D1 lean for multiple)'];

  // ---- E. The task sheet ----
  function explBody() {
    return UI.switchRow(sv('swDaily'), sv('swDailyD', { time: DAILY }), true) + UI.switchRow(sv('swStories'), sv('swStoriesD'), false) + '<p class="sec-l">' + esc(sv('facts')) + '</p>';
  }
  function explActs(o) {
    o = o || {};
    return UI.button(o.busy ? sv('turningOn') : sv('turnOn'), { main: true, busy: o.busy, disabled: o.busy }) + UI.button(sv('notNow'), { attrs: ' data-close' });
  }
  function explanation(o) { return UI.panel((o && o.id) || null, sv('titleEdition'), explBody(), { static: !(o && o.id), acts: explActs(o), cls: 'panel--task' }); }
  function newsBody() { return UI.choices(sv('newsIn'), langItems(), { multi: true, chosen: [P.params.lang], desc: sv('newsInD') }); }
  function newsIn(o) {
    return UI.panel((o && o.id) || null, sv('newsIn'), newsBody(), { static: !(o && o.id), acts: UI.button(sv('save'), { main: true }) + UI.button(sv('cancel'), { attrs: ' data-close' }), cls: 'panel--task' });
  }
  function emailBody() { // the browser cannot notify: the same switches and an email field
    return '<p class="body">' + esc(sv('cannot')) + '</p>' + UI.switchRow(sv('swDaily'), sv('swDailyD', { time: DAILY }), true) +
      UI.textField(sv('email'), { type: 'email', autocomplete: 'email', value: '{address}', err: sv('emailBad') });
  }
  function tasks() {
    var l = P.params.lang;
    return labelled('Spec 03 · the explanation (opened from Tell me when tomorrow\'s edition is ready) · live: open it', '<p>' + UI.button(t('tellMe'), { attrs: ' data-open="expl-' + l + '" aria-haspopup="dialog"' }) + '</p>' + explanation({ id: 'expl-' + l }) + explanation(), 'task-explanation') +
      labelled('Busy: Turning on… (aria-busy, aria-disabled)', UI.panel(null, sv('titleEdition'), explBody(), { static: true, acts: explActs({ busy: true }), cls: 'panel--task' })) +
      labelled('This browser cannot notify: by email; the field in error', UI.panel(null, sv('titleEmail'), emailBody(), { static: true, cls: 'panel--task', acts: UI.button(sv('sendEmail'), { main: true }) + UI.button(sv('notNow')) })) +
      labelled('Spec 04 · Read the news in (from /you, Change) · live: open it', '<p>' + UI.button(sv('change'), { attrs: ' data-open="news-' + l + '" aria-haspopup="dialog"' }) + '</p>' + newsIn({ id: 'news-' + l }) + newsIn(), 'task-news');
  }
  // the board (§9B): the explanation over a page at 1440, three forms; at 390 it is the foot sheet
  function pageBehind() { var Dd = D(); return UI.page({ kind: 'app', current: 'today', main: '<h1 class="vh">' + esc(t('upToDate')) + '</h1>' + UI.endBlock(Dd) }); }
  var DLG = ['Form 1 · the foot sheet, as D draws it', 'Form 2 · a centred dialog, all corners radius.sheet, at sheet.width (D1 lean)', 'Form 3 · anchored to its opener (Tell me when…), all corners'];
  function dialogBoard() {
    return DLG.map(function (name, i) {
      return '<div class="board" data-shot="dialog-form' + (i + 1) + '">' + note(name, true) + frame(1440, pageBehind() + '<div class="scrim-demo"></div>' + explanation(), 'dlg dlg--' + (i + 1)) + '</div>';
    }).join('') + '<div class="board" data-shot="dialog-390">' + note('At 390: the foot sheet (every form)', true) + frame(390, pageBehind() + '<div class="scrim-demo"></div>' + explanation(), 'dlg dlg--1') + '</div>';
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
  var PH = ['Form 1 · light-only masks: the lower 30% dissolves; no side dissolve on desktop', 'Form 2 · D\'s masks, a light filter that holds the picture', 'Form 3 · as is'];
  function photoBoard() {
    return PH.map(function (name, i) {
      return '<div class="board" data-shot="photo-form' + (i + 1) + '">' + note(name + ' (light)', true) +
        '<div class="ph-pair">' + frame(390, coverPage(), 'ph ph--' + (i + 1) + '" data-theme="light') + frame(1440, coverPage(), 'ph ph--' + (i + 1) + '" data-theme="light') + '</div></div>';
    }).join('') + '<div class="board" data-shot="photo-dark">' + note('Dark, for reference: unchanged by every form', true) + '<div class="ph-pair">' + frame(390, coverPage(), 'ph" data-theme="dark') + frame(1440, coverPage(), 'ph" data-theme="dark') + '</div></div>';
  }

  UI.components2c = function (root) {
    var light = P.params.theme === 'light';
    var body = [
      spec('a', 'A · State lines', 'Ruling R1, A2; DESIGN.md Numbers. One form everywhere: 600, small, ink (Urdu 400)', inLangs(states)),
      spec('b', 'B · Report row', 'Ruling R2: the outlet in ink before the headline, same tab, no [n]; the ring on the row', inLangs(reports)),
      spec('c', 'C · Follow and what it opens', 'Spec 02; rulings R3, M5, A3. The word is the state; the width of the longest word', inLangs(follows)),
      spec('d', 'D · Form inputs', 'Ruling R4; spec 03 Settings, spec 04. A field\'s edge is the ink-3 hairline; the 2 px edge means chosen', inLangs(fields) +
        '<h3 class="bh"' + la('en') + '>Board · switch (§4C)</h3>' + board('switch', SWF, switchForm) +
        '<h3 class="bh"' + la('en') + '>Board · choice rows, single: Email (§4B)</h3>' + board('choice-single', CHF, choiceForm(false)) +
        '<h3 class="bh"' + la('en') + '>Board · choice rows, multiple: Read the news in (§4B)</h3>' + board('choice-multi', CHF, choiceForm(true))),
      spec('e', 'E · The task sheet', 'Ruling R9: the sheet\'s task variant (a few inputs, at most one main action); spec 03, spec 04', inLangs(tasks) +
        '<h3 class="bh"' + la('en') + '>Board · the modal\'s form at 1440 (§9B)</h3>' + dialogBoard()),
      spec('f', 'F · The photograph', 'Ruling R5, M6, A1. Said once: alt carries the credit', inLangs(photos) +
        '<h3 class="bh"' + la('en') + '>Board · the cover\'s dissolve in light (§5A), 390 and 1440</h3>' + photoBoard())
    ].join('');
    root.innerHTML = '<div class="sheet"><header class="sheet-head">' + UI.wordmark() + '<h1 class="head"' + la('en') + '>Direction D · phase 2c: new components and comparison boards</h1>' +
      note('State lines, the report row, Follow and its panel, form inputs, the task sheet and the photograph, then the four boards. English, Hindi and Urdu frames.') +
      '<p' + la('en') + '><a class="more-link" href="?theme=' + (light ? 'dark' : 'light') + '"><span>' + (light ? 'Dark theme' : 'Light theme') + '</span>' + icon('back') + '</a></p>' +
      '</header>' + body + '<footer class="foot">' + UI.footLine() + '<div class="font-warn"></div></footer></div>' + UI.toast('');
    UI.wire(root, { keep: false });
    UI.fit(root);
    requestAnimationFrame(function () { // board form 3: the panel under its opener, its start on the opener's start
      root.querySelectorAll('.dlg--3').forEach(function (f) {
        var a = f.querySelector('.end .btn--main').getBoundingClientRect(), o = f.getBoundingClientRect(), p = f.querySelector(':scope > .panel');
        p.style.top = (a.bottom - o.top + 8) + 'px';
        p.style.left = Math.min(a.left - o.left, o.width - p.offsetWidth - 72) + 'px';
      });
    });
  };
})();
