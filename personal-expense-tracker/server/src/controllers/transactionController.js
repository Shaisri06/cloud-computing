const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const { HttpError, wrap } = require('../middleware/error');
const v = require('../middleware/validate');
const { parseDate, dateRange } = require('../services/dates');
const { round2 } = require('../services/helpers');

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function clean(b) {
  return {
    title: v.str(b.title, 'Title', { max: 100 }),
    amount: v.amount(b.amount),
    type: v.oneOf(b.type, ['income', 'expense'], 'Type'),
    category: v.str(b.category, 'Category', { max: 50 }),
    date: parseDate(b.date, 'Date'),
    paymentMethod: v.str(b.paymentMethod, 'Payment method', { max: 50, required: false }) || 'Cash',
    description: v.str(b.description, 'Description', { max: 300, required: false })
  };
}

exports.list = wrap(async (req, res) => {
  const q = req.query;
  const filter = { userId: req.userId };
  if (['income', 'expense'].includes(q.type)) filter.type = q.type;
  if (q.category) filter.category = String(q.category);
  if (q.paymentMethod) filter.paymentMethod = String(q.paymentMethod);
  if (q.q) filter.title = new RegExp(escapeRe(String(q.q).slice(0, 60)), 'i');
  const range = dateRange(q.from, q.to);
  if (range) filter.date = range;

  const sortField = q.sort === 'amount' ? 'amount' : 'date';
  const dir = q.order === 'asc' ? 1 : -1;
  const page = Math.max(1, parseInt(q.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(q.limit, 10) || 20));

  const [items, total, agg] = await Promise.all([
    Transaction.find(filter).sort({ [sortField]: dir, createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Transaction.countDocuments(filter),
    Transaction.aggregate([
      { $match: { ...filter, userId: new mongoose.Types.ObjectId(req.userId) } },
      { $group: { _id: null, sum: { $sum: '$amount' } } }
    ])
  ]);
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)), sum: round2(agg[0]?.sum) });
});

exports.create = wrap(async (req, res) => {
  const tx = await Transaction.create({ ...clean(req.body), userId: req.userId });
  res.status(201).json(tx);
});

exports.update = wrap(async (req, res) => {
  const tx = await Transaction.findOneAndUpdate(
    { _id: req.params.id, userId: req.userId },
    clean(req.body),
    { new: true, runValidators: true }
  );
  if (!tx) throw new HttpError(404, 'Transaction not found');
  res.json(tx);
});

exports.remove = wrap(async (req, res) => {
  const tx = await Transaction.findOneAndDelete({ _id: req.params.id, userId: req.userId });
  if (!tx) throw new HttpError(404, 'Transaction not found');
  res.json({ message: 'Transaction deleted' });
});
