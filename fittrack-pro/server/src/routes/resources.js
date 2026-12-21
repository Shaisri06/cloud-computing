// Table definitions + validation shared by CRUD, import and export. Only listed columns can ever be written.
const E = (k, o, r) => ({ k, t: "enum", o, r }), N = (k, min = 0, max = 1e7, r) => ({ k, t: "num", o: [min, max], r });
const S = (k, max = 100, r) => ({ k, t: "str", o: max, r }), D = (k, n) => ({ k, t: "date", n }), TM = k => ({ k, t: "time", r: 1 });
const mins = t => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };

const R = {
  activities: { cols: [E("type", ["Walking", "Running", "Cycling", "Swimming", "Gym", "Other"], 1), N("duration", 1, 1e4, 1), N("steps"), N("distance"), N("calories"), E("intensity", ["Low", "Medium", "High"]), D("date")] },
  workouts: { cols: [S("name", 100, 1), E("category", ["Strength", "Cardio", "HIIT", "Yoga", "Flexibility", "Other"]), N("duration", 1, 1e4, 1), { k: "exercises", t: "ex" }, D("date")] },
  meals: { cols: [S("name", 100, 1), E("mealType", ["Breakfast", "Lunch", "Dinner", "Snack"]), S("serving", 50), N("calories"), N("protein"), N("carbs"), N("fat"), D("date")] },
  water: { cols: [N("amount", 1, 5000, 1), D("date")] },
  sleep: { cols: [TM("bedtime"), TM("wake"), E("quality", ["Poor", "Fair", "Good", "Excellent"]), E("mood", ["Happy", "Energetic", "Normal", "Tired", "Stressed"]), D("date")],
    // overnight-safe: 22:30 -> 06:30 = 8h
    post: o => { if (o.bedtime && o.wake) o.duration = +(((mins(o.wake) - mins(o.bedtime) + 1440) % 1440) / 60).toFixed(2); return o; } },
  goals: { cols: [S("title", 100, 1), N("target", 0.01, 1e9, 1), N("current", 0, 1e9), S("unit", 20), D("deadline", 1)] },
  habits: { cols: [S("name", 100, 1), E("frequency", ["Daily", "Weekdays", "Weekly"]), { k: "history", t: "arr" }] }
};
const bad = m => Object.assign(new Error(m), { validation: true });
const chk = {
  enum: (v, c) => { if (!c.o.includes(v)) throw bad(`Invalid ${c.k}`); return v; },
  num: (v, c) => { v = Number(v); if (!Number.isFinite(v) || v < c.o[0] || v > c.o[1]) throw bad(`${c.k} must be between ${c.o[0]} and ${c.o[1]}`); return v; },
  str: (v, c) => String(v).trim().slice(0, c.o),
  date: v => { if (!/^\d{4}-\d{2}-\d{2}/.test(v)) throw bad("Invalid date"); return String(v).slice(0, 10); },
  time: v => { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) throw bad("Invalid time (use HH:MM)"); return v; },
  ex: v => JSON.stringify((Array.isArray(v) ? v : []).slice(0, 100).map(e => ({ name: String(e?.name || "").slice(0, 100), sets: +e?.sets || 0, reps: +e?.reps || 0, weight: String(e?.weight || "").slice(0, 40) })).filter(e => e.name)),
  arr: v => [].concat(v).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(-730)
};
function clean(k, b, create) {
  const o = {};
  for (const c of R[k].cols) {
    const v = b[c.k];
    if (v === undefined || v === "" || v === null) { if (v !== undefined && c.n) o[c.k] = null; else if (create && c.r) throw bad(`${c.k} is required`); continue; }
    o[c.k] = chk[c.t](v, c);
  }
  return R[k].post ? R[k].post(o) : o;
}
async function insert(db, k, uid, o) {
  const keys = Object.keys(o);
  return (await db.query(`INSERT INTO ${k}(user_id${keys.map(x => `,"${x}"`).join("")}) VALUES($1${keys.map((_, i) => `,$${i + 2}`).join("")}) RETURNING *`, [uid, ...keys.map(x => o[x])])).rows[0];
}
const out = r => { const { id, user_id, created_at, ...x } = r; return { _id: id, ...x }; };
module.exports = { R, clean, insert, out, bad };
