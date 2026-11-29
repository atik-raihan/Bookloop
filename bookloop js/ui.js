/* ui.js
   Small helpers that every page uses: building HTML safely, the header and
   footer, book cards, toasts, formatting. */

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

/* h('div', {class: 'x'}, 'text', childElement)  ->  a real DOM element.
   We build pages with this instead of innerHTML + string templates, because
   textContent can never run someone else's code. If a user types
   <script> as their book title, it simply shows up as text. */
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === false || v == null) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

/* ---------- icons (static strings only, never user text) ---------- */

const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L3 20l1-4.6A8 8 0 1 1 21 12z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  pencil: '<path d="M4 20l4-1 11-11-3-3L5 16z"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>',
  send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>'
};

function icon(name, size = 18) {
  const span = document.createElement('span');
  span.className = 'icon';
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;
  return span;
}

/* ---------- formatting ---------- */

function money(n) {
  return CONFIG.currency + Math.round(Number(n) || 0).toLocaleString('en-IN');
}

function savingPercent(book) {
  return Math.round((1 - book.price / book.original) * 100);
}

function conditionOf(key) {
  return CONFIG.conditions.find((c) => c.key === key) || CONFIG.conditions[1];
}

function timeAgo(ts) {
  const s = Math.max(0, (Date.now() - ts) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} d ago`;
  return new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function clockTime(ts) {
  return new Date(ts).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit' });
}

function getQuery() {
  return new URLSearchParams(location.search);
}

/* Change the address bar without reloading. Wrapped in try/catch because
   some embedded previews don't allow it, and the page works fine without. */
function setUrl(url) {
  try { history.replaceState(null, '', url); } catch (e) { /* ignore */ }
}

/* ---------- toast ---------- */

function toast(message) {
  let box = $('#toasts');
  if (!box) {
    box = h('div', { id: 'toasts', class: 'toasts', role: 'status', 'aria-live': 'polite' });
    document.body.append(box);
  }
  const t = h('div', { class: 'toast' }, message);
  box.append(t);
  setTimeout(() => t.remove(), 4200);
}

/* ---------- the book cover ---------- */

const COVER_COLORS = ['#E8C77A', '#9EB6C4', '#91B49B', '#B9A7C7', '#D2A27C', '#ECDCBC'];

function hashText(text) {
  let n = 0;
  for (const ch of text) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  return n;
}

/* If the seller uploaded a photo, show it. If not, draw a cover from the
   title so the page never has an ugly empty grey box. The colour and the
   pattern come from the title, so the same book always looks the same. */
function coverEl(book, big) {
  if (book.photos && book.photos.length) {
    return h('img', { class: 'photo', src: book.photos[0], alt: `Photo of ${book.title}`, loading: 'lazy' });
  }
  const n = hashText(book.title + (book.author || ''));
  return h('div',
    { class: `gen-cover p${n % 3}${big ? ' big' : ''}`, style: `--c:${COVER_COLORS[n % COVER_COLORS.length]}`, 'aria-hidden': 'true' },
    h('span', { class: 'gc-dept' }, book.dept),
    h('span', { class: 'gc-title' }, book.title),
    h('span', { class: 'gc-author' }, book.author || '')
  );
}

function bookCard(book, seller) {
  const saving = savingPercent(book);
  return h('article', { class: 'book-card' },
    h('div', { class: 'card-media' },
      coverEl(book),
      book.status === 'sold' ? h('span', { class: 'stamp' }, 'Sold') : null),
    h('div', { class: 'card-body' },
      h('div', { class: 'chips' },
        h('span', { class: 'chip' }, book.dept),
        h('span', { class: `chip cond-${book.condition}` }, conditionOf(book.condition).label)),
      h('h3', { class: 'card-title' },
        h('a', { href: `book.html?id=${encodeURIComponent(book.id)}` }, book.title)),
      book.author ? h('p', { class: 'card-author' }, book.author) : null,
      h('div', { class: 'price-row' },
        h('span', { class: 'price' }, money(book.price)),
        h('s', { class: 'was' }, money(book.original)),
        saving > 0 ? h('span', { class: 'save' }, `${saving}% off`) : null),
      seller ? h('p', { class: 'card-seller' }, `${seller.name}, semester ${book.semester}. Listed ${timeAgo(book.createdAt)}`) : null)
  );
}

/* ---------- login gate ---------- */

function requireLogin(user) {
  if (user) return true;
  const here = location.pathname.split('/').pop() + location.search;
  location.replace(`auth.html?next=${encodeURIComponent(here)}#login`);
  return false;
}

/* ---------- header and footer ---------- */

function logoMark() {
  const wrap = document.createElement('span');
  wrap.className = 'logo-mark';
  wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML =
    '<svg viewBox="0 0 40 40" width="40" height="40"><circle cx="20" cy="20" r="18" fill="#1A1A2E"/>' +
    '<g transform="translate(8 8)" fill="none" stroke="#FFD84D" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/></g></svg>';
  return wrap;
}

async function refreshBadge() {
  const badge = $('#nav-badge');
  if (!badge) return;
  const n = await Store.unreadCount();
  badge.textContent = String(n);
  badge.hidden = n === 0;
  badge.setAttribute('aria-label', `${n} unread`);
}

function renderHeader(active, user) {
  const link = (href, label, key, extra) =>
    h('a', { href, 'aria-current': active === key ? 'page' : null }, label, extra);

  const nav = h('nav', { id: 'site-nav', class: 'nav', 'aria-label': 'Main' },
    link('browse.html', 'Browse', 'browse'),
    link('sell.html', 'Sell a book', 'sell'),
    user ? link('messages.html', 'Messages', 'messages', h('span', { class: 'badge', id: 'nav-badge', hidden: true }, '0')) : null,
    user ? link('profile.html', 'My shelf', 'profile') : null,
    user
      ? h('button', {
          class: 'btn btn-small', type: 'button',
          onclick: async () => { await Store.logout(); location.href = 'index.html'; }
        }, 'Log out')
      : [link('auth.html#login', 'Log in', 'login'), h('a', { class: 'btn btn-ink btn-small', href: 'auth.html#signup' }, 'Sign up')]
  );

  const toggle = h('button', {
    class: 'nav-toggle btn btn-small', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'site-nav',
    onclick: () => {
      const open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    }
  }, icon('menu'), h('span', { class: 'sr-only' }, 'Menu'));

  $('#site-header').className = 'site-header';
  $('#site-header').replaceChildren(
    h('div', { class: 'wrap header-row' },
      h('a', { class: 'logo', href: 'index.html' }, logoMark(), CONFIG.siteName),
      toggle, nav)
  );
}

function renderFooter() {
  const footer = $('#site-footer');
  if (!footer) return;
  footer.className = 'site-footer';
  footer.replaceChildren(
    h('div', { class: 'wrap footer-row' },
      h('div', { class: 'footer-brand' },
        h('p', { class: 'footer-logo' }, CONFIG.siteName),
        h('p', { class: 'hand' }, `Made by ${CONFIG.builtBy} for ${CONFIG.college}`)),
      h('p', { class: 'footer-note' },
        'Meet in a public place on campus and check the book before you pay. In this demo, accounts, listings and chats are saved only in your own browser.'),
      h('nav', { class: 'footer-links', 'aria-label': 'Footer' },
        h('a', { href: 'browse.html' }, 'Browse books'),
        h('a', { href: 'sell.html' }, 'Sell a book'))
    )
  );
}

/* Every page calls this first. It loads the sample data, finds who is logged
   in, draws the header and footer, and returns the user (or null). */
async function initPage(active) {
  await Store.seed();
  const user = await Store.currentUser();
  renderHeader(active, user);
  renderFooter();
  if (user) refreshBadge();
  return user;
}
