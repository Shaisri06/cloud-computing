// Login and registration pages, plus the shared logout helper.
(function () {
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');

  window.Auth = {
    logout() {
      API.endSession();
    }
  };

  const form = loginForm || registerForm;
  if (!form) return;

  if (localStorage.getItem(API.TOKEN_KEY)) {
    location.replace('index.html');
    return;
  }

  const errorBox = document.getElementById('formError');
  const showError = (msg) => { errorBox.textContent = msg; errorBox.hidden = false; };

  function saveSession(data) {
    localStorage.setItem(API.TOKEN_KEY, data.token);
    localStorage.setItem(API.USER_KEY, JSON.stringify(data.user));
    if (data.user.preferences && data.user.preferences.theme) localStorage.setItem('ept_theme', data.user.preferences.theme);
    location.replace('index.html');
  }

  
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorBox.hidden = true;
    const data = Object.fromEntries(new FormData(form));
    const email = (data.email || '').trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return showError('Enter a valid email address.');
    if (registerForm) {
      if ((data.name || '').trim().length < 2) return showError('Enter your name (at least 2 characters).');
      if (!data.password || data.password.length < 8 || !/[A-Za-z]/.test(data.password) || !/\d/.test(data.password)) {
        return showError('Password must be at least 8 characters and include a letter and a number.');
      }
      if (data.password !== data.confirm) return showError('The passwords do not match.');
    } else if (!data.password) {
      return showError('Enter your password.');
    }

    const button = form.querySelector('button[type=submit]');
    button.disabled = true;
    try {
      const payload = registerForm
        ? { name: data.name.trim(), email, password: data.password }
        : { email, password: data.password };
      saveSession(await API.post(registerForm ? '/auth/register' : '/auth/login', payload, { auth: false }));
    } catch (err) {
      showError(err.message);
      button.disabled = false;
    }
  });
})();
