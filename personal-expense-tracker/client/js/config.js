// Frontend configuration.
// When the Express server serves this folder (npm start), the API lives at /api on the same origin.
// When the frontend is hosted separately (e.g. Vercel), set API_URL to your Render backend,
// for example 'https://your-api.onrender.com/api'.
(function () {
  const devStaticPorts = ['5500', '5501', '5173', '8080'];
  const useLocalApi = location.protocol === 'file:' || (location.hostname === 'localhost' && devStaticPorts.includes(location.port));

  window.APP_CONFIG = {
    API_URL: useLocalApi
  ? 'http://localhost:5000/api'
  : 'https://personal-expense-tracker-api-fg78.onrender.com/api',
    CATEGORIES: {
      income: ['Salary', 'Allowance', 'Freelance', 'Business', 'Investment', 'Gift', 'Other'],
      expense: ['Food', 'Shopping', 'Transport', 'Education', 'Healthcare', 'Entertainment', 'Rent', 'Recharge', 'Bills', 'Other']
    },
    PAYMENT_METHODS: ['Cash', 'UPI', 'Debit Card', 'Credit Card', 'Net Banking', 'Bank Transfer', 'Wallet', 'Other'],
    FREQUENCIES: ['daily', 'weekly', 'monthly', 'yearly'],
    CURRENCIES: {
      INR: { locale: 'en-IN', symbol: '₹', label: 'Indian Rupee (₹)' },
      USD: { locale: 'en-US', symbol: '$', label: 'US Dollar ($)' },
      EUR: { locale: 'de-DE', symbol: '€', label: 'Euro (€)' },
      GBP: { locale: 'en-GB', symbol: '£', label: 'British Pound (£)' }
    },
    DATE_FORMATS: ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD', 'DD MMM YYYY']
  };

  window.App = { user: null, routes: {} };
})();
