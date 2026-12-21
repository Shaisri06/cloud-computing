const router = () => require("express").Router();
// Generic user-scoped CRUD: every query includes the authenticated user's id.
module.exports = (Model, fields, pre = o => o) => {
  const r = router();
  const prep = b => { const o = {}; fields.forEach(f => { if (b[f] !== undefined) o[f] = b[f]; }); return pre(o); };
  const wrap = fn => (q, s) => fn(q, s).catch(e => s.status(400).json({ message: e.name === "CastError" ? "Invalid value" : e.message }));
  r.get("/", wrap(async (q, s) => {
    const f = { user: q.uid };
    const dp = Model.schema.path("date");
    if (dp && (q.query.from || q.query.to)) {
      f.date = {};
      if (q.query.from) f.date.$gte = new Date(q.query.from + "T00:00:00Z");
      if (q.query.to) f.date.$lte = new Date(q.query.to + "T23:59:59.999Z");
    }
    s.json(await Model.find(f).sort(dp ? { date: -1, createdAt: -1 } : { createdAt: -1 }).limit(1000));
  }));
  r.post("/", wrap(async (q, s) => s.status(201).json(await Model.create({ ...prep(q.body), user: q.uid }))));
  r.put("/:id", wrap(async (q, s) => {
    const d = await Model.findOneAndUpdate({ _id: q.params.id, user: q.uid }, { $set: prep(q.body) }, { new: true, runValidators: true });
    d ? s.json(d) : s.status(404).json({ message: "Record not found" });
  }));
  r.delete("/:id", wrap(async (q, s) => {
    const d = await Model.findOneAndDelete({ _id: q.params.id, user: q.uid });
    d ? s.json({ success: true }) : s.status(404).json({ message: "Record not found" });
  }));
  r.prep = prep;
  return r;
};
