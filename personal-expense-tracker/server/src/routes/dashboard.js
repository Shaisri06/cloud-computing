const router = require('express').Router();
router.get('/', require('../middleware/auth'), require('../controllers/dashboardController').get);
module.exports = router;
