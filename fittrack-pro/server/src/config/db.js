const { Pool, types } = require("pg");
types.setTypeParser(1082, v => v);   // return DATE columns as "YYYY-MM-DD" strings
let pool;
const NUM = "double precision NOT NULL DEFAULT 0", DATE = "date NOT NULL DEFAULT CURRENT_DATE";
const tbl = (n, cols) => `CREATE TABLE IF NOT EXISTS ${n}(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, ${cols}, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS ${n}_user_idx ON ${n}(user_id);`;
const SCHEMA = `
CREATE TABLE IF NOT EXISTS users(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL DEFAULT 'Shaisri', email text UNIQUE NOT NULL, password text NOT NULL,
  age double precision, height double precision, weight double precision, preference text NOT NULL DEFAULT '',
  theme text NOT NULL DEFAULT 'light', compact boolean NOT NULL DEFAULT false,
  t_steps double precision NOT NULL DEFAULT 10000, t_calories double precision NOT NULL DEFAULT 500, t_water double precision NOT NULL DEFAULT 2000, t_workout double precision NOT NULL DEFAULT 45,
  created_at timestamptz NOT NULL DEFAULT now());
${tbl("activities", `type text NOT NULL, duration double precision NOT NULL, steps ${NUM}, distance ${NUM}, calories ${NUM}, intensity text NOT NULL DEFAULT 'Medium', date ${DATE}`)}
${tbl("workouts", `name text NOT NULL, category text NOT NULL DEFAULT 'Strength', duration double precision NOT NULL, exercises jsonb NOT NULL DEFAULT '[]', date ${DATE}`)}
${tbl("meals", `name text NOT NULL, "mealType" text NOT NULL DEFAULT 'Breakfast', serving text NOT NULL DEFAULT '', calories ${NUM}, protein ${NUM}, carbs ${NUM}, fat ${NUM}, date ${DATE}`)}
${tbl("water", `amount double precision NOT NULL, date ${DATE}`)}
${tbl("sleep", `bedtime text NOT NULL, wake text NOT NULL, duration ${NUM}, quality text NOT NULL DEFAULT 'Good', mood text NOT NULL DEFAULT 'Normal', date ${DATE}`)}
${tbl("goals", `title text NOT NULL, target double precision NOT NULL, "current" ${NUM}, unit text NOT NULL DEFAULT '', deadline date`)}
${tbl("habits", `name text NOT NULL, frequency text NOT NULL DEFAULT 'Daily', history text[] NOT NULL DEFAULT '{}'`)}
${["activities", "workouts", "meals", "water", "sleep"].map(t => `CREATE INDEX IF NOT EXISTS ${t}_date_idx ON ${t}(user_id, date);`).join("\n")}`;

exports.connect = async () => {
  if (!process.env.DATABASE_URL) { console.error("DATABASE_URL is missing. Copy server/.env.example to server/.env and paste your Neon connection string."); process.exit(1); }
  try {
    const u = new URL(process.env.DATABASE_URL);
    u.searchParams.delete("channel_binding");
    const local = ["localhost", "127.0.0.1"].includes(u.hostname);
    pool = new Pool({ connectionString: u.toString(), ssl: local ? false : true, max: 8, connectionTimeoutMillis: 20000, idleTimeoutMillis: 30000 });
    pool.on("error", e => console.warn("DB pool notice:", e.message));   // Neon may close idle connections
    await pool.query(SCHEMA);
    console.log("Neon PostgreSQL connected, tables ready");
  } catch (e) { console.error("Database connection failed:", e.message); process.exit(1); }
};
exports.query = (t, p) => pool.query(t, p);
exports.getClient = () => pool.connect();
