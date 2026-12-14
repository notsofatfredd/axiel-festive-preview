const root = document.querySelector('[data-piece="desk"]');
const leaf = document.querySelector('.leaf-desk');

if (root && leaf) {
  const rows = Array.from(root.querySelectorAll('.slot'));
  const count = root.querySelector('.desk-count');
  const live = root.querySelector('.desk-live');
  const appName = root.querySelector('[data-app-name]');
  const iconRows = Array.from(leaf.querySelectorAll('.icon-row'));
  const panes = Array.from(leaf.querySelectorAll('[data-pane]'));
  const form = leaf.querySelector('[data-ask]');
  const nameField = leaf.querySelector('[data-ask-name]');
  const ownField = leaf.querySelector('[data-ask-own]');
  const opener = leaf.querySelector('[data-open]');

  // Service names for the taken slots, by kind of work. Three per kind, in slot order.
  const kinds = {
    wash: ['Wash and vacuum', 'Full valet', 'Interior clean'],
    bakery: ['Birthday cake', 'Bread order', 'Pastry box'],
    studio: ['Brand review', 'Website handover', 'Photography']
  };
  const takenOrder = [0, 1, 0, 2];

  // Remember the starting state exactly as the page ships it.
  const start = rows.map((row) => ({
    state: row.dataset.state,
    time: row.dataset.time,
    what: row.querySelector('.slot-what').textContent,
    who: row.querySelector('.slot-who').textContent
  }));
  const startName = appName.textContent;
  const defName = 'AXIEL';
  let current = start.map((s) => s.what);

  function mirror() {
    rows.forEach((row, i) => {
      if (!iconRows[i]) return;
      iconRows[i].dataset.state = row.dataset.state === 'free' ? 'free' : 'taken';
      iconRows[i].querySelector('.ir-w').textContent = row.querySelector('.slot-what').textContent;
    });
  }

  function paint(index, state) {
    const row = rows[index];
    const s = start[index];
    const what = row.querySelector('.slot-what');
    const who = row.querySelector('.slot-who');
    const mark = row.querySelector('.slot-mark');
    const btn = row.querySelector('.slot-btn');

    row.dataset.state = state;

    if (state === 'taken') {
      what.textContent = current[index];
      who.textContent = s.who;
      mark.hidden = true;
      btn.hidden = true;
    } else if (state === 'free') {
      what.textContent = 'Free';
      who.textContent = '';
      mark.hidden = true;
      btn.hidden = false;
      btn.textContent = 'Book';
      btn.dataset.action = 'book';
      btn.setAttribute('aria-label', 'Book ' + s.time);
    } else {
      what.textContent = 'Your booking';
      who.textContent = '';
      mark.hidden = false;
      btn.hidden = false;
      btn.textContent = 'Undo';
      btn.dataset.action = 'undo';
      btn.setAttribute('aria-label', 'Undo ' + s.time);
    }

    row.classList.add('is-changed');
    requestAnimationFrame(() => {
      requestAnimationFrame(() => row.classList.remove('is-changed'));
    });
  }

  function tally() {
    const booked = rows.filter((row) => row.dataset.state !== 'free').length;
    const free = rows.length - booked;
    count.textContent = free === 0 ? 'Fully booked' : booked + ' booked, ' + free + ' free';
    mirror();
  }

  function dress(name, kind) {
    const own = (ownField.value || '').trim();
    let names;
    if (own) {
      const word = own.charAt(0).toUpperCase() + own.slice(1);
      names = [word, word, word];
    } else {
      names = kinds[kind] || kinds.studio;
    }
    let t = 0;
    current = start.map((s, i) => {
      if (s.state !== 'taken') return s.what;
      return names[takenOrder[t++ % takenOrder.length] % names.length];
    });
    rows.forEach((row, i) => {
      if (row.dataset.state === 'taken') row.querySelector('.slot-what').textContent = current[i];
    });
    appName.textContent = name || defName;
  }

  function announce(detail) {
    document.dispatchEvent(new CustomEvent('devos:business', { detail: detail }));
  }

  function show(pane) {
    leaf.dataset.desk = pane;
    panes.forEach((p) => {
      const on = p.dataset.pane === pane;
      p.inert = !on;
      p.setAttribute('aria-hidden', on ? 'false' : 'true');
    });
  }

  function focusIn(el) {
    if (el) el.focus({ preventScroll: true });
  }

  // Enhanced: the page starts on the app icon. Without scripts the app shows in place.
  show('rest');
  mirror();

  opener.addEventListener('click', () => {
    show('ask');
    window.setTimeout(() => focusIn(nameField), 60);
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = nameField.value.trim().slice(0, 40);
    const checked = form.querySelector('input[name="kind"]:checked');
    const own = ownField.value.trim();
    const kind = own ? 'own' : checked ? checked.value : 'studio';
    dress(name, kind);
    tally();
    announce({ name: name, kind: own || kind });
    if (restTitle) restTitle.textContent = name || defName;
    show('app');
    live.textContent = '';
    appName.setAttribute('tabindex', '-1');
    window.setTimeout(() => focusIn(appName), 60);
  });

  // As they type, the name on the board becomes theirs, letter by letter.
  const askTitle = leaf.querySelector('.desk-ask .leaf-name');
  const restTitle = leaf.querySelector('.desk-rest .leaf-name');
  nameField.addEventListener('input', () => {
    const v = nameField.value.trim();
    if (askTitle) askTitle.textContent = v || startName;
  });

  // Typing your own word clears the chosen kind, and choosing a kind clears the word.
  ownField.addEventListener('input', () => {
    form.querySelectorAll('input[name="kind"]').forEach((r) => {
      r.dataset.dim = ownField.value.trim() ? '1' : '';
    });
  });
  form.querySelectorAll('input[name="kind"]').forEach((r) => {
    r.addEventListener('change', () => {
      ownField.value = '';
      r.dataset.dim = '';
    });
  });

  leaf.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && leaf.dataset.desk === 'ask') {
      show('rest');
      window.setTimeout(() => focusIn(opener), 60);
    }
  });

  root.addEventListener('click', (event) => {
    const control = event.target.closest('[data-action]');
    if (!control || !root.contains(control)) return;

    const action = control.dataset.action;

    if (action === 'reset') {
      // Bookings go back; their name and kind of work stay, and the tile carries them.
      rows.forEach((row, i) => {
        paint(i, start[i].state);
      });
      tally();
      show('rest');
      live.textContent = '';
      window.setTimeout(() => focusIn(opener), 60);
      return;
    }

    const index = rows.indexOf(control.closest('.slot'));
    if (index < 0) return;

    if (action === 'book') {
      paint(index, 'mine');
      live.textContent = start[index].time + ' booked.';
    } else if (action === 'undo') {
      paint(index, 'free');
      live.textContent = start[index].time + ' free again.';
    }
    tally();
  });
}
