// UI.d2 — phase 2d-i: /you (the settings row), the language step and the notification explanation, as built from the
// critic's hybrid (.context/t082-2d1/critique.md §3, rulings R1-R13): A's ledger, B's notifications and desktop step,
// C's visible quiet Change, compact pinned foot and quiet Sign out. Markup is ui.js's builders (switchRow, choices,
// select, textField, panel, button, section, wordmark, dests, footer) and 2c's sheet bodies; the new piece is the
// settings row (.lr). States are address parameters, as D's other pages (see components-2d.html for the list):
//   f=you|step|offer · signed=out · state=loading|error|empty · device=off|blocked · kinds=off · tick=all|en,hi ·
//   link=confirmed|expired · sheet=<id> · perm=denied|cannot · offer=done · err=1 · text=200 · theme · lang
// Every string is a spec's (03, 04), the live product's or PRODUCT.md's (V-40); English in a Hindi or Urdu page carries
// lang="en" (R9). The ones no source gives are listed in .context/t082-2d1/for-docs.md as Open: string for T-046.
(function () {
  'use strict';
  var t = P.t, U = UI.util, esc = U.esc, la = U.la, dt = UI.dt, icon = U.icon;
  var Q = new URLSearchParams(location.search);
  if (Q.get('text') === '200') document.documentElement.style.fontSize = '200%'; // the reader's own text at 200%
  var S = {
    profile: 'Your profile', state: 'State', notSet: 'Not set', profession: 'Profession', subjects: 'Subjects', notSignedIn: 'Not signed in',
    languages: 'Languages', readPrismIn: 'Read Prism in', atOnce: 'Choosing one changes this page at once.', menus: 'The menus and labels.',
    newsIn: 'Read the news in', newsInD: 'Headlines and quotes appear in these languages when an outlet printed them. Choose none to see every language.',
    every: 'Every language', change: 'Change', save: 'Save', cancel: 'Cancel', yourLangs: 'Your languages', skip: 'Skip for now',
    contN: 'Continue with {k} languages', cont1: 'Continue with 1 language', contAll: 'Continue with every language',
    notifications: 'Notifications', onDevice: 'On this device: {st}', on: 'on', off: 'off', blocked: 'blocked by the browser', howAllow: 'How to allow them',
    swDaily: 'The daily edition', swDailyS: 'Arrives at {time} IST, or as soon as the edition is ready.', time: 'Time',
    swStories: 'Stories you follow', swStoriesS: 'When a followed story gains a development reported by 2 or more outlets. At most 3 a day; the rest wait for the next morning.',
    perStory: 'Per story', alertsFor: 'Alerts for ', offDevice: 'Alerts are off on this device.', noFollows: 'You are not following a story yet.',
    email: 'Email', daily: 'Daily', weekly: 'Weekly', dailyS: 'Today\'s edition by email, at the time above.', weeklyS: 'The week\'s most-reported stories by email, Sunday morning (IST).',
    quiet: 'Nothing is sent between 22:00 and 07:00.', signedOut: 'Sign in to use the same settings on every device.',
    confirmed: 'Email confirmed.', expired: 'That link has expired.', sendAnother: 'Send another', loadErr: 'Your notification settings could not load.',
    saving: 'Saving…', notSaved: 'That did not save. Try again.',
    privacy: 'Privacy', remember: 'Remember what I read in followed stories', rememberS: 'Turning it off deletes what was kept.', // Open: string for T-046 (spec 02 prose)
    account: 'Account', theme: 'Theme', system: 'System', light: 'Light', dark: 'Dark', plan: 'Your plan', free: 'Free', accPay: 'Account and payments',
    signOut: 'Sign out', signIn: 'Sign in',
    // the explanation (spec 03)
    tStory: 'Get told when this story moves', tStories: 'Get told when your stories move', tEdition: 'Get told when the edition is ready', tEmail: 'Get told by email',
    tBlocked: 'Notifications are blocked for this site', exStories: 'When a followed story gains a development reported by 2 or more outlets. At most 3 a day.',
    exDaily: 'Once a day at {time} IST, when the edition is ready.', anyApply: 'Choose any that apply.', // PRODUCT.md V-40
    facts: 'Nothing between 22:00 and 07:00. An alert carries the development\'s headline and how many outlets and languages reported it; the daily one carries the edition\'s counts. Nothing else.',
    turnOn: 'Turn on', turningOn: 'Turning on…', notNow: 'Not now', bothOff: 'Choose at least one, or Not now.', alertsOn: 'Alerts are on.', toldAt: 'You\'ll be told at {time}.',
    blockedS: 'Your browser is set to block them. Allow notifications for readprism.news in the browser\'s site settings, then come back.', useEmail: 'Use email instead',
    cannot: 'This browser cannot show notifications. The same two messages can come by email.', sendEmail: 'Send by email', sending: 'Sending…',
    emailBad: 'Enter a valid email address.', comeTo: 'These will come to {address}.', checkConfirm: 'Check {address} and confirm. Nothing else is sent until you do.', done: 'Done',
    offer: 'Get told when this story moves.', turnOnAlerts: 'Turn on alerts'
  };
  function s(key, vars) { // English in every frame (R9): marked, so the element that holds it writes lang="en" (as ui-2c.js)
    vars = vars || {};
    var x = UI.ltr(S[key]).replace(/\{(\w+)\}/g, function (_, k) { return typeof vars[k] === 'number' ? P.count(vars[k]) : vars[k]; });
    return P.params.lang === 'en' ? x : UI.en(x);
  }
  function lx(x) { return x && x.en ? ' lang="en"' : ''; }
  function w(key, vars, cls, tag, attrs) { var x = s(key, vars); tag = tag || 'span'; return '<' + tag + (cls ? ' class="' + cls + '"' : '') + lx(x) + (attrs || '') + '>' + esc(x) + '</' + tag + '>'; }
  var D = function () { return P.data(); };
  var FREE = 5, ADDRESS = '{address}', BAD_ADDRESS = 'readprism.news'; // spec 02: free for 5 stories; no address in the data: the template's slot; an invalid typed address (fix 17)
  var BUSY_MS = 700, PINNED_MAX = 128; // D has no request: a busy state stands this long. DESIGN Density: pinned bars together at most 128 px

  // ---- languages: spec 04's order (the interface language, English, then the API's list) ----
  function langItems() {
    var ui = P.params.lang, names = new Intl.DisplayNames([ui], { type: 'language' });
    var codes = [ui].concat(ui === 'en' ? [] : ['en']).concat(D().languagesRead.map(function (x) { return x[0]; }).filter(function (c) { return c !== ui && c !== 'en'; }));
    return codes.map(function (c) { var own = P.langName(c), sec = names.of(c); return [c, own, c, sec === own || c === ui ? null : sec]; });
  }
  function ticked() { // ?tick=all, ?tick=en,hi, else spec 04's pre-tick: the interface language and the browser's
    var all = langItems().map(function (x) { return x[0]; }), q = Q.get('tick');
    if (q === 'all') return all;
    if (q) return q.split(',');
    var nav = (navigator.languages || []).map(function (l) { return l.slice(0, 2); });
    return all.filter(function (c) { return c === P.params.lang || nav.indexOf(c) >= 0; });
  }
  function newsValue(codes) { // each name in its own script and lang, isolated, so Urdu's keeps its direction in the run
    return codes.length ? codes.map(function (c) { return '<bdi' + (la(c) || ' lang="' + c + '"') + '>' + esc(P.langName(c)) + '</bdi>'; }).join(', ') : w('every');
  }
  function contLabel(k) { return k === 0 ? s('contAll') : k === 1 ? s('cont1') : s('contN', { k: k }); }
  function times() { var o = []; for (var m = 7 * 60; m <= 21 * 60 + 30; m += 30) { var x = ('0' + Math.floor(m / 60)).slice(-2) + ':' + (m % 60 ? '30' : '00'); o.push([x, x]); } return o; }

  // ---- The settings row (.lr): its name at the start, its value at the end in words; a list value on the line under
  // the name. One control per row: the row is a link (href), or plain text with a visible quiet `Change` at its end,
  // named `Change {setting}` (change: the sheet's id, or true where the sheet is not drawn). o: {label, value, desc,
  // list, href, change, cls} ----
  function row(o) {
    var lid = U.id('lrl'), did = o.desc ? U.id('lrd') : '', tag = o.href ? 'a' : 'div', c = '';
    if (o.change) {
      var cid = U.id('lrc'), cw = s('change');
      c = '<button type="button" class="linkish lr-c' + (o.cls ? ' ' + o.cls : '') + '" aria-labelledby="' + cid + ' ' + lid + '"' + (o.change === true ? '' : ' data-open="' + o.change + '" aria-haspopup="dialog"') +
        '><span id="' + cid + '"' + lx(cw) + '>' + esc(cw) + '</span></button>';
    }
    return '<' + tag + ' class="lr' + (o.list ? ' lr--2' : '') + (o.href ? ' lr--go' : '') + (o.change ? ' lr--ch' : '') + (o.href && o.cls ? ' ' + o.cls : '') + '"' + (o.href ? ' href="' + o.href + '"' : '') + '>' +
      '<span class="lr-l" id="' + lid + '"' + lx(o.label) + '>' + esc(o.label) + '</span>' +
      (did ? '<span class="lr-d" id="' + did + '"' + lx(o.desc) + '>' + esc(o.desc) + '</span>' : '') +
      (o.value != null ? '<span class="lr-v">' + o.value + '</span>' : '') + c + (o.href ? icon('back', 'lr-i') : '') + (o.after || '') + '</' + tag + '>';
  }
  // a select that applies at once: the system's small field at the row's end; its chosen option is the value (A)
  function selRow(label, opts, o) {
    o = o || {};
    var fid = U.id('sel'), did = o.desc ? U.id('seld') : '';
    return '<div class="lr lr--sel"' + (o.k ? ' data-k="' + o.k + '"' : '') + '><label class="lr-l" for="' + fid + '"' + lx(label) + '>' + esc(label) + '</label>' +
      (did ? '<span class="lr-d" id="' + did + '"' + lx(o.desc) + '>' + esc(o.desc) + '</span>' : '') +
      '<span class="lr-v sel-row"><span class="sel"><select id="' + fid + '"' + (o.cls ? ' class="' + o.cls + '"' : '') + (did ? ' aria-describedby="' + did + '"' : '') + (o.k ? ' data-k="' + o.k + '"' : '') + '>' + opts.map(function (x) {
        return '<option value="' + esc(x[0]) + '"' + (x[0] === o.value ? ' selected' : '') + (x[2] ? la(x[2]) : lx(x[1])) + '>' + esc(x[1]) + '</option>';
      }).join('') + '</select>' + icon('chevron', 'i--s') + '</span>' + (o.after ? '<span class="facts">' + esc(o.after) + '</span>' : '') + '</span>' + (o.extra || '') + '</div>';
  }
  function sub(id, key) { return '<h3 class="label lg-h" id="' + id + '"' + lx(s(key)) + '>' + esc(s(key)) + '</h3>'; }
  function ledger(rows) { return '<div class="lg">' + rows.join('') + '</div>'; }
  function said(html, role) { return '<p class="state yo-said" role="' + (role || 'status') + '">' + (html || '') + '</p>'; } // an in-place message; empty, out of the layout (as .tf > p:empty)
  // a switch a press may not move (R5): data-open sends it to the explanation instead; k names it in the state
  function sw(label, desc, on, k, open) { return UI.switchRow(label, desc, on, { attrs: ' data-k="' + k + '"' + (open ? ' data-open="' + open + '" aria-haspopup="dialog"' : '') }); }
  function storySwitch(name, on, i) { // the row shows the story; `Alerts for ` is read before it (spec 03's name)
    return sw(UI.en(S.alertsFor + name), null, on, 's' + i).replace(esc(S.alertsFor), '<span class="vh">' + esc(S.alertsFor) + '</span>');
  }
  function stories() { var seen = {}; return D().stories.map(function (x) { return x.label; }).filter(function (l) { return !seen[l] && (seen[l] = 1); }).sort(function (a, b) { return b.length - a.length; }).slice(0, FREE); }

  // ---- /you: state (the address's, then the reader's presses) ----
  var ST = {
    signedIn: Q.get('signed') !== 'out', load: P.params.state, device: Q.get('device') || 'on', time: '07:30', news: null,
    daily: !(Q.get('device') || Q.get('kinds')), stories: !(Q.get('device') || Q.get('kinds')),
    per: [true, true, true, false, true] // the reader's stored per-story values (one off): shown as stored in every device state (fix 1)
  };
  function notifBody() {
    if (ST.load === 'loading') return UI.loadingSay() + UI.loading(3);
    if (ST.load === 'error') return '<div class="msg">' + UI.status(esc(s('loadErr')), 'state', 'alert', lx(s('loadErr'))) + UI.button(t('tryAgain'), { attrs: ' data-retry' }) + '</div>';
    var on = ST.device === 'on', gate = function (k) { return on ? null : ST.device === 'blocked' ? 'blocked' : 'expl-' + k; };
    var link = Q.get('link'), msg = link === 'confirmed' ? esc(s('confirmed')) : link === 'expired' ? esc(s('expired')) : '';
    var status = '<div class="lr lr--st">' + UI.state(s('onDevice', { st: S[ST.device] })) +
      (ST.device === 'blocked' ? '<button type="button" class="linkish lr-c" data-open="blocked" aria-haspopup="dialog"' + lx(s('howAllow')) + '>' + esc(s('howAllow')) + '</button>' : '') + '</div>';
    var names = Q.get('state') === 'empty' ? [] : stories();
    var hid = U.id('em');
    return said(msg) + (link === 'expired' ? '<p>' + UI.button(s('sendAnother')) + '</p>' : '') + ledger([
      status,
      sw(s('swDaily'), s('swDailyS', { time: ST.time }), on && ST.daily, 'daily', gate('daily')),
      selRow(s('time'), times(), { value: ST.time, after: 'IST', k: 'time' }),
      sw(s('swStories'), s('swStoriesS'), on && ST.stories, 'stories', gate('stories'))
    ]) + sub(U.id('ps'), 'perStory') + (names.length && !(on && ST.stories) ? UI.state(s('offDevice'), { attrs: ' role="status"' }) : '') +
      (names.length ? ledger(names.map(function (n, i) { return storySwitch(n, ST.per[i], i); })) : w('noFollows', null, 'body', 'p')) +
      sub(hid, 'email') + (ST.signedIn ? '' : UI.textField(s('email'), { type: 'email', autocomplete: 'email' })) +
      ledger([UI.choices(null, [['daily', s('daily'), null, s('dailyS')], ['weekly', s('weekly'), null, s('weeklyS')], ['off', dt('off')]], { chosen: ['weekly'], titled: hid, name: 'email' })]) +
      '<p class="tf-h yo-busy" role="status"></p>' + w('quiet', null, 'sec-l', 'p') + (ST.signedIn ? '' : w('signedOut', null, 'sec-l', 'p'));
  }
  function sec(k, name, body) { return UI.section({ k: k, name: name, lang: name.en ? 'en' : null }, body, { id: k }); }
  function youMain() {
    var ui = P.params.lang === 'hi' ? 'hi' : 'en', news = ST.news || (ST.news = ticked()), light = P.params.theme === 'light';
    var acct = ST.signedIn ? [row({ label: s('plan'), value: w('free') }), row({ label: s('accPay'), href: '#' })] : [];
    return '<div class="yo"><h1 class="head yo-h">' + esc(t('navYou')) + '</h1>' +
      (ST.signedIn ? '<p class="facts"><bdi lang="en" dir="ltr">' + ADDRESS + '</bdi></p>' : w('notSignedIn', null, 'facts', 'p')) +
      sec('profile', s('profile'), ledger([ // R2: plain rows, the value in words, no lens; flagged for the founder
        selRow(s('state'), [['', S.notSet]], { value: '' }), selRow(s('profession'), [['', S.notSet]], { value: '' }),
        row({ label: s('subjects'), value: w('notSet'), change: true })])) +
      sec('languages', s('languages'), ledger([
        selRow(s('readPrismIn'), [['en', 'English', 'en'], ['hi', 'हिन्दी', 'hi']], { value: ui, desc: s('atOnce'), k: 'ui' }),
        row({ label: s('newsIn'), value: newsValue(news), list: true, change: 'news' })])) +
      sec('notifications', s('notifications'), notifBody()) +
      sec('privacy', s('privacy'), ledger([sw(s('remember'), s('rememberS'), true, 'remember')])) +
      sec('account', s('account'), ledger([UI.choices(s('theme'), [['system', s('system')], ['light', s('light')], ['dark', s('dark')]], { chosen: [light ? 'light' : 'dark'], name: 'theme' })].concat(acct)) +
        (ST.signedIn ? '<p class="lr-out">' + w('signOut', null, 'linkish', 'button', ' type="button"') + '</p>' : '<p class="lr-out">' + UI.button(s('signIn'), { main: true }) + '</p>')) + '</div>';
  }
  function appShell(main, sheets) { // an app page with the day; no lens bar on /you (R3), no rail (R11)
    return '<div class="shell" data-kind="app"><a class="skip" href="#main">' + esc(t('skip')) + '</a><header class="mast"><div class="mast-row">' + UI.wordmark() +
      '<p class="scope"><span data-l="reader" class="on">' + esc(P.day(D().pulledAt)) + '</span></p></div><nav class="dests-nav" aria-label="' + esc(t('navLabel')) + '">' +
      UI.dests({ current: 'you' }, true) + '</nav></header><div class="shell-grid"><div class="col"><main id="main" class="page" tabindex="-1">' + main + '</main>' + UI.footer() +
      '</div></div>' + UI.menu({ current: 'you' }) + (sheets || '') + '</div>';
  }

  // ---- Sheets: the task sheet (tokens.css), its actions pinned at its foot, one close ----
  function task(id, title, body, acts) { var hid = U.id('ph'); return UI.panel(id, title, body(hid), { acts: acts, cls: 'panel--task', hid: hid }); }
  function newsSheet() {
    return task('news', s('newsIn'), function (hid) { return UI.choices(null, langItems(), { multi: true, chosen: ST.news, desc: s('newsInD'), titled: hid, name: 'news' }); },
      UI.button(s('save'), { main: true, attrs: ' data-save' }) + UI.button(s('cancel'), { attrs: ' data-close' }));
  }
  function kinds(hid, first, chosen, name) { // R1: the kinds as multiple choice rows, the one the reader came for first; they wait for Turn on
    var items = [['stories', s('swStories'), null, s('exStories')], ['daily', s('swDaily'), null, s('exDaily', { time: ST.time })]];
    if (first === 'daily') items.reverse();
    return UI.choices(null, items, { multi: true, chosen: chosen, titled: hid, desc: s('anyApply'), name: name });
  }
  function explActs(o) {
    var rid = U.id('why'), off = o.none;
    return UI.button(o.busy ? s('turningOn') : s('turnOn'), { main: true, busy: o.busy, disabled: o.busy || off, attrs: ' data-turn-on aria-describedby="' + rid + '"' }) +
      '<p class="sec-l" id="' + rid + '"' + (off ? lx(s('bothOff')) + '>' + esc(s('bothOff')) : '>') + '</p>' + UI.button(s('notNow'), { attrs: ' data-close' });
  }
  function explSheet(id, title, first, o) {
    o = o || {};
    return task(id, s(title), function (hid) { return kinds(hid, first, o.none ? [] : [first], id + '-k') + w('facts', null, 'sec-l', 'p'); }, explActs(o));
  }
  function blockedBody() { return w('blockedS', null, 'body', 'p'); }
  function blockedActs() { return UI.button(s('useEmail'), { main: true, attrs: ' data-email' }) + UI.button(s('notNow'), { attrs: ' data-close' }); }
  function blockedSheet(id) { return task(id || 'blocked', s('tBlocked'), blockedBody, blockedActs()); }
  function emailSheet(id, cannot) { // by email: the two kinds and the field (filled, read-only, signed in; typed signed out)
    var err = Q.get('err') === '1';
    return task(id, s('tEmail'), function (hid) {
      var f = UI.textField(s('email'), { type: 'email', autocomplete: 'email', value: ST.signedIn ? ADDRESS : err ? BAD_ADDRESS : '', err: err ? s('emailBad') : null });
      return (cannot ? w('cannot', null, 'body', 'p') : '') + kinds(hid, 'stories', ['stories'], id + '-k') + (ST.signedIn ? f.replace('dir="auto"', 'dir="auto" readonly') : f);
    }, UI.button(s('sendEmail'), { main: true, attrs: ' data-send' }) + UI.button(s('notNow'), { attrs: ' data-close' }));
  }

  // ---- Behaviour the builders do not have ----
  function busy(b, label) { b.setAttribute('aria-busy', 'true'); b.setAttribute('aria-disabled', 'true'); b.querySelector('span').textContent = label; }
  function swapSheet(d, html) { // the same sheet, its title, body and actions replaced; focus to the new title (spec 03, blocked)
    var x = document.createElement('div'); x.innerHTML = html;
    var n = x.firstChild; d.innerHTML = n.innerHTML; d.setAttribute('aria-labelledby', n.getAttribute('aria-labelledby'));
    d.querySelector('.sec-h').focus();
  }
  function granted(root, d) { // the sheet closes; what was turned on is said in place (R7), never a toast with a control
    var k = [].map.call(d.querySelectorAll('input:checked'), function (x) { return x.value; });
    var msg = k.indexOf('stories') >= 0 ? s('alertsOn') : s('toldAt', { time: ST.time });
    d.close();
    root.dispatchEvent(new CustomEvent('granted', { detail: { kinds: k, msg: msg } }));
  }
  function wireSheets(root) {
    root.addEventListener('change', function (e) { // both kinds off: Turn on is disabled, its reason under it (spec 03)
      var d = e.target.closest('dialog'), b = d && d.querySelector('[data-turn-on]');
      if (!b || b.getAttribute('aria-busy') === 'true') return;
      var none = !d.querySelector('.chs input:checked'), why = document.getElementById(b.getAttribute('aria-describedby'));
      b.toggleAttribute('aria-disabled', none); if (none) b.setAttribute('aria-disabled', 'true');
      why.textContent = none ? s('bothOff') : ''; if (none && s('bothOff').en) why.lang = 'en';
    });
    root.addEventListener('click', function (e) {
      var on = e.target.closest('[data-turn-on]'), em = e.target.closest('[data-email]'), send = e.target.closest('[data-send]');
      if (on && on.getAttribute('aria-disabled') !== 'true') {
        var d = on.closest('dialog');
        busy(on, s('turningOn'));
        setTimeout(function () { if (Q.get('perm') === 'denied') swapSheet(d, blockedSheet(d.id)); else granted(root, d); }, BUSY_MS);
      }
      if (em) { var bd = em.closest('dialog'), m = document.getElementById('email'); bd.close(); m.opener = bd.opener; m.showModal(); }
      if (send && send.getAttribute('aria-busy') !== 'true') sendEmail(root, send.closest('dialog'), send);
    });
  }
  function sendEmail(root, d, b) {
    var f = d.querySelector('.tf-i'), alert = d.querySelector('.tf [role="alert"]'), ok = f.value && f.checkValidity();
    alert.textContent = ok ? '' : s('emailBad'); if (!ok && s('emailBad').en) alert.lang = 'en';
    f.toggleAttribute('aria-invalid', !ok);
    if (!ok) { f.focus(); return; }
    busy(b, s('sending'));
    setTimeout(function () {
      if (ST.signedIn) { d.close(); root.dispatchEvent(new CustomEvent('granted', { detail: { kinds: [], msg: s('comeTo', { address: f.value }) } })); return; }
      d.querySelector('.panel-body').innerHTML = '<p class="body"' + lx(s('checkConfirm')) + '>' + esc(s('checkConfirm', { address: f.value })) + '</p>';
      d.querySelector('.panel-acts').innerHTML = UI.button(s('done'), { main: true, attrs: ' data-close' });
      d.querySelector('[data-close]').focus();
    }, BUSY_MS);
  }
  function openFromAddress(root) {
    var d = document.getElementById(Q.get('sheet'));
    if (!d) return;
    d.opener = root.querySelector('[data-open="' + d.id + '"]') || root.querySelector('main');
    d.showModal(); d.querySelectorAll('.panel-body').forEach(UI.scrollStop);
    if (Q.has('still')) document.activeElement.blur(); // drawn as after a pointer press: no ring
  }

  // ---- /you ----
  function drawNotif(root, focusK) {
    var body = root.querySelector('#notifications .sec-body');
    body.innerHTML = notifBody();
    UI.fit(root);
    var f = focusK && body.querySelector('[data-k="' + focusK + '"]');
    if (f) f.focus();
    return body;
  }
  function you(root) {
    root.innerHTML = appShell(youMain(), newsSheet() + explSheet('expl-daily', 'tEdition', 'daily') + explSheet('expl-stories', 'tStories', 'stories') +
      blockedSheet() + emailSheet('email', false));
    UI.wire(root, { keep: false });
    wireSheets(root);
    UI.fit(root);
    root.addEventListener('click', function (e) {
      var x = e.target.closest('.sw[data-k]:not([data-open]), [data-save], .lr--sel');
      if (!x) return;
      if (x.matches('.lr--sel')) { var sel = x.querySelector('select'); if (e.target !== sel) { sel.focus(); try { sel.showPicker(); } catch (err) { /* no picker API: focus is the fallback */ } } return; }
      if (x.hasAttribute('data-save')) { // only Save stores (spec 04)
        var d = x.closest('dialog');
        ST.news = [].map.call(d.querySelectorAll('input[name="news"]:checked'), function (i) { return i.value; });
        root.querySelector('.lr--ch [data-open="news"]').closest('.lr').querySelector('.lr-v').innerHTML = newsValue(ST.news);
        d.close(); return;
      }
      var k = x.dataset.k, on = x.getAttribute('aria-checked') === 'true'; // ui.js has toggled it already
      if (k === 'daily' || k === 'stories') { ST[k] = on; drawNotif(root, k); } // Stories you follow off: the line above Per story
      else if (k.charAt(0) === 's') ST.per[+k.slice(1)] = on;
    });
    root.addEventListener('change', function (e) {
      var x = e.target;
      if (x.dataset.k === 'ui') { var u = new URL(location.href); u.searchParams.set('lang', x.value); location.href = u; } // the page in it, at once
      if (x.dataset.k === 'time') { // Saving… replaces the daily sentence, then the sentence returns with the new time (spec 03)
        var dd = root.querySelector('.sw[data-k="daily"] .sw-d'); ST.time = x.value; dd.textContent = s('saving');
        setTimeout(function () { dd.textContent = s('swDailyS', { time: ST.time }); }, BUSY_MS);
      }
      if (x.name === 'email') { var st = root.querySelector('.yo-busy'); st.textContent = s('saving'); setTimeout(function () { st.textContent = ''; }, BUSY_MS); } // R4: at once, announced
      if (x.name === 'theme') document.documentElement.dataset.theme = x.value === 'system' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : x.value; // R4: at once
    });
    root.addEventListener('close', function (e) { // Cancel, Escape or the scrim: nothing stored, the list as it was
      if (e.target.id === 'news') e.target.querySelectorAll('input[name="news"]').forEach(function (i) { i.checked = ST.news.indexOf(i.value) >= 0; });
    }, true);
    root.addEventListener('granted', function (e) {
      ST.device = 'on'; ST.stories = ST.stories || e.detail.kinds.indexOf('stories') >= 0; ST.daily = ST.daily || e.detail.kinds.indexOf('daily') >= 0;
      var m = drawNotif(root).querySelector('.yo-said'); m.textContent = e.detail.msg; if (e.detail.msg.en) m.lang = 'en';
    });
    root.addEventListener('retry', function () { // Try again: the loaded settings in place, focus on the section's heading
      ST.load = ''; drawNotif(root);
      var h = root.querySelector('#notifications .sh'); h.tabIndex = -1; h.focus({ focusVisible: true });
    });
    openFromAddress(root);
  }

  // ---- The language step (spec 04, onboarding step 1): a bare page. Phone: one column, the actions pinned at the foot
  // (compact, opaque, full width), unpinned when they would pass PINNED_MAX; from 1024 B's split ----
  function stepMain() {
    var news = ST.news || (ST.news = ticked()), q1 = P.params.lang !== 'ur'; // Urdu is not an interface language: question 1 is not drawn (C)
    var ui = P.params.lang === 'hi' ? 'hi' : 'en', step = dt('kOfN', { k: 1, n: 4 });
    return '<div class="ob-g"><div class="ob-side"><p class="facts"' + lx(step) + '>' + esc(step) + '</p><h1 class="head ob-h"' + lx(s('yourLangs')) + '>' + esc(s('yourLangs')) + '</h1>' +
      (q1 ? '<div class="ob-q">' + UI.choices(s('readPrismIn'), [['en', 'English', 'en'], ['hi', 'हिन्दी', 'hi']], { chosen: [ui], desc: s('atOnce'), name: 'q1' }) + w('menus', null, 'tf-h ob-under', 'p') + '</div>' : '') + '</div>' +
      '<div class="ob-q ob-list">' + UI.choices(s('newsIn'), langItems(), { multi: true, chosen: news, desc: s('newsInD'), name: 'q2' }) + '</div>' +
      '<div class="ob-acts">' + UI.button(contLabel(news.length), { main: true, attrs: ' data-cont' }) + w('skip', null, 'linkish ob-skip', 'button', ' type="button"') + '</div></div>';
  }
  function pin(root) { // pinned only while it fits DESIGN's 128 px; at 200% text it ends the list
    var a = root.querySelector('.ob-acts');
    if (!a) return;
    a.classList.remove('ob-acts--flow');
    if (getComputedStyle(a).position === 'sticky' && a.offsetHeight > PINNED_MAX) a.classList.add('ob-acts--flow');
  }
  function step(root) {
    var draw = function () { root.innerHTML = '<div class="shell" data-kind="bare"><header class="mast"><div class="mast-row">' + UI.wordmark() + '</div></header><main id="main" class="page ob">' + stepMain() + '</main></div>'; UI.fit(root); pin(root); };
    draw();
    UI.wire(root, { keep: false });
    new ResizeObserver(function () { pin(root); }).observe(root);
    root.addEventListener('change', function (e) {
      var x = e.target;
      if (x.name === 'q1') { P.params.lang = x.value; P.apply(); draw(); root.querySelector('input[name="q1"][value="' + x.value + '"]').focus(); } // at once, in place, focus kept
      if (x.name === 'q2') { ST.news = [].map.call(root.querySelectorAll('input[name="q2"]:checked'), function (i) { return i.value; }); var b = root.querySelector('[data-cont] span'), l = contLabel(ST.news.length); b.textContent = l; b.toggleAttribute('lang', !!l.en); if (l.en) b.lang = 'en'; }
    });
  }

  // ---- The offer under a story's header after a first follow (spec 03; B's surroundings, A/C's form, no hairline) ----
  function offer(root) {
    UI.story(root);
    var St = D().story, f = root.querySelector('.st-id [data-follow]');
    f.outerHTML = UI.follow(St.label, 'followingState');
    var first = Q.get('perm') === 'cannot' ? 'cannot' : 'expl';
    var body = Q.get('offer') === 'done' ? said(esc(s('alertsOn'))) : '<div class="offer">' + w('offer', null, 'body', 'p') + '<div class="btn-row">' +
      UI.button(s('turnOnAlerts'), { attrs: ' data-open="' + first + '" aria-haspopup="dialog"' }) + UI.button(s('notNow'), { attrs: ' data-offer-no' }) + '</div></div>';
    root.querySelector('.st-id').insertAdjacentHTML('beforeend', '<div class="offer-at">' + body + '</div>');
    root.querySelector('.shell').insertAdjacentHTML('beforeend', explSheet('expl', 'tStory', 'stories') + explSheet('busy', 'tStory', 'stories', { busy: true }) +
      explSheet('bothoff', 'tStory', 'stories', { none: true }) + blockedSheet() + emailSheet('email', false) + emailSheet('cannot', true));
    wireSheets(root);
    UI.fit(root);
    var follow = function () { return root.querySelector('.st-id [data-follow]'); };
    root.addEventListener('click', function (e) { // Not now: the offer goes for good, nothing else; focus to Follow
      if (!e.target.closest('[data-offer-no]')) return;
      root.querySelector('.offer-at').innerHTML = ''; follow().focus();
    });
    root.addEventListener('granted', function (e) { root.querySelector('.offer-at').innerHTML = said(esc(e.detail.msg)); follow().focus(); });
    openFromAddress(root);
  }

  UI.d2 = function (root) { ({ you: you, step: step, offer: offer }[Q.get('f')] || you)(root); };

  // ---- The component board (components-2d.html), in the manner of components-2c.html: every variant of the settings
  // row in every state (or why the state does not exist), a group in four scripts, then the real pages in iframes ----
  function note(x, b) { return '<p class="note"' + la('en') + '>' + (b ? '<b>' + esc(x) + '</b>' : esc(x)) + '</p>'; }
  function spec(id, title, ref, body) { return '<section class="spec" id="' + id + '"><h2' + la('en') + '>' + esc(title) + '</h2>' + note(ref) + body + '</section>'; }
  function inLangs(fn) {
    return '<div class="cells cells--w">' + ['en', 'hi', 'kn', 'ur'].map(function (l) {
      var page = P.params.lang; P.params.lang = l;
      try { return '<div class="cell" lang="' + l + '" dir="' + P.dirOf(l) + '">' + fn(l) + '</div>'; } finally { P.params.lang = page; }
    }).join('') + '</div>';
  }
  var STATES = ['default', 'hover', 'pressed', 'focus', 'disabled', 'busy', 'selected', 'empty', 'error'];
  function na(why) { return { na: why }; }
  var ONLY_BUTTON = 'Does not exist: only a button is ever disabled (DESIGN Numbers); an unavailable setting is left out, or opens the explanation (R5).';
  function alertUnder() { return '<p class="state" role="alert"' + lx(s('notSaved')) + '>' + esc(s('notSaved')) + '</p>'; }
  function cls(c, html, from) { return html.replace(from, from.replace(/class="([^"]+)"/, 'class="$1 ' + c + '"')); }
  var VARIANTS = [
    ['Navigates (Account and payments): the whole row a link, the arrow turned on', function (st) {
      if (/default|hover|pressed|focus/.test(st)) return row({ label: s('accPay'), href: '#', cls: { hover: 'is-hover', pressed: 'is-pressed', focus: 'is-focus' }[st] });
      return na({ disabled: ONLY_BUTTON, busy: 'Does not exist: the browser shows the next page loading.', selected: 'Does not exist: the current page is shown in the five, not here.', empty: 'Does not exist: a link always has its words.', error: 'Does not exist here: the page it opens says its own error.' }[st]);
    }],
    ['Switch (The daily edition): the whole row the control, its word beside the capsule; applies at once', function (st) {
      var x = { hover: 'is-hover', pressed: 'is-pressed', focus: 'is-focus' }[st];
      if (st === 'disabled') return na(ONLY_BUTTON);
      if (st === 'busy') return UI.switchRow(s('swDaily'), s('saving'), true) + note('Saving… replaces the sentence (spec 03), then the sentence returns.');
      if (st === 'empty') return sub(U.id('pse'), 'perStory') + w('noFollows', null, 'body', 'p');
      return UI.switchRow(s('swDaily'), s('swDailyS', { time: '07:30' }), st === 'selected' || st === 'error', { cls: x }) + (st === 'error' ? alertUnder() + note('The control returns to what it was (spec 03).') : '');
    }],
    ['Select that applies at once (Time): the small field at the row\'s end, its option the value; the zone as text', function (st) {
      var r = selRow(s('time'), times(), { value: '07:30', after: 'IST', cls: st === 'focus' ? 'is-focus' : '' });
      if (st === 'hover' || st === 'pressed') return cls('is-' + st, r, 'class="lr lr--sel"');
      if (st === 'disabled') return na(ONLY_BUTTON);
      if (st === 'busy') return UI.switchRow(s('swDaily'), s('saving'), true) + r + note('Changing the time: Saving… replaces the daily switch\'s sentence (spec 03).');
      if (st === 'selected') return na('Not a separate state: the chosen option is the value the row shows (default).');
      if (st === 'empty') return selRow(s('state'), [['', S.notSet]], { value: '' }) + note('The value in words, never a placeholder (fix 11).');
      return r + (st === 'error' ? alertUnder() : '');
    }],
    ['Change (Read the news in): the row is text; a visible quiet Change, named "Change Read the news in", opens the task sheet', function (st) {
      if (/default|hover|pressed|focus/.test(st)) return row({ label: s('newsIn'), value: newsValue(['en', 'hi']), list: true, change: true, cls: { hover: 'is-hover', pressed: 'is-pressed', focus: 'is-focus' }[st] });
      if (st === 'empty') return row({ label: s('newsIn'), value: newsValue([]), list: true, change: true }) + note('None chosen: every language (spec 04).');
      return na({ disabled: ONLY_BUTTON, busy: 'In its sheet: Save reads Saving… (spec 04); the row is unchanged until it is stored.', selected: 'Does not exist: the row shows the value, not a choice.', error: 'In its sheet, above the actions: That did not save. Try again. (spec 04); the row keeps the stored value.' }[st]);
    }],
    ['Read-only fact (Your plan): name and value, not a control', function (st) {
      return st === 'default' ? row({ label: s('plan'), value: w('free') }) : na('Does not exist: not a control, so no press, focus or busy; the fact is printed or left out.');
    }],
    ['Leaving action (Sign out): a quiet control, last and apart (C)', function (st) {
      var x = { hover: 'is-hover', pressed: 'is-pressed', focus: 'is-focus' }[st];
      if (/default|hover|pressed|focus/.test(st)) return '<p class="lr-out">' + w('signOut', null, 'linkish lr-c' + (x ? ' ' + x : ''), 'button', ' type="button"') + '</p>';
      return na({ disabled: ONLY_BUTTON, busy: 'No spec gives Sign out a busy word: Open, string for T-046.', selected: 'Does not exist.', empty: 'Does not exist.', error: 'No spec gives Sign out a failure: Open, string for T-046.' }[st]);
    }],
    ['Group heading: the section rule and name; Per story and Email as a label heading inside the group (B)', function (st) {
      return st === 'default' ? UI.sectionHead({ name: s('notifications'), lang: s('notifications').en ? 'en' : null }, { tag: 'h3' }) + sub(U.id('gh'), 'perStory') : na('Does not exist: a heading is not a control.');
    }],
    ['State line (On this device: …): DESIGN\'s one form, 600 ink; How to allow them at its end when blocked', function (st) {
      if (st === 'default') return ['on', 'off'].map(function (k) { return UI.state(s('onDevice', { st: S[k] })); }).join('') +
        '<div class="lr lr--st">' + UI.state(s('onDevice', { st: S.blocked })) + w('howAllow', null, 'linkish lr-c', 'button', ' type="button"') + '</div>' +
        UI.state(s('offDevice')) + UI.state(s('confirmed')) + UI.state(s('expired')) + '<p>' + UI.button(s('sendAnother')) + '</p>';
      if (st === 'focus') return '<div class="lr lr--st">' + UI.state(s('onDevice', { st: S.blocked })) + w('howAllow', null, 'linkish lr-c is-focus', 'button', ' type="button"') + '</div>';
      if (st === 'error') return '<div class="msg">' + '<p class="state" role="alert"' + lx(s('loadErr')) + '>' + esc(s('loadErr')) + '</p>' + UI.button(t('tryAgain')) + '</div>';
      if (st === 'busy') return '<div aria-busy="true">' + UI.loading(2) + '</div>' + note('Loading: the rows\' shape, no text; "Loading" in the area\'s status (spec 03).');
      return na('Does not exist: a state line is words, not a control.');
    }],
    ['Choice rows that apply at once (Email, Theme; R4): chosen is the 2 px edge and 600; Saving… in the group\'s status', function (st) {
      var c = {}; c.weekly = { hover: 'is-hover', pressed: 'is-pressed', focus: 'is-focus' }[st];
      var ch = UI.choices(s('email'), [['daily', s('daily'), null, s('dailyS')], ['weekly', s('weekly'), null, s('weeklyS')], ['off', dt('off')]], { chosen: ['weekly'], cls: c });
      if (st === 'disabled') return na(ONLY_BUTTON);
      if (st === 'empty') return na('Does not exist: a single choice always has one chosen (Off is a choice).');
      return ch + (st === 'busy' ? w('saving', null, 'tf-h', 'p') : st === 'error' ? alertUnder() : st === 'selected' ? note('Weekly chosen (the live digest).') : '');
    }]
  ];
  function matrix() {
    return VARIANTS.map(function (v) {
      return '<h3 class="bh"' + la('en') + '>' + esc(v[0]) + '</h3><div class="board"><div class="bstates">' + STATES.map(function (st) {
        var x = v[1](st);
        return '<div class="bst">' + note(st, true) + (x.na ? '<p class="na"' + la('en') + '>' + esc(x.na) + '</p>' : '<div class="yo lg">' + x + '</div>') + '</div>';
      }).join('') + '</div></div>';
    }).join('');
  }
  function specimen() { // one group per script, worst case: all thirteen names, the longest story names
    var n = stories();
    return UI.section({ k: 'x', name: s('languages'), lang: s('languages').en ? 'en' : null }, ledger([
      selRow(s('readPrismIn'), [['en', 'English', 'en'], ['hi', 'हिन्दी', 'hi']], { value: 'en', desc: s('atOnce') }),
      row({ label: s('newsIn'), value: newsValue(langItems().map(function (x) { return x[0]; })), list: true, change: true }),
      UI.switchRow(s('swStories'), s('swStoriesS'), true), selRow(s('time'), times(), { value: '07:30', after: 'IST' })]) +
      sub(U.id('sp'), 'perStory') + ledger([storySwitch(n[0], true, 0), storySwitch(n[1], false, 1)]) + '<p class="lr-out">' + w('signOut', null, 'linkish', 'button', ' type="button"') + '</p>');
  }
  function themed(a) { // the board's theme goes with every address, before its #section
    if (P.params.theme !== 'light' || /theme=/.test(a)) return a;
    var i = a.indexOf('#'), b = i < 0 ? a : a.slice(0, i), h = i < 0 ? '' : a.slice(i);
    return b + (b.indexOf('?') < 0 ? '?' : '&') + 'theme=light' + h;
  }
  function ifr(src, wd, ht, title) {
    var u = themed(src);
    return '<figure>' + note(title + ' · ' + wd + ' × ' + ht, true) + '<div class="frame-wrap"><iframe class="ifr" loading="lazy" src="' + esc(u) + '" width="' + wd + '" height="' + ht + '" title="' + esc(title) + '"></iframe></div></figure>';
  }
  function frames(list) { return '<div class="ifrs">' + list.map(function (x) { return ifr.apply(null, x); }).join('') + '</div>'; }
  var ADDRESSES = [['you.html', 'signed in'], ['you.html?signed=out', 'signed out'], ['you.html?state=loading#notifications', 'loading'], ['you.html?state=error#notifications', 'load error, Try again'],
    ['you.html?state=empty#notifications', 'no follows'], ['you.html?device=off#notifications', 'never asked'], ['you.html?device=blocked#notifications', 'blocked'], ['you.html?kinds=off#notifications', 'both kinds off'],
    ['you.html?link=confirmed#notifications', 'Email confirmed'], ['you.html?link=expired#notifications', 'link expired'], ['you.html?tick=all', 'all thirteen languages'], ['you.html?lang=hi', 'Hindi'], ['you.html?lang=ur', 'Urdu'],
    ['you.html?text=200&tick=all', '200% text'], ['you.html?sheet=news', 'Read the news in sheet'], ['you.html?f=step', 'language step'], ['you.html?f=offer', 'the offer'],
    ['you.html?f=offer&perm=denied', 'offer, permission denied'], ['you.html?f=offer&perm=cannot&signed=out', 'offer, cannot notify']];
  UI.components2d = function (root) {
    var light = P.params.theme === 'light';
    var links = '<ul class="foot-links"' + la('en') + '>' + ADDRESSES.map(function (a) { return '<li><a class="more-link" href="' + esc(themed(a[0])) + '">' + esc(a[1]) + '</a></li>'; }).join('') + '</ul>';
    var body = [
      spec('g', 'G · The settings row (/you)', 'The hybrid (critique §3): A\'s ledger row, C\'s visible quiet Change, B\'s state line and Email heading; R4, R11. Every variant in every state; where a state does not exist the cell says why.', matrix() +
        '<h3 class="bh"' + la('en') + '>A group in four scripts, worst case: all thirteen names in the value, the longest story names</h3>' + inLangs(specimen) +
        '<h3 class="bh"' + la('en') + '>/you, the real page: 390 and 1440, Hindi, Urdu (right to left), 320 at 200% text</h3>' + frames([['you.html', 390, 844, '/you'], ['you.html?lang=hi', 390, 844, '/you, Hindi'],
          ['you.html?lang=ur&tick=all', 390, 844, '/you, Urdu, every language'], ['you.html?text=200&tick=all', 320, 640, '/you at 200% text'], ['you.html?signed=out', 390, 844, '/you signed out'], ['you.html', 1440, 900, '/you at 1440']])),
      spec('h', 'H · The language picker', 'Spec 04. Step 1 of onboarding (bare): one column on a phone with the compact, opaque, full-width pinned foot, unpinned above 128 px (200% text); from 1024 the split (question 1 and the actions at the start, the list beside them). No search (hybrid row 7). As a setting: the task sheet (2c), Save stores, Cancel does not.',
        frames([['you.html?f=step', 390, 844, 'Step, phone'], ['you.html?f=step', 1440, 900, 'Step, desktop'], ['you.html?f=step&text=200', 320, 640, 'Step at 200% text: the actions end the list'],
          ['you.html?f=step&lang=hi', 390, 844, 'Step, Hindi'], ['you.html?f=step&lang=ur', 390, 844, 'Step, Urdu: question 1 not drawn'], ['you.html?sheet=news', 390, 844, 'Read the news in, from /you'],
          ['you.html?sheet=news&tick=all', 1440, 900, 'Read the news in, centred from 1024'], ['you.html?sheet=news&lang=ur&tick=all', 390, 844, 'Read the news in, Urdu']])),
      spec('i', 'I · The notification explanation', 'Spec 03; R1, R5, R7. The offer under the story header (a sentence, two outlined answers, no line); one sheet: the kinds as multiple choice rows (Choose any that apply., PRODUCT.md V-40), the fact line, Turn on and Not now; busy; granted said in place; blocked with Use email instead main and Not now under it; cannot notify with the field in error; both kinds off.',
        frames([['you.html?f=offer', 390, 844, 'The offer'], ['you.html?f=offer', 1440, 900, 'The offer at 1440'], ['you.html?f=offer&sheet=expl', 390, 844, 'The explanation'],
          ['you.html?f=offer&sheet=expl', 1440, 900, 'The explanation, centred'], ['you.html?f=offer&sheet=busy', 390, 844, 'Busy: Turning on…'], ['you.html?f=offer&offer=done', 390, 844, 'Granted: Alerts are on., in place'],
          ['you.html?f=offer&sheet=blocked', 390, 844, 'Blocked'], ['you.html?f=offer&sheet=cannot&err=1&signed=out', 390, 844, 'Cannot notify: the field in error'], ['you.html?f=offer&sheet=bothoff', 390, 844, 'Both kinds off'],
          ['you.html?device=blocked#notifications', 390, 844, '/you blocked: per-story values as stored'], ['you.html?kinds=off#notifications', 390, 844, '/you both kinds off'], ['you.html?f=offer&sheet=expl&theme=light', 390, 844, 'The explanation, light']]))
    ].join('');
    root.innerHTML = '<div class="sheet"><header class="sheet-head">' + UI.wordmark() + '<h1 class="head"' + la('en') + '>Direction D · phase 2d-i: settings row, language picker, notification explanation</h1>' +
      note('The settings row in every variant and state, then the real pages (you.html) in frames. Every address below is a state of the real page; ?theme=light for the second theme. The interface words are English where the web has no translation (R9).') +
      '<p' + la('en') + '><a class="more-link" href="?theme=' + (light ? 'dark' : 'light') + '"><span>' + (light ? 'Dark theme' : 'Light theme') + '</span>' + icon('back') + '</a></p>' + links +
      '</header>' + body + '<footer class="foot">' + UI.footLine() + '<div class="font-warn"></div></footer></div>';
    UI.wire(root, { keep: false });
    UI.fit(root);
  };
})();
