/* Prism v3 · D · the rows past part 1 (T-082-i-2b part 2): each block's live wiring and the pins the generic painter
   cannot draw. Built only from part 1's families (seat, floods, press, busy ring, done hold) through window.PRISM_KIT.
   Loaded after prototype.js and before the start; declares no global. Copy is the specs' (named per row). */
'use strict';
{
const K = window.PRISM_KIT, { $, $$, h, put, t, S, icon, ms, wait, frame, net, say, disable, act, actPaint, busy, seatOf, seatTo, freeze, PIN_EL } = K;
const LEAD = DATA.edition[0], ED = DATA.edition;
/* a simulated clip's length: a fake, like NET_MS, not design */
const CLIP_MS = 4 * K.NET_MS;

/* strings: English where no draft exists (put() marks those lang="en") */
Object.assign(K.X, {
  notNow: ['Not now'], turnOn: ['Turn on'], turningOn: ['Turning on…'], chooseOne: ['Choose at least one, or Not now.'], alertsOn: ['Alerts are on.'],
  time: ['Time'], toldAt: ["You'll be told at {time}."], emailK: ['Email'], daily: ['Daily'], weekly: ['Weekly'], off: ['Off'],
  readIn: ['Read the news in'], everyLang: ['Every language'], change: ['Change'], changeOf: ['Change {setting}'], signOut: ['Sign out'], signingOut: ['Signing out…'], signIn: ['Sign in'],
  yourPlan: ['Your plan'], free: ['Free'], corrected: ['Corrected {day}'], next: ['Next'], previous: ['Previous'], kOfN: ['{k} of {n}'],
  yName: ['Plus · yearly'], mName: ['Plus · monthly'], yLine: ['₹1,199 a year, including ₹182.90 GST (18%). ≈ ₹100 a month. Renews until you cancel.'],
  mLine: ['₹149 a month, including ₹22.73 GST (18%). Renews until you cancel.'], yAct: ['Get Plus yearly'], mAct: ['Get Plus monthly'], opening: ['Opening…'],
  opensSoon: ['Opens soon'], soonWhy: ['Checkout opens soon; until then nothing on this page can be bought and nothing is charged.'],
  failT: ['The payment did not go through'], declined: ["That payment did not go through. Nothing was charged; Razorpay's sheet is still open — try UPI or another card."],
  onPlus: ["You're on Plus. Manage it from your account."], play: ['Play'], pause: ['Pause'], loadingE: ['Loading…'],
  clipFail: ['This clip did not load.'], clipEnded: ['The last clip has ended.'], blocked: ['Notifications are blocked for this site'],
  blockedS: ["Your browser is set to block them. Allow notifications for readprism.news in the browser's site settings, then come back."], useEmail: ['Use email instead']
});
const hook = f => { K.applyHooks.push(f); };
const pinned = sel => { const d = $(sel); d.dataset.pinned = '1'; return d; };
const swPaint = (b, on) => b.classList.toggle('on', on); // a gated switch is a button: its stored value is a class, never aria-checked

/* ---- radio rows on the page (Email, plans): one Tab stop, arrows move and choose, the group seat travels ---- */
function radios(grp, onPick) {
  const opts = () => $$('.c-opt', grp), roving = () => opts().forEach(o => { o.tabIndex = o.getAttribute('aria-checked') === 'true' ? 0 : -1; });
  const pick = async o => { if (o.getAttribute('aria-checked') === 'true' || grp.getAttribute('aria-busy')) return; const was = opts().find(x => x.getAttribute('aria-checked') === 'true');
    opts().forEach(x => x.setAttribute('aria-checked', String(x === o))); roving(); seatTo(grp, o); if (onPick && await onPick(o) === false) { opts().forEach(x => x.setAttribute('aria-checked', String(x === was))); roving(); seatTo(grp, was); } };
  grp.addEventListener('click', e => { const o = e.target.closest('.c-opt'); if (o) pick(o); });
  grp.addEventListener('keydown', e => { const list = opts(), n = K.arrowStep(e, list.length, list.findIndex(o => o.tabIndex === 0)); if (n == null) return; pick(list[n]); list[n].focus(); });
  roving();
}
const optRow = (v, on, ...kids) => h('button', { class: 'c-opt press', role: 'radio', type: 'button', 'data-v': v, 'aria-checked': String(on) }, ...kids, h('span', { class: 'ck' }, icon('check')));
/* multiple choice rows: each chosen row carries its own seat and the check */
function multi(grp, items, onChange) {
  grp.replaceChildren(...items.map(([v, label, on, lang]) => h('button', { class: 'c-opt press', role: 'checkbox', type: 'button', 'data-v': v, 'aria-checked': String(on) },
    h('span', { text: label, lang, dir: lang ? P.dirOf(lang) : null }), h('span', { class: 'ck' }, icon('check')), K.seatEl())));
  $$('.c-opt', grp).forEach(o => { o.onclick = () => { if (grp.getAttribute('aria-busy')) return; o.setAttribute('aria-checked', String(o.getAttribute('aria-checked') !== 'true')); if (onChange) onChange(); }; });
}
const ticked = grp => $$('.c-opt[aria-checked="true"]', grp);

/* ---- Share, quiet in the top bar, and the icon button (share-card.md; ruling R1): "Link copied" in its own status line
   for --t-hold, in place, never a toast; a refusal says so ---- */
function copied(st, on) { st.textContent = ''; if (on) requestAnimationFrame(() => put(st, 'linkCopied').prepend(icon('check', true))); } // set on the next frame, so a repeat copy is a fresh mutation and is re-announced
function copyIn(b, st, err) {
  let hold; // a second copy restarts the hold, so the first copy's timer cannot clear the second's line
  b.onclick = async () => { err.textContent = ''; try { await K.copyLink(); copied(st, true); clearTimeout(hold); hold = setTimeout(() => copied(st, false), ms('--t-hold')); } catch { say(err, 'copyFailed'); } };
  return { done: () => copied(st, true), error: () => say(err, 'copyFailed') };
}
PIN_EL['share-quiet'] = copyIn($('#shareQ'), $('#shareQ-st'), $('#err-shareq'));
PIN_EL['icon-button'] = copyIn($('#iconBtn'), $('#iconBtn-st'), $('#err-icon'));

/* ---- the outlined button's other verbs: Try again (busy on itself, DESIGN.md Numbers) and the toggle's lit rim ---- */
$('#tryBtn').onclick = () => act($('#tryBtn'));
Object.assign(PIN_EL['outlined-button'], { selected: () => { freeze($('#shareBtn')); seatOf($('#shareBtn')).classList.add('on'); }, busy: () => { freeze($('#tryBtn')); $('#tryBtn').classList.add('is-busy'); actPaint($('#tryBtn'), 'busy'); } });

/* ---- Clear: busy runs its ring; done = the field is empty and focus is back in it ---- */
Object.assign(PIN_EL['quiet-text-control'], {
  busy: el => { el.hidden = false; freeze(el); el.setAttribute('aria-busy', 'true'); busy(seatOf(el), true); },
  done: el => { $('#q').value = ''; el.hidden = true; $('#searchForm .c-fld').classList.add('is-focus'); }
});

/* ---- Follow's panel (a sheet under 600, anchored glass from 600): the switch inside, Unfollow, the toast ---- */
const openFP = () => { pinned('#popEl'); K.paintFollow('on'); K.followPanel($('#followBtn')); };
const panelPins = {
  focus: async () => { openFP(); await frame(); $('.c-sw', K.panelEl()).classList.add('is-focus'); },
  selected: async () => { S.alerts = true; openFP(); },
  busy: el => { freeze(el); K.paintFollow('busyOff'); },
  done: () => { K.paintFollow('off'); K.toast('unfollowed', true); },
  error: async () => { openFP(); await frame(); say($('.c-swrow .c-err', K.panelEl()), 'notSaved'); },
  arrive: K.surfacePin(openFP, K.panelEl), leave: K.surfacePin(openFP, K.panelEl, true)
};
PIN_EL['follow-panel'] = panelPins; PIN_EL['anchored-panel'] = panelPins;

hook(() => $('#followLoad').setAttribute('aria-label', t('follow').s + ': ' + P.headline(LEAD, S.script).text));

/* ---- "{n} more": choosing a row closes the sheet, the chip joins the row, focus returns to "{n} more" ---- */
PIN_EL['more-chip'] = { done: () => { K.pickSubj('tech', true); $('#chips .c-chip.more').classList.add('is-focus', 'is-done'); } };

/* ---- the rail (record, story): its current item is the ink seat, as a destination ---- */
const rail = $('#rail');
rail.replaceChildren(...DATA.stories.slice(0, 3).map((s, i) => h('a', { class: 'c-opt press', href: '#rail-item', 'aria-current': i ? null : 'page' }, h('span', { text: s.label, lang: 'en', dir: 'ltr' }))), K.seatEl());
let railReq = 0;
rail.addEventListener('click', async e => {
  const a = e.target.closest('.c-opt'); if (!a) return; e.preventDefault(); if (a.hasAttribute('aria-current')) return; const req = ++railReq, s = seatOf(a);
  $$('.c-opt', rail).forEach(x => x.toggleAttribute('aria-current', false)); a.setAttribute('aria-current', 'page'); seatTo(rail, a); busy(s, true); rail.setAttribute('aria-busy', 'true');
  await wait(K.NET_MS); if (req !== railReq) return; // the page loads; its own failure is the page's
  rail.removeAttribute('aria-busy'); K.done(s);
});
hook(() => requestAnimationFrame(() => seatTo(rail, K.chosenOf(rail), true)));
PIN_EL['rail-item'] = { busy: el => { K.PIN.selected(el); busy(seatOf(el), true); rail.setAttribute('aria-busy', 'true'); }, done: el => { K.PIN.selected(el); seatOf(el).setAttribute('data-done', ''); } };

/* ---- the compact lens bar: its own pins; the sheet of lenses arrives and leaves ---- */
PIN_EL['lens-bar-compact'] = {
  selected: el => { freeze(el); K.setLens('cyber'); },
  busy: el => { freeze(el); K.setLens('cyber'); el.setAttribute('aria-busy', 'true'); busy(seatOf(el), true); },
  done: el => { freeze(el); K.setLens('cyber'); seatOf(el).setAttribute('data-done', ''); K.scope(); },
  error: () => say($('#err-lens1'), 'notSaved'),
  arrive: K.surfacePin(() => K.lensSheet($('#lensOne')), () => $('#sheetEl')), leave: K.surfacePin(() => K.lensSheet($('#lensOne')), () => $('#sheetEl'), true)
};

/* ---- the sheet: Close in focus; a loading body (the skeleton, "Loading" said); done = closed, focus on its opener ---- */
const whoOpen = () => K.whoSheet($('#whoBtn'));
PIN_EL.sheet = Object.assign({}, PIN_EL.sheet, { // sheet and task-dialog shared one object in part 1: copy, never mutate it
  focus: async () => { whoOpen(); await frame(); $('#sheetEl .c-lip .c-q').classList.add('is-focus'); },
  busy: () => K.openSheet(t('whoReported').s, [h('p', { class: 'vh', role: 'status', k: ['loading'] }), K.skelRows(3)], $('#whoBtn')),
  done: () => $('#whoBtn').classList.add('is-focus', 'is-done'),
  error: () => K.openSheet(t('whoReported').s, K.whoError(), $('#whoBtn'))
});
PIN_EL['sheet-close'] = Object.fromEntries(['hover', 'pressed', 'focus'].map(st => [st, async () => { whoOpen(); await frame(); $('#sheetEl .c-lip .c-q').classList.add('is-' + st); }]));
PIN_EL['sheet-choice-row'].done = () => PIN_EL['destination-phone'].done($('#dests .c-dest:nth-child(2)'));
PIN_EL.toast.done = () => K.toast('followingState', true);

/* ---- the explanation (notification-explanation.md): two kinds, Turn on (main) and Not now; inline and as the task sheet ---- */
function explBody(p, inSheet) {
  const kinds = h('div', { class: 'c-opts c-multi', role: 'group', id: p + '-k', 'aria-label': t('tStory').s });
  const on = h('button', { class: 'c-btn main press', type: 'button', id: p + '-on', 'data-why': p + '-why', 'data-err': p + '-e', 'aria-describedby': p + '-why' },
    h('span', { class: 'c-lbl' }, h('span', { class: 'cur', 'data-s': 'idle', k: ['turnOn'] }), h('span', { 'data-s': 'busy', k: ['turningOn'] })), K.seatEl());
  const no = h('button', { class: 'c-btn out press', type: 'button', k: ['notNow'] });
  multi(kinds, [['stories', t('swStories').s, true], ['daily', t('swDaily').s, false]], () => disable(on, !ticked(kinds).length));
  on.onclick = () => act(on, () => { if (inSheet) K.closeSheet(true); put($('#ex-said'), 'alertsOn'); });
  no.onclick = () => { if (inSheet) K.closeSheet(true); };
  return [kinds, h('p', { class: 'c-err', role: 'alert', id: p + '-e' }), h('div', { class: 'c-acts' }, on, no), h('p', { class: 'c-why', role: 'status', id: p + '-why', 'data-k': 'chooseOne' })];
}
const explSheet = from => K.openSheet(t('tStory').s, explBody('exs', true), from);
const exHost = $('#ex-host');
hook(() => { exHost.replaceChildren(...explBody('ex')); });
const exOn = () => $('#ex-on');
PIN_EL['explanation-actions'] = {
  selected: () => $('#ex-k .c-opt:nth-child(2)').setAttribute('aria-checked', 'true'),
  disabled: () => { $$('#ex-k .c-opt').forEach(o => o.setAttribute('aria-checked', 'false')); freeze(exOn()); disable(exOn(), true); },
  busy: () => { freeze(exOn()); actPaint(exOn(), 'busy'); }, done: () => { freeze(exOn()); actPaint(exOn(), 'done', true); put($('#ex-said'), 'alertsOn'); },
  error: () => actPaint(exOn(), 'error')
};
const exsOpen = async () => { explSheet($('#gsw')); await frame(); return $('#exs-on'); };
PIN_EL['task-dialog'] = Object.assign({}, PIN_EL['task-dialog'], {
  focus: async () => { await exsOpen(); $('#sheetT').classList.add('is-focus'); },
  busy: async () => { const b = await exsOpen(); freeze(b); actPaint(b, 'busy'); },
  done: () => { put($('#ex-said'), 'alertsOn'); $('#ex-said').classList.add('is-done'); },
  error: async () => actPaint(await exsOpen(), 'error')
});

/* ---- the select (Time, settings-row.md): at once; "Saving…" in the row's status; done = the sentence takes the new time ---- */
const time = $('#time'), timeFld = $('#time-fld'), timeSt = $('#time-st'), timeErr = $('#time-e');
for (let m = 7 * 60; m <= 21 * 60 + 30; m += 30) { const x = String(Math.floor(m / 60)).padStart(2, '0') + ':' + (m % 60 ? '30' : '00'); time.append(h('option', { value: x, text: x, selected: x === '07:30' })); } // spec 03's times
let timeOk = time.value;
const toldAt = () => { const p = $('#time-s'); put(p, 'toldAt', { time: timeOk }); p.classList.remove('c-print'); p.getBoundingClientRect(); p.classList.add('c-print'); };
time.onchange = async () => {
  const s = seatOf(timeFld); timeErr.textContent = ''; busy(s, true); put(timeSt, 'saving');
  try { await net(); timeOk = time.value; K.done(s); timeSt.textContent = ''; toldAt(); }
  catch { busy(s, false); timeSt.textContent = ''; time.value = timeOk; say(timeErr, 'notSaved'); }
};
hook(toldAt);
PIN_EL.select = { selected: () => {}, busy: el => { freeze(el); busy(seatOf(el), true); put(timeSt, 'saving'); }, done: el => { freeze(el); seatOf(el).setAttribute('data-done', ''); toldAt(); }, error: () => say(timeErr, 'notSaved') };

/* ---- the gated switch: a button that opens the explanation and does not move; its stored value in words ---- */
const gsw = $('#gsw');
const gswSay = () => { $('#gsw-d').textContent = t('blocked').s + ' · ' + (gsw.classList.contains('on') ? 'On' : 'Off'); };
function blockedSheet(from) { // the blocked body (d/you.html?sheet=blocked): what to do in the browser, email instead, Not now
  const mail = h('button', { class: 'c-btn main press', type: 'button', k: ['useEmail'] }), no = h('button', { class: 'c-btn out press', type: 'button', k: ['notNow'] });
  mail.onclick = async () => { if (await K.closeSheet()) $('#em').focus(); }; no.onclick = () => K.closeSheet(true);
  K.openSheet(t('blocked').s, [h('p', { k: ['blockedS'] }), h('div', { class: 'c-acts' }, mail, no)], from);
}
gsw.onclick = () => blockedSheet(gsw);
hook(gswSay);
PIN_EL['gated-switch'] = { selected: el => { swPaint(el, true); gswSay(); }, done: () => blockedSheet(gsw) };

/* ---- choice rows, single (Email: Daily · Weekly · Off): at once; the group busy, the seat's ring; a failure goes back ---- */
const emf = $('#emf'), emfSt = $('#emf-st');
emf.replaceChildren(...[['daily', 'daily'], ['weekly', 'weekly'], ['off', 'off']].map(([v, k], i) => optRow(v, i === 1, h('span', { k: [k] }))), K.seatEl());
radios(emf, async o => {
  const s = seatOf(o); $('#emf-e').textContent = ''; emf.setAttribute('aria-busy', 'true'); busy(s, true); put(emfSt, 'saving');
  try { await net(); K.done(s); return true; } catch { busy(s, false); say($('#emf-e'), 'notSaved'); return false; } finally { emf.removeAttribute('aria-busy'); emfSt.textContent = ''; }
});
hook(() => { $$('.c-opt > span:first-child', emf).forEach((sp, i) => put(sp, ['daily', 'weekly', 'off'][i])); requestAnimationFrame(() => seatTo(emf, K.chosenOf(emf), true)); });
PIN_EL['choice-row'] = { busy: el => { freeze(el); emf.setAttribute('aria-busy', 'true'); busy(seatOf(el), true); put(emfSt, 'saving'); } };

/* ---- search results: the outlets' own headlines in their scripts; busy = three skeleton rows ---- */
const srRows = () => ['hi', 'kn', 'ur'].map(l => LEAD.outletHeadlines.find(o => o.lang === l)).filter(Boolean).map(o => K.simpleRow({ text: o.title, lang: o.lang, meta: o.outlet }));
hook(() => $('#sr-rows').replaceChildren(...srRows()));
const current = el => el.setAttribute('aria-current', 'true');
PIN_EL['search-result-row'] = { selected: current, busy: () => { const sk = K.skelRows(3); sk.classList.add('is-busy'); $('#sr-rows').replaceChildren(sk); put($('#sr-st'), 'loading'); } };
PIN_EL['story-row'].selected = current;

/* ---- the lead headline: one block, the row's family at the cover's size ---- */
hook(() => { const hd = P.headline(LEAD, S.script), a = $('#leadA'); a.replaceChildren(h('span', { class: 'c-ht', text: hd.text, lang: hd.lang, dir: hd.dir })); $('#lead-who').textContent = hd.line; });
$('#leadA').onclick = e => e.preventDefault();

/* ---- the edition sequence: one happening, Previous · {k} of {n} · Next; a step loads, prints, and focus goes to the article ---- */
let edK = 0;
function edPaint() {
  const art = K.storyRow(ED[edK], edK); art.tabIndex = -1; $('#ed-step').replaceChildren(art);
  put($('#ed-prev .c-lbl > span'), edK ? 'previous' : 'navToday'); put($('#ed-k'), 'kOfN', { k: edK + 1, n: ED.length });
  put($('#ed-next .c-lbl > span'), 'next'); return art;
}
async function edStep(d, b) { // b: the pressed one carries the busy ring
  const next = Math.max(0, Math.min(ED.length - 1, edK + d)); if (next === edK || $('#ed-foot [aria-busy]')) return;
  $('#ed-step').replaceChildren(K.skelRows(1)); put($('#ed-st'), 'loading');
  await act(b, () => { edK = next; $('#ed-st').textContent = ''; const art = edPaint(); art.classList.add('c-print'); art.focus({ preventScroll: true }); K.announce('kOfN', { k: edK + 1, n: ED.length }); });
  if (edK !== next) { edPaint(); $('#ed-st').textContent = ''; } // it failed: the article it was on comes back
}
$('#ed-next').onclick = () => edStep(1, $('#ed-next')); $('#ed-prev').onclick = () => edStep(-1, $('#ed-prev'));
hook(edPaint);
PIN_EL['edition-row'] = {
  busy: () => { $('#ed-step').replaceChildren(K.skelRows(1)); $('#ed-step > .c-skel').classList.add('is-busy'); put($('#ed-st'), 'loading'); freeze($('#ed-next')); actPaint($('#ed-next'), 'busy'); },
  done: () => { edK = 1; const art = edPaint(); art.classList.add('c-print'); $('.c-open', art).classList.add('is-focus', 'is-done'); }
};

/* ---- the coverage count: done = Who reported it is open (the count itself unchanged) ---- */
PIN_EL['coverage-count'] = { done: el => K.whoSheet(el) };

/* ---- report rows (Who reported it): the whole row opens the publisher; titles in their own scripts ---- */
hook(() => $('#rep-rows').replaceChildren(...['en', 'hi', 'kn', 'ur'].map(l => LEAD.outletHeadlines.find(o => o.lang === l)).filter(Boolean).map(o => h('article', { class: 'c-row c-rep2' },
  h('div', { class: 'o' }, h('span', { text: o.outlet, lang: 'en', dir: 'ltr' }), h('span', { class: 'c-st', text: K.langName(o.lang), lang: o.lang }), h('span', { class: 'mono', text: K.timeOf(o.publishedAt) })),
  h('h3', {}, h('a', { class: 'c-open', href: '#report-row' }, h('span', { class: 'c-ht', text: o.title, lang: o.lang, dir: P.dirOf(o.lang) })))))));
$('#rep-rows').addEventListener('click', e => { if (e.target.closest('a')) e.preventDefault(); });

/* ---- the timeline: two items, then Older developments (busy on itself) appends the next two and focus goes to the first ---- */
const TL = DATA.story.timeline, tl = $('#tl'), tlMore = $('#tl-more');
let tlN = 2;
const tlItem = x => h('li', { class: 'c-row' }, h('time', { class: 'mono c-st', datetime: x.at, text: K.timeOf(x.at) }),
  h('h3', {}, h('a', { class: 'c-open', href: '#timeline-item' }, h('span', { class: 'c-ht', text: x.title, lang: x.lang, dir: P.dirOf(x.lang) }))), h('p', { class: 'c-who', text: x.outlet, lang: 'en', dir: 'ltr' }));
const tlPaint = () => { tl.replaceChildren(...TL.slice(0, tlN).map(tlItem)); tlMore.hidden = tlN >= TL.length; };
function tlOlder(pinnedDone) {
  const from = tlN; tlN = Math.min(TL.length, tlN + 2); tlPaint();
  const first = tl.children[from]; [...tl.children].slice(from).forEach(li => li.classList.add('c-print'));
  if (first) pinnedDone ? $('.c-open', first).classList.add('is-focus', 'is-done') : $('.c-open', first).focus({ preventScroll: true });
}
tlMore.onclick = () => act(tlMore, () => tlOlder());
tl.addEventListener('click', e => { if (e.target.closest('a')) e.preventDefault(); });
hook(tlPaint);
PIN_EL['timeline-item'] = { busy: () => { freeze(tlMore); tlMore.classList.add('is-busy'); actPaint(tlMore, 'busy'); }, done: () => tlOlder(true), error: () => actPaint(tlMore, 'error') };

/* ---- the corrected line: a link to Corrections (state-marker.md) ---- */
hook(() => put($('#corA'), 'corrected', { day: P.day(LEAD.latestPublishedAt, S.script) }));

/* ---- footer links: the current page is the ink seat (link.md: aria-current in a list of links) ---- */
const links = $('#foot-links');
links.replaceChildren(...['help', 'corrections', 'sources', 'grievance'].map((k, i) => h('a', { class: 'c-lnk press', href: '#link', 'aria-current': i ? null : 'page', k: [k] })), K.seatEl());
links.addEventListener('click', e => { const a = e.target.closest('.c-lnk'); if (!a) return; e.preventDefault(); $$('.c-lnk', links).forEach(x => x.toggleAttribute('aria-current', false)); a.setAttribute('aria-current', 'page'); seatTo(links, a); });
hook(() => { $$('.c-lnk', links).forEach((a, i) => put(a, ['help', 'corrections', 'sources', 'grievance'][i])); requestAnimationFrame(() => seatTo(links, K.chosenOf(links), true)); });

/* ---- settings: an onward row, Change (opens the language sheet), Sign out (busy, then Sign in in its place) ---- */
$('#setA').onclick = e => e.preventDefault();
const signOut = $('#signOut'), signedOut = () => { signOut.hidden = true; $('#signIn').hidden = false; };
signOut.onclick = () => act(signOut, signedOut);
$('#signIn').onclick = () => { $('#signIn').hidden = true; signOut.hidden = false; };
hook(() => $('#chg').setAttribute('aria-label', t('changeOf', { setting: t('readIn').s }).s));
PIN_EL['settings-change'] = { busy: () => { freeze(signOut); signOut.classList.add('is-busy'); actPaint(signOut, 'busy'); }, done: () => { signedOut(); $('#signIn').classList.add('is-done'); } };

/* ---- languages (language-picker.md): multiple, each row its own seat and check; Save; the value reprints ---- */
const langs = $('#langs'), langSave = $('#lang-save'), LANG_ROWS = ['en', 'hi', 'kn', 'ur'];
let langOn = ['en', 'hi'];
const langValue = () => { const v = $('#lang-v'), w = langOn.length ? langOn.map(K.langName).join(' · ') : t('everyLang').s; v.textContent = w; $('#lang-v2').textContent = w; v.classList.remove('c-print'); v.getBoundingClientRect(); v.classList.add('c-print'); };
const langPaint = () => multi(langs, LANG_ROWS.map(l => [l, K.langName(l), langOn.includes(l), l]));
langSave.onclick = () => act(langSave, () => { langOn = ticked(langs).map(o => o.dataset.v); langValue(); });
$('#chg').onclick = () => { // Change opens the task sheet of the same rows, with its own Save
  const g = h('div', { class: 'c-opts c-multi', role: 'group', 'aria-label': t('readIn').s }), sv = saveBtn('chg-e');
  multi(g, LANG_ROWS.map(l => [l, K.langName(l), langOn.includes(l), l]));
  sv.onclick = () => act(sv, () => { langOn = ticked(g).map(o => o.dataset.v); langPaint(); langValue(); K.closeSheet(true); });
  K.openSheet(t('readIn').s, [g, h('p', { class: 'c-err', role: 'alert', id: 'chg-e' }), h('div', { class: 'c-acts' }, sv)], $('#chg'));
};
function saveBtn(err) { return h('button', { class: 'c-btn main press', type: 'button', 'data-err': err }, h('span', { class: 'c-lbl' }, h('span', { class: 'cur', 'data-s': 'idle', k: ['save'] }), h('span', { 'data-s': 'busy', k: ['saving'] })), K.seatEl()); }
hook(() => { langPaint(); langValue(); });
PIN_EL['language-row'] = {
  selected: el => el.setAttribute('aria-checked', 'true'),
  busy: () => { freeze(langSave); langs.setAttribute('aria-busy', 'true'); actPaint(langSave, 'busy'); }, done: () => { freeze(langSave); actPaint(langSave, 'done', true); langValue(); },
  error: () => actPaint(langSave, 'error')
};

/* ---- plans (plan-card-and-paywall.md): single choice rows; the action's label follows the chosen row; Opening…; paid ---- */
const plans = $('#plans'), plAct = $('#pl-act');
const plName = () => $('.c-opt[aria-checked="true"]', plans).dataset.v === 'y' ? 'yAct' : 'mAct';
plans.replaceChildren(...[['y', 'yName', 'yLine', '₹1,199', true], ['m', 'mName', 'mLine', '₹149', false]].map(([v, n, l, pr, on]) =>
  optRow(v, on, h('span', { class: 'c-pl' }, h('span', { class: 'n' }, h('span', { k: [n] }), h('span', { class: 'pr', dir: 'ltr', text: pr })), h('span', { class: 'c-st', k: [l] })))), K.seatEl());
radios(plans, () => { put($('#pl-act [data-s="idle"]'), plName()); });
plAct.onclick = async () => { await act(plAct, () => { put($('#pl-ok'), 'onPlus'); }, () => { plAct.hidden = true; }); if ($('#pl-e').textContent) declined(); };
const plRows = on => $$('.c-opt', plans).forEach(o => on ? o.setAttribute('aria-disabled', 'true') : o.removeAttribute('aria-disabled'));
new MutationObserver(() => plRows(plAct.getAttribute('aria-busy') === 'true')).observe(plAct, { attributes: true, attributeFilter: ['aria-busy'] }); // while busy the rows wait
hook(() => { put($('#pl-act [data-s="idle"]'), plName()); requestAnimationFrame(() => seatTo(plans, K.chosenOf(plans), true)); });
const declined = () => { const e = $('#pl-e'); say(e, 'declined'); e.lastChild.replaceWith(h('span', { text: e.lastChild.textContent })); e.insertBefore(h('b', { k: ['failT'] }), e.childNodes[1]); };
PIN_EL['plan-row'] = {
  busy: () => { freeze(plAct); actPaint(plAct, 'busy'); }, done: () => { freeze(plAct); actPaint(plAct, 'done', true); put($('#pl-ok'), 'onPlus'); },
  disabled: () => { freeze(plAct); plAct.classList.add('is-disabled'); $$('.c-lbl > [data-s]', plAct).forEach(x => x.classList.toggle('cur', x.dataset.s === 'soon')); disable(plAct, true); },
  error: () => { actPaint(plAct, 'idle'); declined(); }
};

/* ---- audio (audio-player.md): Play → Loading… → Pause (playing, the lit rim) → the clip ends; a failed load says so ---- */
const play = $('#play'), auAgain = $('#au-again');
let playT = 0;
auAgain.firstElementChild.onclick = () => { play.focus(); play.click(); }; // Try again goes to the play control (audio-player.md)
const playPaint = st => { $$('.c-lbl > [data-s]', play).forEach(x => x.classList.toggle('cur', x.dataset.s === st)); seatOf(play).classList.toggle('on', st === 'on'); };
play.onclick = async () => {
  if (play.getAttribute('aria-busy')) return;
  if (play.dataset.st === 'on') { clearTimeout(playT); play.dataset.st = ''; playPaint('idle'); return; } // Pause
  $('#au-st').textContent = ''; auAgain.hidden = true;
  await act(play, () => { play.dataset.st = 'on'; playPaint('on'); playT = setTimeout(() => { play.dataset.st = ''; playPaint('idle'); put($('#au-st'), 'clipEnded'); }, CLIP_MS); });
  auAgain.hidden = !$('#au-e').textContent;
  if (play.dataset.st === 'on') playPaint('on'); // act's hold returned the words to Play: playing keeps Pause
};
PIN_EL['audio-player'] = {
  selected: el => { freeze(el); el.dataset.st = 'on'; playPaint('on'); },
  busy: el => { freeze(el); actPaint(el, 'busy'); }, done: () => put($('#au-st'), 'clipEnded'), error: el => { actPaint(el, 'error'); auAgain.hidden = false; }
};
}
