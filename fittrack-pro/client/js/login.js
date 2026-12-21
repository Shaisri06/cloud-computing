if (localStorage.getItem("fittrackToken")) location.replace("index.html");
let mode = "login";
const $ = s => document.querySelector(s);
function setMode(m) {
  mode = m;
  document.querySelectorAll(".tabs button").forEach(b => b.classList.toggle("on", b.dataset.m === m));
  document.querySelectorAll(".rg").forEach(e => e.hidden = m !== "register");
  $("#go").textContent = m === "register" ? "Create account" : "Login";
  $("#err").textContent = "";
}
document.querySelectorAll(".tabs button").forEach(b => b.onclick = () => setMode(b.dataset.m));
if (location.hash === "#register") setMode("register");
$("#af").onsubmit = async e => {
  e.preventDefault(); $("#err").textContent = "";
  if (mode === "register" && $("#password").value !== $("#confirm").value) return $("#err").textContent = "Passwords do not match";
  try {
    const body = { email: $("#email").value, password: $("#password").value };
    if (mode === "register") body.name = $("#name").value;
    const r = await api("/auth/" + mode, { method: "POST", body: JSON.stringify(body) });
    localStorage.setItem("fittrackToken", r.token); localStorage.setItem("fittrackUser", JSON.stringify(r.user));
    location.replace("index.html");
  } catch (err) { $("#err").textContent = err.message; }
};
