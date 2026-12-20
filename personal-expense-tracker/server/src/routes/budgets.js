const router = require('express').Router();
const c = require('../controllers/budgetController');
router.use(require('../middleware/auth'));

router.get('/', c.list);
router.post('/', c.upsert);
router.put('/:id', c.update);
router.delete('/:id', c.remove);

module.exports = router;
