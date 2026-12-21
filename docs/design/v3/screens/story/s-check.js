// Serve docs/design/v3 on localhost. In gstack browse open /screens/story/ then
// browse eval docs/design/v3/screens/story/s-check.js. Success returns an empty failures array.
(async () => {
  const failures = [], rows = [];
  const check = (ok, reason) => { if (!ok) failures.push(reason); };
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;inset:0;border:none';
  document.body.append(frame);
  const view = frame.contentWindow;
  const one = selector => view.document.querySelector(selector);
  const all = selector => [...view.document.querySelectorAll(selector)];
  const rect = el => el.getBoundingClientRect();
  const paint = () => new Promise(resolve => view.requestAnimationFrame(() => view.requestAnimationFrame(resolve)));
  const stories = ['long', 'short', 'one', 'quiet'];
  const size = (w, h) => { frame.width = w; frame.height = h; };
  async function load(w, h, query) {
    size(w, h);
    await new Promise(resolve => {
      frame.onload = resolve;
      frame.src = 'comps/s.html?strip=0&' + query;
    });
    await view.document.fonts.ready;
    await paint();
  }
  function checkFit(label) {
    check(view.document.documentElement.scrollWidth <= view.innerWidth, label + ' horizontal scroll');
    check(all('[aria-controls]').every(el => view.document.getElementById(el.getAttribute('aria-controls'))), label + ' broken controls');
    check(all('.ln-open').every(el => el.href && new URL(el.href).searchParams.get('at') === el.closest('.ln-e').dataset.id), label + ' permalink');
    for (const el of all('button, a[href], summary')) {
      if (!el.getClientRects().length || !el.checkVisibility()) continue;
      const name = label + ' ' + (el.id || el.className);
      check(el.offsetHeight >= 44 && el.offsetWidth >= 44, name + ' target');
      check(el.scrollWidth <= el.clientWidth + 1, name + ' overflow');
    }
    for (const el of all('.c-dest:not([hidden]) > span, .c-lk > span')) {
      if (!el.offsetWidth) continue;
      const slot = rect(el.parentElement);
      check(rect(el).left >= slot.left && rect(el).right <= slot.right, label + ' collision ' + el.innerText);
    }
  }
  async function firstScreens() {
    for (const story of stories) {
      for (const theme of ['dark', 'light']) {
        await load(390, 844, 'story=' + story + '&theme=' + theme);
        for (const [w, h] of [[390, 844], [390, 664], [320, 568], [1024, 768], [1440, 900]]) {
          size(w, h);
          await paint();
          const label = theme + ' ' + story + ' ' + w + 'x' + h;
          const bottom = rect(one('#line .rp')).bottom;
          const limit = w < 1024 ? rect(one('#band')).top : h;
          rows.push([label, bottom, limit]);
          if (h === 844 || w >= 1024) check(bottom <= limit - (h === 844 ? 12 : 0), label + ' first report');
          if (w === 320) check(bottom < limit + h && rect(one('#follow')).bottom < limit, label + ' first swipe');
          check(!one('#pane .rp, #pane .pn-h'), label + ' pane at rest');
          check(!!one('.ln-jump') === (story === 'long'), label + ' jump threshold');
          checkFit(label);
          check(one('#bar .c-seat.on, #bar[data-compact]'), label + ' missing lens marker');
          check(all('.ln-e').every(e => e.querySelector('.ln-c') || story === 'one'), label + ' missing counts');
        }
        const count = view.STORIES.stories[story].counts.outlets;
        one('.who-all')?.click();
        check(all('.who-r').length === (count === 1 ? 0 : count), story + ' mastheads');
      }
    }
  }
  async function expansion() {
    await load(390, 844, 'story=long');
    const { D } = view.PRISM_S;
    const ten = D.findIndex(d => d.reports.length === 10);
    const big = D.findIndex(d => d.reports.length === 27);
    for (const w of [390, 1440]) {
      size(w, w === 390 ? 844 : 900);
      await paint();
      check(D[big].quotes.length === 18, 'expected 18 quotes');
      for (const i of [ten, big]) {
        view.PRISM_S.jumpTo(i);
        await paint();
        const entry = '#e-' + D[i].id;
        const button = entry + ' .ln-more';
        one(button).scrollIntoView({ block: 'center' });
        if (i === big && w === 390) {
          for (const j of [i - 1, i + 1]) check(rect(one('#e-' + D[j].id)).height <= 290, 'one-report neighbour ' + j);
        }
        const top = rect(one(button)).top;
        one(button).click();
        await paint();
        const region = w === 390 ? entry : '#pane';
        check(Math.abs(rect(one(button)).top - top) < 1, w + ' opener moved');
        check(all(region + ' .rp').length === D[i].reports.length, w + ' report count');
        const quotes = all(region + ' .set-q > *');
        check(quotes.length === D[i].quotes.length && D[i].quotes.every((q, j) =>
          quotes[j].textContent.includes(q.quote) && quotes[j].textContent.includes(q.speaker)), w + ' quote text and speaker');
      }
      if (w === 1440) {
        one('.pn-back').click();
        check(view.document.activeElement === one('.ln-more[data-id="' + D[big].id + '"]'), 'pane returns focus');
      }
    }
  }
  const active = () => view.document.activeElement;
  const click = el => { el.focus(); el.click(); };
  const visible = el => el && el.offsetHeight && rect(el).top >= 0 && rect(el).bottom <= view.innerHeight;
  // The prototype simulates a 700 ms round trip. Wait through it even if a dialog has been replaced.
  const saved = async () => { await new Promise(resolve => setTimeout(resolve, 780)); await paint(); };
  const failNext = () => one('[data-k="fail"]').click();

  async function filteredSets(w) {
    const big = view.STORIES.stories.long.developments.find(d => d.reports.length === 27);
    await load(w, 844, 'motion=reduce&lang=hi&at=' + big.id);
    const region = w === 390 ? '.is-open' : '#pane';
    const checkBig = path => {
      const reports = all(region + ' .rp a'), quotes = all(region + ' .set-q > *');
      check(reports.length === 27 && reports[0]?.lang === 'hi' && quotes.length === 18,
        w + ' ' + path + ' showed ' + reports.length + '/27 reports, ' + quotes.length + '/18 quotes');
    };
    checkBig('shared link');
    check(active() === view.document.body, w + ' shared link took focus');
    if (w === 390) {
      click(one('.is-open .ln-more'));
      check(all('#e-' + big.id + ' .rp a').every(a => a.lang === 'hi'), 'other languages at rest');
      click(one('#e-' + big.id + ' .ln-more'));
      check(active() === one('.is-open .ln-more'), 'reopened set lost focus');
      checkBig('reopen');
    } else {
      click(one('.pn-step-b'));
      check(one('#pane .rp') && active() === one('#pane-h'), 'pane step lost reports or focus');
      click(one('[data-step="' + big.id + '"]'));
      checkBig('pane return');
      const pane = one('#pane');
      pane.scrollTop = 2900;
      click(one('#older'));
      await saved();
      check(pane.scrollTop === 2900 && one('.is-chosen')?.dataset.id === big.id, 'older reset report pane');
    }
    one('[data-k="lang"] [data-v="ur"]').click();
    check(all(region + ' .rp').length === 27, w + ' changing language emptied open set');
    await load(w, 844, 'story=short&lang=ur&motion=reduce');
    check(!one('.rp'), w + ' Urdu showed unchosen reports at rest');
    click(one('[data-go="began"]'));
    await paint();
    check(one(region + ' .rp') && one(region + ' .set-q') && active() === all('.ln-open')[1], w + ' empty Began or lost focus');
    if (w >= 1024) {
      click(one('.pn-step-b'));
      check(one('#pane .rp') && active() === one('#pane-h'), 'pane step lost the only report outside Urdu');
    }
  }

  async function datePaging(w) {
    await load(w, 844, 'motion=reduce');
    click(one('.ln-jump'));
    await paint();
    const chooseDate = label => click(all('dialog[open] .jp-n').find(n => n.textContent.includes(label)).closest('button'));
    chooseDate('November');
    await paint();
    chooseDate('30 November');
    await paint();
    await paint();
    const jump = one('.ln-where')?.textContent, id = one('.ln-e').id;
    check(jump?.includes('30 November') && active() === one('.ln-open') && visible(active()), w + ' date focus');
    failNext();
    click(one('#newer'));
    await saved();
    const error = all('[role="alert"]').find(e => e.textContent.includes('Newer'));
    check(visible(error) && active() === one('#newer'), w + ' newer error or focus off screen');
    const top = rect(one('.ln-e')).top;
    click(one('#newer'));
    await saved();
    check(one('.ln-where')?.textContent === jump && one('.ln-e').id !== id, w + ' jump date changed after prepend');
    check(active() === one('#' + id + ' .ln-open') && Math.abs(rect(one('#' + id)).top - top) < 1,
      w + ' prepend lost place or focus');
    check(!all('[role="alert"]').some(e => e.textContent.includes('Newer')), w + ' stale newer error');
    click(one('.ln-jump'));
    await paint();
    check(one('dialog[open] [aria-current="date"]')?.textContent.includes('November'), w + ' jump month changed');
    chooseDate('November');
    await paint();
    check(active().textContent.includes('30 November'), w + ' jump day changed');
    click(one('dialog[open] .ic'));
    await paint();
    click(one('[data-go="latest"]'));
    check(!one('.ln-where') && active() === one('#h-line'), w + ' latest did not reset jump');
  }

  async function alertSaves(w) {
    await load(w, 844, 'motion=reduce&read=' + view.STORIES.stories.long.developments[2].id);
    const toggle = () => one('dialog[open] [role="switch"]');
    const open = async () => { click(one('#follow')); await paint(); };
    await open();
    check(active() === toggle() && visible(toggle()), w + ' Following did not focus alerts');
    if (w >= 600) {
      const tab = shiftKey => active().dispatchEvent(new view.KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true }));
      tab(true);
      check(active() === one('#follow') && one('dialog[open]'), 'Shift+Tab missed Following');
      tab(false);
      check(active() === toggle(), 'Tab missed switch');
    }
    for (const fail of [true, false]) {
      if (fail) failNext();
      click(toggle());
      click(one('dialog[open] .ic'));
      await paint();
      check(active() === one('#follow'), w + ' Following close lost focus');
      await open();
      check(toggle().matches('[aria-checked="true"][aria-busy="true"][aria-disabled="true"]'), w + ' pending alert lost');
      await saved();
      const error = one('dialog[open] [role="alert"]');
      check(!toggle().hasAttribute('aria-busy') && toggle().getAttribute('aria-checked') === String(!fail),
        w + ' reopened switch stale after ' + (fail ? 'failure' : 'save'));
      check(fail ? visible(error) && error.textContent.includes('Try again') : !error.textContent, w + ' alert feedback');
      check(active() === toggle(), w + ' saving lost switch focus');
    }
    click(one('dialog[open] .c-btn'));
    await saved();
    check(one('#follow').dataset.st === 'off' && active() === one('#follow'), w + ' unfollow');
    click(one('#follow'));
    await saved();
    await open();
    check(toggle().getAttribute('aria-checked') === 'true', w + ' re-follow lost alerts');
    failNext();
    click(toggle());
    click(one('dialog[open] .ic'));
    await saved();
    check(visible(one('#follow-e')) && one('#follow-e').textContent.includes('Try again'), w + ' failed save while closed');
    await open();
    check(toggle().matches('[aria-checked="true"]') && visible(one('dialog[open] #al-e')), w + ' failed opt-out lost choice');
    click(toggle());
    await saved();
    click(one('dialog[open] .ic'));
    await paint();
    await open();
    check(toggle().matches('[aria-checked="false"]') && !one('#al-e').textContent, w + ' opt-out did not persist');
  }

  async function compactFeedback() {
    await load(320, 568, 'motion=reduce');
    view.document.documentElement.style.fontSize = '200%';
    await paint();
    click(one('#menu'));
    await paint();
    const following = all('dialog[open] .c-opt').find(el => el.textContent === 'Following');
    check(following?.matches('button'), 'Following in Menu links to settings');
    if (following?.matches('button')) {
      click(following);
      await paint();
      check(active() === one('#menu') && visible(one('#toastEl.in')) &&
        /Following.*prototype/.test(one('#toastEl').textContent), 'Menu feedback or return focus');
    } else { click(one('dialog[open] .ic')); await paint(); }
    failNext();
    click(one('.c-lk1'));
    await paint();
    active().dispatchEvent(new view.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await saved();
    check(visible(one('dialog[open] [role="alert"]')) &&
      active().matches('[data-lens="reader"][aria-checked="true"]'), 'compact lens rollback or feedback');
  }

  async function shellFeedback(w) {
    await load(w, 844, 'motion=reduce');
    failNext();
    click(one('[data-l="cyber"]'));
    await saved();
    const error = all('[role="alert"]').find(e => e.textContent.includes('lens'));
    check(visible(error) && one('[data-l="reader"][aria-checked="true"]'), w + ' lens failure not visible or not restored');
    const following = one('[data-d="following"]');
    check(!following.href, w + ' Following points to ' + following.getAttribute('href'));
    if (!following.href) click(following);
    await paint();
    check(active() === following && one('[data-d="stories"][aria-current="page"]') &&
      all('[role="status"]').some(el => visible(el) && /Following.*prototype/.test(el.textContent)), w + ' Following feedback');
    const toast = one('#toastEl');
    if (error && toast.offsetHeight) check(rect(toast).bottom <= rect(error).top || rect(error).bottom <= rect(toast).top,
      w + ' Following covers lens error');
    const share = rect(one('#share'));
    check(view.document.elementFromPoint(share.x + share.width / 2, share.y + share.height / 2)?.closest('#share'), w + ' lens error blocks Share');
    click(one('[data-l="cyber"]'));
    await saved();
    check(!error?.textContent && one('#lens-line').textContent.includes('Cyber'), w + ' lens retry');
  }
  try {
    for (const story of stories) check(document.querySelector('a[href="comps/s.html' + (story === 'long' ? '' : '?story=' + story) + '"]'), 'gallery ' + story);
    await firstScreens();
    await load(320, 568, 'story=one&theme=light&glass=solid');
    view.document.documentElement.style.fontSize = '200%';
    await paint();
    checkFit('320 twice');
    check(one('.c-lk1')?.offsetWidth && one('#menu')?.offsetWidth, 'compact lens and menu');
    check(view.getComputedStyle(one('#band')).position !== 'fixed' || rect(one('#band')).height <= 128, 'oversize band');
    one('#tc').open = true;
    one('#g-read button:nth-child(2)').click();
    one('#tc').open = false;
    one('#follow').click();
    await paint();
    check(one('.c-lip').scrollHeight <= one('.c-lip').clientHeight, 'Following title clipped');
    check(one('#al-d').parentElement.offsetWidth >= 210, 'alert rule squeezed');
    await load(844, 390, 'story=one&theme=light&glass=solid');
    view.document.documentElement.style.fontSize = '200%';
    await paint();
    checkFit('landscape twice');
    check(view.getComputedStyle(one('#band')).position !== 'fixed', 'landscape band');
    await expansion();
    await load(390, 844, 'story=long&lang=ur');
    check(rect(one('.ln-t .mono')).right > 340 && rect(one('.ln-e .node')).left > 350, 'RTL date and node');
    check(one('.rp a[lang="ur"][dir="rtl"]'), 'Urdu report');
    await load(390, 844, 'story=long&motion=reduce');
    const [first, next] = all('.ln-more');
    first.click();
    next.scrollIntoView({ block: 'center' });
    const y = rect(next).top;
    next.click();
    await paint();
    const active = one('.is-open .ln-more');
    check(all('.is-open').length === 1 && Math.abs(rect(active).top - y) < 1, 'second opener moves');
    size(1024, 768);
    await paint();
    await paint();
    check(one('.is-chosen')?.dataset.id === next.dataset.id && view.document.activeElement !== view.document.body, 'switch loses selection or focus');
    check(rect(one('.c-mast')).bottom === 64 && rect(one('#pane')).top >= 64, 'sticky shell');
    one('.pn-back').click();
    one('.ln-jump').scrollIntoView({ block: 'center' });
    one('.ln-jump').click();
    await paint();
    const pop = rect(one('dialog[open]'));
    check(pop.top >= 64 && pop.bottom <= 768, 'panel hidden beyond viewport');

    await load(1024, 768, 'story=long&lang=hi');
    one('.ln-more').click();
    check(view.getComputedStyle(one('.is-chosen .ln-t .mono')).color === view.getComputedStyle(one('.ln-sub')).color, 'selected timestamp contrast');
    check(one('#pane .rp'), 'other language takes one press');
    one('[data-go="line"]').click();
    check(rect(one('#h-line')).top >= rect(one('.c-mast')).bottom, 'mast covers heading');
    await load(390, 664, 'story=short&theme=light&glass=solid');
    const id = one('.ln-e').dataset.id;
    const headline = one('.ln-open');
    check(!headline.hasAttribute('aria-controls') && new URL(headline.href).searchParams.get('strip') === '0', 'single report permalink');
    headline.click();
    await paint();
    const marker = one('.ln-t .ln-lab');
    check(new URL(view.location.href).searchParams.get('at') === id && marker?.innerText === 'Linked development' &&
      rect(marker).top >= 0 && rect(marker).bottom <= rect(one('#band')).top, 'single report link has no visible destination');
    all('.ln-open')[1].click();
    await paint();
    check(one('.is-open .set-q'), 'second short headline opens its quote');
    await load(1024, 768, 'story=short');
    one('.ln-open').click();
    check(one('.is-chosen')?.dataset.id === id && one('#pane .rp'), 'single report in pane');
    await load(390, 844, 'story=short&at=' + view.STORIES.stories.short.developments[1].id);
    check(one('.ln-where') && !one('button:focus, a:focus'), 'arrival in first page announced without focus');
    await compactFeedback();
    for (const w of [390, 1440]) {
      await filteredSets(w);
      await datePaging(w);
      await alertSaves(w);
      await shellFeedback(w);
    }
  } finally { frame.remove(); }
  return JSON.stringify({ failures: [...new Set(failures)], rows });
})()
