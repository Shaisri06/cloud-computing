const RecurringBill = require('../models/RecurringBill');
const BillPayment = require('../models/BillPayment');
const Transaction = require('../models/Transaction');
const { HttpError, wrap } = require('../middleware/error');
const v = require('../middleware/validate');
const { parseDate, startOfDay, addPeriod } = require('../services/dates');
const { decorate } = require('../services/billService');

const FREQUENCIES = ['daily', 'weekly', 'monthly', 'yearly'];

function clean(b) {
  const dueDate = parseDate(b.dueDate, 'Due date');
  return {
    title: v.str(b.title, 'Bill name', { max: 100 }),
    amount: v.amount(b.amount),
    category: v.str(b.category, 'Category', { max: 50, required: false }) || 'Bills',
    frequency: v.oneOf(b.frequency, FREQUENCIES, 'Frequency'),
    dueDate,
    anchorDay: dueDate.getUTCDate(),
    status: b.status ? v.oneOf(b.status, ['active', 'paused'], 'Status') : 'active'
  };
}

exports.list = wrap(async (req, res) => {
  const bills = await RecurringBill.find({ userId: req.userId }).sort({ dueDate: 1 }).lean();
  res.json({ bills: bills.map(decorate) });
});

exports.create = wrap(async (req, res) => {
  const bill = await RecurringBill.create({ ...clean(req.body), userId: req.userId });
  res.status(201).json(decorate(bill));
});

exports.update = wrap(async (req, res) => {
  const bill = await RecurringBill.findOneAndUpdate(
    { _id: req.params.id, userId: req.userId }, clean(req.body), { new: true, runValidators: true }
  );
  if (!bill) throw new HttpError(404, 'Bill not found');
  res.json(decorate(bill));
});

exports.remove = wrap(async (req, res) => {
  const bill = await RecurringBill.findOneAndDelete({ _id: req.params.id, userId: req.userId });
  if (!bill) throw new HttpError(404, 'Bill not found');
  res.json({ message: 'Bill deleted' });
});

// Records a payment, optionally logs it as an expense, then moves the due date to the next period.
exports.pay = wrap(async (req, res) => {
  const bill = await RecurringBill.findOne({ _id: req.params.id, userId: req.userId });
  if (!bill) throw new HttpError(404, 'Bill not found');

  const hasAmount = req.body.amount !== undefined && req.body.amount !== '';
  const amount = hasAmount ? v.amount(req.body.amount) : bill.amount;
  const paidAt = req.body.paidAt ? parseDate(req.body.paidAt, 'Payment date') : startOfDay(new Date());
  const recordExpense = req.body.recordExpense !== false && req.body.recordExpense !== 'false';

  let tx = null;
  if (recordExpense) {
    tx = await Transaction.create({
      userId: req.userId,
      title: bill.title,
      amount,
      type: 'expense',
      category: bill.category || 'Bills',
      date: paidAt,
      paymentMethod: v.str(req.body.paymentMethod, 'Payment method', { max: 50, required: false }) || 'Cash',
      description: 'Recurring bill payment'
    });
  }
  const payment = await BillPayment.create({
    userId: req.userId, billId: bill._id, title: bill.title, amount, dueDate: bill.dueDate, paidAt, transactionId: tx ? tx._id : null
  });
  bill.dueDate = addPeriod(bill.dueDate, bill.frequency, bill.anchorDay);
  await bill.save();
  res.status(201).json({ payment, bill: decorate(bill) });
});

exports.payments = wrap(async (req, res) => {
  const filter = { userId: req.userId };
  if (req.query.billId) filter.billId = String(req.query.billId);
  const payments = await BillPayment.find(filter).sort({ paidAt: -1, createdAt: -1 }).limit(200).lean();
  res.json({ payments });
});
