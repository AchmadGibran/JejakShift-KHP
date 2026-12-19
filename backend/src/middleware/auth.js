'use strict';

const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const config = require('../config');
const { query } = require('../db/pool');
const { AppError, unauthenticated, forbidden } = require('../lib/errors');

const { jwtSecret, jwtExpiresIn, cookieName, sessionMaxAgeMs, cookieSameSite, cookieSecure } =
  config.auth;
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// Token dasbor (Streamlit tim DS): berumur pendek dan HANYA boleh memanggil dua rute di bawah.
// Dengan begitu token yang terlihat di URL iframe tidak bisa dipakai untuk mengubah gaji, aturan, atau akun.
const DASHBOARD_SCOPE = 'dashboard';
const DASHBOARD_TTL_SECONDS = 60 * 60;
const DASHBOARD_ROUTES = [
  ['GET', '/api/v1/reports/dashboard'],
  ['PUT', '/api/v1/schedules'],
];
const isDashboardRoute = (req) => {
  const path = `${req.baseUrl}${req.path}`.replace(/\/+$/, '');
  return DASHBOARD_ROUTES.some(([method, route]) => req.method === method && path === route);
};

// Peran, status aktif, dan waktu ganti sandi dibaca dari DB (cache singkat) agar akun yang dinonaktifkan
// atau sandinya diganti langsung kehilangan akses.
const cache = new Map();
const CACHE_TTL_MS = 15000;

async function loadUser(id) {
  const hit = cache.get(id);
  if (hit && hit.exp > Date.now()) return hit.user;
  const { rows } = await query(
    'SELECT id, role, name, is_active, password_changed_at, session_id, username FROM users WHERE id = $1',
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

    // Token ber-scope hanya lewat header Authorization, hanya untuk rute dasbor, dan tidak pernah lewat cookie.
    if (
      payload.scope &&
      (payload.scope !== DASHBOARD_SCOPE || viaCookie || !isDashboardRoute(req))
    ) {
      throw forbidden(
        'Token dasbor hanya berlaku untuk membaca data dasbor dan menerapkan jadwal.',
      );
    }

    const user = await loadUser(payload.sub);
    if (!user || !user.is_active)
      throw unauthenticated('Akun tidak aktif atau tidak ditemukan. Hubungi owner.');
    if (issuedBeforePasswordChange(payload, user)) {
      throw unauthenticated('Kata sandi akun ini sudah diganti. Silakan masuk lagi.');
    }

    // Satu perangkat aktif per karyawan: login di perangkat lain mengganti session_id, token lama ditolak.
    if (user.role === 'employee' && user.session_id && payload.sid !== user.session_id) {
      throw new AppError(
        401,
        'SESSION_REPLACED',
        'Akunmu baru saja dipakai masuk di perangkat lain, jadi sesi di perangkat ini berakhir. ' +
          'Jika itu bukan kamu, segera ganti kata sandi dan beri tahu owner.',
      );
    }

    req.user = {
      id: user.id,
      role: user.role,
      name: user.name,
      username: user.username,
      scope: payload.scope || null,
    };
    next();
  } catch (err) {
    next(err);
  }
}

const requireRole =
  (...roles) =>
  (req, _res, next) =>
    roles.includes(req.user?.role) ? next() : next(forbidden());

/** `sid` (opsional) mengikat token ke sesi aktif karyawan (lihat users.session_id). */
const signToken = (user, sid) =>
  jwt.sign({ role: user.role, name: user.name, ...(sid ? { sid } : {}) }, jwtSecret, {
    subject: user.id,
    expiresIn: jwtExpiresIn,
    algorithm: 'HS256',
  });

/** Token terbatas untuk dasbor Streamlit. Hanya diterbitkan untuk owner yang sedang masuk. */
const signDashboardToken = (user) =>
  jwt.sign({ role: user.role, name: user.name, scope: DASHBOARD_SCOPE }, jwtSecret, {
    subject: user.id,
    expiresIn: DASHBOARD_TTL_SECONDS,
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

/* Penanda perangkat: nilai acak per browser, disimpan setahun. Tidak dipakai untuk login, hanya untuk
   menandai presensi yang dilakukan dari perangkat berbeda dari biasanya. */
const DEVICE_COOKIE = 'khp_device';
const DEVICE_MAX_AGE_MS = 365 * 24 * 3600 * 1000;
const DEVICE_ID_RE = /^[0-9a-f-]{36}$/;

/** Mengembalikan id perangkat dari cookie; bila belum ada (atau rusak), membuat yang baru dan memasangnya. */
function ensureDeviceId(req, res) {
  const current = readCookie(req, DEVICE_COOKIE);
  if (current && DEVICE_ID_RE.test(current)) return current;
  const id = crypto.randomUUID();
  res.cookie(DEVICE_COOKIE, id, { ...cookieOptions(), maxAge: DEVICE_MAX_AGE_MS });
  return id;
}

module.exports = {
  authenticate,
  requireRole,
  signToken,
  signDashboardToken,
  DASHBOARD_TTL_SECONDS,
  setSessionCookie,
  clearSessionCookie,
  invalidateUser,
  readToken,
  ensureDeviceId,
};
