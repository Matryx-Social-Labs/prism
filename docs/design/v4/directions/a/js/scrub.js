import { day, count, node, esc, lux, GLASS } from './util.js';

/* A story's days as a control. days: [{k, on, n, wide, head}] oldest first, empty days included. A day that is not `on` has reports but no pane of its own. */
export function scrubber(host, days, { vertical, reverse, seek }) {
  const order = reverse ? [...days].reverse() : days, max = Math.max(...days.map((d) => d.n));
  const bars = node(`<div class="bars">${order.map((d) => `<i class="${d.n ? `l${lux(d.wide)}` : 'none'}" style="--v:${d.n ? (0.12 + 0.88 * Math.sqrt(d.n / max)).toFixed(3) : 0}"></i>`).join('')}</div>`);
  const needle = node('<div class="needle"></div>'), loupe = node('<div class="loupe glass" aria-hidden="true"></div>');
  /* A short story has room for the number of each day beside its bar. */
  const dates = vertical && order.length <= 14, mark = (d, i) => `<span class="mon${dates && i && d.k.slice(8) !== '01' ? ' num' : ''}" style="top:calc(18px + (100% - 36px)*${((i + 0.5) / order.length).toFixed(4)})">${dates ? `${day.num(d.k)}${i && d.k.slice(8) !== '01' ? '' : ` ${day.month(d.k)}`}` : day.month(d.k)}</span>`;
  const months = dates ? order.map((d, i) => [d, i]) : vertical ? order.map((d, i) => [d, i]).filter(([d, i]) => i === 0 || d.k.slice(5, 7) !== order[i - 1].k.slice(5, 7)).filter(([, i], j, a) => j === 0 || i - a[j - 1][1] > order.length / 22) : [];
  host.replaceChildren(bars, needle, loupe, ...months.map(([d, i]) => node(mark(d, i))));
  host.tabIndex = 0; host.classList.toggle('dates', dates);
  Object.entries({ role: 'slider', 'aria-label': 'Move through the story by day', 'aria-orientation': vertical ? 'vertical' : 'horizontal', 'aria-valuemin': 0, 'aria-valuemax': order.length - 1 }).forEach(([k, v]) => host.setAttribute(k, v));
  let now = -1, dragging = false;

  const place = (i) => {
    const b = bars.getBoundingClientRect(), h = host.getBoundingClientRect(), f = (i + 0.5) / order.length;
    return vertical ? b.top - h.top + f * b.height : b.left - h.left + f * b.width;
  };
  const words = (d) => (d.n ? `${count(d.n, 'report')}, up to ${count(d.wide, 'outlet')}` : 'No reports');
  const paint = (i, live) => {
    const d = order[i];
    host.style.setProperty(vertical ? '--ly' : '--lx', place(i) + 'px');
    loupe.className = `loupe glass ${d.n ? GLASS[lux(d.wide)] : 'none'}`;
    loupe.innerHTML = `<b>${day.long(d.k)}</b><span>${words(d)}</span>${vertical && d.head ? `<em>${esc(d.head)}</em>` : ''}`;
    if (live) {
      host.style.setProperty('--f', ((i + 0.5) / order.length).toFixed(4));   // a fraction, so the needle stays in place while the dock changes size
      if (now !== i) { bars.children[now]?.classList.remove('now'); bars.children[i].classList.add('now'); now = i; }
      host.setAttribute('aria-valuenow', i); host.setAttribute('aria-valuetext', `${day.long(d.k)}, ${words(d)}`);
    }
  };
  const pick = (e) => {
    const b = bars.getBoundingClientRect(), f = vertical ? (e.clientY - b.top) / b.height : (e.clientX - b.left) / b.width;
    return Math.max(0, Math.min(order.length - 1, Math.floor(f * order.length)));
  };
  const nearest = (i) => { for (let k = 0; k < order.length; k++) { if (order[i + k]?.on) return i + k; if (order[i - k]?.on) return i - k; } return i; };
  const go = (i) => { paint(i, true); seek(order[nearest(i)].k); };

  host.onpointerdown = (e) => { dragging = true; host.setPointerCapture(e.pointerId); host.classList.add('scrubbing'); go(pick(e)); };
  host.onpointermove = (e) => {
    const i = pick(e);
    if (dragging) { if (i !== now) go(i); } else if (vertical && e.pointerType === 'mouse') { host.classList.add('scrubbing'); paint(i, false); }
  };
  const stop = () => { dragging = false; if (!vertical || !host.matches(':hover')) host.classList.remove('scrubbing'); };
  host.onpointerup = stop; host.onpointercancel = stop;
  host.onpointerleave = () => { if (!dragging) host.classList.remove('scrubbing'); };
  host.onkeydown = (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, PageDown: 7, PageUp: -7, Home: -1e4, End: 1e4 }[e.key];
    if (!step) return;
    e.preventDefault();
    let i = Math.max(0, Math.min(order.length - 1, now + step));
    if (Math.abs(step) === 1) while (order[i] && !order[i].on && i > 0 && i < order.length - 1) i += step;
    go(i);
  };
  const at = new Map(order.map((d, i) => [d.k, i]));
  return { set(k) { const i = at.get(k); if (!dragging && i !== undefined && i !== now) paint(i, true); }, destroy() { host.replaceChildren(); } };
}
