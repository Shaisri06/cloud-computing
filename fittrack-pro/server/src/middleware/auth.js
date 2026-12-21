const jwt = require("jsonwebtoken");
// The user id always comes from the verified token, never from the request body.
module.exports = (q, s, n) => {
  const t = (q.headers.authorization || "").replace("Bearer ", "");
  try { q.uid = jwt.verify(t, process.env.JWT_SECRET).id; n(); }
  catch { s.status(401).json({ message: "Please log in" }); }
};
