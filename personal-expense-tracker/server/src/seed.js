// Optional demo data: node src/seed.js  (or: npm run seed)
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const bcrypt = require('bcryptjs');
const connectDB = require('./config/db');
const User = require('./models/User');
const Transaction = require('./models/Transaction');
const Budget = require('./models/Budget');
const SavingsGoal = require('./models/SavingsGoal');
const SavingsEntry = require('./models/SavingsEntry');
const RecurringBill = require('./models/RecurringBill');
const BillPayment = require('./models/BillPayment');

const EMAIL = 'shaisri@example.com';
const PASSWORD = 'Demo@1234';

const expenses = [
  [5, 'House rent', 'Rent', 8000, 'Bank Transfer'], [3, 'Groceries', 'Food', 1000, 'UPI'],
  [9, 'Lunch with friends', 'Food', 450, 'UPI'], [14, 'Bus pass', 'Transport', 600, 'Cash'],
  [18, 'Groceries', 'Food', 1200, 'UPI'], [7, 'Movie night', 'Entertainment', 350, 'Debit Card'],
  [11, 'Mobile recharge', 'Recharge', 299, 'UPI'], [21, 'Online course', 'Education', 2000, 'Net Banking'],
  [16, 'New clothes', 'Shopping', 1500, 'Credit Card'], [24, 'Pharmacy', 'Healthcare', 500, 'Cash'],
  [27, 'Auto fare', 'Transport', 250, 'Cash']
];
const income = [[1, 'Monthly salary', 'Salary', 25000, 'Bank Transfer'], [12, 'Logo design project', 'Freelance', 4000, 'UPI']];

(async () => {
  await connectDB();
  const old = await User.findOne({ email: EMAIL });
  if (old) {
    const q = { userId: old._id };
    await Promise.all([Transaction, Budget, SavingsGoal, SavingsEntry, RecurringBill, BillPayment].map((M) => M.deleteMany(q)));
    await old.deleteOne();
  }
  const user = await User.create({ name: 'Shaisri', email: EMAIL, passwordHash: await bcrypt.hash(PASSWORD, 12) });
  const userId = user._id;
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

  const txs = [];
  for (let back = 0; back < 4; back += 1) {
    const y = now.getUTCFullYear();
    const m = now.getUTCMonth() - back;
    const add = (type, rows) => rows.forEach(([day, title, category, amount, paymentMethod]) => {
      const date = new Date(Date.UTC(y, m, day));
      if (date.getTime() <= today) txs.push({ userId, title, category, amount, paymentMethod, type, date });
    });
    add('income', back < 3 ? income : [income[0]]);
    add('expense', expenses);
  }
  await Transaction.insertMany(txs);

  const month = now.getUTCMonth() + 1;
  const year = now.getUTCFullYear();
  await Budget.insertMany([['Food', 5000], ['Shopping', 3000], ['Transport', 2000], ['Entertainment', 1500]].map(([category, limit]) => ({ userId, category, limit, month, year })));

  const goals = await SavingsGoal.insertMany([
    { userId, title: 'Buy a laptop', targetAmount: 60000, deadline: new Date(Date.UTC(year + 1, 5, 30)) },
    { userId, title: 'Emergency fund', targetAmount: 50000 },
    { userId, title: 'Vacation', targetAmount: 30000, deadline: new Date(Date.UTC(year + 1, 2, 15)) }
  ]);
  await SavingsEntry.insertMany([
    { userId, goalId: goals[0]._id, amount: 6000, date: new Date(today - 40 * 864e5) },
    { userId, goalId: goals[0]._id, amount: 4000, date: new Date(today - 10 * 864e5) },
    { userId, goalId: goals[1]._id, amount: 12000, date: new Date(today - 25 * 864e5) },
    { userId, goalId: goals[2]._id, amount: 3000, date: new Date(today - 5 * 864e5) }
  ]);

  const due = (offset) => new Date(today + offset * 864e5);
  await RecurringBill.insertMany([
    { userId, title: 'Electricity bill', amount: 850, category: 'Bills', frequency: 'monthly', dueDate: due(3), anchorDay: due(3).getUTCDate() },
    { userId, title: 'Internet', amount: 599, category: 'Bills', frequency: 'monthly', dueDate: due(9), anchorDay: due(9).getUTCDate() },
    { userId, title: 'OTT subscription', amount: 199, category: 'Entertainment', frequency: 'monthly', dueDate: due(-2), anchorDay: due(-2).getUTCDate() },
    { userId, title: 'House rent', amount: 8000, category: 'Rent', frequency: 'monthly', dueDate: due(17), anchorDay: due(17).getUTCDate() }
  ]);

  console.log(`Demo data created. Log in with ${EMAIL} / ${PASSWORD}`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
