/* store.js
   THE DATA LAYER. This is the "pretend backend".

   Right now every function saves to the browser's localStorage, so the site
   works with no server. Every function is `async` and returns a Promise on
   purpose: next semester, when you build the real backend, you only rewrite
   the inside of these functions to call fetch('/api/...') instead.
   No page script needs to change.

   Backend plan (example, adjust to your stack):
     signup / login / logout   ->  POST /api/signup, /api/login, /api/logout
     getBooks / getBook        ->  GET  /api/books, /api/books/:id
     addBook / updateBook      ->  POST /api/books, PUT /api/books/:id
     sendMessage / getThreads  ->  POST /api/messages, GET /api/threads

   Note: the checks in this file (valid price, who owns a book) are repeated
   on purpose. Real validation must live on the server, because anyone can
   open the browser console and bypass the page. */

const Store = (() => {
  const KEYS = {
    users: 'bookloop.users',
    books: 'bookloop.books',
    messages: 'bookloop.messages',
    reads: 'bookloop.reads',
    session: 'bookloop.session',
    seeded: 'bookloop.seeded.v1'
  };

  /* ---------- tiny localStorage helpers ---------- */

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      const err = new Error('The browser storage is full. Remove a photo or delete an old listing and try again.');
      err.code = 'STORAGE';
      throw err;
    }
  }

  const uid = () => Math.random().toString(36).slice(2, 10);
  const sessionId = () => read(KEYS.session, null);
  const threadKey = (bookId, buyerId) => `${bookId}:${buyerId}`;

  // Never hand a password (or other people's emails) to the pages.
  function publicUser(u, withEmail) {
    if (!u) return null;
    const out = { id: u.id, name: u.name, dept: u.dept, semester: u.semester, joined: u.joined };
    if (withEmail) out.email = u.email;
    return out;
  }

  /* ---------- sample data so the site is not empty on day one ---------- */

  const DAY = 24 * 60 * 60 * 1000;

  async function seed() {
    if (read(KEYS.seeded, false)) return;
    const now = Date.now();

    const users = [
      { id: 'u_antor', name: 'Antor', email: 'antor@demo.test', password: 'demo1234', dept: 'Computer Science', semester: 5, joined: now - 120 * DAY },
      { id: 'u_adil', name: 'Adil', email: 'adil@demo.test', password: 'demo1234', dept: 'Architecture', semester: 2, joined: now - 90 * DAY },
      { id: 'u_rohan', name: 'Rohan', email: 'rohan@demo.test', password: 'demo1234', dept: 'Talecommunicaton', semester: 4, joined: now - 60 * DAY }
    ];

    const mk = (id, sellerId, title, author, dept, semester, condition, original, price, description, spot, daysAgo) => ({
      id, sellerId, title, author, dept, semester, condition, original, price, description, spot,
      photos: [], status: 'available', createdAt: now - daysAgo * DAY
    });

    const books = [
      mk('b_demo1', 'u_nusrat', 'Advanced Engineering Mathematics', 'Erwin Kreyszig', 'CSE', 3, 'like-new', 1200, 600,
        'Used for one semester. Chapters 1 to 6 have light pencil notes that erase easily. Spine is still tight.', 'Library entrance', 0.2),
      mk('b_demo2', 'u_nusrat', 'Programming in ANSI C', 'E. Balagurusamy', 'CSE', 1, 'good', 650, 330,
        'All exercises are untouched. There is a coffee ring on the back cover, nothing inside.', 'Canteen', 1),
      mk('b_demo3', 'u_tania', 'Fundamentals of Electric Circuits', 'Alexander and Sadiku', 'EEE', 3, 'like-new', 1500, 800,
        'Bought new in January, used for the lab course. No highlighting at all.', 'Department corridor', 2),
      mk('b_demo4', 'u_rafi', 'Financial Accounting', 'Weygandt', 'BBA', 2, 'okay', 900, 400,
        'Highlighted in yellow and green. Two corners are bent. Every page is there.', 'Main gate', 3),
      mk('b_demo5', 'u_tania', 'Digital Logic and Computer Design', 'M. Morris Mano', 'EEE', 4, 'good', 950, 480,
        'Some solved problems in pencil. Comes with my handwritten summary of chapters 2 to 5.', "We'll decide in chat", 4),
      mk('b_demo6', 'u_rafi', 'Principles of Marketing', 'Philip Kotler', 'BBA', 3, 'like-new', 1000, 550,
        'I only used it for the first half. Looks brand new.', 'Library entrance', 6),
      mk('b_demo7', 'u_nusrat', 'Introduction to Algorithms', 'Cormen, Leiserson, Rivest, Stein', 'CSE', 4, 'good', 2200, 1100,
        'Heavy book, light use. A few pages have sticky-note flags that I will remove before we meet.', 'Library entrance', 8),
      mk('b_demo8', 'u_rafi', 'English Grammar in Use', 'Raymond Murphy', 'English', 1, 'okay', 500, 220,
        'Some exercises filled in with pencil. Answer key at the back is intact.', 'Canteen', 10),
      mk('b_demo9', 'u_tania', 'Physics for Scientists and Engineers', 'Serway and Jewett', 'Science', 2, 'worn', 1400, 520,
        'Well used. The cover is peeling but every page is readable.', 'Department corridor', 12)
    ];

    const messages = [
      { id: 'm_demo1', bookId: 'b_demo1', buyerId: 'u_rafi', sellerId: 'u_nusrat', from: 'u_rafi', text: 'Hi! Is the Kreyszig still available?', at: now - 3 * 60 * 60 * 1000 },
      { id: 'm_demo2', bookId: 'b_demo1', buyerId: 'u_rafi', sellerId: 'u_nusrat', from: 'u_nusrat', text: 'Yes it is. I am free after 2pm at the library entrance.', at: now - 2 * 60 * 60 * 1000 },
      { id: 'm_demo3', bookId: 'b_demo1', buyerId: 'u_rafi', sellerId: 'u_nusrat', from: 'u_rafi', text: 'Perfect, see you there. I will bring cash.', at: now - 60 * 60 * 1000 }
    ];

    write(KEYS.users, users);
    write(KEYS.books, books);
    write(KEYS.messages, messages);
    write(KEYS.seeded, true);
  }

  async function resetDemo() {
    Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
    await seed();
  }

  /* ---------- accounts ---------- */

  async function signup({ name, email, password, dept, semester }) {
    name = String(name || '').trim().slice(0, 60);
    email = String(email || '').trim().toLowerCase();
    if (!name) throw new Error('Enter your name.');
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Enter a valid email address.');
    if (String(password || '').length < 6) throw new Error('Use a password with at least 6 characters.');
    if (!CONFIG.departments.includes(dept)) throw new Error('Pick your department.');
    if (!CONFIG.semesters.includes(Number(semester))) throw new Error('Pick your current semester.');

    const users = read(KEYS.users, []);
    if (users.some((u) => u.email === email)) throw new Error('That email already has an account. Log in instead.');

    // The real backend must store a HASH of the password (for example with bcrypt),
    // never the password itself. This is only a classroom demo.
    const user = { id: 'u_' + uid(), name, email, password, dept, semester: Number(semester), joined: Date.now() };
    users.push(user);
    write(KEYS.users, users);
    write(KEYS.session, user.id);
    return publicUser(user, true);
  }

  async function login(email, password) {
    email = String(email || '').trim().toLowerCase();
    const user = read(KEYS.users, []).find((u) => u.email === email);
    if (!user || user.password !== password) throw new Error('Wrong email or password.');
    write(KEYS.session, user.id);
    return publicUser(user, true);
  }

  async function logout() {
    localStorage.removeItem(KEYS.session);
  }

  async function currentUser() {
    const id = sessionId();
    if (!id) return null;
    return publicUser(read(KEYS.users, []).find((u) => u.id === id), true);
  }

  async function getUser(id) {
    return publicUser(read(KEYS.users, []).find((u) => u.id === id), false);
  }

  async function getUsersMap() {
    const map = {};
    read(KEYS.users, []).forEach((u) => { map[u.id] = publicUser(u, false); });
    return map;
  }

  /* ---------- books ---------- */

  function cleanBook(d) {
    const title = String(d.title || '').trim().slice(0, 120);
    if (!title) throw new Error('Add the book title.');
    const original = Number(d.original);
    const price = Number(d.price);
    if (!(original > 0)) throw new Error('Enter what the book cost when it was new.');
    if (!(price > 0)) throw new Error('Enter your asking price.');
    if (price > original) throw new Error('Your price is higher than the new price. Juniors would buy it new instead.');
    if (!CONFIG.departments.includes(d.dept)) throw new Error('Pick a department.');
    const semester = Number(d.semester);
    if (!CONFIG.semesters.includes(semester)) throw new Error('Pick the semester this book is for.');
    if (!CONFIG.conditions.some((c) => c.key === d.condition)) throw new Error('Pick the condition of the book.');

    return {
      title,
      author: String(d.author || '').trim().slice(0, 80),
      dept: d.dept,
      semester,
      condition: d.condition,
      original: Math.round(original),
      price: Math.round(price),
      description: String(d.description || '').trim().slice(0, 600),
      spot: String(d.spot || '').slice(0, 60),
      photos: (Array.isArray(d.photos) ? d.photos : [])
        .filter((p) => typeof p === 'string' && p.startsWith('data:image/'))
        .slice(0, 3)
    };
  }

  async function getBooks({ includeSold = false } = {}) {
    let books = read(KEYS.books, []);
    if (!includeSold) books = books.filter((b) => b.status === 'available');
    return books.sort((a, b) => b.createdAt - a.createdAt);
  }

  async function getBook(id) {
    return read(KEYS.books, []).find((b) => b.id === id) || null;
  }

  async function booksBySeller(sellerId, { includeSold = false } = {}) {
    return (await getBooks({ includeSold })).filter((b) => b.sellerId === sellerId);
  }

  async function addBook(data) {
    const me = sessionId();
    if (!me) throw new Error('Log in to list a book.');
    const books = read(KEYS.books, []);
    const book = { id: 'b_' + uid(), sellerId: me, ...cleanBook(data), status: 'available', createdAt: Date.now() };
    books.push(book);
    write(KEYS.books, books);
    return book;
  }

  async function updateBook(id, data) {
    const books = read(KEYS.books, []);
    const i = books.findIndex((b) => b.id === id);
    if (i < 0) throw new Error('That book is gone.');
    if (books[i].sellerId !== sessionId()) throw new Error('You can only edit your own listings.');
    books[i] = { ...books[i], ...cleanBook(data) };
    write(KEYS.books, books);
    return books[i];
  }

  async function setStatus(id, status) {
    const books = read(KEYS.books, []);
    const i = books.findIndex((b) => b.id === id);
    if (i < 0) throw new Error('That book is gone.');
    if (books[i].sellerId !== sessionId()) throw new Error('You can only change your own listings.');
    books[i].status = status === 'sold' ? 'sold' : 'available';
    write(KEYS.books, books);
    return books[i];
  }

  async function deleteBook(id) {
    const books = read(KEYS.books, []);
    const book = books.find((b) => b.id === id);
    if (!book) return;
    if (book.sellerId !== sessionId()) throw new Error('You can only delete your own listings.');
    write(KEYS.books, books.filter((b) => b.id !== id));
    write(KEYS.messages, read(KEYS.messages, []).filter((m) => m.bookId !== id));
  }

  /* ---------- chat ---------- */

  async function sendMessage({ bookId, buyerId, text }) {
    const me = sessionId();
    if (!me) throw new Error('Log in to send messages.');
    const book = await getBook(bookId);
    if (!book) throw new Error('That book is no longer listed.');
    if (buyerId === book.sellerId) throw new Error("You can't message yourself about your own book.");
    if (me !== buyerId && me !== book.sellerId) throw new Error('This chat is not yours.');
    text = String(text || '').trim().slice(0, 1000);
    if (!text) throw new Error('Type a message first.');

    const messages = read(KEYS.messages, []);
    const msg = { id: 'm_' + uid(), bookId, buyerId, sellerId: book.sellerId, from: me, text, at: Date.now() };
    messages.push(msg);
    write(KEYS.messages, messages);
    await markRead(bookId, buyerId);
    return msg;
  }

  async function getMessages(bookId, buyerId) {
    const me = sessionId();
    return read(KEYS.messages, [])
      .filter((m) => m.bookId === bookId && m.buyerId === buyerId && (m.buyerId === me || m.sellerId === me))
      .sort((a, b) => a.at - b.at);
  }

  async function getThreads() {
    const me = sessionId();
    if (!me) return [];
    const mine = read(KEYS.messages, []).filter((m) => m.buyerId === me || m.sellerId === me);
    const reads = read(KEYS.reads, {})[me] || {};
    const books = read(KEYS.books, []);
    const map = new Map();

    for (const m of mine) {
      const key = threadKey(m.bookId, m.buyerId);
      const t = map.get(key) || { key, bookId: m.bookId, buyerId: m.buyerId, sellerId: m.sellerId, last: null, count: 0 };
      t.count += 1;
      if (!t.last || m.at >= t.last.at) t.last = m;
      map.set(key, t);
    }

    return [...map.values()]
      .filter((t) => books.some((b) => b.id === t.bookId))
      .map((t) => ({ ...t, unread: t.last.from !== me && t.last.at > (reads[t.key] || 0) }))
      .sort((a, b) => b.last.at - a.last.at);
  }

  async function markRead(bookId, buyerId) {
    const me = sessionId();
    if (!me) return;
    const reads = read(KEYS.reads, {});
    reads[me] = reads[me] || {};
    reads[me][threadKey(bookId, buyerId)] = Date.now();
    write(KEYS.reads, reads);
  }

  async function unreadCount() {
    return (await getThreads()).filter((t) => t.unread).length;
  }

  return {
    KEYS, threadKey, seed, resetDemo,
    signup, login, logout, currentUser, getUser, getUsersMap,
    getBooks, getBook, booksBySeller, addBook, updateBook, setStatus, deleteBook,
    sendMessage, getMessages, getThreads, markRead, unreadCount
  };
})();
