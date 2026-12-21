const r = require("express").Router();
const jwt = require("jsonwebtoken"), bcrypt = require("bcryptjs"), rl = require("express-rate-limit"), db = require("../config/db");
const { shape } = require("./shape");
const lim = rl({ windowMs: 15 * 60 * 1000, limit: 50, message: { message: "Too many attempts, try again later" } });
const tok = u => jwt.sign({ id: u.id }, process.env.JWT_SECRET, { expiresIn: "7d" });
const bad = (s, m, c = 400) => s.status(c).json({ message: m });

r.post("/register", lim, async (q, s) => {
  try {
    const name = String(q.body.name || "Shaisri").trim().slice(0, 50) || "Shaisri", email = String(q.body.email || "").trim().toLowerCase(), pw = String(q.body.password || "");
    if (!/^\S+@\S+\.\S+$/.test(email)) return bad(s, "A valid email is required");
    if (pw.length < 6) return bad(s, "Password must be at least 6 characters");
    const u = (await db.query("INSERT INTO users(name,email,password) VALUES($1,$2,$3) RETURNING *", [name, email, await bcrypt.hash(pw, 10)])).rows[0];
    s.status(201).json({ token: tok(u), user: shape(u) });
  } catch (e) { e.code === "23505" ? bad(s, "Email already registered", 409) : bad(s, e.message, 500); }
});
r.post("/login", lim, async (q, s) => {
  try {
    const u = (await db.query("SELECT * FROM users WHERE email=$1", [String(q.body.email || "").trim().toLowerCase()])).rows[0];
    if (!u || !(await bcrypt.compare(String(q.body.password || ""), u.password))) return bad(s, "Incorrect email or password", 401);
    s.json({ token: tok(u), user: shape(u) });
  } catch (e) { bad(s, e.message, 500); }
});
module.exports = r;
