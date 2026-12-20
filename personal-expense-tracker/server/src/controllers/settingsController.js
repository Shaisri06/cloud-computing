const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const SavingsGoal = require('../models/SavingsGoal');
const SavingsEntry = require('../models/SavingsEntry');
const RecurringBill = require('../models/RecurringBill');
const BillPayment = require('../models/BillPayment');
const { HttpError, wrap } = require('../middleware/error');
const v = require('../middleware/validate');

async function currentUser(req) {
  const user = await User.findById(req.userId);
  if (!user) throw new HttpError(401, 'Account not found. Please log in again');
  return user;
}

exports.update = wrap(async (req, res) => {
  const user = await currentUser(req);
  const b = req.body;
  if (b.name !== undefined) user.name = v.str(b.name, 'Name', { min: 2, max: 60 });
  if (b.email !== undefined) {
    const email = v.email(b.email);
    if (email !== user.email && (await User.exists({ email }))) throw new HttpError(409, 'That email is already in use');
    user.email = email;
  }
  const p = b.preferences || {};
  if (p.currency !== undefined) user.preferences.currency = v.oneOf(p.currency, ['INR', 'USD', 'EUR', 'GBP'], 'Currency');
  if (p.dateFormat !== undefined) user.preferences.dateFormat = v.oneOf(p.dateFormat, ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD', 'DD MMM YYYY'], 'Date format');
  if (p.theme !== undefined) user.preferences.theme = v.oneOf(p.theme, ['light', 'dark'], 'Theme');
  await user.save();
  res.json({ user: user.toPublic() });
});

exports.changePassword = wrap(async (req, res) => {
  const user = await currentUser(req);
  if (!(await bcrypt.compare(String(req.body.currentPassword || ''), user.passwordHash))) {
    throw new HttpError(400, 'Your current password is incorrect');
  }
  user.passwordHash = await bcrypt.hash(v.password(req.body.newPassword), 12);
  await user.save();
  res.json({ message: 'Password updated' });
});

exports.backup = wrap(async (req, res) => {
  const user = await currentUser(req);
  const q = { userId: req.userId };
  const [transactions, budgets, savingsGoals, savingsEntries, recurringBills, billPayments] = await Promise.all([
    Transaction.find(q).lean(), Budget.find(q).lean(), SavingsGoal.find(q).lean(),
    SavingsEntry.find(q).lean(), RecurringBill.find(q).lean(), BillPayment.find(q).lean()
  ]);
  res.set('Content-Disposition', `attachment; filename="expense-tracker-backup-${new Date().toISOString().slice(0, 10)}.json"`);
  res.json({ exportedAt: new Date().toISOString(), user: user.toPublic(), transactions, budgets, savingsGoals, savingsEntries, recurringBills, billPayments });
});

exports.deleteAccount = wrap(async (req, res) => {
  const user = await currentUser(req);
  if (!(await bcrypt.compare(String(req.body.password || ''), user.passwordHash))) {
    throw new HttpError(400, 'Password is incorrect');
  }
  const q = { userId: user._id };
  await Promise.all([
    Transaction.deleteMany(q), Budget.deleteMany(q), SavingsGoal.deleteMany(q),
    SavingsEntry.deleteMany(q), RecurringBill.deleteMany(q), BillPayment.deleteMany(q)
  ]);
  await user.deleteOne();
  res.json({ message: 'Account deleted' });
});
