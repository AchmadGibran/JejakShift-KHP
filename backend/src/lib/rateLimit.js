'use strict';

const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const config = require('../config');
const { query } = require('../db/pool');

/**
 * Penyimpanan express-rate-limit di PostgreSQL (tabel rate_limits). Dipakai di produksi karena fungsi
 * serverless berjalan di banyak instans sehingga hitungan di memori tidak dibagi. Bila database bermasalah,
 * permintaan tetap dilayani (fail-open) agar karyawan tetap bisa presensi.
 */
class PgStore {
  constructor(prefix) {
    this.prefix = prefix;
    this.localKeys = false;
  }

  init(options) {
    this.windowMs = options.windowMs;
  }

  async increment(key) {
    try {
      const { rows } = await query(
        `INSERT INTO rate_limits (key, hits, reset_at)
         VALUES ($1, 1, now() + ($2::int * interval '1 millisecond'))
         ON CONFLICT (key) DO UPDATE SET
           hits = CASE WHEN rate_limits.reset_at <= now() THEN 1 ELSE rate_limits.hits + 1 END,
           reset_at = CASE WHEN rate_limits.reset_at <= now() THEN EXCLUDED.reset_at ELSE rate_limits.reset_at END
         RETURNING hits, reset_at`,
        [this.prefix + key, this.windowMs],
      );
      if (Math.random() < 0.01) {
        query("DELETE FROM rate_limits WHERE reset_at < now() - interval '1 day'").catch(() => {});
      }
      return { totalHits: rows[0].hits, resetTime: new Date(rows[0].reset_at) };
    } catch (err) {
      console.error('[rate-limit] penyimpanan gagal, permintaan diizinkan:', err.message);
      return { totalHits: 0, resetTime: new Date(Date.now() + this.windowMs) };
    }
  }

  async decrement(key) {
    await query('UPDATE rate_limits SET hits = GREATEST(hits - 1, 0) WHERE key = $1', [
      this.prefix + key,
    ]).catch(() => {});
  }

  async resetKey(key) {
    await query('DELETE FROM rate_limits WHERE key = $1', [this.prefix + key]).catch(() => {});
  }
}

const tooMany = (message) => (_req, res) =>
  res.status(429).json({ success: false, error: { code: 'RATE_LIMITED', message } });

/** Membuat limiter dengan format galat aplikasi; `name` membedakan hitungan antar-limiter. */
function createLimiter({ name, windowMs, limit, keyGenerator, message, ...rest }) {
  return rateLimit({
    windowMs,
    limit,
    keyGenerator,
    standardHeaders: true,
    legacyHeaders: false,
    store: config.rateLimitStore === 'db' ? new PgStore(`${name}:`) : undefined,
    handler: tooMany(message),
    ...rest,
  });
}

/** Kunci per sesi (hash token) bila ada, selain itu per IP. Pengguna di balik satu proxy tidak saling menghambat. */
const sessionOrIp = (req) => {
  const raw = req.headers.authorization || req.headers.cookie || '';
  return raw
    ? crypto.createHash('sha256').update(raw).digest('base64url').slice(0, 32)
    : `ip:${req.ip}`;
};

module.exports = { createLimiter, sessionOrIp, PgStore };
