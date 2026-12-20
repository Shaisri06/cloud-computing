const { HttpError } = require('./error');

const bad = (msg) => new HttpError(400, msg);

exports.str = (value, label, { min = 1, max = 100, required = true } = {}) => {
  const s = typeof value === 'string' ? value.trim() : '';
  if (!s) {
    if (required) throw bad(`${label} is required`);
    return '';
  }
  if (s.length < min || s.length > max) throw bad(`${label} must be ${min}-${max} characters`);
  return s;
};

exports.amount = (value, label = 'Amount') => {
  const n = Number(value);
  if (value === '' || value == null || !Number.isFinite(n) || n <= 0 || n > 1e9) {
    throw bad(`${label} must be a number greater than 0`);
  }
  return Math.round(n * 100) / 100;
};

exports.oneOf = (value, list, label) => {
  if (!list.includes(value)) throw bad(`${label} must be one of: ${list.join(', ')}`);
  return value;
};

exports.int = (value, label, min, max) => {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) throw bad(`${label} must be a whole number from ${min} to ${max}`);
  return n;
};

exports.email = (value) => {
  const s = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) || s.length > 120) throw bad('Enter a valid email address');
  return s;
};

exports.password = (value) => {
  if (typeof value !== 'string' || value.length < 8 || value.length > 72) throw bad('Password must be 8 to 72 characters');
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) throw bad('Password must include at least one letter and one number');
  return value;
};
