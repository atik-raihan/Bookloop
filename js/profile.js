/* profile.js - "My shelf": your listings, mark as sold, edit, delete */

(async function () {
  const user = await initPage('profile');
  if (!requireLogin(user)) return;

  const root = $('#profile-root');
  const sum = (arr) => arr.reduce((a, b) => a + b, 0);

  function miniCover(book) {
    if (book.photos.length) return h('img', { class: 'mini-photo', src: book.photos[0], alt: '' });
    const n = hashText(book.title + (book.author || ''));
    return h('div', { class: `gen-cover mini p${n % 3}`, style: `--c:${COVER_COLORS[n % COVER_COLORS.length]}`, 'aria-hidden': 'true' },
      h('span', { class: 'gc-title' }, book.title));
  }

  function row(book, onChange) {
    const isSold = book.status === 'sold';
    const act = async (fn, message) => {
      try { await fn(); toast(message); await onChange(); } catch (err) { toast(err.message); }
    };

    return h('li', { class: 'row-item' },
      h('div', { class: 'row-thumb' }, miniCover(book)),
      h('div', null,
        h('h3', null, h('a', { href: `book.html?id=${encodeURIComponent(book.id)}` }, book.title)),
        h('p', { class: 'row-meta' }, `${money(book.price)} (new ${money(book.original)}). ${conditionOf(book.condition).label}. Listed ${timeAgo(book.createdAt)}`)),
      h('div', { class: 'row-actions' },
        !isSold ? h('a', { class: 'btn btn-small', href: `sell.html?edit=${encodeURIComponent(book.id)}` }, icon('pencil', 18), 'Edit') : null,
        h('button', {
          type: 'button', class: 'btn btn-small btn-yellow',
          onclick: () => act(() => Store.setStatus(book.id, isSold ? 'available' : 'sold'), isSold ? 'Back on the shelf.' : 'Marked as sold.')
        }, isSold ? 'Put back on sale' : icon('check', 18), isSold ? null : 'Mark as sold'),
        h('button', {
          type: 'button', class: 'btn btn-small btn-danger',
          onclick: (e) => {
            // The viewer may block confirm(), so the button asks twice instead.
            const btn = e.currentTarget;
            if (btn.dataset.sure !== '1') {
              btn.dataset.sure = '1';
              btn.textContent = 'Tap again to delete';
              setTimeout(() => { btn.dataset.sure = ''; btn.replaceChildren(icon('trash', 18), 'Delete'); }, 3500);
              return;
            }
            act(() => Store.deleteBook(book.id), 'Listing deleted.');
          }
        }, icon('trash', 18), 'Delete')));
  }

  async function render() {
    const mine = await Store.booksBySeller(user.id, { includeSold: true });
    const forSale = mine.filter((b) => b.status === 'available');
    const sold = mine.filter((b) => b.status === 'sold');
    const earned = sum(sold.map((b) => b.price));
    const shopWouldPay = Math.round(sum(sold.map((b) => b.original)) * CONFIG.shopRate);

    const nodes = [];

    nodes.push(h('section', { class: 'me-card paper' },
      h('div', null,
        h('h1', null, user.name),
        h('p', { class: 'sub' }, `${user.dept}, semester ${user.semester}. ${user.email}`)),
      h('div', { class: 'buy-actions profile-actions' },
        h('a', { class: 'btn btn-ink', href: 'sell.html' }, icon('plus'), 'List a book'),
        h('a', { class: 'btn', href: 'messages.html' }, icon('chat'), 'Messages'))));

    nodes.push(sold.length
      ? h('div', { class: 'earn' },
          h('p', null, 'You have sold ', h('strong', null, `${sold.length} ${sold.length === 1 ? 'book' : 'books'}`), ' for ', h('strong', null, money(earned)), '.'),
          h('p', null, `The shop would have paid about ${money(shopWouldPay)}. That is ${money(earned - shopWouldPay)} more for you.`))
      : h('div', { class: 'earn earn-empty' },
          h('p', null, 'When you mark a book as sold, this box shows how much more you made than the shop would have paid.')));

    nodes.push(h('section', { class: 'shelf-section', 'aria-labelledby': 'for-sale-title' },
      h('h2', { id: 'for-sale-title' }, `For sale (${forSale.length})`),
      forSale.length
        ? h('ul', { class: 'rows' }, ...forSale.map((b) => row(b, render)))
        : h('div', { class: 'empty paper' },
            h('p', { class: 'hand' }, 'Your shelf is empty.'),
            h('p', null, 'List last semester\'s books before they get forgotten.'),
            h('a', { class: 'btn btn-ink', href: 'sell.html' }, 'Sell a book'))));

    if (sold.length) {
      nodes.push(h('section', { class: 'shelf-section', 'aria-labelledby': 'sold-title' },
        h('h2', { id: 'sold-title' }, `Sold (${sold.length})`),
        h('ul', { class: 'rows' }, ...sold.map((b) => row(b, render)))));
    }

    nodes.push(h('details', { class: 'demo-tools' },
      h('summary', null, 'Demo tools'),
      h('p', null, 'Everything in this demo is saved in your browser only. This puts the sample books, sample accounts and sample chat back the way they started, and removes anything you added.'),
      h('button', {
        type: 'button', class: 'btn btn-small btn-danger',
        onclick: async () => { await Store.resetDemo(); location.href = 'index.html'; }
      }, 'Reset demo data')));

    root.replaceChildren(...nodes);
    refreshBadge();
  }

  await render();
})();
