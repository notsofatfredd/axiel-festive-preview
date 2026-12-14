/* Wire on the rack: while the footer switch is on, the rack draws its own construction in the same rust hairline and
   10 px mono as the rest of Wire. At rest and while turning it is a plan view from above (the six faces, the front one
   marked) with the numbers read from the live object. With a face open it measures that face the way Wire measures other
   pages. Nothing here moves by itself; with Wire off nothing is drawn. */
(function () {
  var binder = document.querySelector('[data-binder]');
  var btn = document.querySelector('.foot .wire');
  if (!binder || !btn || typeof binder.rackLive !== 'function') return;

  var KEY = 'axiel-wire';
  var BASE = 0.55;
  var stage = binder.querySelector('.leaves');
  var leaves = Array.prototype.slice.call(binder.querySelectorAll('[data-leaf]'));
  var hubFrame = binder.querySelector('[data-hub-frame]');
  var TEXT_SEL = 'h1,h2,h3,h4,p,li,label,legend,button,dt,dd';
  var restOv = null, openOv = null, planParts = null, turnText = null, timer = 0, raf = 0;

  function isOn() {
    if (btn.getAttribute('aria-pressed') === 'true') return true;
    try { return sessionStorage.getItem(KEY) === '1' && btn.getAttribute('aria-pressed') !== 'false'; } catch (err) { return false; }
  }
  function isFull() { return binder.classList.contains('is-full') && !binder.classList.contains('is-grow'); }

  function fresh(fixed) {
    var ov = document.createElement('div');
    ov.className = 'xray' + (fixed ? ' rack-fixed' : '');
    ov.setAttribute('aria-hidden', 'true');
    document.body.appendChild(ov);
    return ov;
  }
  function show(ov, fade) {
    if (!fade) { ov.classList.add('on'); return; }
    ov.getBoundingClientRect();
    window.requestAnimationFrame(function () { ov.classList.add('on'); });
  }
  function drop(ov) {
    if (!ov) return;
    ov.classList.remove('on');
    window.setTimeout(function () { if (ov.parentNode) ov.parentNode.removeChild(ov); }, 200);
  }

  function pen(ov, org) {
    function rel(r) { return { l: r.left - org.left, t: r.top - org.top, r: r.right - org.left, b: r.bottom - org.top }; }
    function line(x, y, w, h, op, rot) {
      var e = document.createElement('div');
      e.className = 'xl';
      e.style.left = x + 'px';
      e.style.top = y + 'px';
      e.style.width = w + 'px';
      e.style.height = h + 'px';
      if (op < 1) e.style.opacity = String(op);
      if (rot) e.style.transform = rot;
      ov.appendChild(e);
      return e;
    }
    function write(s, bg) {
      var e = document.createElement('div');
      e.className = 'xt' + (bg ? ' xb' : '');
      e.textContent = s;
      if (bg && bg !== true) e.style.background = bg;
      ov.appendChild(e);
      return e;
    }
    function put(e, x, y) { e.style.left = Math.round(x) + 'px'; e.style.top = Math.round(y) + 'px'; }
    return { rel: rel, line: line, write: write, put: put };
  }

  /* ----- The rack at rest and turning: a plan view from above, and the numbers ----- */
  function thick() {
    try {
      var m = new DOMMatrix(getComputedStyle(leaves[0], '::before').transform);
      var t = Math.abs(m.m43);
      if (t > 0) return Math.round(t * 10) / 10;
    } catch (err) { /* ignore */ }
    return 0;
  }

  function buildRest() {
    var live = binder.rackLive();
    var ov = fresh(false);
    var org = ov.getBoundingClientRect();
    var d = pen(ov, org);
    var sr = d.rel(stage.getBoundingClientRect());
    var ur = null;
    leaves.forEach(function (l) {
      if (getComputedStyle(l).visibility === 'hidden') return;
      var r = d.rel(l.getBoundingClientRect());
      ur = ur ? { l: Math.min(ur.l, r.l), r: Math.max(ur.r, r.r), t: Math.min(ur.t, r.t), b: Math.max(ur.b, r.b) } : r;
    });
    if (!ur) { ov.remove(); return null; }
    var persp = parseFloat(getComputedStyle(stage).perspective) || 0;
    var rows = [
      'face ' + Math.round(live.width) + ' x ' + Math.round(live.height),
      'thick ' + thick(),
      'depth ' + Math.round(live.radius),
      'persp ' + Math.round(persp),
      'turn 0.0°'
    ];
    var h1 = document.querySelector('h1');
    var hr = h1 ? d.rel(h1.getBoundingClientRect()) : null;
    var side = !!hr && window.innerWidth >= 900 && sr.t - hr.b < 80;
    var size, cx, cy, tx, ty, cols;
    if (side) {
      /* Beside the page title, on the right, clear of the rack. */
      size = 100; cx = sr.r - 60; cy = Math.max(hr.t + 56, sr.t - 76);
      tx = cx - 60 - 150; ty = cy - 32; cols = 1;
    } else {
      size = 44; cx = sr.l + 36 + 22; cy = ur.b + 6 + 24;
      tx = cx + 36; ty = ur.b + 6; cols = 2;
    }
    var k = size / (2 * live.width);
    var apo = live.radius * k;
    var segs = [];
    for (var i = 0; i < live.n * 2; i++) {
      var e = d.line(0, 0, live.width * k, 1, BASE, null);
      e.style.marginLeft = (-live.width * k / 2) + 'px';
      segs.push(e);
    }
    /* The way the visitor looks: a short tick below the nearest face. */
    d.line(Math.round(cx), Math.round(cy + apo + 5), 1, 8, BASE + 0.15, null);
    var turn = null;
    rows.forEach(function (s, i) {
      var e = d.write(s);
      var col = cols === 2 ? i % 2 : 0;
      var row = cols === 2 ? Math.floor(i / 2) : i;
      d.put(e, tx + col * 132, ty + row * 13);
      if (i === rows.length - 1) turn = e;
    });
    planParts = { segs: segs, cx: cx, cy: cy, k: k, live: live };
    turnText = turn;
    spin();
    return ov;
  }

  function spin() {
    if (!planParts) return;
    var live = binder.rackLive();
    var p = planParts;
    for (var i = 0; i < p.segs.length; i++) {
      /* The boards sit where the rack puts them; the sides between them are the ones nothing hangs on. */
      var bi = i % live.n;
      var rel = (bi - live.pos) - live.n * Math.round((bi - live.pos) / live.n);
      var th = rel * live.step + (i >= live.n ? 180 : 0);
      var rad = th * Math.PI / 180;
      var x = p.cx + live.radius * p.k * Math.sin(rad);
      var y = p.cy + live.radius * p.k * Math.cos(rad);
      var e = p.segs[i];
      var board = i < live.n;
      var front = board && Math.abs(rel) < 0.5;
      var w = live.width * p.k;
      e.style.left = x + 'px';
      e.style.top = (y - (front ? 1 : 0.5)) + 'px';
      e.style.height = front ? '2px' : '1px';
      e.style.width = w + 'px';
      e.style.marginLeft = (-w / 2) + 'px';
      e.style.transform = 'rotate(' + (-th).toFixed(2) + 'deg)';
      e.style.opacity = front ? '1' : board ? '0.8' : '0.35';
    }
    if (turnText) {
      var a = (((live.pos * live.step) % 360) + 360) % 360;
      turnText.textContent = 'turn ' + a.toFixed(1) + '°';
    }
  }

  /* ----- A face open: its margins and type sizes, drawn over it ----- */
  function visible(el) {
    var cs = getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden';
  }

  function collect(doc, off, clip, blocked, texts, scope) {
    var win = doc.defaultView;
    var walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT, null);
    var range = doc.createRange();
    function inside(r) { return r.right > clip.l && r.left < clip.r && r.bottom > clip.t && r.top < clip.b; }
    for (var n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.nodeValue.trim()) continue;
      var pe = n.parentElement;
      if (scope && (!pe || !scope.contains(pe))) continue;
      if (!pe || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(pe.tagName) || !visible(pe) || pe.closest('[inert],[hidden],[aria-hidden="true"]') && !pe.closest('.board')) continue;
      range.selectNodeContents(n);
      var rects = range.getClientRects();
      for (var i = 0; i < rects.length; i++) {
        var r = rects[i];
        if (r.width < 0.5 || r.height < 0.5) continue;
        var q = { left: r.left + off.x, right: r.right + off.x, top: r.top + off.y, bottom: r.bottom + off.y };
        if (inside(q)) blocked.push(q);
      }
    }
    var ctl = doc.querySelectorAll('img,input,textarea,select,button,.hit');
    for (var c = 0; c < ctl.length; c++) {
      var el = ctl[c];
      if (el.classList.contains('hit') || !visible(el) || (scope && !scope.contains(el))) continue;
      var b = el.getBoundingClientRect();
      var qb = { left: b.left + off.x, right: b.right + off.x, top: b.top + off.y, bottom: b.bottom + off.y };
      if (qb.right - qb.left > 1300 || qb.bottom - qb.top > 700) continue;
      if (inside(qb)) blocked.push(qb);
    }
    var els = doc.querySelectorAll(TEXT_SEL);
    for (var j = 0; j < els.length; j++) {
      var t = els[j];
      if (scope && !scope.contains(t)) continue;
      if (!visible(t) || !t.textContent.trim() || t.closest('[hidden],[aria-hidden="true"]') && !t.closest('.board')) continue;
      var lr = [];
      var rg = doc.createRange();
      rg.selectNodeContents(t);
      var all = rg.getClientRects();
      for (var m = 0; m < all.length; m++) {
        var a = all[m];
        if (a.width < 2 || a.height < 4) continue;
        var cand = { l: a.left + off.x, r: a.right + off.x, t: a.top + off.y, b: a.bottom + off.y };
        if (!inside({ left: cand.l, right: cand.r, top: cand.t, bottom: cand.b })) continue;
        var last = lr[lr.length - 1];
        if (last && Math.abs(last.t - cand.t) < 4) { last.l = Math.min(last.l, cand.l); last.r = Math.max(last.r, cand.r); }
        else lr.push(cand);
      }
      if (lr.length) texts.push({ el: t, lines: lr, cs: win.getComputedStyle(t) });
    }
  }

  function buildOpen() {
    var live = binder.rackLive();
    var p = leaves[((live.front % leaves.length) + leaves.length) % leaves.length];
    var board = p && p.querySelector('.board');
    if (!board) return null;
    var ov = fresh(true);
    var org = ov.getBoundingClientRect();
    var d = pen(ov, org);
    var br = board.getBoundingClientRect();
    var clip = { l: br.left, r: br.right, t: br.top, b: br.bottom };
    var blocked = [];
    var texts = [];
    collect(document, { x: 0, y: 0 }, clip, blocked, texts, board);
    var narrow = br.width < 600;
    var bg = getComputedStyle(board).backgroundColor;
    var isHub = !!(p.classList.contains('leaf-hub') && hubFrame);
    if (isHub) {
      try {
        var fr = hubFrame.getBoundingClientRect();
        var fd = hubFrame.contentDocument;
        if (fd && fd.body) {
          var fclip = { l: Math.max(clip.l, fr.left), r: Math.min(clip.r, fr.right), t: Math.max(clip.t, fr.top), b: Math.min(clip.b, fr.bottom) };
          /* The frame's own page replaces the frame as a whole: drop anything the outer page found inside it. */
          collect(fd, { x: fr.left, y: fr.top }, fclip, blocked, texts, null);
          bg = fd.defaultView.getComputedStyle(fd.body).backgroundColor;
        }
      } catch (err) { /* ignore */ }
    }
    var bar = binder.querySelector('.binder-bar');
    if (bar && !bar.hidden) {
      var bb = bar.getBoundingClientRect();
      blocked.push({ left: bb.left, right: bb.right, top: bb.top, bottom: bb.bottom });
    }
    function hits(r, pad) {
      return blocked.some(function (q) { return r.l < q.right + pad && r.r > q.left - pad && r.t < q.bottom + pad && r.b > q.top - pad; });
    }
    function box(l, t, r, b) { return { l: l, t: t, r: r, b: b }; }

    /* Margins: the board's edge to the nearest content, left and right, along a free row. */
    var minL = Infinity, maxR = -Infinity, minT = Infinity;
    texts.forEach(function (t) {
      t.lines.forEach(function (ln) { minL = Math.min(minL, ln.l); maxR = Math.max(maxR, ln.r); minT = Math.min(minT, ln.t); });
    });
    if (isFinite(minL)) {
      var y = Math.round(br.top + Math.max(10, Math.min(24, (minT - br.top) / 2)));
      var gl = Math.round(minL - br.left);
      if (gl > 28 && !hits(box(br.left, y - 1, minL, y + 1), 0)) {
        d.line(Math.round(br.left), y, gl, 1, BASE + 0.1, null);
        d.line(Math.round(br.left), y - 4, 1, 9, BASE + 0.15, null);
        d.line(Math.round(minL), y - 4, 1, 9, BASE + 0.15, null);
        var lb = d.write(String(gl), bg);
        d.put(lb, br.left + gl / 2 - lb.offsetWidth / 2, y - 6);
      }
      var gr = Math.round(br.right - maxR);
      if (gr > 28 && !hits(box(maxR, y - 1, br.right, y + 1), 0)) {
        d.line(Math.round(maxR), y, gr, 1, BASE + 0.1, null);
        d.line(Math.round(maxR), y - 4, 1, 9, BASE + 0.15, null);
        d.line(Math.round(br.right) - 1, y - 4, 1, 9, BASE + 0.15, null);
        var rb = d.write(String(gr), bg);
        d.put(rb, maxR + gr / 2 - rb.offsetWidth / 2, y - 6);
      }
    }

    /* Type sizes: one callout for each distinct size, in a free spot beside its text. */
    var seen = {};
    var made = 0;
    var cap = isHub ? 0 : narrow ? 3 : 9;
    var placed = [];
    texts.sort(function (a, b) { return parseFloat(b.cs.fontSize) - parseFloat(a.cs.fontSize); });
    for (var i = 0; i < texts.length && made < cap; i++) {
      var t = texts[i];
      var size = Math.round(parseFloat(t.cs.fontSize));
      var lh = t.cs.lineHeight === 'normal' ? Math.round(size * 1.2) : Math.round(parseFloat(t.cs.lineHeight));
      var fam = t.cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
      var key = fam + size + '/' + lh;
      if (seen[key]) continue;
      var label = d.write(fam + ' ' + size + '/' + lh);
      var w = label.offsetWidth;
      var ln0 = t.lines[0], lnN = t.lines[t.lines.length - 1];
      var spots = [];
      [ln0, lnN].forEach(function (ln) {
        var yc = (ln.t + ln.b) / 2;
        spots.push({ conn: true, x: ln.r + 8, y: yc, box: box(ln.r + 4, yc - 9, ln.r + 8 + 22 + w + 4, yc + 9) });
      });
      spots.push({ conn: false, x: ln0.l, y: ln0.t - 10, box: box(ln0.l - 2, ln0.t - 16, ln0.l + w + 2, ln0.t - 2) });
      spots.push({ conn: false, x: lnN.l, y: lnN.b + 10, box: box(lnN.l - 2, lnN.b + 4, lnN.l + w + 2, lnN.b + 18) });
      var done = false;
      for (var s = 0; s < spots.length && !done; s++) {
        var sp = spots[s];
        if (sp.box.l < br.left + 6 || sp.box.r > br.right - 6 || sp.box.t < br.top + 4 || sp.box.b > br.bottom - 4) continue;
        if (hits(sp.box, 2)) continue;
        if (placed.some(function (q) { return sp.box.l < q.r && sp.box.r > q.l && sp.box.t < q.b && sp.box.b > q.t; })) continue;
        if (sp.conn) {
          d.line(Math.round(sp.x), Math.round(sp.y), 16, 1, BASE + 0.1, null);
          d.put(label, sp.x + 22, Math.round(sp.y) - 6);
        } else {
          d.put(label, sp.x, sp.y - 6);
        }
        placed.push(sp.box);
        done = true;
      }
      if (done) { seen[key] = true; made++; } else label.remove();
    }
    if (isHub && bar && !bar.hidden) {
      /* The hub scrolls inside its own frame, so its type sizes are listed in the bar, where nothing moves under them. */
      var nx = bar.querySelector('[data-turn=next]');
      var bk = bar.querySelector('[data-back]');
      var bb2 = bar.getBoundingClientRect();
      var x0 = (nx ? nx.getBoundingClientRect().right : bb2.left) + 28;
      var x1 = (bk ? bk.getBoundingClientRect().left : bb2.right) - 16;
      var seen2 = {};
      var parts = [];
      texts.sort(function (a, b) { return parseFloat(b.cs.fontSize) - parseFloat(a.cs.fontSize); });
      texts.forEach(function (t) {
        var sz = Math.round(parseFloat(t.cs.fontSize));
        var l2 = t.cs.lineHeight === 'normal' ? Math.round(sz * 1.2) : Math.round(parseFloat(t.cs.lineHeight));
        var f2 = t.cs.fontFamily.split(',')[0].replace(/["']/g, '').replace(/^Hub /, '').trim();
        var k2 = f2 + sz + '/' + l2;
        if (!seen2[k2]) { seen2[k2] = true; parts.push(f2 + ' ' + sz + '/' + l2); }
      });
      var line = '';
      var lab = d.write('');
      for (var q = 0; q < parts.length; q++) {
        var tryLine = line ? line + '   ' + parts[q] : parts[q];
        lab.textContent = tryLine;
        if (lab.offsetWidth > x1 - x0) { lab.textContent = line; break; }
        line = tryLine;
      }
      if (line) { lab.textContent = line; d.put(lab, x0, bb2.top + bb2.height / 2 - 6); } else lab.remove();
    }
    return ov;
  }

  /* ----- Keeping the drawing in step with Wire and with the rack ----- */
  function clear() {
    if (restOv) { drop(restOv); restOv = null; planParts = null; turnText = null; }
    if (openOv) { drop(openOv); openOv = null; }
  }
  function draw(fade) {
    clear();
    if (!isOn()) return;
    if (isFull()) {
      openOv = buildOpen();
      if (openOv) show(openOv, fade);
    } else if (!binder.classList.contains('is-open')) {
      restOv = buildRest();
      if (restOv) show(restOv, fade);
    }
  }
  function later(ms) {
    window.clearTimeout(timer);
    timer = window.setTimeout(function () { draw(false); }, ms);
  }

  btn.addEventListener('click', function () { window.setTimeout(function () { draw(true); }, 0); });
  new MutationObserver(function () { draw(true); }).observe(btn, { attributes: true, attributeFilter: ['aria-pressed'] });
  new MutationObserver(function () {
    if (openOv) { drop(openOv); openOv = null; }
    if (restOv && binder.classList.contains('is-open')) { drop(restOv); restOv = null; planParts = null; turnText = null; }
    if (isFull() || !binder.classList.contains('is-open')) later(60);
  }).observe(binder, { attributes: true, attributeFilter: ['class'] });
  binder.addEventListener('rack-render', function () {
    if (!restOv || raf) return;
    raf = window.requestAnimationFrame(function () { raf = 0; spin(); });
  });
  window.addEventListener('resize', function () { if (isOn()) later(220); });
  /* Wire may already be on when the page loads: wait for the page to settle, as Wire does. */
  function first() { if (isOn() && !restOv) draw(false); }
  if (document.readyState === 'complete') window.setTimeout(first, 400);
  else window.addEventListener('load', function () { window.setTimeout(first, 400); }, { once: true });
})();
