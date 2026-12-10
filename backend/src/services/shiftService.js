'use strict';

const { query, tx } = require('../db/pool');
const { logAudit } = require('../lib/audit');
const errors = require('../lib/errors');
const { witaDate } = require('../lib/time');

const PG_FOREIGN_KEY_VIOLATION = '23503';

const toShiftDto = (shift) => ({
  id: shift.id,
  name: shift.name,
  startTime: String(shift.start_time).slice(0, 5),
  endTime: String(shift.end_time).slice(0, 5),
  crossesMidnight: shift.crosses_midnight,
  isActive: shift.is_active,
});

/** Lewat tengah malam ditentukan dari jamnya sendiri, bukan centang manual yang bisa terlupa. */
const crossesMidnight = (startTime, endTime) => endTime <= startTime;

const values = (body) => [
  body.name,
  body.startTime,
  body.endTime,
  crossesMidnight(body.startTime, body.endTime),
];

async function list() {
  const { rows } = await query('SELECT * FROM shifts ORDER BY start_time, name');
  return rows.map(toShiftDto);
}

async function create(owner, body) {
  const { rows } = await query(
    'INSERT INTO shifts (name, start_time, end_time, crosses_midnight) VALUES ($1, $2, $3, $4) RETURNING *',
    values(body),
  );
  await logAudit(null, owner.id, 'create', 'shift', rows[0].id);
  return toShiftDto(rows[0]);
}

async function update(owner, id, body) {
  const { rows } = await query(
    'UPDATE shifts SET name = $2, start_time = $3, end_time = $4, crosses_midnight = $5 WHERE id = $1 RETURNING *',
    [id, ...values(body)],
  );
  if (!rows[0]) throw errors.notFound('Shift tidak ditemukan.');
  await logAudit(null, owner.id, 'update', 'shift', id);
  return toShiftDto(rows[0]);
}

async function remove(owner, id) {
  try {
    const result = await query('DELETE FROM shifts WHERE id = $1', [id]);
    if (!result.rowCount) throw errors.notFound('Shift tidak ditemukan.');
  } catch (err) {
    if (err.code === PG_FOREIGN_KEY_VIOLATION) {
      throw errors.conflict(
        'IN_USE',
        'Shift ini sudah punya riwayat jadwal, jadi tidak bisa dihapus. Nonaktifkan saja.',
      );
    }
    throw err;
  }
  await logAudit(null, owner.id, 'delete', 'shift', id);
  return { deleted: true };
}

/** Aktif/nonaktifkan shift. clearFuture: kosongkan jadwal shift itu mulai hari ini (riwayat lampau tetap). */
async function setActive(owner, id, { isActive, clearFuture }) {
  return tx(async (client) => {
    const { rows } = await client.query(
      'UPDATE shifts SET is_active = $2 WHERE id = $1 RETURNING *',
      [id, isActive],
    );
    if (!rows[0]) throw errors.notFound('Shift tidak ditemukan.');
    let cleared = 0;
    if (!isActive && clearFuture) {
      const result = await client.query(
        'DELETE FROM schedules WHERE shift_id = $1 AND work_date >= $2',
        [id, witaDate()],
      );
      cleared = result.rowCount;
    }
    await logAudit(client, owner.id, isActive ? 'activate' : 'deactivate', 'shift', id, {
      cleared,
    });
    return { shift: toShiftDto(rows[0]), cleared };
  });
}

module.exports = { crossesMidnight, list, create, update, remove, setActive };
