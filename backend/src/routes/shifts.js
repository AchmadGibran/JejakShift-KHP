'use strict';

const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const schemas = require('../validators/schemas');
const controller = require('../controllers/shiftController');

router.use(authenticate);

router.get('/', controller.list);

router.use(requireRole('owner'));
router.post('/', validate(schemas.shift), controller.create);
router.put('/:id', validate(schemas.idParam, 'params'), validate(schemas.shift), controller.update);
router.patch(
  '/:id/active',
  validate(schemas.idParam, 'params'),
  validate(schemas.shiftActive),
  controller.setActive,
);
router.delete('/:id', validate(schemas.idParam, 'params'), controller.remove);

module.exports = router;
