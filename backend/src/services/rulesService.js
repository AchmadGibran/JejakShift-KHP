'use strict';

const { query, tx } = require('../db/pool');
const { logAudit } = require('../lib/audit');
const DEFAULTS = require('../lib/defaultRules');

/** Aturan aktif: nilai bawaan ditimpa nilai yang disimpan owner. Kunci yang tidak dikenal diabaikan. */
async function getRules() {
  const { rows } = await query('SELECT key, value FROM rules');
  const rules = { ...DEFAULTS };
  for (const row of rows) if (row.key in DEFAULTS) rules[row.key] = row.value;
  return rules;
}

async function updateRules(owner, changes) {
  await tx(async (client) => {
    for (const [key, value] of Object.entries(changes)) {
      await client.query(
        `INSERT INTO rules (key, value, updated_by) VALUES ($1, $2::jsonb, $3)
         ON CONFLICT (key) DO UPDATE
           SET value = EXCLUDED.value, updated_at = now(), updated_by = EXCLUDED.updated_by`,
        [key, JSON.stringify(value), owner.id],
      );
    }
    await logAudit(client, owner.id, 'update_rules', 'rules', '', changes);
  });
  return getRules();
}

module.exports = { getRules, updateRules };
