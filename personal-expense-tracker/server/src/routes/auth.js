const router = require('express').Router();
const c = require('../controllers/authController');
const auth = require('../middleware/auth');
const rateLimit = require('../middleware/rateLimit');

router.post('/register', rateLimit(20), c.register);
router.post('/login', rateLimit(20), c.login);
router.get('/me', auth, c.me);

module.exports = router;
