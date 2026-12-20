const { HttpError } = require('../middleware/error');

const DAY = 86400000;

const startOfDay = (d) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));

function parseDate(value, label = 'Date') {
  if (!value) throw new HttpError(400, `${label} is required`);
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new HttpError(400, `${label} is not a valid date`);
  return d;
}

function parseOptional(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

// Inclusive date range for Mongo queries. Returns null when neither bound is given.
function dateRange(from, to) {
  const f = parseOptional(from);
  const t = parseOptional(to);
  const q = {};
  if (f) q.$gte = startOfDay(f);
  if (t) q.$lt = new Date(startOfDay(t).getTime() + DAY);
  return Object.keys(q).length ? q : null;
}

// [start, endExclusive) of a calendar month (month is 1-12).
const monthBounds = (year, month) => [new Date(Date.UTC(year, month - 1, 1)), new Date(Date.UTC(year, month, 1))];

const daysInMonth = (year, monthIndex) => new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();

// Moves a due date forward by one billing period, keeping the original day of month where possible.
function addPeriod(date, frequency, anchorDay) {
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth();
  const anchor = anchorDay || date.getUTCDate();
  switch (frequency) {
    case 'daily': return new Date(date.getTime() + DAY);
    case 'weekly': return new Date(date.getTime() + 7 * DAY);
    case 'yearly': return new Date(Date.UTC(y + 1, m, Math.min(anchor, daysInMonth(y + 1, m))));
    default: {
      const ny = m === 11 ? y + 1 : y;
      const nm = (m + 1) % 12;
      return new Date(Date.UTC(ny, nm, Math.min(anchor, daysInMonth(ny, nm))));
    }
  }
}

module.exports = { DAY, startOfDay, parseDate, parseOptional, dateRange, monthBounds, addPeriod };
