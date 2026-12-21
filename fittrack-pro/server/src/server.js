require("dotenv").config();
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = require("crypto").randomBytes(32).toString("hex");
  console.warn("JWT_SECRET not set: using a temporary one (logins reset on restart). Set it in .env");
}
const { exec } = require("child_process");
const app = require("./app");
const { connect: connectDB } = require("./config/db");
const PORT = process.env.PORT || 5000;

// `npm run chrome` (or the start-fittrack.bat launcher) opens the app in Chrome automatically.
function openChrome(url) {
  const cmds = {
    win32: [`start "" chrome "${url}"`, `start "" "${url}"`],
    darwin: [`open -a "Google Chrome" "${url}"`, `open "${url}"`],
    linux: [`google-chrome "${url}"`, `xdg-open "${url}"`]
  }[process.platform] || [];
  const tryNext = i => cmds[i] && exec(cmds[i], err => err && tryNext(i + 1));   // fall back to the default browser
  tryNext(0);
}

connectDB().then(() => app.listen(PORT, () => {
  const url = `http://localhost:${PORT}/login.html`;
  console.log(`FitTrack Pro running at ${url}`);
  if (process.argv.includes("--open")) openChrome(url);
}));
