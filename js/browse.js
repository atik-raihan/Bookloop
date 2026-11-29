/* browse.js - search, filter and sort the listings.
   All the filtering happens in the browser: we load every available book once,
   then re-run a filter over that list each time something changes. */

(async function () {
  await initPage('browse');
  const [books, users] = await Promise.all([Store.getBooks(), Store.getUsersMap()]);

  const form = $('#filters');
  const grid = $('#grid');

  // Fill the dropdowns and condition checkboxes from CONFIG.
  function fillSelect(select, firstLabel, items) {
    select.replaceChildren(
      h('option', { value: '' }, firstLabel),
      ...items.map((i) => h('option', { value: i.value }, i.label))
    );
  }
  fillSelect($('#f-dept'), 'All departments', CONFIG.departments.map((d) => ({ value: d, label: d })));
  fillSelect($('#f-sem'), 'Any semester', CONFIG.semesters.map((s) => ({ value: String(s), label: `Semester ${s}` })));

  $('#f-cond').replaceChildren(
    ...CONFIG.conditions.map((c) =>
      h('label', { class: 'check' },
        h('input', { type: 'checkbox', value: c.key }),
        h('span', null, c.label)))
  );

  // Links like browse.html?q=physics or ?dept=CSE pre-fill the filters.
  const params = getQuery();
  if (params.get('q')) $('#f-q').value = params.get('q');
  if (CONFIG.departments.includes(params.get('dept'))) $('#f-dept').value = params.get('dept');

  // On a phone, start with the filter panel closed so books come first.
  if (window.matchMedia('(max-width: 880px)').matches) $('#filters-details').open = false;

  function currentFilters() {
    return {
      q: $('#f-q').value.trim().toLowerCase(),
      dept: $('#f-dept').value,
      sem: $('#f-sem').value,
      conds: $$('#f-cond input:checked').map((i) => i.value),
      max: Number($('#f-max').value) || 0,
      sort: $('#f-sort').value
    };
  }

  function render() {
    const f = currentFilters();

    let list = books.filter((b) =>
      (!f.q || `${b.title} ${b.author} ${b.dept}`.toLowerCase().includes(f.q)) &&
      (!f.dept || b.dept === f.dept) &&
      (!f.sem || b.semester === Number(f.sem)) &&
      (!f.conds.length || f.conds.includes(b.condition)) &&
      (!f.max || b.price <= f.max)
    );

    if (f.sort === 'low') list.sort((a, b) => a.price - b.price);
    else if (f.sort === 'high') list.sort((a, b) => b.price - a.price);
    else if (f.sort === 'saving') list.sort((a, b) => savingPercent(b) - savingPercent(a));
    else list.sort((a, b) => b.createdAt - a.createdAt);

    $('#count').textContent = `${list.length} ${list.length === 1 ? 'book' : 'books'}`;
    grid.replaceChildren(...list.map((b) => bookCard(b, users[b.sellerId])));
    $('#empty').hidden = list.length > 0;
  }

  form.addEventListener('input', render);
  form.addEventListener('change', render);
  // The sort box sits outside the <form> in the page, so it needs its own listener.
  $('#f-sort').addEventListener('change', render);
  form.addEventListener('submit', (e) => e.preventDefault());
  $('#f-reset').addEventListener('click', () => {
    form.reset();
    render();
  });

  render();
})();
