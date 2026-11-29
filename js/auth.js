/* auth.js - log in and sign up on one page (two tabs, chosen by #login or #signup) */

(async function () {
  const user = await initPage(null);

  if (user) {
    $('#panel-login').hidden = true;
    $('#panel-signup').hidden = true;
    $('.tabs').hidden = true;
    $('#already-text').textContent = `Hi ${user.name}. You are signed in as ${user.email}.`;
    $('#panel-already').hidden = false;
    return;
  }

  $('#su-dept').replaceChildren(
    h('option', { value: '' }, 'Choose one'),
    ...CONFIG.departments.map((d) => h('option', { value: d }, d)));
  $('#su-sem').replaceChildren(
    h('option', { value: '' }, 'Choose one'),
    ...CONFIG.semesters.map((s) => h('option', { value: String(s) }, `Semester ${s}`)));

  /* After logging in we send people back to where they were headed.
     Only plain page names are allowed, so nobody can craft a link that sends
     you to another website after you log in. */
  function nextPage(fallback) {
    const next = getQuery().get('next') || '';
    return /^[a-z-]+\.html(\?[\w=&%.:-]*)?$/i.test(next) ? next : fallback;
  }

  /* ---------- tabs ---------- */
  function showTab(name) {
    const isLogin = name !== 'signup';
    $('#tab-login').setAttribute('aria-selected', String(isLogin));
    $('#tab-signup').setAttribute('aria-selected', String(!isLogin));
    $('#tab-login').tabIndex = isLogin ? 0 : -1;
    $('#tab-signup').tabIndex = isLogin ? -1 : 0;
    $('#panel-login').hidden = !isLogin;
    $('#panel-signup').hidden = isLogin;
    $('#auth-error').hidden = true;
  }
  $('#tab-login').addEventListener('click', () => { showTab('login'); setUrl('#login'); });
  $('#tab-signup').addEventListener('click', () => { showTab('signup'); setUrl('#signup'); });
  $$('.tab').forEach((tab) =>
    tab.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const other = tab.id === 'tab-login' ? $('#tab-signup') : $('#tab-login');
        other.click();
        other.focus();
      }
    }));
  showTab(location.hash === '#signup' ? 'signup' : 'login');
  window.addEventListener('hashchange', () => showTab(location.hash === '#signup' ? 'signup' : 'login'));

  function fail(message) {
    const box = $('#auth-error');
    box.textContent = message;
    box.hidden = false;
  }

  /* ---------- log in ---------- */
  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await Store.login($('#login-email').value, $('#login-password').value);
      location.href = nextPage('browse.html');
    } catch (err) {
      fail(err.message);
    }
  });

  $('#fill-demo').addEventListener('click', () => {
    $('#login-email').value = 'nusrat@demo.test';
    $('#login-password').value = 'demo1234';
    $('#login-password').focus();
  });

  /* ---------- sign up ---------- */
  $('#signup-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await Store.signup({
        name: $('#su-name').value,
        email: $('#su-email').value,
        password: $('#su-password').value,
        dept: $('#su-dept').value,
        semester: $('#su-sem').value
      });
      location.href = nextPage('browse.html');
    } catch (err) {
      fail(err.message);
    }
  });
})();
