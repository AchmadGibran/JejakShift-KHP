'use strict';

const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const schemas = require('../validators/schemas');
const controller = require('../controllers/reportController');

router.use(authenticate, requireRole('owner'));

// Data gabungan untuk dasbor Streamlit (satu panggilan; angka dari mesin gaji yang sama dengan menu Gaji).
router.get('/dashboard', validate(schemas.dashboardQuery, 'query'), controller.dashboard);

const monthly = validate(schemas.monthRequired, 'query');
router.get('/attendance.csv', monthly, controller.attendanceCsv);
router.get('/requests.csv', monthly, controller.requestsCsv);
router.get('/payroll.csv', monthly, controller.payrollCsv);

module.exports = router;
