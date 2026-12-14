// UI.story2 — phase 2d-ii on the story page. The live /story/{id} (StoryView) is D's record page, so the parts are
// drawn there: record.html?f=1 (record.html without f is unchanged). The page gains: the lens wall in the closer
// reading's place and the upgrade sheet (ui-2d2.js); From podcasts (A's clip list, transcript in place, words lit by ink
// step) right after the brief at every width, and the product's `Heard on {n} shows` in the record's head line as a
// link down to it (F4); read-aloud on the brief's "Written by software…" line (B's quiet Listen); the phone action bar
// Ask · {n} reports, which Now playing replaces while audio plays (R6), docked at the reading column's foot from 1024;
// Share once, in the top bar, its status line hung under it (components-2d2.css). Address parameters:
//   wall=1|out · sheet=up · up=busy|declined|soon · checkout=soon · pay=declined · play=<clip> · at=<seconds> · still ·
//   clip=buffer|fail|ended · read=1 · ri=<sentence> · share=copied|fail · lang · theme · text=200
// An unknown or out-of-range value falls back to the default; nothing throws (F8). No publisher audio or image is
// fetched: a timer stands in for the clip's <audio> and the browser's speech, and each show draws its monogram (F16).
// Nothing loops or advances by itself except a clip that the reader started, which plays to its end and then the next.
// Controls are built once and updated in place, so focus stays on them; one status (and one alert) drawn empty says
// start, pause, resume, stop, end and failure, never a sentence or a second (F9-F11).
(function () {
  'use strict';
  var t = P.t, U = UI.util, esc = U.esc, la = U.la, icon = U.icon, dots = U.dots, lx = UI.lx, p2 = UI.p2, Q = UI.Q;
  var S = {
    pods: 'From podcasts', shows: '{n} shows', show1: '1 show', hint: 'News podcasts that discussed this story, in the hosts\' own words. Plays the publisher\'s audio from the clip; the transcript is of that stretch only.',
    heardOn: 'Heard on {n} shows', heard1: 'Heard on 1 show', // ChartRow's line (Clips.tsx HeardOn)
    clipsLabel: 'Podcast clips', play: 'Play', pause: 'Pause', playName: 'Play the clip from {show}', pauseName: 'Pause the clip from {show}', transcript: 'Transcript', of: '{a} of {b}',
    keep: 'Keep listening', playingOn: 'Playing on', full: 'Full episode', np: 'Now playing', next: 'Next clip',
    loadingClip: 'Loading…', failed: 'This clip did not load.', ended: 'The last clip has ended.', // Open: no state words exist (brief 4.2, critique §6)
    nowOn: 'Now playing · {what}', paused: 'Paused', stopped: 'Stopped', // Open: what the status says (F10)
    listen: 'Listen', resume: 'Resume', stop: 'Stop', listenName: 'Listen to this read aloud', pauseNarr: 'Pause narration', resumeNarr: 'Resume narration', stopNarr: 'Stop narration',
    sentences: '{n} sentences · read aloud', sentence1: '1 sentence · read aloud', iOfN: '{i} / {n}', askBar: 'Ask · {n} reports'
  };
  var OPEN = { loadingClip: 1, failed: 1, ended: 1, nowOn: 1, paused: 1, stopped: 1 };
  var s = UI.strings(S);
  function w(key, vars, cls, tag, attrs) { var x = s(key, vars); tag = tag || 'span'; return '<' + tag + (cls ? ' class="' + cls + '"' : '') + lx(x) + (OPEN[key] ? ' data-open-string="T-046"' : '') + (attrs || '') + '>' + U.figs(x) + '</' + tag + '>'; }
  function mss(x) { x = Math.max(0, Math.floor(x)); return Math.floor(x / 60) + ':' + ('0' + x % 60).slice(-2); }
  function morph(el, html) { // a control updated in place from fresh markup: the same node, so focus stays on it (F9, F10)
    var x = document.createElement('div'); x.innerHTML = html;
    var n = x.firstChild;
    if (!el || el.outerHTML === n.outerHTML) return;
    [].slice.call(el.attributes).forEach(function (a) { if (!n.hasAttribute(a.name)) el.removeAttribute(a.name); });
    [].slice.call(n.attributes).forEach(function (a) { el.setAttribute(a.name, a.value); });
    if (el.innerHTML !== n.innerHTML) el.innerHTML = n.innerHTML;
  }

  // ---- The clips: real shows and publishers (podcasts/shows.py); every title, time and transcript is test content (R7).
  // Art: the show's monogram at the art's size; the product keeps ClipShow.art_url (F16) ----
  var SHOWS = [{ name: 'In Focus', pub: 'The Hindu' }, { name: 'The Morning Brief', pub: 'The Economic Times' }];
  var CLIPS = [{ show: 0, len: 102, from: '12:04', to: '13:46', at: '2026-12-04T02:30:00Z', title: 'Test content, not a real episode: a title as long as two lines of a phone, to show where an episode title stops' },
    { show: 1, len: 58, from: '3:10', to: '4:08', at: '2026-12-04T01:15:00Z', title: 'Test content, not a real episode: a short title' }];
  var TX = 'Test transcript: these words are not from any episode. They stand where the hosts\' own words would be, lit one word at a time as the clip plays, so the length of a transcript and its light can be judged on the page.';
  var WORDS = TX.split(' '), TICK_MS = 250, NEXT_MS = 400; // the live player: at end_s it pauses, 400 ms, the next clip
  var CLIP_Q = ['buffer', 'fail', 'ended'].indexOf(Q.get('clip')) >= 0 ? Q.get('clip') : '';
  var AU = { k: 0, t: Math.max(0, +Q.get('at') || 0), on: false, buf: false, fail: false, ended: CLIP_Q === 'ended', keep: false, failOnce: CLIP_Q === 'fail', follow: true, timer: 0, bufT: 0, nextT: 0 };

  function monogram(sh) { return '<span class="cl-a cl-m" aria-hidden="true">' + esc(sh.name.replace(/^The /, '').split(' ').slice(0, 2).map(function (x) { return x[0]; }).join('')) + '</span>'; }
  function playBtn(i) { // a changing name (Play / Pause), no aria-pressed; buffering puts Loading… in the name (F11)
    var c = CLIPS[i], sh = SHOWS[c.show], me = AU.k === i, on = me && (AU.on || AU.buf), buf = me && AU.buf, name = s(on ? 'pauseName' : 'playName', { show: sh.name });
    return '<button type="button" class="btn cl-p" data-clip="' + i + '"' + (buf ? ' aria-busy="true"' : '') + ' aria-label="' + esc((buf ? s('loadingClip') + ' ' : '') + name) + '"' + lx(s('play')) + '>' +
      icon(on && !buf ? 'pause' : 'play', 'i--s') + (buf ? w('loadingClip') : '<span>' + esc(s(on ? 'pause' : 'play')) + '</span>') + '</button>';
  }
  function words(i) { var lit = AU.k === i ? litAt(i) : -1; return WORDS.map(function (x, j) { return '<span class="w' + (j < lit ? ' s' : j === lit ? ' on' : '') + '">' + esc(x) + '</span>'; }).join(' '); }
  function litAt(i) { return AU.t <= 0 && !AU.on ? -1 : Math.min(WORDS.length - 1, Math.floor(AU.t / CLIPS[i].len * WORDS.length)); }
  function timeOf(i) { return s('of', { a: mss(AU.t), b: mss(CLIPS[i].len) }); }
  function fullEp() { return '<a class="more-link" href="#" target="_blank" rel="noopener"' + lx(s('full')) + '><span>' + esc(s('full')) + '</span>' + icon('out', 'i--out') + '</a>'; }
  function transcript(i) { // the active clip, open in place: the transcript (text voice, ink step), times LTR, the ways on
    var c = CLIPS[i], past = AU.t > c.len;
    return '<div class="cl-x"><p class="facts">' + esc(s('transcript')) + ' <span dir="ltr">' + c.from + '–' + c.to + '</span></p>' +
      '<p class="cl-tx"' + la('en') + ' aria-label="' + esc(s('transcript')) + '">' + words(i) + '</p><div class="cl-pg" dir="ltr"><span class="cl-line" aria-hidden="true"><i style="width:' + Math.min(100, AU.t / c.len * 100) + '%"></i></span>' +
      '<span class="facts cl-time"' + lx(timeOf(i)) + '>' + esc(timeOf(i)) + '</span></div><p class="cl-l">' +
      (AU.on ? (past ? w('playingOn', null, 'cl-on') : '<button type="button" class="linkish" data-keep-listening' + lx(s('keep')) + '>' + esc(s('keep')) + '</button>') : '') + fullEp() + '</p></div>';
  }
  function failed() { // the words in the row; the announcement is the section's one alert (a11y M7)
    return '<div class="cl-f">' + w('failed', null, 'state', 'p') + '<div class="btn-row">' + UI.button(t('tryAgain'), { attrs: ' data-clip-retry' }) + fullEp() + '</div></div>';
  }
  function openPart(i) { var me = AU.k === i && !AU.ended; return me && AU.fail ? failed() : me ? transcript(i) : ''; }
  function clipRow(i) {
    var c = CLIPS[i], sh = SHOWS[c.show];
    return '<div class="cl-r">' + monogram(sh) + '<div class="cl-t"><p class="cl-s"' + la('en') + '>' + esc(sh.name) + '</p><p class="facts">' +
      dots(['<span' + la('en') + '>' + esc(sh.pub) + '</span>', '<span class="mono" dir="ltr">' + esc(P.time(c.at)) + '</span>', '<span dir="ltr">' + mss(c.len) + '</span>']) + '</p>' +
      '<p class="cl-e"' + la('en') + '>' + esc(c.title) + '</p></div><span class="cl-tp" dir="ltr">' + playBtn(i) + '</span></div><div class="cl-o">' + openPart(i) + '</div>';
  }
  function pods() {
    var n = SHOWS.length, sub = n === 1 ? s('show1') : s('shows', { n: n });
    return '<section class="section cl-sec" id="pods" aria-labelledby="pods-h">' + UI.sectionHead({ name: s('pods'), lang: s('pods').en ? 'en' : null }, { id: 'pods-h' }).replace('</h2>', '<span class="sh-n"' + lx(sub) + '>' + U.figs(sub) + '</span></h2>') +
      '<div class="sec-body">' + w('hint', null, 'sec-l', 'p') + '<ul class="cl-list" aria-label="' + esc(s('clipsLabel')) + '">' + CLIPS.map(function (_, i) { return '<li class="cl" data-k="' + i + '">' + clipRow(i) + '</li>'; }).join('') + '</ul>' +
      '<p class="state cl-end" data-open-string="T-046">' + (AU.ended ? esc(s('ended')) : '') + '</p>' +
      '<p class="vh au-st" role="status"></p><p class="vh au-al" role="alert"></p></div></section>';
  }
  function heardOn() { // the record's head line: the product's own count of shows, a link down to the clips (F4)
    var x = SHOWS.length === 1 ? s('heard1') : s('heardOn', { n: SHOWS.length });
    return ' · <a href="#pods"' + lx(x) + '>' + icon('headphones', 'i--s') + '<span>' + U.figs(x) + '</span></a>';
  }
  var root0 = null;
  function announce(key, vars) { UI.say(root0.querySelector('.au-st'), key ? s(key, vars) : ''); }

  // ---- The foot bar: Ask · {n} reports on a phone; Now playing in its place while audio plays (R6); from 1024 Ask is in
  // the page and Now playing docks at the reading column's foot. Two lines, no episode title (fix 20). Its controls are
  // drawn once (toggle, Next clip, Stop) and shown by mode ----
  function tb(key, nameKey, ic, attrs) { return '<button type="button" class="tb"' + (nameKey ? ' aria-label="' + esc(s(nameKey)) + '"' : '') + lx(s(key)) + (attrs || '') + '>' + (ic ? icon(ic, 'i--s') : '') + '<span>' + esc(s(key)) + '</span></button>'; }
  var REPORTS = 0;
  function npBar() {
    return '<div class="pbar"><div class="act">' + UI.button(s('askBar', { n: REPORTS }), { main: true }) + '</div>' +
      '<div class="np" role="region" aria-label="' + esc(s('np')) + '" hidden><div class="np-t"><p class="np-s"></p><p class="np-m" dir="ltr"></p></div><span class="np-c" dir="ltr">' +
      tb('pause', null, 'pause', ' data-np="toggle"') + tb('next', null, 'next', ' data-np="next"') + tb('stop', 'stopNarr', null, ' data-np="stop"') + '</span></div></div>';
  }
  function setText(el, html) { if (el.innerHTML !== html) el.innerHTML = html; } // written on change only (a11y L20)
  function drawNp() {
    var np = root0.querySelector('.np'), act = root0.querySelector('.act'), ra = (RA.on || RA.i > 0) && !RA.seen, clip = !AU.ended && (AU.on || AU.buf || AU.t > 0) && !(RA.on || RA.i > 0);
    var f = document.activeElement, had = np.contains(f), show = clip || ra, c = np.querySelector('.np-c');
    np.hidden = !show; act.hidden = show;
    if (clip) {
      var k = CLIPS[AU.k], sh = SHOWS[k.show], on = AU.on || AU.buf;
      setText(np.querySelector('.np-s'), '<span lang="en" dir="ltr">' + esc(sh.name) + '</span>'); // the show alone, whole, left to right: it wraps, never cut (critic M9); its publisher is on the row
      setText(np.querySelector('.np-m'), esc(timeOf(AU.k)));
      morph(c.querySelector('[data-np="toggle"]'), on ? tb('pause', null, 'pause', ' data-np="toggle"') : tb('play', null, 'play', ' data-np="toggle"'));
      c.querySelector('[data-np="next"]').hidden = AU.k >= CLIPS.length - 1; // the last clip: Next is left out, never disabled
      c.querySelector('[data-np="stop"]').hidden = true;
    } else if (ra) {
      setText(np.querySelector('.np-s'), '<span>' + esc(UI.dt('theBrief')) + '</span>');
      setText(np.querySelector('.np-m'), esc(s('iOfN', { i: RA.i, n: SENT.length })));
      morph(c.querySelector('[data-np="toggle"]'), RA.on ? tb('pause', 'pauseNarr', 'pause', ' data-np="toggle"') : tb('resume', 'resumeNarr', 'play', ' data-np="toggle"'));
      c.querySelector('[data-np="next"]').hidden = true; c.querySelector('[data-np="stop"]').hidden = false;
    }
    fitBar();
    if (had && !show) { var b = root0.querySelector('.cl-p[data-clip="' + AU.k + '"]') || root0.querySelector('[data-ra="toggle"]') || root0.querySelector('.act .btn'); b.focus(); } // the bar went: focus to what played
    else if (had && f.hidden) c.querySelector('[data-np="toggle"]').focus(); // Next clip left out under focus (F9)
  }
  // R6: the two pinned bars together at most 128 px (2d-i's F8); past it (200% text) this bar sits in the page, not pinned
  var PIN_MAX = 128;
  function fitBar() {
    var p = root0.querySelector('.pbar'), d = root0.querySelector('.dock > .bar');
    p.classList.remove('pbar--flow');
    var under = d && d.offsetParent ? parseFloat(getComputedStyle(p).bottom) - parseFloat(getComputedStyle(d.parentNode).bottom) : 0; // the lens bar and the gap above it
    if (p.offsetHeight + under > PIN_MAX) p.classList.add('pbar--flow');
  }

  // ---- The clip engine: one clip at a time; at its end, 400 ms, the next; after the last it stops (ended). Every timer
  // is held and cleared on pause, next, end and pagehide (F10) ----
  function row(i) { return root0.querySelector('.cl[data-k="' + i + '"]'); }
  function txStop(tx) { // the transcript box scrolls: a tab stop and a named region while it overflows (a11y M9)
    var on = tx.scrollHeight > tx.clientHeight;
    if (on) { tx.tabIndex = 0; tx.setAttribute('role', 'region'); } else { tx.removeAttribute('tabindex'); tx.removeAttribute('role'); }
  }
  function drawClip(i) { // the row's control updated in place; the open part redrawn only when it changes, focus kept or
    // handed to the row's control, never to the page (F9)
    var li = row(i), o = li.querySelector('.cl-o'), html = openPart(i), f = document.activeElement, inO = o.contains(f);
    var key = inO && ['data-keep-listening', 'data-clip-retry'].filter(function (a) { return f.hasAttribute(a); })[0];
    morph(li.querySelector('.cl-p'), playBtn(i));
    if (o.dataset.html === html) return;
    o.innerHTML = html; o.dataset.html = html;
    var tx = o.querySelector('.cl-tx'); if (tx) txStop(tx);
    if (inO) (key && o.querySelector('[' + key + ']') || li.querySelector('.cl-p')).focus();
  }
  function tickClip() { // the time, the lit word, the line: changed in place, instantly (F14)
    var i = AU.k, li = row(i), lit = litAt(i);
    AU.t += TICK_MS / 1000;
    if (AU.t >= CLIPS[i].len && !AU.keep) { clipEnd(); return; }
    li.querySelectorAll('.cl-tx .w').forEach(function (x, j) { x.className = 'w' + (j < lit ? ' s' : j === lit ? ' on' : ''); });
    var on = li.querySelector('.cl-tx .w.on'), tx = li.querySelector('.cl-tx');
    if (AU.follow && on && tx) { var r = on.offsetTop - tx.offsetTop; if (r < tx.scrollTop || r > tx.scrollTop + tx.clientHeight - on.offsetHeight) tx.scrollTop = r - tx.clientHeight / 3; } // the box follows the word until the reader scrolls it
    li.querySelector('.cl-line i').style.width = Math.min(100, AU.t / CLIPS[i].len * 100) + '%';
    li.querySelector('.cl-time').textContent = timeOf(i);
    if (AU.t > CLIPS[i].len && !li.querySelector('.cl-on')) drawClip(i);
    drawNp();
  }
  function clearClip() { clearInterval(AU.timer); clearTimeout(AU.bufT); clearTimeout(AU.nextT); AU.timer = AU.bufT = AU.nextT = 0; }
  function clipPlay(i) {
    stopRead(); clearClip();
    if (AU.k !== i) { var was = AU.k; AU.k = i; AU.t = 0; AU.keep = false; drawClip(was); }
    AU.ended = false; AU.fail = false; AU.buf = true; AU.on = true; AU.follow = true;
    root0.querySelector('.cl-end').textContent = '';
    drawClip(i); drawNp();
    AU.bufT = setTimeout(function () { // buffering, then playing (or the clip that will not load)
      AU.bufT = 0; AU.buf = false;
      if (AU.failOnce) { AU.failOnce = false; AU.fail = true; AU.on = false; drawClip(i); drawNp(); UI.say(root0.querySelector('.au-al'), s('failed')); return; }
      if (CLIP_Q === 'buffer') { AU.buf = true; return; } // drawn buffering: it stays so
      root0.querySelector('.au-al').textContent = ''; // a later failure is said again (L4)
      drawClip(i); drawNp(); announce('nowOn', { what: SHOWS[CLIPS[i].show].name });
      if (!Q.has('still')) AU.timer = setInterval(tickClip, TICK_MS);
    }, UI.BUSY_MS);
  }
  function clipPause(quiet) { if (!AU.on && !AU.buf) return; clearClip(); AU.on = false; AU.buf = false; drawClip(AU.k); drawNp(); if (!quiet) announce('paused'); }
  function clipEnd() {
    clearClip(); AU.on = false;
    var i = AU.k;
    if (i < CLIPS.length - 1) { AU.t = CLIPS[i].len; drawClip(i); AU.nextT = setTimeout(function () { clipPlay(i + 1); }, NEXT_MS); return; }
    AU.ended = true; AU.t = 0; drawClip(i); drawNp();
    UI.say(root0.querySelector('.cl-end'), s('ended')); announce('ended');
  }
  function wireClips(root) {
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-clip]'), np = e.target.closest('[data-np]');
      if (b) { var i = +b.dataset.clip; if (AU.k === i && (AU.on || AU.buf)) clipPause(); else clipPlay(i); }
      if (np && np.dataset.np === 'next') clipPlay(AU.k + 1);
      else if (np && np.dataset.np === 'stop') readStop();
      else if (np && (RA.on || RA.i > 0)) readToggle();
      else if (np) { if (AU.on || AU.buf) clipPause(); else clipPlay(AU.k); }
      if (e.target.closest('[data-clip-retry]')) clipPlay(AU.k);
      if (e.target.closest('[data-keep-listening]')) { AU.keep = true; drawClip(AU.k); }
    });
    ['wheel', 'touchmove', 'keydown'].forEach(function (ev) { root.addEventListener(ev, function (e) { if (e.target.closest && e.target.closest('.cl-tx')) AU.follow = false; }, { passive: true }); });
  }

  // ---- Read-aloud (B): a quiet Listen at the end of the brief's "Written by software…" line, the count in words; while
  // it speaks, Pause · Stop · {i} / {n} there while the line is on screen, in Now playing once it is not (critic M7);
  // the sentence read stays ink, the rest step to ink-2, instantly. A timer stands in for speechSynthesis ----
  var SENT = [], RA = { i: 0, on: false, timer: 0, seen: true }, MS_PER_WORD = 280;
  function sentencesOf(text, lang) { // the danda, U+06D4 and decimals handled by the platform's sentence rules; never null (F19)
    var x = text.trim();
    if (!x) return [];
    if (!window.Intl || !Intl.Segmenter) return [x];
    return Array.from(new Intl.Segmenter(lang, { granularity: 'sentence' }).segment(x), function (g) { return g.segment.trim(); }).filter(Boolean);
  }
  function drawRead() {
    var c = root0.querySelector('.ra-c');
    if (!c) { drawNp(); return; }
    var n = SENT.length, f = document.activeElement, st = c.querySelector('[data-ra="stop"]');
    morph(c.querySelector('[data-ra="toggle"]'), !RA.i ? tb('listen', 'listenName', 'play', ' data-ra="toggle"') : RA.on ? tb('pause', 'pauseNarr', 'pause', ' data-ra="toggle"') : tb('resume', 'resumeNarr', 'play', ' data-ra="toggle"'));
    st.hidden = !RA.i;
    var cnt = c.querySelector('.ra-n'), x = !RA.i ? (n === 1 ? s('sentence1') : s('sentences', { n: n })) : s('iOfN', { i: RA.i, n: n });
    cnt.toggleAttribute('lang', !!x.en); if (x.en) cnt.lang = 'en'; cnt.dir = RA.i ? 'ltr' : ''; setText(cnt, U.figs(x));
    root0.querySelector('.layer[data-l="reader"] .bt').classList.toggle('ra-on', RA.i > 0);
    root0.querySelectorAll('.ra-s').forEach(function (y, j) { y.classList.toggle('on', j === RA.i - 1); });
    if (f === st && st.hidden) c.querySelector('[data-ra="toggle"]').focus(); // Stop left out under focus (F9)
    drawNp();
  }
  function speak() {
    clearTimeout(RA.timer);
    if (!RA.on || Q.has('still') || !SENT[RA.i - 1]) return;
    RA.timer = setTimeout(function () { if (RA.i >= SENT.length) { stopRead(); announce('stopped'); return; } RA.i += 1; drawRead(); speak(); }, SENT[RA.i - 1].split(' ').length * MS_PER_WORD);
  }
  function readStart(i) { clipPause(true); RA.i = Math.min(Math.max(1, i), SENT.length); RA.on = true; drawRead(); speak(); announce('nowOn', { what: UI.dt('theBrief') }); } // only one thing plays
  function readToggle() {
    if (!RA.i) { readStart(1); return; }
    RA.on = !RA.on; drawRead(); speak(); announce(RA.on ? 'nowOn' : 'paused', { what: UI.dt('theBrief') });
  }
  function readStop() { stopRead(); announce('stopped'); }
  function stopRead() { if (!RA.i) return; clearTimeout(RA.timer); RA.i = 0; RA.on = false; drawRead(); }
  function wireRead(root) {
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-ra]');
      if (e.target.closest('.lk') && RA.i) readStop(); // switching reading stops it (BriefPlayer)
      if (!b) return;
      if (b.dataset.ra === 'stop') readStop(); else readToggle();
    });
  }
  function readAloud(root) { // the reader layer: the note line takes the control (built once); the summary's sentences become spans
    var L = root.querySelector('.layer[data-l="reader"]'), note = L && L.querySelector('.bnote'), bt = L && L.querySelector('.bt');
    if (!bt) return;
    SENT = sentencesOf(bt.textContent, (bt.closest('[lang]') || document.documentElement).lang);
    if (!SENT.length) return; // no summary: no Listen
    bt.innerHTML = SENT.map(function (x) { return '<span class="ra-s">' + esc(x) + '</span>'; }).join(' ');
    note.outerHTML = '<div class="ra">' + note.outerHTML + '<span class="ra-c">' + tb('listen', 'listenName', 'play', ' data-ra="toggle"') + tb('stop', 'stopNarr', null, ' data-ra="stop" hidden') + '<span class="ra-n"></span></span></div>';
    new IntersectionObserver(function (es) { RA.seen = es[0].isIntersecting; drawNp(); }).observe(root.querySelector('.ra'));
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
    root.querySelector('.rc-at').insertAdjacentHTML('beforeend', heardOn());
    root.querySelector('.rc').insertAdjacentHTML('beforeend', npBar()); // in the reading column: on a phone above the lens bar, from 1024 docked at the column's foot
    readAloud(root);
    if (o.wall) wall(root, o.lens, o.out);
    var up = ['busy', 'declined', 'soon'].indexOf(Q.get('up')) >= 0 ? Q.get('up') : '';
    var st = up || (Q.get('checkout') === 'soon' ? 'soon' : o.out ? 'out' : 'ready');
    root.querySelector('.shell').insertAdjacentHTML('beforeend', p2.upSheet(st));
  }
  function shareState(root) { // ?share=copied|fail: the control pressed as after a tap (the copy answered or refused). ponytail: a test seam overriding navigator.clipboard, the board's frames only
    var q = Q.get('share');
    if (q !== 'copied' && q !== 'fail') return;
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: function () { return q === 'fail' ? Promise.reject(new Error('blocked')) : Promise.resolve(); } } });
    var b = root.querySelector('.tbar [data-share]');
    b.click(); if (Q.has('still')) b.blur();
  }
  function whole(k, n) { var x = +Q.get(k); return Number.isInteger(x) && x >= 0 && x < n ? x : 0; } // a whole address index in range, else the first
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
    addEventListener('pagehide', function () { clearClip(); clearTimeout(RA.timer); });
    UI.fit(root);
    if (Q.has('play')) { AU.k = whole('play', CLIPS.length); drawClip(0); } // clip 0's open part closed when another plays (L3)
    AU.t = Math.min(AU.t, CLIPS[AU.k].len); // ?at= never past the clip's own length (L2)
    if (Q.has('play')) clipPlay(AU.k); else drawClip(AU.k); // ?play= wins over ?clip=ended: ended is drawn without play
    if (Q.get('read') === '1' && SENT.length) readStart(whole('ri', SENT.length + 1) || 1); else drawRead();
    if (Q.get('sheet') === 'up') p2.openSheet(root, 'up', root.querySelector('[data-open="up"]'));
    shareState(root);
  };
  UI.p2.audio = { s: s, SHOWS: SHOWS, AU: AU, clipRow: clipRow }; // what the board reads
})();
