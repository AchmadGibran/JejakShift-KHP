'use strict';

const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const schemas = require('../validators/schemas');
const controller = require('../controllers/requestController');

const byId = validate(schemas.idParam, 'params');

router.use(authenticate);

router.post('/', requireRole('employee'), validate(schemas.requestCreate), controller.create);
router.get('/kasbon-limit', requireRole('employee'), controller.kasbonLimit);
router.get('/', validate(schemas.requestQuery, 'query'), controller.list);
router.patch(
  '/:id/decision',
  requireRole('owner'),
  byId,
  validate(schemas.decision),
  controller.decide,
);
router.patch('/:id/cancel', requireRole('employee'), byId, controller.cancel);

module.exports = router;
