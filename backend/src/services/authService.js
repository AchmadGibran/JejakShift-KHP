'use strict';

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config');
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
  const sid = await startSession(user);
  return { token: signToken(user, sid), user: toProfile(user) };
}

/**
 * Karyawan hanya boleh aktif di satu perangkat: setiap login membuat session_id baru sehingga token di
 * perangkat sebelumnya ditolak (SESSION_REPLACED). Owner boleh memakai laptop dan ponsel bersamaan.
 */
async function startSession(user) {
  if (user.role !== 'employee') return null;
  const sid = crypto.randomUUID();
  await query('UPDATE users SET session_id = $2 WHERE id = $1', [user.id, sid]);
  invalidateUser(user.id);
  return sid;
}

/** Keluar: sesi karyawan dicabut di server juga (token yang sempat disalin tidak bisa dipakai lagi). */
async function logout(token) {
  if (!token) return;
  let payload;
  try {
    payload = jwt.verify(token, config.auth.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    return; // token kedaluwarsa/rusak: cukup hapus cookie
  }
  if (payload.role !== 'employee' || !payload.sid) return;
  await query('UPDATE users SET session_id = $3 WHERE id = $1 AND session_id = $2', [
    payload.sub,
    payload.sid,
    crypto.randomUUID(),
  ]);
  invalidateUser(payload.sub);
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
  return signToken(user, await startSession(user));
}

module.exports = { login, logout, profile, changePassword, hashPassword, BCRYPT_ROUNDS };
