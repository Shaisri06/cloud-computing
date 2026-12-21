require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is missing. Copy server/.env.example to server/.env and set it.');
  process.exit(1);
}

const app = require('./app');
const connectDB = require('./config/db');
const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => app.listen(PORT, () => console.log(`Personal Expense Tracker running at http://localhost:${PORT}`)))
  .catch((err) => {
    console.error('Could not connect to NeonDB:', err.message);
    console.error('Check that DATABASE_URL in server/.env is correct.');
    process.exit(1);
  });
