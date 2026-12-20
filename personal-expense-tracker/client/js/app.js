// App shell: hash router, sidebar, theme toggle, session bootstrap.
(function () {
  const view = document.getElementById('view');
  const routes = {
    dashboard: { title: 'Dashboard', render: () => Dashboard.render(view) },
    transactions: { title: 'Transactions', render: () => Transactions.render(view, 'all') },
    income: { title: 'Income', render: () => Transactions.render(view, 'income') },
    expenses: { title: 'Expenses', render: () => Transactions.render(view, 'expense') },
    budgets: { title: 'Budgets', render: () => Budgets.render(view) },
    savings: { title: 'Savings Goals', render: () => Savings.render(view) },
    bills: { title: 'Recurring Bills', render: () => Bills.render(view) },
    reports: { title: 'Reports', render: () => Reports.render(view) },
    settings: { title: 'Settings', render: () => Settings.render(view) }
  };

  try { App.user = JSON.parse(localStorage.getItem(API.USER_KEY) || 'null'); } catch (e) { App.user = null; }

  App.paintUser = function () {
    const u = App.user;
    if (!u) return;
    document.getElementById('userName').textContent = u.name;
    document.getElementById('userAvatar').textContent = (u.name || '?').charAt(0).toUpperCase();
    const c = APP_CONFIG.CURRENCIES[(u.preferences || {}).currency] || APP_CONFIG.CURRENCIES.INR;
    document.getElementById('userCurrency').textContent = `${(u.preferences || {}).currency || 'INR'} ${c.symbol}`;
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    document.getElementById('themeIcon').innerHTML = UI.icon(dark ? 'sun' : 'moon');
    document.getElementById('themeLabel').textContent = dark ? 'Light mode' : 'Dark mode';
  };

  const setDrawer = (open) => {
    document.body.classList.toggle('nav-open', open);
    document.getElementById('menuBtn').setAttribute('aria-expanded', String(open));
  };

  async function route() {
    UI.destroyCharts();
    const name = (location.hash.replace(/^#\/?/, '').split('?')[0]) || 'dashboard';
    const key = routes[name] ? name : 'dashboard';
    document.querySelectorAll('#nav a').forEach((a) => {
      const on = a.dataset.route === key;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.title = `${routes[key].title} · Expense Tracker`;
    setDrawer(false);
    view.innerHTML = UI.loading();
    try { await routes[key].render(); } catch (e) { view.innerHTML = UI.errorState(e.message); }
    window.scrollTo(0, 0);
  }

  async function boot() {
    UI.hydrateIcons(document);
    App.paintUser();
    try {
      const { user } = await API.get('/auth/me');
      App.user = user;
      localStorage.setItem(API.USER_KEY, JSON.stringify(user));
      UI.applyTheme(user.preferences.theme);
      App.paintUser();
    } catch (e) {
      if (e.status !== 401) UI.toast(e.message, 'error');
    }
    route();
  }

  document.getElementById('menuBtn').onclick = () => setDrawer(!document.body.classList.contains('nav-open'));
  document.getElementById('scrim').onclick = () => setDrawer(false);
  document.getElementById('logoutBtn').onclick = () => Auth.logout();
  document.getElementById('themeToggle').onclick = async () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    UI.applyTheme(next);
    if (App.user) App.user.preferences.theme = next;
    App.paintUser();
    route();
    try { await API.put('/settings', { preferences: { theme: next } }); } catch (e) { /* theme still applies locally */ }
  };
  window.addEventListener('hashchange', route);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setDrawer(false); });
  boot();
})();
