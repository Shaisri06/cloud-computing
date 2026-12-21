# FitTrack Pro – Full-Stack Fitness & Wellness Dashboard (Neon PostgreSQL)

Frontend: HTML · CSS · JavaScript (Chart.js) | Backend: Node.js · Express | Database: **Neon serverless PostgreSQL** (`pg`)

Modules: Dashboard · Activity · Workouts · Nutrition + Water · Sleep & Recovery · Goals & Habits · Reports · Settings
(JWT auth, per-user data isolation, search, date filters, pagination, SQL-aggregated charts, JSON backup/restore, reset, dark mode, compact layout, responsive UI.)

## 1. Get your Neon database (free)
1. Sign up at https://neon.com and create a project.
2. On the project dashboard click **Connect** and copy the **connection string** (looks like `postgresql://user:pass@ep-xxx.region.aws.neon.tech/neondb?sslmode=require`).

## 2. Run locally
```
cd server
copy .env.example .env        (Mac/Linux: cp .env.example .env)
```
Open `server/.env`, paste the string as `DATABASE_URL` and set `JWT_SECRET` to any long random text. Then:
```
npm install
npm run chrome        # starts the server and opens Chrome (use `npm run dev` for no auto-open)
```
Windows shortcut: double-click `start-fittrack.bat`.
Open **http://localhost:5000/login.html**, click **Register** (default name: Shaisri). Tables are created automatically on first start.

Health check: http://localhost:5000/api/health

## Project layout
- `client/` – index.html (app shell), login.html (login + register), css/style.css, js/ (config, api, login, app)
- `server/src/` – config/db.js (Neon pool + auto schema), middleware/auth.js, routes/ (authRoutes, resources = tables & validation, crud, index = dashboard/reports/settings/export/import/reset), app.js, server.js

## Database (auto-created)
users · activities · workouts (exercises as JSONB) · meals · water · sleep · goals · habits (history as text[]). Every record table has `user_id` → `users(id) ON DELETE CASCADE`. All queries are parameterised, and column names come from a fixed whitelist.

## API (all except /auth require `Authorization: Bearer <token>`)
POST /api/auth/register · POST /api/auth/login · GET/PUT /api/settings · GET /api/dashboard?date= · GET /api/reports?from=&to=
GET/POST/PUT/DELETE: /api/activities, /api/workouts, /api/meals, /api/water, /api/sleep, /api/goals, /api/habits
GET /api/export · POST /api/import · DELETE /api/reset

## Deploy
- **Database:** Neon (already cloud-hosted).
- **Backend (Render):** root dir `server`, build `npm install`, start `npm start`; env vars `DATABASE_URL`, `JWT_SECRET`, `CLIENT_URL`. The same service also serves the frontend.
- **Frontend on Vercel (optional):** root dir `client`; set `PROD_API` in `client/js/config.js` to `https://YOUR-API.onrender.com/api` and add the Vercel URL to `CLIENT_URL` on Render.

Notes: steps, calories and sleep are entered manually. Never commit `.env`. Neon's free tier may pause when idle, so the first request after a break can take a few seconds.
