/* Contact column: live readings of the form. They change only on the visitor's input.
   The fields reading is the only one in a polite live region; the character count is not announced. */
(function () {
  /* The service choice: open with the service named in the address, and let a chosen service be unchosen by choosing it again. */
  var picks = Array.prototype.slice.call(document.querySelectorAll('form.job input[name="service"]'));
  if (picks.length) {
    var m = /[?&]service=([a-z-]+)/.exec(window.location.search);
    if (m) {
      picks.forEach(function (r) { if (r.getAttribute('data-slug') === m[1]) r.checked = true; });
    }
    var was = null;
    picks.forEach(function (r) {
      r.addEventListener('pointerdown', function () { was = r.checked ? r : null; });
      r.addEventListener('keydown', function (e) {
        if (e.key === ' ' && r.checked) { e.preventDefault(); r.checked = false; r.dispatchEvent(new Event('change', { bubbles: true })); }
      });
      r.addEventListener('click', function () {
        if (was === r) { r.checked = false; r.dispatchEvent(new Event('change', { bubbles: true })); }
        was = null;
      });
    });
  }

  var form = document.querySelector('form.job');
  var fieldsOut = document.getElementById('fields-reading');
  var charsOut = document.getElementById('chars-reading');
  if (!form || !fieldsOut || !charsOut) return;
  var column = document.querySelector('aside.column');
  if (column) column.hidden = false;

  var needed = Array.prototype.slice.call(form.querySelectorAll('[required]'));
  var message = form.querySelector('textarea[name="need"]');
  var lastFilled = -1;

  function put(el, parts) {
    el.textContent = '';
    parts.forEach(function (p) {
      if (p.cls) {
        var s = document.createElement('span');
        s.className = p.cls;
        s.textContent = p.t;
        el.appendChild(s);
      } else {
        el.appendChild(document.createTextNode(p.t));
      }
    });
  }

  function update() {
    var filled = needed.filter(function (f) { return f.value.trim() !== ''; }).length;
    if (filled !== lastFilled) {
      lastFilled = filled;
      fieldsOut.textContent = filled + ' of ' + needed.length + ' needed fields filled';
    }
    if (message) {
      var max = message.maxLength > 0 ? message.maxLength : 0;
      put(charsOut, [
        { cls: 'n-chars', t: String(message.value.length) },
        { t: ' of ' },
        { cls: 'n-chars', t: String(max) },
        { t: ' characters' }
      ]);
    }
  }

  form.addEventListener('input', update);
  form.addEventListener('change', update);
  update();
})();
