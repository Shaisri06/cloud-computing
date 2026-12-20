// Monthly category budgets with 80% warning and 100% exceeded states.
(function () {
  const { esc, money, icon } = UI;
  const now = new Date();
  let ym = { y: now.getFullYear(), m: now.getMonth() + 1 };

  const STATUS = { normal: ['On track', 'good'], warning: ['Near limit', 'warn'], exceeded: ['Over budget', 'bad'] };

  function openForm({ item = null, onDone }) {
    return UI.modal({
      title: item ? `Edit ${item.category} budget` : 'Set a budget',
      submit: item ? 'Save changes' : 'Save budget',
      body: `<p class="muted" style="margin-bottom:14px">For ${UI.monthName(ym.y, ym.m)}. Setting a budget for a category that already has one updates its limit.</p>
        ${item ? UI.field({ label: 'Category', name: 'category', value: item.category, attrs: 'readonly' })
               : UI.select({ label: 'Category', name: 'category', list: APP_CONFIG.CATEGORIES.expense, required: true })}
        ${UI.field({ label: 'Monthly limit', name: 'limit', type: 'number', value: item ? item.limit : '', required: true, attrs: 'min="0.01" step="0.01" inputmode="decimal"' })}`,
      async onSubmit(data) {
        await API.post('/budgets', { category: data.category, limit: data.limit, month: ym.m, year: ym.y });
        UI.toast('Budget saved');
      }
    }).then((ok) => { if (ok) onDone(); });
  }

  async function render(view) {
    view.innerHTML = UI.loading();
    let data;
    try { data = await API.get('/budgets', { params: { month: ym.m, year: ym.y } }); } catch (e) { view.innerHTML = UI.errorState(e.message); return; }
    const t = data.totals;

    view.innerHTML = `
      <div class="page-head">
        <div><h1>Budgets</h1><p class="sub">Set spending limits for each category and watch them fill.</p></div>
        <div class="head-actions">
          <div class="month-nav">
            <button class="icon-btn" id="prevM" aria-label="Previous month">${icon('chevL')}</button>
            <strong aria-live="polite">${UI.monthName(ym.y, ym.m)}</strong>
            <button class="icon-btn" id="nextM" aria-label="Next month">${icon('chevR')}</button>
          </div>
          <button class="btn primary" id="addB">${icon('plus')} Set budget</button>
        </div>
      </div>
      ${data.items.length ? `
        <div class="tiles">
          <div class="tile"><span>Total budget</span><strong>${money(t.limit)}</strong></div>
          <div class="tile out"><span>Spent</span><strong>${money(t.spent)}</strong></div>
          <div class="tile ${t.remaining >= 0 ? 'in' : 'out'}"><span>${t.remaining >= 0 ? 'Remaining' : 'Over budget by'}</span><strong>${money(Math.abs(t.remaining))}</strong></div>
        </div>
        <div class="budget-list">${data.items.map((i) => {
          const [label, kind] = STATUS[i.status];
          return `<article class="budget-row">
            <div class="top"><div><h3>${esc(i.category)}</h3>${UI.badge(label, kind)}</div>
              <div><button class="icon-btn" data-edit="${i._id}" aria-label="Edit ${esc(i.category)} budget">${icon('edit')}</button>
              <button class="icon-btn del" data-del="${i._id}" aria-label="Delete ${esc(i.category)} budget">${icon('trash')}</button></div></div>
            <div class="meter ${i.status}" role="progressbar" aria-label="${esc(i.category)} budget used" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(100, Math.round(i.percent))}"><i style="width:${Math.min(100, i.percent)}%"></i></div>
            <div class="bottom"><span>${money(i.spent)} of ${money(i.limit)} (${Math.round(i.percent)}%)</span>
              <span>${i.remaining >= 0 ? `${money(i.remaining)} left` : `${money(-i.remaining)} over`}</span></div>
          </article>`;
        }).join('')}</div>`
      : `<div class="card">${UI.empty(`No budgets for ${UI.monthName(ym.y, ym.m)}`, 'Set a limit for categories like Food or Transport to track your spending.',
          '<div class="inline-actions" style="justify-content:center;margin-top:16px"><button class="btn primary" id="addB2">Set a budget</button><button class="btn" id="copyB">Copy last month\'s budgets</button></div>')}</div>`}`;

    const reload = () => render(view);
    const shift = (n) => { const d = new Date(ym.y, ym.m - 1 + n, 1); ym = { y: d.getFullYear(), m: d.getMonth() + 1 }; reload(); };
    view.querySelector('#prevM').onclick = () => shift(-1);
    view.querySelector('#nextM').onclick = () => shift(1);
    view.querySelector('#addB').onclick = () => openForm({ onDone: reload });
    const add2 = view.querySelector('#addB2');
    if (add2) add2.onclick = () => openForm({ onDone: reload });
    const copy = view.querySelector('#copyB');
    if (copy) copy.onclick = async () => {
      const prev = new Date(ym.y, ym.m - 2, 1);
      try {
        const last = await API.get('/budgets', { params: { month: prev.getMonth() + 1, year: prev.getFullYear() } });
        if (!last.items.length) return UI.toast('Last month has no budgets to copy', 'error');
        await Promise.all(last.items.map((i) => API.post('/budgets', { category: i.category, limit: i.limit, month: ym.m, year: ym.y })));
        UI.toast('Budgets copied'); reload();
      } catch (e) { UI.toast(e.message, 'error'); }
    };
    view.querySelectorAll('[data-edit]').forEach((btn) => btn.onclick = () => openForm({ item: data.items.find((i) => i._id === btn.dataset.edit), onDone: reload }));
    view.querySelectorAll('[data-del]').forEach((btn) => btn.onclick = async () => {
      const item = data.items.find((i) => i._id === btn.dataset.del);
      if (!await UI.confirm({ title: 'Delete budget?', message: `The ${item.category} budget for ${UI.monthName(ym.y, ym.m)} will be removed. Your expenses are not affected.` })) return;
      try { await API.del('/budgets/' + item._id); UI.toast('Budget deleted'); reload(); } catch (e) { UI.toast(e.message, 'error'); }
    });
  }

  window.Budgets = { render };
})();
