// UI.story2 — phase 2d-ii on the story page. The live /story/{id} (StoryView) is D's record page, so the parts are
// drawn there: record.html?f=1 (record.html without f is unchanged). The page gains: the lens wall in the closer
// reading's place and the upgrade sheet (ui-2d2.js); From podcasts (A's clip list, transcript in place, words lit by ink
// step); read-aloud on the brief's "Written by software…" line (B's quiet Listen); the phone action bar Ask · {n}
// reports, which Now playing replaces while audio plays (R6), docked at the reading column's foot from 1024; Share once,
// in the top bar, its status line in a reserved row (tokens.css .tbar .share-st). Address parameters:
//   wall=1|out · sheet=up · up=busy|declined|soon · checkout=soon · pay=declined · play=0|1 · at=<seconds> · still ·
//   clip=buffer|fail|ended|noart · read=1 · ri=<sentence> · share=copied|fail · lang · theme · text=200
// No publisher audio is fetched or hotlinked: a timer stands in for the clip's <audio> and the browser's speech (the
// words, times and states are what the product prints; the sound is not). Nothing loops or advances by itself except
// a clip that the reader started, which plays to its end and then the next (the live behaviour).
(function () {
  'use strict';
  var t = P.t, U = UI.util, esc = U.esc, la = U.la, icon = U.icon, dots = U.dots, lx = UI.lx, p2 = UI.p2, Q = p2.Q;
  var S = {
    pods: 'From podcasts', shows: '{n} shows', show1: '1 show', hint: 'News podcasts that discussed this story, in the hosts\' own words. Plays the publisher\'s audio from the clip; the transcript is of that stretch only.',
    clipsLabel: 'Podcast clips', play: 'Play', pause: 'Pause', playName: 'Play the clip from {show}', pauseName: 'Pause the clip from {show}', transcript: 'Transcript', of: '{a} of {b}',
    keep: 'Keep listening', playingOn: 'Playing on', full: 'Full episode', np: 'Now playing', next: 'Next clip',
    loadingClip: 'Loading…', failed: 'This clip did not load.', ended: 'The last clip has ended.', // Open: no state words exist (brief 4.2, critique §6)
    listen: 'Listen', resume: 'Resume', stop: 'Stop', listenName: 'Listen to this read aloud', pauseNarr: 'Pause narration', resumeNarr: 'Resume narration', stopNarr: 'Stop narration',
    sentences: '{n} sentences · read aloud', sentence1: '1 sentence · read aloud', iOfN: '{i} / {n}', askBar: 'Ask · {n} reports'
  };
  var OPEN = { loadingClip: 1, failed: 1, ended: 1 };
  var s = UI.strings(S);
  function w(key, vars, cls, tag, attrs) { var x = s(key, vars); tag = tag || 'span'; return '<' + tag + (cls ? ' class="' + cls + '"' : '') + lx(x) + (OPEN[key] ? ' data-open-string="T-046"' : '') + (attrs || '') + '>' + U.figs(x) + '</' + tag + '>'; }
  function mss(x) { x = Math.max(0, Math.floor(x)); return Math.floor(x / 60) + ':' + ('0' + x % 60).slice(-2); }

  // ---- The clips: real shows and publishers (podcasts/shows.py); every title, time and transcript is test content (R7).
  // Art: each feed's own image (ClipShow.art_url); a monogram at the art's size when it fails or is absent (fix 23) ----
  var SHOWS = [
    { name: 'In Focus', pub: 'The Hindu', art: 'https://megaphone-images.spotifycdn.com/podcasts/9e58a93a-ab36-11ec-8428-3f3370f316e0/image/716085c49f9a7b0412f1144186014fea.png?max-w=160&max-h=160&fit=crop&auto=format,compress' },
    { name: 'The Morning Brief', pub: 'The Economic Times', art: null }
  ];
  var CLIPS = [{ show: 0, len: 102, from: '12:04', to: '13:46', at: '2026-12-04T02:30:00Z', title: 'Test content, not a real episode: a title as long as two lines of a phone, to show where an episode title stops' },
    { show: 1, len: 58, from: '3:10', to: '4:08', at: '2026-12-04T01:15:00Z', title: 'Test content, not a real episode: a short title' }];
  var TX = 'Test transcript: these words are not from any episode. They stand where the hosts\' own words would be, lit one word at a time as the clip plays, so the length of a transcript and its light can be judged on the page.';
  var WORDS = TX.split(' '), TICK_MS = 250, NEXT_MS = 400; // the live player: at end_s it pauses, 400 ms, the next clip
  var AU = { k: 0, t: +Q.get('at') || 0, on: false, buf: false, fail: false, ended: Q.get('clip') === 'ended', keep: false, failOnce: Q.get('clip') === 'fail', timer: 0 };

  function monogram(sh) { return '<span class="cl-a cl-m" aria-hidden="true">' + esc(sh.name.replace(/^The /, '').split(' ').slice(0, 2).map(function (x) { return x[0]; }).join('')) + '</span>'; }
  function art(sh) { // no art, a failed image: the monogram (no console noise: the image is swapped on error)
    if (!sh.art || Q.get('clip') === 'noart') return monogram(sh);
    return '<img class="cl-a" src="' + esc(sh.art) + '" alt="" width="40" height="40" onerror="this.outerHTML=UI.p2.monogram(' + SHOWS.indexOf(sh) + ')">';
  }
  function playBtn(i) {
    var c = CLIPS[i], sh = SHOWS[c.show], me = AU.k === i, on = me && (AU.on || AU.buf);
    return '<button type="button" class="btn cl-p" data-clip="' + i + '" aria-pressed="' + on + '"' + (me && AU.buf ? ' aria-busy="true"' : '') +
      ' aria-label="' + esc(s(on ? 'pauseName' : 'playName', { show: sh.name })) + '"' + lx(s('play')) + '>' + icon(on && !AU.buf ? 'pause' : 'play', 'i--s') +
      (me && AU.buf ? w('loadingClip') : '<span>' + esc(s(on ? 'pause' : 'play')) + '</span>') + '</button>';
  }
  function words(i) { var lit = AU.k === i ? litAt(i) : -1; return WORDS.map(function (x, j) { return '<span class="w' + (j < lit ? ' s' : j === lit ? ' on' : '') + '">' + esc(x) + '</span>'; }).join(' '); }
  function litAt(i) { return AU.t <= 0 && !AU.on ? -1 : Math.min(WORDS.length - 1, Math.floor(AU.t / CLIPS[i].len * WORDS.length)); }
  function timeOf(i) { return s('of', { a: mss(AU.t), b: mss(CLIPS[i].len) }); }
  function transcript(i) { // the active clip, open in place: the transcript (text voice, ink step), times LTR, the ways on
    var c = CLIPS[i], past = AU.t > c.len;
    return '<div class="cl-x"><p class="facts">' + esc(s('transcript')) + ' <span dir="ltr">' + c.from + '–' + c.to + '</span></p>' +
      '<p class="cl-tx"' + la('en') + '>' + words(i) + '</p><div class="cl-pg" dir="ltr"><span class="cl-line" aria-hidden="true"><i style="width:' + Math.min(100, AU.t / c.len * 100) + '%"></i></span>' +
      '<span class="facts cl-time"' + lx(timeOf(i)) + '>' + esc(timeOf(i)) + '</span></div><p class="cl-l">' +
      (AU.on ? (past ? w('playingOn', null, 'cl-on') : '<button type="button" class="linkish" data-keep-listening' + lx(s('keep')) + '>' + esc(s('keep')) + '</button>') : '') +
      '<a class="more-link" href="#" target="_blank" rel="noopener"' + lx(s('full')) + '><span>' + esc(s('full')) + '</span>' + icon('out', 'i--out') + '</a></p></div>';
  }
  function failed() {
    return '<div class="cl-f">' + w('failed', null, 'state', 'p', ' role="alert"') + '<div class="btn-row">' + UI.button(t('tryAgain'), { attrs: ' data-clip-retry' }) +
      '<a class="more-link" href="#" target="_blank" rel="noopener"' + lx(s('full')) + '><span>' + esc(s('full')) + '</span>' + icon('out', 'i--out') + '</a></div></div>';
  }
  function clipRow(i) {
    var c = CLIPS[i], sh = SHOWS[c.show], me = AU.k === i && !AU.ended;
    return '<div class="cl-r">' + art(sh) + '<div class="cl-t"><p class="cl-s"' + la('en') + '>' + esc(sh.name) + '</p><p class="facts">' +
      dots(['<span' + la('en') + '>' + esc(sh.pub) + '</span>', '<span class="mono" dir="ltr">' + esc(P.time(c.at)) + '</span>', '<span dir="ltr">' + mss(c.len) + '</span>']) + '</p>' +
      '<p class="cl-e"' + la('en') + '>' + esc(c.title) + '</p></div><span class="cl-tp" dir="ltr">' + playBtn(i) + '</span></div>' + (me && AU.fail ? failed() : me ? transcript(i) : '');
  }
  function pods() {
    var n = SHOWS.length, sub = n === 1 ? s('show1') : s('shows', { n: n });
    return '<section class="section cl-sec" id="pods" aria-labelledby="pods-h">' + UI.sectionHead({ name: s('pods'), lang: s('pods').en ? 'en' : null }, { id: 'pods-h' }).replace('</h2>', '<span class="sh-n"' + lx(sub) + '>' + U.figs(sub) + '</span></h2>') +
      '<div class="sec-body">' + w('hint', null, 'sec-l', 'p') + '<ul class="cl-list" aria-label="' + esc(s('clipsLabel')) + '">' + CLIPS.map(function (_, i) { return '<li class="cl" data-k="' + i + '">' + clipRow(i) + '</li>'; }).join('') + '</ul>' +
      '<p class="state cl-end" role="status"' + (OPEN.ended ? ' data-open-string="T-046"' : '') + '>' + (AU.ended ? esc(s('ended')) : '') + '</p></div></section>';
  }

  // ---- The foot bar: Ask · {n} reports on a phone; Now playing in its place while audio plays (R6); from 1024 Ask is in
  // the page and Now playing docks at the reading column's foot. Two lines, no episode title (fix 20) ----
  function npBar() {
    return '<div class="pbar"><div class="act">' + UI.button(s('askBar', { n: REPORTS }), { main: true }) + '</div>' +
      '<div class="np" role="region" aria-label="' + esc(s('np')) + '" hidden><div class="np-t"><p class="np-s"></p><p class="np-m" dir="ltr"></p></div><span class="np-c" dir="ltr"></span></div></div>';
  }
  function tb(key, nameKey, ic, attrs) { return '<button type="button" class="tb"' + (nameKey ? ' aria-label="' + esc(s(nameKey)) + '"' : '') + lx(s(key)) + (attrs || '') + '>' + (ic ? icon(ic, 'i--s') : '') + '<span>' + esc(s(key)) + '</span></button>'; }
  var REPORTS = 0, root0 = null;
  function drawNp() {
    var np = root0.querySelector('.np'), act = root0.querySelector('.act'), ra = RA.on || RA.i > 0, clip = !AU.ended && (AU.on || AU.buf || AU.t > 0) && !ra;
    var had = np.contains(document.activeElement), show = clip || ra;
    np.hidden = !show; act.hidden = show;
    if (clip) {
      var c = CLIPS[AU.k], sh = SHOWS[c.show], more = AU.k < CLIPS.length - 1;
      np.querySelector('.np-s').innerHTML = '<span' + la('en') + '>' + esc(sh.name + ' · ' + sh.pub) + '</span>';
      np.querySelector('.np-m').textContent = timeOf(AU.k);
      setCtl(np, (AU.on || AU.buf ? tb('pause', null, 'pause', ' data-np="toggle"') : tb('play', null, 'play', ' data-np="toggle"')) + (more ? tb('next', null, 'next', ' data-np="next"') : ''));
    } else if (ra) {
      np.querySelector('.np-s').innerHTML = '<span>' + esc(UI.dt('theBrief')) + '</span>';
      np.querySelector('.np-m').textContent = s('iOfN', { i: RA.i, n: SENT.length });
      setCtl(np, (RA.on ? tb('pause', 'pauseNarr', 'pause', ' data-ra="pause"') : tb('resume', 'resumeNarr', 'play', ' data-ra="resume"')) + tb('stop', 'stopNarr', null, ' data-ra="stop"'));
    }
    fitBar();
    if (had && !show) { var b = root0.querySelector('.cl-p[data-clip="' + AU.k + '"]') || root0.querySelector('.act .btn'); b.focus(); } // the bar went: focus to the clip it played
  }
  // R6: the two pinned bars together at most 128 px (2d-i's F8); past it (200% text) this bar sits in the page, not pinned
  var PIN_MAX = 128;
  function fitBar() {
    var p = root0.querySelector('.pbar'), d = root0.querySelector('.dock > .bar');
    p.classList.remove('pbar--flow');
    var under = d && d.offsetParent ? parseFloat(getComputedStyle(p).bottom) - parseFloat(getComputedStyle(d.parentNode).bottom) : 0; // the lens bar and the gap above it
    if (p.offsetHeight + under > PIN_MAX) p.classList.add('pbar--flow');
  }
  function setCtl(np, html) { // the controls redrawn in place; focus kept on the same control
    var c = np.querySelector('.np-c'), f = document.activeElement, key = c.contains(f) && (f.dataset.np || f.dataset.ra);
    if (c.innerHTML === html) return;
    c.innerHTML = html;
    var same = key && (c.querySelector('[data-np="' + key + '"]') || c.querySelector('[data-ra]'));
    if (same) same.focus();
  }

  // ---- The clip engine: one clip at a time; at its end, 400 ms, the next; after the last it stops (ended) ----
  function drawClip(i) {
    var li = root0.querySelector('.cl[data-k="' + i + '"]'), f = document.activeElement, had = li.contains(f) && f.dataset.clip != null;
    li.innerHTML = clipRow(i);
    if (had) li.querySelector('.cl-p').focus();
  }
  function tickClip() { // the time, the lit word, the line: changed in place (instant, under reduced motion too)
    var i = AU.k, li = root0.querySelector('.cl[data-k="' + i + '"]'), lit = litAt(i);
    AU.t += TICK_MS / 1000;
    if (AU.t >= CLIPS[i].len && !AU.keep) { clipEnd(); return; }
    li.querySelectorAll('.cl-tx .w').forEach(function (x, j) { x.className = 'w' + (j < lit ? ' s' : j === lit ? ' on' : ''); });
    var on = li.querySelector('.cl-tx .w.on'), tx = li.querySelector('.cl-tx');
    if (on && tx) { var r = on.offsetTop - tx.offsetTop; if (r < tx.scrollTop || r > tx.scrollTop + tx.clientHeight - on.offsetHeight) tx.scrollTop = r - tx.clientHeight / 3; } // the box scrolls itself to the word
    li.querySelector('.cl-line i').style.width = Math.min(100, AU.t / CLIPS[i].len * 100) + '%';
    li.querySelector('.cl-time').textContent = timeOf(i);
    if (AU.t > CLIPS[i].len && !li.querySelector('.cl-on')) drawClip(i);
    drawNp();
  }
  function stopTimer() { clearInterval(AU.timer); AU.timer = 0; }
  function clipPlay(i) {
    stopRead();
    if (AU.k !== i) { var was = AU.k; AU.k = i; AU.t = 0; AU.keep = false; drawClip(was); }
    AU.ended = false; AU.fail = false; AU.buf = true; AU.on = true;
    root0.querySelector('.cl-end').textContent = '';
    drawClip(i); drawNp();
    stopTimer();
    setTimeout(function () { // buffering, then playing (or the clip that will not load)
      if (!AU.buf || AU.k !== i) return;
      AU.buf = false;
      if (AU.failOnce) { AU.failOnce = false; AU.fail = true; AU.on = false; drawClip(i); drawNp(); return; }
      if (Q.get('clip') === 'buffer') { AU.buf = true; return; } // drawn buffering: it stays so
      drawClip(i); drawNp();
      if (!Q.has('still')) AU.timer = setInterval(tickClip, TICK_MS);
    }, p2.BUSY_MS);
  }
  function clipPause() { AU.on = false; AU.buf = false; stopTimer(); drawClip(AU.k); drawNp(); }
  function clipEnd() {
    stopTimer(); AU.on = false;
    var i = AU.k;
    if (i < CLIPS.length - 1) { AU.t = CLIPS[i].len; drawClip(i); setTimeout(function () { clipPlay(i + 1); }, NEXT_MS); return; }
    AU.ended = true; AU.t = 0; drawClip(i); drawNp();
    p2.say(root0.querySelector('.cl-end'), s('ended'));
  }
  function wireClips(root) {
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-clip]'), np = e.target.closest('[data-np]');
      if (b) { var i = +b.dataset.clip; if (AU.k === i && (AU.on || AU.buf)) clipPause(); else clipPlay(i); }
      if (np) { if (np.dataset.np === 'next') clipPlay(AU.k + 1); else if (AU.on || AU.buf) clipPause(); else clipPlay(AU.k); }
      if (e.target.closest('[data-clip-retry]')) clipPlay(AU.k);
      if (e.target.closest('[data-keep-listening]')) { AU.keep = true; drawClip(AU.k); var l = root.querySelector('.cl[data-k="' + AU.k + '"] .more-link'); if (l) l.focus(); }
    });
    root.addEventListener('keydown', function (e) { // ← / → move between the clips' play controls (the live list's keys); never mirrored (R14)
      var b = e.target.closest && e.target.closest('.cl-p');
      if (!b || !/^Arrow(Left|Right)$/.test(e.key)) return;
      var n = root.querySelector('.cl-p[data-clip="' + (+b.dataset.clip + (e.key === 'ArrowRight' ? 1 : -1)) + '"]');
      if (n) { e.preventDefault(); n.focus(); }
    });
  }

  // ---- Read-aloud (B): a quiet Listen at the end of the brief's "Written by software…" line, the count in words; while
  // it speaks, Pause · Stop · {i} / {n} there and in Now playing (fix 4, flagged); the sentence read stays ink, the rest
  // step to ink-2, instantly. A timer stands in for speechSynthesis (its length by the sentence's words) ----
  var SENT = [], RA = { i: 0, on: false, timer: 0 }, MS_PER_WORD = 280;
  function raCtl() {
    var n = SENT.length;
    if (!RA.i) return tb('listen', 'listenName', 'play', ' data-ra="listen"') + '<span class="ra-n" role="status"' + lx(s('sentences', { n: n })) + '>' + U.figs(n === 1 ? s('sentence1') : s('sentences', { n: n })) + '</span>';
    return (RA.on ? tb('pause', 'pauseNarr', 'pause', ' data-ra="pause"') : tb('resume', 'resumeNarr', 'play', ' data-ra="resume"')) + tb('stop', 'stopNarr', null, ' data-ra="stop"') +
      '<span class="ra-n" role="status" dir="ltr">' + esc(s('iOfN', { i: RA.i, n: n })) + '</span>';
  }
  function drawRead() {
    var c = root0.querySelector('.ra-c'), f = document.activeElement, key = c && c.contains(f) && f.dataset.ra;
    if (!c) return;
    c.innerHTML = raCtl();
    root0.querySelector('.layer[data-l="reader"] .bt').classList.toggle('ra-on', RA.i > 0);
    root0.querySelectorAll('.ra-s').forEach(function (x, j) { x.classList.toggle('on', j === RA.i - 1); });
    if (key) { var b = c.querySelector('[data-ra="' + key + '"]') || c.querySelector('[data-ra="pause"], [data-ra="resume"], [data-ra="listen"]'); if (b) b.focus(); }
    drawNp();
  }
  function speak() {
    clearTimeout(RA.timer);
    if (!RA.on || Q.has('still')) return;
    RA.timer = setTimeout(function () { if (RA.i >= SENT.length) { stopRead(); return; } RA.i += 1; drawRead(); speak(); }, SENT[RA.i - 1].split(' ').length * MS_PER_WORD);
  }
  function stopRead() { if (!RA.i) return; clearTimeout(RA.timer); RA.i = 0; RA.on = false; drawRead(); }
  function wireRead(root) {
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-ra]'), k = b && b.dataset.ra;
      if (e.target.closest('.lk')) stopRead(); // switching reading stops it (BriefPlayer)
      if (!b) return;
      if (k === 'listen') { if (AU.on || AU.buf) clipPause(); RA.i = 1; RA.on = true; }
      if (k === 'pause') RA.on = false;
      if (k === 'resume') RA.on = true;
      if (k === 'stop') { stopRead(); var l = root.querySelector('[data-ra="listen"]'); if (l) l.focus(); return; }
      drawRead(); speak();
    });
  }
  function readAloud(root) { // the reader layer: the note line takes the control; the summary's sentences become spans
    var L = root.querySelector('.layer[data-l="reader"]'), note = L && L.querySelector('.bnote'), bt = L && L.querySelector('.bt');
    if (!bt) return;
    SENT = bt.textContent.match(/[^.!?]+[.!?]+(\s|$)/g).map(function (x) { return x.trim(); });
    bt.innerHTML = SENT.map(function (x) { return '<span class="ra-s">' + esc(x) + '</span>'; }).join(' ');
    note.outerHTML = '<div class="ra">' + note.outerHTML + '<span class="ra-c"></span></div>';
  }

  // ---- The page ----
  function lensOf(slug) { return UI.lensSet().filter(function (l) { return l.slug === slug; })[0]; }
  function unlock(root, d, lens) { // paid: the reading opens (D's busy form, "Writing the {Lens} reading…"); the bar loses Locked
    var L = root.querySelector('.layer[data-l="' + lens.slug + '"]');
    L.innerHTML = L.querySelector('.bl').outerHTML + '<p class="bnote" role="status">' + esc(UI.dt('writing', { lens: lens.short })) + '</p>' + UI.loading(1);
    root.querySelectorAll('.lk[data-l="' + lens.slug + '"]').forEach(function (k) { k.removeAttribute('aria-describedby'); k.querySelectorAll('.lk-st, .i').forEach(function (x) { x.remove(); }); });
    var h = L.querySelector('.bl'); h.tabIndex = -1; setTimeout(function () { h.focus(); }); // after ui.js returns focus to the wall's Get Plus, which is gone
  }
  function wall(root, lens, out) {
    var L = root.querySelector('.layer[data-l="' + lens.slug + '"]');
    L.innerHTML = L.querySelector('.bl').outerHTML + p2.wall(lens, out);
    root.querySelectorAll('[data-reads]').forEach(function (x) { x.dataset.reads = x.dataset.reads.split(' ').filter(function (r) { return r !== lens.slug; }).join(' '); }); // fix 15: no hue on a count while the reading is locked
    root.addEventListener('click', function (e) { // Back to the reader view: the Reader lens, focus to its label
      if (!e.target.closest('[data-reader]')) return;
      UI.setLens(root.querySelector('[data-lens-root]'), 'reader', e.target, false); // the lens bar's own flip (compact or not)
      var h = root.querySelector('.layer[data-l="reader"] .bl'); h.tabIndex = -1;
      requestAnimationFrame(function () { h.focus(); });
    });
  }
  function compose(root, o) { // D's record, then this phase's parts in place
    var acts = root.querySelector('.rc-acts');
    acts.querySelectorAll('[data-share], .share-st').forEach(function (x) { x.remove(); }); // Share is on the page once: the top bar's (spec 06 rule 10)
    root.querySelector('.rc > .brief').id = 'brief';
    root.querySelector('.rc > .brief').insertAdjacentHTML('afterend', pods());
    root.querySelector('.rc').insertAdjacentHTML('beforeend', npBar()); // in the reading column: on a phone above the lens bar, from 1024 docked at the column's foot
    readAloud(root);
    if (o.wall) wall(root, o.lens, o.out);
    var st = Q.get('up') || (Q.get('checkout') === 'soon' ? 'soon' : o.out ? 'out' : 'ready');
    root.querySelector('.shell').insertAdjacentHTML('beforeend', p2.upSheet(st));
  }
  function shareState(root) { // ?share=copied|fail: the control pressed as after a tap (the copy answered or refused)
    var q = Q.get('share');
    if (!q) return;
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: function () { return q === 'fail' ? Promise.reject(new Error('blocked')) : Promise.resolve(); } } });
    var b = root.querySelector('.tbar [data-share]');
    b.click(); if (Q.has('still')) b.blur();
  }
  UI.story2 = function (root) {
    var wallQ = Q.get('wall'), lens = lensOf('markets'), o = { wall: wallQ === '1' || wallQ === 'out', out: wallQ === 'out' || Q.get('signed') === 'out', lens: lens };
    var orig = UI.page, now = UI.lensNow; // the wall: Markets chosen and locked (the address's lens otherwise)
    if (o.wall) { UI.page = function (x) { return orig(Object.assign({}, x, { lens: lens.slug, locked: [lens.slug] })); }; UI.lensNow = function () { return lens.slug; }; }
    try { UI.record(root); } finally { UI.page = orig; UI.lensNow = now; }
    root0 = root; REPORTS = P.data().record.reports.length;
    compose(root, o);
    p2.wireSheets(root); p2.wireUp(root, lens, function (d) { unlock(root, d, lens); });
    wireClips(root); wireRead(root);
    new ResizeObserver(fitBar).observe(document.documentElement);
    UI.fit(root);
    if (Q.has('play')) { AU.k = +Q.get('play') || 0; clipPlay(AU.k); } else drawClip(AU.k);
    if (Q.get('read') === '1') { RA.i = +Q.get('ri') || 1; RA.on = true; speak(); }
    drawRead();
    if (Q.get('sheet') === 'up') p2.openSheet(root, 'up', root.querySelector('[data-open="up"]'));
    shareState(root);
  };
  UI.p2.monogram = function (i) { return monogram(SHOWS[i]); };
  UI.p2.audio = { S: S, s: s, OPEN: OPEN, CLIPS: CLIPS, SHOWS: SHOWS, AU: AU, clipRow: clipRow, pods: pods, mss: mss, TX: TX };
})();
