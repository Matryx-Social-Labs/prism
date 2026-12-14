// UI.p2 — phase 2d-ii: the plan card and paywall (/plus, the lens wall, the upgrade sheet, /account, the cancel sheet),
// built from the critic's hybrid (.context/t082-2d2/critique.md §3, fix list §4) under rulings R1-R21. Markup is ui.js's
// builders (panel, button, choices, state, section, mast, back, footer) with 2c's task sheet and 2d-i's settings ledger;
// the audio player and the story page's parts are ui-2d2-audio.js, the share cards and the board ui-2d2-board.js.
// States are address parameters, as D's other pages (components-2d2.html lists them):
//   plus.html: founding=soldout · checkout=soon · signed=out · plans=error · plan=founding|yearly|monthly · pay=declined|paid · text=200
//   account.html: plan=active|monthly|ending|pastdue|lapsed · payments=empty|error · sheet=cancel · why=use|price|missing|else · done=1
// An unknown value falls back to the default; nothing throws (F8).
// Every string is the product's (brief §4, T-046 phase 2c-ii where new). One no source gives carries data-open-string
// (its working words, R20) and is listed in .context/t082-2d2/for-docs.md. Dates are filled from the fixture's day.
(function () {
  'use strict';
  var t = P.t, U = UI.util, esc = U.esc, icon = U.icon, dots = U.dots, lx = UI.lx;
  var Q = UI.Q, BUSY_MS = UI.BUSY_MS, busy = UI.busy, idle = UI.idle, say = UI.say; // ui.js's one copy (F21; text=200 applied there)
  // the product's icons the kit lacks, copied from web/src/components/icons.tsx (Play, Pause, SkipNext, ArrowUpRight, Headphones)
  Object.assign(ICONS, {
    play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M6 4h4v16H6zM14 4h4v16h-4z" fill="currentColor" stroke="none"/>',
    next: '<path d="M5 5v14l9-7zM16 5h3v14h-3z" fill="currentColor" stroke="none"/>',
    out: '<path d="M7 17L17 7M9 7h8v8"/>',
    headphones: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><path d="M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z"/>'
  });
  var S = {
    // /plus (PlusPage.tsx; T-046 2c-ii)
    plusH: 'Every closer reading on every story.', plusLede: 'Reading the news stays free for everyone. Plus is for reading it for your work: every closer reading of every story, as often as you like, and a hundred questions a day, answered from the whole story.',
    offerLine: 'Launch offer · Prices include GST', plusName: 'Plus', freeName: 'Free',
    fName: 'Founding member', yName: 'Plus · yearly', mName: 'Plus · monthly', aYear: 'a year', aMonth: 'a month', forever: 'forever',
    fLine: '₹999 a year, including ₹152.39 GST (18%). Renews at ₹999 a year until you cancel. 7-day full refund.', fLess: 'Founding membership is ₹200 a year less while seats last.', fLimit: 'Limited to 500 members',
    yLine: '₹1,199 a year, including ₹182.90 GST (18%). ≈ ₹100 a month. Renews until you cancel.', ySave: 'save ₹589', mLine: '₹149 a month, including ₹22.73 GST (18%). Renews until you cancel.',
    renew: '{price} today, then {price} every {per} until you cancel, each including {gst} GST (18%). Cancel in one click from your account; paid time is kept.',
    fAct: 'Become a founding member · ₹999 a year', yAct: 'Get Plus yearly', mAct: 'Get Plus monthly', opensSoon: 'Opens soon', signInCont: 'Sign in to continue', opening: 'Opening…',
    soonWhy: 'Checkout opens soon; until then nothing on this page can be bought and nothing is charged.', soldOut: 'All seats are taken. Thank you.',
    trust: 'Payments by Razorpay|UPI Autopay, cards, net banking|GST included|cancel any time', refundPolicy: 'Refund policy', terms: 'Terms',
    plusGains: 'Every closer reading on every story, as often as you like|100 questions a day on any story|Answers from the whole story — the reports of every related development|Ask stays on when the day\'s budget for free questions is spent|Everything in Free',
    free0: '₹0', noCard: 'No card, no trial clock.', freeGains: 'Every story, report, quote, count of who reported it and clip, forever|10 closer readings a day with an account, 3 a visit without|10 questions a day with an account, 3 a visit without',
    freeNo: 'Answers from this development only|Ask stops when the day\'s budget for free questions is spent', keepFree: 'Keep reading free', yourPlan: 'Your plan', included: 'Included',
    plansErrT: 'The plans could not be loaded', plansErrB: 'Nothing on this page can be bought until they do.',
    faqH: 'Before you pay', closeSold: '₹999 a year as a founding member, while seats last.', closeNot: '₹1,199 a year, or ₹149 a month.',
    failT: 'The payment did not go through', declined: 'That payment did not go through. Nothing was charged; Razorpay\'s sheet is still open — try UPI or another card.',
    onPlus: 'You\'re on Plus. Manage it from your account.',
    // the wall (LensBrief.tsx LensUsed, LensLocked) and the upgrade sheet (UpgradeSheet.tsx, lens-limit)
    wallUsed: 'You have read {used} of {cap} free closer readings today', wallSay: 'Plus opens every reading on every story. The reader view of this story stays open, with its reports and quotes.',
    getPlus: 'Get Plus', backReader: 'Back to the reader view', outT: '10 closer readings a day with a free account',
    outB: 'You have read {used} without one. Read this story in the {short} reading: {plain}.', signInKeep: 'Sign in to keep reading', everyReading: 'Every reading with Plus →',
    upT: 'Every closer reading on this story', upGains: 'Every closer reading on every story that earns one, as often as you like|100 questions a day, answered from the whole story|Ask stays on when the day\'s budget for free questions is spent',
    foundingLink: 'Or become a founding member · ₹999 a year', allPlans: 'All plans', getPlusM: 'Get Plus · ₹149 a month', notNow: 'Not now', signInGet: 'Sign in to get Plus', plusSoon: 'Plus opens soon',
    soonWhySheet: 'Checkout opens soon; until then nothing on this page can be bought and nothing is charged.', // the FAQ's words say "on this page": Open in a sheet
    paidT: 'You\'re on Plus.', lensOpen: 'The {lens} reading is open.', receipt: 'Razorpay has emailed your receipt.', backStory: 'Back to the story',
    // /account (PlanCard.tsx, Payments.tsx)
    account: 'Account', renews: 'Renews {date}', refundWin: 'Full refund open until {date}', refund: 'Refund', cancel: 'Cancel', ends: 'Ends {date} · no further charges',
    pastDue: 'The last charge did not go through', alertT: 'A charge did not go through',
    alertB: 'Razorpay could not take {amount}. Plus stays on until {date} while it tries again. Razorpay has emailed you a link to update the payment method.', checkEmail: 'Check your email',
    ended: 'Your Plus ended on {date}.', freeLine: 'Every story, report, quote and clip. 10 closer readings and 10 questions a day.', refunded: 'Refunded {amount} · reaches your bank in 5–7 working days',
    confirmCancel: 'Stop the next charge? You keep Plus until {date}.', yesCancel: 'Yes, cancel', cancelling: 'Cancelling…', keepPlus: 'Keep Plus',
    confirmRefund: 'Refund {amount} in full to the method you paid with? Plus ends now; the money shows in 5–7 working days.', yesRefund: 'Yes, refund', refunding: 'Refunding…',
    payments: 'Payments', paid: 'paid', invoice: 'Invoice', noCharges: 'No charges yet.', payErrT: 'Payments could not load', payErrB: 'Razorpay did not answer. Your plan is not affected; try again in a minute.',
    // the cancel sheet (CancelSheet.tsx, monthly)
    beforeGo: 'Before you go', keepUntil: 'You keep Plus until {date}. Paid time is never taken back.', why: 'Why are you leaving? (optional)', rUse: 'Not using it enough', rPrice: 'Too expensive',
    rMissing: 'Missing something', rElse: 'Something else', missingQ: 'What\'s missing? One line is enough', switchH: 'Switch to yearly · ₹1,199',
    switchS: 'Save ₹589 a year against monthly. Starts {date}, nothing charged twice; 7-day full refund.', switchB: 'Switch to yearly', pauseNo: 'Pausing is not available on this plan yet. You can still cancel below.',
    oneClick: 'One click, any time · no calls, no forms', cancelAnyway: 'Cancel anyway', willEnd: 'Plus will end on {date}', noFurther: 'No further charges. You keep Plus until then.',
    yearlyStarts: 'Yearly starts {date}', emailOnWay: 'An email confirming this is on its way', close: 'Close'
  };
  var OPEN = { soonWhySheet: 1 }; // strings no source gives (R20); ui-2d2-audio.js and the board add theirs
  var s = UI.strings(S);
  function opn(key) { return OPEN[key] ? ' data-open-string="T-046"' : ''; }
  function w(key, vars, cls, tag, attrs) { var x = s(key, vars); tag = tag || 'span'; return '<' + tag + (cls ? ' class="' + cls + '"' : '') + lx(x) + opn(key) + (attrs || '') + '>' + U.figs(x) + '</' + tag + '>'; }
  function list(key) { return S[key].split('|').map(function (x) { return UI.strings({ x: x })('x'); }); }

  // ---- Dates, filled from the fixture's day (R20): bought today, refund window 7 days, a month, a year, 3-day grace ----
  var DAY0 = Date.parse(P.data().pulledAt), DATE = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
  function dayPlus(d, m, y) { // a month on from the 31st is the month's last day, never the 3rd of the next
    var x = new Date(DAY0), day = x.getUTCDate();
    x.setUTCDate(1); x.setUTCMonth(x.getUTCMonth() + (m || 0) + 12 * (y || 0));
    x.setUTCDate(Math.min(day, new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate()) + (d || 0));
    return DATE.format(x);
  }
  var DATES = { today: dayPlus(), refundTo: dayPlus(7), month: dayPlus(0, 1), year: dayPlus(0, 0, 1), grace: dayPlus(3), lastMonth: dayPlus(0, -1) };

  // ---- Shared behaviour: busy keeps the box and its word and is said once in a status drawn empty (a11y M8); a sheet
  // swapped in place; the sheet's foot ----
  var BUSY_ST = '<p class="vh busy-st" role="status"></p>';
  function busySt(b) { return (b.closest('dialog') || document).querySelector('.busy-st'); }
  function busyOn(b, label) { busy(b, label); var st = busySt(b); if (st) say(st, label); }
  function busyOff(b) { idle(b); var st = busySt(b); if (st) say(st, ''); }
  function task(id, title, body, acts, cls) { return UI.task(id, title, body, acts + BUSY_ST, cls); }
  function swap(d, html, quiet) { // the same dialog, its title, body and actions replaced; focus to the new title (opener kept)
    UI.swapSheet(d, html);
    if (quiet) return;
    fitSheet(d); d.querySelector('.sec-h').focus();
  }
  // R19 / fix 1: the price sentence, the main action and the decline are pinned together; where that foot would take
  // more than half the sheet (320 x 640 at 200% text), nothing is pinned and the sheet scrolls as one, the decline right
  // after the accept: never the accept pinned alone
  var FOOT_MAX = 0.5;
  function fitSheet(d) {
    var a = d.querySelector('.panel-acts');
    d.classList.remove('panel--flow');
    if (a && d.open && a.offsetHeight > d.clientHeight * FOOT_MAX) d.classList.add('panel--flow');
    d.querySelectorAll('.panel-body').forEach(UI.scrollStop);
  }
  function openSheet(root, id, opener) { // ?sheet=: drawn open as after a press, the opener known so focus can return to it
    var d = document.getElementById(id);
    if (!(d instanceof HTMLDialogElement)) return null;
    d.opener = opener || root.querySelector('[data-open="' + id + '"]') || root.querySelector('main');
    d.showModal(); fitSheet(d);
    if (Q.has('still')) document.activeElement.blur(); // drawn as after a pointer press: no ring
    return d;
  }
  function wireSheets(root) { // every sheet re-fits its foot when it opens and on resize; closing while busy drops the request
    root.addEventListener('click', function (e) { var o = e.target.closest('[data-open]'); if (o) { var d = document.getElementById(o.dataset.open); if (d && d.open) fitSheet(d); } });
    new ResizeObserver(function () { root.querySelectorAll('dialog[open]').forEach(fitSheet); }).observe(document.documentElement);
    root.addEventListener('close', function (e) { clearTimeout(e.target._t); e.target.querySelectorAll('[data-idle]').forEach(idle); }, true);
  }

  // ---- The own shell (spec 05): the wordmark and Menu, the way back, one column; no lens bar, no Share ----
  function own(main, sheets) {
    return '<div class="shell" data-kind="record"><a class="skip" href="#main">' + esc(t('skip')) + '</a>' + UI.mast({ current: null }, '') +
      '<header class="tbar">' + UI.back('backToday') + '</header><div class="shell-grid no-detail"><div class="col"><main id="main" class="page" tabindex="-1">' + main + BUSY_ST + '</main>' +
      UI.footer() + '</div></div>' + UI.menu({}) + (sheets || '') + '</div>';
  }
  function checks(items, no) { return '<ul class="gl' + (no ? ' gl--no' : '') + '">' + items.map(function (g) { return '<li' + lx(g) + '>' + (no ? '' : icon('check', 'i--s')) + '<span>' + U.figs(g) + '</span></li>'; }).join('') + '</ul>'; }

  // ---- /plus: the promise; paid (the plan rows, the price sentence, one action whose label follows the chosen row, the
  // trust line, what Plus adds) beside Free from 1024 (B's ledger), under it on a phone (A's rows); the questions ----
  var PLANS = {
    founding: { name: 'fName', price: '₹999', per: 'aYear', lines: ['fLine', 'fLess', 'fLimit'], act: 'fAct', renew: ['₹999', 'year', '₹152.39'] },
    yearly: { name: 'yName', price: '₹1,199', per: 'aYear', lines: ['yLine', 'ySave'], act: 'yAct', renew: ['₹1,199', 'year', '₹182.90'] },
    monthly: { name: 'mName', price: '₹149', per: 'aMonth', lines: ['mLine'], act: 'mAct', renew: ['₹149', 'month', '₹22.73'] }
  };
  var PL = { sold: Q.get('founding') !== 'soldout', soon: Q.get('checkout') === 'soon', out: Q.get('signed') === 'out', err: Q.get('plans') === 'error' }, qp = Q.get('plan');
  PL.plan = Object.hasOwn(PLANS, qp) && (PL.sold || qp !== 'founding') ? qp : PL.sold ? 'monthly' : 'yearly'; // monthly while founding is sold, else yearly; a known ?plan= wins
  function price(p, id) { // figure and unit one left-to-right run, so Urdu never reads "a year ₹999" (critic M8)
    return '<span class="pr" dir="ltr"' + (id ? ' id="' + id + '"' : '') + '><b>' + esc(p.price) + '</b> ' + w(p.per) + '</span>';
  }
  function planRow(k) { // a choice row: the name and the price on one line, the plan's own lines under it (each removable alone: LEGAL-07);
    // the radio is named by the name and the price, described by the lines (a11y M10)
    var p = PLANS[k], n = U.id('pn'), pr = U.id('pp'), ds = p.lines.map(function () { return U.id('pd'); });
    return '<label class="ch pl-r"><input class="vh" type="radio" name="plan" value="' + k + '"' + (k === PL.plan ? ' checked' : '') + ' aria-labelledby="' + n + ' ' + pr + '" aria-describedby="' + ds.join(' ') + '">' +
      '<span class="ch-t"><span class="pl-rt">' + w(p.name, null, 'ch-l', 'span', ' id="' + n + '"') + price(p, pr) + '</span>' + p.lines.map(function (l, i) { return w(l, null, 'ch-s', 'span', ' id="' + ds[i] + '"'); }).join('') + '</span></label>';
  }
  function soldRow() { return '<div class="pl-sold">' + w('fName', null, 'pl-sn') + UI.state(s('soldOut')) + '</div>'; } // not a choice, not faded: a state line (R2)
  function renewOf(k) { var r = PLANS[k].renew; return s('renew', { price: r[0], per: r[1], gst: r[2] }); }
  // the sentence above the action, in every state (F1, PRISM-94): ready, the price today and the renewal; not ready, the
  // chosen row's own line (renewal and GST) without "today". Every buy action is described by it (a11y H1)
  function planSay(k) { return PL.soon ? s(PLANS[k].lines[0]) : renewOf(k); }
  // the one way to draw an action that buys or commits to a plan (H1): described by the terms printed above it, the
  // price with its renewal and GST (ids: the terms' id first, then any reason); a paying button with no terms throws
  function payBtn(label, ids, o) { if (!ids) throw new Error('a paying action needs its terms'); o = o || {}; return UI.button(label, Object.assign({}, o, { attrs: ' aria-describedby="' + ids + '"' + (o.attrs || '') })); }
  function plusAct() { // the one action, its state in order: checkout not ready, signed out, the chosen row's own words
    if (PL.soon) return payBtn(s('opensSoon'), 'pl-pl pl-why', { main: true, disabled: true, attrs: ' data-buy' }) + w('soonWhy', null, 'sec-l', 'p', ' id="pl-why"');
    if (PL.out) return payBtn(s('signInCont'), 'pl-pl', { main: true, href: '#' });
    return payBtn(s(PLANS[PL.plan].act), 'pl-pl', { main: true, attrs: ' data-buy' });
  }
  function trust() {
    return '<div class="pl-trust">' + dots(list('trust').map(function (x) { return '<span' + lx(x) + '>' + esc(x) + '</span>'; })) +
      '<p class="pl-tl">' + w('refundPolicy', null, null, 'a', ' href="#"') + w('terms', null, null, 'a', ' href="#"') + '</p></div>';
  }
  function paidBody() {
    if (PL.err) return '<div class="msg"><p class="state" role="alert"' + lx(s('plansErrT')) + '>' + esc(s('plansErrT')) + '</p>' + w('plansErrB', null, 'sec-l', 'p') + UI.button(t('tryAgain'), { attrs: ' data-retry' }) + '</div>';
    var rows = PL.sold ? planRow('founding') + planRow('yearly') + planRow('monthly') : planRow('yearly') + planRow('monthly') + soldRow(), x = planSay(PL.plan);
    return '<fieldset class="chs pl-plans" aria-labelledby="pl-ph"><div class="ch-list">' + rows + '</div></fieldset>' +
      '<p class="state pl-al" role="alert"></p><p class="state pl-ok" role="status"></p><p class="pl-pl" id="pl-pl"' + lx(x) + '>' + U.figs(x) + '</p>' +
      '<div class="pl-buy">' + plusAct() + '</div>' + trust() + checks(list('plusGains'));
  }
  function paidCol() {
    return '<section class="pl-col pl-paid" aria-labelledby="pl-ph"><h2 class="pl-name" id="pl-ph" tabindex="-1"' + lx(s('plusName')) + '>' + esc(s('plusName')) + '</h2><div class="pl-pb">' + paidBody() + '</div></section>';
  }
  function freeAct() { // signed out: Keep reading free; signed in: this is your plan; on Plus: it is included (PlusPage)
    return PL.out ? '<p>' + UI.button(s('keepFree'), { href: 'today.html' + UI.keep() }) + '</p>' : '<div class="pl-fst">' + UI.state(s('yourPlan')) + '</div>';
  }
  function freeCol() {
    return '<section class="pl-col pl-free" aria-labelledby="pl-fh"><h2 class="pl-name" id="pl-fh"' + lx(s('freeName')) + '>' + esc(s('freeName')) + '</h2>' +
      '<p class="pl-rt">' + price({ price: S.free0, per: 'forever' }) + '</p>' + w('noCard', null, 'sec-l', 'p') + checks(list('freeGains')) + checks(list('freeNo'), true) + freeAct() + '</section>';
  }
  var FAQ = [['Can I subscribe today?', 'Not yet. Checkout opens soon; until then nothing on this page can be bought and nothing is charged. The answers below are how Plus works once it opens, and reading stays free.'],
    ['Does it renew on its own?', 'Yes. Razorpay charges the price you joined at, at the start of every month or year, until you cancel. A new price only ever applies to a new subscription.'],
    ['What is a founding membership?', 'Everything in Plus, paid yearly at a lower price than Plus yearly, for the first 500 members. It is sold only during the launch offer and while seats last. Your price is kept for as long as you stay subscribed, as Prism adds outlets and languages.'],
    ['Can I cancel?', 'Yes, in one click from your account, any time. You keep Plus until the end of the period you paid for and are not charged again.'],
    ['What if I change my mind?', 'A yearly or founding charge is refunded in full if you ask within 7 days — no questions. Monthly charges are not refunded; cancelling stops the next one.'],
    ['Who charges me, and how?', 'Razorpay processes the payment (UPI Autopay, cards, net banking). It is collected by Matryx Social Labs Private Limited on behalf of Prism Media Intelligence LLP until the LLP\'s own merchant account is live, so that is the name you may see on your statement.'],
    ['Is GST included?', 'Yes. Every price on this page includes GST at 18%, and each plan shows how much of its price is GST. Each charge comes with an invoice by email.'],
    ['What if a charge fails?', 'Plus stays on for three days while Razorpay tries again, and we email you. If it still fails, Plus pauses and reading stays free.'],
    ['What does Plus not change?', 'Reading the news. Every story, report, quote, count of who reported it and clip stays free for everyone, with or without an account. Plus adds every closer reading on every story and more of Ask.'],
    ['What does my subscription pay for?', 'Reading more of India\'s news. Every outlet costs money to read and check each day, so Plus is what lets Prism add outlets and Indian languages to news that stays free for everyone.']]; // lib/plusFaq.ts, verbatim
  function faq() { // while checkout is shut its question is first and open; else the first answer is open
    return (PL.soon ? FAQ : FAQ.slice(1)).map(function (f, i) {
      var q = UI.strings({ q: f[0], a: f[1] });
      return '<details' + (i === 0 ? ' open' : '') + '><summary' + lx(q('q')) + '>' + esc(q('q')) + icon('chevron', 'i--s') + '</summary><p class="body"' + lx(q('a')) + '>' + U.figs(q('a')) + '</p></details>';
    }).join('');
  }
  function plusMain() {
    return '<div class="pl"><h1 class="head pl-h"' + lx(s('plusH')) + '>' + esc(s('plusH')) + '</h1>' + w('plusLede', null, 'body pl-lede', 'p') + w('offerLine', null, 'facts pl-offer', 'p') +
      '<div class="pl-led">' + paidCol() + freeCol() + '</div>' + UI.section({ k: 'faq', name: s('faqH'), lang: s('faqH').en ? 'en' : null }, '<div class="pl-faq">' + faq() + '</div>') +
      w(PL.sold ? 'closeSold' : 'closeNot', null, 'pl-close', 'p') + '</div>';
  }
  function choosePlan(root, k) { // one chosen-plan value: the sentence and the action's label (or the label it returns to
    // when busy) both derive from it, at once (R4, F5)
    PL.plan = k;
    var pl = root.querySelector('.pl-pl'), b = root.querySelector('.pl-buy [data-buy]');
    if (pl) pl.innerHTML = U.figs(planSay(k));
    if (!b || PL.soon) return;
    if (b.dataset.idle != null) b.dataset.idle = s(PLANS[k].act); else b.querySelector('span').textContent = s(PLANS[k].act);
  }
  function buyResult(root, b) { // Razorpay's own checkout is not ours to draw: what comes back is ?pay=, said in place
    var r = Q.get('pay');
    busyOff(b);
    if (r === 'paid') { // a status, not the failure's alert; the "today" sentence goes; the rows stay shut; focus to what
      // replaced the button (F9, F15)
      say(root.querySelector('.pl-ok'), s('onPlus')); root.querySelector('.pl-pl').hidden = true;
      var f = root.querySelector('.pl-fst'); if (f) f.innerHTML = UI.state(s('included'));
      b.outerHTML = UI.button(s('yourPlan'), { href: 'account.html' + UI.keep() }); root.querySelector('.pl-buy .btn').focus();
      return;
    }
    root.querySelector('.pl-plans').disabled = false;
    if (r === 'declined') root.querySelector('.pl-al').innerHTML = declinedSay('pl-alb');
  }
  UI.plus = function (root) {
    root.innerHTML = own(plusMain());
    UI.wire(root, { keep: false }); UI.fit(root);
    root.addEventListener('change', function (e) { if (e.target.name === 'plan') choosePlan(root, e.target.value); });
    root.addEventListener('click', function (e) {
      var b = e.target.closest('.pl-buy [data-buy]');
      if (!b || b.getAttribute('aria-disabled') === 'true') return;
      say(root.querySelector('.pl-al'), '');
      root.querySelector('.pl-plans').disabled = true; // the rows wait while the action is busy (F5)
      busyOn(b, s('opening'));
      setTimeout(function () { buyResult(root, b); }, BUSY_MS);
    });
    root.addEventListener('retry', function () { // the plans load: the paid column drawn, focus to its heading
      PL.err = false; root.querySelector('.pl-pb').innerHTML = paidBody(); root.querySelector('#pl-ph').focus();
    });
  };

  // ---- The wall (B): in the closer reading's place, under its label: a state line with the count, the sentence, two
  // outlined answers of equal width and weight; one filled action on the screen stays Ask. Signed out: LensLocked's words ----
  var CAP = 10, USED_OUT = 3;
  function wall(lens, out) {
    var head = out ? UI.state(s('outT')) : UI.state(s('wallUsed', { used: CAP, cap: CAP }));
    var say1 = out ? s('outB', { used: USED_OUT, short: lens.short, plain: lens.plain || '' }) : s('wallSay');
    var acts = out ? UI.button(s('signInKeep'), { href: '#' }) + UI.button(s('everyReading'), { attrs: ' data-open="up" aria-haspopup="dialog"' })
      : UI.button(s('getPlus'), { attrs: ' data-open="up" aria-haspopup="dialog"' }) + UI.button(s('backReader'), { attrs: ' data-reader' });
    return '<div class="wl">' + head + '<p class="body wl-say"' + lx(say1) + '>' + U.figs(say1) + '</p><div class="wl-pair">' + acts + '</div></div>';
  }
  // ---- The upgrade sheet (lens-limit): A's checked gains (exact strings), B's one line of links, no count line (fix 21),
  // no price figure; pinned: the alert (drawn empty), the price sentence, the one main action, Not now. st: ready | out |
  // busy | declined | soon (C: the price without "today", the action disabled with its reason) ----
  function declinedSay(cls) { return '<span' + lx(s('failT')) + '>' + esc(s('failT')) + '</span><span class="' + (cls || 'up-alb') + '"' + lx(s('declined')) + '>' + esc(s('declined')) + '</span>'; }
  function upActs(st) { // every action is described by the sentence above it (a11y H1); not ready: the row's own line (C)
    var al = '<p class="state up-al" role="alert">' + (st === 'declined' ? declinedSay() : '') + '</p>';
    var no = UI.button(s('notNow'), { attrs: ' data-close' });
    if (st === 'soon') return al + w('mLine', null, 'up-pl', 'p', ' id="up-pl"') + payBtn(s('plusSoon'), 'up-pl up-why', { main: true, disabled: true }) + w('soonWhySheet', null, 'sec-l up-why', 'p', ' id="up-why"') + no;
    var main = st === 'out' ? payBtn(s('signInGet'), 'up-pl', { main: true, href: '#' }) :
      payBtn(st === 'busy' ? s('opening') : s('getPlusM'), 'up-pl', { main: true, busy: st === 'busy', disabled: st === 'busy', attrs: ' data-buy' });
    return al + '<p class="up-pl" id="up-pl"' + lx(renewOf('monthly')) + '>' + U.figs(renewOf('monthly')) + '</p>' + main + no;
  }
  function upSheet(st) {
    var links = st === 'soon' ? [UI.moreLink(esc(s('allPlans')), 'plus.html' + UI.keep({ checkout: 'soon' }))] :
      ['<a class="linkish" href="plus.html' + esc(UI.keep({ plan: 'founding' })) + '"' + lx(s('foundingLink')) + '>' + esc(s('foundingLink')) + '</a>', UI.moreLink(esc(s('allPlans')), 'plus.html' + UI.keep())];
    return task('up', s('upT'), checks(list('upGains')) + '<div class="up-links">' + dots(links) + '</div>', upActs(st));
  }
  function paidSheet(lens) { // the reading named with its pane and hue: the one place a hue speaks here (brief §2)
    var x = s('lensOpen', { lens: '\u0001' }), name = '<span class="up-lens" data-lens="' + lens.slot + '">' + UI.lensMark(lens.slug, { s: 1 }) + '<b lang="en" dir="ltr">' + esc(lens.short) + '</b></span>';
    return task('up', s('paidT'), '<p class="up-paid"' + lx(x) + '>' + esc(x).replace('\u0001', name) + '</p>' + w('receipt', null, 'body', 'p'), UI.button(s('backStory'), { main: true, attrs: ' data-close data-paid' }));
  }
  function wireUp(root, lens, onPaid) { // Get Plus: Opening… (busy, fill kept), then Razorpay's answer (?pay=declined) or paid
    root.addEventListener('click', function (e) {
      var b = e.target.closest('#up [data-buy]');
      if (!b || b.getAttribute('aria-disabled') === 'true') return;
      var d = b.closest('dialog'), al = d.querySelector('.up-al');
      al.textContent = ''; busyOn(b, s('opening'));
      d._t = setTimeout(function () {
        if (!d.open) return;
        if (Q.get('pay') === 'declined') { busyOff(b); al.innerHTML = declinedSay(); fitSheet(d); return; }
        swap(d, paidSheet(lens));
      }, BUSY_MS);
    });
    root.addEventListener('close', function (e) { if (e.target.id === 'up' && e.target.querySelector('[data-paid]')) onPaid(e.target); }, true);
  }

  // ---- /account (B's block, A's Payments): the plan's name, its state line, the one action that state allows; Refund at
  // the end of its window's line; Cancel last, outlined, alone under a hairline. Yearly confirms in place; monthly opens
  // C's cancel sheet. No payment-method row (no datum, R20) ----
  function known(k, list, dflt) { var v = Q.get(k); return list.indexOf(v) >= 0 ? v : dflt; }
  var AC = { plan: known('plan', ['active', 'monthly', 'ending', 'pastdue', 'lapsed'], 'active'), confirm: null, why: known('why', ['use', 'price', 'missing', 'else'], ''), t: 0, endKey: 'mName' };
  function acState() { // [name, the state line, the line under it, the actions]
    var p = AC.plan;
    if (p === 'active') return [s('yName'), s('renews', { date: DATES.year }), null, 'refund'];
    if (p === 'monthly') return [s('mName'), s('renews', { date: DATES.month }), null, 'cancel'];
    if (p === 'ending') return [s(AC.endKey), s('ends', { date: AC.endDate || DATES.month }), null, '']; // the plan keeps its own name (critic M10)
    if (p === 'pastdue') return [s('mName'), s('pastDue'), null, 'email'];
    if (p === 'refunded') return [s('freeName'), s('refunded', { amount: '₹1,199' }), s('freeLine'), 'get'];
    return [s('freeName'), s('ended', { date: DATES.today }), s('freeLine'), 'get'];
  }
  function confirmBox(kind) { // in place (PlanCard): the sentence, the destructive verb outlined (never filled), Keep Plus
    var x = kind === 'refund' ? s('confirmRefund', { amount: '₹1,199' }) : s('confirmCancel', { date: DATES.year });
    return '<div class="ac-cf"><p class="body" tabindex="-1"' + lx(x) + '>' + U.figs(x) + '</p><div class="btn-row">' +
      UI.button(kind === 'refund' ? s('yesRefund') : s('yesCancel'), { attrs: ' data-yes="' + kind + '"' }) + UI.button(s('keepPlus'), { attrs: ' data-stay="' + kind + '"' }) + '</div></div>';
  }
  function acActs(kind) {
    // drawn with the page, so plain text under the state line, not an alert (a11y L23); the title alone on its line (F2)
    if (kind === 'email') return '<p class="ac-al"><b class="ac-alt"' + lx(s('alertT')) + '>' + esc(s('alertT')) + '</b> ' + w('alertB', { amount: '₹149', date: DATES.grace }) + '</p><p>' + UI.button(s('checkEmail'), { main: true, href: '#' }) + '</p>';
    if (kind === 'get') return '<p>' + UI.button(s('getPlus'), { main: true, href: 'plus.html' + UI.keep() }) + '</p>';
    var out = '';
    if (kind === 'refund') out += AC.confirm === 'refund' ? confirmBox('refund') : '<div class="ac-win">' + w('refundWin', { date: DATES.refundTo }, null, 'p') + UI.button(s('refund'), { attrs: ' data-ask="refund"' }) + '</div>';
    if (kind === 'refund' || kind === 'cancel') {
      out += '<div class="ac-cancel">' + (AC.confirm === 'cancel' ? confirmBox('cancel') : UI.button(s('cancel'), kind === 'cancel' ? { attrs: ' data-open="cancel" aria-haspopup="dialog"' } : { attrs: ' data-ask="cancel"' })) + '</div>';
    }
    return out;
  }
  function planBlock() {
    var st = acState();
    return '<h3 class="ac-name" tabindex="-1"' + lx(st[0]) + '>' + esc(st[0]) + '</h3>' + UI.state(st[1]) + (st[2] ? '<p class="sec-l"' + lx(st[2]) + '>' + esc(st[2]) + '</p>' : '') + acActs(st[3]);
  }
  function payRows(loaded) {
    var q = loaded ? '' : Q.get('payments'), p = AC.plan;
    if (q === 'error') return '<div class="msg"><p class="state" role="alert"' + lx(s('payErrT')) + '>' + esc(s('payErrT')) + '</p>' + w('payErrB', null, 'sec-l', 'p') + UI.button(t('tryAgain'), { attrs: ' data-retry' }) + '</div>';
    if (q === 'empty') return w('noCharges', null, 'body', 'p');
    var row = p === 'active' || p === 'refunded' ? [DATES.today, s('yName'), '₹1,199'] : p === 'lapsed' || p === 'pastdue' ? [DATES.lastMonth, s('mName'), '₹149'] : [DATES.today, s('mName'), '₹149'];
    return '<ul class="ac-pay"><li><span' + lx(row[1]) + '>' + esc(row[1]) + '</span><span class="ac-amt" dir="ltr">' + esc(row[2]) + '</span>' +
      '<span class="facts">' + dots([esc(row[0]), '<span' + lx(s('paid')) + '>' + esc(s('paid')) + '</span>']) + '</span>' +
      '<a class="more-link" href="#" target="_blank" rel="noopener"' + lx(s('invoice')) + '><span>' + esc(s('invoice')) + '</span>' + icon('out', 'i--out') + '</a></li></ul>';
  }
  function accountMain() {
    var sec = function (k, key, body) { return UI.section({ k: k, name: s(key), lang: s(key).en ? 'en' : null }, body, { id: k }); };
    return '<div class="ac"><h1 class="head ac-h"' + lx(s('account')) + '>' + esc(s('account')) + '</h1>' + sec('plan', 'yourPlan', '<div class="ac-plan">' + planBlock() + '</div>') +
      sec('payments', 'payments', payRows()) + '</div>';
  }
  function cancelBody(hid) { // C: the reasons, optional; the offer the reason earns, a sentence and a hug-width outlined button
    var why = [['use', s('rUse')], ['price', s('rPrice')], ['missing', s('rMissing')], ['else', s('rElse')]];
    return w('keepUntil', { date: DATES.month }, 'body', 'p') + UI.choices(s('why'), why, { chosen: [AC.why], name: 'why' }) + '<div class="cx-off" aria-live="polite">' + offerFor(AC.why) + '</div>';
  }
  function offerFor(why) { // CancelSheet.tsx: Too expensive earns the switch; every other reason the pause block (not enabled
    // here: its sentence); Missing something adds the field before it (F17)
    if (!why) return '';
    if (why === 'price') return '<h3 class="label"' + lx(s('switchH')) + '>' + U.figs(s('switchH')) + '</h3>' + w('switchS', { date: DATES.month }, 'sec-l', 'p', ' id="cx-sw"') +
      w('yLine', null, 'sec-l', 'p', ' id="cx-pl"') + payBtn(s('switchB'), 'cx-pl cx-sw', { attrs: ' data-switch' }); // the yearly row's own line (H1)
    return (why === 'missing' ? UI.textField(s('missingQ'), {}).replace('<input ', '<input maxlength="140" ') : '') + w('pauseNo', null, 'sec-l', 'p');
  }
  function cancelSheet() { return task('cancel', s('beforeGo'), cancelBody(), w('oneClick', null, 'facts', 'p') + UI.button(s('cancelAnyway'), { attrs: ' data-cancel-anyway' })); }
  function doneSheet(kind) { // after Cancel anyway, or the switch: what happens and when, the email, Close
    var title = kind === 'switch' ? s('yearlyStarts', { date: DATES.month }) : s('willEnd', { date: DATES.month });
    return task('cancel', title, (kind === 'switch' ? '' : w('noFurther', null, 'body', 'p')) + w('emailOnWay', null, 'sec-l', 'p'), UI.button(s('close'), { main: true, attrs: ' data-close data-done="' + kind + '"' }));
  }
  function drawPlan(root, focusSel) { // any redraw drops a pending Refund or Cancel (Keep Plus while busy: F6)
    clearTimeout(AC.t);
    root.querySelector('.ac-plan').innerHTML = planBlock();
    var f = focusSel && root.querySelector(focusSel);
    if (f) f.focus();
    return f;
  }
  function acClick(root, e) {
    var ask = e.target.closest('[data-ask]'), keep = e.target.closest('[data-stay]'), yes = e.target.closest('[data-yes]');
    if (ask && ask.getAttribute('aria-disabled') !== 'true') { AC.confirm = ask.dataset.ask; drawPlan(root, '.ac-cf .body'); }
    if (keep) { AC.confirm = null; say(root.querySelector('main .busy-st'), ''); drawPlan(root, '[data-ask="' + keep.dataset.stay + '"]'); }
    if (yes && yes.getAttribute('aria-busy') !== 'true') { // busy: the other action waits; Keep Plus still answers and drops it
      var kind = yes.dataset.yes, from = AC.plan;
      busyOn(yes, kind === 'refund' ? s('refunding') : s('cancelling'));
      root.querySelectorAll('.ac-plan [data-ask]').forEach(function (x) { x.setAttribute('aria-disabled', 'true'); });
      AC.t = setTimeout(function () {
        AC.confirm = null; AC.plan = kind === 'refund' ? 'refunded' : 'ending'; AC.endKey = from === 'active' ? 'yName' : 'mName'; AC.endDate = DATES.year;
        say(root.querySelector('main .busy-st'), ''); drawPlan(root, '.ac-name');
      }, BUSY_MS);
    }
    var any = e.target.closest('[data-cancel-anyway], [data-switch]');
    if (any && any.getAttribute('aria-busy') !== 'true') {
      var d = any.closest('dialog'), kind = any.hasAttribute('data-switch') ? 'switch' : 'cancel';
      busyOn(any, kind === 'switch' ? s('opening') : s('cancelling'));
      d._t = setTimeout(function () { if (d.open) swap(d, doneSheet(kind)); }, BUSY_MS);
    }
  }
  UI.account = function (root) {
    root.innerHTML = own(accountMain(), cancelSheet());
    UI.wire(root, { keep: false }); wireSheets(root); UI.fit(root);
    root.addEventListener('click', function (e) { acClick(root, e); });
    root.addEventListener('change', function (e) {
      if (e.target.name !== 'why') return;
      AC.why = e.target.value; var o = e.target.closest('dialog').querySelector('.cx-off'); o.innerHTML = offerFor(AC.why); fitSheet(e.target.closest('dialog'));
    });
    root.addEventListener('close', function (e) { // done: the block takes the new state; focus to it (the opener is gone)
      var d = e.target, done = d.querySelector('[data-done]');
      if (d.id !== 'cancel' || !done) return;
      AC.plan = done.dataset.done === 'switch' ? 'monthly' : 'ending'; AC.endKey = 'mName'; AC.endDate = DATES.month;
      drawPlan(root, '.ac-name'); // after ui.js's own return of focus: the Cancel it would return to is gone
      AC.why = ''; swap(d, cancelSheet(), true); // the sheet as it was, for another open
    }, true);
    root.addEventListener('retry', function () { var b = root.querySelector('#payments .sec-body'); b.innerHTML = payRows(true); var h = b.closest('section').querySelector('.sh'); h.tabIndex = -1; h.focus(); });
    var d = Q.get('sheet') === 'cancel' && openSheet(root, 'cancel');
    if (d && Q.get('done') === '1') swap(d, doneSheet('cancel'));
  };

  UI.p2 = { s: s, w: w, openSheet: openSheet, wireSheets: wireSheets, wall: wall, upSheet: upSheet, paidSheet: paidSheet, wireUp: wireUp, planRow: planRow, soldRow: soldRow,
    planBlock: planBlock, payBtn: payBtn, renewOf: renewOf, cancelSheet: cancelSheet, doneSheet: doneSheet, AC: AC }; // what ui-2d2-audio.js and the board read
})();
