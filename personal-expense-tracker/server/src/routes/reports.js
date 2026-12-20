const router = require('express').Router();
const c = require('../controllers/reportController');
router.use(require('../middleware/auth'));

router.get('/', c.get);
router.get('/export', c.exportData);

module.exports = router;
