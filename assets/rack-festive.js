/* The rack, dressed for the season (1 December to 6 January, Cape Town time).

   Cape Town's CBD lights: a cable swagged across each face of the rack with warm glass bulbs and a lit motif
   (a beacon, Table Mountain, a snowflake of light, a protea) hung at its middle, so it turns with the rack. No snow here: this is a Cape Town summer.
   Turning the rack surges the bulbs. 26-30 Dec: a loose bulb or two, being tested for the festival.
   31 Dec at night: a slow chase runs round the strand. At midnight, and on a first visit on 1-2 January, the rack
   makes one whole turn and the bulbs go gold. 3-6 January: the bulbs are off and the frost thins.
   The client hub's lounge gets its own still string of lights over the door.

   Test clock, as on the home page: ?day=YYYY-MM-DD&sun=HH:MM[:SS]. */
(function () {
  var binder = document.querySelector('[data-binder]');
  if (!binder) return;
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

  // Cape Town in December: the sun sets about 19:55 and rises about 05:35.
  function phaseAt(ms) {
    var t = new Date(ms + CT), mo = t.getUTCMonth(), d = t.getUTCDate();
    var h = t.getUTCHours() + t.getUTCMinutes() / 60;
    var night = h >= 19.9 || h < 5.6;
    if (mo === 11) {
      if (d <= 25) return { name: 'snow', frost: 0.35 + 0.65 * (d - 1) / 24, night: night };
      if (d <= 30) return { name: 'build', frost: 1, night: night };
      return { name: 'eve', frost: 1, night: night, midnight: Date.UTC(t.getUTCFullYear() + 1, 0, 1) - CT };
    }
    if (mo === 0 && d <= 2) return { name: 'new', frost: 0.85, night: night, year: t.getUTCFullYear() };
    if (mo === 0 && d <= 6) return { name: 'melt', frost: Math.max(0.12, 0.7 * (1 - (d - 3) / 4)), night: night };
    return null;
  }

  var phase = phaseAt(now());
  if (!phase) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var leaves = Array.prototype.slice.call(binder.querySelectorAll('[data-leaf]'));
  var SVG = 'http://www.w3.org/2000/svg';
  var GLASS = ['#FFE3B0', '#FFD38A', '#FFE3B0', '#F6B860', '#FFE9C4'];
  var PER = 11, SAG = 22, TOP = 8;
  var bulbs = [];

  /* Cape Town's festive lights, the ones strung across Adderley Street: a cable swagged across each face of
     the rack, a run of real glass bulbs on it, and one lit motif hung at the middle, drawn in points of light.
     The motifs take turns round the rack: a star, a protea, a bell. */
  var MOTIF = [
    // beacon: a lighthouse with its lamp and two beams (2026's theme is "Beacon of Hope")
    'M25 52 L27 20 L33 20 L35 52 Z M24 20 L36 20 M26 20 L26 13 L34 13 L34 20 M25 13 L30 8 L35 13 M36 15 L56 8 M36 17 L56 24 M24 15 L4 8 M24 17 L4 24 M27 32 L33 32 M26 42 L34 42',
    // Table Mountain: Devil's Peak, the flat top, Lion's Head, over the line of the city
    'M2 46 L8 30 L13 22 L17 28 L20 24 L42 23 L46 30 L50 27 L53 22 L58 46 Z M2 52 L58 52',
    // snowflake of light: six arms, each with a pair of branches
    'M30 4 L30 52 M9 16 L51 40 M9 40 L51 16 M30 13 L25 8 M30 13 L35 8 M30 43 L25 48 M30 43 L35 48 M17 20 L11 22 M17 20 L16 14 M43 36 L49 34 M43 36 L44 42 M17 36 L11 34 M17 36 L16 42 M43 20 L49 22 M43 20 L44 14',
    // protea: a cup of pointed bracts round a crown
    'M30 52 C22 50 15 42 14 30 C18 34 21 35 24 34 C20 26 20 17 24 8 C27 15 29 21 30 26 C31 21 33 15 36 8 C40 17 40 26 36 34 C39 35 42 34 46 30 C45 42 38 50 30 52 Z M24 34 C27 30 33 30 36 34'
  ];
  function motif(i) {
    var m = document.createElement('i');
    m.className = 'rack-motif';
    m.setAttribute('aria-hidden', 'true');
    var svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 60 56');
    var frame = document.createElementNS(SVG, 'path');
    frame.setAttribute('d', MOTIF[i % MOTIF.length]);
    frame.setAttribute('class', 'm-frame');
    var lights = document.createElementNS(SVG, 'path');
    lights.setAttribute('d', MOTIF[i % MOTIF.length]);
    lights.setAttribute('class', 'm-lights');
    svg.appendChild(frame);
    svg.appendChild(lights);
    m.appendChild(svg);
    return m;
  }

  leaves.forEach(function (leaf, i) {
    var strand = document.createElement('i');
    strand.className = 'rack-strand';
    strand.setAttribute('aria-hidden', 'true');
    var wire = document.createElementNS(SVG, 'svg');
    wire.setAttribute('class', 'rack-wire');
    wire.setAttribute('viewBox', '0 0 100 80');
    wire.setAttribute('preserveAspectRatio', 'none');
    var d = 'M0 ' + TOP + ' Q50 ' + (TOP + SAG * 2) + ' 100 ' + TOP;
    ['w-shade', 'w-cable', 'w-shine'].forEach(function (c) {
      var wp = document.createElementNS(SVG, 'path');
      wp.setAttribute('d', d);
      wp.setAttribute('class', c);
      wp.setAttribute('vector-effect', 'non-scaling-stroke');
      wire.appendChild(wp);
    });
    strand.appendChild(wire);
    var faceW = leaf.offsetWidth || 320;
    for (var b = 0; b < PER; b++) {
      var t = (b + 0.5) / PER;
      if (Math.abs(t - 0.5) < 0.08) continue; // the motif hangs there
      var bulb = document.createElement('i');
      bulb.className = 'rack-bulb';
      var n = i * PER + b;
      // Each bulb hangs plumb from the cable, its cap following the cable's slope.
      var slope = Math.atan2(SAG * 4 * (1 - 2 * t), faceW) * 180 / Math.PI;
      bulb.style.left = (t * 100).toFixed(2) + '%';
      bulb.style.top = (TOP + SAG * 4 * t * (1 - t) - 2).toFixed(2) + 'px';
      bulb.style.setProperty('--tilt', (slope * 0.35).toFixed(1) + 'deg');
      bulb.style.setProperty('--glass', GLASS[(b + i * 3) % GLASS.length]);
      bulb.style.setProperty('--tw', (2.6 + ((n * 37) % 23) / 10).toFixed(2) + 's');
      bulb.style.setProperty('--twd', (-((n * 53) % 41) / 10).toFixed(2) + 's');
      bulb.style.setProperty('--n', n);
      bulb.appendChild(document.createElement('b'));
      strand.appendChild(bulb);
      bulbs.push(bulb);
    }
    var mo = motif(i);
    mo.style.top = (TOP + SAG - 2) + 'px';
    strand.appendChild(mo);
    leaf.appendChild(strand);
  });

  binder.classList.add('is-festive', 'festive-' + phase.name);
  if (phase.night) binder.classList.add('festive-night');

  // Turning surges the strand: the faster the rack goes, the brighter, settling back over half a second.
  var lastPos = null, surge = 0, surgeRaf = 0;
  function decay() {
    surge *= 0.9;
    binder.style.setProperty('--surge', surge.toFixed(3));
    surgeRaf = surge > 0.01 ? requestAnimationFrame(decay) : 0;
    if (!surgeRaf) binder.style.setProperty('--surge', '0');
  }
  binder.addEventListener('rack-render', function () {
    if (!binder.rackLive || reduce.matches) return;
    var p = binder.rackLive().pos;
    if (lastPos !== null) surge = Math.min(1, surge + Math.abs(p - lastPos) * 6);
    lastPos = p;
    if (!surgeRaf && surge > 0.01) surgeRaf = requestAnimationFrame(decay);
  });

  // 26-30 Dec: being tested. Now and then one bulb stutters out and back.
  if (phase.name === 'build' && !reduce.matches) {
    (function stutter() {
      var bulb = bulbs[Math.floor(Math.random() * bulbs.length)];
      bulb.classList.add('is-testing');
      setTimeout(function () { bulb.classList.remove('is-testing'); }, 900);
      setTimeout(stutter, 3800 + Math.random() * 5200);
    })();
  }

  // The New Year: the bulbs go gold and the rack makes one whole turn.
  function newYear(spin) {
    binder.classList.remove('festive-eve');
    binder.classList.add('festive-new');
    if (!spin || reduce.matches || !binder.rackSpin) return;
    binder.classList.add('is-spinning');
    var n = binder.rackLive ? binder.rackLive().n : 6;
    if (!binder.rackSpin(n, 2600)) { binder.classList.remove('is-spinning'); return; }
    setTimeout(function () { binder.classList.remove('is-spinning'); }, 2800);
  }

  if (phase.name === 'eve') {
    var wait = phase.midnight - now();
    if (wait > 0 && wait < 24 * 3600 * 1000) setTimeout(function () { newYear(true); }, wait);
  }
  if (phase.name === 'new') {
    var key = 'axiel-rack-new-year-' + phase.year;
    var seen = false;
    try { seen = !!sessionStorage.getItem(key); sessionStorage.setItem(key, '1'); } catch (err) { /* ignore */ }
    var tested = dm || hm;
    setTimeout(function () { newYear(tested || !seen); }, 900);
  }

  // The hub's lounge: a still string of warm lights over the door. Nothing in the lounge moves, so neither do these.
  var LOUNGE = phase.name === 'melt' ? '' : [
    'html.hubdoc.lounge:not([data-full]) #hub .overview{',
    'background-image:radial-gradient(circle at 50% 15px,' + (phase.name === 'new' ? '#F6CF7A' : '#F2C27A') + ' 0 2.6px,rgba(242,194,122,.32) 3.6px,rgba(242,194,122,0) 12px),',
    'linear-gradient(rgba(233,197,142,.4),rgba(233,197,142,.4));',
    'background-size:44px 40px,100% 1px;background-position:0 0,0 10px;background-repeat:repeat-x,no-repeat}'
  ].join('');
  var hubFrame = binder.querySelector('[data-hub-frame]');
  function dressLounge() {
    try {
      var doc = hubFrame.contentDocument;
      if (!LOUNGE || !doc || !doc.head || doc.getElementById('rack-hub-festive')) return;
      var st = doc.createElement('style');
      st.id = 'rack-hub-festive';
      st.textContent = LOUNGE;
      doc.head.appendChild(st);
    } catch (err) { /* ignore */ }
  }
  if (hubFrame) {
    hubFrame.addEventListener('load', dressLounge);
    dressLounge();
  }
})();
