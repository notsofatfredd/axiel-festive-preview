/* Not found column: the address that was asked for, as text, cut to 60 characters. */
(function () {
  var pair = document.getElementById('asked');
  var out = document.getElementById('asked-value');
  if (!pair || !out) return;
  var path = (location.pathname || '') + (location.search || '');
  if (!path) return;
  out.textContent = path.slice(0, 60);
  pair.hidden = false;
})();
