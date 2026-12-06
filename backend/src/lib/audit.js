'use strict';

const { query } = require('../db/pool');
const logAudit = (client, userId, action, entity, entityId, detail) =>
  (client || { query }).query(
    'INSERT INTO audit_log (user_id, action, entity, entity_id, detail) VALUES ($1,$2,$3,$4,$5)',
    [userId, action, entity, String(entityId ?? ''), detail ? JSON.stringify(detail) : null],
  );
module.exports = { logAudit };
