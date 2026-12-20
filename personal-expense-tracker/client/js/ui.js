// Shared UI helpers: formatting, icons, modals, toasts, charts.
(function () {
  const pad = (n) => String(n).padStart(2, '0');
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const FULL_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const prefs = () => (window.App && App.user && App.user.preferences) || {};

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

  /* ---------- formatting ---------- */
  function currencyInfo() {
    const code = prefs().currency || 'INR';
    return { code, ...(APP_CONFIG.CURRENCIES[code] || APP_CONFIG.CURRENCIES.INR) };
  }

  function money(n) {
    const c = currencyInfo();
    const v = Number(n) || 0;
    const whole = Math.abs(v - Math.round(v)) < 0.005;
    return new Intl.NumberFormat(c.locale, {
      style: 'currency', currency: c.code, minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2
    }).format(v);
  }

  const compact = (n) => new Intl.NumberFormat(currencyInfo().locale, { notation: 'compact', maximumFractionDigits: 1 }).format(n);

  function date(d) {
    if (!d) return '—';
    const x = new Date(d);
    if (isNaN(x)) return '—';
    const y = x.getUTCFullYear(), m = x.getUTCMonth(), dd = x.getUTCDate();
    switch (prefs().dateFormat) {
      case 'MM/DD/YYYY': return `${pad(m + 1)}/${pad(dd)}/${y}`;
      case 'YYYY-MM-DD': return `${y}-${pad(m + 1)}-${pad(dd)}`;
      case 'DD MMM YYYY': return `${dd} ${MONTHS[m]} ${y}`;
      default: return `${pad(dd)}/${pad(m + 1)}/${y}`;
    }
  }

  const ymd = (d) => new Date(d).toISOString().slice(0, 10);
  const today = () => { const n = new Date(); return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`; };
  const daysUntil = (d) => Math.round((Date.parse(ymd(d)) - Date.parse(today())) / 864e5);
  const monthLabel = (key) => { const [y, m] = key.split('-').map(Number); return `${MONTHS[m - 1]} ${String(y).slice(2)}`; };
  const monthName = (y, m) => `${FULL_MONTHS[m - 1]} ${y}`;
  const debounce = (fn, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  /* ---------- icons ---------- */
  const ICONS = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    transactions: '<path d="M7 7h13M16 3l4 4-4 4M17 17H4M8 13l-4 4 4 4"/>',
    income: '<path d="M12 19V5M5 12l7-7 7 7"/>',
    expense: '<path d="M12 5v14M19 12l-7 7-7-7"/>',
    budgets: '<circle cx="12" cy="12" r="9"/><path d="M12 3v9h9"/>',
    savings: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    bills: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    reports: '<path d="M4 20h16M7 20v-7M12 20V5M17 20v-10"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    logout: '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>',
    check: '<path d="M5 12l5 5L20 7"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2"/>',
    download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
    chevL: '<path d="M15 6l-6 6 6 6"/>',
    chevR: '<path d="M9 6l6 6-6 6"/>'
  };
  const icon = (name, size = 18) => `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

  function hydrateIcons(root = document) {
    root.querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = icon(el.dataset.icon); });
    root.querySelectorAll('[data-icon-btn]').forEach((el) => { el.innerHTML = icon(el.dataset.iconBtn); });
  }

  /* ---------- small view helpers ---------- */
  const options = (list, selected) => list.map((o) => {
    const v = typeof o === 'object' ? o.value : o;
    const l = typeof o === 'object' ? o.label : o;
    return `<option value="${esc(v)}"${String(v) === String(selected) ? ' selected' : ''}>${esc(l)}</option>`;
  }).join('');

  let uid = 0;
  function field({ label, name, type = 'text', value = '', required = false, attrs = '', hint = '' }) {
    const id = `f${++uid}`;
    const control = type === 'textarea'
      ? `<textarea id="${id}" name="${name}" rows="2" ${required ? 'required' : ''} ${attrs}>${esc(value)}</textarea>`
      : `<input id="${id}" name="${name}" type="${type}" value="${esc(value)}" ${required ? 'required' : ''} ${attrs}>`;
    return `<div class="field"><label for="${id}">${esc(label)}</label>${control}${hint ? `<small class="hint">${esc(hint)}</small>` : ''}</div>`;
  }

  function select({ label, name, list, value = '', required = false, attrs = '' }) {
    const id = `f${++uid}`;
    return `<div class="field"><label for="${id}">${esc(label)}</label><select id="${id}" name="${name}" ${required ? 'required' : ''} ${attrs}>${options(list, value)}</select></div>`;
  }

  const badge = (text, kind = '') => `<span class="badge ${kind}">${esc(text)}</span>`;
  const loading = () => '<div class="loading">Loading…</div>';
  const empty = (title, text, action = '') => `<div class="empty"><h3>${esc(title)}</h3><p>${esc(text)}</p>${action}</div>`;
  const errorState = (msg) => `<div class="empty card"><h2>We couldn't load this page</h2><p>${esc(msg)}</p><button class="btn" onclick="location.reload()">Try again</button></div>`;

  function toast(msg, type = 'ok') {
    const box = document.getElementById('toasts');
    if (!box) return;
    const t = document.createElement('div');
    t.className = 'toast ' + type;
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(() => t.remove(), 3600);
  }

  /* ---------- modal (native <dialog>) ---------- */
  function modal({ title, body, submit = 'Save', cancel = 'Cancel', danger = false, onSubmit, onOpen, size = '' }) {
    return new Promise((resolve) => {
      const dlg = document.createElement('dialog');
      dlg.className = 'modal ' + size;
      dlg.setAttribute('aria-label', title);
      dlg.innerHTML = `
        <form class="modal-form">
          <div class="modal-head"><h2>${esc(title)}</h2><button type="button" class="icon-btn" data-close aria-label="Close">${icon('close')}</button></div>
          <div class="modal-body">${body}<p class="form-error" role="alert" hidden></p></div>
          <div class="modal-foot">
            <button type="button" class="btn ghost" data-close>${submit ? esc(cancel) : 'Close'}</button>
            ${submit ? `<button type="submit" class="btn ${danger ? 'danger' : 'primary'}">${esc(submit)}</button>` : ''}
          </div>
        </form>`;
      const form = dlg.querySelector('form');
      const err = dlg.querySelector('.form-error');
      let ok = false;

      dlg.addEventListener('close', () => { dlg.remove(); resolve(ok); });
      dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!onSubmit) return dlg.close();
        const btn = form.querySelector('[type=submit]');
        btn.disabled = true;
        err.hidden = true;
        try {
          await onSubmit(Object.fromEntries(new FormData(form)), form);
          ok = true;
          dlg.close();
        } catch (ex) {
          err.textContent = ex.message || 'Something went wrong';
          err.hidden = false;
          btn.disabled = false;
        }
      });

      document.body.appendChild(dlg);
      dlg.showModal();
      if (onOpen) onOpen(form, dlg);
      const first = form.querySelector('.modal-body input:not([type=hidden]):not([type=radio]):not([readonly]), .modal-body select, .modal-body textarea');
      (first || form.querySelector('[type=submit]') || form.querySelector('[data-close]')).focus();
    });
  }

  const confirmDialog = ({ title, message, confirm = 'Delete', danger = true }) =>
    modal({ title, body: `<p>${esc(message)}</p>`, submit: confirm, danger, onSubmit: async () => {} });

  /* ---------- theme ---------- */
  function applyTheme(theme) {
    const t = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('ept_theme', t); } catch (e) { /* storage unavailable */ }
  }

  /* ---------- charts ---------- */
  let charts = [];
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const PALETTE = ['#4c51bf', '#f0a202', '#1f8a5b', '#d6453d', '#2b8fbf', '#8b5cf6', '#e07a5f', '#3d9970', '#b8860b', '#6b7280'];

  const chartColors = () => ({
    income: css('--income'), expense: css('--expense'), text: css('--text'), muted: css('--muted'),
    line: css('--line'), surface: css('--surface'), accent: css('--accent'), palette: PALETTE
  });

  function chartOptions(kind, legend = true) {
    const c = chartColors();
    const isDonut = kind === 'doughnut';
    const o = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: legend, position: isDonut ? 'bottom' : 'top', labels: { color: c.text, usePointStyle: true, boxWidth: 8 } },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const v = isDonut ? ctx.parsed : ctx.parsed.y;
              const name = isDonut ? ctx.label : ctx.dataset.label;
              return ` ${name ? name + ': ' : ''}${money(v)}`;
            }
          }
        }
      }
    };
    if (isDonut) o.cutout = '62%';
    else o.scales = {
      x: { grid: { display: false }, ticks: { color: c.muted, maxRotation: 0, autoSkip: true } },
      y: { beginAtZero: true, grid: { color: c.line }, ticks: { color: c.muted, callback: (v) => compact(v) } }
    };
    return o;
  }

  function chart(id, config) {
    const el = document.getElementById(id);
    if (!el || !window.Chart) return null;
    const instance = new Chart(el, config);
    charts.push(instance);
    return instance;
  }
  const destroyCharts = () => { charts.forEach((c) => c.destroy()); charts = []; };

  window.UI = {
    esc, cap, money, compact, date, ymd, today, daysUntil, monthLabel, monthName, debounce, pad,
    icon, hydrateIcons, options, field, select, badge, loading, empty, errorState, toast,
    modal, confirm: confirmDialog, applyTheme, chart, chartColors, chartOptions, destroyCharts, MONTHS, FULL_MONTHS
  };
})();
