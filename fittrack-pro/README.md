# FitTrack Pro – Full-Stack Fitness & Wellness Dashboard

Frontend: HTML · CSS · JavaScript (Chart.js) | Backend: Node.js · Express | Database: MongoDB · Mongoose

Modules: Dashboard · Activity · Workouts · Nutrition + Water · Sleep & Recovery · Goals & Habits · Reports · Settings
(JWT auth, per-user data isolation, search, date filters, pagination, charts from real data, JSON export/restore, reset, dark mode, compact layout, responsive UI.)

## Run locally
1. Install Node.js and either local MongoDB or a free MongoDB Atlas cluster.
2. ```
   cd server
   cp .env.example .env      # Windows: copy .env.example .env  (then edit MONGO_URI / JWT_SECRET)
   npm install
   npm run dev
   ```
3. Open **http://localhost:5000** – Express serves the frontend too. Click **Register** (default name: Shaisri) and start tracking.

**Windows shortcut:** double-click `start-fittrack.bat` (installs, starts the server and opens Chrome). Or run `npm run chrome` inside `server`.

Health check: http://localhost:5000/api/health

## Project layout
- `client/` – index.html (app shell), login.html (login + register), css/style.css, js/ (config, api, login, app)
- `server/src/` – config/db.js, models/index.js (8 collections), middleware/auth.js, routes/ (authRoutes, crud factory, index with dashboard/reports/settings/export/import/reset), app.js, server.js

## API (all except /auth require `Authorization: Bearer <token>`)
POST /api/auth/register · POST /api/auth/login · GET/PUT /api/settings · GET /api/dashboard?date= · GET /api/reports?from=&to=
GET/POST/PUT/DELETE: /api/activities, /api/workouts, /api/meals, /api/water, /api/sleep, /api/goals, /api/habits
GET /api/export · POST /api/import · DELETE /api/reset

## Deploy
- **Database:** MongoDB Atlas → copy connection string.
- **Backend (Render):** root dir `server`, build `npm install`, start `npm start`; env vars `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL` (your frontend URL).
  The same service also serves the frontend, so you can stop here.
- **Frontend on Vercel (optional):** root dir `client`; set `API_BASE_URL` in `client/js/config.js` to `https://YOUR-API.onrender.com/api`, and add the Vercel URL to `CLIENT_URL` on Render.

## Notes
Steps, calories and sleep are entered manually (no wearable/GPS integration). Never commit `.env`.
