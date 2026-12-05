const { Pool, types } = require('pg');
const config = require('../config');

types.setTypeParser(1082, (v) => v); // DATE -> 'YYYY-MM-DD' (tanpa konversi zona waktu)
types.setTypeParser(1700, (v) => parseFloat(v)); // NUMERIC -> number
types.setTypeParser(20, (v) => parseInt(v, 10)); // BIGINT -> number

let pool;
const getPool = () => {
  if (!pool) {
    if (!config.databaseUrl) throw new Error('DATABASE_URL belum diatur.');
    pool = new Pool({ connectionString: config.databaseUrl, max: 10, idleTimeoutMillis: 30000 });
    pool.on('error', (e) => console.error('[db] koneksi idle error:', e.message)); // cegah proses mati bila Neon memutus koneksi idle
  }
  return pool;
};

const query = (text, params) => getPool().query(text, params);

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

const close = async () => {
  if (pool) await pool.end();
  pool = undefined;
};

module.exports = { query, tx, close, getPool };
