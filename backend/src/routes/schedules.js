'use strict';

const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const schemas = require('../validators/schemas');
const controller = require('../controllers/scheduleController');

router.use(authenticate);

router.get('/', validate(schemas.scheduleQuery, 'query'), controller.list);
router.put('/', requireRole('owner'), validate(schemas.scheduleBulk), controller.bulkUpdate);
router.post('/apply', requireRole('owner'), validate(schemas.scheduleApply), controller.apply);

module.exports = router;
