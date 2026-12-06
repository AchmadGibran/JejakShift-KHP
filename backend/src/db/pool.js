'use strict';

const { Pool, types } = require('pg');
const config = require('../config');

types.setTypeParser(1082, (value) => value); // DATE -> 'YYYY-MM-DD' (tanpa konversi zona waktu)
types.setTypeParser(1700, (value) => parseFloat(value)); // NUMERIC -> number
types.setTypeParser(20, (value) => parseInt(value, 10)); // BIGINT -> number

/** Membuang parameter ssl* dari URL agar opsi `ssl` di bawah tidak ditimpa oleh connection string. */
function withoutSslParams(url) {
  const parsed = new URL(url);
  for (const key of [...parsed.searchParams.keys()]) {
    if (key.startsWith('ssl')) parsed.searchParams.delete(key);
  }
  return parsed.toString();
}

/** Opsi koneksi pg. Supabase: sertifikat diverifikasi dengan CA dari DATABASE_CA_CERT. */
function connectionOptions({ url, caCert, sslMode }) {
  if (!url) throw new Error('DATABASE_URL belum diatur.');
  if (caCert) {
    return {
      connectionString: withoutSslParams(url),
      ssl: { ca: caCert, rejectUnauthorized: true },
    };
  }
  if (sslMode === 'no-verify') {
    return { connectionString: withoutSslParams(url), ssl: { rejectUnauthorized: false } };
  }
  if (sslMode === 'disable') return { connectionString: withoutSslParams(url), ssl: false };
  return { connectionString: url }; // auto: ikuti sslmode pada URL (cocok untuk PostgreSQL lokal/Docker)
}

let pool;

function getPool() {
  if (!pool) {
    pool = new Pool({
      ...connectionOptions(config.db),
      max: config.db.poolMax,
      idleTimeoutMillis: config.db.idleTimeoutMs,
      connectionTimeoutMillis: 10000,
    });
    // Koneksi idle bisa diputus penyedia database; jangan biarkan proses mati karenanya.
    pool.on('error', (err) => console.error('[db] koneksi idle error:', err.message));
  }
  return pool;
}

const query = (text, params) => getPool().query(text, params);

/** Menjalankan `fn(client)` dalam satu transaksi; ROLLBACK otomatis bila terjadi galat. */
async function tx(fn) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function close() {
  if (pool) await pool.end();
  pool = undefined;
}

module.exports = { query, tx, close, getPool, connectionOptions };
