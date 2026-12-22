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
const tools = document.createElement('div');
tools.className = 'tools glass chrome';
tools.innerHTML = `<button class="pill" data-tab="following" data-toggle></button><button class="pill" data-act="lang" aria-haspopup="menu"></button><button class="pill sq" data-act="look" aria-haspopup="menu" aria-label="Settings">${icon.settings}</button>`;
const rule = document.createElement('div');
rule.className = 'ruler glass chrome';
document.body.append(tools, rule);

export function paintTabs() {
  const i = Math.max(0, TABS.findIndex(([k]) => k === state.tab));
  $$('.tabs button', dock).forEach((b, j) => (i === j ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
  $('.drop', dock).style.transform = `translateX(${i * 100}%)`;
  const f = $('[data-toggle]', tools);
  f.innerHTML = `${icon.following}<span>Following${state.followed.size ? ` ${state.followed.size}` : ''}</span>`; f.setAttribute('aria-pressed', String(state.tab === 'following'));
}
export function paintLang(html) { $('[data-act=lang]', tools).innerHTML = html; }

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
    $('.mid', dock).classList.toggle('solo', report.d.r.length === 1); r.style.visibility = report.d.r.length === 1 ? 'hidden' : '';
    const last = report.i >= report.d.r.length - 1;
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
export function mountDays(view) {
  const days = calendar(view), many = days.length > 3, host = $('.scrub', dock);
  phone?.destroy(); ruler?.destroy(); phone = ruler = null;
  rule.hidden = !many || !wide.matches; rule.dataset.s = view.s.subject; rule.style.setProperty('--days', days.length);
  if (!many) {
    host.removeAttribute('role'); host.removeAttribute('tabindex');
    host.innerHTML = `<p style="width:100%;text-align:center;font-weight:600">${days.length === 1 ? day.long(days[0].k) : `${day.long(days[0].k)} to ${day.long(days[days.length - 1].k)}`}</p>`;
    return;
  }
  const go = (k) => view.seek(k);
  if (wide.matches) ruler = scrubber(rule, days, { vertical: true, reverse: view.order === 'new', seek: go });
  else phone = scrubber(host, days, { vertical: false, seek: go });
  markDay(view.days[0].k);
}
export function markDay(k) { phone?.set(k); ruler?.set(k); }
