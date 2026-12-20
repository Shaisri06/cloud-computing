const Transaction = require('../models/Transaction');
const { oid, round2 } = require('./helpers');
const { DAY, startOfDay, parseOptional, dateRange } = require('./dates');

const baseMatch = (userId, range) => {
  const match = { userId: oid(userId) };
  if (range) match.date = range;
  return match;
};

async function totals(userId, range) {
  const rows = await Transaction.aggregate([
    { $match: baseMatch(userId, range) },
    { $group: { _id: '$type', total: { $sum: '$amount' } } }
  ]);
  const out = { income: 0, expense: 0 };
  rows.forEach((r) => { out[r._id] = round2(r.total); });
  return out;
}

async function expenseByCategory(userId, range) {
  const rows = await Transaction.aggregate([
    { $match: { ...baseMatch(userId, range), type: 'expense' } },
    { $group: { _id: '$category', total: { $sum: '$amount' } } },
    { $sort: { total: -1 } }
  ]);
  return rows.map((r) => ({ category: r._id, total: round2(r.total) }));
}

// Income and expense per calendar month for the `count` months ending at (year, month).
async function monthlySeries(userId, year, month, count = 6) {
  const start = new Date(Date.UTC(year, month - count, 1));
  const end = new Date(Date.UTC(year, month, 1));
  const rows = await Transaction.aggregate([
    { $match: { ...baseMatch(userId, { $gte: start, $lt: end }) } },
    { $group: { _id: { m: { $dateToString: { format: '%Y-%m', date: '$date' } }, t: '$type' }, total: { $sum: '$amount' } } }
  ]);
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const label = new Date(Date.UTC(year, month - count + i, 1)).toISOString().slice(0, 7);
    out.push({ month: label, income: 0, expense: 0 });
  }
  rows.forEach((r) => {
    const slot = out.find((o) => o.month === r._id.m);
    if (slot) slot[r._id.t] = round2(r.total);
  });
  return out;
}

// Expense totals per day (ranges up to 62 days) or per month (everything else).
async function spendingSeries(userId, from, to) {
  const f = parseOptional(from);
  const t = parseOptional(to);
  const range = dateRange(from, to);
  const days = f && t ? Math.round((startOfDay(t) - startOfDay(f)) / DAY) + 1 : null;
  const daily = days !== null && days > 0 && days <= 62;
  const rows = await Transaction.aggregate([
    { $match: { ...baseMatch(userId, range), type: 'expense' } },
    { $group: { _id: { $dateToString: { format: daily ? '%Y-%m-%d' : '%Y-%m', date: '$date' } }, total: { $sum: '$amount' } } },
    { $sort: { _id: 1 } }
  ]);
  const map = Object.fromEntries(rows.map((r) => [r._id, round2(r.total)]));
  if (!daily) return { granularity: 'month', points: rows.map((r) => ({ label: r._id, total: round2(r.total) })) };
  const points = [];
  const startMs = startOfDay(f).getTime();
  for (let i = 0; i < days; i += 1) {
    const label = new Date(startMs + i * DAY).toISOString().slice(0, 10);
    points.push({ label, total: map[label] || 0 });
  }
  return { granularity: 'day', points };
}

module.exports = { totals, expenseByCategory, monthlySeries, spendingSeries };
