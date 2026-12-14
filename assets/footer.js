// Shows the weight and load time of the page the visitor is on, as measured by the browser.
//
// The number is printed only when the page has settled: loaded, fonts in, the corner scene decided (3D loaded or the still
// stays) and no new file arriving for a moment. It counts each file once (a file fetched twice, or by a frame as well as by
// the page, is one file) and counts what the file weighs as served, whether it came from the network or the cache, so the
// same page reads the same number on every load. If more files arrive later (the Systems page fetches its example hub when
// the visitor turns to it), the number is updated once they have settled, and only then.

const EXT = /\.(css|js|mjs|woff2?|png|jpe?g|webp|avif|gif|svg|ico|json|html?)$/i;

// Every file the page and its same-origin frames have fetched, once each, with the size they are served at.
function collect() {
  const nav = performance.getEntriesByType('navigation')[0];
  if (!nav) return null;
  // Size of a file as served. A revalidation (304) or cache hit can read zero encoded bytes, so fall back to its decoded body.
  const bodySize = (entry) => Number(entry.encodedBodySize) || Number(entry.decodedBodySize) || 0;
  const files = new Map();
  const add = (entry) => {
    let path;
    try { path = new URL(entry.name, location.href); } catch (err) { return; }
    if (path.origin !== location.origin) return;
    const key = path.pathname + path.search;
    const size = bodySize(entry);
    const had = files.get(key);
    if (had === undefined || size > had) files.set(key, size);
  };
  performance.getEntriesByType('resource').forEach(add);
  for (const frame of Array.from(document.querySelectorAll('iframe'))) {
    try {
      const w = frame.contentWindow;
      if (w && w.performance && w.location.href !== 'about:blank') w.performance.getEntriesByType('resource').forEach(add);
    } catch (err) { /* a frame we may not read is not counted */ }
  }
  return { nav, docBytes: bodySize(nav), files };
}

function readout() {
  const got = collect();
  if (!got) return null;
  const { nav, docBytes, files } = got;
  // Never print a number we cannot stand behind: the page document must read, and every file must have a size.
  if (!docBytes) return null;
  let bytes = docBytes;
  for (const size of files.values()) {
    if (!size) return null;
    bytes += size;
  }
  // On Home with the 3D scene running, its file must already be in the list, or the total is short.
  const root = document.documentElement;
  const sceneRunning = document.body && document.body.classList.contains('home') &&
    root.classList.contains('gl') && !root.classList.contains('no-gl');
  if (sceneRunning && !Array.from(files.keys()).some((k) => /home-scene\.min\.js/.test(k))) return null;
  const kb = Math.round(bytes / 1000);
  const loadMs = nav.loadEventStart > 0 ? nav.loadEventStart : nav.domContentLoadedEventEnd;
  if (!Number.isFinite(kb) || kb <= 0 || !Number.isFinite(loadMs) || loadMs <= 0) return null;
  return { kb, seconds: (loadMs / 1000).toFixed(1), count: files.size };
}

function fileCount() {
  const got = collect();
  return got ? got.files.size : 0;
}

// Resolves when the number of files has not changed for a while (the page is quiet).
function quiet(ms, fallbackMs) {
  return new Promise((resolve) => {
    let last = -1;
    let since = performance.now();
    const t0 = since;
    const tick = () => {
      const now = performance.now();
      const n = fileCount();
      if (n !== last) { last = n; since = now; }
      if (now - since >= ms || now - t0 >= fallbackMs) { resolve(); return; }
      setTimeout(tick, 100);
    };
    tick();
  });
}

// The corner's still picture is part of the page, but when the browser reuses it from memory on a reload it leaves no entry
// in the timing list. Ask for it from the cache (no network) so it is always in the count.
async function includeStill() {
  const corner = document.querySelector('.corner');
  if (!corner) return;
  const m = /url\(["']?([^"')]+)["']?\)/.exec(getComputedStyle(corner).backgroundImage || '');
  if (!m) return;
  let path;
  try { path = new URL(m[1], location.href); } catch (err) { return; }
  if (path.origin !== location.origin) return;
  const seen = performance.getEntriesByType('resource').some((e) => {
    try { return new URL(e.name, location.href).pathname === path.pathname; } catch (err) { return false; }
  });
  if (seen) return;
  try { await fetch(path.href, { cache: 'force-cache' }).then((r) => r.arrayBuffer()); } catch (err) { /* not counted */ }
}

function sceneSettled() {
  const root = document.documentElement;
  if (root.classList.contains('scene-settled')) return Promise.resolve();
  return new Promise((resolve) => {
    // The corner and Home both announce it. A page that has neither never will, so do not wait for ever.
    const done = () => { window.removeEventListener('scene-settled', done); resolve(); };
    window.addEventListener('scene-settled', done);
    setTimeout(done, 8000);
  });
}

let shown = '';
function write(slot) {
  const r = readout();
  if (!r) return false;
  const text = `This page: ${r.kb} kB, ready in ${r.seconds} s`;
  if (text !== shown) { shown = text; slot.textContent = text; }
  return true;
}

async function start() {
  const slot = document.getElementById('weight');
  if (!slot || typeof performance === 'undefined' || typeof performance.getEntriesByType !== 'function') return;
  try {
    if (document.fonts && document.fonts.ready) await document.fonts.ready.catch(() => {});
    await sceneSettled();
    await includeStill();
    await quiet(700, 6000);
    // The count can still be short for a moment (a file not yet in the timing list): try a few more times, then print nothing.
    for (let tries = 0; tries < 40 && !write(slot); tries++) await new Promise((r) => setTimeout(r, 100));
    if (!shown) return;

    // Later files (the Systems hub, fetched when the visitor turns to it): update once they have settled.
    let known = fileCount();
    let pending = false;
    const watch = async () => {
      if (pending) return;
      pending = true;
      await quiet(700, 6000);
      pending = false;
      const n = fileCount();
      if (n !== known) { known = n; write(slot); }
    };
    if (typeof PerformanceObserver === 'function') {
      try {
        const po = new PerformanceObserver((list) => {
          if (list.getEntries().some((e) => !/\.php(\?|$)/.test(e.name) && EXT.test(new URL(e.name, location.href).pathname))) watch();
        });
        po.observe({ type: 'resource', buffered: false });
      } catch (err) { /* no observer: the first number stands */ }
    }
    // Files the example hub frame loads are in the frame's own list, so also look when the hub says it is drawn.
    document.addEventListener('hub-ready', watch, true);
    const frame = document.querySelector('[data-hub-frame]');
    if (frame) frame.addEventListener('hub-ready', watch);
  } catch (err) {
    // Leave the readout as it is if anything in the timing API misbehaves.
  }
}

if (document.readyState === 'complete') start();
else window.addEventListener('load', start);
