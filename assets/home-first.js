/* Home scene loader. Decides before anything heavy loads.
   Data-saving or 2g connections, and browsers without WebGL, get the still picture.
   Everyone else gets the 3D scene, as before. */
(function () {
  var root = document.documentElement;
  var conn = navigator.connection || {};
  var slow = conn.saveData || conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g';
  var gl = false;
  try {
    var probe = document.createElement('canvas');
    gl = !!(probe.getContext('webgl2') || probe.getContext('webgl'));
  } catch (err) {
    gl = false;
  }

  function showStill() {
    root.classList.remove('gl');
    root.classList.add('no-gl');
    var tpl = document.getElementById('still');
    if (tpl && !document.querySelector('.still')) {
      document.body.insertBefore(tpl.content.cloneNode(true), document.body.firstChild);
    }
  }

  /* New Year (31 Dec to 2 Jan, Cape Town; ?day= for test pictures): the page that tears. Small, and only then. */
  (function () {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(new URLSearchParams(location.search).get('day') || '');
    var t = new Date(Date.now() + 7200000);
    var mo = m ? +m[2] - 1 : t.getUTCMonth();
    var d = m ? +m[3] : t.getUTCDate();
    if ((mo === 11 && d === 31) || (mo === 0 && d <= 2)) import('/axiel-festive-preview/assets/new-year.min.js').catch(function () {});
  })();

  if (slow || !gl) {
    showStill();
    settled();
    return;
  }

  root.classList.add('gl');
  /* Tell the page (footer weight line) once the 3D script has settled: loaded, started, or fallen back. */
  function settled() {
    root.classList.add('scene-settled');
    window.dispatchEvent(new Event('scene-settled'));
  }
  import('/axiel-festive-preview/assets/home-scene.min.js').then(function () {
    /* scene.js sets no-gl itself if the renderer fails to start. */
    if (root.classList.contains('no-gl')) showStill();
    settled();
  }, function () {
    showStill();
    settled();
  });
})();
