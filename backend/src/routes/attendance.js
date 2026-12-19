'use strict';

const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const schemas = require('../validators/schemas');
const controller = require('../controllers/attendanceController');

const employeeOnly = requireRole('employee');
const ownerOnly = requireRole('owner');
const byId = validate(schemas.idParam, 'params');

router.use(authenticate);

// Karyawan
router.post('/check-in', employeeOnly, validate(schemas.checkin), controller.checkIn);
router.post('/check-out', employeeOnly, validate(schemas.checkout), controller.checkOut);
router.get('/today', employeeOnly, controller.today);

// Semua peran (karyawan hanya melihat miliknya)
router.get('/', validate(schemas.monthQuery, 'query'), controller.list);

// Owner
router.post('/manual', ownerOnly, validate(schemas.manualAttendance), controller.manual);
router.patch('/:id/review', ownerOnly, byId, validate(schemas.review), controller.review);
router.post('/:id/analyze', ownerOnly, byId, controller.analyze);

module.exports = router;
