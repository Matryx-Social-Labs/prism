/* Comp D's controls for s.html. Loaded after s.js, sharing its helpers and preview state. */
'use strict';

/* ---- the seat (prototype.js): measured, moved by transform only, instant by keyboard ---- */
function seatTo(grp, item, instant) {
  const s = grp.querySelector(':scope > .c-seat'); if (!s) return;
  if (!item) { s.classList.remove('on'); return; }
  const g = grp.getBoundingClientRect(), r = item.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const o = instant || kbd || !s.classList.contains('on') ? null : s.getBoundingClientRect();
  s.classList.add('now');
  s.style.width = r.width + 'px'; s.style.height = r.height + 'px'; s.style.translate = (r.left - g.left - grp.clientLeft) + 'px ' + (r.top - g.top - grp.clientTop) + 'px';
  s.style.transform = o ? `translate(${o.left + o.width / 2 - r.left - r.width / 2}px, ${o.top + o.height / 2 - r.top - r.height / 2}px) scale(${o.width / r.width}, ${o.height / r.height})` : '';
  s.getBoundingClientRect(); s.classList.remove('now'); s.style.transform = ''; s.classList.add('on');
}
const CHOSEN = ':scope > :is([aria-pressed="true"], [aria-current], [aria-checked="true"])';
function reseat() {
  $$('.c-grp').filter(g => g.offsetParent).forEach(g => seatTo(g, g.querySelector(CHOSEN), true));
}
const seatOf = el => el.querySelector(':scope > .c-seat, :scope > .c-trk > .c-seat') || el.parentElement.querySelector(':scope > .c-seat');
function busy(seat, on) { if (!seat) return; if (on) seat.removeAttribute('data-done'); seat.toggleAttribute('data-busy', on); }
async function done(seat) { if (!seat) return; seat.removeAttribute('data-busy'); seat.setAttribute('data-done', ''); await wait(ms('--t-fade') + ms('--t-hold') / 3); seat.removeAttribute('data-done'); }
function say(el, text) { if (!el) return; el.replaceChildren(icon('info', true), h('span', { text })); }
function alertLine(el, text) { if (!el) return; el.textContent = ''; requestAnimationFrame(() => say(el, text)); }
function announce(text) { const el = $('#said'); el.textContent = ''; requestAnimationFrame(() => { el.textContent = text; }); }
function setBusy(b, on) { if (on) { b.setAttribute('aria-busy', 'true'); b.setAttribute('aria-disabled', 'true'); } else { b.removeAttribute('aria-busy'); b.removeAttribute('aria-disabled'); } busy(seatOf(b), on); }

/* ---- press, painted on pointer-down and held at least --t-press-min; the first-answer time goes to the readout ---- */
let lastPress = null;
document.addEventListener('pointerdown', e => {
  const el = e.target.closest('button, a, [role="radio"]'); if (!el) return;
  const t0 = performance.now(); el.dataset.pressed = t0;
  requestAnimationFrame(() => requestAnimationFrame(() => { lastPress = Math.round(performance.now() - t0); paintReadout(); }));
  const up = () => { ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => el.removeEventListener(n, up));
    setTimeout(() => { if (el.dataset.pressed === String(t0)) delete el.dataset.pressed; }, Math.max(0, ms('--t-press-min') - (performance.now() - t0))); };
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => el.addEventListener(n, up));
});

/* ---- the blur budget (prototype.js): every visible surface whose backdrop-filter is live, capped per tier and width ---- */
const CAP_AREA = 25, CAP_ONE = 15, CAP_KEYS = [['c-lip', 'lip'], ['c-band', 'band'], ['c-mast', 'mast'], ['c-pop', 'pop'], ['c-toast', 'toast']];
const capLayers = () => ({ full: wide.matches ? 3 : 2, lean: 1, solid: 0 })[S.glass] ?? 0;
function liveSurfaces(vw, vh) {
  return $$('.c-gl, .c-lip, .c-mast, .st-pane').map(el => {
    const cs = getComputedStyle(el), bf = cs.backdropFilter || cs.webkitBackdropFilter;
    if (!bf || bf === 'none' || cs.display === 'none' || el.closest('dialog:not([open])')) return null;
    const r = el.getBoundingClientRect();
    const w = Math.min(vw, r.right) - Math.max(0, r.left), ht = Math.min(vh, r.bottom) - Math.max(0, r.top);
    const key = CAP_KEYS.find(([c]) => el.classList.contains(c)) || ['pane', 'pane'];
    // Reserve the final area before the lip slides or the panel scales in.
    const area = ['lip', 'pop', 'toast'].includes(key[1]) ? el.offsetWidth * el.offsetHeight : w * ht;
    return area > 0 ? { key: key[1], pri: CAP_KEYS.indexOf(key), pct: area / (vw * vh) * 100 } : null;
  }).filter(Boolean);
}
function countBlur() {
  const vw = innerWidth, vh = innerHeight;
  pageRoot.classList.remove(...CAP_KEYS.map(k => 'cap-' + k[1])); if ($('#band').classList.contains('in-flow')) pageRoot.classList.add('cap-band');
  let live = liveSurfaces(vw, vh).filter(x => { if (x.pct <= CAP_ONE) return true; pageRoot.classList.add('cap-' + x.key); return false; });
  live.sort((a, b) => a.pri - b.pri);
  while (live.length > capLayers() || live.reduce((a, x) => a + x.pct, 0) > CAP_AREA) pageRoot.classList.add('cap-' + live.pop().key);
  pageRoot.dataset.layers = live.length; pageRoot.dataset.area = Math.round(live.reduce((a, x) => a + x.pct, 0) * 10) / 10;
  pageRoot.dataset.liveKeys = live.map(x => x.key).join(' ');
  paintReadout();
}
let rcT = [];
function recount() { rcT.forEach(clearTimeout); requestAnimationFrame(countBlur); rcT = [ms('--t-fade') / 2, Math.max(ms('--t-sheet'), ms('--t-toast-in')) + ms('--t-fade')].map(d => setTimeout(countBlur, d)); }
addEventListener('scrollend', countBlur);
function paintReadout() {
  $('#readout').replaceChildren('Blurred layers: ', h('b', { text: pageRoot.dataset.layers || '0' }), ` · ${pageRoot.dataset.area || 0}% of the screen` + (lastPress != null ? ` · last press painted in ${lastPress} ms` : ''));
}
let holdT = 0;
function holdOn() { pageRoot.classList.add('modal-open'); clearTimeout(holdT); const after = S.glass === 'full' ? (wide.matches ? ms('--t-fade') : ms('--t-sheet')) : 0; if (after) holdT = setTimeout(() => { pageRoot.classList.add('held'); countBlur(); }, after); else pageRoot.classList.add('held'); }
function holdOff() { clearTimeout(holdT); pageRoot.classList.remove('held', 'modal-open'); }

/* ---- toast: one at a time, glass whole, --t-toast on screen ---- */
let toastT = 0;
function toast(text, symbol = 'check') {
  const el = $('#toastEl'); clearTimeout(toastT); el.classList.remove('in');
  requestAnimationFrame(() => { el.replaceChildren(icon(symbol, true), h('span', { text })); countBlur(); el.classList.add('in'); recount();
    toastT = setTimeout(() => { el.classList.remove('in'); recount(); setTimeout(() => { if (!el.classList.contains('in')) { el.replaceChildren(); countBlur(); } }, ms('--t-toast-out') + 20); }, ms('--t-toast')); });
}

/* ---- sheet (<1024) or centred dialog (>=1024), and the anchored panel (>=600; a sheet below) ---- */
let sheetOpener = null, popOpener = null;
const expanded = (el, v) => { if (el && el.hasAttribute('aria-haspopup')) el.setAttribute('aria-expanded', String(v)); };
function closeBtn(fn) { const b = h('button', { class: 'c-q ic press', type: 'button', 'aria-label': 'Close' }, icon('close')); b.onclick = fn; return b; }
function openSheet(title, body, from) {
  const d = $('#sheetEl'); delete d.dataset.closing; sheetOpener = from;
  d.replaceChildren(h('div', { class: 'c-lip' }, h('h2', { id: 'sheetT', text: title }), closeBtn(() => closeSheet(true))), h('div', { class: 'c-shb' }, body));
  holdOn(); if (!d.open) d.showModal();
  d.setAttribute('aria-labelledby', 'sheetT');
  if (body.matches('.c-fp') && $('#sheetT').offsetHeight > innerHeight / 4) {
    $('#sheetT').textContent = 'Following';
    body.prepend(h('p', { id: 'following-story', text: title }));
    d.setAttribute('aria-labelledby', 'sheetT following-story');
  }
  countBlur(); d.classList.add('in'); expanded(from, true);
  $$('.c-grp', d).forEach(g => seatTo(g, g.querySelector(CHOSEN), true)); recount();
  requestAnimationFrame(() => { if (d.open) (d.querySelector('[autofocus], .c-opt[aria-checked="true"]') || d.querySelector('.c-q.ic')).focus({ preventScroll: true }); });
}
async function closeSheet(restore) {
  const d = $('#sheetEl'); if (!d.open || d.dataset.closing != null) return false;
  d.dataset.closing = ''; d.classList.remove('in'); if (S.glass === 'full') pageRoot.classList.remove('held'); recount();
  await wait(wide.matches ? ms('--t-fade-out') : ms('--t-sheet-out'));
  delete d.dataset.closing; d.close(); d.replaceChildren(); holdOff(); expanded(sheetOpener, false); if (restore && sheetOpener && sheetOpener.isConnected) sheetOpener.focus(); recount(); return true;
}
$('#sheetEl').addEventListener('cancel', e => { e.preventDefault(); closeSheet(true); });
let downOnScrim = false;
$('#sheetEl').addEventListener('pointerdown', e => { downOnScrim = e.target === e.currentTarget; });
$('#sheetEl').addEventListener('click', e => { if (e.target === e.currentTarget && downOnScrim) closeSheet(true); downOnScrim = false; });
function openPop(title, body, from) {
  if (!anchored.matches) return openSheet(title, body, from);
  if ($('#popEl').open && popOpener === from) return closePop(true);
  const d = $('#popEl'); delete d.dataset.closing; if (popOpener && popOpener !== from) expanded(popOpener, false); popOpener = from;
  d.replaceChildren(h('div', { class: 'c-shh' }, h('h2', { id: 'popT', text: title }), closeBtn(() => closePop(true))), body); d.setAttribute('aria-labelledby', 'popT');
  d.classList.toggle('now', kbd); if (!wide.matches) pageRoot.classList.add('pop-open');
  if (!d.open) d.show();
  placePop(); countBlur(); d.classList.add('in'); expanded(from, true);
  $$('.c-grp', d).forEach(g => seatTo(g, g.querySelector(CHOSEN), true)); recount();
  requestAnimationFrame(() => { if (d.open) (body.querySelector('[autofocus]') || d.querySelector('.c-shh button')).focus(); });
}
function placePop() {
  const d = $('#popEl'); if (!d.open) return;
  const r = popOpener.getBoundingClientRect(), w = d.offsetWidth, top = headRoom() + 8;
  const x = Math.max(12, Math.min(innerWidth - w - 12, pageRoot.dir === 'rtl' ? r.right - w : r.left));
  const bottom = innerHeight - ms('--band-h') - (ms('--band-h') ? 24 : 8);
  const above = bottom - r.bottom < Math.min(320, r.top - top);
  const height = Math.min(320, bottom - top, Math.max(160, above ? r.top - top - 8 : bottom - r.bottom - 8));
  d.style.maxHeight = height + 'px';
  const y = Math.max(top, Math.min(bottom - d.offsetHeight, above ? r.top - d.offsetHeight - 8 : r.bottom + 8));
  d.style.left = x + 'px'; d.style.top = y + 'px';
  d.style.setProperty('--org', (r.left + r.width / 2 - x) + 'px ' + (above ? 'bottom' : 'top'));
}
async function closePop(restore) {
  const d = $('#popEl'); if (!d.open) return closeSheet(restore);
  if (d.dataset.closing != null) return false;
  d.dataset.closing = ''; d.classList.remove('in'); recount();
  await wait(d.classList.contains('now') ? 0 : ms('--t-fade-out'));
  if (!d.hasAttribute('data-closing')) return false;
  delete d.dataset.closing; d.close(); d.replaceChildren(); pageRoot.classList.remove('pop-open'); expanded(popOpener, false); if (restore && popOpener && popOpener.isConnected) popOpener.focus(); recount(); return true;
}
const closeAny = () => ($('#popEl').open ? closePop(false) : closeSheet(false));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#popEl').open && !$('#sheetEl').open) { e.preventDefault(); closePop(true); } });
// The anchored panel lives at the end of the document but follows its trigger in tab order.
document.addEventListener('keydown', e => {
  if (e.key !== 'Tab' || !$('#popEl[open] .c-fp')) return;
  const order = [popOpener, $('#popEl .c-sw'), $('#popEl .c-btn'), $('#popEl .ic')];
  const i = order.indexOf(e.target);
  if (i < 0) return;
  const next = order[i + (e.shiftKey ? -1 : 1)];
  if (next) { e.preventDefault(); next.focus(); }
  else if (!e.shiftKey) popOpener.focus(); // let the browser continue after Following
});
document.addEventListener('pointerdown', e => { const d = $('#popEl'); if (d.open && !d.contains(e.target) && !(popOpener && popOpener.contains(e.target))) closePop(); });

document.addEventListener('focusin', e => {
  const d = $('#popEl');
  if (d.open && !d.contains(e.target) && e.target !== popOpener) closePop(false);
  if (e.target.closest('dialog, #band, .c-mast') || !e.target.matches(':focus-visible')) return;
  const r = e.target.getBoundingClientRect(), bottom = ms('--band-h') ? bandTop() : innerHeight;
  if (r.top < headRoom() + 5 || r.bottom > bottom - 5) e.target.scrollIntoView({ block: 'nearest' });
});
/* ---- the lens bar: one radio group; under any lens the honest line, since this story carries no lens reading ---- */
let savedLens = S.lens, lensRequest = 0;
function setLens(l) {
  S.lens = l;
  $('#bar').dataset.lens = l;
  for (const group of $$('#bar .c-track, #sheetEl [role="radiogroup"]')) {
    const buttons = $$('[role="radio"]', group);
    const selected = buttons.find(b => b.dataset.lens === l);
    for (const b of buttons) {
      b.setAttribute('aria-checked', String(b === selected));
      b.tabIndex = b === selected ? 0 : -1;
    }
    seatTo(group, selected);
    if (group.contains(document.activeElement)) selected.focus();
  }
  paintOne();
}
async function chooseLens(l) {
  if (l === S.lens) return;
  const request = ++lensRequest, tr = $('#bar .c-track');
  for (const el of $$('#lens-e, #sheetEl .lens-error')) el.textContent = '';
  setLens(l);
  const s = seatOf($('#bar').hasAttribute('data-compact') ? $('.c-lk1') : tr.firstElementChild);
  busy(s, true); tr.setAttribute('aria-busy', 'true');
  try {
    await net();
    if (request !== lensRequest) return;
    savedLens = l;
    done(s);
    $('#lens-line').textContent = l === 'reader' ? '' : `No ${LENSES[l]} reading here`;
  } catch {
    if (request !== lensRequest) return;
    busy(s, false);
    setLens(savedLens);
    const error = $('#sheetEl[open] .lens-error') || $('#lens-e');
    say(error, 'The lens did not change. Try again.');
    if (error.closest('dialog')) error.scrollIntoView({ block: 'nearest' });
  } finally {
    if (request === lensRequest) tr.removeAttribute('aria-busy');
  }
}
$('#bar').addEventListener('click', e => { const b = e.target.closest('.c-lk'); if (b) chooseLens(b.dataset.l); });
$('#bar').addEventListener('keydown', e => {
  if (!e.target.matches('.c-lk')) return;
  const ls = Object.keys(LENSES), i = ls.indexOf(S.lens), k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  const n = e.key === 'Home' ? 0 : e.key === 'End' ? ls.length - 1 : k != null ? (i + (pageRoot.dir === 'rtl' && ['ArrowLeft', 'ArrowRight'].includes(e.key) ? -k : k) + ls.length) % ls.length : null; if (n == null) return;
  e.preventDefault(); chooseLens(ls[n]); $(`.c-lk[data-l="${ls[n]}"]`).focus();
});
const followingNotice = () => toast('Following is unavailable in this prototype.', 'info');
$('#dests').addEventListener('click', async e => { // the seat travels, busy while the next page loads, then it goes
  const a = e.target.closest('.c-dest');
  if (a?.dataset.d === 'following') return followingNotice();
  if (!a || a.hasAttribute('aria-current') || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault(); const nav = $('#dests'); $$('.c-dest', nav).forEach(x => x.removeAttribute('aria-current')); a.setAttribute('aria-current', 'page');
  seatTo(nav, a); busy(seatOf(nav.firstElementChild), true); await wait(NET_MS); location.href = a.href;
});

/* The same five links and lens choices at large text. Measure the words, never shrink them. */
function paintOne() {
  const b = $('.c-lk1'), current = $('.c-lk[aria-checked="true"]');
  b.dataset.lens = S.lens;
  b.setAttribute('aria-label', 'Lens, ' + LENSES[S.lens]);
  $('.c-lk1-l', b).replaceChildren(...[...current.children].map(el => el.cloneNode(true)));
}
$('.c-lk1').onclick = e => {
  const group = h('div', { class: 'c-grp c-opts', role: 'radiogroup', 'aria-label': 'Lens' });
  for (const [l, label] of Object.entries(LENSES)) {
    const on = l === S.lens;
    const row = h('button', { class: 'c-opt press', role: 'radio', type: 'button', tabindex: on ? '0' : '-1', 'aria-checked': String(on) },
      $('.c-lk[data-l="' + l + '"] svg')?.cloneNode(true), label, h('span', { class: 'ck' }, icon('check')));
    row.dataset.lens = l;
    row.onclick = async () => { if (await closeSheet(true)) chooseLens(l); };
    group.append(row);
  }
  group.append(seatEl());
  group.onkeydown = e => {
    const options = $$('.c-opt', group), i = options.indexOf(e.target);
    const step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: pageRoot.dir === 'rtl' ? 1 : -1, ArrowRight: pageRoot.dir === 'rtl' ? -1 : 1 }[e.key];
    if (!step && !['Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const b = options[e.key === 'Home' ? 0 : e.key === 'End' ? options.length - 1 : (i + step + options.length) % options.length];
    chooseLens(b.dataset.lens);
  };
  openSheet('Lens', group, e.currentTarget);
  group.after(h('p', { class: 'c-err lens-error', role: 'alert' }));
};
$('#menu').onclick = e => {
  const links = $$('.c-dest').map(a => {
    const item = h(a.localName, { class: 'c-opt press', href: a.href, 'aria-current': a.getAttribute('aria-current') }, a.textContent);
    if (a.dataset.d === 'following') item.onclick = async () => { if (await closeSheet(true)) followingNotice(); };
    return item;
  });
  links.find(a => a.hasAttribute('aria-current')).onclick = async e => { e.preventDefault(); await closeSheet(false); $('#main').focus(); };
  openSheet('Menu', h('nav', { class: 'c-grp c-opts', 'aria-label': 'Destinations' }, links, seatEl()), e.currentTarget);
};
function dock() {
  const nav = $('#dests'), bar = $('#bar');
  if (wide.matches) { $('.c-slot-d').append(nav); $('.c-slot-b').append(bar); }
  else $('#band').append(bar, nav);
  fitShell();
}
function bandTop() {
  const error = $('#band #lens-e:not(:empty)');
  return (error || $('#band')).getBoundingClientRect().top;
}
function fitShell() {
  const nav = $('#dests'), bar = $('#bar'), band = $('#band'), menu = $('#menu'), mast = $('.c-mast');
  const links = $$('.c-dest', nav), keys = $$('.c-lk', bar), focused = document.activeElement;
  const tight = el => el.scrollWidth > el.clientWidth + 1;
  const seats = [seatOf(links[0]), seatOf(keys[0])];
  seats.forEach(s => { s.hidden = true; });
  menu.hidden = true;
  links.forEach(a => { a.hidden = false; });
  if (short.matches && !wide.matches) { if (bar.parentElement === band) $('.c-slot-b').append(bar); }
  else if (!wide.matches && bar.parentElement !== band) band.prepend(bar);
  delete bar.dataset.compact;
  const crowded = () => tight(nav) || links.some(a => !a.hidden && tight(a)) || tight(mast);
  if (crowded()) {
    menu.hidden = false;
    for (const a of links.slice().reverse()) if (!a.hasAttribute('aria-current') && crowded()) a.hidden = true;
  }
  if ((short.matches && !wide.matches) || tight($('.c-track')) || keys.some(tight)) bar.dataset.compact = '';
  paintOne();
  seats.forEach(s => { s.hidden = false; });
  const flow = !wide.matches && (short.matches || band.offsetHeight > 128);
  band.classList.toggle('in-flow', flow);
  pageRoot.style.setProperty('--band-h', (wide.matches || flow ? 0 : band.getBoundingClientRect().bottom - bandTop()) + 'px');
  pageRoot.style.setProperty('--stuck', headRoom() + 'px');
  if (links.includes(focused) && focused.hidden) menu.focus();
  if (focused === menu && menu.hidden) nav.querySelector('[aria-current]').focus();
  if (keys.includes(focused) && bar.hasAttribute('data-compact')) $('.c-lk1').focus();
  if (focused.matches('.c-lk1') && !bar.hasAttribute('data-compact')) $('.c-lk[aria-checked="true"]').focus();
  reseat(); placePop(); countBlur();
}
const shellObserver = new ResizeObserver(fitShell);
for (const el of [$('#band'), $('#lens-e'), $('.c-mast'), $('.wm'), $('#tc')]) shellObserver.observe(el);
addEventListener('resize', fitShell);
