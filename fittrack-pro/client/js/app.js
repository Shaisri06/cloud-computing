const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const iso = d => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const today = () => iso(new Date()), day = d => d ? String(d).slice(0, 10) : "";
const shift = (d, n) => { const x = new Date(d + "T00:00:00"); x.setDate(x.getDate() + n); return iso(x); };
let user = JSON.parse(localStorage.getItem("fittrackUser") || "null"), data = {}, page = {}, charts = {}, ed = {};
if (!localStorage.getItem("fittrackToken") || !user) location.replace("login.html");

const F = (k, l, t = "text", o, r) => ({ k, l, t, o, r });
const sub = (...a) => `<span class="muted">${a.filter(x => x !== "" && x != null).join(" · ")}</span>`;
const MODS = {
  activities: { title: "Activities", ep: "/activities", dates: 1,
    fields: [F("type", "Type", "select", ["Walking", "Running", "Cycling", "Swimming", "Gym", "Other"], 1), F("duration", "Duration (min)", "number", 0, 1), F("steps", "Steps", "number"), F("distance", "Distance (km)", "number"), F("calories", "Calories burned", "number"), F("intensity", "Intensity", "select", ["Low", "Medium", "High"]), F("date", "Date", "date", 0, 1)],
    row: a => `<b>${esc(a.type)}</b> · ${day(a.date)}<br>${sub(a.duration + " min", a.steps + " steps", a.distance + " km", a.calories + " kcal", esc(a.intensity))}` },
  workouts: { title: "Workouts", ep: "/workouts", dates: 1,
    fields: [F("name", "Workout name", "text", 0, 1), F("category", "Category", "select", ["Strength", "Cardio", "HIIT", "Yoga", "Flexibility", "Other"]), F("duration", "Duration (min)", "number", 0, 1), F("date", "Date", "date", 0, 1), F("exercises", "Exercises (one per line: name, sets, reps, weight)", "area")],
    row: w => `<b>${esc(w.name)}</b> · ${day(w.date)}<br>${sub(esc(w.category), w.duration + " min")}<br>${(w.exercises || []).map(e => `<span class="muted">• ${esc(e.name)} — ${e.sets}×${e.reps} ${esc(e.weight)}</span>`).join("<br>")}` },
  meals: { title: "Meals", ep: "/meals", dates: 1, today: 1,
    fields: [F("name", "Food name", "text", 0, 1), F("mealType", "Meal", "select", ["Breakfast", "Lunch", "Dinner", "Snack"]), F("serving", "Serving size"), F("calories", "Calories", "number"), F("protein", "Protein (g)", "number"), F("carbs", "Carbs (g)", "number"), F("fat", "Fat (g)", "number"), F("date", "Date", "date", 0, 1)],
    row: m => `<b>${esc(m.name)}</b> · ${esc(m.mealType)} · ${day(m.date)}<br>${sub(esc(m.serving), m.calories + " kcal", "P " + m.protein + "g", "C " + m.carbs + "g", "F " + m.fat + "g")}`,
    extra: `<div class="card" style="background:var(--bg)"><b>💧 Water</b> <span id="waterTotal" class="muted"></span><div class="tools" style="margin-top:8px"><button class="btn sm" data-act="water" data-ml="250">+250 ml</button><button class="btn sm" data-act="water" data-ml="500">+500 ml</button><button class="btn sm" data-act="water" data-ml="1000">+1 L</button><input id="wCustom" type="number" min="1" placeholder="custom ml" style="width:110px"><button class="btn sm" data-act="water" data-ml="c">Add</button><button class="btn ghost sm" data-act="wundo">Undo last</button></div></div><p id="mealTotals" class="muted"></p>`,
    after: () => { const s = k => (data.meals || []).reduce((a, x) => a + (x[k] || 0), 0); $("#mealTotals").innerHTML = `Totals for listed meals: <b>${s("calories")}</b> kcal · Protein ${s("protein")} g · Carbs ${s("carbs")} g · Fat ${s("fat")} g`; } },
  sleep: { title: "Sleep Logs", ep: "/sleep", dates: 1,
    fields: [F("bedtime", "Bedtime", "time", 0, 1), F("wake", "Wake-up time", "time", 0, 1), F("quality", "Sleep quality", "select", ["Poor", "Fair", "Good", "Excellent"]), F("mood", "Mood", "select", ["Happy", "Energetic", "Normal", "Tired", "Stressed"]), F("date", "Date (wake-up day)", "date", 0, 1)],
    row: s => `<b>${s.duration} h</b> · ${day(s.date)}<br>${sub(s.bedtime + " → " + s.wake, esc(s.quality), esc(s.mood))}` },
  goals: { title: "Goals", ep: "/goals",
    fields: [F("title", "Goal", "text", 0, 1), F("target", "Target", "number", 0, 1), F("current", "Current progress", "number"), F("unit", "Unit (steps, ml, workouts…)"), F("deadline", "Deadline", "date")],
    row: g => { const p = Math.min(100, Math.round(g.current / g.target * 100) || 0); return `<b>${esc(g.title)}</b> ${p >= 100 ? '<span class="pop">🎉 Completed!</span>' : ""}<br>${sub(g.current + " / " + g.target + " " + esc(g.unit), p + "%", g.deadline ? "due " + day(g.deadline) : "")}<div class="bar"><i style="width:${p}%"></i></div>`; } },
  habits: { title: "Habits", ep: "/habits",
    fields: [F("name", "Habit", "text", 0, 1), F("frequency", "Frequency", "select", ["Daily", "Weekdays", "Weekly"])],
    extra: `<label class="muted">Check-in date <input type="date" id="hDate" style="width:auto"></label>`,
    row: h => { const s = new Set(h.history), d = $("#hDate").value || today(); let n = 0; for (let i = 0; i < 7; i++) if (s.has(shift(today(), -i))) n++; return `<label class="chk"><input type="checkbox" data-act="habit" data-id="${h._id}" ${s.has(d) ? "checked" : ""}><b>${esc(h.name)}</b></label>${sub(h.frequency, "last 7 days: " + Math.round(n / 7 * 100) + "%")}<div class="bar"><i style="width:${n / 7 * 100}%"></i></div>`; } }
};
const VIEWS = { dashboard: [], activities: ["activities"], workouts: ["workouts"], nutrition: ["meals"], sleep: ["sleep"], goals: ["goals", "habits"], reports: [], settings: [] };
const cv = id => `<div class="card"><h3>${id[1]}</h3><div class="cv"><canvas id="${id[0]}"></canvas></div></div>`;
const V = {
  dashboard: `<div class="row" style="margin-bottom:14px"><h1>Fitness Dashboard</h1><input type="date" id="dDate" style="width:auto"></div><div class="hero" id="hero"></div><div class="stats s4" id="stats"></div>
    <div class="grid2"><div class="card"><h3>Weekly activity (steps)</h3><div class="cv"><canvas id="cWeek"></canvas></div></div><div class="card"><h3>Recent activities</h3><div id="recent"></div></div></div>`,
  reports: `<h1>Reports</h1><div class="card tools"><label>From <input type="date" id="rFrom"></label><label>To <input type="date" id="rTo"></label><button class="btn ghost" data-act="export">⬇ Export JSON</button></div><div class="stats" id="summary"></div>
    <div class="grid2">${cv(["cSteps", "Steps"])}${cv(["cMacro", "Nutrition breakdown (g)"])}</div><div class="grid2">${cv(["cCal", "Calories burned vs consumed"])}${cv(["cWork", "Workout duration (min)"])}</div>${cv(["cMonth", "Monthly comparison"])}`,
  settings: `<h1>Settings</h1><div class="card"><form id="sf"><div class="form2">
    <label>Profile name<input id="s_name" maxlength="50" required></label><label>Fitness preference<input id="s_pref" placeholder="e.g. Yoga, Running"></label>
    <label>Age<input id="s_age" type="number" min="1"></label><label>Height (cm)<input id="s_height" type="number" min="1"></label><label>Weight (kg)<input id="s_weight" type="number" min="1" step="any"></label><span></span>
    <label>Daily steps target<input id="s_steps" type="number" min="1"></label><label>Daily calories target (burn)<input id="s_cal" type="number" min="1"></label>
    <label>Daily water target (ml)<input id="s_water" type="number" min="1"></label><label>Daily workout minutes<input id="s_work" type="number" min="1"></label>
    <label>Theme<select id="s_theme"><option value="light">Light</option><option value="dark">Dark</option></select></label><label class="chk"><input id="s_compact" type="checkbox"> Compact layout</label></div>
    <button class="btn">Save Settings</button></form></div>
    <div class="card"><h3>Backup &amp; data</h3><div class="tools"><button class="btn ghost" data-act="export">⬇ Backup (JSON)</button><button class="btn ghost" data-act="import">⬆ Restore backup</button><input type="file" id="impFile" accept=".json" hidden><button class="btn danger" data-act="reset">Reset all my records</button></div></div>`
};
const panel = k => { const M = MODS[k]; return `<div class="card"><div class="row"><h2>${M.title}</h2><div class="tools"><input class="q" data-mod="${k}" placeholder="Search…" style="width:140px">${M.dates ? `<input type="date" class="df" data-mod="${k}" title="From"><input type="date" class="dt" data-mod="${k}" title="To">` : ""}<button class="btn" data-act="add" data-mod="${k}">+ Add</button></div></div>${M.extra || ""}<div id="l_${k}"></div><div class="pager" id="pg_${k}"></div></div>`; };

async function load(k) {
  const M = MODS[k], p = new URLSearchParams();
  if (M.dates) { const f = $(`.df[data-mod=${k}]`).value, t = $(`.dt[data-mod=${k}]`).value; if (f) p.set("from", f); if (t) p.set("to", t); }
  $("#l_" + k).innerHTML = '<p class="empty">Loading…</p>';
  try { data[k] = await api(M.ep + "?" + p); } catch (e) { toast(e.message, 1); data[k] = []; }
  page[k] = 1; render(k);
}
function render(k) {
  const M = MODS[k], q = ($(`.q[data-mod=${k}]`).value || "").toLowerCase();
  const all = data[k].filter(x => JSON.stringify(x).toLowerCase().includes(q)), pages = Math.max(1, Math.ceil(all.length / 8));
  page[k] = Math.min(Math.max(1, page[k]), pages);
  const rows = all.slice((page[k] - 1) * 8, page[k] * 8);
  $("#l_" + k).innerHTML = rows.length ? rows.map(x => `<div class="item"><div>${M.row(x)}</div><div><button class="ico" data-act="edit" data-mod="${k}" data-id="${x._id}" title="Edit">✏️</button><button class="ico" data-act="del" data-mod="${k}" data-id="${x._id}" title="Delete">🗑️</button></div></div>`).join("") : '<p class="empty">No records yet. Click “+ Add” to create one.</p>';
  $("#pg_" + k).innerHTML = pages > 1 ? `<button class="btn ghost sm" data-act="pg" data-mod="${k}" data-d="-1">‹</button>${page[k]} / ${pages}<button class="btn ghost sm" data-act="pg" data-mod="${k}" data-d="1">›</button>` : "";
  M.after && M.after();
}
function form(mod, it) {
  ed = { mod, id: it?._id }; const M = MODS[mod];
  $("#dlgT").textContent = (it ? "Edit " : "Add ") + M.title.replace(/s$/, "");
  $("#fields").innerHTML = M.fields.map(f => {
    let v = it ? it[f.k] : f.t === "date" ? today() : "";
    if (f.t === "date") v = day(v); if (f.t === "area" && it) v = it[f.k].map(x => [x.name, x.sets, x.reps, x.weight].join(", ")).join("\n");
    if (v == null) v = ""; const a = `id="f_${f.k}" ${f.r ? "required" : ""}`;
    const inp = f.t === "select" ? `<select ${a}>${f.o.map(o => `<option ${o === v ? "selected" : ""}>${o}</option>`).join("")}</select>`
      : f.t === "area" ? `<textarea ${a} rows="4" placeholder="Squats, 3, 12, 20 kg">${esc(v)}</textarea>`
      : `<input ${a} type="${f.t}" ${f.t === "number" ? 'min="0" step="any"' : ""} value="${esc(v)}">`;
    return `<label>${f.l}${inp}</label>`;
  }).join("");
  $("#dlg").showModal();
}
async function saveForm(e) {
  e.preventDefault(); const { mod, id } = ed, M = MODS[mod], b = {};
  M.fields.forEach(f => {
    let v = $("#f_" + f.k).value;
    if (f.t === "number") v = v === "" ? undefined : +v;
    if (f.t === "area") v = v.split("\n").map(l => l.trim()).filter(Boolean).map(l => { const [n, s, r, ...w] = l.split(",").map(x => x.trim()); return { name: n, sets: +s || 0, reps: +r || 0, weight: w.join(", ") }; });
    if (f.t === "date" && !v) v = undefined; b[f.k] = v;
  });
  try { await api(M.ep + (id ? "/" + id : ""), { method: id ? "PUT" : "POST", body: JSON.stringify(b) }); $("#dlg").close(); toast("Saved successfully"); refresh(mod); }
  catch (err) { toast(err.message, 1); }
}
function refresh(mod) { if (VIEWS[curView()]?.includes(mod)) load(mod); else if (mod === "water") water(); show(curView(), 1); }
const curView = () => location.hash.slice(1) || "dashboard";

async function water() {
  const t = today(), w = await api(`/water?from=${t}&to=${t}`), ml = w.reduce((a, x) => a + x.amount, 0);
  data.water = w; const el = $("#waterTotal"); if (el) el.textContent = `${ml} ml (${(ml / 1000).toFixed(2)} L) today`;
}
const chart = (id, type, labels, sets, opts = {}) => { charts[id]?.destroy(); charts[id] = new Chart($("#" + id), { type, data: { labels, datasets: sets }, options: { responsive: true, maintainAspectRatio: false, ...opts } }); };

const EMO = { Walking: "🚶", Running: "🏃", Cycling: "🚴", Swimming: "🏊", Gym: "🏋️", Other: "⭐" };
const QUOTES = ["Small steps every day add up to big results.", "Your only competition is who you were yesterday.", "Strong is built one rep at a time.", "Rest is part of the plan. Recover well.", "Progress, not perfection."];
let celebrated = "";
function countUp(root) { $$("[data-count]", root).forEach(el => { const to = +el.dataset.count, t0 = performance.now(); (function f(t) { const k = Math.min(1, (t - t0) / 900); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))).toLocaleString(); if (k < 1) requestAnimationFrame(f); })(t0); }); }
function confetti() { for (let i = 0; i < 28; i++) { const e = document.createElement("span"); e.className = "conf"; e.textContent = ["🎉", "✨", "💪", "⭐"][i % 4]; e.style.cssText = `left:${Math.random() * 100}vw;animation-delay:${Math.random() * .8}s`; document.body.append(e); setTimeout(() => e.remove(), 3500); } }
const ring = (p, c, inner, cls = "") => `<svg class="ring ${cls}" viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.9" class="rb"/><circle cx="18" cy="18" r="15.9" class="rf" style="stroke:${c};stroke-dasharray:${Math.min(100, p)} 100"/>${inner}</svg>`;
async function dash() {
  const d = $("#dDate").value || ($("#dDate").value = today());
  const [s, wk, act] = await Promise.all([api("/dashboard?date=" + d), api(`/reports?from=${shift(d, -6)}&to=${d}`), api("/activities")]);
  const t = s.targets, D = wk.days;
  const items = [["Steps", s.steps, t.steps, "", "👟", "#7258e8"], ["Calories burned", s.caloriesBurned, t.calories, " kcal", "🔥", "#ff7a45"], ["Water", s.waterMl, t.water, " ml", "💧", "#2bb3ff"], ["Workout", s.workoutMinutes, t.workout, " min", "🏋️", "#22b07d"]];
  const score = Math.round(items.reduce((a, i) => a + Math.min(100, i[1] / i[2] * 100), 0) / 4);
  const on = x => x.steps > 0 || x.activityMinutes > 0 || x.workoutMinutes > 0;
  let i = D.length - 1, streak = 0; if (!on(D[i])) i--; while (i >= 0 && on(D[i])) { streak++; i--; }
  const h = new Date().getHours();
  $("#hero").innerHTML = `<div class="hl"><span class="chip">${d === today() ? "Today" : d}</span><h1>${h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"}, ${esc(user.name)}! 👋</h1><p>${QUOTES[new Date(d).getDate() % QUOTES.length]}</p>
    <div class="chips"><span class="chip">🔥 ${streak}-day streak</span><span class="chip">🍽️ ${s.caloriesConsumed} kcal eaten</span><span class="chip">😴 ${s.sleepHours} h sleep</span></div>
    <div class="quick"><button data-act="add" data-mod="activities">🏃 Activity</button><button data-act="add" data-mod="workouts">🏋️ Workout</button><button data-act="add" data-mod="meals">🥗 Meal</button><button data-act="add" data-mod="sleep">😴 Sleep</button><button data-act="water" data-ml="250">💧 +250 ml</button></div></div>
    <div class="hr">${ring(score, "#fff", `<text x="18" y="21" text-anchor="middle" font-size="8" font-weight="700">${score}%</text>`, "big")}<span>Daily score</span></div>`;
  $("#stats").innerHTML = items.map(([l, v, tg, u, ic, c], n) => `<div class="stat glow" style="--c:${c};animation-delay:${n * .08}s">${ring(v / tg * 100, c, `<text x="18" y="21.5" text-anchor="middle" font-size="9">${ic}</text>`)}<div><span class="muted">${l}</span><p><span data-count="${v}">0</span>${u}</p><span class="muted">${Math.round(v / tg * 100)}% of ${tg.toLocaleString()}${u}</span></div></div>`).join("");
  chart("cWeek", "line", D.map(x => new Date(x.date + "T00:00:00").toLocaleDateString(undefined, { weekday: "short" })), [{ label: "Steps", data: D.map(x => x.steps), borderColor: "#7258e8", borderWidth: 3, pointRadius: 5, pointHoverRadius: 8, pointBackgroundColor: "#fff", pointBorderColor: "#7258e8", fill: true, tension: .4,
    backgroundColor: c => { const { ctx, chartArea } = c.chart; if (!chartArea) return "#7258e822"; const g = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom); g.addColorStop(0, "#7258e8aa"); g.addColorStop(1, "#7258e800"); return g; } }], { plugins: { legend: { display: false } }, interaction: { intersect: false, mode: "index" } });
  $("#recent").innerHTML = act.slice(0, 5).map(a => `<div class="item"><div class="rec"><span class="emo">${EMO[a.type] || "⭐"}</span><div><b>${esc(a.type)}</b><br>${sub(day(a.date), a.duration + " min", a.calories + " kcal")}</div></div></div>`).join("") || '<p class="empty">No activities yet. Use the quick buttons above!</p>';
  countUp($("#v_dashboard"));
  if (score >= 100 && celebrated !== d) { celebrated = d; confetti(); toast("🎉 All daily targets reached!"); }
}
async function reports() {
  const f = $("#rFrom").value, t = $("#rTo").value; let r;
  try { r = await api(`/reports?from=${f}&to=${t}`); } catch (e) { return toast(e.message, 1); }
  const D = r.days, L = D.map(d => d.date.slice(5)), sum = k => D.reduce((a, d) => a + d[k], 0);
  $("#summary").innerHTML = [["Total steps", sum("steps")], ["Calories burned", sum("caloriesBurned")], ["Workout minutes", sum("workoutMinutes")], ["Calories consumed", sum("caloriesConsumed")], ["Avg steps/day", Math.round(sum("steps") / D.length)]].map(([l, v]) => `<div class="stat"><span class="muted">${l}</span><p>${v.toLocaleString()}</p></div>`).join("");
  chart("cSteps", "line", L, [{ label: "Steps", data: D.map(d => d.steps), borderColor: "#7258e8", tension: .3 }]);
  chart("cCal", "bar", L, [{ label: "Burned", data: D.map(d => d.caloriesBurned), backgroundColor: "#7258e8" }, { label: "Consumed", data: D.map(d => d.caloriesConsumed), backgroundColor: "#f5a524" }]);
  chart("cWork", "bar", L, [{ label: "Workout min", data: D.map(d => d.workoutMinutes), backgroundColor: "#22b07d" }]);
  chart("cMacro", "doughnut", ["Protein", "Carbs", "Fat"], [{ data: [r.macros.protein, r.macros.carbs, r.macros.fat], backgroundColor: ["#7258e8", "#f5a524", "#e5484d"] }]);
  const mo = {}; D.forEach(d => { const m = d.date.slice(0, 7); mo[m] ??= { s: 0, w: 0 }; mo[m].s += d.steps; mo[m].w += d.workoutMinutes; });
  chart("cMonth", "bar", Object.keys(mo), [{ label: "Steps", data: Object.values(mo).map(x => x.s), backgroundColor: "#7258e8", yAxisID: "y" }, { label: "Workout min", data: Object.values(mo).map(x => x.w), backgroundColor: "#22b07d", yAxisID: "y1" }], { scales: { y1: { position: "right", grid: { drawOnChartArea: false } } } });
}
function applyPrefs() {
  document.body.dataset.theme = user.preferences?.theme || "light"; if (window.Chart) { const dk = user.preferences?.theme === "dark"; Chart.defaults.color = dk ? "#98a0bd" : "#777f92"; Chart.defaults.borderColor = dk ? "#2b3050" : "#e5e8f0"; Chart.defaults.font.family = "Poppins, system-ui, sans-serif"; } document.body.classList.toggle("compact", !!user.preferences?.compact);
  const h = new Date().getHours(); $("#welcome").textContent = `${h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"}, ${user.name}!`;
  $("#avatar").textContent = user.name[0].toUpperCase(); document.title = "FitTrack Pro | " + user.name;
}
async function fillSettings() {
  user = await api("/settings"); localStorage.setItem("fittrackUser", JSON.stringify(user)); applyPrefs();
  const p = user.profile || {}, t = user.targets || {}, set = (i, v) => $("#s_" + i).value = v ?? "";
  set("name", user.name); set("pref", p.preference); set("age", p.age); set("height", p.height); set("weight", p.weight);
  set("steps", t.steps); set("cal", t.calories); set("water", t.water); set("work", t.workout); set("theme", user.preferences?.theme); $("#s_compact").checked = !!user.preferences?.compact;
}
async function saveSettings(e) {
  e.preventDefault(); const g = i => $("#s_" + i).value;
  try {
    user = await api("/settings", { method: "PUT", body: JSON.stringify({ name: g("name"), profile: { age: g("age"), height: g("height"), weight: g("weight"), preference: g("pref") }, preferences: { theme: g("theme"), compact: $("#s_compact").checked }, targets: { steps: +g("steps"), calories: +g("cal"), water: +g("water"), workout: +g("work") } }) });
    localStorage.setItem("fittrackUser", JSON.stringify(user)); applyPrefs(); toast("Settings saved");
  } catch (err) { toast(err.message, 1); }
}
function show(v, keep) {
  if (!VIEWS[v]) v = "dashboard";
  $$(".view").forEach(e => e.hidden = e.id !== "v_" + v); $$("#nav a").forEach(a => a.classList.toggle("on", a.dataset.v === v)); $("#side").classList.remove("open");
  if (keep && v !== "dashboard" && v !== "reports") return;
  VIEWS[v].forEach(load);
  if (v === "nutrition") water(); if (v === "dashboard") dash().catch(e => toast(e.message, 1)); if (v === "reports") reports(); if (v === "settings") fillSettings();
}

document.addEventListener("click", async e => {
  const b = e.target.closest("[data-act]"); if (!b || b.type === "checkbox") return; const { act, mod, id } = b.dataset;
  try {
    if (act === "add") form(mod);
    else if (act === "edit") form(mod, data[mod].find(x => x._id === id));
    else if (act === "del") { if (confirm("Delete this record? This cannot be undone.")) { await api(MODS[mod].ep + "/" + id, { method: "DELETE" }); toast("Deleted"); load(mod); } }
    else if (act === "pg") { page[mod] += +b.dataset.d; render(mod); }
    else if (act === "close") $("#dlg").close();
    else if (act === "menu") $("#side").classList.toggle("open");
    else if (act === "logout") logout();
    else if (act === "water") {
      const ml = b.dataset.ml === "c" ? +$("#wCustom").value : +b.dataset.ml; if (!(ml > 0)) throw new Error("Enter a water amount in ml");
      await api("/water", { method: "POST", body: JSON.stringify({ amount: ml, date: today() }) }); toast(`+${ml} ml water logged`); await water(); if (curView() === "dashboard") dash();
    } else if (act === "wundo") { await water(); if (data.water[0]) { await api("/water/" + data.water[0]._id, { method: "DELETE" }); toast("Removed last entry"); water(); } }
    else if (act === "export") {
      const j = await api("/export"), a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(j, null, 2)], { type: "application/json" })); a.download = "fittrack-backup.json"; a.click(); toast("Data exported");
    } else if (act === "import") $("#impFile").click();
    else if (act === "reset") { if (confirm("Delete ALL your activities, workouts, meals, sleep, goals and habits?") && confirm("This is permanent. Really reset?")) { await api("/reset", { method: "DELETE" }); toast("All records deleted"); show(curView()); } }
  } catch (err) { toast(err.message, 1); }
});
document.addEventListener("change", async e => {
  const t = e.target;
  try {
    if (t.matches(".df,.dt")) load(t.dataset.mod);
    else if (t.id === "hDate") render("habits");
    else if (t.id === "dDate") dash();
    else if (t.id === "rFrom" || t.id === "rTo") reports();
    else if (t.dataset.act === "habit") {
      const h = data.habits.find(x => x._id === t.dataset.id), d = $("#hDate").value || today(), s = new Set(h.history);
      s.has(d) ? s.delete(d) : s.add(d);
      await api("/habits/" + h._id, { method: "PUT", body: JSON.stringify({ history: [...s] }) }); load("habits");
    } else if (t.id === "impFile" && t.files[0]) {
      const r = await api("/import", { method: "POST", body: t.files[0] && await t.files[0].text() }); toast(`Imported ${r.imported} records`); t.value = "";
    }
  } catch (err) { toast(err.message.includes("JSON") ? "Invalid backup file" : err.message, 1); }
});
document.addEventListener("input", e => { if (e.target.matches(".q")) { page[e.target.dataset.mod] = 1; render(e.target.dataset.mod); } });
window.addEventListener("hashchange", () => show(curView()));

$("#views").innerHTML = Object.keys(VIEWS).map(v => `<section class="view" id="v_${v}" hidden>${V[v] || VIEWS[v].map(panel).join("")}</section>`).join("");
$("#frm").onsubmit = saveForm; $("#sf").onsubmit = saveSettings;
$("#hDate").value = today(); $("#rFrom").value = shift(today(), -13); $("#rTo").value = today();
$(".df[data-mod=meals]").value = $(".dt[data-mod=meals]").value = today();
applyPrefs(); show(curView());
