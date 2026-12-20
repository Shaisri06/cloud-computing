// Savings goals and contributions. Contributions never change income, expenses or balance.
(function () {
  const { esc, money, date, icon } = UI;

  function goalForm(goal, onDone) {
    return UI.modal({
      title: goal ? 'Edit goal' : 'New savings goal',
      submit: goal ? 'Save changes' : 'Create goal',
      body: `${UI.field({ label: 'Goal name', name: 'title', value: goal ? goal.title : '', required: true, attrs: 'maxlength="100" placeholder="e.g. Buy a laptop"' })}
        ${UI.field({ label: 'Target amount', name: 'targetAmount', type: 'number', value: goal ? goal.targetAmount : '', required: true, attrs: 'min="0.01" step="0.01" inputmode="decimal"' })}
        ${UI.field({ label: 'Deadline (optional)', name: 'deadline', type: 'date', value: goal && goal.deadline ? UI.ymd(goal.deadline) : '' })}`,
      async onSubmit(data) {
        if (goal) await API.put('/savings/' + goal._id, data); else await API.post('/savings', data);
        UI.toast(goal ? 'Goal updated' : 'Goal created');
      }
    }).then((ok) => { if (ok) onDone(); });
  }

  function addMoney(goal, onDone) {
    return UI.modal({
      title: `Add to “${goal.title}”`,
      submit: 'Add savings',
      body: `<p class="muted" style="margin-bottom:14px">${money(goal.remaining)} left to reach your target.</p>
        <div class="form-grid">
          ${UI.field({ label: 'Amount', name: 'amount', type: 'number', required: true, attrs: 'min="0.01" step="0.01" inputmode="decimal"' })}
          ${UI.field({ label: 'Date', name: 'date', type: 'date', value: UI.today(), required: true })}
        </div>
        ${UI.field({ label: 'Note (optional)', name: 'note', attrs: 'maxlength="200"' })}`,
      async onSubmit(data) { await API.post(`/savings/${goal._id}/entries`, data); UI.toast('Savings added'); }
    }).then((ok) => { if (ok) onDone(); });
  }

  async function history(goal) {
    const listHtml = (entries) => entries.length ? `<ul class="list">${entries.map((e) => `
      <li><div class="main-col"><strong>${money(e.amount)}</strong><small>${date(e.date)}${e.note ? ' · ' + esc(e.note) : ''}</small></div>
      <button type="button" class="icon-btn del" data-entry="${e._id}" aria-label="Delete contribution of ${money(e.amount)}">${icon('trash')}</button></li>`).join('')}</ul>`
      : UI.empty('No contributions yet', 'Use “Add money” to record one.');
    const { entries } = await API.get(`/savings/${goal._id}/entries`);
    await UI.modal({
      title: `${goal.title} history`, submit: null, body: `<div id="entryList">${listHtml(entries)}</div>`,
      onOpen(form) {
        let current = entries;
        form.addEventListener('click', async (e) => {
          const btn = e.target.closest('[data-entry]');
          if (!btn) return;
          try {
            await API.del('/savings/entries/' + btn.dataset.entry);
            current = current.filter((x) => x._id !== btn.dataset.entry);
            form.querySelector('#entryList').innerHTML = listHtml(current);
            UI.toast('Contribution deleted');
          } catch (err) { UI.toast(err.message, 'error'); }
        });
      }
    });
  }

  function deadlineText(g) {
    if (!g.deadline) return 'No deadline';
    const days = UI.daysUntil(g.deadline);
    if (g.completed) return `Deadline ${date(g.deadline)}`;
    if (days < 0) return `Deadline passed on ${date(g.deadline)}`;
    const months = Math.max(1, Math.ceil(days / 30.44));
    return `By ${date(g.deadline)} · ${days} day${days === 1 ? '' : 's'} left · about ${money(g.remaining / months)} a month`;
  }

  async function render(view) {
    view.innerHTML = UI.loading();
    let data;
    try { data = await API.get('/savings'); } catch (e) { view.innerHTML = UI.errorState(e.message); return; }
    const reload = () => render(view);

    view.innerHTML = `
      <div class="page-head">
        <div><h1>Savings goals</h1><p class="sub">${data.goals.length ? `${money(data.totals.saved)} saved of ${money(data.totals.target)} across ${data.goals.length} goal${data.goals.length === 1 ? '' : 's'}` : 'Save towards the things that matter.'}</p></div>
        <div class="head-actions"><button class="btn primary" id="newGoal">${icon('plus')} New goal</button></div>
      </div>
      <p class="note">Contributions are tracked separately. They are not counted as income and do not reduce your available balance.</p>
      ${data.goals.length ? `<div class="goal-grid">${data.goals.map((g) => `
        <article class="goal">
          <div class="top"><h3>${esc(g.title)}</h3>${g.completed ? UI.badge('Goal reached', 'good') : ''}</div>
          <div class="amounts"><strong>${money(g.saved)}</strong><span class="muted">of ${money(g.targetAmount)}</span></div>
          <div class="meter goal ${g.completed ? 'done' : ''}" role="progressbar" aria-label="${esc(g.title)} progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(100, Math.round(g.progress))}"><i style="width:${Math.min(100, g.progress)}%"></i></div>
          <p class="meta">${Math.round(g.progress)}% saved · ${esc(deadlineText(g))}</p>
          <div class="goal-actions">
            <button class="btn small primary" data-add="${g._id}">${icon('plus', 15)} Add money</button>
            <button class="btn small" data-hist="${g._id}">${icon('history', 15)} History</button>
            <span class="spacer"></span>
            <button class="icon-btn" data-edit="${g._id}" aria-label="Edit ${esc(g.title)}">${icon('edit')}</button>
            <button class="icon-btn del" data-del="${g._id}" aria-label="Delete ${esc(g.title)}">${icon('trash')}</button>
          </div>
        </article>`).join('')}</div>`
      : `<div class="card">${UI.empty('No savings goals yet', 'Try something like “Emergency fund” or “New phone”.', '<button class="btn primary" id="newGoal2">Create a goal</button>')}</div>`}`;

    view.querySelector('#newGoal').onclick = () => goalForm(null, reload);
    const n2 = view.querySelector('#newGoal2');
    if (n2) n2.onclick = () => goalForm(null, reload);
    const find = (id) => data.goals.find((g) => g._id === id);
    view.querySelectorAll('[data-add]').forEach((b) => b.onclick = () => addMoney(find(b.dataset.add), reload));
    view.querySelectorAll('[data-hist]').forEach((b) => b.onclick = async () => { try { await history(find(b.dataset.hist)); reload(); } catch (e) { UI.toast(e.message, 'error'); } });
    view.querySelectorAll('[data-edit]').forEach((b) => b.onclick = () => goalForm(find(b.dataset.edit), reload));
    view.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => {
      const g = find(b.dataset.del);
      if (!await UI.confirm({ title: 'Delete goal?', message: `“${g.title}” and its ${g.entries} contribution${g.entries === 1 ? '' : 's'} will be removed. Your income and expenses are not affected.` })) return;
      try { await API.del('/savings/' + g._id); UI.toast('Goal deleted'); reload(); } catch (e) { UI.toast(e.message, 'error'); }
    });
  }

  window.Savings = { render };
})();
