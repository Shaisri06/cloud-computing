// Reports: daily / weekly / monthly summaries, category breakdown, CSV and JSON export.
(function () {
  const { esc, money, date, icon } = UI;
  let state = null;

  function defaults(period) {
    const now = new Date();
    const y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
    const iso = (yy, mm, dd) => UI.ymd(Date.UTC(yy, mm, dd));
    if (period === 'daily') return { from: iso(y, m, d - 29), to: iso(y, m, d) };
    if (period === 'weekly') return { from: iso(y, m, d - 83), to: iso(y, m, d) };
    return { from: iso(y, 0, 1), to: iso(y, m, d) };
  }

  const label = (period, key) => (period === 'monthly' ? UI.monthLabel(key) : period === 'weekly' ? 'Week of ' + date(key) : date(key));

  async function render(view) {
    if (!state) state = { period: 'monthly', ...defaults('monthly') };
    const params = { period: state.period, from: state.from, to: state.to };

    view.innerHTML = `
      <div class="page-head"><div><h1>Reports</h1><p class="sub">Understand your spending patterns.</p></div></div>
      <div class="report-controls">
        <div class="field"><label for="rp">Group by</label><select id="rp">${UI.options([{ value: 'daily', label: 'Day' }, { value: 'weekly', label: 'Week' }, { value: 'monthly', label: 'Month' }], state.period)}</select></div>
        <div class="field"><label for="rf">From</label><input type="date" id="rf" value="${esc(state.from)}"></div>
        <div class="field"><label for="rt">To</label><input type="date" id="rt" value="${esc(state.to)}"></div>
        <div class="push">
          <button class="btn" id="expCsv">${icon('download', 16)} CSV</button>
          <button class="btn" id="expJson">${icon('download', 16)} JSON</button>
        </div>
      </div>
      <div id="reportBody">${UI.loading()}</div>`;

    view.querySelector('#rp').onchange = (e) => { state = { period: e.target.value, ...defaults(e.target.value) }; render(view); };
    const apply = () => {
      const f = view.querySelector('#rf').value, t = view.querySelector('#rt').value;
      if (f && t && f <= t) { state.from = f; state.to = t; render(view); }
    };
    view.querySelector('#rf').onchange = apply;
    view.querySelector('#rt').onchange = apply;
    const exp = (format) => async () => {
      try { await API.download('/reports/export', { format, from: state.from, to: state.to }, `expense-tracker-${state.from}-to-${state.to}.${format}`); }
      catch (e) { UI.toast(e.message, 'error'); }
    };
    view.querySelector('#expCsv').onclick = exp('csv');
    view.querySelector('#expJson').onclick = exp('json');

    const body = view.querySelector('#reportBody');
    let r;
    try { r = await API.get('/reports', { params }); } catch (e) { body.innerHTML = `<div class="note">${esc(e.message)}</div>`; return; }
    const s = r.summary;

    body.innerHTML = `
      <div class="tiles">
        <div class="tile in"><span>Income</span><strong>${money(s.income)}</strong></div>
        <div class="tile out"><span>Expenses</span><strong>${money(s.expense)}</strong></div>
        <div class="tile"><span>Net (income − expenses)</span><strong>${s.net < 0 ? '−' : ''}${money(Math.abs(s.net))}</strong></div>
        <div class="tile"><span>Share of income kept</span><strong>${s.savingsRate === null ? '—' : s.savingsRate + '%'}</strong></div>
      </div>
      ${r.topCategory ? `<div class="callout"><strong>${esc(r.topCategory.category)}</strong> is your highest spending category: ${money(r.topCategory.total)}, or ${r.topCategory.percent}% of your expenses.</div>` : ''}
      <div class="grid-2">
        <article class="card"><h2>Income vs expenses</h2><div class="chart-box"><canvas id="rBar" role="img" aria-label="Income versus expenses by period"></canvas></div></article>
        <article class="card"><h2>Expense trend</h2><div class="chart-box"><canvas id="rLine" role="img" aria-label="Expense trend"></canvas></div></article>
      </div>
      <div class="grid-2">
        <article class="card"><h2>Category-wise expenses</h2>
          ${r.categories.length ? `<div class="chart-box"><canvas id="rDonut" role="img" aria-label="Expenses by category"></canvas></div>` : UI.empty('No expenses in this range', 'Try a wider date range.')}
        </article>
        <article class="card"><h2>Category breakdown</h2>
          ${r.categories.length ? `<div class="table-wrap"><table class="cat-table"><thead><tr><th>Category</th><th class="num">Amount</th><th class="num">Share</th></tr></thead><tbody>
            ${r.categories.map((c, i) => `<tr><td><span class="dot" style="background:${UI.chartColors().palette[i % 10]}"></span>${esc(c.category)}</td><td class="num">${money(c.total)}</td><td class="num">${c.percent}%</td></tr>`).join('')}
          </tbody></table></div>` : UI.empty('Nothing to show', 'Expenses will be broken down by category here.')}
        </article>
      </div>
      <article class="card" style="margin-bottom:20px"><h2>${UI.cap(r.period)} summary</h2>
        <div class="table-wrap"><table><thead><tr><th>Period</th><th class="num">Income</th><th class="num">Expenses</th><th class="num">Net</th></tr></thead><tbody>
          ${r.series.slice().reverse().map((p) => `<tr><td>${esc(label(r.period, p.key))}</td><td class="num pos">${money(p.income)}</td><td class="num" style="color:var(--expense)">${money(p.expense)}</td><td class="num">${p.net < 0 ? '−' : ''}${money(Math.abs(p.net))}</td></tr>`).join('')}
        </tbody></table></div></article>
      <article class="card"><h2>Savings progress</h2>
        ${r.savings.length ? r.savings.map((g) => `<div class="mini-goal"><div class="row"><strong>${esc(g.title)}</strong><span>${money(g.saved)} of ${money(g.targetAmount)} · ${Math.min(100, Math.round(g.progress))}%</span></div><div class="meter goal ${g.completed ? 'done' : ''}"><i style="width:${Math.min(100, g.progress)}%"></i></div></div>`).join('')
        : UI.empty('No savings goals', 'Create a goal to track its progress here.')}
      </article>`;

    if (!window.Chart) { body.querySelectorAll('.chart-box').forEach((b) => { b.innerHTML = '<p class="muted pad">Charts could not load. Check your internet connection.</p>'; }); return; }
    const c = UI.chartColors();
    const labels = r.series.map((p) => label(r.period, p.key));
    UI.chart('rBar', { type: 'bar', data: { labels, datasets: [
      { label: 'Income', data: r.series.map((p) => p.income), backgroundColor: c.income, borderRadius: 5 },
      { label: 'Expenses', data: r.series.map((p) => p.expense), backgroundColor: c.expense, borderRadius: 5 }] }, options: UI.chartOptions('bar') });
    UI.chart('rLine', { type: 'line', data: { labels, datasets: [
      { label: 'Expenses', data: r.series.map((p) => p.expense), borderColor: c.expense, backgroundColor: 'transparent', tension: 0.3, pointRadius: r.series.length > 40 ? 0 : 3 }] }, options: UI.chartOptions('line', false) });
    if (r.categories.length) {
      UI.chart('rDonut', { type: 'doughnut', data: { labels: r.categories.map((x) => x.category),
        datasets: [{ data: r.categories.map((x) => x.total), backgroundColor: c.palette, borderColor: c.surface, borderWidth: 2 }] }, options: UI.chartOptions('doughnut') });
    }
  }

  window.Reports = { render };
})();
