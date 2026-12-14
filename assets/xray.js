/* Wire: lays the page's own measurements over the page. Every number is read from the page in front of the visitor. */
const KEY = 'axiel-wire';
const STEP = 6;
const TEXT_SEL = 'h1,h2,h3,h4,p,li,label,legend,button,dt,dd';
const BLOCK_ATOMIC = /^(H[1-6]|P|UL|OL|DL|SECTION|ARTICLE|FORM|TABLE|BUTTON|A|LABEL|FIELDSET|DETAILS|BLOCKQUOTE|CANVAS|PICTURE|IMG|ASIDE|NAV)$/;

let overlay = null;
let button = null;

function stored() {
  try { return sessionStorage.getItem(KEY) === '1'; } catch (err) { return false; }
}
function remember(on) {
  try {
    if (on) sessionStorage.setItem(KEY, '1');
    else sessionStorage.removeItem(KEY);
  } catch (err) { /* storage can be blocked; the switch still works for this page */ }
}

function shown(el) {
  const r = el.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) return false;
  const cs = getComputedStyle(el);
  return cs.visibility !== 'hidden' && cs.display !== 'none';
}

function build() {
  const main = document.querySelector('main');
  if (!main) return null;
  const ov = document.createElement('div');
  ov.className = 'xray';
  ov.setAttribute('aria-hidden', 'true');
  document.body.appendChild(ov);
  const org = ov.getBoundingClientRect();
  const W = org.width;
  const narrow = W < 600;

  const rel = (r) => ({ l: r.left - org.left, t: r.top - org.top, r: r.right - org.left, b: r.bottom - org.top });
  const box = (el) => rel(el.getBoundingClientRect());

  /* Things that must never be drawn over: every line of text, fields, buttons, pictures, the paper corner. */
  const blocked = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      if (!n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
      const p = n.parentElement;
      if (!p || p.closest('.xray,script,style,noscript,canvas')) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  const range = document.createRange();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) if (r.width > 0.5 && r.height > 0.5) blocked.push(rel(r));
  }
  for (const el of document.querySelectorAll('img,input,textarea,select,button,iframe,video,.corner')) {
    if (el.closest('.xray') || !shown(el)) continue;
    const b = box(el);
    if (b.r - b.l > 700 || b.b - b.t > 500) continue;
    blocked.push(b);
  }
  const hits = (r, pad) => blocked.some((q) => r.l < q.r + pad && r.r > q.l - pad && r.t < q.b + pad && r.b > q.t - pad);

  const mark = (cls, x, y, w, h, op) => {
    const e = document.createElement('div');
    e.className = 'xl ' + cls;
    e.style.left = x + 'px';
    e.style.top = y + 'px';
    e.style.width = w + 'px';
    e.style.height = h + 'px';
    if (op < 1) e.style.opacity = String(op);
    ov.appendChild(e);
  };
  const write = (s, cls) => {
    const e = document.createElement('div');
    e.className = 'xt ' + (cls || '');
    e.textContent = s;
    ov.appendChild(e);
    return e;
  };
  const putAt = (e, x, y) => {
    e.style.left = x + 'px';
    e.style.top = y + 'px';
  };
  const BASE = 0.42;
  /* A hairline in pieces, so it can thin out at its ends in even steps. */
  const pieces = (a, b, ramp, fadeA, fadeB) => {
    const out = [];
    const len = b - a;
    if (len <= 0) return out;
    const R = Math.min(ramp, len / 2);
    const at = (m) => Math.max(0.12, Math.min(fadeA ? (m - a) / R : 1, fadeB ? (b - m) / R : 1, 1));
    let s = a;
    const midStart = fadeA ? a + R : a;
    const midEnd = fadeB ? b - R : b;
    if (fadeA) for (; s < midStart - 0.5; s += STEP) out.push([s, Math.min(STEP, midStart - s), at(s + STEP / 2)]);
    if (midEnd > midStart) out.push([midStart, midEnd - midStart, 1]);
    if (fadeB) for (s = midEnd; s < b - 0.5; s += STEP) out.push([s, Math.min(STEP, b - s), at(s + STEP / 2)]);
    return out;
  };
  const vline = (x, y1, y2, ramp, fa, fb) => {
    for (const [s, l, o] of pieces(y1, y2, ramp, fa, fb)) mark('', x, s, 1, l, BASE * o);
  };
  const hline = (y, x1, x2, ramp, fa, fb) => {
    for (const [s, l, o] of pieces(x1, x2, ramp, fa, fb)) mark('', s, y, l, 1, BASE * o);
  };

  /* The page's content box and its text blocks. */
  const mcs = getComputedStyle(main);
  const mb = box(main);
  const contentL = mb.l + parseFloat(mcs.paddingLeft);
  const contentR = mb.r - parseFloat(mcs.paddingRight);
  const textEls = [...main.querySelectorAll(TEXT_SEL)].filter((e) => shown(e) && e.textContent.trim() && !e.closest('.xray,[aria-hidden="true"]'));
  const top = document.querySelector('.top');
  const headB = top ? box(top).b : 0;
  const foot = document.querySelector('.foot');
  const footT = foot ? box(foot).t : org.height;

  let contentT = Infinity;
  let contentB = 0;
  for (const e of textEls) {
    const b = box(e);
    contentT = Math.min(contentT, b.t);
    contentB = Math.max(contentB, b.b);
  }
  if (!isFinite(contentT)) contentT = mb.t;
  if (!contentB) contentB = mb.b;

  /* Type readings: one callout per distinct style, at the end of its first line, only where the space is free. */
  const lineBoxes = (el) => {
    range.selectNodeContents(el);
    const rs = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1).map(rel).sort((a, b) => a.t - b.t || a.l - b.l);
    const out = [];
    for (const r of rs) {
      const last = out[out.length - 1];
      if (last && Math.abs(r.t - last.t) < (r.b - r.t) * 0.5) {
        last.l = Math.min(last.l, r.l);
        last.r = Math.max(last.r, r.r);
        last.t = Math.min(last.t, r.t);
        last.b = Math.max(last.b, r.b);
      } else out.push({ ...r });
    }
    return out;
  };
  const seen = new Set();
  const callouts = [];
  const maxCallouts = narrow ? 3 : 12;
  for (const el of textEls) {
    if (callouts.length >= maxCallouts) break;
    if (el.closest('.foot,.top')) continue;
    const cs = getComputedStyle(el);
    const size = Math.round(parseFloat(cs.fontSize));
    const lh = cs.lineHeight === 'normal' ? Math.round(size * 1.2) : Math.round(parseFloat(cs.lineHeight));
    const fam = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
    const key = fam + size + '/' + lh;
    if (seen.has(key)) continue;
    const lines = lineBoxes(el);
    if (!lines.length) continue;
    const label = write(fam + ' ' + size + '/' + lh);
    const w = label.offsetWidth;
    let done = false;
    for (const ln of [lines[0], lines[lines.length - 1]]) {
      const yc = (ln.t + ln.b) / 2;
      const x0 = ln.r + 8;
      const total = 16 + 6 + w;
      const cand = { l: x0 - 4, r: x0 + total + 4, t: yc - 9, b: yc + 9 };
      if (cand.r > W - 14) continue;
      if (hits(cand, 2)) continue;
      mark('', x0, Math.round(yc), 16, 1, BASE + 0.1);
      putAt(label, x0 + 22, Math.round(yc) - 6);
      blocked.push(cand);
      callouts.push(key);
      done = true;
      break;
    }
    if (done) seen.add(key);
    else label.remove();
  }

  /* Spacing between the main blocks, measured between their contents, drawn as dimensions in the left margin. */
  const gutterL = contentL;
  const blocks = [];
  const gather = (parent, depth) => {
    for (const c of parent.children) {
      if (!shown(c) || c.classList.contains('xray')) continue;
      if (c.getAttribute('aria-hidden') === 'true') continue;
      const own = [...c.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim());
      if (!BLOCK_ATOMIC.test(c.tagName) && c.children.length && depth < 3 && !own) gather(c, depth + 1);
      else blocks.push(c);
    }
  };
  gather(main, 0);
  const content = (el) => {
    const inner = el.matches(TEXT_SEL) ? [el] : [...el.querySelectorAll(TEXT_SEL)].filter((e) => shown(e) && e.textContent.trim());
    if (!inner.length) return null;
    let r = null;
    for (const e of inner) {
      const b = box(e);
      r = r ? { l: Math.min(r.l, b.l), t: Math.min(r.t, b.t), r: Math.max(r.r, b.r), b: Math.max(r.b, b.b) } : b;
    }
    return r;
  };
  const rects = blocks.map(content).filter(Boolean).sort((a, b) => a.t - b.t);
  const gaps = [];
  if (gutterL >= 56) {
    for (let i = 1; i < rects.length; i++) {
      const b = rects[i];
      let a = null;
      for (let j = 0; j < i; j++) {
        const c = rects[j];
        const over = Math.min(c.r, b.r) - Math.max(c.l, b.l);
        if (c.b <= b.t + 0.5 && over > 0.2 * Math.min(c.r - c.l, b.r - b.l) && (!a || c.b > a.b)) a = c;
      }
      if (!a) continue;
      const gap = b.t - a.b;
      if (gap < 8) continue;
      if (Math.min(a.l, b.l) > contentL + 3) continue;
      gaps.push({ y1: a.b, y2: b.t, gap });
    }
  }
  const fmt = (n) => String(Math.round(n));
  let lastBottom = -1e9;
  for (const g of gaps) {
    const x = contentL - 18;
    const mid = (g.y1 + g.y2) / 2;
    const label = write(fmt(g.gap));
    const lw = label.offsetWidth;
    const lx = contentL - 34 - lw;
    if (lx < 8 || mid - 6 < lastBottom + 4) {
      label.remove();
      continue;
    }
    putAt(label, lx, Math.round(mid) - 6);
    lastBottom = mid + 6;
    mark('', x, Math.round(g.y1), 1, Math.max(1, Math.round(g.y2 - g.y1)), BASE + 0.1);
    for (const y of [g.y1, g.y2]) {
      mark('', contentL - 30, Math.round(y), 24, 1, BASE);
    }
  }

  /* The page's column lines: its content box, its grid tracks, and the edges that several blocks share. */
  const lines = new Map();
  const addLine = (x, weight) => {
    x = Math.round(x * 2) / 2;
    for (const k of lines.keys()) {
      if (Math.abs(k - x) < 1.2) {
        lines.set(k, lines.get(k) + weight);
        return;
      }
    }
    lines.set(x, weight);
  };
  addLine(contentL, 1000);
  if (!narrow) addLine(contentR, 1000);
  if (!narrow) {
    for (const e of textEls) {
      if (e.closest('.foot,.top')) continue;
      const b = box(e);
      addLine(b.l, 1);
      addLine(b.r, 1);
    }
    for (const g of main.querySelectorAll('*')) {
      const cs = getComputedStyle(g);
      if (cs.display !== 'grid' || !shown(g)) continue;
      const gb = box(g);
      if (gb.r - gb.l < 0.6 * (contentR - contentL)) continue;
      const tracks = cs.gridTemplateColumns.split(' ').map(parseFloat).filter((n) => n > 0);
      if (tracks.length < 2) continue;
      const gap = parseFloat(cs.columnGap) || 0;
      let x = gb.l + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth);
      for (const t of tracks) {
        addLine(x, 6);
        addLine(x + t, 6);
        x += t + gap;
      }
    }
  }
  const chosen = [...lines.entries()]
    .filter(([x, w]) => w >= 3 && x > 10 && x < W - 10)
    .sort((a, b) => b[1] - a[1])
    .slice(0, narrow ? 2 : 6)
    .map(([x]) => x)
    .sort((a, b) => a - b);

  const barY = Math.round(Math.max(headB + 24, contentT - 40));
  const lineT = barY + 6;
  const lineB = Math.min(contentB + 40, footT - 24);
  const RAMP = 56;
  for (const x of chosen) {
    const cuts = blocked
      .filter((q) => q.l - 8 <= x && q.r + 8 >= x && q.b > lineT - 8 && q.t < lineB + 8)
      .map((q) => [q.t - 6, q.b + 6])
      .sort((a, b) => a[0] - b[0]);
    const free = [];
    let at = lineT;
    for (const [s, e] of cuts) {
      if (s > at) free.push([at, s]);
      at = Math.max(at, e);
    }
    if (lineB > at) free.push([at, lineB]);
    const keep = free.filter(([s, e]) => e - s >= 24);
    keep.forEach(([s, e], i) => {
      const fa = s === lineT;
      const fb = e === lineB;
      const ramp = fa || fb ? RAMP : 18;
      vline(Math.round(x), Math.round(s), Math.round(e), ramp, true, true);
    });
  }

  /* The top bar: gutter, columns, gutter, measured between the column lines. */
  hline(barY, 14, W - 14, 40, true, true);
  const stops = [0, ...chosen, W];
  for (const x of chosen) mark('', Math.round(x), barY - 4, 1, 9, BASE + 0.15);
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    const label = write(fmt(b - a), 'xb');
    const lw = label.offsetWidth;
    if (b - a < lw + 10) {
      label.remove();
      continue;
    }
    putAt(label, Math.round((a + b) / 2 - lw / 2), barY - 6);
  }
  return ov;
}

function destroy(now) {
  if (!overlay) return;
  const old = overlay;
  overlay = null;
  old.classList.remove('on');
  if (now) old.remove();
  else setTimeout(() => old.remove(), 200);
}

function draw(fade) {
  destroy(true);
  overlay = build();
  if (!overlay) return;
  if (fade) {
    overlay.getBoundingClientRect();
    requestAnimationFrame(() => overlay && overlay.classList.add('on'));
  } else overlay.classList.add('on');
}

function setOn(on, fade) {
  remember(on);
  button.setAttribute('aria-pressed', on ? 'true' : 'false');
  if (on) draw(fade);
  else destroy(false);
}

function start() {
  button = document.querySelector('.foot .wire');
  if (!button) return;
  button.hidden = false;
  button.addEventListener('click', () => setOn(button.getAttribute('aria-pressed') !== 'true', true));
  let timer = 0;
  const again = () => {
    clearTimeout(timer);
    timer = setTimeout(() => { if (overlay) draw(false); }, 180);
  };
  window.addEventListener('resize', again);
  if (typeof ResizeObserver === 'function') {
    let first = true;
    new ResizeObserver(() => {
      if (first) { first = false; return; }
      again();
    }).observe(document.body);
  }
  if (stored()) {
    const go = () => requestAnimationFrame(() => setOn(true, false));
    const ready = () => (document.fonts && document.fonts.ready ? document.fonts.ready.then(go, go) : go());
    if (document.readyState === 'complete') ready();
    else window.addEventListener('load', ready, { once: true });
  }
}

start();
