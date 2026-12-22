import { $, $$, icon, esc, count, wide, day } from './util.js';
import { state } from './data.js';
import { scrubber } from './scrub.js';
import { calendar } from './story.js';

const dock = $('#dock');
const TABS = [['stories', 'Stories'], ['following', 'Following'], ['search', 'Search'], ['settings', 'Settings']];
let phone = null, ruler = null;

dock.innerHTML = `<button class="part side l glass chrome" data-act="back" aria-label="Back">${icon.back}</button>
  <div class="part mid glass chrome"><div class="face tabs"><i class="drop"></i>${TABS.map(([k, l]) => `<button data-tab="${k}">${icon[k]}<span>${l}</span></button>`).join('')}</div>
    <div class="face scrub"></div><div class="face go"></div></div>
  <button class="part side r glass chrome" data-act="right"></button>`;
const rule = document.createElement('div');
rule.className = 'ruler glass chrome'; rule.hidden = true;
$('#stage').before(rule);   // tab order on a desktop: the shelf, the days, the story

export function paintTabs() {
  const i = Math.max(0, TABS.findIndex(([k]) => k === state.tab));
  $$('.tabs button', dock).forEach((b, j) => (i === j ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
  $('.drop', dock).style.transform = `translateX(${i * 100}%)`;
  $$('.tools [data-toggle]').forEach((f) => { f.innerHTML = `${icon.following}${state.followed.size ? `<span aria-hidden="true">${state.followed.size}</span>` : ''}`; f.setAttribute('aria-label', `Following, ${count(state.followed.size, 'story', 'stories')}`); f.title = 'Following'; f.setAttribute('aria-pressed', String(state.tab === 'following')); });
}
export function paintLang(html) { $$('.tools [data-act=lang]').forEach((b) => { b.innerHTML = html; }); }

export function face(name, { story, report } = {}) {
  dock.dataset.face = name;
  $$('.face', dock).forEach((f) => { f.inert = !f.classList.contains({ tabs: 'tabs', story: 'scrub', report: 'go' }[name]); });
  $$('.side', dock).forEach((b) => { b.inert = name === 'tabs'; });
  const l = $('.side.l', dock), r = $('.side.r', dock);
  $('.mid', dock).classList.remove('solo'); r.style.visibility = '';
  if (name === 'story') {
    l.innerHTML = icon.back; l.setAttribute('aria-label', 'Back to the stories'); followFace(story);
  }
  if (name === 'report') {
    l.innerHTML = icon.down; l.setAttribute('aria-label', 'Back to the story');

    if (!report.d) {
      $('.mid', dock).classList.add('solo'); r.style.visibility = 'hidden';
      $('.go', dock).innerHTML = { wait: WAIT('Loading the report'), failed: AGAIN('The report did not load') }[report.state] || '<p>This report is not here</p>';
      return;
    }
    const last = report.i >= report.d.r.length - 1;
    $('.mid', dock).classList.toggle('solo', report.d.r.length === 1); r.style.visibility = report.d.r.length === 1 ? 'hidden' : '';
    r.innerHTML = icon.next; r.setAttribute('aria-label', 'Next report'); r.removeAttribute('aria-pressed'); r.disabled = last; r.style.opacity = last ? 0.45 : '';
    $('.go', dock).innerHTML = `<a href="${esc(report.url)}" target="_blank" rel="noopener"><span><small>Read at</small>${esc(report.name)}</span>${icon.out}</a>`;
  }
}
export function followFace(slug) {
  const r = $('.side.r', dock), on = state.followed.has(slug);
  r.disabled = false; r.style.opacity = '';
  r.innerHTML = on ? icon.followed : icon.follow; r.setAttribute('aria-label', 'Follow this story'); r.setAttribute('aria-pressed', String(on));
}

/* The days of the open story: along the dock on a phone, down the right edge on a desktop. */
/* The pill is never empty: it says that the days are on their way, or that they did not come and what to do. */
const WAIT = (t) => `<p class="waits">${t}<i class="run"></i></p>`, AGAIN = (t) => `<button class="again" data-act="retry"><span><small>${t}</small>Try again</span></button>`;
export function mountDays(view, how) {
  const host = $('.scrub', dock);
  phone?.destroy(); ruler?.destroy(); phone = ruler = null;
  if (!view) {
    rule.hidden = true; ['role', 'tabindex', 'aria-label', 'aria-orientation', 'aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext'].forEach((a) => host.removeAttribute(a));
    host.innerHTML = how === 'wait' ? WAIT('Loading the days') : how === 'failed' ? AGAIN('The days did not load') : ''; return;
  }
  const days = calendar(view), many = days.length > 3;
  rule.hidden = !many || !wide.matches; rule.dataset.s = view.s.subject; rule.style.setProperty('--days', days.length);
  if (!many) {
    host.removeAttribute('role'); host.removeAttribute('tabindex');
    const a = days[0].k, z = days[days.length - 1].k;
    host.innerHTML = `<p style="width:100%;text-align:center;font-weight:600">${a === z ? day.long(a) : `${a.slice(0, 7) === z.slice(0, 7) ? day.num(a) : day.long(a)} to ${day.long(z)}`}</p>`;
    return;
  }
  const go = (k) => view.seek(k);
  if (wide.matches) ruler = scrubber(rule, days, { vertical: true, reverse: view.order === 'new', seek: go });
  else phone = scrubber(host, days, { vertical: false, seek: go });
  markDay(view.days[0].k);
}
export function markDay(k) { phone?.set(k); ruler?.set(k); }
