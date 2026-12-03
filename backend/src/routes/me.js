'use strict';

const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const schemas = require('../validators/schemas');
const controller = require('../controllers/payrollController');

router.use(authenticate, requireRole('employee'));

router.get('/payroll', validate(schemas.monthQuery, 'query'), controller.mine);

module.exports = router;
