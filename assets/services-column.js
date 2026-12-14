/* Services column: the count of services, counted from the page itself. */
(function () {
  var out = document.getElementById('service-count');
  if (!out) return;
  var n = document.querySelectorAll('.services .service').length;
  out.textContent = n + (n === 1 ? ' service' : ' services');
})();
