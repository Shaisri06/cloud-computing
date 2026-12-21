const express = require("express"), db = require("../config/db");
const { R, clean, insert, out, bad } = require("./resources");
const isDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d || "");
// Every statement includes user_id from the verified token, so users can never touch each other's rows.
module.exports = k => {
  const r = express.Router(), hasDate = R[k].cols.some(c => c.k === "date");
  const wrap = fn => (q, s) => fn(q, s).catch(e => s.status(e.validation || /^(22|23)/.test(e.code || "") ? 400 : 500).json({ message: e.code === "22P02" ? "Invalid value" : e.message }));
  r.get("/", wrap(async (q, s) => {
    const p = [q.uid]; let w = "user_id=$1";
    if (hasDate) for (const [par, op] of [["from", ">="], ["to", "<="]]) if (q.query[par]) { if (!isDate(q.query[par])) throw bad("Invalid date filter"); p.push(q.query[par]); w += ` AND date ${op} $${p.length}`; }
    s.json((await db.query(`SELECT * FROM ${k} WHERE ${w} ORDER BY ${hasDate ? "date DESC," : ""} created_at DESC LIMIT 1000`, p)).rows.map(out));
  }));
  r.post("/", wrap(async (q, s) => s.status(201).json(out(await insert(db, k, q.uid, clean(k, q.body, true))))));
  r.put("/:id", wrap(async (q, s) => {
    const o = clean(k, q.body, false), keys = Object.keys(o);
    if (!keys.length) throw bad("Nothing to update");
    const res = await db.query(`UPDATE ${k} SET ${keys.map((x, i) => `"${x}"=$${i + 3}`).join(",")} WHERE id=$1 AND user_id=$2 RETURNING *`, [q.params.id, q.uid, ...keys.map(x => o[x])]);
    res.rows[0] ? s.json(out(res.rows[0])) : s.status(404).json({ message: "Record not found" });
  }));
  r.delete("/:id", wrap(async (q, s) => {
    const res = await db.query(`DELETE FROM ${k} WHERE id=$1 AND user_id=$2`, [q.params.id, q.uid]);
    res.rowCount ? s.json({ success: true }) : s.status(404).json({ message: "Record not found" });
  }));
  return r;
};
