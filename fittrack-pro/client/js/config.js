// Backend URL. When the page is served by Express (http://localhost:5000) the API is same-origin.
// When opened with Live Server (port 5500), as a file, or on another host, point to the API explicitly.
// For production (e.g. Vercel frontend), replace PROD_API with your deployed backend, e.g. "https://your-api.onrender.com/api"
const PROD_API = "https://fittrack-pro-api-x5lv.onrender.com/api";
const API_BASE_URL = PROD_API || (location.port === "5000" || location.protocol === "https:" && !["localhost","127.0.0.1"].includes(location.hostname)
  ? "/api" : "http://localhost:5000/api");
