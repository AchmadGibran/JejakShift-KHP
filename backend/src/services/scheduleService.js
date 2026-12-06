'use strict';

const { query, tx } = require('../db/pool');
const { logAudit } = require('../lib/audit');
const errors = require('../lib/errors');
const time = require('../lib/time');
const payroll = require('./payrollService');

const MAX_APPLY_DAYS = 62;

const fieldError = (field, message) => errors.validation(message, [{ field, message }]);

async function list(user, { month, employeeId }) {
  const { first, last } = time.monthRange(month);
  const userId = user.role === 'owner' ? employeeId || null : user.id;
  const { rows } = await query(
    `SELECT s.user_id, s.work_date, s.shift_id, sh.name AS shift_name
       FROM schedules s JOIN shifts sh ON sh.id = s.shift_id
      WHERE s.work_date BETWEEN $1 AND $2 AND ($3::uuid IS NULL OR s.user_id = $3)
      ORDER BY s.work_date`,
    [first, last, userId],
  );
  return rows.map((row) => ({
    userId: row.user_id,
    date: row.work_date,
    shiftId: row.shift_id,
    shiftName: row.shift_name,
  }));
}

/** Mengisi atau menghapus (shiftId = null) jadwal per sel dalam satu transaksi. Bulan terkunci ditolak. */
async function bulkUpdate(owner, items) {
  const months = [...new Set(items.map((item) => item.date.slice(0, 7)))];
  for (const month of months) await payroll.assertMonthOpen(month, 'mengubah jadwal bulan itu');

  await tx(async (client) => {
    for (const item of items) {
      const employee = await client.query(
        "SELECT 1 FROM users WHERE id = $1 AND role = 'employee'",
        [item.userId],
      );
      if (!employee.rowCount) throw errors.validation('Karyawan pada jadwal tidak ditemukan.');

      if (item.shiftId === null) {
        await client.query('DELETE FROM schedules WHERE user_id = $1 AND work_date = $2', [
          item.userId,
          item.date,
        ]);
        continue;
      }
      const shift = await client.query('SELECT 1 FROM shifts WHERE id = $1 AND is_active', [
        item.shiftId,
      ]);
      if (!shift.rowCount)
        throw errors.validation('Shift pada jadwal tidak ditemukan atau sudah nonaktif.');
      await client.query(
        `INSERT INTO schedules (user_id, work_date, shift_id) VALUES ($1, $2, $3)
         ON CONFLICT (user_id, work_date) DO UPDATE SET shift_id = EXCLUDED.shift_id`,
        [item.userId, item.date, item.shiftId],
      );
    }
    await logAudit(client, owner.id, 'bulk_update', 'schedule', '', { count: items.length });
  });
  return { updated: items.length };
}

/** Tanggal di antara `from`..`to` yang jatuh pada hari dalam `weekdays` (0 = Minggu). */
function datesFor(from, to, weekdays) {
  const dates = [];
  for (let date = from; date <= to; date = time.addDays(date, 1)) {
    if (weekdays.includes(time.weekday(date))) dates.push(date);
  }
  return dates;
}

/**
 * Pengaturan massal: banyak karyawan × rentang tanggal × hari dalam pekan, satu shift (atau kosongkan).
 * Hanya mulai hari ini; koreksi tanggal lampau lewat Detail karyawan.
 */
async function apply(owner, { userIds, from, to, weekdays, shiftId, overwrite }) {
  if (to < from) throw fieldError('to', 'Tanggal selesai tidak boleh sebelum tanggal mulai.');
  if (from < time.witaDate()) {
    throw fieldError(
      'from',
      'Atur jadwal massal hanya untuk hari ini dan setelahnya. Tanggal lampau diubah lewat Detail karyawan.',
    );
  }
  if (time.addDays(from, MAX_APPLY_DAYS) < to)
    throw fieldError('to', `Rentang maksimal ${MAX_APPLY_DAYS} hari.`);

  const dates = datesFor(from, to, weekdays);
  if (!dates.length)
    throw fieldError('weekdays', 'Tidak ada tanggal yang cocok dengan hari yang dipilih.');

  const { rows: employees } =
    userIds === 'all'
      ? await query("SELECT id FROM users WHERE role = 'employee' AND is_active")
      : await query("SELECT id FROM users WHERE role = 'employee' AND id = ANY($1)", [userIds]);
  if (!employees.length) throw fieldError('userIds', 'Karyawan tidak ditemukan.');
  const ids = employees.map((employee) => employee.id);

  const affected = await tx(async (client) => {
    let count;
    if (shiftId === null) {
      const result = await client.query(
        'DELETE FROM schedules WHERE user_id = ANY($1) AND work_date = ANY($2::date[])',
        [ids, dates],
      );
      count = result.rowCount;
    } else {
      const shift = await client.query('SELECT 1 FROM shifts WHERE id = $1 AND is_active', [
        shiftId,
      ]);
      if (!shift.rowCount)
        throw fieldError('shiftId', 'Shift tidak ditemukan atau sudah nonaktif.');
      const result = await client.query(
        `INSERT INTO schedules (user_id, work_date, shift_id)
         SELECT u, d, $3::uuid FROM unnest($1::uuid[]) u CROSS JOIN unnest($2::date[]) d
         ON CONFLICT (user_id, work_date) DO ${overwrite ? 'UPDATE SET shift_id = EXCLUDED.shift_id' : 'NOTHING'}`,
        [ids, dates, shiftId],
      );
      count = result.rowCount;
    }
    await logAudit(
      client,
      owner.id,
      shiftId === null ? 'bulk_clear' : 'bulk_apply',
      'schedule',
      '',
      {
        employees: ids.length,
        from,
        to,
        days: dates.length,
        shiftId,
        overwrite,
      },
    );
    return count;
  });
  return { affected, employees: ids.length, dates: dates.length };
}

module.exports = { list, bulkUpdate, apply, datesFor };
