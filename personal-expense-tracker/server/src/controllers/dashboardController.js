const Transaction = require('../models/Transaction');
const RecurringBill = require('../models/RecurringBill');
const { wrap } = require('../middleware/error');
const { dateRange, parseOptional } = require('../services/dates');
const stats = require('../services/statsService');
const { budgetsForMonth } = require('../services/budgetService');
const { goalsWithProgress } = require('../services/savingsService');
const { decorate } = require('../services/billService');
const { round2 } = require('../services/helpers');

exports.get = wrap(async (req, res) => {
  const { from, to } = req.query;
  const uid = req.userId;
  const range = dateRange(from, to);
  const ref = parseOptional(to) || new Date();
  const year = ref.getUTCFullYear();
  const month = ref.getUTCMonth() + 1;

  const [inRange, allTime, categories, monthly, spending, budget, goals, recent, bills] = await Promise.all([
    stats.totals(uid, range),
    stats.totals(uid, null),
    stats.expenseByCategory(uid, range),
    stats.monthlySeries(uid, year, month, 6),
    stats.spendingSeries(uid, from, to),
    budgetsForMonth(uid, year, month),
    goalsWithProgress(uid),
    Transaction.find({ userId: uid }).sort({ date: -1, createdAt: -1 }).limit(8).lean(),
    RecurringBill.find({ userId: uid, status: 'active' }).sort({ dueDate: 1 }).limit(5).lean()
  ]);

  res.json({
    range: { from: from || null, to: to || null },
    totals: {
      income: inRange.income,
      expense: inRange.expense,
      net: round2(inRange.income - inRange.expense),
      balance: round2(allTime.income - allTime.expense)
    },
    // Savings are tracked separately and are not deducted from the balance.
    savings: {
      saved: round2(goals.reduce((s, g) => s + g.saved, 0)),
      target: round2(goals.reduce((s, g) => s + g.targetAmount, 0)),
      goals: [...goals].sort((a, b) => Number(a.completed) - Number(b.completed)).slice(0, 3)
    },
    budget: { year, month, ...budget.totals, count: budget.items.length },
    categories,
    monthly,
    spending,
    recent,
    upcomingBills: bills.map(decorate)
  });
});
