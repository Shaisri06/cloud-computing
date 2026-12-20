// Transactions, Income and Expenses pages (one module, three modes) plus the add/edit form.
(function () {
  const { esc, money, date, icon } = UI;
  const methodList = () => APP_CONFIG.PAYMENT_METHODS;
  const categoriesFor = (type) => APP_CONFIG.CATEGORIES[type] || [];

  // Opens the add/edit form. Used by the pages below and by the dashboard quick-add button.
  function openForm({ tx = null, type = 'expense', lockType = false, onDone } = {}) {
    const current = tx ? tx.type : type;
    const toggle = lockType ? `<input type="hidden" name="type" value="${current}">` : `
      <div class="seg" role="radiogroup" aria-label="Transaction type">
        <label><input type="radio" name="type" value="expense" ${current === 'expense' ? 'checked' : ''}><span>Expense</span></label>
        <label><input type="radio" name="type" value="income" ${current === 'income' ? 'checked' : ''}><span>Income</span></label>
      </div>`;
    const cats = categoriesFor(current);
    const catValue = tx ? tx.category : cats[0];
    const catList = tx && !cats.includes(tx.category) ? [...cats, tx.category] : cats;

    return UI.modal({
      title: tx ? 'Edit transaction' : current === 'income' ? 'Add income' : 'Add expense',
      submit: tx ? 'Save changes' : 'Add',
      body: `${toggle}
        ${UI.field({ label: 'Title', name: 'title', value: tx ? tx.title : '', required: true, attrs: 'maxlength="100" placeholder="e.g. Groceries"' })}
        <div class="form-grid">
          ${UI.field({ label: 'Amount', name: 'amount', type: 'number', value: tx ? tx.amount : '', required: true, attrs: 'min="0.01" step="0.01" inputmode="decimal"' })}
          ${UI.field({ label: 'Date', name: 'date', type: 'date', value: tx ? UI.ymd(tx.date) : UI.today(), required: true })}
          ${UI.select({ label: 'Category', name: 'category', list: catList, value: catValue, required: true })}
          ${UI.select({ label: 'Payment method', name: 'paymentMethod', list: methodList(), value: tx ? tx.paymentMethod : 'UPI' })}
        </div>
        ${UI.field({ label: 'Description (optional)', name: 'description', type: 'textarea', value: tx ? tx.description : '', attrs: 'maxlength="300"' })}`,
      onOpen(form) {
        form.querySelectorAll('input[name=type][type=radio]').forEach((r) => r.addEventListener('change', () => {
          form.elements.category.innerHTML = UI.options(categoriesFor(r.value), categoriesFor(r.value)[0]);
          const h = form.closest('dialog').querySelector('h2');
          if (!tx) h.textContent = r.value === 'income' ? 'Add income' : 'Add expense';
        }));
      },
      async onSubmit(data) {
        if (tx) await API.put('/transactions/' + tx._id, data);
        else await API.post('/transactions', data);
        UI.toast(tx ? 'Transaction updated' : 'Transaction added');
      }
    }).then((ok) => { if (ok && onDone) onDone(); return ok; });
  }

  const MODES = {
    all: { title: 'Transactions', sub: 'Every income and expense in one place.', add: 'Add transaction', type: '' },
    income: { title: 'Income', sub: 'Salary, allowance, freelance work and other earnings.', add: 'Add income', type: 'income' },
    expense: { title: 'Expenses', sub: 'Everything you have spent.', add: 'Add expense', type: 'expense' }
  };

  async function render(view, mode = 'all') {
    const cfg = MODES[mode];
    const st = { q: '', category: '', paymentMethod: '', from: '', to: '', type: cfg.type, sort: 'date', order: 'desc', page: 1 };
    let items = [];
    const catList = mode === 'all' ? [...new Set([...categoriesFor('expense'), ...categoriesFor('income')])] : categoriesFor(mode);

    view.innerHTML = `
      <div class="page-head">
        <div><h1>${cfg.title}</h1><p class="sub">${cfg.sub}</p></div>
        <div class="head-actions"><button class="btn primary" id="addBtn">${icon('plus')} ${cfg.add}</button></div>
      </div>
      <section class="card">
        <div class="filters" role="search">
          <div class="field"><label for="fq">Search title</label><input id="fq" type="search" placeholder="Search by title"></div>
          ${mode === 'all' ? `<div class="field"><label for="ftype">Type</label><select id="ftype">${UI.options([{ value: '', label: 'All types' }, { value: 'income', label: 'Income' }, { value: 'expense', label: 'Expense' }], '')}</select></div>` : ''}
          <div class="field"><label for="fcat">Category</label><select id="fcat">${UI.options([{ value: '', label: 'All categories' }, ...catList], '')}</select></div>
          <div class="field"><label for="fpay">Payment method</label><select id="fpay">${UI.options([{ value: '', label: 'All methods' }, ...methodList()], '')}</select></div>
          <div class="field"><label for="ffrom">From</label><input id="ffrom" type="date"></div>
          <div class="field"><label for="fto">To</label><input id="fto" type="date"></div>
          <div class="field"><label for="fsort">Sort by</label><select id="fsort">${UI.options([
            { value: 'date:desc', label: 'Newest first' }, { value: 'date:asc', label: 'Oldest first' },
            { value: 'amount:desc', label: 'Highest amount' }, { value: 'amount:asc', label: 'Lowest amount' }], 'date:desc')}</select></div>
        </div>
        <div id="txList">${UI.loading()}</div>
      </section>`;

    async function load() {
      const box = view.querySelector('#txList');
      try {
        const data = await API.get('/transactions', { params: { ...st, limit: 15 } });
        items = data.items;
        if (!items.length) {
          const filtered = st.q || st.category || st.paymentMethod || st.from || st.to || (mode === 'all' && st.type);
          box.innerHTML = UI.empty(filtered ? 'No matching records' : `No ${mode === 'all' ? 'transactions' : mode === 'income' ? 'income' : 'expenses'} yet`,
            filtered ? 'Try changing or clearing the filters.' : 'Add your first record to start tracking.');
          return;
        }
        box.innerHTML = `
          <div class="table-wrap"><table>
            <thead><tr><th>Date</th><th>Title</th><th>Category</th><th>Method</th><th class="num">Amount</th><th><span class="sr-only" style="position:absolute;left:-9999px">Actions</span></th></tr></thead>
            <tbody>${items.map((t) => `
              <tr>
                <td>${date(t.date)}</td>
                <td><strong>${esc(t.title)}</strong>${t.description ? `<small>${esc(t.description)}</small>` : ''}</td>
                <td>${esc(t.category)}</td>
                <td>${esc(t.paymentMethod)}</td>
                <td class="num ${t.type}">${t.type === 'income' ? '+' : '−'}${money(t.amount)}</td>
                <td class="actions">
                  <button class="icon-btn" data-edit="${t._id}" aria-label="Edit ${esc(t.title)}">${icon('edit')}</button>
                  <button class="icon-btn del" data-del="${t._id}" aria-label="Delete ${esc(t.title)}">${icon('trash')}</button>
                </td>
              </tr>`).join('')}</tbody>
          </table></div>
          <div class="table-foot">
            <span>${data.total} record${data.total === 1 ? '' : 's'} · ${mode === 'all' ? 'Sum of amounts' : 'Total'} ${money(data.sum)}</span>
            <div class="pager">
              <button class="btn small" id="prev" ${data.page <= 1 ? 'disabled' : ''}>Previous</button>
              <span>Page ${data.page} of ${data.pages}</span>
              <button class="btn small" id="next" ${data.page >= data.pages ? 'disabled' : ''}>Next</button>
            </div>
          </div>`;
        box.querySelector('#prev').onclick = () => { st.page -= 1; load(); };
        box.querySelector('#next').onclick = () => { st.page += 1; load(); };
      } catch (e) { box.innerHTML = UI.errorState(e.message); }
    }

    const bind = (id, key, ev = 'change') => {
      const el = view.querySelector(id);
      if (!el) return;
      el.addEventListener(ev, () => { st[key] = el.value; st.page = 1; load(); });
    };
    view.querySelector('#fq').addEventListener('input', UI.debounce((e) => { st.q = e.target.value.trim(); st.page = 1; load(); }));
    bind('#ftype', 'type'); bind('#fcat', 'category'); bind('#fpay', 'paymentMethod'); bind('#ffrom', 'from'); bind('#fto', 'to');
    view.querySelector('#fsort').addEventListener('change', (e) => { [st.sort, st.order] = e.target.value.split(':'); st.page = 1; load(); });

    view.querySelector('#addBtn').onclick = () => openForm({ type: mode === 'income' ? 'income' : 'expense', lockType: mode !== 'all', onDone: load });
    view.querySelector('#txList').addEventListener('click', async (e) => {
      const edit = e.target.closest('[data-edit]');
      const del = e.target.closest('[data-del]');
      if (edit) openForm({ tx: items.find((t) => t._id === edit.dataset.edit), onDone: load });
      if (del) {
        const tx = items.find((t) => t._id === del.dataset.del);
        const ok = await UI.confirm({ title: 'Delete transaction?', message: `"${tx.title}" (${money(tx.amount)}) will be removed permanently.` });
        if (!ok) return;
        try { await API.del('/transactions/' + tx._id); UI.toast('Transaction deleted'); load(); } catch (err) { UI.toast(err.message, 'error'); }
      }
    });
    load();
  }

  window.Transactions = { render, openForm };
})();
