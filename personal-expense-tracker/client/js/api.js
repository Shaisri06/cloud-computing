// Thin wrapper around fetch for the REST API. Adds the JWT and normalises errors.
(function () {
  const TOKEN_KEY = 'ept_token';
  const USER_KEY = 'ept_user';

  function endSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    location.replace('login.html');
  }

  async function request(path, { method = 'GET', body, params, auth = true, raw = false } = {}) {
    const full = window.APP_CONFIG.API_URL + path;
    const url = /^https?:/.test(full) ? new URL(full) : new URL(full, location.href);
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
    });

    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const token = localStorage.getItem(TOKEN_KEY);
    if (auth && token) headers.Authorization = 'Bearer ' + token;

    let res;
    try {
      res = await fetch(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
    } catch (e) {
      throw new Error('Cannot reach the server. Check that it is running and try again.');
    }

    if (!res.ok) {
      let message = 'Request failed (' + res.status + ')';
      try { message = (await res.json()).message || message; } catch (e) { /* non-JSON error body */ }
      if (res.status === 401 && auth) endSession();
      throw Object.assign(new Error(message), { status: res.status });
    }
    return raw ? res : res.json();
  }

  async function download(path, params, filename) {
    const res = await request(path, { params, raw: true });
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  window.API = {
    TOKEN_KEY,
    USER_KEY,
    endSession,
    request,
    download,
    get: (path, opts) => request(path, opts),
    post: (path, body, opts) => request(path, { ...opts, method: 'POST', body }),
    put: (path, body, opts) => request(path, { ...opts, method: 'PUT', body }),
    del: (path, body, opts) => request(path, { ...opts, method: 'DELETE', body })
  };
})();
