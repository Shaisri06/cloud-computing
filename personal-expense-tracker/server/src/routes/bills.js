const router = require('express').Router();
const c = require('../controllers/billController');
router.use(require('../middleware/auth'));

router.get('/', c.list);
router.post('/', c.create);
router.get('/payments', c.payments);
router.put('/:id', c.update);
router.delete('/:id', c.remove);
router.post('/:id/pay', c.pay);

module.exports = router;
