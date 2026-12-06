'use strict';

const { query } = require('../db/pool');
const { invalidateUser } = require('../middleware/auth');
const { logAudit } = require('../lib/audit');
const errors = require('../lib/errors');
const { hashPassword } = require('./authService');

const PG_UNIQUE_VIOLATION = '23505';

const toEmployeeDto = (user) => ({
  id: user.id,
  username: user.username,
  name: user.name,
  dailyWage: user.daily_wage,
  phone: user.phone,
  isActive: user.is_active,
});

const usernameTaken = () =>
  errors.validation('Username sudah dipakai.', [
    { field: 'username', message: 'Username sudah dipakai.' },
  ]);

async function findEmployee(id) {
  const { rows } = await query("SELECT * FROM users WHERE id = $1 AND role = 'employee'", [id]);
  if (!rows[0]) throw errors.notFound('Karyawan tidak ditemukan.');
  return rows[0];
}

async function list() {
  const { rows } = await query(
    "SELECT * FROM users WHERE role = 'employee' ORDER BY is_active DESC, name",
  );
  return rows.map(toEmployeeDto);
}

const get = async (id) => toEmployeeDto(await findEmployee(id));

async function create(owner, { username, name, dailyWage, phone, password }) {
  const duplicate = await query('SELECT 1 FROM users WHERE lower(username) = lower($1)', [
    username,
  ]);
  if (duplicate.rows[0]) throw usernameTaken();
  try {
    const { rows } = await query(
      `INSERT INTO users (username, name, role, password_hash, daily_wage, phone)
       VALUES ($1, $2, 'employee', $3, $4, $5) RETURNING *`,
      [username, name, await hashPassword(password), dailyWage, phone || null],
    );
    await logAudit(null, owner.id, 'create', 'employee', rows[0].id, { username });
    return toEmployeeDto(rows[0]);
  } catch (err) {
    if (err.code === PG_UNIQUE_VIOLATION) throw usernameTaken(); // dua permintaan bersamaan
    throw err;
  }
}

/** Ubah data karyawan. Bila owner mengatur ulang sandi, sesi karyawan di semua perangkat berakhir. */
async function update(owner, id, body) {
  await findEmployee(id);
  const { name, dailyWage, phone, password } = body;
  const hash = password ? await hashPassword(password) : null;
  const { rows } = await query(
    `UPDATE users SET name = COALESCE($2, name), daily_wage = COALESCE($3, daily_wage),
            phone = CASE WHEN $4::boolean THEN $5 ELSE phone END,
            password_hash = COALESCE($6, password_hash),
            password_changed_at = CASE WHEN $6 IS NULL THEN password_changed_at ELSE $7 END
      WHERE id = $1 RETURNING *`,
    [id, name ?? null, dailyWage ?? null, phone !== undefined, phone || null, hash, new Date()],
  );
  if (hash) invalidateUser(id);
  const fields = Object.keys(body).filter((key) => key !== 'password');
  await logAudit(null, owner.id, 'update', 'employee', id, { fields, passwordReset: !!hash });
  return toEmployeeDto(rows[0]);
}

async function setActive(owner, id, isActive) {
  await findEmployee(id);
  const { rows } = await query('UPDATE users SET is_active = $2 WHERE id = $1 RETURNING *', [
    id,
    isActive,
  ]);
  invalidateUser(id); // akses langsung dicabut, tanpa menunggu cache kedaluwarsa
  await logAudit(null, owner.id, 'set_active', 'employee', id, { isActive });
  return toEmployeeDto(rows[0]);
}

module.exports = { list, get, create, update, setActive };
