const path = require("path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const auth = require("./middleware/auth");

const app = express();
const origins = (process.env.CLIENT_URL || "").split(",").map(s => s.trim()).filter(Boolean);

app.use(helmet({ contentSecurityPolicy: { directives: { "script-src": ["'self'", "https://cdn.jsdelivr.net"] } } }));
app.use(cors({ origin: origins.length ? origins : true }));
app.use(express.json({ limit: "5mb" }));
app.use(morgan("dev"));

app.get("/api/health", (q, s) => s.json({ success: true, message: "FitTrack Pro API is running" }));
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api", auth, require("./routes"));
app.use("/api", (q, s) => s.status(404).json({ message: "Not found" }));

// The Express server also serves the frontend, so one command runs everything.
app.use(express.static(path.join(__dirname, "../../client")));

module.exports = app;
