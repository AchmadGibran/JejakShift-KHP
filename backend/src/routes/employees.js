'use strict';

const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const schemas = require('../validators/schemas');
const controller = require('../controllers/employeeController');
const days = require('../controllers/dayController');

router.use(authenticate, requireRole('owner'));

router.get('/', controller.list);
router.post('/', validate(schemas.employeeCreate), controller.create);
router.get(
  '/:id/month-detail',
  validate(schemas.idParam, 'params'),
  validate(schemas.monthQuery, 'query'),
  days.monthDetail,
);
router.put(
  '/:id/days/:date',
  validate(schemas.dayParams, 'params'),
  validate(schemas.daySet),
  days.setDay,
);
router.get('/:id', validate(schemas.idParam, 'params'), controller.get);
router.put(
  '/:id',
  validate(schemas.idParam, 'params'),
  validate(schemas.employeeUpdate),
  controller.update,
);
router.patch(
  '/:id/active',
  validate(schemas.idParam, 'params'),
  validate(schemas.activePatch),
  controller.setActive,
);

module.exports = router;
