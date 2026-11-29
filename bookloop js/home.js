/* home.js - the front page */

(async function () {
  const user = await initPage('home');

  $('#college-line').textContent = `built for ${CONFIG.college} students`;
  $$('.cur').forEach((el) => { el.textContent = CONFIG.currency; });

  // If you're already logged in, the big button should take you to the sell form.
  if (user) {
    const cta = $('#cta-main');
    cta.textContent = 'List a book';
    cta.setAttribute('href', 'sell.html');
  }

  /* ---------- the price calculator ---------- */
  const original = $('#calc-original');
  const percent = $('#calc-percent');
  const shopPct = Math.round(CONFIG.shopRate * 100);

  $('#calc-shop-label').textContent = `The shop pays about ${shopPct}%`;

  function recalc() {
    const o = Math.max(0, Number(original.value) || 0);
    const p = Number(percent.value);
    const shop = Math.round(o * CONFIG.shopRate);
    const you = Math.round((o * p) / 100);

    $('#calc-pct').textContent = p + '%';
    $('#calc-shop').textContent = money(shop);
    $('#calc-you').textContent = money(you);
    $('#calc-shop-bar').style.width = shopPct + '%';
    $('#calc-you-bar').style.width = p + '%';
    $('#calc-diff').textContent = o > 0
      ? `That is ${money(you - shop)} more in your pocket.`
      : 'Type what the book cost when it was new.';
  }
  original.addEventListener('input', recalc);
  percent.addEventListener('input', recalc);
  recalc();

  /* ---------- latest listings ---------- */
  const [books, users] = await Promise.all([Store.getBooks(), Store.getUsersMap()]);
  const grid = $('#shelf-grid');
  if (books.length === 0) {
    grid.replaceChildren(h('p', { class: 'hand' }, 'No books yet. Be the first to list one.'));
  } else {
    grid.replaceChildren(...books.slice(0, 8).map((b) => bookCard(b, users[b.sellerId])));
  }
})();
