'use strict';

const fs = require('fs');
const path = require('path');
const { query, tx, close } = require('./pool');

const MIGRATIONS_DIR = path.join(__dirname, '..', '..', 'migrations');
const LOCK_ID = 727001; // kunci advisory: mencegah dua proses migrasi berjalan bersamaan

/** Menerapkan berkas migrations/*.sql yang belum tercatat, satu transaksi per berkas. */
async function migrate() {
  await query(
    'CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())',
  );
  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const applied = await tx(async (client) => {
      await client.query('SELECT pg_advisory_xact_lock($1)', [LOCK_ID]);
      const done = await client.query('SELECT 1 FROM schema_migrations WHERE name = $1', [file]);
      if (done.rowCount) return false;
      await client.query(fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8'));
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
      return true;
    });
    if (applied) console.log(`[migrate] diterapkan: ${file}`);
  }
  console.log('[migrate] selesai.');
}

if (require.main === module) {
  migrate()
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(close);
}

module.exports = { migrate };
