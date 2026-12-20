// Dashboard: balance, budget status, charts, recent activity.
(function () {
  const { esc, money, date, icon } = UI;
  let preset = 'month';
  let custom = { from: '', to: '' };

  function range() {
    const now = new Date();
    const y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
    const iso = (yy, mm, dd) => UI.ymd(Date.UTC(yy, mm, dd));
    if (preset === 'month') return { from: iso(y, m, 1), to: iso(y, m + 1, 0) };
    if (preset === '30') return { from: iso(y, m, d - 29), to: iso(y, m, d) };
    if (preset === 'year') return { from: iso(y, 0, 1), to: iso(y, 11, 31) };
    if (preset === 'custom') return custom;
    return { from: '', to: '' };
  }

  const rangeText = (r) => (r.from || r.to ? `${r.from ? date(r.from) : 'Start'} to ${r.to ? date(r.to) : 'today'}` : 'All time');

  function billBadge(b) {
    if (b.dueState === 'overdue') return UI.badge(`Overdue by ${Math.abs(b.daysUntil)}d`, 'bad');
    if (b.daysUntil === 0) return UI.badge('Due today', 'warn');
    if (b.dueState === 'due-soon') return UI.badge(`Due in ${b.daysUntil}d`, 'warn');
    return UI.badge(`In ${b.daysUntil}d`);
  }

  async function render(view) {
    view.innerHTML = UI.loading();
    const r = range();
    let d;
    try { d = await API.get('/dashboard', { params: r }); } catch (e) { view.innerHTML = UI.errorState(e.message); return; }

    const first = (App.user && App.user.name || '').split(' ')[0] || 'there';
    const b = d.budget;
    const budgetLabel = `${UI.FULL_MONTHS[b.month - 1]} budget`;

    view.innerHTML = `
      <div class="page-head">
        <div><h1>Hello, ${esc(first)}</h1><p class="sub">${esc(rangeText(r))}</p></div>
        <div class="head-actions">
          <select id="preset" aria-label="Date range">${UI.options([
            { value: 'month', label: 'This month' }, { value: '30', label: 'Last 30 days' }, { value: 'year', label: 'This year' },
            { value: 'all', label: 'All time' }, { value: 'custom', label: 'Custom range' }], preset)}</select>
          ${preset === 'custom' ? `<input type="date" id="cfrom" value="${esc(custom.from)}" aria-label="From date"><input type="date" id="cto" value="${esc(custom.to)}" aria-label="To date">` : ''}
          <button class="btn primary" id="quickAdd">${icon('plus')} Add transaction</button>
        </div>
      </div>

      <section class="hero" aria-label="Summary">
        <div>
          <span class="hero-label">Available balance</span>
          <strong class="hero-amount">${money(d.totals.balance)}</strong>
          <span class="hero-note">All income minus all expenses to date</span>
        </div>
        <dl class="hero-stats">
          <div><dt>Income</dt><dd class="in">${money(d.totals.income)}</dd></div>
          <div><dt>Expenses</dt><dd class="out">${money(d.totals.expense)}</dd></div>
          <div><dt>Savings</dt><dd>${money(d.savings.saved)}<small>of ${money(d.savings.target)} goals</small></dd></div>
        </dl>
        <div class="hero-budget">
          ${b.count ? `
            <div class="row"><span>${budgetLabel}: <strong>${money(b.spent)}</strong> of ${money(b.limit)} spent</span>
              <span>${b.remaining >= 0 ? `${money(b.remaining)} remaining` : `${money(-b.remaining)} over budget`}</span></div>
            <div class="meter ${b.status}" role="progressbar" aria-label="${budgetLabel} used" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(100, Math.round(b.percent))}"><i style="width:${Math.min(100, b.percent)}%"></i></div>`
          : `<div class="row"><span>No budget set for ${UI.FULL_MONTHS[b.month - 1]}.</span><a href="#/budgets">Set a budget</a></div>`}
        </div>
      </section>

      <div class="grid-2">
        <article class="card"><h2>Income vs expenses</h2><div class="chart-box"><canvas id="cBar" aria-label="Income versus expenses by month" role="img"></canvas></div></article>
        <article class="card"><h2>Spending by category</h2>
          ${d.categories.length ? '<div class="chart-box"><canvas id="cDonut" aria-label="Expenses by category" role="img"></canvas></div>' : UI.empty('No expenses in this range', 'Add an expense to see where your money goes.')}
        </article>
      </div>
      <article class="card stack"><div><h2>${d.spending.granularity === 'day' ? 'Daily spending' : 'Monthly spending'}</h2>
        ${d.spending.points.length ? '<div class="chart-box"><canvas id="cLine" aria-label="Spending over time" role="img"></canvas></div>' : UI.empty('Nothing to chart yet', 'Spending appears here once you add expenses.')}</div></article>

      <div class="grid-3">
        <article class="card">
          <div class="card-head"><h2>Recent transactions</h2><a href="#/transactions">View all</a></div>
          ${d.recent.length ? `<ul class="list">${d.recent.map((t) => `
            <li><div class="main-col"><strong>${esc(t.title)}</strong><small>${esc(t.category)} · ${date(t.date)}</small></div>
            <span class="amt ${t.type}">${t.type === 'income' ? '+' : '−'}${money(t.amount)}</span></li>`).join('')}</ul>`
          : UI.empty('No transactions yet', 'Use “Add transaction” to record your first one.')}
        </article>
        <article class="card">
          <div class="card-head"><h2>Upcoming bills</h2><a href="#/bills">Manage</a></div>
          ${d.upcomingBills.length ? `<ul class="list">${d.upcomingBills.map((x) => `
            <li><div class="main-col"><strong>${esc(x.title)}</strong><small>${date(x.dueDate)} · ${money(x.amount)}</small></div>${billBadge(x)}</li>`).join('')}</ul>`
          : UI.empty('No bills tracked', 'Add recurring bills to see due dates here.')}
        </article>
        <article class="card">
          <div class="card-head"><h2>Savings goals</h2><a href="#/savings">View</a></div>
          ${d.savings.goals.length ? d.savings.goals.map((g) => `
            <div class="mini-goal"><div class="row"><strong>${esc(g.title)}</strong><span>${Math.min(100, Math.round(g.progress))}%</span></div>
            <div class="meter goal ${g.completed ? 'done' : ''}"><i style="width:${Math.min(100, g.progress)}%"></i></div></div>`).join('')
          : UI.empty('No goals yet', 'Create a goal to start saving towards it.')}
        </article>
      </div>`;

    view.querySelector('#preset').onchange = (e) => { preset = e.target.value; if (preset !== 'custom') render(view); else render(view); };
    const cf = view.querySelector('#cfrom'), ct = view.querySelector('#cto');
    if (cf) {
      const apply = () => { custom = { from: cf.value, to: ct.value }; if (cf.value && ct.value && cf.value <= ct.value) render(view); };
      cf.onchange = apply; ct.onchange = apply;
    }
    view.querySelector('#quickAdd').onclick = () => Transactions.openForm({ onDone: () => render(view) });
    drawCharts(view, d);
  }

  function drawCharts(view, d) {
    if (!window.Chart) {
      view.querySelectorAll('.chart-box').forEach((box) => { box.innerHTML = '<p class="muted pad">Charts could not load. Check your internet connection and reload.</p>'; });
      return;
    }
    const c = UI.chartColors();
    UI.chart('cBar', {
      type: 'bar',
      data: {
        labels: d.monthly.map((m) => UI.monthLabel(m.month)),
        datasets: [
          { label: 'Income', data: d.monthly.map((m) => m.income), backgroundColor: c.income, borderRadius: 6 },
          { label: 'Expenses', data: d.monthly.map((m) => m.expense), backgroundColor: c.expense, borderRadius: 6 }
        ]
      },
      options: UI.chartOptions('bar')
    });
    if (d.categories.length) {
      UI.chart('cDonut', {
        type: 'doughnut',
        data: {
          labels: d.categories.map((x) => x.category),
          datasets: [{ data: d.categories.map((x) => x.total), backgroundColor: c.palette, borderColor: c.surface, borderWidth: 2 }]
        },
        options: UI.chartOptions('doughnut')
      });
    }
    if (d.spending.points.length) {
      UI.chart('cLine', {
        type: 'line',
        data: {
          labels: d.spending.points.map((p) => (d.spending.granularity === 'day' ? date(p.label) : UI.monthLabel(p.label))),
          datasets: [{ label: 'Spending', data: d.spending.points.map((p) => p.total), borderColor: c.expense, backgroundColor: 'transparent', tension: 0.3, pointRadius: d.spending.points.length > 40 ? 0 : 3 }]
        },
        options: UI.chartOptions('line', false)
      });
    }
  }

  window.Dashboard = { render };
})();
