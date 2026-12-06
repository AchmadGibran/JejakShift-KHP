'use strict';

const jwt = require('jsonwebtoken');
const config = require('../config');
const { query } = require('../db/pool');
const { unauthenticated, forbidden } = require('../lib/errors');

const { jwtSecret, jwtExpiresIn, cookieName, sessionMaxAgeMs, cookieSameSite, cookieSecure } =
  config.auth;
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// Peran, status aktif, dan waktu ganti sandi dibaca dari DB (cache singkat) agar akun yang dinonaktifkan
// atau sandinya diganti langsung kehilangan akses.
const cache = new Map();
const CACHE_TTL_MS = 15000;

async function loadUser(id) {
  const hit = cache.get(id);
  if (hit && hit.exp > Date.now()) return hit.user;
  const { rows } = await query(
    'SELECT id, role, name, is_active, password_changed_at FROM users WHERE id = $1',
    [id],
  );
  const user = rows[0] || null;
  cache.set(id, { user, exp: Date.now() + CACHE_TTL_MS });
  return user;
}

/** Hapus cache satu pengguna (atau semua bila tanpa id) setelah status/sandi berubah. */
const invalidateUser = (id) => (id ? cache.delete(id) : cache.clear());

/** Membaca satu cookie tanpa dependensi tambahan. */
function readCookie(req, name) {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index > 0 && part.slice(0, index).trim() === name) {
      return decodeURIComponent(part.slice(index + 1).trim());
    }
  }
  return null;
}

/** Token dari header Authorization (klien API/Swagger) atau cookie httpOnly (browser). */
function readToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return { token: header.slice(7), viaCookie: false };
  const cookie = readCookie(req, cookieName);
  return cookie ? { token: cookie, viaCookie: true } : { token: null, viaCookie: false };
}

/** Token terbit sebelum sandi terakhir diganti dianggap tidak berlaku. */
const issuedBeforePasswordChange = (payload, user) =>
  user.password_changed_at &&
  payload.iat < Math.floor(new Date(user.password_changed_at).getTime() / 1000);

async function authenticate(req, _res, next) {
  try {
    const { token, viaCookie } = readToken(req);
    if (!token) throw unauthenticated();

    // Perlindungan CSRF untuk sesi cookie: permintaan yang mengubah data wajib membawa header khusus
    // (tidak bisa dikirim situs lain tanpa lolos CORS). Cookie SameSite=Strict menjadi lapisan kedua.
    if (
      viaCookie &&
      !SAFE_METHODS.has(req.method) &&
      req.get('X-Requested-With') !== 'XMLHttpRequest'
    ) {
      throw forbidden(
        'Permintaan ditolak (header keamanan tidak ada). Muat ulang halaman lalu coba lagi.',
      );
    }

    let payload;
    try {
      payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
    } catch (err) {
      throw unauthenticated(
        err.name === 'TokenExpiredError'
          ? 'Sesi berakhir, silakan masuk lagi.'
          : 'Sesi tidak valid, silakan masuk lagi.',
      );
    }

    const user = await loadUser(payload.sub);
    if (!user || !user.is_active)
      throw unauthenticated('Akun tidak aktif atau tidak ditemukan. Hubungi owner.');
    if (issuedBeforePasswordChange(payload, user)) {
      throw unauthenticated('Kata sandi akun ini sudah diganti. Silakan masuk lagi.');
    }

    req.user = { id: user.id, role: user.role, name: user.name };
    next();
  } catch (err) {
    next(err);
  }
}

const requireRole =
  (...roles) =>
  (req, _res, next) =>
    roles.includes(req.user?.role) ? next() : next(forbidden());

const signToken = (user) =>
  jwt.sign({ role: user.role, name: user.name }, jwtSecret, {
    subject: user.id,
    expiresIn: jwtExpiresIn,
    algorithm: 'HS256',
  });

const cookieOptions = () => ({
  httpOnly: true,
  secure: cookieSecure,
  sameSite: cookieSameSite,
  path: '/api',
});

/** Menyimpan sesi di cookie httpOnly (tidak bisa dibaca JavaScript, jadi aman dari pencurian lewat XSS). */
const setSessionCookie = (res, token) =>
  res.cookie(cookieName, token, { ...cookieOptions(), maxAge: sessionMaxAgeMs });

const clearSessionCookie = (res) => res.clearCookie(cookieName, cookieOptions());

module.exports = {
  authenticate,
  requireRole,
  signToken,
  setSessionCookie,
  clearSessionCookie,
  invalidateUser,
  readToken,
};
