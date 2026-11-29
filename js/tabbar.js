/* tabbar.js - the bottom tab bar you see on phones.
   Load it AFTER ui.js on every page. The CSS (mobile-b.css) hides it on
   wide screens, so on a laptop nothing changes. */

(function () {
  const page = location.pathname.split('/').pop() || 'index.html';
  if (page === 'auth.html') return;              // keep the log in page clean

  // Static SVG strings only, never user text.
  const ICON = {
    book: '<path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1-4 4-6 8-6s7 2 8 6"/>'
  };

  function svg(name, size, width) {
    const span = document.createElement('span');
    span.setAttribute('aria-hidden', 'true');
    span.style.display = 'inline-flex';
    span.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${ICON[name]}</svg>`;
    return span;
  }

  // [file, label, icon, pages that count as "you are here"]
  const tabs = [
    ['browse.html', 'Browse', 'book', ['index.html', 'browse.html', 'book.html', '']],
    ['messages.html', 'Messages', 'chat', ['messages.html']],
    ['sell.html', 'Sell a book', 'plus', ['sell.html']],
    ['profile.html', 'My shelf', 'user', ['profile.html']]
  ];

  const bar = h('nav', { class: 'tabbar', 'aria-label': 'Tabs' },
    tabs.map(([href, label, name, here]) => {
      const current = here.includes(page) ? 'page' : null;
      if (name === 'plus') {
        return h('a', { class: 'tab-sell', href, 'aria-label': label, 'aria-current': current }, svg('plus', 26, 2.4));
      }
      return h('a', { href, 'aria-current': current }, svg(name, 22, 2), label);
    })
  );

  document.body.append(bar);
  document.body.classList.add('has-tabbar');
})();
