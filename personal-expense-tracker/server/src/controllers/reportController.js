const Transaction = require('../models/Transaction');
const { HttpError, wrap } = require('../middleware/error');
const { DAY, startOfDay, parseOptional, dateRange } = require('../services/dates');
const { goalsWithProgress } = require('../services/savingsService');
const { round2 } = require('../services/helpers');

const PERIODS = ['daily', 'weekly', 'monthly'];

function resolveRange(q) {
  const now = new Date();
  const to = startOfDay(parseOptional(q.to) || now);
  const from = startOfDay(parseOptional(q.from) || new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)));
  if (from > to) throw new HttpError(400, 'The start date must be before the end date');
  return { from, to, range: dateRange(from.toISOString(), to.toISOString()) };
}

const iso = (d) => d.toISOString().slice(0, 10);

function keyFor(period, date) {
  if (period === 'daily') return iso(date);
  if (period === 'monthly') return iso(date).slice(0, 7);
  const sinceMonday = (date.getUTCDay() + 6) % 7; // weeks start on Monday
  return iso(new Date(startOfDay(date).getTime() - sinceMonday * DAY));
}

function allKeys(period, from, to) {
  const keys = [];
  const end = keyFor(period, to);
  let cursor = new Date(startOfDay(from));
  if (period === 'weekly') cursor = new Date(keyFor('weekly', from));
  if (period === 'monthly') cursor = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), 1));
  for (;;) {
    const key = keyFor(period, cursor);
    keys.push(key);
    if (key >= end) break;
    if (keys.length > 400) throw new HttpError(400, 'That date range is too long for this report type. Choose a shorter range or a longer period.');
    cursor = period === 'monthly'
      ? new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1))
      : new Date(cursor.getTime() + (period === 'weekly' ? 7 : 1) * DAY);
  }
  return keys;
}

exports.get = wrap(async (req, res) => {
  const period = PERIODS.includes(req.query.period) ? req.query.period : 'monthly';
  const { from, to, range } = resolveRange(req.query);
  const keys = allKeys(period, from, to);
  const [txs, goals] = await Promise.all([
    Transaction.find({ userId: req.userId, date: range }).lean(),
    goalsWithProgress(req.userId)
  ]);

  const buckets = Object.fromEntries(keys.map((k) => [k, { key: k, income: 0, expense: 0 }]));
  const cats = {};
  let income = 0;
  let expense = 0;
  txs.forEach((t) => {
    const bucket = buckets[keyFor(period, new Date(t.date))];
    if (bucket) bucket[t.type] += t.amount;
    if (t.type === 'income') income += t.amount;
    else {
      expense += t.amount;
      cats[t.category] = (cats[t.category] || 0) + t.amount;
    }
  });

  const categories = Object.entries(cats)
    .map(([category, total]) => ({ category, total: round2(total), percent: expense ? Math.round((total / expense) * 1000) / 10 : 0 }))
    .sort((a, b) => b.total - a.total);

  res.json({
    period,
    from: iso(from),
    to: iso(to),
    summary: {
      income: round2(income),
      expense: round2(expense),
      net: round2(income - expense),
      savingsRate: income > 0 ? Math.round(((income - expense) / income) * 1000) / 10 : null,
      transactions: txs.length
    },
    series: keys.map((k) => ({ key: k, income: round2(buckets[k].income), expense: round2(buckets[k].expense), net: round2(buckets[k].income - buckets[k].expense) })),
    categories,
    topCategory: categories[0] || null,
    savings: goals.map((g) => ({ _id: g._id, title: g.title, saved: g.saved, targetAmount: g.targetAmount, progress: g.progress, completed: g.completed }))
  });
});

// Spreadsheet apps can run text that starts with these characters as formulas, so they are neutralised.
const cell = (value) => {
  let s = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

exports.exportData = wrap(async (req, res) => {
  const format = req.query.format === 'json' ? 'json' : 'csv';
  const { from, to, range } = resolveRange(req.query);
  const txs = await Transaction.find({ userId: req.userId, date: range }).sort({ date: 1, createdAt: 1 }).lean();
  const name = `expense-tracker-${iso(from)}-to-${iso(to)}.${format}`;
  res.set('Content-Disposition', `attachment; filename="${name}"`);

  if (format === 'json') {
    return res.json({
      exportedAt: new Date().toISOString(),
      from: iso(from),
      to: iso(to),
      transactions: txs.map((t) => ({
        date: iso(new Date(t.date)), type: t.type, title: t.title, category: t.category,
        paymentMethod: t.paymentMethod, amount: t.amount, description: t.description
      }))
    });
  }
  const header = ['Date', 'Type', 'Title', 'Category', 'Payment method', 'Amount', 'Description'];
  const rows = txs.map((t) => [iso(new Date(t.date)), t.type, t.title, t.category, t.paymentMethod, t.amount, t.description].map(cell).join(','));
  res.type('text/csv').send([header.join(','), ...rows].join('\r\n'));
});
