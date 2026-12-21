const r = require("express").Router();
const crud = require("./crud"), M = require("../models");

const mins = t => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
// Overnight-safe: 22:30 -> 06:30 = 8h
const sleepPre = o => {
  if (o.bedtime && o.wake && /^\d{2}:\d{2}$/.test(o.bedtime + "") && /^\d{2}:\d{2}$/.test(o.wake + ""))
    o.duration = +(((mins(o.wake) - mins(o.bedtime) + 1440) % 1440) / 60).toFixed(2);
  else delete o.duration;
  return o;
};
const habitPre = o => { if (o.history) o.history = [].concat(o.history).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(-730); return o; };

// name -> [Model, whitelisted fields, optional preprocessor]
const R = {
  activities: [M.Activity, ["type", "duration", "steps", "distance", "calories", "intensity", "date"]],
  workouts: [M.Workout, ["name", "category", "duration", "exercises", "date"]],
  meals: [M.Meal, ["name", "mealType", "serving", "calories", "protein", "carbs", "fat", "date"]],
  water: [M.Water, ["amount", "date"]],
  sleep: [M.Sleep, ["bedtime", "wake", "quality", "mood", "date", "duration"], sleepPre],
  goals: [M.Goal, ["title", "target", "current", "unit", "deadline"]],
  habits: [M.Habit, ["name", "frequency", "history"], habitPre]
};
const routers = {};
for (const [k, [Model, f, pre]] of Object.entries(R)) r.use("/" + k, (routers[k] = crud(Model, f, pre)));

const wrap = fn => (q, s) => fn(q, s).catch(e => s.status(400).json({ message: e.message }));

// ---- Reports / dashboard (computed from stored records) ----
async function summarize(uid, fromS, toS) {
  const from = new Date(fromS + "T00:00:00Z"), to = new Date(toS + "T23:59:59.999Z");
  if (isNaN(from) || isNaN(to) || to < from || to - from > 366 * 864e5) throw new Error("Invalid date range (max 366 days)");
  const f = { user: uid, date: { $gte: from, $lte: to } };
  const [a, w, m, wa] = await Promise.all([M.Activity.find(f).lean(), M.Workout.find(f).lean(), M.Meal.find(f).lean(), M.Water.find(f).lean()]);
  const days = {}, k = x => x.date.toISOString().slice(0, 10), macros = { protein: 0, carbs: 0, fat: 0 };
  for (let d = new Date(from); d <= to; d.setUTCDate(d.getUTCDate() + 1)) {
    const key = d.toISOString().slice(0, 10);
    days[key] = { date: key, steps: 0, caloriesBurned: 0, activityMinutes: 0, workoutMinutes: 0, caloriesConsumed: 0, waterMl: 0 };
  }
  a.forEach(x => { const d = days[k(x)]; if (d) { d.steps += x.steps; d.caloriesBurned += x.calories; d.activityMinutes += x.duration; } });
  w.forEach(x => { const d = days[k(x)]; if (d) d.workoutMinutes += x.duration; });
  wa.forEach(x => { const d = days[k(x)]; if (d) d.waterMl += x.amount; });
  m.forEach(x => { const d = days[k(x)]; if (d) { d.caloriesConsumed += x.calories; for (const n in macros) macros[n] += x[n] || 0; } });
  return { days: Object.values(days), macros };
}
r.get("/reports", wrap(async (q, s) => s.json(await summarize(q.uid, q.query.from, q.query.to))));
r.get("/dashboard", wrap(async (q, s) => {
  const date = q.query.date || new Date().toISOString().slice(0, 10);
  const [{ days }, u, sl] = await Promise.all([summarize(q.uid, date, date), M.User.findById(q.uid), M.Sleep.find({ user: q.uid, date: { $gte: new Date(date + "T00:00:00Z"), $lte: new Date(date + "T23:59:59.999Z") } })]);
  const d = days[0];
  s.json({ date, steps: d.steps, caloriesBurned: d.caloriesBurned, waterMl: d.waterMl, workoutMinutes: d.workoutMinutes,
    caloriesConsumed: d.caloriesConsumed, sleepHours: +sl.reduce((a, x) => a + x.duration, 0).toFixed(2), targets: u.targets });
}));

// ---- Settings ----
r.get("/settings", wrap(async (q, s) => s.json(await M.User.findById(q.uid).select("-password"))));
r.put("/settings", wrap(async (q, s) => {
  const b = q.body, set = {};
  if (b.name !== undefined) {
    const n = String(b.name).trim();
    if (!n || n.length > 50) return s.status(400).json({ message: "Name must be 1-50 characters" });
    set.name = n;
  }
  const p = b.profile || {};
  for (const k of ["age", "height", "weight"]) if (p[k] !== undefined) set["profile." + k] = p[k] === "" || p[k] === null ? null : +p[k];
  if (p.preference !== undefined) set["profile.preference"] = String(p.preference).slice(0, 100);
  if (b.preferences) {
    if (["light", "dark"].includes(b.preferences.theme)) set["preferences.theme"] = b.preferences.theme;
    if (typeof b.preferences.compact === "boolean") set["preferences.compact"] = b.preferences.compact;
  }
  for (const k of ["steps", "calories", "water", "workout"]) if (b.targets && +b.targets[k] > 0) set["targets." + k] = +b.targets[k];
  s.json(await M.User.findByIdAndUpdate(q.uid, { $set: set }, { new: true, runValidators: true }).select("-password"));
}));

// ---- Export / import / reset ----
r.get("/export", wrap(async (q, s) => {
  const u = await M.User.findById(q.uid).select("name profile preferences targets -_id").lean();
  const out = { exportedAt: new Date().toISOString(), settings: u };
  for (const [k, [Model]] of Object.entries(R)) out[k] = await Model.find({ user: q.uid }).select("-user -__v -createdAt -updatedAt -_id").lean();
  s.setHeader("Content-Disposition", "attachment; filename=fittrack-backup.json");
  s.json(out);
}));
r.post("/import", wrap(async (q, s) => {
  let n = 0;
  for (const [k, [Model]] of Object.entries(R)) {
    if (!Array.isArray(q.body[k])) continue;
    const docs = q.body[k].slice(0, 5000).map(x => ({ ...routers[k].prep(x && typeof x === "object" ? x : {}), user: q.uid }));
    await Model.insertMany(docs); n += docs.length;   // schema validation applies to every record
  }
  s.json({ success: true, imported: n });
}));
r.delete("/reset", wrap(async (q, s) => {
  for (const [Model] of Object.values(R)) await Model.deleteMany({ user: q.uid });
  s.json({ success: true });
}));

module.exports = r;
