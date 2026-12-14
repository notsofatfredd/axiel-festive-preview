const root = document.querySelector('[data-piece="index"]');

if (root) {
  const rows = Array.from(root.querySelectorAll('.piece-row'));
  const filters = Array.from(root.querySelectorAll('.piece-filter'));
  const count = root.querySelector('.piece-count');
  const live = root.querySelector('.piece-live');
  const empty = root.querySelector('.piece-empty');
  const reset = root.querySelector('.piece-reset');
  const LABEL = { 'fix-first': 'Fix first', 'fix-next': 'Fix next', fine: 'Fine' };
  let show = 'all';

  const countOf = (level) => rows.filter((r) => r.dataset.level === level).length;

  const updateCount = () => {
    count.textContent =
      countOf('fix-first') + ' to fix first, ' +
      countOf('fix-next') + ' to fix next, ' +
      countOf('fine') + ' fine';
  };

  const setLevel = (row, level) => {
    row.dataset.level = level;
    row.querySelector('.piece-level').textContent = LABEL[level];
    row.querySelector('.piece-mark').hidden = level === 'fine';
  };

  const applyFilter = () => {
    rows.forEach((r) => {
      r.hidden = !(show === 'all' || r.dataset.level === show);
    });
    filters.forEach((f) => {
      f.setAttribute('aria-pressed', String(f.dataset.show === show));
    });
    empty.hidden = rows.some((r) => !r.hidden);

    /* One rust mark per piece: the first visible "Fix first" finding. */
    rows.forEach((r) => r.removeAttribute('data-attention'));
    const attention = rows.find((r) => !r.hidden && r.dataset.level === 'fix-first');
    if (attention) attention.setAttribute('data-attention', '');
    fit();
  };

  // The list is a window onto the findings. It always ends on a whole row, with a soft edge where more follow.
  const list = root.querySelector('.piece-list');
  const fit = () => {
    if (!list) return;
    list.style.height = '';
    list.dataset.fit = 'all';
    const avail = list.clientHeight;
    const shown = rows.filter((r) => !r.hidden);
    if (!shown.length || !avail) return;
    const last = shown[shown.length - 1];
    if (last.offsetTop + last.offsetHeight <= avail) return;
    list.dataset.fit = 'more';
    let edge = 0;
    shown.forEach((r) => {
      const b = r.offsetTop + r.offsetHeight;
      if (b <= avail - 2) edge = b;
    });
    if (edge) list.style.height = edge + 'px';
  };
  window.addEventListener('resize', fit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  const holder = list && list.closest('.board');
  if (holder && typeof ResizeObserver === 'function') new ResizeObserver(fit).observe(holder);
  else fit();

  filters.forEach((f) => {
    f.addEventListener('click', () => {
      show = f.dataset.show;
      applyFilter();
    });
  });

  rows.forEach((row) => {
    row.querySelector('.piece-mark').addEventListener('click', () => {
      setLevel(row, 'fine');
      updateCount();
      applyFilter();

      const i = rows.indexOf(row);
      const target =
        !row.hidden ? row :
        rows.slice(i + 1).find((r) => !r.hidden) ||
        rows.slice(0, i).reverse().find((r) => !r.hidden) ||
        empty;
      target.focus();

      live.textContent = 'Marked fixed. ' + countOf('fix-first') + ' to fix first.';
    });
  });

  reset.addEventListener('click', () => {
    rows.forEach((r) => setLevel(r, r.dataset.start));
    show = 'all';
    applyFilter();
    updateCount();
    live.textContent = 'Back to the starting list.';
  });
}
