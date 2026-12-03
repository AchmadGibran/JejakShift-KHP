'use strict';

const bcrypt = require('bcryptjs');
const { query } = require('../db/pool');
const { signToken } = require('../middleware/auth');
const { handler, ok } = require('../lib/http');
const { logAudit } = require('../lib/audit');
const errors = require('../lib/errors');

const BCRYPT_ROUNDS = 10;
// Hash tiruan agar waktu respons sama saat username tidak ditemukan (mencegah user enumeration).
const DUMMY_HASH = bcrypt.hashSync('dummy-password', BCRYPT_ROUNDS);

const toProfile = (user) => ({
  id: user.id,
  username: user.username,
  name: user.name,
  role: user.role,
  dailyWage: user.daily_wage,
  phone: user.phone,
});

const login = handler(async (req, res) => {
  const { username, password } = req.body;
  const { rows } = await query('SELECT * FROM users WHERE lower(username) = lower($1)', [username]);
  const user = rows[0];
  const matches = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
  if (!user || !matches) throw errors.unauthenticated('Username atau kata sandi salah.');
  if (!user.is_active) throw errors.forbidden('Akun ini dinonaktifkan. Hubungi owner.');
  ok(res, { token: signToken(user), user: toProfile(user) });
});

const me = handler(async (req, res) => {
  const { rows } = await query('SELECT * FROM users WHERE id = $1', [req.user.id]);
  if (!rows[0] || !rows[0].is_active) throw errors.unauthenticated('Akun tidak aktif.');
  ok(res, toProfile(rows[0]));
});

const changePassword = handler(async (req, res) => {
  const { rows } = await query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
  const matches =
    rows[0] && (await bcrypt.compare(req.body.currentPassword, rows[0].password_hash));
  if (!matches) {
    throw errors.validation('Kata sandi lama salah.', [
      { field: 'currentPassword', message: 'Kata sandi lama salah.' },
    ]);
  }
  const hash = await bcrypt.hash(req.body.newPassword, BCRYPT_ROUNDS);
  await query('UPDATE users SET password_hash = $2 WHERE id = $1', [req.user.id, hash]);
  await logAudit(null, req.user.id, 'change_password', 'user', req.user.id);
  ok(res, { changed: true });
});

module.exports = { login, me, changePassword };
