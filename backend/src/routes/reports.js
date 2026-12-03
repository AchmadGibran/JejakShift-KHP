'use strict';

const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const schemas = require('../validators/schemas');
const controller = require('../controllers/reportController');

router.use(authenticate, requireRole('owner'), validate(schemas.monthRequired, 'query'));

router.get('/attendance.csv', controller.attendanceCsv);
router.get('/requests.csv', controller.requestsCsv);
router.get('/payroll.csv', controller.payrollCsv);

module.exports = router;
