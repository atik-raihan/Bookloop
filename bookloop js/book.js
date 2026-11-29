/* book.js - one book's page (book.html?id=...) */

(async function () {
  const user = await initPage('browse');
  const root = $('#book-root');
  const id = getQuery().get('id');
  const book = id ? await Store.getBook(id) : null;

  if (!book) {
    document.title = `Book not found | ${CONFIG.siteName}`;
    root.replaceChildren(
      h('div', { class: 'empty paper book-not-found' },
        h('p', { class: 'hand' }, 'That book is gone.'),
        h('p', null, 'It may have been sold, or the seller removed it.'),
        h('a', { class: 'btn btn-ink', href: 'browse.html' }, 'Browse other books'))
    );
    return;
  }

  const [seller, sellerBooks] = await Promise.all([Store.getUser(book.sellerId), Store.booksBySeller(book.sellerId)]);
  document.title = `${book.title} | ${CONFIG.siteName}`;

  const cond = conditionOf(book.condition);
  const saving = savingPercent(book);
  const shopOffer = Math.round(book.original * CONFIG.shopRate);
  const isMine = !!user && user.id === book.sellerId;

  /* ---------- left: photos or the drawn cover ---------- */
  const stage = h('div', { class: 'stage paper' });
  const gallery = h('div', null, stage);

  if (book.photos.length) {
    const main = h('img', { class: 'photo', src: book.photos[0], alt: `Photo 1 of ${book.title}` });
    stage.append(main);
    if (book.photos.length > 1) {
      const thumbs = h('div', { class: 'thumbs', role: 'group', 'aria-label': 'More photos' });
      book.photos.forEach((src, i) => {
        const btn = h('button', {
          type: 'button', 'aria-label': `Show photo ${i + 1}`, 'aria-current': i === 0 ? 'true' : 'false',
          onclick: () => {
            main.src = src;
            main.alt = `Photo ${i + 1} of ${book.title}`;
            $$('button', thumbs).forEach((b, j) => b.setAttribute('aria-current', String(j === i)));
          }
        }, h('img', { src, alt: '' }));
        thumbs.append(btn);
      });
      gallery.append(thumbs);
    }
  } else {
    stage.append(coverEl(book, true));
    gallery.append(h('p', { class: 'hint photo-hint' }, 'The seller has not added a photo. Ask for one in the chat.'));
  }

  /* ---------- buttons depend on who is looking ---------- */
  let actions;
  if (book.status === 'sold') {
    actions = [h('span', { class: 'chip sold-status' }, 'This book has been sold'),
               h('a', { class: 'btn', href: 'browse.html' }, 'Browse other books')];
  } else if (isMine) {
    actions = [h('a', { class: 'btn btn-ink', href: `sell.html?edit=${encodeURIComponent(book.id)}` }, icon('pencil'), 'Edit listing'),
               h('a', { class: 'btn', href: 'profile.html' }, 'Go to my shelf')];
  } else if (user) {
    actions = [h('a', { class: 'btn btn-ink', href: `messages.html?book=${encodeURIComponent(book.id)}` }, icon('chat'), 'Message the seller')];
  } else {
    const next = encodeURIComponent(`book.html?id=${book.id}`);
    actions = [h('a', { class: 'btn btn-ink', href: `auth.html?next=${next}#login` }, 'Log in to message the seller')];
  }

  /* ---------- right: the details ---------- */
  const info = h('div', { class: 'book-info' },
    h('h1', null, book.title),
    book.author ? h('p', { class: 'by' }, `by ${book.author}`) : null,
    h('div', { class: 'chips' },
      h('span', { class: 'chip' }, book.dept),
      h('span', { class: 'chip' }, `Semester ${book.semester}`),
      h('span', { class: `chip cond-${book.condition}` }, cond.label)),

    h('div', { class: 'book-price' },
      h('span', { class: 'price' }, money(book.price)),
      h('s', { class: 'was' }, money(book.original)),
      saving > 0 ? h('span', { class: 'save' }, `${saving}% off the new price`) : null),
    h('p', { class: 'shop-compare' }, `the shop would pay about ${money(shopOffer)} for it`),

    h('dl', { class: 'facts paper' },
      h('dt', null, 'Condition'), h('dd', null, `${cond.label}. ${cond.hint}`),
      h('dt', null, 'Meet at'), h('dd', null, book.spot || "We'll decide in chat"),
      h('dt', null, 'Listed'), h('dd', null, timeAgo(book.createdAt))),

    book.description ? h('p', { class: 'desc' }, book.description) : null,

    seller ? h('div', { class: 'seller-box paper' },
      h('span', { class: 'avatar', 'aria-hidden': 'true' }, seller.name.charAt(0).toUpperCase()),
      h('div', null,
        h('p', null, h('strong', null, isMine ? `${seller.name} (you)` : seller.name)),
        h('p', { class: 'sub' }, `${seller.dept}, semester ${seller.semester}. Member since ${new Date(seller.joined).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}`))) : null,

    h('div', { class: 'buy-actions' }, actions)
  );

  root.replaceChildren(h('div', { class: 'book-page' }, gallery, info));

  /* ---------- more from this seller ---------- */
  const others = sellerBooks.filter((b) => b.id !== book.id && b.status === 'available').slice(0, 3);
  if (others.length && seller) {
    $('#more-title').textContent = `More from ${seller.name}`;
    $('#more-grid').replaceChildren(...others.map((b) => bookCard(b, seller)));
    $('#more').hidden = false;
  }
})();
