// Small in-memory limiter for login/register. Use a shared store if you run several server instances.
const hits = new Map();

module.exports = (max = 20, windowMs = 15 * 60 * 1000) => (req, res, next) => {
  const now = Date.now();
  const entry = hits.get(req.ip) || { count: 0, start: now };
  if (now - entry.start > windowMs) { entry.count = 0; entry.start = now; }
  entry.count += 1;
  hits.set(req.ip, entry);
  if (entry.count > max) {
    return res.status(429).json({ message: 'Too many attempts. Please wait a few minutes and try again.' });
  }
  next();
};
