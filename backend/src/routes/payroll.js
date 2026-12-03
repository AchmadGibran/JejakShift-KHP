'use strict';

const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const schemas = require('../validators/schemas');
const controller = require('../controllers/payrollController');

router.use(authenticate, requireRole('owner'));

router.get('/', validate(schemas.monthQuery, 'query'), controller.list);
router.post('/finalize', validate(schemas.finalize), controller.finalize);
router.post('/reopen', validate(schemas.finalize), controller.reopen);
router.get(
  '/:employeeId',
  validate(schemas.employeeIdParam, 'params'),
  validate(schemas.monthQuery, 'query'),
  controller.detail,
);

module.exports = router;
