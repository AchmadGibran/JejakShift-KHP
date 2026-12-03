const fs = require('fs');
const path = require('path');
const { query, close } = require('./pool');

async function migrate() {
  await query(
    'CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())',
  );
  const dir = path.join(__dirname, '..', '..', 'migrations');
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  const { rows } = await query('SELECT name FROM schema_migrations');
  const done = new Set(rows.map((r) => r.name));
  for (const file of files) {
    if (done.has(file)) continue;
    await query(fs.readFileSync(path.join(dir, file), 'utf8'));
    await query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
    console.log(`[migrate] diterapkan: ${file}`);
  }
  console.log('[migrate] selesai.');
}

if (require.main === module) {
  migrate()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(close);
}
module.exports = { migrate };
