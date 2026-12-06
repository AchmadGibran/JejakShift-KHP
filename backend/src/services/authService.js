'use strict';

const bcrypt = require('bcryptjs');
const { query } = require('../db/pool');
const { signToken, invalidateUser } = require('../middleware/auth');
const { logAudit } = require('../lib/audit');
const errors = require('../lib/errors');

const BCRYPT_ROUNDS = 10;
// Hash tiruan agar waktu respons sama saat username tidak ditemukan (mencegah user enumeration).
const DUMMY_HASH = bcrypt.hashSync('dummy-password', BCRYPT_ROUNDS);

const hashPassword = (password) => bcrypt.hash(password, BCRYPT_ROUNDS);

const toProfile = (user) => ({
  id: user.id,
  username: user.username,
  name: user.name,
  role: user.role,
  dailyWage: user.daily_wage,
  phone: user.phone,
});

async function login(username, password) {
  const { rows } = await query('SELECT * FROM users WHERE lower(username) = lower($1)', [username]);
  const user = rows[0];
  const matches = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
  if (!user || !matches) throw errors.unauthenticated('Username atau kata sandi salah.');
  if (!user.is_active) throw errors.forbidden('Akun ini dinonaktifkan. Hubungi owner.');
  return { token: signToken(user), user: toProfile(user) };
}

async function profile(userId) {
  const { rows } = await query('SELECT * FROM users WHERE id = $1', [userId]);
  if (!rows[0] || !rows[0].is_active) throw errors.unauthenticated('Akun tidak aktif.');
  return toProfile(rows[0]);
}

/** Mengganti sandi sendiri; mengembalikan token baru karena token lama otomatis tidak berlaku. */
async function changePassword(user, { currentPassword, newPassword }) {
  const { rows } = await query('SELECT password_hash FROM users WHERE id = $1', [user.id]);
  const matches = rows[0] && (await bcrypt.compare(currentPassword, rows[0].password_hash));
  if (!matches) {
    throw errors.validation('Kata sandi lama salah.', [
      { field: 'currentPassword', message: 'Kata sandi lama salah.' },
    ]);
  }
  if (currentPassword === newPassword) {
    throw errors.validation('Kata sandi baru harus berbeda dari yang lama.', [
      { field: 'newPassword', message: 'Kata sandi baru harus berbeda dari yang lama.' },
    ]);
  }
  // Waktu diambil dari server aplikasi (bukan now() DB) agar sejalan dengan `iat` token baru.
  await query('UPDATE users SET password_hash = $2, password_changed_at = $3 WHERE id = $1', [
    user.id,
    await hashPassword(newPassword),
    new Date(),
  ]);
  invalidateUser(user.id);
  await logAudit(null, user.id, 'change_password', 'user', user.id);
  return signToken(user);
}

module.exports = { login, profile, changePassword, hashPassword, BCRYPT_ROUNDS };
