'use strict';

const { query, tx } = require('../db/pool');
const { handler, ok } = require('../lib/http');
const { logAudit } = require('../lib/audit');
const errors = require('../lib/errors');
const time = require('../lib/time');

const MAX_APPLY_DAYS = 62;

const list = handler(async (req, res) => {
  const { first, last } = time.monthRange(req.query.month);
  const userId = req.user.role === 'owner' ? req.query.employeeId || null : req.user.id;
  const { rows } = await query(
    `SELECT s.user_id, s.work_date, s.shift_id, sh.name AS shift_name
       FROM schedules s JOIN shifts sh ON sh.id = s.shift_id
      WHERE s.work_date BETWEEN $1 AND $2 AND ($3::uuid IS NULL OR s.user_id = $3)
      ORDER BY s.work_date`,
    [first, last, userId],
  );
  ok(
    res,
    rows.map((r) => ({
      userId: r.user_id,
      date: r.work_date,
      shiftId: r.shift_id,
      shiftName: r.shift_name,
    })),
  );
});

/** Mengisi atau menghapus (shiftId = null) jadwal secara massal dalam satu transaksi. */
const bulkUpdate = handler(async (req, res) => {
  await tx(async (client) => {
    for (const item of req.body) {
      const employee = await client.query("SELECT 1 FROM users WHERE id = $1 AND role = 'employee'", [
        item.userId,
      ]);
      if (!employee.rowCount) throw errors.validation('Karyawan pada jadwal tidak ditemukan.');

      if (item.shiftId === null) {
        await client.query('DELETE FROM schedules WHERE user_id = $1 AND work_date = $2', [
          item.userId,
          item.date,
        ]);
        continue;
      }
      const shift = await client.query('SELECT 1 FROM shifts WHERE id = $1 AND is_active', [item.shiftId]);
      if (!shift.rowCount) throw errors.validation('Shift pada jadwal tidak ditemukan.');
      await client.query(
        `INSERT INTO schedules (user_id, work_date, shift_id) VALUES ($1, $2, $3)
         ON CONFLICT (user_id, work_date) DO UPDATE SET shift_id = EXCLUDED.shift_id`,
        [item.userId, item.date, item.shiftId],
      );
    }
    await logAudit(client, req.user.id, 'bulk_update', 'schedule', '', { count: req.body.length });
  });
  ok(res, { updated: req.body.length });
});

/**
 * Pengaturan massal: banyak karyawan × rentang tanggal × hari dalam pekan, satu shift (atau kosongkan).
 * Hanya mulai hari ini ke depan; koreksi tanggal lampau lewat Detail karyawan.
 */
const apply = handler(async (req, res) => {
  const { userIds, from, to, weekdays, shiftId, overwrite } = req.body;
  const bad = (field, message) => errors.validation(message, [{ field, message }]);
  if (to < from) throw bad('to', 'Tanggal selesai tidak boleh sebelum tanggal mulai.');
  if (from < time.witaDate()) throw bad('from', 'Pengaturan massal hanya untuk hari ini dan setelahnya. Tanggal lampau diubah lewat Detail karyawan.');
  if (time.addDays(from, MAX_APPLY_DAYS) < to) throw bad('to', `Rentang maksimal ${MAX_APPLY_DAYS} hari.`);

  const dates = [];
  for (let d = from; d <= to; d = time.addDays(d, 1)) {
    if (weekdays.includes(new Date(`${d}T00:00:00Z`).getUTCDay())) dates.push(d);
  }
  if (!dates.length) throw bad('weekdays', 'Tidak ada tanggal yang cocok dengan hari yang dipilih.');

  const { rows: emps } = userIds === 'all'
    ? await query("SELECT id FROM users WHERE role='employee' AND is_active")
    : await query("SELECT id FROM users WHERE role='employee' AND id = ANY($1)", [userIds]);
  if (!emps.length) throw bad('userIds', 'Karyawan tidak ditemukan.');
  const ids = emps.map((e) => e.id);

  const affected = await tx(async (client) => {
    let n;
    if (shiftId === null) {
      n = (await client.query('DELETE FROM schedules WHERE user_id = ANY($1) AND work_date = ANY($2::date[])', [ids, dates])).rowCount;
    } else {
      const shift = await client.query('SELECT 1 FROM shifts WHERE id = $1 AND is_active', [shiftId]);
      if (!shift.rowCount) throw bad('shiftId', 'Shift tidak ditemukan atau sudah nonaktif.');
      n = (await client.query(
        `INSERT INTO schedules (user_id, work_date, shift_id)
         SELECT u, d, $3::uuid FROM unnest($1::uuid[]) u CROSS JOIN unnest($2::date[]) d
         ON CONFLICT (user_id, work_date) DO ${overwrite ? 'UPDATE SET shift_id = EXCLUDED.shift_id' : 'NOTHING'}`,
        [ids, dates, shiftId])).rowCount;
    }
    await logAudit(client, req.user.id, shiftId === null ? 'bulk_clear' : 'bulk_apply', 'schedule', '', { employees: ids.length, from, to, days: dates.length, shiftId, overwrite });
    return n;
  });
  ok(res, { affected, employees: ids.length, dates: dates.length });
});

module.exports = { list, bulkUpdate, apply };
