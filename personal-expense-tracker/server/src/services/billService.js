const { DAY, startOfDay } = require('./dates');

// Adds days-until-due and a display state to a bill document.
function decorate(bill) {
  const b = typeof bill.toObject === 'function' ? bill.toObject() : bill;
  const daysUntil = Math.round((startOfDay(new Date(b.dueDate)) - startOfDay(new Date())) / DAY);
  let dueState = 'upcoming';
  if (b.status === 'paused') dueState = 'paused';
  else if (daysUntil < 0) dueState = 'overdue';
  else if (daysUntil <= 7) dueState = 'due-soon';
  return { ...b, daysUntil, dueState };
}

module.exports = { decorate };
