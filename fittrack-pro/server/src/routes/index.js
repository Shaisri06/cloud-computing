const r = require("express").Router(), db = require("../config/db");
const crud = require("./crud"), { R, clean, insert, bad } = require("./resources"), { shape } = require("./shape");
for (const k of Object.keys(R)) r.use("/" + k, crud(k));
const wrap = fn => (q, s) => fn(q, s).catch(e => s.status(e.validation || /^(22|23)/.test(e.code || "") ? 400 : 500).json({ message: e.message }));
const isDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d || "");

// ---- Reports / dashboard: SQL aggregation per day, no hard-coded values ----
async function summarize(uid, from, to) {
  if (!isDate(from) || !isDate(to) || to < from || (new Date(to) - new Date(from)) > 366 * 864e5) throw bad("Invalid date range (max 366 days)");
  const sum = (t, c) => `(SELECT COALESCE(SUM(${c}),0)::float8 FROM ${t} WHERE user_id=$1 AND date=d::date)`;
  const [days, mac] = await Promise.all([
    db.query(`SELECT d::date AS date, ${sum("activities", "steps")} AS steps, ${sum("activities", "calories")} AS "caloriesBurned", ${sum("activities", "duration")} AS "activityMinutes",
      ${sum("workouts", "duration")} AS "workoutMinutes", ${sum("meals", "calories")} AS "caloriesConsumed", ${sum("water", "amount")} AS "waterMl"
      FROM generate_series($2::timestamp,$3::timestamp,interval '1 day') d ORDER BY d`, [uid, from, to]),
    db.query(`SELECT COALESCE(SUM(protein),0)::float8 AS protein, COALESCE(SUM(carbs),0)::float8 AS carbs, COALESCE(SUM(fat),0)::float8 AS fat FROM meals WHERE user_id=$1 AND date BETWEEN $2 AND $3`, [uid, from, to])]);
  return { days: days.rows, macros: mac.rows[0] };
}
r.get("/reports", wrap(async (q, s) => s.json(await summarize(q.uid, q.query.from, q.query.to))));
r.get("/dashboard", wrap(async (q, s) => {
  const date = q.query.date || new Date().toISOString().slice(0, 10);
  const [{ days }, u, sl] = await Promise.all([summarize(q.uid, date, date), db.query("SELECT * FROM users WHERE id=$1", [q.uid]),
    db.query("SELECT COALESCE(SUM(duration),0)::float8 AS h FROM sleep WHERE user_id=$1 AND date=$2", [q.uid, date])]);
  const d = days[0];
  s.json({ date, steps: d.steps, caloriesBurned: d.caloriesBurned, waterMl: d.waterMl, workoutMinutes: d.workoutMinutes, caloriesConsumed: d.caloriesConsumed, sleepHours: sl.rows[0].h, targets: shape(u.rows[0]).targets });
}));

// ---- Settings ----
r.get("/settings", wrap(async (q, s) => s.json(shape((await db.query("SELECT * FROM users WHERE id=$1", [q.uid])).rows[0]))));
r.put("/settings", wrap(async (q, s) => {
  const b = q.body, p = b.profile || {}, set = [], add = (c, v) => set.push([c, v]);
  if (b.name !== undefined) { const n = String(b.name).trim(); if (!n || n.length > 50) throw bad("Name must be 1-50 characters"); add("name", n); }
  for (const k of ["age", "height", "weight"]) if (p[k] !== undefined) { const v = p[k] === "" || p[k] === null ? null : Number(p[k]); if (v !== null && !(v > 0 && v < 1000)) throw bad(`Invalid ${k}`); add(k, v); }
  if (p.preference !== undefined) add("preference", String(p.preference).slice(0, 100));
  if (b.preferences) { if (["light", "dark"].includes(b.preferences.theme)) add("theme", b.preferences.theme); if (typeof b.preferences.compact === "boolean") add("compact", b.preferences.compact); }
  for (const [k, c] of [["steps", "t_steps"], ["calories", "t_calories"], ["water", "t_water"], ["workout", "t_workout"]]) if (b.targets && +b.targets[k] > 0) add(c, +b.targets[k]);
  if (set.length) await db.query(`UPDATE users SET ${set.map(([c], i) => `"${c}"=$${i + 2}`).join(",")} WHERE id=$1`, [q.uid, ...set.map(x => x[1])]);
  s.json(shape((await db.query("SELECT * FROM users WHERE id=$1", [q.uid])).rows[0]));
}));

// ---- Export / import / reset ----
r.get("/export", wrap(async (q, s) => {
  const o = { exportedAt: new Date().toISOString(), settings: shape((await db.query("SELECT * FROM users WHERE id=$1", [q.uid])).rows[0]) };
  for (const k of Object.keys(R)) o[k] = (await db.query(`SELECT ${R[k].cols.map(c => `"${c.k}"`).join(",")}${k === "sleep" ? ",duration" : ""} FROM ${k} WHERE user_id=$1 ORDER BY created_at`, [q.uid])).rows;
  s.setHeader("Content-Disposition", "attachment; filename=fittrack-backup.json"); s.json(o);
}));
r.post("/import", async (q, s) => {
  const c = await db.getClient();
  try {
    await c.query("BEGIN"); let n = 0;
    for (const k of Object.keys(R)) {
      if (!Array.isArray(q.body[k])) continue;
      for (const x of q.body[k].slice(0, 5000)) { await insert(c, k, q.uid, clean(k, x && typeof x === "object" ? x : {}, true)); n++; }   // validated like normal input
    }
    await c.query("COMMIT"); s.json({ success: true, imported: n });
  } catch (e) { await c.query("ROLLBACK"); s.status(400).json({ message: "Import failed: " + e.message }); }
  finally { c.release(); }
});
r.delete("/reset", wrap(async (q, s) => { for (const k of Object.keys(R)) await db.query(`DELETE FROM ${k} WHERE user_id=$1`, [q.uid]); s.json({ success: true }); }));

module.exports = r;
