import { $, $$, SUBJECTS, KINDS, GLASS, icon, kind, litFrom, wide, LOGO } from './util.js';
import { followLight } from './motion.js';

/* The specimen of the grave colours. Its words describe the part they stand on. It holds no story, no outlet and no count of anything. */
const PHOTO = { src: 'https://media.telanganatoday.com/wp-content/uploads/2026/09/SC-3.jpg', by: 'Telangana Today', page: 'https://telanganatoday.com/sc-split-verdict-on-law-replacing-cji-from-cec-appointment-panel',
  soft: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAFCAIAAAD38zoCAAAAiElEQVR42gF9AIL/AFx6q2WCsnSMu2+MtoCdxoujw4KWtnmPsQBoiLtrjcFlh7l2kbuQlaaNo8R3ja58lLgAa2tycnyShJGwd4CIh2xbd4iYe4acfn+JAEJCMU9KOXxtXDw/KVJLOEVGL4NyXEdEMQBzeiR2gSR+jSx0hSJ2iCR5iih/jilyfh5EEDgV//HIzAAAAABJRU5ErkJggg==' };
const root = document.documentElement, main = $('#spec');
const LEVELS = { lit: ['Lit', '10 outlets or more'], half: ['Half lit', '3 to 9 outlets'], unlit: ['Clear', '1 or 2 outlets'] };
const HOURS = [['6 am', 6], ['Noon', 12], ['6 pm', 18], ['Midnight', 0]];
const hour = (h) => litFrom(Date.UTC(2026, 0, 1, h) - 198e5);   // an hour of the clock in India; the date is never shown
const sun = (h) => `<div class="wash" aria-hidden="true"><i class="sun" style="${hour(h)}"></i></div>`;
const stands = (h) => `--sx:${8 + (h / 24) * 84}%;--sy:${(82 - Math.sin((h / 24) * Math.PI) * 66).toFixed(0)}%`;
const img = '<img src="' + PHOTO.src + '" style="object-position:57% 35%" alt="" referrerpolicy="no-referrer" decoding="async">';

/* ---- the parts, in the product's own markup ---- */
const words = `<h2>A headline stands here</h2>`, newest = `<p class="last">${kind('event')}<time>Hour of the newest report</time></p>`;
const frontPane = (s) => (wide.matches
  ? `<a class="tile touch glass std over" DATA href="#${s}" style="--w:1;--rows:1;--soft:url(${PHOTO.soft});--at:57% 35%"><span class="pic"><i></i>${img}</span><span class="subject pill lit">${SUBJECTS[s]}</span><span class="by glass">Photo: ${PHOTO.by}</span><i class="soft" data-g="lit"></i>
      <div class="slab glass lit">${words}${newest}<div class="foot"><p class="fig"><b>10</b><span>outlets</span><span>or more</span></p></div></div></a>`
  : `<a class="pane touch glass wide lux3" DATA href="#${s}">${img}<div class="slab glass lit">${words}<p class="facts"><span><b>10</b> outlets or more</span></p>${newest}</div></a>`);
const swatch = (g) => `<div class="sw glass ${g}">${LEVELS[g][0]}<span>${LEVELS[g][1]}</span></div>`;
const rep = (s) => `<ol class="reps"><li class="rep touch"><a href="#${s}"><span class="words"><span class="who">The outlet’s name <time>its hour</time></span><span class="own">The outlet’s own headline stands here</span></span></a><a class="out" href="#${s}" aria-label="Where the way out to the publisher stands">${icon.out}</a></li></ol>`;
const dev = (s, g) => `<article class="dev glass ${g}${g === 'unlit' ? ' now' : ' big'}" style="${hour({ lit: 9, half: 15, unlit: 20 }[g])}"><header>${kind({ lit: 'event', half: 'response', unlit: 'people' }[g])}<h3>${LEVELS[g][0]} glass, a development</h3><p class="facts"><span>${LEVELS[g][1]}</span></p></header>${rep(s)}</article>`;
const date = (g, i) => `<header class="date glass chrome"><b data-lux="${Object.keys(GLASS).find((k) => GLASS[k] === g)}">${i}</b><span>January</span><em>${LEVELS[g][0]}</em></header>`;
const hero = (s) => `<div class="hero"><div class="slab glass lit"><p class="subject">${SUBJECTS[s]}<span>Who wrote the headline</span></p><h1>A story’s headline stands here</h1><p class="facts"><span><b>10</b> outlets or more</span></p>
    <div class="acts"><div class="seg" role="group" aria-label="Order"><i></i><button aria-pressed="true">Latest first</button><button aria-pressed="false">From the start</button></div><button class="pill follow desk" aria-pressed="false">${icon.follow}<span>Follow</span></button></div></div></div>`;
const chips = `<div class="chips langs" role="group" aria-label="Kind of development"><button class="pill touch glass" aria-pressed="true">All kinds</button>${['event', 'response'].map((k) => `<button class="pill touch glass" aria-pressed="false">${KINDS[k][1]}${KINDS[k][0]}</button>`).join('')}</div>`;
const hours = `<div class="hours">${HOURS.map(([t, h]) => `<div class="hour story" DATA style="${stands(h)}">${sun(h)}<div class="dev glass unlit" style="${hour(h)}">${t}</div></div>`).join('')}</div>`;
const report = (s) => `<aside class="report rests" DATA style="${hour(9)}" aria-label="The reading surface of a report"><header><div><p class="outlet">The outlet’s name</p><p class="when">Its day, hour and language</p></div><button class="x touch glass" aria-label="Where a report is closed">${icon.x}</button></header>
    <div class="scroll"><h2 class="own">The outlet’s own headline stands here</h2><p class="place">${kind('event')}<span>Its place among the reports</span></p>
    <figure class="quote glass"><blockquote>A person’s own words stand here, as the report prints them.</blockquote><p><b>The speaker’s name</b>, and their role</p></figure></div>
    <div class="leave chrome glass"><button class="pill step touch" aria-label="Previous report">${icon.back}</button><a class="pill lit go touch glass" href="#${s}">Read at the outlet ${icon.out}</a></div></aside>`;

/* On a phone the two of a pair stand one above the other, so a tall room is cut into short ones and both still fit one screen. */
const rooms = (s) => {
  const devs = Object.keys(LEVELS).map((g, i) => [g, i + 1]), day = (all) => `<div class="day">${date(all[0][0], all[0][1])}<div class="devs">${all.map(([g]) => dev(s, g)).join('')}</div></div>`;
  const bars = `<div class="rule glass chrome"><p>Days on the ruler, in the same order</p><div class="bars" aria-hidden="true">${['l3', 'l2', 'l1'].map((l) => `<i class="${l}" style="--v:1"></i>`.repeat(5)).join('')}</div></div>`;
  const dates = `<div class="dates">${devs.map(([g, i]) => date(g, i)).join('')}${bars}</div>`;
  return [['A pane of the front page, and the three strengths of glass', 12, `<div class="front">${frontPane(s)}<div class="three">${devs.map(([g]) => swatch(g)).join('')}</div></div>`],
    ...(wide.matches ? [['Developments in a story', 18, day(devs)], ['The story’s opening, its controls and dates, and the light at four hours', 9, `<div class="parts"><div>${hero(s)}${chips}</div>${dates}${hours}</div>`]]
      : [...devs.map((d) => [`A development, ${LEVELS[d[0]][0].toLowerCase()}`, 18, `<div class="devs">${dev(s, d[0])}</div>`]), ['The story’s opening', 9, hero(s)], ['Controls and dates', 9, chips + dates], ['The light at four hours', null, hours]]),
    ['An open report', 6, `<figure>${img}</figure>${report(s)}`]];
};
const room = (s, grave, [what, h, html]) => { const data = `data-s="${s}"${grave ? ' data-grave' : ''}`; return `<div><p class="cap"><b>${grave ? 'Grave' : 'Normal'}</b> · ${what}</p><section class="room story" ${data} style="${stands(h ?? 0)}" aria-label="${SUBJECTS[s]}, ${grave ? 'grave' : 'normal'}: ${what}">${h == null ? '' : sun(h)}${html.replaceAll('DATA', data)}</section></div>`; };

function lens(seg) { const b = $('[aria-pressed=true]', seg), i = $('i', seg); if (!b?.offsetWidth) return; i.style.width = `${b.offsetWidth - 8}px`; i.style.transform = `translateX(${b.offsetLeft + 4}px)`; }
const settings = () => $$('[data-set]').forEach((b) => b.setAttribute('aria-pressed', String(root.dataset[b.dataset.set] === b.dataset.v)));
function draw() {
  main.innerHTML = `<header class="intro">${LOGO.replace('#/', './')}<h1>Grave colours</h1><p>A specimen of the quieter colours for stories about deaths or war, beside the normal ones. No story is marked grave, here or anywhere else.</p>
      <p>The words on the glass name the part they stand on. The photograph is there only to test the glass. <a href="${PHOTO.page}" target="_blank" rel="noopener">Photo: ${PHOTO.by}</a></p>
      <nav class="jump" aria-label="Subjects">${Object.entries(SUBJECTS).map(([s, n]) => `<a href="#${s}">${n}</a>`).join('')}</nav></header>`
    + Object.entries(SUBJECTS).map(([s, n]) => `<section class="subj" id="${s}"><h2>${n}</h2>${rooms(s).map((r) => `<div class="pair">${room(s, false, r)}${room(s, true, r)}</div>`).join('')}</section>`).join('');
  settings(); $$('.seg').forEach(lens);
}
draw();
wide.addEventListener('change', draw);
document.fonts.ready.then(() => $$('.seg').forEach(lens));   // the words take their real width when the typeface arrives
followLight(document.body);
document.addEventListener('click', ({ target }) => {
  const b = target.closest('button'); if (!b) return;
  if (b.dataset.set) { root.dataset[b.dataset.set] = b.dataset.v; settings(); lens(b.parentNode); }
  else if (b.matches('.seg button,.langs .pill')) { $$('button', b.parentNode).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); if (b.closest('.seg')) lens(b.parentNode); }
  else if (b.matches('.follow')) { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); b.innerHTML = `${on ? icon.followed : icon.follow}<span>${on ? 'Following' : 'Follow'}</span>`; }
});
