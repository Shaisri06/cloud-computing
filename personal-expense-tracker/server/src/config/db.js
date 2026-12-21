const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : undefined,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000
});

const schema = `
CREATE TABLE IF NOT EXISTS users (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name VARCHAR(60) NOT NULL,
 email VARCHAR(120) NOT NULL UNIQUE, "passwordHash" TEXT NOT NULL,
 preferences JSONB NOT NULL DEFAULT '{"currency":"INR","dateFormat":"DD/MM/YYYY","theme":"light"}',
 "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(), "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS transactions (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), "userId" UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 title VARCHAR(100) NOT NULL, amount NUMERIC(14,2) NOT NULL CHECK(amount>0),
 type VARCHAR(10) NOT NULL CHECK(type IN ('income','expense')), category VARCHAR(50) NOT NULL,
 date TIMESTAMPTZ NOT NULL, "paymentMethod" VARCHAR(50) DEFAULT 'Cash', description VARCHAR(300) DEFAULT '',
 "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(), "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS transactions_user_date_idx ON transactions("userId", date DESC);
CREATE TABLE IF NOT EXISTS budgets (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), "userId" UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 category VARCHAR(50) NOT NULL, "limit" NUMERIC(14,2) NOT NULL, month INT NOT NULL, year INT NOT NULL,
 "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(), "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 UNIQUE("userId",category,year,month)
);
CREATE TABLE IF NOT EXISTS savings_goals (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), "userId" UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 title VARCHAR(100) NOT NULL, "targetAmount" NUMERIC(14,2) NOT NULL, deadline TIMESTAMPTZ,
 "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(), "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS savings_entries (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), "userId" UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 "goalId" UUID NOT NULL REFERENCES savings_goals(id) ON DELETE CASCADE, amount NUMERIC(14,2) NOT NULL,
 date TIMESTAMPTZ NOT NULL, note VARCHAR(200) DEFAULT '',
 "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(), "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS recurring_bills (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), "userId" UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 title VARCHAR(100) NOT NULL, amount NUMERIC(14,2) NOT NULL, category VARCHAR(50) DEFAULT 'Bills',
 frequency VARCHAR(10) NOT NULL, "dueDate" TIMESTAMPTZ NOT NULL, "anchorDay" INT,
 status VARCHAR(10) DEFAULT 'active', "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(), "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS bill_payments (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), "userId" UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 "billId" UUID NOT NULL REFERENCES recurring_bills(id) ON DELETE CASCADE, title VARCHAR(100) NOT NULL,
 amount NUMERIC(14,2) NOT NULL, "dueDate" TIMESTAMPTZ, "paidAt" TIMESTAMPTZ NOT NULL,
 "transactionId" UUID, "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(), "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`;
async function connectDB() {
 await pool.query(schema);
 console.log('NeonDB (PostgreSQL) connected and tables are ready');
}
module.exports = connectDB;
module.exports.pool = pool;
