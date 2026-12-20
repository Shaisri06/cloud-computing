const Budget = require('../models/Budget');
const { HttpError, wrap } = require('../middleware/error');
const v = require('../middleware/validate');
const { budgetsForMonth } = require('../services/budgetService');

function monthYear(src) {
  const now = new Date();
  const has = (k) => src[k] !== undefined && src[k] !== '';
  return {
    year: has('year') ? v.int(src.year, 'Year', 2000, 2100) : now.getUTCFullYear(),
    month: has('month') ? v.int(src.month, 'Month', 1, 12) : now.getUTCMonth() + 1
  };
}

exports.list = wrap(async (req, res) => {
  const { year, month } = monthYear(req.query);
  res.json(await budgetsForMonth(req.userId, year, month));
});

// Creates the budget for a category/month, or updates its limit if one already exists.
exports.upsert = wrap(async (req, res) => {
  const { year, month } = monthYear(req.body);
  const category = v.str(req.body.category, 'Category', { max: 50 });
  const limit = v.amount(req.body.limit, 'Budget limit');
  const budget = await Budget.findOneAndUpdate(
    { userId: req.userId, category, year, month },
    { $set: { limit } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
  res.json(budget);
});

exports.update = wrap(async (req, res) => {
  const budget = await Budget.findOneAndUpdate(
    { _id: req.params.id, userId: req.userId },
    { $set: { limit: v.amount(req.body.limit, 'Budget limit') } },
    { new: true, runValidators: true }
  );
  if (!budget) throw new HttpError(404, 'Budget not found');
  res.json(budget);
});

exports.remove = wrap(async (req, res) => {
  const budget = await Budget.findOneAndDelete({ _id: req.params.id, userId: req.userId });
  if (!budget) throw new HttpError(404, 'Budget not found');
  res.json({ message: 'Budget deleted' });
});
