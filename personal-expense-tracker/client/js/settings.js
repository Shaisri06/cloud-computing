// Settings: profile, preferences, password, backup, account.
(function () {
  const { esc } = UI;

  async function saveSettings(payload) {
    const { user } = await API.put('/settings', payload);
    App.user = user;
    localStorage.setItem(API.USER_KEY, JSON.stringify(user));
    UI.applyTheme(user.preferences.theme);
    App.paintUser();
    return user;
  }

  function render(view) {
    const u = App.user;
    const p = u.preferences || {};
    view.innerHTML = `
      <div class="page-head"><div><h1>Settings</h1><p class="sub">Manage your profile and how the app looks.</p></div></div>
      <div class="settings-grid">
        <form class="card" id="profileForm"><h2>Profile</h2>
          ${UI.field({ label: 'Name', name: 'name', value: u.name, required: true, attrs: 'minlength="2" maxlength="60"' })}
          ${UI.field({ label: 'Email address', name: 'email', type: 'email', value: u.email, required: true })}
          <p class="form-error" hidden role="alert"></p><button class="btn primary" type="submit">Save profile</button>
        </form>

        <form class="card" id="prefForm"><h2>Preferences</h2>
          ${UI.select({ label: 'Currency', name: 'currency', list: Object.entries(APP_CONFIG.CURRENCIES).map(([k, v]) => ({ value: k, label: v.label })), value: p.currency })}
          ${UI.select({ label: 'Date format', name: 'dateFormat', list: APP_CONFIG.DATE_FORMATS, value: p.dateFormat })}
          ${UI.select({ label: 'Appearance', name: 'theme', list: [{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }], value: p.theme })}
          <p class="form-error" hidden role="alert"></p><button class="btn primary" type="submit">Save preferences</button>
        </form>

        <form class="card" id="pwForm"><h2>Change password</h2>
          ${UI.field({ label: 'Current password', name: 'currentPassword', type: 'password', required: true, attrs: 'autocomplete="current-password"' })}
          ${UI.field({ label: 'New password', name: 'newPassword', type: 'password', required: true, attrs: 'minlength="8" autocomplete="new-password"', hint: 'At least 8 characters, with a letter and a number.' })}
          ${UI.field({ label: 'Confirm new password', name: 'confirm', type: 'password', required: true, attrs: 'autocomplete="new-password"' })}
          <p class="form-error" hidden role="alert"></p><button class="btn primary" type="submit">Update password</button>
        </form>

        <section class="card"><h2>Data backup</h2>
          <p>Download everything in your account (transactions, budgets, goals, bills) as one JSON file.</p>
          <button class="btn" id="backupBtn">${UI.icon('download', 16)} Download backup</button>
        </section>

        <section class="card"><h2>Account</h2>
          <div class="inline-actions">
            <button class="btn" id="logoutBtn2">${UI.icon('logout', 16)} Log out</button>
          </div>
        </section>

        <section class="card danger-zone"><h2>Delete account</h2>
          <p>This permanently deletes your account and all of its records. It cannot be undone.</p>
          <button class="btn danger" id="deleteBtn">Delete my account</button>
        </section>
      </div>`;

    const handle = (id, fn) => {
      const form = view.querySelector(id);
      const err = form.querySelector('.form-error');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        err.hidden = true;
        const btn = form.querySelector('[type=submit]');
        btn.disabled = true;
        try { await fn(Object.fromEntries(new FormData(form)), form); } catch (ex) { err.textContent = ex.message; err.hidden = false; }
        btn.disabled = false;
      });
    };

    handle('#profileForm', async (d) => { await saveSettings({ name: d.name, email: d.email }); UI.toast('Profile saved'); });
    handle('#prefForm', async (d) => {
      await saveSettings({ preferences: { currency: d.currency, dateFormat: d.dateFormat, theme: d.theme } });
      UI.toast('Preferences saved');
      render(view);
    });
    handle('#pwForm', async (d, form) => {
      if (d.newPassword !== d.confirm) throw new Error('The new passwords do not match.');
      await API.put('/settings/password', { currentPassword: d.currentPassword, newPassword: d.newPassword });
      form.reset();
      UI.toast('Password updated');
    });

    view.querySelector('#backupBtn').onclick = async () => {
      try { await API.download('/settings/backup', {}, `expense-tracker-backup-${UI.today()}.json`); UI.toast('Backup downloaded'); }
      catch (e) { UI.toast(e.message, 'error'); }
    };
    view.querySelector('#logoutBtn2').onclick = () => Auth.logout();
    view.querySelector('#deleteBtn').onclick = () => UI.modal({
      title: 'Delete your account?', submit: 'Delete account', danger: true,
      body: `<p style="margin-bottom:14px">All of your records will be removed permanently. Enter your password to confirm.</p>
        ${UI.field({ label: 'Password', name: 'password', type: 'password', required: true, attrs: 'autocomplete="current-password"' })}`,
      async onSubmit(d) { await API.del('/settings/account', { password: d.password }); }
    }).then((ok) => { if (ok) Auth.logout(); });
  }

  window.Settings = { render };
})();
