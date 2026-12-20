const router = require('express').Router();
const c = require('../controllers/settingsController');
router.use(require('../middleware/auth'));

router.put('/', c.update);
router.put('/password', c.changePassword);
router.get('/backup', c.backup);
router.delete('/account', c.deleteAccount);

module.exports = router;
