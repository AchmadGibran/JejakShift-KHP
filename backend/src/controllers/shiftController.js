'use strict';

const { query, tx } = require('../db/pool');
const { witaDate } = require('../lib/time');
const { handler, ok } = require('../lib/http');
const { logAudit } = require('../lib/audit');
const errors = require('../lib/errors');

const PG_FOREIGN_KEY_VIOLATION = '23503';

const toDto = (shift) => ({
  id: shift.id,
  name: shift.name,
  startTime: String(shift.start_time).slice(0, 5),
  endTime: String(shift.end_time).slice(0, 5),
  crossesMidnight: shift.crosses_midnight,
  isActive: shift.is_active,
});

const values = (body) => [body.name, body.startTime, body.endTime, body.crossesMidnight];

const list = handler(async (_req, res) => {
  const { rows } = await query('SELECT * FROM shifts ORDER BY start_time, name');
  ok(res, rows.map(toDto));
});

const create = handler(async (req, res) => {
  const { rows } = await query(
    'INSERT INTO shifts (name, start_time, end_time, crosses_midnight) VALUES ($1, $2, $3, $4) RETURNING *',
    values(req.body),
  );
  await logAudit(null, req.user.id, 'create', 'shift', rows[0].id);
  ok(res, toDto(rows[0]), null, 201);
});

const update = handler(async (req, res) => {
  const { rows } = await query(
    'UPDATE shifts SET name = $2, start_time = $3, end_time = $4, crosses_midnight = $5 WHERE id = $1 RETURNING *',
    [req.params.id, ...values(req.body)],
  );
  if (!rows[0]) throw errors.notFound('Shift tidak ditemukan.');
  await logAudit(null, req.user.id, 'update', 'shift', req.params.id);
  ok(res, toDto(rows[0]));
});

const remove = handler(async (req, res) => {
  try {
    const result = await query('DELETE FROM shifts WHERE id = $1', [req.params.id]);
    if (!result.rowCount) throw errors.notFound('Shift tidak ditemukan.');
  } catch (err) {
    if (err.code === PG_FOREIGN_KEY_VIOLATION) {
      throw errors.conflict('IN_USE', 'Shift masih dipakai di jadwal, jadi tidak bisa dihapus.');
    }
    throw err;
  }
  await logAudit(null, req.user.id, 'delete', 'shift', req.params.id);
  ok(res, { deleted: true });
});

/** Menonaktifkan/mengaktifkan shift. clearFuture: kosongkan jadwal shift itu mulai hari ini (riwayat lampau tetap). */
const setActive = handler(async (req, res) => {
  const { isActive, clearFuture } = req.body;
  const out = await tx(async (client) => {
    const { rows } = await client.query('UPDATE shifts SET is_active = $2 WHERE id = $1 RETURNING *', [req.params.id, isActive]);
    if (!rows[0]) throw errors.notFound('Shift tidak ditemukan.');
    let cleared = 0;
    if (!isActive && clearFuture) {
      cleared = (await client.query('DELETE FROM schedules WHERE shift_id = $1 AND work_date >= $2', [req.params.id, witaDate()])).rowCount;
    }
    await logAudit(client, req.user.id, isActive ? 'activate' : 'deactivate', 'shift', req.params.id, { cleared });
    return { shift: toDto(rows[0]), cleared };
  });
  ok(res, out);
});

module.exports = { list, create, update, remove, setActive };
