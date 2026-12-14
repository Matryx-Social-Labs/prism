// UI.hub — T-082 phase 3b: one subject's home (entity, sector, subject, state, the state index, a day), the critic's
// hybrid (.context/t082-p3b/critique.md §4–§6). DOM order is always the header, the list, then the rest; under 47.5rem
// one column, from 47.5rem the list in the 1.6 track and the rest in the second (hub.css). Every value comes from
// hub-data.js (the API's replies); D's markup comes from ui.js (UI.page, UI.row, UI.quote, UI.follow, UI.loading).
// Parameters: kind=entity|sector|subject|state|states|day · case=one|long (entity), thin (state) · follow=on ·
// D's theme, lang (hi|ur), lens, text=200, state=loading|empty|error.
(function () {
  'use strict';
  var H = window.HUB, t = P.t, U = UI.util, esc = U.esc, figs = U.figs, dots = U.dots, icon = U.icon, la = U.la;
  // the address's own words reach markup only through these lists (lang, theme and state are lib.js's, lens ui.js's)
  var one = function (v, ok) { return ok.indexOf(v) >= 0 ? v : ok[0]; };
  var Q = new URLSearchParams(location.search), EN = P.params.lang === 'en';
  var KIND = one(Q.get('kind'), ['entity', 'sector', 'subject', 'state', 'states', 'day']), CASE = one(Q.get('case'), ['', 'one', 'long', 'thin']);

  // The payloads' clock and none of the kit's fixture (shared/data.js is not content): no "of the 41 outlets", no
  // fixture Following count, no fixture day. A payload's title names no outlet, so a row prints no whose line (ruling 6)
  var time0 = P.time, data0 = P.data, head0 = P.headline;
  P.time = function (iso, now, lang) { return time0(iso, now || H.now, lang); };
  P.data = function () { return Object.assign({}, data0(), { pulledAt: H.now, followingMoved: 0 }); };
  P.headline = function (it, ui) { return it.hub ? { text: it.hub.text, lang: it.hub.lang, dir: P.dirOf(it.hub.lang), line: '' } : head0(it, ui); };

  // The live web's English strings (content.md), English in every frame (ruling X3). OPEN: a working word no source
  // gives (decision 72), marked data-open-string and listed in .context/t082-p3b/for-docs.md
  var S = {
    backStates: 'Back to States', backArchive: 'Back to Archive',
    asPut: 'As the reports put it: {role}', stories: '{n} {n:story|stories}', quotes: '{n} {n:quote|quotes}', reported: '{n} reported',
    newest: 'newest first', newestK: 'newest first · the latest {k}', older: 'Older stories',
    said: 'What {name} said', kOfN: '{k} of {n}', fromLatest: 'from the latest {w} stories', from: 'From {title}',
    entEmpty: 'No story names {name} yet', entEmpty2: 'A story joins this page when a report on it names {name}.',
    subs: 'Subtopics', scope: 'Scope', national: 'National', world: 'World', secEmpty: 'No {name} stories today', subEmpty: 'No stories in {name} yet',
    stMulti: '{n} {n:story|stories} from two or more outlets', lastDays: 'last {d} days',
    desks: '{n} {n:outlet|outlets} with a desk in {name}', noDesk: 'No outlet Prism reads has a desk in {name} yet; its stories come from national and other outlets.',
    multiH: 'Reported by two or more outlets', multiSub: 'the newest {k} · most outlets first', oneSub: 'the newest {k} of {n} in the latest {m} placed here',
    subjects: 'Subjects', quotedIn: 'Quoted in {name} stories', quotedNote: 'Word for word, in the newest {w} stories from two or more outlets.',
    stEmpty: 'No story placed in {name} is from two or more outlets in the last {days} days',
    statesH1: 'News by state', statesH: 'States', utH: 'Union territories', underFloor: 'fewer than {floor} stories in {days} days',
    statesBody: 'The stories placed in each state and union territory. The count beside each is its stories from two or more outlets in the last {days} days; it follows the outlets Prism reads with a desk there ({link}), not how much news the place had.',
    fullList: 'the full list',
    dMulti: '{n} from two or more outlets', dSingle: '{n} from one outlet, counted but not listed', dLangs: '{n} {n:language|languages}',
    notReading: 'Prism was not reading on this day, so nothing on it was counted.', partRead: 'Prism read from {a} to {b} IST on this day, not all of it.',
    dayEmpty: 'No story first seen on this day is from two or more outlets',
    everyDay: 'Every day', todays: 'Today\'s stories', mostFirst: 'most outlets first',
    topK: 'the {k} with most outlets of {n}', showRest: 'Show the other {n}', allN: 'all {n}, most outlets first', bySubject: 'By subject',
    error: '{name}\'s stories could not load'
  };
  var OPEN = { backStates: 'live BackBar says "States"', backArchive: 'live BackBar says "Archive" (critique fix 9)', subs: 'sub-topics nav name',
    scope: 'scope chips group name', multiSub: 'live sub-line less "of {n}" (one count a screenful)', subjects: 'state subjects section',
    topK: 'a day group, k of n (ruling 3)', showRest: 'a day group\'s in-place reveal', allN: 'a day group, revealed', bySubject: 'day second track',
    error: 'the state hub\'s live line, used for every kind' };
  function fill(key, v) {
    return S[key].replace(/\{(\w+):([^|}]*)\|([^}]*)\}/g, function (_, k, one, other) { return v[k] === 1 ? one : other; })
      .replace(/\{(\w+)\}/g, function (_, k) { return typeof v[k] === 'number' ? P.count(v[k]) : v[k]; });
  }
  function attrs(key) { return (EN ? '' : ' lang="en" dir="ltr"') + (OPEN[key] ? ' data-open-string="' + esc(OPEN[key]) + '"' : ''); }
  // a sentence: names escaped, counts as figures in the line's own voice (README 28); html: values that are markup
  function w(key, v, html) {
    var s = figs(fill(key, Object.assign({}, v, html ? Object.keys(html).reduce(function (o, k) { o[k] = '\u0001' + k + '\u0001'; return o; }, {}) : {})));
    if (html) s = s.replace(/\u0001(\w+)\u0001/g, function (_, k) { return html[k]; });
    return '<span' + attrs(key) + '>' + s + '</span>';
  }
  function words(key, v) { return fill(key, v || {}); } // plain, for an accessible name or a status
  function link(inner, href, cls) { return '<a class="' + (cls || 'hub-a') + '" href="' + (href || '#') + '">' + inner + '</a>'; }

  // ---- Rows: D's row, fed from a payload item; its count's name says "{n} outlets", never the kit's "of the {N}" ----
  var ROOT = { technology: 'tech', finance: 'business', science: 'health' };
  function rootOf(r) { var p = (r.path || r.sector || 'other').split('.')[0]; return ROOT[p] || p; }
  function scopes(r) {
    var g = r.regions || [];
    return [g.some(function (x) { return /^IN/.test(x); }) ? 'national' : '', g.some(function (x) { return !/^IN/.test(x); }) ? 'world' : ''].concat(g.filter(function (x) { return /^IN-/.test(x); })).filter(Boolean).join(' ');
  }
  function row(r, hidden) {
    var it = { id: r.id, outlets: r.n, languages: r.langs, latestPublishedAt: r.at, subject: rootOf(r), hub: { text: r.title, lang: r.lang || 'en' } };
    return UI.row(it, { href: '#' }).replace('<p class="whose"></p>', '').replace('<li class="ri row"', '<li class="ri row" data-scope="' + scopes(r) + '"' + (hidden ? ' hidden' : ''))
      .replace(/(<span class="ri-c" role="img" aria-label=")[^"]*/, '$1' + esc(P.count(r.n) + ' ' + t('figOutlets', { n: r.n })));
  }
  function rows(list, show) { return '<ol class="rows">' + list.map(function (r, i) { return row(r, show != null && i >= show); }).join('') + '</ol>'; }

  // ---- Sections: a name over the 2 px rule, its count where the line has no other, the sub-line says the order ----
  function head(hid, name, n, sub, after) {
    return '<div class="hub-shc"><h2 class="sh" id="' + hid + '"><span class="sh-name">' + name + '</span>' + (n == null ? '' : '<span class="sh-n"><b class="fig" dir="ltr">' + esc(P.count(n)) + '</b></span>') +
      '</h2>' + (sub ? '<p class="sec-l">' + sub + '</p>' : '') + (after || '') + '</div>';
  }
  function section(id, name, n, sub, body, after) {
    return '<section class="hub-sec" id="' + id + '" aria-labelledby="' + id + '-h">' + head(id + '-h', name, n, sub, after) + body + '</section>';
  }
  function testLine() { return UI.state(t('testContent')); }
  function msg(key, v) { var x = words(key, v); return '<p class="body msg"' + attrs(key) + '>' + esc(x) + '</p>' + UI.status(esc(x), 'vh', 'status', attrs(key)); }

  // ---- The header: the name (h1, the record voice), one facts line, Follow where it fits (placeFollow) ----
  var LONG = 40; // critique §4: a name past about 40 characters sets one step down
  function header(o) { // o: {name (text), lang, follow (the name Follow completes), lines (markup under the h1), facts (parts), after}
    var f = o.follow ? UI.follow(o.follow, Q.get('follow') === 'on' ? 'followingState' : 'follow', true) : '';
    var fl = o.facts ? '<div class="hub-fl"><p class="facts hub-facts">' + (o.facts.length ? dots(o.facts) : '') + '</p>' + f + '</div>' : '';
    return '<header class="hub-h"><div class="hub-t"><h1 class="head' + (o.name.length > LONG || KIND === 'day' ? ' hub-long' : '') + '"' + (o.lang ? la(o.lang) : '') + '>' +
      (o.nameHtml || esc(o.name)) + '</h1>' + (fl ? '' : f) + (o.pager || '') + '</div>' + (o.lines || '') + fl + (o.after || '') + '</header>';
  }
  function subLinks(names) { // a line of links that keeps one line: the whole links that fit, then "{n} more" (fitLinks)
    return '<nav class="hub-subs" aria-label="' + esc(S.subs) + '"' + attrs('subs') + '><ul>' + names.map(function (n) { return '<li>' + link('<span' + attrs() + '>' + esc(n) + '</span>') + '</li>'; }).join('') +
      '<li class="hub-mli" hidden><button type="button" class="linkish hub-mb"></button></li></ul></nav>';
  }

  // Marathi's candra A typed as A + candra E (U+0905 U+0945) is in Unicode's "do not use" table (Core Spec 12.1): every
  // shaper draws it with a dotted circle. Drawn as the one letter it stands for (U+0972); the data stays as the outlet wrote it
  function shaped(s) { return s.replace(/\u0905\u0945/g, '\u0972'); }

  // ---- Entity: the list leads; "What {name} said" after it, beside it from 47.5rem ----
  function entity(E, empty) {
    var go = function (x) { return link(x, '#said', 'hub-a hub-pad'); };
    var facts = empty ? [] : [w('stories', { n: E.count })].concat(E.quotes ? [go(w('quotes', { n: E.quotes })), go(w('reported', { n: E.reported }))] : []);
    var top = header({ name: E.name, lang: 'en', follow: E.name, lines: E.role ? '<p class="hub-role">' + w('asPut', { role: E.role }) + '</p>' : '', facts: facts });
    if (empty) return top + '<div class="hub-main">' + testLine() + msg('entEmpty', { name: E.name }) + '<p class="body hub-say"' + attrs() + '>' + esc(words('entEmpty2', { name: E.name })) + '</p></div>';
    var k = E.rows.length, sub = k < E.count ? w('newestK', { k: k }) : k > 1 ? w('newest') : '';
    var main = '<div class="hub-main">' + section('list', esc(t('reports')), null, sub, rows(E.rows) + (E.next ? UI.moreLink(w('older'), '#') : '')) + '</div>';
    if (!E.said.length) return top + main;
    var total = E.quotes + E.reported, n = E.said.length;
    var saidSub = [n < total ? w('kOfN', { k: n, n: total }) : '', n > 1 ? w('newest') : '', E.window < E.count ? w('fromLatest', { w: E.window }) : ''].filter(Boolean);
    var qs = '<ol class="hub-qs">' + E.said.map(function (q) {
      var x = { text: shaped(q.text), lang: q.lang, outlet: q.outlet, publishedAt: q.at }; // the section names the speaker, so no quote repeats him
      return '<li>' + (q.speech === 'reported' ? UI.said(x) : UI.quote(x)) + '<p class="hub-from">' + link(w('from', { title: q.event })) + '</p></li>';
    }).join('') + '</ol>';
    return top + main + '<div class="hub-side">' + section('said', w('said', { name: E.name }), null, dots(saidSub), qs) + '</div>';
  }

  // ---- Sector and subject: one track; the sub-topics are links, the scope the one chip row on the list's head ----
  function chips() {
    var K = H.state.karnataka;
    return UI.chips([['national', S.national], ['world', S.world], [K.code, K.name]], 'all', S.scope)
      .replace(/(data-subject="(national|world|IN-KA)"[^>]*>)([^<]*)</g, '$1<span' + attrs() + '>$3</span><').replace('class="chips"', 'class="chips hub-scope"' + attrs('scope'))
      .replace('data-subject="IN-KA"', 'data-subject="IN-KA" data-open-string="the reader\'s state: Karnataka drawn"');
  }
  function listOf(list, empty, emptyKey, name) {
    if (empty) return '<div class="hub-main">' + testLine() + msg(emptyKey, { name: name }) + '</div>';
    return '<div class="hub-main">' + section('list', esc(t('reports')), null, w('newestK', { k: list.length }), rows(list), KIND === 'sector' ? chips() : '') + '</div>';
  }
  function sector(empty) {
    var list = P.params.lang === 'en' ? H.sector.en : H.sector[P.params.lang].filter(function (r) { return r.sector === 'politics'; }); // a language's feed, this subject's rows
    var kids = H.tree.filter(function (n) { return /^politics\.[^.]+$/.test(n.path); }).map(function (n) { return n.label; });
    var name = H.tree.filter(function (n) { return n.path === 'politics'; })[0].label;
    return header({ name: P.subject('politics'), follow: name, after: subLinks(kids) }) + listOf(list, empty, 'secEmpty', name); // no count: the API has none for today (ruling 5)
  }
  function subject(empty) {
    var X = H.subject;
    return header({ name: X.label, lang: 'en', follow: X.label, facts: X.ancestors.map(function (a) { return link('<span' + attrs() + '>' + esc(a) + '</span>', '#', 'hub-a hub-pad'); })
      .concat(empty ? [] : [w('stories', { n: X.n })]), after: subLinks(X.children) }) + listOf(X.rows, empty, 'subEmpty', X.label);
  }

  // ---- A state: what was reported in this place, by how many outlets; desks, subjects and speakers beside ----
  function state(X, empty) {
    var desks = X.desks.length ? link(w('desks', { n: X.desks.length, name: X.name }), '#', 'hub-a hub-pad') + ': <span lang="en" dir="ltr">' + esc(X.desks.join(' · ')) + '.</span>'
      : w('noDesk', { name: X.name });
    var multi = empty ? testLine() + msg('stEmpty', { name: X.name, days: X.days }) : rows(X.rows);
    var one = X.code === 'IN-KA' && !empty ? section('one', esc(t('oneSource')), null, w('oneSub', { k: Math.min(20, H.oneSource.rows.length), n: H.oneSource.rows.length, m: H.oneSource.of }),
      rows(H.oneSource.rows.slice(0, 20))) : '';
    var subj = X.subjects.slice().sort(function (a, b) { return b.count - a.count; }); // their counts sum to the header's: the list heads print none
    var side = section('subjects', w('subjects'), null, '', '<ul class="hub-l">' + subj.map(function (s) {
      return '<li>' + link('<span class="hub-n">' + esc(P.subject(s.root)) + '</span>' + (empty ? '' : '<span class="facts">' + w('stories', { n: s.count }) + '</span>'), '#', 'hub-la') + '</li>';
    }).join('') + '</ul>') + (X.speakers.length ? section('quoted', w('quotedIn', { name: X.name }), null, '', '<ul class="hub-l">' + X.speakers.map(function (s) {
      return '<li>' + link('<span class="hub-n" lang="en" dir="ltr">' + esc(s.name) + '</span><span class="facts">' + w('stories', { n: s.n }) + '</span>', '#', 'hub-la') + '</li>';
    }).join('') + '</ul><p class="sec-l">' + w('quotedNote', { w: X.speakersWindow }) + '</p>') : '');
    return header({ name: X.name, lang: 'en', follow: X.name, facts: (empty ? [] : [w('stMulti', { n: X.multi })]).concat(w('lastDays', { d: X.days })) }) +
      '<p class="hub-lead hub-desks">' + desks + '</p>' +
      '<div class="hub-main">' + section('list', w('multiH'), null, empty ? '' : w('multiSub', { k: X.rows.length }), multi) + one + '</div>' +
      '<div class="hub-side hub-stick">' + side + '</div>';
  }

  // ---- The state index: two groups, alphabetical, never ranked; one 760 track ----
  var UT = ['IN-DL', 'IN-JK', 'IN-LA', 'IN-CH', 'IN-PY']; // packages/core/src/regions.ts UNION_TERRITORIES
  function states() {
    var X = H.states, to = { 'IN-KA': {}, 'IN-SK': { case: 'thin' } };
    var place = function (s) {
      var href = to[s.code] ? 'hub.html' + UI.keep(Object.assign({ kind: 'state' }, to[s.code])) : '#';
      return '<li><a class="hub-pl" href="' + href + '"' + (s.indexable ? '' : ' rel="nofollow"') + '><span class="hub-pn" lang="en" dir="ltr">' + esc(s.name) + '</span>' +
        '<span class="hub-pc">' + w('stories', { n: s.multi_outlet }) + (s.indexable ? '' : '<span class="facts">' + w('underFloor', { floor: X.floor, days: X.window_days }) + '</span>') + '</span></a></li>';
    };
    var group = function (id, key, list) { return section(id, w(key), list.length, '', '<ul class="hub-pls">' + list.map(place).join('') + '</ul>'); };
    return header({ name: S.statesH1, nameHtml: w('statesH1'), lines: '<p class="body hub-say">' + w('statesBody', { days: X.window_days }, { link: link(esc(S.fullList), '#', 'hub-a hub-pad') }) + '</p>' }) +
      '<div class="hub-main">' + group('states', 'statesH', X.states.filter(function (s) { return UT.indexOf(s.code) < 0; })) +
      group('uts', 'utH', X.states.filter(function (s) { return UT.indexOf(s.code) >= 0; })) + '</div>';
  }

  // ---- A day: what was first seen on it, by subject; 5 a group, the rest in place; previous and next, top and foot ----
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var GROUP = 5; // ruling 3: five rows a group, the rest revealed in place
  function longDay(d) { var p = d.split('-').map(Number); return new Intl.DateTimeFormat('en', { weekday: 'long', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z')) + ' ' + p[2] + ' ' + MONTHS[p[1] - 1] + ' ' + p[0]; } // core/archive.ts longDay, its weekday first
  function pager(D, foot) {
    var day = function (d) { return '<span' + attrs() + '>' + esc(P.day(d + 'T12:00:00+05:30', 'en')) + '</span>'; };
    var parts = [D.prev ? '<a class="hub-pg" href="#">' + icon('back', 'i--flip') + day(D.prev) + '</a>' : '', '<a class="hub-pg" href="#">' + w('everyDay') + '</a>',
      D.next || D.nextIsToday ? '<a class="hub-pg" href="#">' + (D.nextIsToday ? w('todays') : day(D.next)) + icon('back', 'i--on') + '</a>' : ''].join('');
    return foot ? '<nav class="hub-pager hub-pager--foot" aria-label="' + esc(S.everyDay) + '"' + attrs() + '>' + parts + '</nav>' : '<p class="hub-pager">' + parts + '</p>';
  }
  function day(D) {
    var g = {};
    D.rows.forEach(function (r) { var k = rootOf(r); (g[k] = g[k] || []).push(r); });
    var keys = Object.keys(g).sort(function (a, b) { return g[b].length - g[a].length; });
    var note = !D.read ? UI.state(S.notReading).replace('<p class="state"', '<p class="state"' + attrs()) : D.whole ? ''
      : UI.state(fill('partRead', { a: P.time(D.from).slice(-5), b: P.time(D.to).slice(-5) })).replace('<p class="state"', '<p class="state"' + attrs());
    var groups = keys.map(function (k) {
      var list = g[k].slice().sort(function (a, b) { return b.n - a.n; }), n = list.length;
      var sub = n > GROUP ? w('topK', { k: GROUP, n: n }) : n > 1 ? w('mostFirst') : '';
      return section('g-' + k, esc(P.subject(k)), null, sub, rows(list, GROUP) + (n > GROUP ? '<p class="hub-more"><button type="button" class="btn" data-reveal>' + w('showRest', { n: n - GROUP }) + '</button></p>' : ''));
    }).join('');
    var idx = '<nav class="hub-side hub-stick hub-idx" aria-labelledby="by-h">' + head('by-h', w('bySubject'), null, '') + '<ul class="hub-l">' +
      keys.map(function (k) { return '<li>' + link('<span class="hub-n">' + esc(P.subject(k)) + '</span>', '#g-' + k, 'hub-la') + '</li>'; }).join('') + '</ul></nav>';
    return header({ name: longDay(D.date), lang: 'en', facts: D.read ? [w('dMulti', { n: D.multi }), w('dSingle', { n: D.single }), w('dLangs', { n: D.languages })] : null,
      after: note, pager: pager(D, false) }) +
      '<div class="hub-main">' + (keys.length ? groups : msg('dayEmpty')) + pager(D, true) + '</div>' + (keys.length ? idx : '');
  }

  // ---- The page ----
  var BACK = { state: ['backStates', 'hub.html' + UI.keep({ kind: 'states' })], day: ['backArchive', '#'] };
  function nameOf() { // the header an error keeps: the hub's own name
    return { entity: (H.entity[CASE] || H.entity.modi).name, sector: P.subject('politics'), subject: H.subject.label, state: (CASE === 'thin' ? H.state.sikkim : H.state.karnataka).name,
      states: S.statesH1, day: longDay(H.day.full.date) }[KIND];
  }
  function body(s) {
    if (s === 'loading') return UI.loadingSay() + '<div class="hub-load">' + UI.loading(3) + '</div>';
    if (s === 'error') {
      var n = nameOf();
      return header({ name: n, lang: KIND === 'sector' ? null : 'en' }) + '<div class="hub-main msg">' + UI.status(esc(words('error', { name: n })), 'state', 'alert', attrs('error')) +
        UI.button(t('tryAgain'), { attrs: ' data-retry' }) + '</div>';
    }
    var empty = s === 'empty';
    return {
      entity: function () { return entity(H.entity[CASE] || H.entity.modi, empty); }, sector: function () { return sector(empty); }, subject: function () { return subject(empty); },
      state: function () { return state(empty || CASE === 'thin' ? H.state.sikkim : H.state.karnataka, empty); }, states: states,
      day: function () { return day(empty ? H.day.empty : H.day.full); } // the empty day is the API's own (2026-09-30, not read)
    }[KIND]();
  }
  function draw(main, s) {
    main.innerHTML = '<article class="hub hub--' + KIND + '">' + body(s) + '</article>';
    var a = main.firstChild;
    if (a.querySelector(':scope > .hub-side')) a.classList.add('hub--two');
  }
  UI.hub = function (root) {
    var b = BACK[KIND];
    root.innerHTML = UI.page({ kind: 'record', back: 'backToday', pos: '<span></span>', main: '' });
    if (b) root.querySelector('.tbar .tb').outerHTML = '<a class="tb" href="' + esc(b[1]) + '">' + icon('back', 'i--flip') + w(b[0]) + '</a>';
    root.querySelector('.shell-grid').classList.add('no-detail');
    var main = root.querySelector('main');
    draw(main, P.params.state);
    root.addEventListener('click', onClick, true);
    UI.wire(root);
    root.addEventListener('retry', function () { // Try again succeeded: the hub in place, focus on its first section's heading
      P.params.state = '';
      var u = new URL(location.href); u.searchParams.delete('state'); history.replaceState(null, '', u);
      draw(main, '');
      UI.fit(root); refit(root);
      var h = main.querySelector('.hub-sec .sh');
      h.tabIndex = -1;
      h.focus();
    });
    UI.fit(root);
    var wd = 0;
    refit(root);
    new ResizeObserver(function () { if (root.clientWidth !== wd) { wd = root.clientWidth; refit(root); } }).observe(root);
    if (document.fonts) document.fonts.addEventListener('loadingdone', function () { refit(root); });
  };
  function refit(root) { placeFollow(root); fitLinks(root); }

  // the hub's own presses, before ui.js's: a scope chip, "{n} more" on a line of links, a day group's reveal
  function onClick(e) {
    var c = e.target.closest('.hub-scope .chip[data-subject]'), m = e.target.closest('.hub-mb'), r = e.target.closest('[data-reveal]');
    if (c) { // shortcut: filters the 60 rows by their regions; the API's scope call (live FrontPage) replaces it
      e.stopPropagation();
      c.parentNode.querySelectorAll('.chip[data-subject]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === c)); });
      c.closest('.hub-sec').querySelectorAll('.ri[data-scope]').forEach(function (x) { x.hidden = c.dataset.subject !== 'all' && x.dataset.scope.split(' ').indexOf(c.dataset.subject) < 0; });
    } else if (m) {
      var ul = m.closest('ul'), first = ul.querySelector('li[hidden]:not(.hub-mli) a');
      ul.setAttribute('data-wrap', '');
      fitLinks(ul.closest('.shell'));
      if (first) first.focus();
    } else if (r) { // the rows are in the payload already: no fetch; focus goes to the first row revealed
      var sec = r.closest('.hub-sec'), hid = sec.querySelectorAll('.ri[hidden]'), n = sec.querySelectorAll('.ri').length;
      hid.forEach(function (x) { x.hidden = false; });
      sec.querySelector('.sec-l').outerHTML = '<p class="sec-l">' + w('allN', { n: n }) + '</p>';
      r.parentNode.remove();
      hid[0].querySelector('a.open').focus();
    }
  }
  // Follow (critique §4): under 47.5rem on the h1's line when the name keeps its lines beside it, else at the end of
  // the facts line; from 47.5rem at the end of the facts line. Never a line of its own while either holds it
  function placeFollow(root) {
    var f = root.querySelector('main [data-follow]'), t1 = root.querySelector('.hub-t'), fl = root.querySelector('.hub-fl'), h1 = t1 && t1.querySelector('h1');
    if (!f || !fl || root.querySelector('main dialog[open]')) return;
    fl.appendChild(f);
    var rem = parseFloat(getComputedStyle(document.documentElement).fontSize), h0 = h1.offsetHeight;
    if (root.querySelector('.shell').clientWidth >= 47.5 * rem) return;
    t1.appendChild(f);
    if (h1.offsetHeight > h0 + 1 || f.offsetTop >= h1.offsetTop + h1.offsetHeight - 1) fl.appendChild(f);
  }
  function fitLinks(root) { // ui.js fitChips, for a line of links: whole links that fit, then "{n} more"; opened: all
    root.querySelectorAll('.hub-subs ul').forEach(function (ul) {
      var mli = ul.querySelector('.hub-mli'), items = [].filter.call(ul.children, function (li) { return li !== mli; });
      items.forEach(function (li) { li.hidden = false; });
      mli.hidden = true;
      if (ul.hasAttribute('data-wrap')) return;
      var over = function (el) { return el.offsetTop > items[0].offsetTop + 2; }, n = items.length;
      if (!items.some(over)) return;
      mli.hidden = false;
      do { n -= 1; items[n].hidden = true; mli.firstChild.textContent = t('more', { n: items.length - n }); } while (n > 1 && over(mli));
    });
  }
})();
