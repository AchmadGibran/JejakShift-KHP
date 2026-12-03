'use strict';

const { query, tx } = require('../db/pool');
const { handler, ok } = require('../lib/http');
const { logAudit } = require('../lib/audit');
const errors = require('../lib/errors');
const time = require('../lib/time');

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
      const shift = await client.query('SELECT 1 FROM shifts WHERE id = $1', [item.shiftId]);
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

module.exports = { list, bulkUpdate };
