const jwt = require('jsonwebtoken');
const { HttpError } = require('./error');

// Verifies the JWT and exposes the authenticated user's id as req.userId.
module.exports = function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Please log in to continue'));
  try {
    req.userId = jwt.verify(token, process.env.JWT_SECRET).id;
    next();
  } catch (e) {
    next(new HttpError(401, 'Your session has expired. Please log in again'));
  }
};
