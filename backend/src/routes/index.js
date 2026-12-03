'use strict';

const router = require('express').Router();

router.use('/health', require('./health'));
router.use('/auth', require('./auth'));
router.use('/employees', require('./employees'));
router.use('/shifts', require('./shifts'));
router.use('/schedules', require('./schedules'));
router.use('/attendance', require('./attendance'));
router.use('/requests', require('./requests'));
router.use('/settings', require('./settings'));
router.use('/payroll', require('./payroll'));
router.use('/me', require('./me'));
router.use('/reports', require('./reports'));
router.use('/chatbot', require('./chatbot'));

module.exports = router;
