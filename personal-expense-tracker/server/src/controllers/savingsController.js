const SavingsGoal = require('../models/SavingsGoal');
const SavingsEntry = require('../models/SavingsEntry');
const { HttpError, wrap } = require('../middleware/error');
const v = require('../middleware/validate');
const { parseDate, startOfDay } = require('../services/dates');
const { goalsWithProgress } = require('../services/savingsService');
const { round2 } = require('../services/helpers');

function cleanGoal(b) {
  return {
    title: v.str(b.title, 'Goal name', { max: 100 }),
    targetAmount: v.amount(b.targetAmount, 'Target amount'),
    deadline: b.deadline ? parseDate(b.deadline, 'Deadline') : null
  };
}

async function ownGoal(req) {
  const goal = await SavingsGoal.findOne({ _id: req.params.id, userId: req.userId });
  if (!goal) throw new HttpError(404, 'Savings goal not found');
  return goal;
}

exports.list = wrap(async (req, res) => {
  const goals = await goalsWithProgress(req.userId);
  res.json({
    goals,
    totals: {
      saved: round2(goals.reduce((s, g) => s + g.saved, 0)),
      target: round2(goals.reduce((s, g) => s + g.targetAmount, 0))
    }
  });
});

exports.createGoal = wrap(async (req, res) => {
  res.status(201).json(await SavingsGoal.create({ ...cleanGoal(req.body), userId: req.userId }));
});

exports.updateGoal = wrap(async (req, res) => {
  const goal = await SavingsGoal.findOneAndUpdate(
    { _id: req.params.id, userId: req.userId }, cleanGoal(req.body), { new: true, runValidators: true }
  );
  if (!goal) throw new HttpError(404, 'Savings goal not found');
  res.json(goal);
});

exports.removeGoal = wrap(async (req, res) => {
  const goal = await ownGoal(req);
  await SavingsEntry.deleteMany({ goalId: goal._id, userId: req.userId });
  await goal.deleteOne();
  res.json({ message: 'Goal deleted' });
});

// Contributions are separate savings movements: they never touch income or expense transactions.
exports.addEntry = wrap(async (req, res) => {
  const goal = await ownGoal(req);
  const entry = await SavingsEntry.create({
    userId: req.userId,
    goalId: goal._id,
    amount: v.amount(req.body.amount, 'Contribution'),
    date: req.body.date ? parseDate(req.body.date, 'Date') : startOfDay(new Date()),
    note: v.str(req.body.note, 'Note', { max: 200, required: false })
  });
  res.status(201).json(entry);
});

exports.listEntries = wrap(async (req, res) => {
  const goal = await ownGoal(req);
  const entries = await SavingsEntry.find({ goalId: goal._id, userId: req.userId }).sort({ date: -1, createdAt: -1 }).lean();
  res.json({ goal, entries });
});

exports.removeEntry = wrap(async (req, res) => {
  const entry = await SavingsEntry.findOneAndDelete({ _id: req.params.entryId, userId: req.userId });
  if (!entry) throw new HttpError(404, 'Contribution not found');
  res.json({ message: 'Contribution deleted' });
});
