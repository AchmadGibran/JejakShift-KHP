'use strict';

const { tx } = require('../db/pool');
const { handler, ok } = require('../lib/http');
const { logAudit } = require('../lib/audit');
const { getRules } = require('../services/rulesService');

const get = handler(async (_req, res) => ok(res, await getRules()));

const update = handler(async (req, res) => {
  await tx(async (client) => {
    for (const [key, value] of Object.entries(req.body)) {
      await client.query(
        `INSERT INTO rules (key, value, updated_by) VALUES ($1, $2::jsonb, $3)
         ON CONFLICT (key) DO UPDATE
           SET value = EXCLUDED.value, updated_at = now(), updated_by = EXCLUDED.updated_by`,
        [key, JSON.stringify(value), req.user.id],
      );
    }
    await logAudit(client, req.user.id, 'update_rules', 'rules', '', req.body);
  });
  ok(res, await getRules());
});

module.exports = { get, update };
