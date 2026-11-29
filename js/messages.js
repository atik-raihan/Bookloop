/* messages.js - the chat page.

   A "thread" is one conversation about one book between one buyer and the
   book's seller. Its key is "bookId:buyerId".

   Two ways in:
     messages.html?book=BOOK_ID     -> start (or reopen) a chat about that book
     messages.html?thread=KEY       -> open an existing chat
   With neither, the newest chat opens (on a wide screen). */

(async function () {
  const user = await initPage('messages');
  if (!requireLogin(user)) return;

  const layout = $('#chat-layout');
  const list = $('#thread-list');
  const pane = $('#chat-pane');

  let active = null;            // { bookId, buyerId } or null
  let booksById = {};
  let usersById = {};
  let log = null;               // the scrolling message box of the open chat

  const keyOf = (a) => Store.threadKey(a.bookId, a.buyerId);

  /* ---------- which chat is open? ---------- */
  const params = getQuery();
  if (params.get('book')) {
    const b = await Store.getBook(params.get('book'));
    if (b && b.sellerId !== user.id) active = { bookId: b.id, buyerId: user.id };
  } else if (params.get('thread')) {
    const [bookId, buyerId] = params.get('thread').split(':');
    if (bookId && buyerId) active = { bookId, buyerId };
  }

  async function loadLookups() {
    const [books, users] = await Promise.all([Store.getBooks({ includeSold: true }), Store.getUsersMap()]);
    booksById = Object.fromEntries(books.map((b) => [b.id, b]));
    usersById = users;
  }

  function otherPerson(bookId, buyerId) {
    const book = booksById[bookId];
    if (!book) return null;
    return usersById[user.id === buyerId ? book.sellerId : buyerId] || null;
  }

  /* ---------- left column: all chats ---------- */
  async function renderList() {
    const threads = await Store.getThreads();

    // A brand-new chat has no messages yet, so show it at the top as a draft.
    if (active && !threads.some((t) => t.key === keyOf(active))) {
      const book = booksById[active.bookId];
      if (book) threads.unshift({ key: keyOf(active), bookId: active.bookId, buyerId: active.buyerId, draft: true, last: null });
    }

    if (!threads.length) {
      list.replaceChildren(h('p', { class: 'hint thread-empty' }, 'No chats yet.'));
      return threads;
    }

    list.replaceChildren(...threads.map((t) => {
      const book = booksById[t.bookId];
      const other = otherPerson(t.bookId, t.buyerId);
      return h('button', {
        type: 'button',
        class: `thread-item${t.unread ? ' unread' : ''}`,
        'aria-current': active && t.key === keyOf(active) ? 'true' : 'false',
        onclick: () => openThread({ bookId: t.bookId, buyerId: t.buyerId })
      },
        h('span', { class: 'thread-top' },
          h('span', { class: 'thread-name' }, t.unread ? h('span', { class: 'dot', 'aria-label': 'Unread' }) : null, other ? other.name : 'Someone'),
          h('span', { class: 'thread-time' }, t.last ? timeAgo(t.last.at) : 'new')),
        h('span', { class: 'thread-book' }, book ? book.title : 'Removed book'),
        h('span', { class: 'thread-last' }, t.last ? `${t.last.from === user.id ? 'You: ' : ''}${t.last.text}` : 'Say hello'));
    }));
    return threads;
  }

  /* ---------- right column: the open chat ---------- */
  function emptyPane(title, text) {
    pane.replaceChildren(
      h('div', { class: 'chat-empty' },
        h('p', { class: 'hand' }, title),
        h('p', null, text),
        h('a', { class: 'btn btn-ink', href: 'browse.html' }, 'Browse books')));
  }

  async function openThread(next) {
    active = next;
    log = null;
    setUrl(`messages.html?thread=${encodeURIComponent(keyOf(active))}`);

    const book = booksById[active.bookId];
    const other = otherPerson(active.bookId, active.buyerId);
    if (!book || !other) { emptyPane('That chat is gone.', 'The book may have been removed.'); layout.classList.add('view-chat'); return; }

    const iAmBuyer = user.id === active.buyerId;
    const input = h('input', { id: 'chat-input', type: 'text', maxlength: '1000', autocomplete: 'off', placeholder: 'Write a message', 'aria-label': 'Message' });

    const replies = (iAmBuyer ? CONFIG.quickRepliesBuyer : CONFIG.quickRepliesSeller).map((text) =>
      h('button', { type: 'button', class: 'chip-btn', onclick: () => { input.value = text; input.focus(); } }, text));

    log = h('div', { class: 'chat-log', role: 'log', 'aria-live': 'polite', 'aria-label': `Messages with ${other.name}` });

    pane.replaceChildren(
      h('div', { class: 'chat-head' },
        h('button', {
          type: 'button', class: 'btn btn-small back',
          onclick: () => { layout.classList.remove('view-chat'); setUrl('messages.html'); }
        }, icon('back'), h('span', { class: 'sr-only' }, 'Back to all chats')),
        h('div', { class: 'meta' },
          h('h2', null, other.name),
          h('a', { href: `book.html?id=${encodeURIComponent(book.id)}` }, `${book.title}, ${money(book.price)}`))),
      log,
      h('div', { class: 'quick-replies' }, replies),
      h('form', {
        class: 'chat-form', autocomplete: 'off',
        onsubmit: async (e) => {
          e.preventDefault();
          const text = input.value.trim();
          if (!text) return;
          try {
            await Store.sendMessage({ bookId: active.bookId, buyerId: active.buyerId, text });
            input.value = '';
            await refresh(true);
          } catch (err) {
            toast(err.message);
          }
        }
      },
        input,
        h('button', { class: 'btn btn-ink btn-small', type: 'submit' }, icon('send', 18), 'Send'))
    );

    layout.classList.add('view-chat');
    await refresh(true);
  }

  async function updateLog(forceScroll) {
    if (!active || !log) return;
    const msgs = await Store.getMessages(active.bookId, active.buyerId);
    const nearBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 80;

    if (!msgs.length) {
      const book = booksById[active.bookId];
      log.replaceChildren(h('div', { class: 'chat-empty' },
        h('p', { class: 'hand' }, 'Say hello'),
        h('p', null, `Ask about "${book.title}", or pick a quick message below.`)));
    } else {
      log.replaceChildren(...msgs.map((m) =>
        h('div', { class: `msg${m.from === user.id ? ' me' : ''}` }, m.text, h('time', { datetime: new Date(m.at).toISOString() }, clockTime(m.at)))));
    }
    if (forceScroll || nearBottom) log.scrollTop = log.scrollHeight;

    // Looking at a chat means you have read it.
    await Store.markRead(active.bookId, active.buyerId);
    refreshBadge();
  }

  async function refresh(forceScroll) {
    await loadLookups();
    await updateLog(forceScroll);
    await renderList();
  }

  /* ---------- start ---------- */
  await loadLookups();
  let threads = await renderList();

  if (!active && threads.length && window.matchMedia('(min-width: 861px)').matches) {
    active = { bookId: threads[0].bookId, buyerId: threads[0].buyerId };
  }

  if (active) {
    await openThread(active);
    // On a phone, opening from a link should show the chat; the list is one tap back.
  } else if (!threads.length) {
    emptyPane('No chats yet.', 'Find a book you like and tap "Message the seller".');
  } else {
    emptyPane('Pick a chat', 'Choose a conversation on the left.');
  }

  // If the same account has another tab open, new messages show up here too.
  window.addEventListener('storage', (e) => {
    if (e.key === Store.KEYS.messages) refresh(false);
  });
})();
