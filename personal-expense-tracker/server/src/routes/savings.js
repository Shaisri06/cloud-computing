const router = require('express').Router();
const c = require('../controllers/savingsController');
router.use(require('../middleware/auth'));

router.get('/', c.list);
router.post('/', c.createGoal);
router.delete('/entries/:entryId', c.removeEntry);
router.put('/:id', c.updateGoal);
router.delete('/:id', c.removeGoal);
router.get('/:id/entries', c.listEntries);
router.post('/:id/entries', c.addEntry);

module.exports = router;
