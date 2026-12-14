(function () {
  var binder = document.querySelector('[data-binder]');
  if (!binder) return;

  // The rack: six faces 60 degrees apart, the three systems twice round. One real copy of each system; a face
  // moves to its next slot while it is edge-on, so what the visitor typed or marked travels with it.
  var leaves = Array.prototype.slice.call(binder.querySelectorAll('[data-leaf]'));
  var stage = binder.querySelector('.leaves');
  var rack = binder.querySelector('[data-rack]');
  var live = binder.querySelector('[data-binder-live]');
  var turns = binder.querySelector('[data-turns]');
  var marks = Array.prototype.slice.call(binder.querySelectorAll('.mark'));
  var N = leaves.length;
  var STEP = 60;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  var pos = 0;          // where the rack is, in faces (continuous)
  var goal = null;      // the face it is heading for while a turn runs, otherwise null
  var raf = 0;
  var front = -1;
  var BW = 660, R = 572;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function mod(a, n) { return ((a % n) + n) % n; }
  function wrap(x) { return x - N * Math.round(x / N); }

  // The example hub's files are fetched only when the visitor heads for that face: pointer or focus on a turn control,
  // a swipe, a key, or a turn already under way. Never on scroll. The turn waits (briefly) until the hub is drawn.
  var hubFrame = binder.querySelector('[data-hub-frame]');
  var hubAsked = false;
  document.addEventListener('devos:business', function (e) {
    window.__axielWho = ((e.detail && e.detail.name) || '').trim();
  });
  function warmHub() {
    if (!hubFrame || hubAsked) return;
    var css = hubFrame.getAttribute('data-src-css');
    var js = hubFrame.getAttribute('data-src-js');
    if (!css || !js) return;
    hubAsked = true;
    try { fetch(css, { credentials: 'same-origin' }).catch(function () {}); } catch (err) { /* ignore */ }
    import(js).catch(function () { hubAsked = false; });
  }
  function hubReady() { return !hubFrame || hubFrame.hasAttribute('data-ready'); }
  function isHub(i) { return !!leaves[i] && leaves[i].classList.contains('leaf-hub'); }
  var turnToken = 0;
  function whenReady(i, fn) {
    var token = ++turnToken;
    if (!isHub(i) || hubReady()) { fn(); return; }
    warmHub();
    var done = false;
    var fin = function () {
      if (done) return;
      done = true;
      hubFrame.removeEventListener('hub-ready', fin);
      if (token === turnToken) fn();
    };
    hubFrame.addEventListener('hub-ready', fin);
    window.setTimeout(fin, 2500);
  }

  // The example hub is a real page in a frame, dressed here as a lounge. At rest only its door shows: one warm-lit doorway
  // and the greeting. Opened, the same page is laid out for a full window: a large welcome, where the job stands as a ruled
  // row, then each part under a large title. Everything is flat tone and hairline; nothing here moves.
  var HUB_CSS = [
    'html.hubdoc{--warm:#E9C58E;--warm-line:rgba(233,197,142,.3);--door:#14110d}',
    'html.hubdoc.lounge{touch-action:pan-y}',
    /* At rest: a door left ajar. Flat tone only. One slab of warm light falls in from the right across the wall and the lit floor, and the
       hub's own three status lines stand at the entrance like the signage board, under the greeting. */
    '@R body{background:var(--paper);overflow:hidden}',
    '@R .side,@R .sheet,@R .topbar,@R .progress,@R .timeline,@R .sec,@R .site-footer,@R .hero-logo,@R .hero .mono,@R .hero p,@R .status-card p{display:none!important}',
    '@R .shell{display:block}',
    '@R .overview{--floor:clamp(46px,11vh,96px);position:relative;overflow:hidden;box-sizing:border-box;margin:22px;min-height:calc(100vh - 44px);border:1px solid var(--warm-line);background:var(--door);display:flex;flex-direction:column;justify-content:flex-end;padding:0 clamp(22px,6vw,56px) calc(var(--floor) + clamp(20px,4vh,40px))}',
    '@R .overview::after{content:"";position:absolute;left:0;right:0;bottom:0;height:var(--floor);background:#2a2015;border-top:1px solid rgba(233,197,142,.45);z-index:0}',
    '@R .overview::before{content:"";position:absolute;inset:0;background:rgba(233,197,142,.085);clip-path:polygon(60% 0,100% 0,100% 100%,6% 100%);z-index:1;pointer-events:none}',
    '@R .hero,@R .status{position:relative;z-index:2}',
    '@R .hero{background:none;min-height:0;margin:0;padding:0 0 clamp(22px,4vh,40px);display:block}',
    '@R .hero-inner{max-width:none;width:100%}',
    '@R .hero h1{font-size:clamp(34px,9.6vw,92px);font-weight:400;line-height:1;letter-spacing:-.03em;max-width:12ch;color:#F1E7D4}',
    '@R .status{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0;margin:0;max-width:none;border-top:1px solid var(--warm-line)}',
    '@R .status-card{background:none;border:0;border-radius:0;box-shadow:none;padding:16px 18px 0 0;margin:0}',
    '@R .status-card .mono{display:block;text-transform:none;letter-spacing:.01em;font-size:12px;color:var(--warm);opacity:.8}',
    '@R .status-card .mono::before{display:none}',
    '@R .status-card[data-attention="true"] .mono{opacity:1}',
    '@R .status-card h3{margin:8px 0 0;font-size:clamp(17px,1.9vw,26px);font-weight:400;line-height:1.15;color:#F1E7D4}',
    '@media (max-width:760px){',
    '@R .status{grid-template-columns:minmax(0,1fr)}',
    '@R .status-card{display:flex;justify-content:space-between;align-items:baseline;gap:14px;padding:12px 0;border-top:1px solid var(--warm-line)}',
    '@R .status-card:first-child{border-top:0}',
    '@R .status-card .mono{white-space:nowrap}',
    '@R .status-card h3{margin:0;text-align:right;font-size:16px;min-width:0}',
    '}',
    '@media (max-width:340px){',
    '@R .status-card{display:block}',
    '@R .status-card h3{text-align:left;margin-top:4px;font-size:17px}',
    '}',
    /* Opened: the same page for a full window. */
    'html.hubdoc[data-full] body{background:var(--paper)}',
    'html.hubdoc[data-full]{--side:232px}',
    '@F .hero-logo{display:none}',
    '@F .side{background:transparent;border-right:1px solid var(--warm-line);padding:40px 24px;gap:32px}',
    '@F .side-meta,@F .side-foot,@F .nav-group .mono{text-transform:none;letter-spacing:0;font-family:var(--sans);font-size:12px}',
    '@F .nav a{border-radius:0;padding:8px 0 8px 14px;border-left:1px solid transparent;font-size:15px}',
    '@F .nav a .n{display:none}',
    '@F .nav a:hover{background:none;color:var(--text)}',
    '@F .nav a[aria-current="true"]{background:none;color:var(--text);border-left-color:var(--warm)}',
    '@F .nav-group + .nav-group{border-top:0}',
    '@F .hero{background:transparent;min-height:60vh;display:flex;flex-direction:column;justify-content:flex-end;padding:clamp(40px,8vh,96px) clamp(28px,5vw,80px) clamp(36px,6vh,64px)}',
    '@F .hero-inner{max-width:none}',
    '@F .hero .mono{text-transform:none;letter-spacing:.02em;font-size:13px;color:var(--warm);margin-bottom:26px}',
    '@F .hero h1{font-size:clamp(48px,6.6vw,104px);font-weight:400;line-height:.98;letter-spacing:-.035em;max-width:15ch;color:var(--text)}',
    '@F .hero p:not(.mono){margin-top:28px;font-size:clamp(17px,1.5vw,21px);max-width:40ch;color:var(--text-soft)}',
    '@F .status{margin:0 clamp(28px,5vw,80px);max-width:none;gap:0;border-top:2px solid var(--warm)}',
    '@F .status-card{background:none;border:0;border-radius:0;box-shadow:none;padding:30px 28px 6px;border-left:1px solid var(--warm-line)}',
    '@F .status-card:first-child{padding-left:0;border-left:0}',
    '@F .status-card .mono{text-transform:none;letter-spacing:0;font-size:13px;color:var(--text-soft)}',
    '@F .status-card .mono::before{display:none}',
    '@F .status-card[data-attention="true"] .mono{color:var(--warm)}',
    '@F .status-card h3{font-size:clamp(24px,2.2vw,32px);font-weight:400;margin-top:14px}',
    '@F .status-card p{font-size:15px;max-width:30ch}',
    '@F .sec{padding-top:0}',
    '@F .band{background:none;border-radius:0;margin:clamp(64px,10vh,120px) clamp(28px,5vw,80px) 0;padding:28px 0 0;border-top:1px solid var(--warm-line);min-height:0;max-width:none;display:block}',
    '@F .band .mono{text-transform:none;letter-spacing:0;font-size:13px;color:var(--warm)}',
    '@F .band .num{display:none}',
    '@F .band h2{font-size:clamp(46px,6.4vw,100px);font-weight:400;line-height:.95;text-align:left;margin-top:20px}',
    '@F .band-status{border-radius:0;text-transform:none;letter-spacing:0;font-size:12px;padding:2px 8px}',
    '@F .sec-body{padding:34px clamp(28px,5vw,80px) 0;max-width:none}',
    '@F .lede{font-family:var(--display);font-size:clamp(20px,2vw,28px);line-height:1.4;max-width:36ch}',
    '@F .menu-btn{border-radius:0;border-color:var(--warm-line)}',
    '@F .topbar{background:transparent;border-bottom:1px solid var(--warm-line)}',
    '@media (max-width:760px){',
    '@F .hero{min-height:52vh;padding:40px var(--gut) 32px}',
    '@F .hero h1{font-size:clamp(38px,11.5vw,64px)}',
    '@F .status{margin:0 var(--gut);grid-template-columns:minmax(0,1fr)}',
    '@F .status-card,@F .status-card:first-child{padding:20px 0 4px;border-left:0;border-top:1px solid var(--warm-line)}',
    '@F .status-card:first-child{border-top:0}',
    '@F .band{margin:64px var(--gut) 0}',
    '@F .sec-body{padding:28px var(--gut) 0}',
    '}'
  ].join('\n').replace(/@R /g, 'html.hubdoc.lounge:not([data-full]) #hub ').replace(/@F /g, 'html.hubdoc[data-full] #hub ');
  function dress(doc) {
    try {
      if (!doc || !doc.head || doc.getElementById('rack-hub-css')) return;
      var st = doc.createElement('style');
      st.id = 'rack-hub-css';
      st.textContent = HUB_CSS;
      doc.head.appendChild(st);
      hear(doc);
    } catch (err) { /* ignore */ }
  }
  if (hubFrame) {
    hubFrame.addEventListener('load', function () { dress(hubFrame.contentDocument); });
    dress(hubFrame.contentDocument);
  }

  var dragMoved = false;

  // Each board gets its shade, its band of light and a button that brings it round when it is a side face.
  var parts = leaves.map(function (leaf, i) {
    var board = leaf.querySelector('.board');
    var shade = document.createElement('i');
    shade.className = 'shade';
    shade.setAttribute('aria-hidden', 'true');
    var glint = document.createElement('i');
    glint.className = 'glint';
    glint.setAttribute('aria-hidden', 'true');
    board.appendChild(glint);
    board.appendChild(shade);
    var hit = document.createElement('button');
    hit.type = 'button';
    hit.className = 'hit';
    hit.tabIndex = -1;
    hit.setAttribute('aria-hidden', 'true');
    hit.addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (dragMoved) return;
      var base = goal === null ? Math.round(pos) : goal;
      aim(base + wrap(i - base), 560);
    });
    leaf.insertBefore(hit, board);
    return { leaf: leaf, board: board, shade: shade, glint: glint };
  });
  var shadow = document.createElement('i');
  shadow.className = 'rack-shadow';
  shadow.setAttribute('aria-hidden', 'true');
  stage.insertBefore(shadow, rack);

  function measure() {
    BW = parts[0].leaf.offsetWidth || 660;
    R = BW / (2 * Math.tan(Math.PI / 6));
  }

  function setFront(f) {
    if (f === front) return;
    front = f;
    parts.forEach(function (p, i) {
      var on = i === f;
      p.board.inert = !on;
      p.leaf.classList.toggle('is-front', on);
      if (on) p.leaf.removeAttribute('aria-hidden');
      else p.leaf.setAttribute('aria-hidden', 'true');
    });
    marks.forEach(function (m, i) {
      if (i === f) m.setAttribute('data-on', '');
      else m.removeAttribute('data-on');
    });
  }

  function render() {
    setFront(mod(Math.round(pos), N));
    parts.forEach(function (p, i) {
      var rel = wrap(i - pos);
      var a = Math.abs(rel);
      if (a > 1.38) { p.leaf.style.visibility = 'hidden'; return; }
      p.leaf.style.visibility = '';
      p.leaf.style.transform = a < 0.0005 ? 'none' :
        'translateZ(' + (-R).toFixed(2) + 'px) rotateY(' + (rel * STEP).toFixed(3) + 'deg) translateZ(' + R.toFixed(2) + 'px)';
      p.shade.style.opacity = (0.15 * Math.min(a, 1.4)).toFixed(3);
      var g = a < 1 ? 0.2 * Math.sin(Math.PI * a) : 0;
      p.glint.style.opacity = g.toFixed(3);
      p.glint.style.transform = 'translateX(' + (-rel * 110).toFixed(1) + '%)';
    });
    var d = Math.abs(pos - Math.round(pos)) * 2;
    shadow.style.transform = 'translateX(-50%) scaleX(' + (1 - 0.22 * d).toFixed(3) + ')';
    binder.dispatchEvent(new Event('rack-render'));
  }
  // What the rack is right now, read by the Wire layer: faces, turn, face size and radius.
  // A whole turn of the rack on request (the New Year): false when the rack is open or busy.
  binder.rackSpin = function (n, dur) {
    if (isOpen || openBusy || goal !== null) return false;
    aim(Math.round(pos) + n, dur);
    return true;
  };
  binder.rackLive = function () { return { pos: pos, n: N, step: STEP, radius: R, width: BW, height: parts[0].leaf.offsetHeight, front: front, open: isOpen }; };

  // The site's curve, cubic-bezier(.2,.8,.2,1), solved here so a turn can be caught and redirected from where it is.
  function bezier(x1, y1, x2, y2) {
    function cx(t) { return 3 * x1 * t * (1 - t) * (1 - t) + 3 * x2 * t * t * (1 - t) + t * t * t; }
    function cy(t) { return 3 * y1 * t * (1 - t) * (1 - t) + 3 * y2 * t * t * (1 - t) + t * t * t; }
    return function (x) {
      var lo = 0, hi = 1, t = x;
      for (var k = 0; k < 24; k++) {
        var v = cx(t);
        if (Math.abs(v - x) < 1e-4) break;
        if (v < x) lo = t; else hi = t;
        t = (lo + hi) / 2;
      }
      return cy(t);
    };
  }
  var ease = bezier(0.2, 0.8, 0.2, 1);

  function settle(announce) {
    pos = Math.round(pos);
    goal = null;
    render();
    var f = mod(pos, N);
    if (announce) live.textContent = 'Showing ' + leaves[f].dataset.label + '.';
    landed(f);
  }

  function tween(to, dur) {
    window.cancelAnimationFrame(raf);
    goal = to;
    if (reduce.matches || dur <= 0) { pos = to; settle(true); return; }
    var from = pos, t0 = null;
    function step(now) {
      if (t0 === null) t0 = now;
      var k = clamp((now - t0) / dur, 0, 1);
      pos = from + (to - from) * ease(k);
      render();
      if (k < 1) raf = window.requestAnimationFrame(step);
      else settle(true);
    }
    raf = window.requestAnimationFrame(step);
  }

  // Heading for a face: the hub waits until it is drawn.
  function aim(to, dur) {
    if (to === pos) { settle(false); return; }
    goal = to;
    whenReady(mod(to, N), function () { tween(to, dur); });
  }

  function go(delta) {
    if (isOpen || openBusy) { requestClose(delta); return; }
    var base = goal === null ? Math.round(pos) : goal;
    aim(base + delta, 560);
  }

  // The hub's first landing: its page eases in once, as an answer to the turn. Later returns find it settled.
  var hubSeen = false;
  function landed(face) {
    if (!isHub(face)) return;
    if (!hubSeen && hubFrame && !reduce.matches) {
      hubFrame.classList.add('is-arriving');
      window.setTimeout(function () { hubFrame.classList.remove('is-arriving'); }, 420);
    }
    hubSeen = true;
  }

  // Enhance: only now does the rack stand up and turn. Without scripts the faces lie one under another.
  binder.classList.add('is-live');
  if (turns) turns.hidden = false;
  Array.prototype.forEach.call(binder.querySelectorAll('[data-more]'), function (m) { m.hidden = false; });
  measure();
  render();
  window.addEventListener('resize', function () { measure(); render(); });

  // Two plain buttons. The rack has no end: Next from the third face is the first.
  binder.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-turn]') : null;
    if (!t || !binder.contains(t)) return;
    go(t.dataset.turn === 'next' ? 1 : -1);
  });

  var aheadSel = '[data-turn=next],.mark';
  binder.addEventListener('pointerover', function (e) {
    if (e.target.closest && e.target.closest(aheadSel)) warmHub();
  });
  binder.addEventListener('focusin', function (e) {
    if (e.target.closest && e.target.closest(aheadSel)) warmHub();
  });

  // Left and right arrows, unless the visitor is typing or using a control that owns the arrows.
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    var t = e.target;
    if (t && t.closest && t.closest('input,textarea,select,[contenteditable],[data-keep-arrows]')) return;
    e.preventDefault();
    if (e.key === 'ArrowRight') warmHub();
    go(e.key === 'ArrowRight' ? 1 : -1);
  });

  // Drag or swipe: one board width of finger is one face. It starts after 8 px that are mostly sideways, so a
  // vertical swipe scrolls the page and a tap on a control stays a tap. A drag that starts on a field or button does not spin.
  var dragging = false;
  var pid = null, startX = 0, startY = 0, startPos = 0, frozenGoal = null, samples = [];

  // A mouse drag that starts on the rack itself must not paint a text selection across the faces.
  stage.addEventListener('mousedown', function (e) {
    if (e.button !== 0) return;
    if (e.target.closest && e.target.closest('input,textarea,select,button,a,label,iframe,.piece-list,.amos-sheet')) return;
    e.preventDefault();
  });

  function dragDown(e) {
    dragging = true;
    dragMoved = false;
    pid = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    samples = [{ t: e.timeStamp, x: e.clientX }];
    // Caught mid-turn: it stops where it is and follows the hand from there.
    frozenGoal = goal;
    if (goal !== null) window.cancelAnimationFrame(raf);
    startPos = pos;
  }

  function dragMove(e, capture) {
    if (!dragging || e.pointerId !== pid) return;
    var dx = e.clientX - startX;
    var dy = e.clientY - startY;
    if (!dragMoved) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
      dragMoved = true;
      warmHub();
      if (capture) { try { stage.setPointerCapture(pid); } catch (err) { /* ignore */ } }
      stage.classList.add('is-drag');
      hubClass(true);
      clearSel();
      goal = null;
      startX = e.clientX - (dx > 0 ? 8 : -8);
      dx = e.clientX - startX;
    }
    samples.push({ t: e.timeStamp, x: e.clientX });
    while (samples.length > 2 && e.timeStamp - samples[0].t > 90) samples.shift();
    if (reduce.matches || isOpen || openBusy) return;
    pos = startPos - dx / BW;
    render();
  }

  stage.addEventListener('pointerdown', function (e) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    var c = e.target.closest ? e.target.closest('input,textarea,select,button,a,label,iframe,.piece-list') : null;
    if (c && !c.classList.contains('hit')) return;
    dragDown(e);
  });

  stage.addEventListener('pointermove', function (e) { dragMove(e, true); });

  // The hub is a page of its own in a frame, so a swipe that starts on it is heard from inside and handed over. Its
  // positions are taken from the screen so the frame's own offset does not matter. Vertical swipes stay the hub's.
  var hubDoc;
  function hubClass(on) {

  }
  function wrapEv(e) {
    return { pointerId: e.pointerId, clientX: e.screenX, clientY: e.screenY, timeStamp: e.timeStamp };
  }
  function hear(doc) {
    if (!doc || doc.rackHeard) return;
    doc.rackHeard = true;
    hubDoc = doc;
    doc.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (e.target.closest && e.target.closest('input,textarea,select')) return;
      dragDown(wrapEv(e));
    }, true);
    doc.addEventListener('mousedown', function (e) {
      if (e.button === 0 && !(e.target.closest && e.target.closest('input,textarea,select'))) e.preventDefault();
    }, true);
    doc.addEventListener('pointermove', function (e) { dragMove(wrapEv(e), false); }, true);
    doc.addEventListener('pointerup', function (e) { release(wrapEv(e), false); }, true);
    doc.addEventListener('pointercancel', function (e) { release(wrapEv(e), true); }, true);
    doc.addEventListener('click', function (e) {
      if (!dragMoved) return;
      e.stopPropagation();
      e.preventDefault();
    }, true);
    doc.addEventListener('click', function () { if (!dragMoved) openFace(); });
    doc.addEventListener('keydown', function (e) {
      if ((e.key === 'Escape' || (e.key === 'Backspace' && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey &&
          !(e.target.closest && e.target.closest('input,textarea,select,[contenteditable]')))) && !e.defaultPrevented && isOpen) {
        e.preventDefault(); closeFace(0);
      }
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.defaultPrevented && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey &&
          !(e.target.closest && e.target.closest('input,textarea,select,[contenteditable]'))) {
        e.preventDefault();
        go(e.key === 'ArrowRight' ? 1 : -1);
      }
    });
  }

  // A click beside the front board brings the neighbour on that side round (backs up the face buttons under 3D hit-testing).
  stage.addEventListener('click', function (e) {
    if (dragMoved) return;
    if (e.target.closest && e.target.closest('input,textarea,select,button,a,label,iframe,.piece-list')) return;
    var base = goal === null ? Math.round(pos) : goal;
    var fb = leaves[mod(base, N)].querySelector(".board").getBoundingClientRect();
    if (e.clientY < fb.top - 20 || e.clientY > fb.bottom + 20) return;
    if (e.clientX > fb.right + 4) go(1);
    else if (e.clientX < fb.left - 4) go(-1);
  });

  function clearSel() {
    try { window.getSelection().removeAllRanges(); } catch (err) { /* ignore */ }

  }

  function release(e, cancelled) {
    if (!dragging || (e && e.pointerId !== pid)) return;
    dragging = false;
    stage.classList.remove('is-drag');
    hubClass(false);
    try { stage.releasePointerCapture(pid); } catch (err) { /* ignore */ }
    if (!dragMoved) {
      // A touch that only caught the turn lets it carry on.
      if (frozenGoal !== null) aim(frozenGoal, 360);
      return;
    }
    clearSel();
    var swallow = function (ev) { ev.stopPropagation(); ev.preventDefault(); };
    stage.addEventListener('click', swallow, { capture: true, once: true });
    window.setTimeout(function () { stage.removeEventListener('click', swallow, true); dragMoved = false; }, 60);
    var dx = (e ? e.clientX : startX) - startX;
    if (isOpen || openBusy) {
      if (Math.abs(dx) > 40 && !cancelled) requestClose(dx < 0 ? 1 : -1);
      return;
    }
    var s0 = samples[0], s1 = samples[samples.length - 1];
    var vf = 0;
    if (s1 && s0 && s1.t > s0.t) vf = -((s1.x - s0.x) / (s1.t - s0.t)) / BW * 1000;   // faces per second
    var base = Math.round(startPos);
    var to;
    if (reduce.matches) {
      to = base + (Math.abs(dx) > BW * 0.25 ? (dx < 0 ? 1 : -1) : 0);
    } else {
      // Apple's projection: where the flick would come to rest, then the nearest face to that. At most two faces.
      var rate = 0.997;
      var proj = (vf / 1000) * rate / (1 - rate);
      to = Math.round(pos + (cancelled ? 0 : proj));
      to = clamp(to, base - 2, base + 2);
    }
    aim(to, clamp(450 + 80 * Math.abs(to - pos), 450, 650));
  }


  // ----- Open: the front face grows to the whole window and shrinks back before the rack turns -----
  var htmlEl = document.documentElement;
  var bar = binder.querySelector('.binder-bar');
  var backBtn = document.createElement('button');
  backBtn.type = 'button';
  backBtn.className = 'turn back';
  backBtn.setAttribute('data-back', '');
  backBtn.textContent = 'Back';
  backBtn.hidden = true;
  if (bar) bar.appendChild(backBtn);
  var backdrop = document.createElement('i');
  backdrop.className = 'rack-backdrop';
  backdrop.setAttribute('aria-hidden', 'true');
  binder.appendChild(backdrop);
  var GROW = 340, SHRINK = 300, BARH = 64;
  var supportsZoom = typeof document.body.style.zoom === 'string';
  var isOpen = false, openBusy = false, closing = false, queued = 0, pend = 0, timer = 0;
  var opener = null, outs = [], boxNow = null;
  var histOpen = false, ownBack = false, wantClose = false;
  // A reload on the entry we pushed starts at rest; drop the stale mark so the page is plain again.
  try { if (history.state && history.state.axielRack) history.replaceState(null, ''); } catch (err) { /* ignore */ }

  function viewH() { return window.visualViewport ? window.visualViewport.height : window.innerHeight; }
  function openBox() {
    var vw = window.innerWidth, vh = viewH();
    var m = vw > 700 ? 16 : 0;
    return { l: m, t: m, w: vw - 2 * m, h: vh - m - BARH - (m ? 8 : 0) };
  }
  function zoomFor(p, box) {
    if (!supportsZoom || p.leaf.classList.contains('leaf-hub') || p.leaf.classList.contains('leaf-behind')) return 1;
    var k = Math.min(box.w / BW, box.h / (p.leaf.offsetHeight || 470));
    return clamp(k * 0.85, 1, 1.5);
  }
  function place(board, b, z) {
    board.style.zoom = z === 1 ? '' : String(z);
    board.style.setProperty('--z', String(z));
    board.style.left = (b.l / z) + 'px';
    board.style.top = (b.t / z) + 'px';
    board.style.width = (b.w / z) + 'px';
    board.style.height = (b.h / z) + 'px';
  }
  function clearPlace(board) {
    board.style.zoom = board.style.left = board.style.top = board.style.width = board.style.height = '';
    board.style.removeProperty('--z');
  }
  function setOutside(on) {
    if (!on) { outs.forEach(function (el) { el.inert = false; }); outs = []; return; }
    var n = binder;
    while (n && n !== document.body) {
      Array.prototype.forEach.call(n.parentNode.children, function (sib) {
        if (sib !== n && !sib.inert) { sib.inert = true; outs.push(sib); }
      });
      n = n.parentNode;
    }
    Array.prototype.forEach.call(binder.children, function (c) {
      if (c !== stage && c !== bar && c !== backdrop && !c.hasAttribute('data-binder-live') && !c.inert) { c.inert = true; outs.push(c); }
    });
  }
  var FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])';
  function usable(el) { return el && !el.closest('[inert]') && !el.closest('[hidden]') && el.getClientRects().length > 0 && !el.classList.contains('hit'); }
  function firstIn(root) {
    var all = root.querySelectorAll(FOCUSABLE);
    for (var i = 0; i < all.length; i++) if (usable(all[i])) return all[i];
    return null;
  }
  function focusInto(p) {
    var a = document.activeElement;
    if (a && p.board.contains(a) && usable(a) && a !== document.body) return;
    if (p.leaf.classList.contains('leaf-hub') && hubFrame) {
      try {
        var mb = hubFrame.contentDocument.querySelector('.menu-btn');
        if (mb) { mb.focus({ preventScroll: true }); return; }
      } catch (err) { /* ignore */ }
    }
    var t = firstIn(p.board) || (p.leaf.classList.contains('leaf-hub') ? hubFrame : null) || backBtn;
    try { t.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
  }
  function markHub(on) {
    try {
      if (!hubFrame) return;
      var d = hubFrame.contentDocument;
      if (on) d.documentElement.setAttribute('data-full', ''); else d.documentElement.removeAttribute('data-full');
    } catch (err) { /* ignore */ }
  }
  function keyboardLift() {
    if (!isOpen || !bar) return;
    var vv = window.visualViewport;
    var lift = vv ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
    bar.style.bottom = lift ? lift + 'px' : '';
    if (!openBusy && !closing && boxNow) {
      var p = parts[front];
      boxNow = openBox();
      place(p.board, boxNow, zoomFor(p, boxNow));
    }
  }
  window.addEventListener('resize', keyboardLift);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', keyboardLift);

  function openFace() {
    if (isOpen || openBusy || goal !== null || dragMoved) return;
    var p = parts[front];
    if (!p) return;
    var r = p.board.getBoundingClientRect();
    opener = document.activeElement;
    isOpen = true;
    openBusy = true;
    // One history entry (state only, same address) so the browser's Back, and a phone's back gesture, close the face.
    try { history.pushState({ axielRack: 1 }, ''); histOpen = true; } catch (err) { histOpen = false; }
    markHub(true);
    htmlEl.classList.add('rack-open');
    binder.classList.add('is-open', 'is-grow');
    setOutside(true);
    backBtn.hidden = false;
    p.board.style.left = r.left + 'px';
    p.board.style.top = r.top + 'px';
    p.board.style.width = r.width + 'px';
    p.board.style.height = r.height + 'px';
    boxNow = openBox();
    live.textContent = 'Showing ' + p.leaf.dataset.label + ', full screen.';
    var done = function () {
      p.board.classList.remove('is-growing');
      place(p.board, boxNow, zoomFor(p, boxNow));
      binder.classList.remove('is-grow');
      binder.classList.add('is-full');
      openBusy = false;
      if (p.leaf.classList.contains('leaf-hub') && hubFrame && !reduce.matches) {
        hubFrame.classList.add('is-arriving');
        window.setTimeout(function () { hubFrame.classList.remove('is-arriving'); }, 420);
      }
      focusInto(p);
      if (queued || wantClose) { var q = queued; queued = 0; wantClose = false; requestClose(q); }
      else window.setTimeout(fitAll, 0);
    };
    if (reduce.matches) { done(); return; }
    void p.board.offsetWidth;
    p.board.classList.add('is-growing');
    place(p.board, boxNow, 1);
    window.clearTimeout(timer);
    timer = window.setTimeout(done, GROW + 30);
  }

  function requestClose(delta) {
    if (!isOpen) return;
    if (closing) { pend += delta; return; }
    if (openBusy) { queued += delta; return; }
    closeFace(delta);
  }

  function closeFace(delta) {
    if (!isOpen || closing) return;
    if (openBusy) { queued += delta; wantClose = true; return; }
    closing = true;
    // Leaving by any route uses up the entry the opening pushed, so Back from the rack at rest leaves the page.
    if (histOpen) { histOpen = false; ownBack = true; try { history.back(); } catch (err) { ownBack = false; } }
    var p = parts[front];
    window.clearTimeout(timer);
    var finish = function () {
      p.board.classList.remove('is-growing');
      clearPlace(p.board);
      htmlEl.classList.remove('rack-open');
      binder.classList.remove('is-open', 'is-grow', 'is-full');
      setOutside(false);
      markHub(false);
      backBtn.hidden = true;
      if (bar) bar.style.bottom = '';
      isOpen = false;
      closing = false;
      boxNow = null;
      var d = delta + pend;
      pend = 0;
      fitAll();
      if (d) go(clamp(d, -2, 2));
      else {
        live.textContent = 'Showing ' + p.leaf.dataset.label + '.';
        var t = opener && usable(opener) && p.board.contains(opener) ? opener : (firstIn(p.board) || (p.leaf.classList.contains('leaf-hub') ? hubFrame : null));
        if (t) { try { t.focus({ preventScroll: true }); } catch (err) { /* ignore */ } }
      }
    };
    binder.classList.add('is-grow');
    binder.classList.remove('is-full');
    var target = p.leaf.getBoundingClientRect();
    var cur = boxNow || openBox();
    place(p.board, cur, 1);
    if (reduce.matches) { finish(); return; }
    void p.board.offsetWidth;
    p.board.classList.add('is-growing');
    p.board.style.transitionDuration = SHRINK + 'ms';
    place(p.board, { l: target.left, t: target.top, w: target.width, h: target.height }, 1);
    timer = window.setTimeout(function () { p.board.style.transitionDuration = ''; finish(); }, SHRINK + 20);
  }

  function fitAll() { window.dispatchEvent(new Event('resize')); }

  backBtn.addEventListener('click', function () { closeFace(0); });
  // The browser's Back button: the entry is already gone, so only the face needs to go.
  window.addEventListener('popstate', function () {
    if (ownBack) { ownBack = false; return; }
    if (histOpen) { histOpen = false; if (isOpen) closeFace(0); }
  });
  // Backspace returns to the rack, except where it deletes text.
  function editable(t) {
    return !!(t && ((t.closest && t.closest('input,textarea,select,[contenteditable]')) || t.isContentEditable));
  }
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Backspace' || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (!isOpen || editable(e.target)) return;
    e.preventDefault();
    closeFace(0);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && isOpen && !e.defaultPrevented) { e.preventDefault(); closeFace(0); }
  });
  // The first click, tap or Enter on the front board opens it. A control inside does its own job first.
  stage.addEventListener('click', function (e) {
    if (dragMoved || isOpen || openBusy) return;
    var b = e.target.closest ? e.target.closest('.board') : null;
    if (b && parts[front] && b === parts[front].board) openFace();
  });
  // A field that takes the keyboard is brought into view on a phone.
  stage.addEventListener('focusin', function (e) {
    if (!isOpen || !e.target.matches || !e.target.matches('input,textarea,select')) return;
    window.setTimeout(function () { try { e.target.scrollIntoView({ block: 'center' }); } catch (err) { /* ignore */ } }, 260);
  });

  stage.addEventListener('pointerup', function (e) { release(e, false); });
  stage.addEventListener('pointercancel', function (e) { release(e, true); });
})();
