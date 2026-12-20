// Recurring bills: due dates, frequencies, marking as paid and payment history.
(function () {
  const { esc, money, date, icon } = UI;
  let tab = 'upcoming';

  function dueBadge(b) {
    if (b.dueState === 'paused') return UI.badge('Paused');
    if (b.dueState === 'overdue') return UI.badge(`Overdue by ${Math.abs(b.daysUntil)} day${Math.abs(b.daysUntil) === 1 ? '' : 's'}`, 'bad');
    if (b.daysUntil === 0) return UI.badge('Due today', 'warn');
    if (b.daysUntil === 1) return UI.badge('Due tomorrow', 'warn');
    if (b.dueState === 'due-soon') return UI.badge(`Due in ${b.daysUntil} days`, 'warn');
    return UI.badge(`In ${b.daysUntil} days`);
  }

  function billForm(bill, onDone) {
    return UI.modal({
      title: bill ? 'Edit bill' : 'Add recurring bill',
      submit: bill ? 'Save changes' : 'Add bill',
      body: `${UI.field({ label: 'Bill name', name: 'title', value: bill ? bill.title : '', required: true, attrs: 'maxlength="100" placeholder="e.g. Electricity bill"' })}
        <div class="form-grid">
          ${UI.field({ label: 'Amount', name: 'amount', type: 'number', value: bill ? bill.amount : '', required: true, attrs: 'min="0.01" step="0.01" inputmode="decimal"' })}
          ${UI.select({ label: 'Category', name: 'category', list: APP_CONFIG.CATEGORIES.expense, value: bill ? bill.category : 'Bills' })}
          ${UI.select({ label: 'Repeats', name: 'frequency', list: APP_CONFIG.FREQUENCIES.map((f) => ({ value: f, label: UI.cap(f) })), value: bill ? bill.frequency : 'monthly' })}
          ${UI.field({ label: 'Next due date', name: 'dueDate', type: 'date', value: bill ? UI.ymd(bill.dueDate) : UI.today(), required: true })}
        </div>
        ${bill ? UI.select({ label: 'Status', name: 'status', list: [{ value: 'active', label: 'Active' }, { value: 'paused', label: 'Paused' }], value: bill.status }) : ''}`,
      async onSubmit(data) {
        if (bill) await API.put('/bills/' + bill._id, data); else await API.post('/bills', data);
        UI.toast(bill ? 'Bill updated' : 'Bill added');
      }
    }).then((ok) => { if (ok) onDone(); });
  }

  function payForm(bill, onDone) {
    return UI.modal({
      title: `Mark “${bill.title}” as paid`,
      submit: 'Mark as paid',
      body: `<p class="muted" style="margin-bottom:14px">Due ${date(bill.dueDate)}. After this, the next due date moves forward by one ${({ daily: 'day', weekly: 'week', monthly: 'month', yearly: 'year' })[bill.frequency]}.</p>
        <div class="form-grid">
          ${UI.field({ label: 'Amount paid', name: 'amount', type: 'number', value: bill.amount, required: true, attrs: 'min="0.01" step="0.01" inputmode="decimal"' })}
          ${UI.field({ label: 'Paid on', name: 'paidAt', type: 'date', value: UI.today(), required: true })}
        </div>
        ${UI.select({ label: 'Payment method', name: 'paymentMethod', list: APP_CONFIG.PAYMENT_METHODS, value: 'UPI' })}
        <div class="check"><input type="checkbox" id="rec" name="recordExpense" checked><label for="rec">Also record this as an expense<br><small class="hint">Untick if you have already added it under Expenses, to avoid counting it twice.</small></label></div>`,
      async onSubmit(data, form) {
        await API.post(`/bills/${bill._id}/pay`, { ...data, recordExpense: form.elements.recordExpense.checked });
        UI.toast('Payment recorded');
      }
    }).then((ok) => { if (ok) onDone(); });
  }

  async function render(view) {
    view.innerHTML = UI.loading();
    let bills, payments;
    try {
      [{ bills }, { payments }] = await Promise.all([API.get('/bills'), API.get('/bills/payments')]);
    } catch (e) { view.innerHTML = UI.errorState(e.message); return; }
    const reload = () => render(view);
    const overdue = bills.filter((b) => b.dueState === 'overdue');
    const soon = bills.filter((b) => b.dueState === 'due-soon');
    const sum = (list) => list.reduce((s, b) => s + b.amount, 0);

    view.innerHTML = `
      <div class="page-head">
        <div><h1>Recurring bills</h1><p class="sub">Track what is due and when.</p></div>
        <div class="head-actions"><button class="btn primary" id="addBill">${icon('plus')} Add bill</button></div>
      </div>
      <div class="tiles">
        <div class="tile ${overdue.length ? 'out' : ''}"><span>Overdue</span><strong>${overdue.length ? `${overdue.length} · ${money(sum(overdue))}` : 'None'}</strong></div>
        <div class="tile"><span>Due in the next 7 days</span><strong>${soon.length ? `${soon.length} · ${money(sum(soon))}` : 'None'}</strong></div>
        <div class="tile"><span>Bills tracked</span><strong>${bills.length}</strong></div>
      </div>
      <div class="tabs" role="tablist">
        <button role="tab" id="tUp" aria-selected="${tab === 'upcoming'}">Upcoming</button>
        <button role="tab" id="tHist" aria-selected="${tab === 'history'}">Payment history</button>
      </div>
      <section class="card">${tab === 'upcoming' ? upcoming(bills) : history(payments)}</section>
      <p class="note" style="margin-top:18px">Due dates are shown inside the app. Email or push reminders need a scheduled backend job, which this project does not include.</p>`;

    view.querySelector('#addBill').onclick = () => billForm(null, reload);
    view.querySelector('#tUp').onclick = () => { tab = 'upcoming'; reload(); };
    view.querySelector('#tHist').onclick = () => { tab = 'history'; reload(); };
    const find = (id) => bills.find((b) => b._id === id);
    const first = view.querySelector('#addFirst');
    if (first) first.onclick = () => billForm(null, reload);
    view.querySelectorAll('[data-pay]').forEach((b) => b.onclick = () => payForm(find(b.dataset.pay), reload));
    view.querySelectorAll('[data-edit]').forEach((b) => b.onclick = () => billForm(find(b.dataset.edit), reload));
    view.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => {
      const bill = find(b.dataset.del);
      if (!await UI.confirm({ title: 'Delete bill?', message: `“${bill.title}” will stop being tracked. Past payments stay in your history.` })) return;
      try { await API.del('/bills/' + bill._id); UI.toast('Bill deleted'); reload(); } catch (e) { UI.toast(e.message, 'error'); }
    });
  }

  function upcoming(bills) {
    if (!bills.length) return UI.empty('No recurring bills yet', 'Add electricity, internet, rent or subscriptions to track their due dates.', '<button class="btn primary" id="addFirst">Add a bill</button>');
    return `<div class="table-wrap"><table>
      <thead><tr><th>Bill</th><th>Repeats</th><th>Next due</th><th>Status</th><th class="num">Amount</th><th></th></tr></thead>
      <tbody>${bills.map((b) => `<tr>
        <td><strong>${esc(b.title)}</strong><small>${esc(b.category)}</small></td>
        <td>${UI.cap(b.frequency)}</td><td>${date(b.dueDate)}</td><td>${dueBadge(b)}</td>
        <td class="num">${money(b.amount)}</td>
        <td class="actions">
          <button class="btn small" data-pay="${b._id}">${icon('check', 15)} Mark paid</button>
          <button class="icon-btn" data-edit="${b._id}" aria-label="Edit ${esc(b.title)}">${icon('edit')}</button>
          <button class="icon-btn del" data-del="${b._id}" aria-label="Delete ${esc(b.title)}">${icon('trash')}</button>
        </td></tr>`).join('')}</tbody></table></div>`;
  }

  function history(payments) {
    if (!payments.length) return UI.empty('No payments yet', 'Payments you mark as paid will be listed here.');
    return `<div class="table-wrap"><table>
      <thead><tr><th>Paid on</th><th>Bill</th><th>Was due</th><th class="num">Amount</th></tr></thead>
      <tbody>${payments.map((p) => `<tr><td>${date(p.paidAt)}</td><td><strong>${esc(p.title)}</strong></td><td>${date(p.dueDate)}</td><td class="num">${money(p.amount)}</td></tr>`).join('')}</tbody></table></div>`;
  }

  window.Bills = { render };
})();
