/* Sent page only. Decides, before the corner scene starts, whether the sealed letter is shown at once:
   on a reload or a step back, or when the fold would not run (data saver, slow connection, reduced motion,
   no WebGL). Sealed means the closed still picture stays and nothing moves. A first arrival that can play
   the fold leaves the corner open, and the scene folds it. */
(function () {
  var html = document.documentElement;
  var conn = navigator.connection || {};
  var seal = !!(conn.saveData || conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g');
  if (!seal && window.matchMedia('(prefers-reduced-motion: reduce)').matches) seal = true;
  if (!seal) {
    var nav = performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
    if (nav && nav.type !== 'navigate') seal = true;
  }
  if (!seal) {
    var gl = false;
    try {
      var probe = document.createElement('canvas');
      gl = !!(probe.getContext('webgl2') || probe.getContext('webgl'));
    } catch (err) {
      gl = false;
    }
    if (!gl) seal = true;
  }
  if (seal) html.classList.add('corner-sealed');
})();
