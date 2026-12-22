import { $, $$, esc, web, icon, n, count, at, dayKey, day, lux, GLASS, SUBJECTS, LANGS, node, wide, say } from './util.js';
import { state, headline, loadStory } from './data.js';
import { fan } from './motion.js';
import { images } from './list.js';

/* Builds one story's layer. The hero needs only the index, so it is on screen at once; the reports follow. */
export function buildStory(s, { onDays, onDay }) {
  const g = GLASS[lux(s.outlets)], h = headline(s);
  const el = node(`<section class="story" data-s="${s.subject}" data-slug="${s.slug}" tabindex="-1" aria-label="${esc(h.text)}">${s.photo ? `<img class="cast" src="${web(s.photo[0])}" alt="" referrerpolicy="no-referrer">` : ''}<div class="wash"></div><div class="edge"></div><div class="body">
    <div class="hero">${s.photo ? `<figure><img src="${web(s.photo[0])}" alt="" referrerpolicy="no-referrer"><figcaption class="glass chrome"><a href="${web(s.photo[2])}" target="_blank" rel="noopener">Photo: ${esc(s.photo[1])}</a></figcaption></figure>` : ''}
      <div class="slab glass ${g}"><p class="subject">${SUBJECTS[s.subject]}<span>Headline by ${esc(h.by || 'Prism')}</span></p><h1 lang="${h.lang}">${esc(h.text)}</h1>
        <p class="facts">${n(s.reports, 'report')}${n(s.outlets, 'outlet')}${n(s.languages, 'language')}${n(s.days, 'day')}</p>
        <div class="acts"><div class="seg" role="group" aria-label="Order"><i></i><button data-order="new" aria-pressed="true">Latest first</button><button data-order="old" aria-pressed="false">From the start</button></div>
          <button class="pill follow desk" data-act="follow" aria-pressed="${state.followed.has(s.slug)}"></button></div></div></div>
    <div class="chips langs" role="group" aria-label="Language of the reports"></div>
    <div class="time" aria-busy="true"><div class="day"><div class="devs"><div class="dev"><div class="reps odd"><div class="rep glass" style="min-height:104px"></div></div></div></div></div></div></div></section>`);
  images(el);
  const view = { el, s, data: null, order: 'new', lang: s.langs[state.lang] && state.lang !== 'en' ? state.lang : null, days: [] };
  const time = $('.time', el);
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) fill(e.target); }), { root: el, rootMargin: '1100px 0px' });

  function group() {
    const m = new Map();
    for (const d of view.data.devs) {
      const r = view.lang ? d.r.map((x, i) => [x, i]).filter(([x]) => x[4] === view.lang) : d.r.map((x, i) => [x, i]);
      if (!r.length) continue;
      const k = dayKey(d.at); if (!m.has(k)) m.set(k, []);
      m.get(k).push({ d, r });
    }
    const days = [...m].map(([k, devs]) => ({ k, devs, n: devs.reduce((a, x) => a + x.r.length, 0) })).sort((a, b) => (a.k < b.k ? 1 : -1));
    if (view.order === 'old') { days.reverse(); days.forEach((x) => x.devs.reverse()); }
    return days;
  }
  function render(focusDay) {
    view.days = group(); io.disconnect();
    time.removeAttribute('aria-busy');
    time.innerHTML = view.days.map((x) => `<section class="day" data-d="${x.k}" style="min-height:${x.devs.length * (wide.matches ? 230 : 250) + 80}px" aria-label="${day.long(x.k)}"></section>`).join('')
      + `<p class="end">${view.order === 'new' ? `The first report here is from ${day.long(view.days[view.days.length - 1].k)}.` : `The latest report here is from ${day.long(view.days[view.days.length - 1].k)}.`} Prism writes the headline of each development; every report keeps its outlet’s own words.</p>`;
    view.sections = $$('.day', time);
    view.sections.slice(0, 2).forEach(fill);
    view.sections.forEach((x) => io.observe(x));
    const shown = view.days.reduce((a, x) => a + x.n, 0);
    langs(shown);
    onDays?.(view);
    if (focusDay) seek(focusDay);
  }
  function fill(sec) {
    if (sec.firstChild) return;
    const x = view.days[view.sections.indexOf(sec)];
    const l = x.n >= 10 ? 3 : x.n >= 3 ? 2 : 1;
    sec.innerHTML = `<header class="date glass chrome"><b data-lux="${l}">${day.num(x.k)}</b><span>${day.long(x.k).replace(/^\d+ /, '')}</span><em>${count(x.n, 'report')}</em></header>
      <div class="devs">${x.devs.map(({ d, r }) => dev(d, r, x.k)).join('')}</div>`;
    sec.style.minHeight = '';
    io.unobserve(sec);
  }
  function dev(d, r, k) {
    const outs = new Set(r.map(([x]) => x[0])).size, show = wide.matches ? 3 : 2, all = r.length <= show + 1 || view.openDevs?.has(d.id);
    const first = all ? r : r.slice(0, show), rest = r.length - first.length;
    return `<article class="dev" data-dev="${d.id}"><h3>${esc(d.t)}</h3>${r.length > 1 ? `<p class="meta">${count(r.length, 'report')} from ${count(outs, 'outlet')}</p>` : ''}
      <ol class="reps${(first.length + (rest > 0 ? 1 : 0)) % 2 ? ' odd' : ''}">${first.map((x) => rep(d, x, k, r.length)).join('')}${rest > 0 ? `<li><button class="more touch glass" data-more="${d.id}" style="--sheets:${Math.min(3, rest)}">${[1, 2, 3].slice(0, Math.min(3, rest)).map((q) => `<i style="--k:${q}"></i>`).join('')}<span>${count(rest, 'more report', 'more reports')}</span>${icon.down}</button></li>` : ''}</ol></article>`;
  }
  function rep(d, [x, i], k, total) {
    const [name] = view.data.outlets[x[0]] || [x[0]];
    return `<li class="rep touch glass" data-rep="${d.id}:${i}"><a href="#/s/${s.slug}/${d.id.slice(0, 8)}/${i}"><span class="who">${esc(name)} <time>${at(x[2], k)}</time>${i === 0 && total > 1 ? '<span class="n">first</span>' : ''}</span><span class="own" lang="${x[4]}">${esc(x[1])}</span></a>
      <a class="out" href="${web(x[3])}" target="_blank" rel="noopener" aria-label="Read at ${esc(name)}, opens the publisher’s site">${icon.out}</a></li>`;
  }
  function langs(shown) {
    const e = Object.entries(s.langs).sort((a, b) => b[1] - a[1]), box = $('.langs', el);
    if (e.length < 2) { box.remove(); return; }
    box.innerHTML = `<button class="pill touch glass" data-lang="" aria-pressed="${!view.lang}">All languages</button>${e.map(([k, c]) => `<button class="pill touch glass" data-lang="${k}" aria-pressed="${view.lang === k}" aria-label="${LANGS[k][1]}, ${count(c, 'report')}"><span lang="${k}">${LANGS[k][0]}</span> <small>${c}</small></button>`).join('')}`;
    if (view.touched) say(`${count(shown, 'report')} shown`);
  }
  function seek(k) {
    const i = view.days.findIndex((x) => x.k === k); if (i < 0) return;
    [i - 1, i, i + 1].forEach((j) => view.sections[j] && fill(view.sections[j]));
    const sec = view.sections[i];
    el.scrollTop += sec.getBoundingClientRect().top - (wide.matches ? 0 : -14);
  }
  view.seek = seek;
  view.setOrder = (o) => { view.order = o; $$('[data-order]', el).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.order === o))); segment(); const y = el.scrollTop; render(); el.scrollTop = Math.min(y, time.offsetTop); };
  view.setLang = (l) => { view.lang = l || null; view.touched = true; const y = el.scrollTop; render(); el.scrollTop = Math.min(y, time.offsetTop); };
  view.destroy = () => { io.disconnect(); el.remove(); };
  const segment = () => { const b = $(`[data-order="${view.order}"]`, el), i = $('.seg i', el); if (!b?.offsetWidth) return; i.style.width = b.offsetWidth - 8 + 'px'; i.style.transform = `translateX(${b.offsetLeft + 4}px)`; };
  view.segment = segment;
  view.followLabel = () => { const b = $('.follow', el), on = state.followed.has(s.slug); if (b) { b.setAttribute('aria-pressed', String(on)); b.innerHTML = `${on ? icon.followed : icon.follow}<span>${on ? 'Following' : 'Follow'}</span>`; } };
  view.followLabel();

  el.addEventListener('click', (e) => {
    const o = e.target.closest('[data-order]'), l = e.target.closest('[data-lang]'), m = e.target.closest('[data-more]');
    if (o) view.setOrder(o.dataset.order);
    if (l) view.setLang(l.dataset.lang);
    if (m) {
      const ol = m.closest('.reps'), id = m.dataset.more, sec = m.closest('.day'), x = view.days[view.sections.indexOf(sec)], { d, r } = x.devs.find((q) => q.d.id === id), had = ol.children.length - 1;
      (view.openDevs ??= new Set()).add(id);
      m.closest('li').remove();
      ol.classList.toggle('odd', r.length % 2 === 1);
      ol.insertAdjacentHTML('beforeend', r.slice(had).map((q) => rep(d, q, x.k, r.length)).join(''));
      const added = [...ol.children].slice(had);
      fan(added); $('a', added[0]).focus({ preventScroll: true, focusVisible: false });
    }
  });
  /* The busier the day being read, the brighter the room. */
  const sun = (k) => el.style.setProperty('--sun', el.scrollTop < innerHeight * 0.5 || k >= 10 ? 1 : k >= 3 ? 0.8 : 0.58);
  let raf = 0;
  el.addEventListener('scroll', () => {
    raf ||= requestAnimationFrame(() => {
      raf = 0; if (!view.sections) return;
      el.classList.toggle('past', el.scrollTop > time.offsetTop - 40);
      let lo = 0, hi = view.sections.length - 1; const line = innerHeight * 0.3;
      while (lo < hi) { const m = (lo + hi + 1) >> 1; if (view.sections[m].getBoundingClientRect().top <= line) lo = m; else hi = m - 1; }
      onDay?.(view.days[lo].k); sun(view.days[lo].n);
    });
  }, { passive: true });

  view.ready = loadStory(s.slug).then((d) => { view.data = d; render(); return view; }).catch(() => {
    time.removeAttribute('aria-busy');
    time.innerHTML = '<div class="empty glass"><h2>The reports did not load</h2><p>Check your connection, then try again.</p><button class="pill" data-act="retry">Try again</button></div>';
    throw new Error('story data');
  });
  return view;
}

/* Every day from the first to the last, so an empty week looks empty. */
export function calendar(view) {
  const has = new Map(view.days.map((x) => [x.k, x])), ks = [...has.keys()].sort(), out = [];
  for (let k = ks[0]; k <= ks[ks.length - 1]; k = day.next(k)) {
    const x = has.get(k);
    out.push({ k, n: x?.n || 0, head: x && x.devs.reduce((a, b) => (b.r.length > a.r.length ? b : a)).d.t });
  }
  return out;
}
