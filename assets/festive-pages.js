/* The inner pages, dressed for the season (1 December to 6 January, Cape Town time). Each page gets its own
   small thing, made from what that page already is:
   - Services: a string of lights runs down the column's contents, a bulb at each service; the one you are
     reading is lit.
   - Start a job: three bulbs over the form's reading, one per needed field; fill all three and they all come on.
   - Sent: a few sparks go up from the corner, after it has folded shut.
   - Privacy: a little snow falls in the column only, and the readings say how much of it is kept.
   - Not found: snow has settled on the empty page, and a line of footprints leads off it.
   - Client area: the code field is frosted over, and it clears as the code is typed.
   Phases as on Home and Systems: snow to the 25th, the festival build 26-30, the eve, gold on 1-2 January,
   then a melt to the 6th. Test clock: ?day=YYYY-MM-DD&sun=HH:MM[:SS]. */
(function () {
  var body = document.body;
  if (body.classList.contains('home')) return;
  var CT = 2 * 3600 * 1000;
  var q = new URLSearchParams(location.search);
  var dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(q.get('day') || '');
  var hm = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(q.get('sun') || '');
  var offset = 0;
  if (dm || hm) {
    var real = new Date(Date.now() + CT);
    offset = Date.UTC(dm ? +dm[1] : real.getUTCFullYear(), dm ? +dm[2] - 1 : real.getUTCMonth(), dm ? +dm[3] : real.getUTCDate(),
      hm ? +hm[1] : real.getUTCHours(), hm ? +hm[2] : real.getUTCMinutes(), hm && hm[3] ? +hm[3] : 0) - CT - Date.now();
  }
  function now() { return Date.now() + offset; }

  function phaseAt(ms) {
    var t = new Date(ms + CT), mo = t.getUTCMonth(), d = t.getUTCDate();
    var h = t.getUTCHours() + t.getUTCMinutes() / 60;
    var night = h >= 19.9 || h < 5.6;
    if (mo === 11) {
      if (d <= 25) return { name: 'snow', depth: 0.35 + 0.65 * (d - 1) / 24, night: night };
      if (d <= 30) return { name: 'build', depth: 1, night: night };
      return { name: 'eve', depth: 1, night: night };
    }
    if (mo === 0 && d <= 2) return { name: 'new', depth: 0.85, night: night, year: t.getUTCFullYear() };
    if (mo === 0 && d <= 6) return { name: 'melt', depth: Math.max(0.12, 0.7 * (1 - (d - 3) / 4)), night: night };
    return null;
  }
  var phase = phaseAt(now());
  if (!phase) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var html = document.documentElement;
  html.classList.add('fp', 'fp-' + phase.name);
  if (phase.night) html.classList.add('fp-night');
  var GLASS = ['#FFE7BD', '#F2B45A', '#C8553D', '#A9C8E2', '#F2B45A'];
  var lightsOn = phase.name !== 'melt';

  function el(tag, cls, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (parent) parent.appendChild(e);
    return e;
  }
  function bulb(parent, i) {
    var b = el('i', 'fp-bulb', parent);
    b.setAttribute('aria-hidden', 'true');
    b.style.setProperty('--glass', phase.name === 'new' ? '#F6C86A' : GLASS[i % GLASS.length]);
    b.style.setProperty('--n', i);
    return b;
  }
  // The festival build: a bulb somewhere flickers now and then, as if being tested.
  function testing(list) {
    if (phase.name !== 'build' || reduce || !list.length) return;
    (function next() {
      window.setTimeout(function () {
        var b = list[(Math.random() * list.length) | 0];
        b.classList.add('is-testing');
        window.setTimeout(function () { b.classList.remove('is-testing'); }, 1400);
        next();
      }, 3800 + Math.random() * 5200);
    })();
  }

  /* ---------- Services: the contents as a string of lights ---------- */
  var contents = document.querySelector('.column .contents');
  if (contents && body.querySelector('.services')) {
    contents.classList.add('fp-strand');
    var wire = el('i', 'fp-drop', contents);
    wire.setAttribute('aria-hidden', 'true');
    var items = Array.prototype.slice.call(contents.querySelectorAll('li'));
    var bulbs = items.map(function (li, i) { return bulb(li, i); });
    var sections = items.map(function (li) {
      var a = li.querySelector('a');
      return a && document.getElementById((a.getAttribute('href') || '').slice(1));
    });
    var current = -1;
    var read = function () {
      var mid = window.innerHeight * 0.4, best = 0;
      sections.forEach(function (s, i) { if (s && s.getBoundingClientRect().top < mid) best = i; });
      if (best === current) return;
      if (current >= 0) bulbs[current].classList.remove('is-on');
      bulbs[best].classList.add('is-on');
      current = best;
    };
    if (lightsOn) {
      read();
      window.addEventListener('scroll', read, { passive: true });
      window.addEventListener('resize', read);
      items.forEach(function (li, i) {
        li.addEventListener('pointerenter', function () { bulbs[i].classList.add('is-hover'); });
        li.addEventListener('pointerleave', function () { bulbs[i].classList.remove('is-hover'); });
      });
    }
    testing(bulbs);
    // Frost along the rule over each service, thicker as December goes on.
    Array.prototype.forEach.call(document.querySelectorAll('.services .service'), function (s, i) {
      if (i) frostOn(s, i);
    });
  }

  /* ---------- Start a job: a bulb per needed field ---------- */
  var fields = document.getElementById('fields-reading');
  if (fields && document.querySelector('form.job')) {
    var row = el('span', 'fp-row');
    row.setAttribute('aria-hidden', 'true');
    fields.parentNode.insertBefore(row, fields);
    var three = [0, 1, 2].map(function (i) { return bulb(row, i + 1); });
    var count = function () {
      var m = /(\d+)\s+of\s+(\d+)/.exec(fields.textContent || '');
      var n = m ? +m[1] : 0;
      var all = m && n >= +m[2];
      three.forEach(function (b, i) { b.classList.toggle('is-on', lightsOn && i < n); });
      row.classList.toggle('is-all', !!(lightsOn && all));
    };
    count();
    new MutationObserver(count).observe(fields, { childList: true, characterData: true, subtree: true });
    testing(three);
  }

  /* ---------- Sent: sparks from the corner, after the fold ---------- */
  if (document.querySelector('main.sent') && lightsOn && !reduce) {
    window.setTimeout(sparks, 1900);
  }
  function sparks() {
    var corner = document.querySelector('.corner');
    var r = corner ? corner.getBoundingClientRect() : { left: innerWidth - 160, top: innerHeight - 160, width: 160, height: 160 };
    var c = el('canvas', 'fp-sparks', body);
    c.setAttribute('aria-hidden', 'true');
    var W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    c.width = W * dpr;
    c.height = H * dpr;
    var g = c.getContext('2d');
    g.scale(dpr, dpr);
    var ox = r.left + r.width * 0.55, oy = r.top + r.height * 0.45;
    var COL = phase.name === 'new' ? [[246, 200, 106], [255, 231, 189]] : [[242, 180, 90], [200, 85, 61], [169, 200, 226], [255, 231, 189]];
    var ps = [];
    for (var i = 0; i < 110; i++) {
      var a = -Math.PI / 2 - 0.55 + Math.random() * 0.9 - 0.2;
      var sp = 220 + Math.random() * 420;
      ps.push({ x: ox, y: oy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.1 + Math.random() * 1.1, age: 0, c: COL[i % COL.length] });
    }
    var last = performance.now();
    (function frame(t) {
      var dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      g.clearRect(0, 0, W, H);
      var alive = 0;
      ps.forEach(function (p) {
        p.age += dt;
        if (p.age > p.life) return;
        alive++;
        var k = Math.exp(-2.2 * dt);
        p.vx *= k;
        p.vy = p.vy * k + 260 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        // A streak: where the spark was a few hundredths of a second ago.
        var px = p.x - p.vx * 0.045, py = p.y - p.vy * 0.045;
        var f = 1 - p.age / p.life;
        // Dark-edged, so a warm spark still reads on the cream paper.
        g.lineCap = 'round';
        g.strokeStyle = 'rgba(42,38,32,' + (0.5 * f).toFixed(3) + ')';
        g.lineWidth = 4;
        g.beginPath(); g.moveTo(px, py); g.lineTo(p.x, p.y); g.stroke();
        g.strokeStyle = 'rgba(' + p.c.join(',') + ',' + f.toFixed(3) + ')';
        g.lineWidth = 2.4;
        g.beginPath(); g.moveTo(px, py); g.lineTo(p.x, p.y); g.stroke();
      });
      if (alive) requestAnimationFrame(frame);
      else c.remove();
    })(last);
  }

  /* ---------- Privacy: snow in the column, and how much of it is kept ---------- */
  var readings = document.querySelector('.column .readings');
  if (readings) {
    var li = el('li', 'fp-reading', readings);
    li.textContent = phase.name === 'new' ? '1 new year' : (phase.name === 'snow' || phase.name === 'melt') ? '0 snowflakes kept' : '0 fireworks tracked';
    if (!reduce && (phase.name === 'snow' || phase.name === 'melt')) columnSnow(readings.closest('.column'));
  }
  function columnSnow(col) {
    if (!col) return;
    var c = el('canvas', 'fp-colsnow', col);
    c.setAttribute('aria-hidden', 'true');
    var g = c.getContext('2d'), dpr = Math.min(devicePixelRatio || 1, 2), W = 0, H = 0;
    var size = function () {
      W = c.clientWidth; H = c.clientHeight;
      c.width = W * dpr; c.height = H * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();
    window.addEventListener('resize', size);
    var n = phase.name === 'melt' ? 6 : 14;
    var flakes = [];
    for (var i = 0; i < n; i++) flakes.push({ x: Math.random(), y: Math.random(), r: 2.6 + Math.random() * 4, s: 10 + Math.random() * 16, p: Math.random() * 6.28, rot: Math.random() * 6.28 });
    var last = performance.now();
    (function frame(t) {
      var dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      g.clearRect(0, 0, W, H);
      flakes.forEach(function (f) {
        f.y += f.s * dt / H;
        f.p += dt * 0.7;
        f.rot += dt * 0.3;
        if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
        var x = f.x * W + Math.sin(f.p) * 8, y = f.y * H;
        // Fade in at the top of the column and out at its foot.
        var a = Math.min(1, f.y * 8, (1 - f.y) * 6) * (phase.name === 'melt' ? 0.4 : 0.7);
        if (a <= 0) return;
        crystal(g, x, y, f.r, f.rot, a);
      });
      requestAnimationFrame(frame);
    })(last);
  }
  // A six-armed crystal in frost blue with a darker rim, so it reads on cream.
  function crystal(g, x, y, r, rot, a) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.lineCap = 'round';
    for (var pass = 0; pass < 2; pass++) {
      g.strokeStyle = pass ? 'rgba(184,212,227,' + a + ')' : 'rgba(104,134,162,' + (a * 0.55) + ')';
      g.lineWidth = pass ? 1 : 2.2;
      for (var k = 0; k < 6; k++) {
        var an = k * Math.PI / 3, cx = Math.cos(an), sy = Math.sin(an);
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(cx * r, sy * r);
        if (r > 3.4) {
          g.moveTo(cx * r * 0.55, sy * r * 0.55);
          g.lineTo(Math.cos(an + 0.6) * r * 0.85, Math.sin(an + 0.6) * r * 0.85);
          g.moveTo(cx * r * 0.55, sy * r * 0.55);
          g.lineTo(Math.cos(an - 0.6) * r * 0.85, Math.sin(an - 0.6) * r * 0.85);
        }
        g.stroke();
      }
    }
    g.restore();
  }

  /* ---------- Not found: snow on the empty page, footprints leading off ---------- */
  if (body.classList.contains('notfound')) {
    if (phase.name === 'snow' || phase.name === 'build' || phase.name === 'melt') drift();
  }
  function drift() {
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'fp-drift');
    svg.setAttribute('viewBox', '0 0 1000 60');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    var r = seeded(11), x = 0, d = 'M0 60 L0 ' + (34 - 10 * phase.depth);
    while (x < 1000) {
      var nx = Math.min(1000, x + 40 + r() * 90);
      var y = 40 - phase.depth * (14 + r() * 16);
      d += ' Q' + ((x + nx) / 2).toFixed(1) + ' ' + y.toFixed(1) + ' ' + nx.toFixed(1) + ' ' + (36 - phase.depth * 10 + r() * 6).toFixed(1);
      x = nx;
    }
    var path = document.createElementNS(NS, 'path');
    path.setAttribute('d', d + ' L1000 60 Z');
    svg.appendChild(path);
    body.appendChild(svg);
    // Footprints: someone came, found nothing, and walked off to the left.
    var steps = el('div', 'fp-steps', body);
    steps.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < 9; i++) {
      var s = el('i', 'fp-step', steps);
      s.style.left = (58 - i * 6) + '%';
      s.style.bottom = (i % 2 ? 6 : 13) + 'px';
      s.style.setProperty('--i', i);
    }
  }

  /* ---------- Client area: the code field, frosted over ---------- */
  var code = document.querySelector('.hub-login .field input');
  if (code) {
    var wrap = code.parentNode;
    wrap.classList.add('fp-field');
    var frost = el('i', 'fp-pane', wrap);
    frost.setAttribute('aria-hidden', 'true');
    var thaw = function () {
      var n = (code.value || '').length;
      frost.style.setProperty('--thaw', Math.min(1, n / 6).toFixed(2));
    };
    thaw();
    code.addEventListener('input', thaw);
  }

  /* ---------- shared ---------- */
  function seeded(seed) {
    var s = seed * 9301 + 49297;
    return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  }
  // A crust of frost along an element's top edge.
  function frostOn(target, seed) {
    if (phase.name === 'new') return;
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'fp-frost');
    svg.setAttribute('viewBox', '0 0 100 12');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    var r = seeded(seed + 3), x = 0, base = 2 + 6 * phase.depth;
    var d = 'M0 12 L0 ' + (12 - base * 0.8).toFixed(2);
    while (x < 100) {
      var nx = Math.min(100, x + 2.5 + r() * 5);
      d += ' Q' + ((x + nx) / 2).toFixed(2) + ' ' + (12 - base * (0.9 + 0.5 * r())).toFixed(2) + ' ' + nx.toFixed(2) + ' ' + (12 - base * (0.6 + 0.4 * r())).toFixed(2);
      x = nx;
    }
    var path = document.createElementNS(NS, 'path');
    path.setAttribute('d', d + ' L100 12 Z');
    svg.appendChild(path);
    if (getComputedStyle(target).position === 'static') target.style.position = 'relative';
    target.appendChild(svg);
  }
})();
