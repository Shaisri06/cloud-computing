const router = require('express').Router();
const c = require('../controllers/transactionController');
router.use(require('../middleware/auth'));

router.get('/', c.list);
router.post('/', c.create);
router.put('/:id', c.update);
router.delete('/:id', c.remove);

module.exports = router;
