const SavingsGoal = require('../models/SavingsGoal');
const SavingsEntry = require('../models/SavingsEntry');
const { oid, round2 } = require('./helpers');

async function goalsWithProgress(userId) {
  const [goals, sums] = await Promise.all([
    SavingsGoal.find({ userId }).sort({ createdAt: -1 }).lean(),
    SavingsEntry.aggregate([
      { $match: { userId: oid(userId) } },
      { $group: { _id: '$goalId', saved: { $sum: '$amount' }, entries: { $sum: 1 } } }
    ])
  ]);
  const map = Object.fromEntries(sums.map((s) => [String(s._id), s]));
  return goals.map((g) => {
    const saved = round2(map[String(g._id)]?.saved || 0);
    return {
      ...g,
      saved,
      entries: map[String(g._id)]?.entries || 0,
      progress: Math.round((saved / g.targetAmount) * 1000) / 10,
      remaining: Math.max(0, round2(g.targetAmount - saved)),
      completed: saved >= g.targetAmount
    };
  });
}

module.exports = { goalsWithProgress };
