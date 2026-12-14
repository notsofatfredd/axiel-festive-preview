/* Inner pages: decides whether the turned corner runs as 3D. Tiny on purpose: it loads the scene
   only when every condition holds. Otherwise the still picture stays, which is the same object.
   Home has its own scene and never loads this. */
(function () {
  if (document.body.classList.contains('home')) return;
  // Says the corner has made up its mind (3D loaded, or the still picture stays), so the footer can count the page's weight.
  var settled = function () {
    document.documentElement.classList.add('scene-settled');
    window.dispatchEvent(new Event('scene-settled'));
  };
  var conn = navigator.connection || {};
  var slow = conn.saveData || conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g';
  if (slow) { settled(); return; }
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { settled(); return; }
  var gl = false;
  try {
    var probe = document.createElement('canvas');
    gl = !!(probe.getContext('webgl2') || probe.getContext('webgl'));
  } catch (err) {
    gl = false;
  }
  if (!gl) { settled(); return; }
  var src = '/axiel-festive-preview/assets/' + 'corner-scene.min.js';
  import(src).then(settled, settled);
})();
