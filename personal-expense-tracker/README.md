# Personal Expense Tracker

Full-stack web app for managing income, expenses, budgets, savings goals and recurring bills.
**Stack:** HTML / CSS / JavaScript · Node.js + Express · NeonDB (PostgreSQL)|PostgreSQL|DATABASE_URL (NeonDB (PostgreSQL)|PostgreSQL|DATABASE_URL) · Chart.js · JWT auth.

## Run it locally

You need **Node.js 18+** and **NeonDB (PostgreSQL)|PostgreSQL|DATABASE_URL** (local install or a free NeonDB (PostgreSQL)|PostgreSQL|DATABASE_URL Atlas cluster).

```bash
cd server
npm install
# server/.env is already created with a random JWT_SECRET.
# Edit NeonDB (PostgreSQL)|PostgreSQL|DATABASE_URL_URI in it if you use Atlas or a non-default NeonDB (PostgreSQL)|PostgreSQL|DATABASE_URL.
npm run seed     # optional: demo account + sample data
npm start
```

Open **http://localhost:5000**. The Express server also serves the `client/` folder, so this one command runs everything.

Demo login after seeding: `shaisri@example.com` / `Demo@1234`
Or create your own account on the register page.

> Charts and fonts load from CDNs (Chart.js, Google Fonts), so the browser needs internet access.

## Project structure

```
personal-expense-tracker/
├── client/            index.html, login.html, register.html, css/, js/, assets/
└── server/
    ├── .env           PORT, NeonDB (PostgreSQL)|PostgreSQL|DATABASE_URL_URI, JWT_SECRET, CLIENT_ORIGIN
    └── src/           config/ models/ controllers/ routes/ middleware/ services/ app.js server.js seed.js
```

## API (all except auth require `Authorization: Bearer <token>`)

| Area | Endpoints |
| --- | --- |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` |
| Dashboard | `GET /api/dashboard?from&to` |
| Transactions | `GET/POST /api/transactions`, `PUT/DELETE /api/transactions/:id` (filters: `type, category, paymentMethod, q, from, to, sort, order, page`) |
| Budgets | `GET /api/budgets?month&year`, `POST /api/budgets` (create or update), `PUT/DELETE /api/budgets/:id` |
| Savings | `GET/POST /api/savings`, `PUT/DELETE /api/savings/:id`, `GET/POST /api/savings/:id/entries`, `DELETE /api/savings/entries/:entryId` |
| Bills | `GET/POST /api/bills`, `PUT/DELETE /api/bills/:id`, `POST /api/bills/:id/pay`, `GET /api/bills/payments` |
| Reports | `GET /api/reports?period=daily\|weekly\|monthly&from&to`, `GET /api/reports/export?format=csv\|json&from&to` |
| Settings | `PUT /api/settings`, `PUT /api/settings/password`, `GET /api/settings/backup`, `DELETE /api/settings/account` |

## How the numbers work

- **Available balance** = all income − all expenses. **Savings contributions are tracked separately** and never counted as income or deducted from the balance.
- **Budgets** are per category and month. Spent = expenses in that category and month. Under 80% is on track, 80–100% is a warning, over 100% is exceeded.
- **Bills:** *Mark as paid* records a payment, optionally adds it as an expense (untick if you already entered it), and moves the due date forward one period.
- Every query is filtered by the logged-in user's id, so accounts never see each other's data.

## Deployment

1. Push to GitHub.
2. **NeonDB (PostgreSQL)|PostgreSQL|DATABASE_URL Atlas:** create a cluster, a database user, allow network access, and copy the connection string. Include the database name: `NeonDB (PostgreSQL)|PostgreSQL|DATABASE_URL+srv://user:pass@cluster/personal_expense_tracker`.
3. **Render (backend):** new Web Service, root directory `server`, build `npm install`, start `npm start`. Set `NeonDB (PostgreSQL)|PostgreSQL|DATABASE_URL_URI`, `JWT_SECRET` (long random string) and `CLIENT_ORIGIN` (your Vercel URL).
4. **Vercel (frontend, optional):** deploy the `client` folder as a static site, and set `API_URL` in `client/js/config.js` to `https://<your-render-app>.onrender.com/api`.
   Skip this step to serve everything from Render alone: no config change needed.

## Notes

- Reminders for bills are shown inside the app (overdue / due soon). Email or push reminders would need a scheduled backend job.
- The login endpoints have a simple in-memory rate limit; use a shared store if you run multiple server instances.


## NeonDB setup (PostgreSQL)

1. Create a new project in Neon and copy its pooled connection string.
2. In `server/.env`, set `DATABASE_URL` to that connection string (keep `sslmode=require`).
3. Set a long random `JWT_SECRET` and set `CLIENT_ORIGIN` to your deployed frontend URL.
4. From the `server` folder run `npm install`, then `npm start`.
5. On the first successful connection, the backend creates the required tables automatically.

For Render, add the same `DATABASE_URL`, `JWT_SECRET`, and `CLIENT_ORIGIN` under the service's Environment settings. Do not commit `server/.env`.
