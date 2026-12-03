'use strict';

const bcrypt = require('bcryptjs');
const { query } = require('../db/pool');
const { invalidateUser } = require('../middleware/auth');
const { handler, ok } = require('../lib/http');
const { logAudit } = require('../lib/audit');
const errors = require('../lib/errors');

const BCRYPT_ROUNDS = 10;

const toDto = (user) => ({
  id: user.id,
  username: user.username,
  name: user.name,
  dailyWage: user.daily_wage,
  phone: user.phone,
  isActive: user.is_active,
});

const findEmployee = async (id) => {
  const { rows } = await query("SELECT * FROM users WHERE id = $1 AND role = 'employee'", [id]);
  if (!rows[0]) throw errors.notFound('Karyawan tidak ditemukan.');
  return rows[0];
};

const list = handler(async (_req, res) => {
  const { rows } = await query(
    "SELECT * FROM users WHERE role = 'employee' ORDER BY is_active DESC, name",
  );
  ok(res, rows.map(toDto));
});

const create = handler(async (req, res) => {
  const { username, name, dailyWage, phone, password } = req.body;
  const duplicate = await query('SELECT 1 FROM users WHERE lower(username) = $1', [username]);
  if (duplicate.rows[0]) {
    throw errors.validation('Username sudah dipakai.', [
      { field: 'username', message: 'Username sudah dipakai.' },
    ]);
  }
  const { rows } = await query(
    `INSERT INTO users (username, name, role, password_hash, daily_wage, phone)
     VALUES ($1, $2, 'employee', $3, $4, $5) RETURNING *`,
    [username, name, await bcrypt.hash(password, BCRYPT_ROUNDS), dailyWage, phone || null],
  );
  await logAudit(null, req.user.id, 'create', 'employee', rows[0].id, { username });
  ok(res, toDto(rows[0]), null, 201);
});

const get = handler(async (req, res) => ok(res, toDto(await findEmployee(req.params.id))));

const update = handler(async (req, res) => {
  const { name, dailyWage, phone, password } = req.body;
  await findEmployee(req.params.id);
  const hash = password ? await bcrypt.hash(password, BCRYPT_ROUNDS) : null;
  const { rows } = await query(
    `UPDATE users SET name = COALESCE($2, name), daily_wage = COALESCE($3, daily_wage),
            phone = CASE WHEN $4::boolean THEN $5 ELSE phone END,
            password_hash = COALESCE($6, password_hash)
      WHERE id = $1 RETURNING *`,
    [req.params.id, name ?? null, dailyWage ?? null, phone !== undefined, phone || null, hash],
  );
  const changed = Object.keys(req.body).filter((key) => key !== 'password');
  await logAudit(null, req.user.id, 'update', 'employee', req.params.id, { fields: changed });
  ok(res, toDto(rows[0]));
});

const setActive = handler(async (req, res) => {
  await findEmployee(req.params.id);
  const { rows } = await query('UPDATE users SET is_active = $2 WHERE id = $1 RETURNING *', [
    req.params.id,
    req.body.isActive,
  ]);
  invalidateUser(req.params.id); // akses langsung dicabut, tanpa menunggu cache kedaluwarsa
  await logAudit(null, req.user.id, 'set_active', 'employee', req.params.id, {
    isActive: req.body.isActive,
  });
  ok(res, toDto(rows[0]));
});

module.exports = { list, create, get, update, setActive };
