function logout() { localStorage.removeItem("fittrackToken"); localStorage.removeItem("fittrackUser"); location.replace("login.html"); }
async function api(ep, o = {}) {
  const t = localStorage.getItem("fittrackToken");
  let r;
  try { r = await fetch(API_BASE_URL + ep, { ...o, headers: { "Content-Type": "application/json", ...(t ? { Authorization: "Bearer " + t } : {}), ...o.headers } }); }
  catch { throw new Error("Cannot reach the server. Start it with 'npm run dev' in the server folder and open http://localhost:5000"); }
  let d = {}; try { d = await r.json(); } catch { if (!r.ok) throw new Error(`Server error (${r.status}). Open the app at http://localhost:5000`); }
  if (r.status === 401 && !ep.startsWith("/auth")) logout();
  if (!r.ok) throw new Error(d.message || "Request failed");
  return d;
}
function toast(msg, bad) {
  let box = document.getElementById("toasts");
  if (!box) { box = document.createElement("div"); box.id = "toasts"; document.body.append(box); }
  const t = document.createElement("div"); t.className = "toast" + (bad ? " bad" : ""); t.textContent = msg; box.append(t);
  setTimeout(() => t.remove(), 3200);
}
