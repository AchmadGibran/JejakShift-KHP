const jwt = require('jsonwebtoken');
const config = require('../config');
const { query } = require('../db/pool');
const { unauthenticated, forbidden } = require('../lib/errors');

// Peran & status aktif diambil dari DB (cache singkat) agar akun yang dinonaktifkan langsung kehilangan akses.
const cache = new Map();
const TTL_MS = 15000;
async function loadUser(id) {
  const hit = cache.get(id);
  if (hit && hit.exp > Date.now()) return hit.user;
  const { rows } = await query('SELECT id, role, name, is_active FROM users WHERE id=$1', [id]);
  const user = rows[0] || null;
  cache.set(id, { user, exp: Date.now() + TTL_MS });
  return user;
}
const invalidateUser = (id) => (id ? cache.delete(id) : cache.clear());

async function authenticate(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw unauthenticated();
    let p;
    try {
      p = jwt.verify(token, config.jwtSecret);
    } catch (e) {
      throw unauthenticated(
        e.name === 'TokenExpiredError'
          ? 'Sesi berakhir, silakan masuk lagi.'
          : 'Token tidak valid.',
      );
    }
    const u = await loadUser(p.sub);
    if (!u || !u.is_active)
      throw unauthenticated('Akun tidak aktif atau tidak ditemukan. Hubungi owner.');
    req.user = { id: u.id, role: u.role, name: u.name };
    next();
  } catch (e) {
    next(e);
  }
}

const requireRole =
  (...roles) =>
  (req, _res, next) =>
    roles.includes(req.user?.role) ? next() : next(forbidden());

const signToken = (u) =>
  jwt.sign({ role: u.role, name: u.name }, config.jwtSecret, {
    subject: u.id,
    expiresIn: config.jwtExpiresIn,
  });

module.exports = { authenticate, requireRole, signToken, invalidateUser };
