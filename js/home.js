/* home.js - the front page ("search first" layout) */

(async function () {
  const user = await initPage('home');

  $('#college-line').textContent = `Built for ${CONFIG.college} students.`;

  const shopPct = Math.round(CONFIG.shopRate * 100);
  $('#shop-line').textContent = `The shop pays about ${shopPct}%. You can ask for 50%.`;

  // One chip per department. Each opens the browse page already filtered.
  $('#dept-chips').append(...CONFIG.departments.map((d) =>
    h('a', { href: `browse.html?dept=${encodeURIComponent(d)}` }, d)));

  /* ---------- newest listings ---------- */
  const [books, users] = await Promise.all([Store.getBooks(), Store.getUsersMap()]);
  const forSale = books.filter((b) => b.status !== 'sold');
  const grid = $('#shelf-grid');

  $('#book-count').textContent = forSale.length ? `(${forSale.length})` : '';

  if (forSale.length === 0) {
    grid.replaceChildren(h('p', { class: 'hand' }, 'No books yet. Be the first to list one.'));
  } else {
    grid.replaceChildren(...forSale.slice(0, 8).map((b) => bookCard(b, users[b.sellerId])));
  }
})();
