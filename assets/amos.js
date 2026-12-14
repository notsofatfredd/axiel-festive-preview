const root = document.querySelector('[data-piece="amos"]');

if (root) {
  const rows = {};
  root.querySelectorAll('[data-row]').forEach((el) => {
    rows[el.dataset.row] = el;
  });

  const btn = root.querySelector('[data-measure]');
  const count = root.querySelector('[data-count]');
  const atGap = root.querySelector('[data-at-gap]');
  const timeOut = root.querySelector('[data-time]');
  const live = root.querySelector('[data-live]');

  const TAB_SELECTOR = 'a[href], button:not([disabled]), input:not([type="hidden"]), textarea, select';
  const REGIONS = ['header', 'nav', 'main', 'footer'];

  function setRow(key, text, ok) {
    const row = rows[key];
    if (!row) return;
    row.querySelector('[data-value]').textContent = text;

    const status = row.querySelector('[data-status]');
    status.replaceChildren();
    if (ok === false) {
      const mark = document.createElement('span');
      mark.className = 'amos-mark';
      mark.setAttribute('aria-hidden', 'true');
      status.append(mark);
    }
    if (typeof ok === 'boolean') {
      status.append(ok ? 'as expected' : 'check this');
    }
  }

  function clock() {
    const d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  // The footer's own count is the one true number (it waits for the late files and counts the frames); this reads it,
  // so the two never disagree. Until the footer has written, the browser's early count stands in.
  const foot = document.getElementById('weight');
  function footerReading() {
    const m = foot && /(\d[\d,]*)\s*kB.*?([\d.]+)\s*s/.exec(foot.textContent || '');
    return m ? { kb: m[1].replace(/,/g, ''), s: m[2] } : null;
  }
  function syncFooter() {
    const f = footerReading();
    if (!f) return;
    setRow('weight', f.kb + ' kB');
    setRow('ready', f.s + ' s');
  }
  if (foot && typeof MutationObserver === 'function') {
    new MutationObserver(syncFooter).observe(foot, { childList: true, characterData: true, subtree: true });
  }

  function measure() {
    let taken = 0;
    const hasTiming = typeof performance.getEntriesByType === 'function';
    const nav = hasTiming ? performance.getEntriesByType('navigation')[0] : undefined;
    const res = hasTiming ? performance.getEntriesByType('resource') : [];

    if (nav) {
      let bytes = nav.transferSize || 0;
      res.forEach((e) => { bytes += e.transferSize || 0; });
      if (!bytes) {
        bytes = nav.encodedBodySize || 0;
        res.forEach((e) => { bytes += e.encodedBodySize || 0; });
      }
      setRow('weight', Math.round(bytes / 1024) + ' kB');

      const ready = nav.loadEventStart || nav.domContentLoadedEventEnd || 0;
      setRow('ready', (ready / 1000).toFixed(1) + ' s');

      setRow('files', String(res.length + 1));
      syncFooter();

      const origin = location.origin;
      let outside = 0;
      res.forEach((e) => {
        try {
          if (new URL(e.name).origin !== origin) outside += 1;
        } catch (err) {
          outside += 1;
        }
      });
      setRow('outside', String(outside), outside === 0);
      taken += 4;
    }

    const alt = document.querySelectorAll('img:not([alt])').length;
    setRow('alt', String(alt), alt === 0);
    taken += 1;

    const regions = REGIONS.filter((sel) => document.querySelector(sel)).length;
    setRow('regions', regions + ' of 4', regions === 4);
    taken += 1;

    const h1 = document.querySelectorAll('h1').length;
    setRow('h1', String(h1), h1 === 1);
    taken += 1;

    const tabs = Array.from(document.querySelectorAll(TAB_SELECTOR))
      .filter((el) => el.getClientRects().length > 0).length;
    setRow('tab', String(tabs));
    taken += 1;

    return taken;
  }

  function report(taken, stamp) {
    count.textContent = String(taken);
    atGap.textContent = ' at ';
    timeOut.textContent = stamp;
  }

  btn.addEventListener('click', () => {
    const taken = measure();
    const stamp = clock();
    report(taken, stamp);
    live.textContent = 'Measured again at ' + stamp + '.';
  });

  // The open sheet rises only as far as the top of the findings list, so its rule never crosses the text above it.
  const sheet = root.querySelector('.amos-sheet');
  function fitSheet() {
    if (!sheet) return;
    sheet.style.maxHeight = '';
    if (root.dataset.open !== 'true') return;
    const board = root.closest('.board');
    const list = board && board.querySelector('.piece-list');
    if (!board || !list) return;
    const room = root.offsetTop - list.offsetTop;
    if (room > 60) sheet.style.maxHeight = room + 'px';
  }
  window.addEventListener('resize', fitSheet);

  // The other readings open upward over the findings, and close again.
  const more = root.querySelector('[data-more]');
  if (more) {
    more.addEventListener('click', () => {
      const open = root.dataset.open !== 'true';
      root.dataset.open = open ? 'true' : 'false';
      more.setAttribute('aria-expanded', open ? 'true' : 'false');
      fitSheet();
    });
    root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && root.dataset.open === 'true') {
        root.dataset.open = 'false';
        more.setAttribute('aria-expanded', 'false');
        more.focus({ preventScroll: true });
      }
    });
  }

  function start() {
    requestAnimationFrame(() => {
      report(measure(), clock());
    });
  }

  if (document.readyState === 'complete') {
    start();
  } else {
    window.addEventListener('load', start, { once: true });
  }
}
