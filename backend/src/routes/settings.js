'use strict';

const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const schemas = require('../validators/schemas');
const controller = require('../controllers/rulesController');

router.use(authenticate);

router.get('/rules', controller.get);
router.put('/rules', requireRole('owner'), validate(schemas.rules), controller.update);

module.exports = router;
