const Budget = require('../models/Budget');
const Transaction = require('../models/Transaction');
const { oid, round2 } = require('./helpers');
const { monthBounds } = require('./dates');

// Normal below 80%, warning from 80% up to 100%, exceeded above 100%.
const statusFor = (percent) => (percent > 100 ? 'exceeded' : percent >= 80 ? 'warning' : 'normal');

async function budgetsForMonth(userId, year, month) {
  const [start, end] = monthBounds(year, month);
  const [budgets, spentRows] = await Promise.all([
    Budget.find({ userId, year, month }).sort({ category: 1 }).lean(),
    Transaction.aggregate([
      { $match: { userId: oid(userId), type: 'expense', date: { $gte: start, $lt: end } } },
      { $group: { _id: '$category', total: { $sum: '$amount' } } }
    ])
  ]);
  const spentMap = Object.fromEntries(spentRows.map((r) => [r._id, r.total]));

  const items = budgets.map((b) => {
    const spent = round2(spentMap[b.category] || 0);
    const percent = Math.round((spent / b.limit) * 1000) / 10;
    return { ...b, spent, remaining: round2(b.limit - spent), percent, status: statusFor(percent) };
  });

  const limit = round2(items.reduce((s, i) => s + i.limit, 0));
  const spent = round2(items.reduce((s, i) => s + i.spent, 0));
  const percent = limit > 0 ? Math.round((spent / limit) * 1000) / 10 : 0;
  return { year, month, items, totals: { limit, spent, remaining: round2(limit - spent), percent, status: statusFor(percent) } };
}

module.exports = { budgetsForMonth, statusFor };
