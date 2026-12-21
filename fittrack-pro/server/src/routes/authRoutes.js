const r = require("express").Router();
const jwt = require("jsonwebtoken"), bcrypt = require("bcryptjs"), rl = require("express-rate-limit");
const { User } = require("../models");
const lim = rl({ windowMs: 15 * 60 * 1000, limit: 50, message: { message: "Too many attempts, try again later" } });
const out = u => { const o = u.toObject(); delete o.password; return o; };
const tok = u => jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: "7d" });
const bad = (s, m, c = 400) => s.status(c).json({ message: m });

r.post("/register", lim, async (q, s) => {
  try {
    const name = String(q.body.name || "Shaisri").trim().slice(0, 50), email = String(q.body.email || "").trim().toLowerCase(), pw = String(q.body.password || "");
    if (!/^\S+@\S+\.\S+$/.test(email)) return bad(s, "A valid email is required");
    if (pw.length < 6) return bad(s, "Password must be at least 6 characters");
    if (await User.findOne({ email })) return bad(s, "Email already registered", 409);
    const u = await User.create({ name, email, password: await bcrypt.hash(pw, 10) });
    s.status(201).json({ token: tok(u), user: out(u) });
  } catch (e) { bad(s, e.message, 500); }
});
r.post("/login", lim, async (q, s) => {
  try {
    const u = await User.findOne({ email: String(q.body.email || "").trim().toLowerCase() });
    if (!u || !(await bcrypt.compare(String(q.body.password || ""), u.password))) return bad(s, "Incorrect email or password", 401);
    s.json({ token: tok(u), user: out(u) });
  } catch (e) { bad(s, e.message, 500); }
});
module.exports = r;
