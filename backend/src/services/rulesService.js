const { query } = require('../db/pool');
const DEFAULTS = require('../lib/defaultRules');

async function getRules() {
  const { rows } = await query('SELECT key, value FROM rules');
  const out = { ...DEFAULTS };
  for (const r of rows) if (r.key in DEFAULTS) out[r.key] = r.value;
  return out;
}
module.exports = { getRules };
